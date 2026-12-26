import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright-core";
import { preview } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const endpoints = new Map([
  ["/llm-metadata/api/i18n/zh/newapi/vendors.json", {
    success: true,
    data: [{ name: "DeepSeek", description: "深度求索", status: 1 }],
  }],
  ["/llm-metadata/api/i18n/zh/newapi/models.json", {
    success: true,
    data: [{ model_name: "deepseek-flash", vendor_name: "DeepSeek", description: "DeepSeek Flash", tags: "推理,工具", status: 1 }],
  }],
  ["/llm-metadata/api/newapi/ratio_config-v1-base.json", {
    success: true,
    data: { billing_expr: { "deepseek-flash": "p * 0.15 + cr * 0.003 + c * 0.6" } },
  }],
]);

test("standalone Web app renders examples, imports usage and persists settings", async (context) => {
  const server = await preview({
    configFile: path.join(root, "vite.config.ts"),
    preview: { host: "127.0.0.1", port: 0, strictPort: true },
  });
  context.after(() => server.close());
  const address = server.httpServer.address() as AddressInfo | null;
  assert.ok(address && address.address === "127.0.0.1", "preview must bind to loopback on an ephemeral port");
  const origin = `http://127.0.0.1:${address.port}`;

  const browser = await chromium.launch(process.env.RECEIPT_BROWSER
    ? { executablePath: process.env.RECEIPT_BROWSER }
    : { channel: "chrome" });
  context.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  page.setDefaultTimeout(8_000);
  const pageErrors: string[] = [];
  const blockedExternal: string[] = [];
  const requestedMetadata = new Set<string>();
  page.on("pageerror", (error) => pageErrors.push(error.stack || error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    const metadata = endpoints.get(url.pathname);
    if (url.origin === "https://basellm.github.io" && metadata) {
      requestedMetadata.add(url.pathname);
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(metadata) });
    }
    blockedExternal.push(url.href);
    return route.abort();
  });

  await page.goto(origin, { waitUntil: "domcontentloaded" });
  const receipt = page.locator("#receipt");
  await receipt.waitFor({ state: "visible" });
  await page.waitForFunction(() => {
    const node = document.querySelector("#receipt");
    return node?.getAttribute("aria-busy") === "false" && Boolean(node.querySelector(".total-cost"));
  });
  assert.match(await page.locator(".total-cost").innerText(), /[1-9]/, "example usage should show a nonzero total");
  assert.match(await page.locator("#receipt-period-text").innerText(), /\d{4}-\d{2}-\d{2}/);
  assert.match(await page.locator(".module-models").innerText(), /deepseek|claude/i, "example model usage should be visible");
  assert.match(await page.locator("body").innerText(), /示例/);
  await page.waitForFunction(() => document.querySelector("#connection-indicator")?.getAttribute("data-state") === "live");

  const screenshotDirectory = process.env.RECEIPT_SCREENSHOTS;
  if (screenshotDirectory) await mkdir(screenshotDirectory, { recursive: true });
  await page.locator('[data-settings-tab="appearance"]').click();
  const paperPicker = page.getByRole("button", { name: /纸张/ }).first();
  await paperPicker.click();
  await page.getByRole("slider").first().waitFor();
  assert.equal(await page.getByRole("textbox", { name: "纸张十六进制颜色" }).count(), 1);
  if (screenshotDirectory) {
    await page.screenshot({ path: path.join(screenshotDirectory, "receipt-color-picker-open-1440.png") });
  }
  await page.getByRole("textbox", { name: "纸张十六进制颜色" }).fill("#334455");
  await page.getByRole("textbox", { name: "纸张十六进制颜色" }).press("Enter");
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("receipt-options") || "{}").paper === "#334455");
  await page.locator('[aria-label="选择颜色 #f3f4f6"]').click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("receipt-options") || "{}").paper === "#f3f4f6");
  if (screenshotDirectory) await page.screenshot({ path: path.join(screenshotDirectory, "receipt-color-picker-1440.png"), fullPage: true });
  await page.keyboard.press("Escape");

  await page.locator('[data-settings-tab="overview"]').click();
  await page.locator('[data-period="month"]').click();
  assert.equal(await page.locator('[data-period="month"]').getAttribute("data-selected"), "true");
  await page.getByRole("button", { name: "指定日期或日期区间" }).click();
  assert.ok(await page.getByRole("spinbutton").count() >= 3, "HeroUI date fields should expose editable date segments");
  const datePicker = page.locator('[data-slot="date-picker-trigger"]');
  await datePicker.click();
  await page.getByRole("grid", { name: "选择统计日期" }).waitFor();
  await page.keyboard.press("Escape");
  const dateRangePicker = page.locator('[data-slot="date-range-picker-trigger"]');
  await dateRangePicker.click();
  await page.getByRole("grid", { name: "选择统计日期区间" }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator('[data-settings-tab="overview"]').click();

  await page.locator('[role="tab"][data-settings-tab="models"]').click();
  await page.waitForFunction(() => [...document.querySelectorAll("#model-price-source-status")].some((node) => node.textContent?.includes("1 个官方价格模型")));
  for (const endpoint of endpoints.keys()) assert.ok(requestedMetadata.has(endpoint), `missing metadata request ${endpoint}`);

  await page.locator('[role="tab"][data-settings-tab="content"]').click();
  const brand = page.locator("#brand-name");
  await brand.fill("隔离测试品牌");
  await page.waitForFunction(() => {
    const value = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    return value.brand === "隔离测试品牌";
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await receipt.waitFor({ state: "visible" });
  await page.waitForFunction(() => document.querySelector("#receipt-brand")?.textContent === "隔离测试品牌");

  const today = new Date().toISOString().slice(0, 10);
  const importedStart = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  const imported = {
    from: importedStart,
    date: today,
    today,
    zone: "UTC",
    calls: 7,
    errors: 1,
    cost: 12.34,
    input: 10_000,
    output: 2_000,
    cacheRead: 1_000,
    cacheWrite: 400,
    days: [{ date: today, calls: 7, tokens: 13_400, cost: 12.34 }],
    agents: [{
      name: "导入的应用",
      calls: 7,
      cost: 12.34,
      input: 10_000,
      output: 2_000,
      cacheRead: 1_000,
      cacheWrite: 400,
      models: [{
        model: "imported-usage-model-with-a-very-long-provider-specific-version-that-must-wrap",
        calls: 7,
        cost: 12.34,
        input: 10_000,
        output: 2_000,
        cacheRead: 1_000,
        cacheWrite: 400,
      }],
    }],
  };
  await page.locator('input[type="file"]').first().setInputFiles({
    name: "gateway-usage.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(imported)),
  });
  await page.waitForFunction((expected) => document.querySelector("#receipt-period-text")?.textContent?.includes(expected), importedStart);
  assert.match(await page.locator("#receipt-period-text").innerText(), new RegExp(today));
  assert.match(await page.locator(".module-models").innerText(), /imported-usage-model/);
  assert.match(await page.locator(".total-cost").innerText(), /12/);

  await page.locator('[data-settings-tab="export"]').click();
  await page.getByRole("button", { name: /图片格式/ }).click();
  await page.getByRole("option", { name: /SVG/ }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 导出小票/ }).click();
  const markup = await readFile(await (await downloaded).path(), "utf8");
  const layout = await page.evaluate(async (svg) => {
    const frame = document.createElement("iframe");
    frame.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    await new Promise<void>((resolve) => { frame.onload = () => resolve(); document.body.append(frame); });
    const exported = frame.contentDocument!;
    await exported.fonts.ready;
    const rows = ["#receipt-title-text", ".module-cost .receipt-line-value", ".receipt-model-row span.min-w-0"]
      .map((selector) => {
        const [preview, image] = [document, exported].map((doc) => {
          const element = doc.querySelector(selector)!;
          const range = doc.createRange();
          range.selectNodeContents(element.querySelector("[data-fit-number]") || element);
          return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size;
        });
        return { preview, image };
      });
    const heading = exported.querySelector<HTMLElement>("#receipt-title-text")!.style.whiteSpace;
    URL.revokeObjectURL(frame.src);
    frame.remove();
    return { rows, heading };
  }, markup);
  assert.equal(layout.heading, "nowrap", "prevent fractional rounding from reflowing single-line headings");
  assert.equal(layout.rows[1].preview, 1, "amounts should stay on one line");
  assert.ok(layout.rows[2].preview > 1, "the long model ID must wrap in the preview");
  for (const row of layout.rows) assert.equal(row.image, row.preview, "SVG must preserve preview line count");

  await page.getByRole("button", { name: "恢复示例" }).click();
  await page.waitForFunction(() => !document.querySelector(".module-models")?.textContent?.includes("imported-usage-model"));
  assert.match(await page.locator(".module-models").innerText(), /deepseek|claude/i);

  await page.getByRole("button", { name: "切换深色模式" }).click();
  await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      receipt: document.querySelector("#receipt-frame")?.getBoundingClientRect(),
    }));
    assert.ok(layout.document <= layout.viewport + 1, `${width}px page should not scroll horizontally`);
    assert.ok(layout.receipt, `receipt should remain visible at ${width}px`);
    assert.ok(layout.receipt.left >= -1 && layout.receipt.right <= width + 1, `receipt should fit ${width}px viewport`);
  }

  assert.deepEqual(pageErrors, []);
  assert.deepEqual(blockedExternal, [], "standalone app must not contact unmocked external services");
});
