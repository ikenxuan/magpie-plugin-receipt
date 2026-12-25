import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright-core";
import { startReceiptServer } from "../server.ts";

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
  const service = await startReceiptServer({ directory, pageDirectory: fileURLToPath(new URL("../dist/page/", import.meta.url)), port: 0, downloads: directory,
    metadataFetcher: async (type) => ({ success: true, data: metadata[type] }),
  });
  context.after(async () => {
    await service.close();
    assert.ok(directory.startsWith(path.join(tmpdir(), "receipt-ui-")));
    await rm(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${service.port}`;
  const bridge = `${base}/_magpie/plugin/${"a".repeat(32)}/_magpie/bridge.js`;
  const browser = await chromium.launch(process.env.RECEIPT_BROWSER
    ? { executablePath: process.env.RECEIPT_BROWSER }
    : { channel: "chrome" });
  context.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.stack || error.message));
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (new URL(url).origin !== base) return route.abort();
    if (url !== bridge) return route.continue();
    return route.fulfill({ contentType: "text/javascript", body: `window.magpie = {
      ready: Promise.resolve(), visible: true, onVisibility() {},
      options: { get: () => JSON.parse(sessionStorage.getItem('options')), set: value => sessionStorage.setItem('options', JSON.stringify(value)) },
      read: (capability, range) => {
        const date = range.date || '2026-12-25';
        const start = range.from === 'all' ? '2023-01-01' : range.from || date;
        const days = [];
        const cursor = new Date(start + 'T00:00:00Z');
        const last = new Date(date + 'T00:00:00Z');
        for (; cursor <= last; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
          days.push({ date: cursor.toISOString().slice(0, 10), calls: 2, tokens: 1500000, cost: 4 });
        }
        return { from: range.from, date, today: '2026-12-25', calls: 2, cost: 4, input: 1000000, output: 200000, cacheRead: 300000, days,
          agents: [{ models: ${JSON.stringify(ids)}.map(model => ({model, calls: 1, cost: 2, input: 500000, output: 100000, cacheRead: 150000})) }] };
      }
    };` });
  });
  await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  await page.getByRole("tab", { name: "模型" }).click();
  await page.locator("#model-config-root select").first().selectOption(ids[0]);
  assert.equal(await page.locator(".model-name-field input").first().inputValue(), "deepseek");
  for (const id of ids.slice(1)) await page.locator("#model-config-root select").first().selectOption(id);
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
  const savedPriceSelector = page.locator('select[aria-label="计价模型 deepseek"]');
  await savedPriceSelector.selectOption("@original");
  assert.match(await page.innerText(".model-rule-card"), /按归并后的上游记录计价/);
  await savedPriceSelector.selectOption("");
  assert.match(await page.innerText(".model-rule-card"), /自动匹配官方价格/);
  assert.match(await page.innerText(".model-rule-card"), /当前区间估算 \$0\.2709/);

  const screenshotDirectory = process.env.RECEIPT_SCREENSHOTS;
  if (screenshotDirectory) await mkdir(screenshotDirectory, { recursive: true });
  const screenshot = async (name: string) => {
    if (screenshotDirectory) await page.screenshot({ path: path.join(screenshotDirectory, name), fullPage: true });
  };
  const assertLayout = async (width: number, { dark = false, screenshotName }: { dark?: boolean; screenshotName?: string } = {}) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    await page.getByRole("tab", { name: "模型" }).click();
    await page.locator(".model-tag-list .chip").first().waitFor();
    assert.equal(await page.locator(".settings-panel:visible").count(), 1,
      `${width}px should render only the selected settings panel`);
    const layout = await page.evaluate(() => {
      const frame = document.querySelector("#receipt-frame")?.getBoundingClientRect();
      const controls = document.querySelector(".sidebar")?.getBoundingClientRect();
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
    assert.ok(layout.frame, `receipt-frame is visible at ${width}px`);
    assert.ok(layout.controls, `controls are visible at ${width}px`);
    assert.ok(layout.frame.left >= -1 && layout.frame.right <= layout.viewport + 1, `receipt-frame exceeds ${width}px viewport`);
    assert.ok(layout.controls.left >= -1 && layout.controls.right <= layout.viewport + 1, `controls exceed ${width}px viewport`);
    if (width >= 1440) assert.ok(layout.controls.width >= 400, "desktop settings panel should remain usable");
    if (width <= 1360) {
      assert.ok(layout.controls.top <= layout.frame.top + 1,
        `${width}px settings should precede preview (${layout.controls.top} vs ${layout.frame.top})`);
    }
    const modelSelect = await page.locator('#model-config-root select[aria-label="选择上游模型 ID"]:visible').boundingBox();
    const periodLabels = await page.locator('[data-period="month"]').evaluate((node) => ({
      label: getComputedStyle(node.querySelector(".period-label")!).display,
      compact: getComputedStyle(node.querySelector(".period-compact")!).display,
    }));
    assert.equal(periodLabels.label !== "none", width > 520);
    assert.equal(periodLabels.compact !== "none", width <= 520);
    assert.ok(modelSelect && modelSelect.width >= 150,
      `model selector is too narrow at ${width}px (${modelSelect?.width ?? "missing"})`);
    const priceUrl = await page.locator('#model-config-root input[placeholder^="https://"]:visible').boundingBox();
    assert.ok(priceUrl && priceUrl.width >= 150,
      `price URL input is too narrow at ${width}px (${priceUrl?.width ?? "missing"})`);
    const tabIds = await page.locator('[role="tab"][data-settings-tab]').evaluateAll((tabs) => (
      tabs.map((tab) => (tab as HTMLElement).dataset.settingsTab || "")
    ));
    const tabLabels = new Map([
      ["export", "导出"],
      ["content", "内容"],
      ["fonts", "字体"],
      ["appearance", "外观"],
      ["modules", "模块"],
      ["models", "模型"],
    ]);
    for (const tabId of tabIds) {
      await page.locator(`[role="tab"][data-settings-tab="${tabId}"]`).click();
      assert.equal(await page.locator(".settings-panel:visible").count(), 1,
        `${tabId} should display only its own settings`);
      const selectedTabId = await page.locator(`[role="tab"][data-settings-tab="${tabId}"]`).getAttribute("id");
      const panelTabId = await page.locator(".settings-panel:visible").getAttribute("aria-labelledby");
      assert.ok(tabLabels.has(tabId), `Unexpected settings key: ${tabId}`);
      assert.equal(panelTabId, selectedTabId, `${tabId} should activate its matching settings panel`);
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
      && (document.querySelector("#connection-indicator") as HTMLElement | null)?.dataset.state === "live"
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
    await screenshot(`receipt-trend-${period}-1440.png`);
  }
  const allPeriods = await page.locator(".trend-mark").count();
  assert.equal(allPeriods, 48, "all history should include every month from 2023 through December 2026");
  assert.match(await page.innerText("#receipt-period-text"), /全部历史 · 2023-01-01 — 2026-12-25/);
  assert.match(await page.locator(".trend-caption").innerText(), /共 48 个月/);
  assert.match(await page.locator(".trend-caption").innerText(), /2023\/01 至 2026\/12 · 共 48 个月/);
  assert.doesNotMatch(await page.locator(".trend-caption").innerText(), /最近\s*14\s*天/);
  const bars = await page.locator(".trend-bar").evaluateAll((nodes) => nodes.map((node) => {
    const parent = node.parentElement;
    const rect = node.getBoundingClientRect();
    return { left: rect.left, right: rect.right, parent: parent?.getAttribute("class") };
  }));
  for (let index = 1; index < bars.length; index += 1) {
    assert.ok(bars[index - 1].right <= bars[index].left + 1,
      `rendered trend bars overlap in slots ${index - 1} and ${index}`);
  }
  await page.evaluate(() => {
    const options = JSON.parse(sessionStorage.getItem("options") || "{}");
    options.modules = options.modules.map((module: { id: string; enabled: boolean }) => (
      module.id === "agents" ? { ...module, enabled: true } : module
    ));
    sessionStorage.setItem("options", JSON.stringify(options));
  });
  await page.reload();
  await page.locator(".module-agents .receipt-line").first().waitFor();
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const selector of [".module-models .receipt-line", ".module-agents .receipt-line"]) {
      const rows = await page.locator(selector).evaluateAll((nodes) => nodes.map((node) => {
        const label = node.querySelector(".receipt-line-label")?.getBoundingClientRect();
        const value = node.querySelector(".receipt-line-value")?.getBoundingClientRect();
        return label && value ? { labelRight: label.right, valueLeft: value.left } : null;
      }));
      assert.ok(rows.length > 0, `${selector} should render rows at ${width}px`);
      for (const row of rows) {
        assert.ok(row && row.labelRight <= row.valueLeft + 1,
          `${selector} label and amount columns should not overlap at ${width}px`);
      }
    }
  }
  const totalTokenLine = await page.locator(".module-tokens .receipt-line.strong .receipt-line-value").evaluate((node) => {
    const styles = getComputedStyle(node);
    return { text: node.textContent?.trim(), height: node.getBoundingClientRect().height, fontSize: Number.parseFloat(styles.fontSize) };
  });
  assert.match(totalTokenLine.text || "", /1,500,000/);
  assert.ok(totalTokenLine.height <= totalTokenLine.fontSize * 1.6,
    `token totals should stay on one line (${totalTokenLine.text}: ${totalTokenLine.height}px)`);
  await page.evaluate(() => {
    const options = JSON.parse(sessionStorage.getItem("options") || "{}");
    options.modelMappings = Array.from({ length: 24 }, (_, index) => ({
      name: `expanded rule ${index}`,
      ids: [`vendor-model-${index}`],
      priceModel: "@original",
    }));
    sessionStorage.setItem("options", JSON.stringify(options));
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.reload();
  await page.getByRole("tab", { name: "模型" }).click();
  await page.locator(".model-rule-card").nth(23).waitFor();
  const stickyState = await page.locator(".sidebar").evaluate((node) => ({
    position: getComputedStyle(node).position,
    scrollHeight: node.scrollHeight,
    clientHeight: node.clientHeight,
    overflowY: getComputedStyle(node).overflowY,
  }));
  assert.equal(stickyState.position, "sticky");
  assert.ok(stickyState.scrollHeight > stickyState.clientHeight, "settings panel should scroll internally when taller than the viewport");
  assert.equal(stickyState.overflowY, "auto");
  await page.evaluate(() => window.scrollTo(0, 800));
  await page.waitForFunction(() => window.scrollY >= 400);
  const stickyTop = await page.locator(".sidebar").evaluate((node) => node.getBoundingClientRect().top);
  assert.ok(stickyTop >= 68 && stickyTop <= 92, `settings panel should stay below the sticky header (${stickyTop}px)`);
  const internalScroll = await page.locator(".sidebar").evaluate((node) => {
    node.scrollTop = 96;
    return node.scrollTop;
  });
  assert.ok(internalScroll >= 80, "tall settings panel should scroll internally without leaving the page");
  assert.deepEqual(errors, []);
});
