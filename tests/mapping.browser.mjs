import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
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
      read: () => ({ date: '2026-12-25', calls: 2, cost: 4, input: 1000000, output: 200000, cacheRead: 300000,
        agents: [{ models: ${JSON.stringify(ids)}.map(model => ({model, calls: 1, cost: 2, input: 500000, output: 100000, cacheRead: 150000})) }] })
    };` });
  });
  await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  await page.getByRole("tab", { name: "模块" }).click();
  await page.locator(".model-name-field input").first().fill("deepseek");
  for (const id of ids) await page.locator("#model-config-root select").first().selectOption(id);
  assert.equal(await page.inputValue('select[aria-label="自动匹配的价格模型"]'), "deepseek-flash");
  assert.equal(await page.locator(".model-tag-list .chip").count(), 2);
  await page.getByRole("button", { name: `移除 ${ids[1]}` }).click();
  assert.equal(await page.locator(".model-tag-list .chip").count(), 1);
  await page.locator("#model-config-root select").first().selectOption(ids[1]);
  assert.equal(await page.locator(".model-tag-list .chip").count(), 2);
  await page.getByRole("button", { name: "添加归并规则" }).click();
  assert.deepEqual(errors, []);
  await page.waitForFunction(() => sessionStorage.getItem("options"));
  await page.reload();
  await page.getByRole("tab", { name: "模块" }).click();
  assert.match(await page.innerText("#model-config-root"), /\$0\.2709/);
  await page.getByRole("button", { name: "重新读取价格" }).click();
  await page.locator(".model-config__source .description").getByText(/3 个官方价格条目已载入/).waitFor();
  assert.match(await page.innerText("#model-config-root"), /DeepSeek V4\.1 Flash/);
  assert.deepEqual(errors, []);
});
