import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright-core";
import { startReceiptServer } from "../server.mjs";

const ids = ["deepseek-v4.1-flash", "vendor/deepseek-v4.1-flash-free"];
const metadata = {
  vendors: [{ name: "DeepSeek" }, { name: "MiniMax" }],
  models: [
    { model_name: "DeepSeek-Flash", vendor_name: "MiniMax" },
    { model_name: "deepseek-flash", vendor_name: "DeepSeek", description: "DeepSeek V4.1 Flash", tags: "工具,推理" },
  ],
  prices: { billing_expr: {
    "DeepSeek-Flash": "p * 0.9",
    "deepseek-flash": 'tier("standard", p * 0.15 + cr * 0.003 + c * 0.6)',
    [ids[0]]: "p * 0.2",
  } },
};

test("add and restore a priced rule in an isolated receipt page", async (context) => {
  const directory = await mkdtemp(path.join(tmpdir(), "receipt-ui-"));
  const service = await startReceiptServer({ directory, port: 0, downloads: directory,
    metadataFetcher: async (type) => ({ success: true, data: metadata[type] }),
  });
  context.after(async () => {
    await service.close();
    assert.ok(directory.startsWith(path.join(tmpdir(), "receipt-ui-")));
    await rm(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${service.port}`;
  const bridge = `${base}/_magpie/plugin/${"a".repeat(32)}/_magpie/bridge.js`;
  const browser = await chromium.launch({ channel: process.env.RECEIPT_BROWSER || "chrome" });
  context.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.stack));
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (new URL(url).origin !== base) return route.abort();
    if (url !== bridge) return route.continue();
    return route.fulfill({ contentType: "text/javascript", body: `window.magpie = {
      ready: Promise.resolve(), visible: true, onVisibility() {},
      options: { get: () => JSON.parse(sessionStorage.getItem('options')), set: value => sessionStorage.setItem('options', JSON.stringify(value)) },
      read: (capability, range) => ({ from: range.from, date: '2026-12-25', calls: 2, cost: 4, input: 1000000, output: 200000, cacheRead: 300000,
        agents: [{ models: ${JSON.stringify(ids)}.map(model => ({model, calls: 1, cost: 2, input: 500000, output: 100000, cacheRead: 150000})) }] })
    };` });
  });
  await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  await page.getByRole("tab", { name: "模型" }).click();
  await page.locator(".model-name-field input").first().fill("deepseek");
  for (const id of ids) await page.locator("#model-config-root select").first().selectOption(id);
  assert.equal(await page.inputValue('select[aria-label="自动匹配的价格模型"]'), "deepseek-flash");
  assert.match(await page.innerText(".model-price-preview"), /DeepSeek V4\.1 Flash/);
  assert.equal(await page.locator(".model-tag-list .chip").count(), 2);
  await page.getByRole("button", { name: `移除 ${ids[1]}` }).click();
  assert.equal(await page.locator(".model-tag-list .chip").count(), 1);
  await page.locator("#model-config-root select").first().selectOption(ids[1]);
  assert.equal(await page.locator(".model-tag-list .chip").count(), 2);
  await page.getByRole("button", { name: "添加归并规则" }).click();
  assert.deepEqual(errors, []);
  await page.waitForFunction(() => sessionStorage.getItem("options"));
  await page.reload();
  await page.getByRole("tab", { name: "模型" }).click();
  assert.match(await page.innerText("#model-config-root"), /\$0\.2709/);
  await page.getByRole("button", { name: "重新读取价格" }).click();
  await page.locator(".model-source-status").filter({ hasText: /3 个官方价格/ }).waitFor();
  assert.match(await page.innerText(".model-source-status"), /3 个官方价格/);
  assert.match(await page.innerText(".model-rule-card"), /DeepSeek V4\.1 Flash/);
  assert.match(await page.innerText("#model-config-root"), /当前区间估算 \$0\.2709/);

  const screenshotDirectory = process.env.RECEIPT_SCREENSHOTS;
  if (screenshotDirectory) await mkdir(screenshotDirectory, { recursive: true });
  const screenshot = async (name) => {
    if (screenshotDirectory) await page.screenshot({ path: path.join(screenshotDirectory, name), fullPage: true });
  };
  const assertLayout = async (width, { dark = false, screenshotName } = {}) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    await page.getByRole("tab", { name: "模型" }).click();
    await page.locator(".model-tag-list .chip").first().waitFor();
    const layout = await page.evaluate(() => {
      const frame = document.querySelector("#receipt-frame")?.getBoundingClientRect();
      const controls = document.querySelector(".controls")?.getBoundingClientRect();
      const viewport = window.innerWidth;
      const scrollWidth = document.scrollingElement?.scrollWidth || document.documentElement.scrollWidth;
      return {
        viewport,
        scrollWidth,
        frame: frame && { left: frame.left, right: frame.right, width: frame.width, top: frame.top },
        controls: controls && { left: controls.left, right: controls.right, width: controls.width, top: controls.top },
      };
    });
    assert.ok(layout.scrollWidth <= layout.viewport + 1, `${width}px page overflows horizontally`);
    for (const [name, box] of [["receipt-frame", layout.frame], ["controls", layout.controls]]) {
      assert.ok(box, `${name} is visible at ${width}px`);
      assert.ok(box.left >= -1 && box.right <= layout.viewport + 1, `${name} exceeds ${width}px viewport`);
    }
    if (width >= 1440) assert.ok(layout.controls.width > 500, "desktop settings panel should remain usable");
    if (width <= 1360) {
      assert.ok(layout.controls.top <= layout.frame.top + 1,
        `${width}px settings should precede preview (${layout.controls.top} vs ${layout.frame.top})`);
    }
    const modelSelect = await page.locator("#model-config-root select").first().boundingBox();
    assert.ok(modelSelect && modelSelect.width >= 160,
      `model selector is too narrow at ${width}px (${modelSelect?.width ?? "missing"})`);
    const tabIds = await page.locator('[role="tab"][data-settings-tab]').evaluateAll((tabs) => tabs.map((tab) => tab.id));
    for (const tabId of tabIds) {
      await page.locator(`#${tabId}`).click();
      const tabScrollWidth = await page.evaluate(() => document.scrollingElement?.scrollWidth || document.documentElement.scrollWidth);
      assert.ok(tabScrollWidth <= width + 1, `${tabId} overflows horizontally at ${width}px`);
    }
    await page.getByRole("tab", { name: "模型" }).click();
    if (screenshotName) await screenshot(screenshotName);
  };

  await screenshot("receipt-model-1440.png");
  for (const width of [1600, 1440, 1024, 768, 390, 320]) {
    await assertLayout(width, { screenshotName: width === 1024 ? "receipt-model-1024.png" : width === 390 ? "receipt-model-390.png" : undefined });
  }
  await assertLayout(1440, { dark: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByRole("tab", { name: "模块" }).click();
  await screenshot("receipt-modules-1440.png");
  await page.getByRole("tab", { name: "导出" }).click();
  await screenshot("receipt-export-1440.png");

  for (const period of ["month", "all"]) {
    await page.locator(`[data-period="${period}"]`).click();
    await page.waitForFunction((selectedPeriod) => (
      document.querySelector(`[data-period="${selectedPeriod}"]`)?.getAttribute("aria-pressed") === "true"
      && document.querySelector("#connection-indicator")?.dataset.state === "live"
    ), period);
    const labels = await page.locator(".trend-label").evaluateAll((nodes) => nodes
      .filter((node) => node.textContent.trim())
      .map((node) => {
        const rect = node.getBoundingClientRect();
        return { text: node.textContent.trim(), left: rect.left, right: rect.right };
      }));
    assert.equal(labels.length, 7, `${period} trend should show seven readable date ticks`);
    for (let index = 1; index < labels.length; index += 1) {
      assert.ok(labels[index - 1].right <= labels[index].left + 1,
        `${period} trend labels overlap: ${labels[index - 1].text} and ${labels[index].text}`);
    }
  }
  assert.deepEqual(errors, []);
});
