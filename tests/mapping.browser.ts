import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test, { type TestContext } from "node:test";
import { chromium } from "playwright-core";
import { startReceiptServer } from "../src/server.ts";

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

async function isolatedPlugin(context: TestContext) {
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
  const browserContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: "block" });
  await browserContext.route("**/*", async (route) => {
    const url = route.request().url();
    const { origin, pathname, search } = new URL(url);
    if (origin !== base && origin !== "http://receipt.test") return route.abort();
    if (pathname !== new URL(bridge).pathname) {
      if (origin === base) return route.continue();
      if (pathname === "/api/events") return route.fulfill({ status: 204 });
      const session = route.request().headers()["x-receipt-session"];
      const response = await browserContext.request.get(`${base}${pathname}${search}`, { headers: session ? { "x-receipt-session": session } : {} });
      return route.fulfill({ response });
    }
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
          agents: [{ models: ${JSON.stringify(ids)}.map(model => ({model, providerId: 'deepseek', providerName: 'DeepSeek', calls: 1, cost: 2, input: 500000, output: 100000, cacheRead: 150000})) }] };
      }
    };` });
  });
  return { browserContext, base, bridge, directory };
}

test("add and restore a priced rule in an isolated receipt page", async (context) => {
  const { browserContext, base, bridge, directory } = await isolatedPlugin(context);
  const page = await browserContext.newPage();
  await page.addInitScript(`
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write: async ([item]) => {
        window.copiedPng = await item.getType("image/png");
        window.copiedTypes = item.types;
      } },
    });
  `);
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`${error.message}\n${error.stack || ""}`));
  await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  const modelTab = page.locator('[role="tab"][data-settings-tab="models"]');
  await modelTab.click();
  await page.waitForFunction(() => document.querySelector('[data-settings-tab="models"]')?.getAttribute("aria-selected") === "true");
  await page.locator("#model-config-root").waitFor({ state: "visible" });
  const searchModels = page.getByRole("combobox", { name: "搜索模型目录" });
  await page.waitForFunction(() => {
    const input = document.querySelector<HTMLInputElement>('[aria-label="搜索模型目录"]');
    return Boolean(input && !input.disabled);
  });
  const addModel = async (id: string) => {
    await searchModels.fill(id);
    await page.locator(`[role="option"][data-key="${id}"]`).waitFor();
    await searchModels.press("ArrowDown");
    await searchModels.press("Enter");
    await page.waitForFunction(() => document.querySelector<HTMLInputElement>('[aria-label="搜索模型目录"]')?.value === "");
    await page.locator(`[aria-label="移除模型 ID ${id}"]`).waitFor();
    await searchModels.press("Tab");
    await page.locator('[role="listbox"][aria-label="模型目录结果"]').waitFor({ state: "detached" });
  };
  await addModel(ids[0]);
  assert.equal(await page.locator('[aria-label="归并显示名称"]').inputValue(), "deepseek");
  await addModel(ids[1]);
  const draft = page.locator("#model-config-root");
  assert.match(await draft.locator('[aria-label="官方计价模型"]').inputValue(), /DeepSeek.*deepseek-flash.*DeepSeek V4\.1 Flash/);
  const draftIds = page.locator('[aria-label="待归并模型 ID"]');
  assert.equal(await draftIds.locator('button[aria-label^="移除模型 ID "]').count(), 2);
  await draftIds.locator(`[aria-label="移除模型 ID ${ids[1]}"]`).click();
  assert.equal(await draftIds.locator('button[aria-label^="移除模型 ID "]').count(), 1);
  await addModel(ids[1]);
  assert.equal(await draftIds.locator('button[aria-label^="移除模型 ID "]').count(), 2);
  await page.locator('#model-config-root button').filter({ hasText: "添加归并规则" }).click();
  assert.deepEqual(errors, []);
  await page.waitForFunction(() => JSON.parse(sessionStorage.getItem("options") || "{}").modelMappings?.some((mapping: { ids: string[] }) => mapping.ids.length === 2));
  await page.reload();
  await modelTab.click();
  assert.match(await page.innerText("#model-config-root"), /\$0\.2709/);
  const pricesReloaded = page.waitForResponse((response) => response.url().includes("/api/metadata/prices?refresh=1") && response.ok());
  await page.getByRole("button", { name: "重新读取价格和模型目录" }).click();
  await pricesReloaded;
  await page.locator("#model-price-source-status").filter({ hasText: /3 个官方价格/ }).waitFor();
  assert.match(await page.innerText("#model-price-source-status"), /3 个官方价格/);
  const savedRules = page.locator('[aria-label="已保存的模型归并规则"]');
  const deepseekRule = savedRules.locator("li").filter({ hasText: "deepseek" }).first();
  assert.match(await deepseekRule.locator('[aria-label="官方计价模型 deepseek"]').inputValue(), /DeepSeek.*deepseek-flash/);
  assert.match(await page.innerText("#model-config-root"), /当前区间估算 \$0\.2709/);
  await deepseekRule.locator('[aria-label="官方计价模型 deepseek"]').fill("deepseek-flash");
  await page.locator('[role="option"][data-key="deepseek-flash"]').focus();
  await deepseekRule.locator('[aria-label="官方计价模型 deepseek"]').press("ArrowDown");
  await deepseekRule.locator('[aria-label="官方计价模型 deepseek"]').press("Enter");
  assert.match(await deepseekRule.innerText(), /当前区间估算 \$0\.2709/);

  const screenshotDirectory = process.env.RECEIPT_SCREENSHOTS;
  if (screenshotDirectory) await mkdir(screenshotDirectory, { recursive: true });
  const screenshot = async (name: string) => {
    if (screenshotDirectory) await page.screenshot({ path: path.join(screenshotDirectory, name), fullPage: true });
  };
  const assertLayout = async (width: number, { dark = false, screenshotName }: { dark?: boolean; screenshotName?: string } = {}) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    await modelTab.click();
    await page.locator('[aria-label="deepseek 上游模型 ID"]').waitFor();
    if (screenshotName) await screenshot(screenshotName);
    assert.equal(await page.locator(".settings-panel:visible").count(), 1,
      `${width}px should render only the selected settings panel`);
    const layout = await page.evaluate(() => {
      const frame = document.querySelector("#receipt-frame")?.getBoundingClientRect();
      const controls = document.querySelector(".sidebar")?.getBoundingClientRect();
      const viewport = window.innerWidth;
      const scrollWidth = document.scrollingElement?.scrollWidth || document.documentElement.scrollWidth;
      const overflowing = [...document.querySelectorAll<HTMLElement>("body *")]
        .map((node) => ({ node, rect: node.getBoundingClientRect() }))
        .filter(({ node, rect }) => rect.width && (rect.left < -1 || rect.right > viewport + 1))
        .slice(0, 24)
        .map(({ node, rect }) => {
          const styles = getComputedStyle(node);
          const parent = node.parentElement?.getBoundingClientRect();
          return `${node.tagName.toLowerCase()}${node.getAttribute("data-slot") ? `[data-slot=${node.getAttribute("data-slot")}]` : ""} ${Math.round(rect.left)}..${Math.round(rect.right)} ${styles.width}/${styles.minWidth} parent ${Math.round(parent?.left ?? 0)}..${Math.round(parent?.right ?? 0)} ${node.textContent?.trim().slice(0, 48)}`;
        });
      return {
        viewport,
        scrollWidth,
        frame: frame && { left: frame.left, right: frame.right, width: frame.width, top: frame.top },
        controls: controls && { left: controls.left, right: controls.right, width: controls.width, top: controls.top },
        overflowing,
      };
    });
    assert.ok(layout.scrollWidth <= layout.viewport + 1, `${width}px page overflows horizontally: ${layout.overflowing.join(" | ")}`);
    assert.ok(layout.frame, `receipt-frame is visible at ${width}px`);
    assert.ok(layout.controls, `controls are visible at ${width}px`);
    assert.ok(layout.frame.left >= -1 && layout.frame.right <= layout.viewport + 1, `receipt-frame exceeds ${width}px viewport`);
    assert.ok(layout.controls.left >= -1 && layout.controls.right <= layout.viewport + 1, `controls exceed ${width}px viewport`);
    if (width >= 1440) assert.ok(layout.controls.width >= 400, "desktop settings panel should remain usable");
    if (width <= 1360) {
      assert.ok(layout.controls.top <= layout.frame.top + 1,
        `${width}px settings should precede preview (${layout.controls.top} vs ${layout.frame.top})`);
    }
    const modelSelect = await page.getByRole("combobox", { name: "搜索模型目录" }).boundingBox();
    const periodLabels = await page.locator('[data-period="month"]').evaluate((node) => ({
      label: getComputedStyle(node.querySelector(".period-label")!).display,
      compact: getComputedStyle(node.querySelector(".period-compact")!).display,
    }));
    assert.equal(periodLabels.label !== "none", width > 520);
    assert.equal(periodLabels.compact !== "none", width <= 520);
    assert.ok(modelSelect && modelSelect.width >= 150,
      `model selector is too narrow at ${width}px (${modelSelect?.width ?? "missing"})`);
    const priceUrl = await page.getByRole("textbox", { name: "价格接口" }).boundingBox();
    assert.ok(priceUrl && priceUrl.width >= 150,
      `price URL input is too narrow at ${width}px (${priceUrl?.width ?? "missing"})`);
    const tabIds = await page.locator('[role="tab"][data-settings-tab]').evaluateAll((tabs) => (
      tabs.map((tab) => (tab as HTMLElement).dataset.settingsTab || "")
    ));
    const tabLayout = await page.locator('[role="tab"][data-settings-tab]').evaluateAll((tabs) => {
      const list = tabs[0]?.parentElement?.getBoundingClientRect();
      return tabs.map((tab) => {
        const rect = tab.getBoundingClientRect();
        return { visible: rect.width > 0 && rect.height > 0, left: rect.left, right: rect.right, listLeft: list?.left, listRight: list?.right };
      });
    });
    assert.equal(tabLayout.length, 6, "all settings tabs should be present");
    for (const tab of tabLayout) {
      assert.ok(tab.visible, `settings tab should remain visible at ${width}px`);
      assert.ok(tab.left >= (tab.listLeft || 0) - 1 && tab.right <= (tab.listRight || width) + 1,
        `settings tab should fit inside its HeroUI list at ${width}px`);
    }
    const tabLabels = new Map([
      ["overview", "概览"],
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
      const panelTabId = await page.locator('[role="tabpanel"]:visible').getAttribute("aria-labelledby");
      assert.ok(tabLabels.has(tabId), `Unexpected settings key: ${tabId}`);
      assert.equal(panelTabId, selectedTabId, `${tabId} should activate its matching settings panel`);
      const tabScrollWidth = await page.evaluate(() => document.scrollingElement?.scrollWidth || document.documentElement.scrollWidth);
      assert.ok(tabScrollWidth <= width + 1, `${tabId} overflows horizontally at ${width}px`);
    }
    await modelTab.click();
  };

  await screenshot("receipt-model-1440.png");
  for (const width of [1600, 1440, 1024, 768, 390, 320]) {
    await assertLayout(width, { screenshotName: width === 1024 ? "receipt-model-1024.png" : width === 390 ? "receipt-model-390.png" : undefined });
  }
  await assertLayout(1440, { dark: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.locator('[role="tab"][data-settings-tab="modules"]').click();
  await screenshot("receipt-modules-1440.png");
  await page.locator('[role="tab"][data-settings-tab="export"]').click();
  await screenshot("receipt-export-1440.png");

  const selectByLabel = async (label: string, option: RegExp) => {
    await page.getByRole("button", { name: new RegExp(label) }).click();
    await page.getByRole("option", { name: option }).click();
  };
  await page.locator('[role="tab"][data-settings-tab="content"]').click();
  await selectByLabel("Token 显示格式", /紧凑单位/);
  await selectByLabel("Token 单位换算", /自动/);
  await page.waitForFunction(() => document.querySelector(".module-tokens .receipt-line.strong .receipt-line-value")?.textContent?.includes("1.5M"));
  await selectByLabel("Token 显示格式", /完整单位/);
  await selectByLabel("Token 单位换算", /百万 Token/);
  await page.waitForFunction(() => document.querySelector(".module-tokens .receipt-line.strong .receipt-line-value")?.textContent?.includes("1.5 M tokens"));
  await selectByLabel("Token 显示格式", /分组数字/);
  await selectByLabel("Token 单位换算", /^Token$/);

  await page.locator('[role="tab"][data-settings-tab="export"]').click();
  await selectByLabel("图片格式", /PNG/);
  await selectByLabel("清晰度", /2×/);
  await page.getByRole("button", { name: "复制渲染图片" }).click();
  await page.locator(".settings-panel:visible [role='status']").filter({ hasText: /图片已复制/ }).waitFor();
  assert.deepEqual(await page.evaluate(() => (window as typeof window & { copiedTypes?: string[] }).copiedTypes), ["image/png"]);
  const copiedImage = await page.evaluate(async () => {
    const blob = (window as typeof window & { copiedPng?: Blob }).copiedPng;
    if (!blob) return null;
    const image = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(image, 0, 0);
    const stamp = document.querySelector(".receipt-stamp")?.getBoundingClientRect();
    const receipt = document.querySelector("#receipt")?.getBoundingClientRect();
    if (!stamp || !receipt) return null;
    const left = Math.max(0, Math.floor((stamp.left - receipt.left) * image.width / receipt.width));
    const top = Math.max(0, Math.floor((stamp.top - receipt.top) * image.height / receipt.height));
    const width = Math.min(image.width - left, Math.ceil(stamp.width * image.width / receipt.width));
    const height = Math.min(image.height - top, Math.ceil(stamp.height * image.height / receipt.height));
    const pixels = context.getImageData(left, top, width, height).data;
    let chroma = 0;
    let sampled = 0;
    for (let offset = 0; offset < pixels.length; offset += 4) {
      const red = pixels[offset];
      const green = pixels[offset + 1];
      const blue = pixels[offset + 2];
      if (Math.min(red, green, blue) >= 190) continue;
      sampled += 1;
      chroma = Math.max(chroma, Math.max(red, green, blue) - Math.min(red, green, blue));
    }
    return { width: image.width, height: image.height, sampled, chroma };
  });
  assert.ok(copiedImage && copiedImage.width > 0 && copiedImage.height > 0, "clipboard should contain a rendered PNG");
  assert.ok(copiedImage.sampled > 0, "clipboard should render an icon in the receipt");
  assert.ok(copiedImage.chroma <= 16, `printed icons in the copied PNG should remain effectively monochrome (chroma ${copiedImage.chroma})`);
  await page.getByRole("button", { name: "PNG 导出小票" }).click();
  const exportStatus = page.locator(".settings-panel:visible [role='status']").filter({ hasText: /PNG 已生成|导出失败/ });
  await exportStatus.waitFor({ timeout: 15_000 });
  assert.match(await exportStatus.innerText(), /PNG 已生成/);
  const exportedFiles = await readdir(directory);
  assert.ok(exportedFiles.some((name) => /^magpie-receipt-.*\.png$/.test(name)), "PNG export should stay inside the isolated test directory");

  for (const period of ["month", "all"]) {
    await page.locator(`[data-period="${period}"]`).click();
    await page.waitForFunction((selectedPeriod) => (
      document.querySelector(`[data-period="${selectedPeriod}"]`)?.getAttribute("data-selected") === "true"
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
  const today = await page.evaluate(() => new Intl.DateTimeFormat("sv-SE").format(new Date()));
  const currentMonth = today.slice(0, 7).replace("-", "/");
  const monthCount = (Number(today.slice(0, 4)) - 2023) * 12 + Number(today.slice(5, 7));
  assert.equal(allPeriods, monthCount, "all history should include every month since January 2023");
  assert.match(await page.innerText("#receipt-period-text"), new RegExp(`全部历史 · 2023-01-01 00:00:00 — ${today} \\d{2}:\\d{2}:\\d{2}`));
  assert.match(await page.locator(".trend-caption").innerText(), new RegExp(`共 ${monthCount} 个月`));
  assert.match(await page.locator(".trend-caption").innerText(), new RegExp(`2023/01 至 ${currentMonth} · 共 ${monthCount} 个月`));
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
  await page.locator(".module-models .receipt-model-row").first().waitFor();
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    const tabs = await page.getByRole("tab").evaluateAll((nodes) => nodes.map((tab) => {
      const range = document.createRange();
      range.selectNodeContents(tab.firstChild!);
      return { top: tab.getBoundingClientRect().top, lines: range.getClientRects().length, overflow: tab.scrollWidth > tab.clientWidth };
    }));
    assert.equal(tabs.length, 6);
    assert.ok(tabs.every((tab) => tab.top === tabs[0].top && tab.lines === 1 && !tab.overflow), `settings tabs must fit on one line at ${width}px`);
    for (const selector of [".module-models .receipt-model-row", ".module-providers .receipt-provider-row"]) {
      const rows = await page.locator(selector).evaluateAll((nodes) => nodes.map((node) => {
        const content = node.querySelector(":scope > div > div");
        const label = content?.children[0]?.getBoundingClientRect();
        const value = content?.children[1]?.getBoundingClientRect();
        return label && value ? { labelRight: label.right, valueLeft: value.left } : null;
      }));
      assert.ok(rows.length > 0, `${selector} should render rows at ${width}px`);
      for (const row of rows.filter(Boolean)) {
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
  await page.locator('[role="tab"][data-settings-tab="models"]').click();
  await page.locator('[aria-label="已保存的模型归并规则"]').locator("li").nth(23).waitFor();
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

test("HTTP plugin copies a full-size PNG without the async clipboard API", async (context) => {
  const { browserContext, base, bridge } = await isolatedPlugin(context);
  const lan = await browserContext.newPage();
  lan.setDefaultTimeout(10_000);
  const lanBridge = bridge.replace(base, "http://receipt.test");
  await lan.route("http://receipt.test/host", (route) => route.fulfill({
    contentType: "text/html",
    body: `<textarea></textarea><iframe width="1200" height="800" src="/?bridge=${encodeURIComponent(lanBridge)}"></iframe>`,
  }));
  await lan.goto("http://receipt.test/host", { waitUntil: "domcontentloaded" });
  const plugin = lan.frameLocator("iframe");
  await plugin.locator('[data-settings-tab="export"]').click();
  assert.equal(await plugin.locator("body").evaluate(() => window.isSecureContext), false);
  const height = await plugin.locator("#receipt").evaluate(async (node) => {
    await document.fonts.ready;
    return Math.ceil(parseFloat(getComputedStyle(node).height));
  });
  await plugin.getByRole("button", { name: "复制渲染图片" }).click();
  await plugin.getByText("图片已复制，可以直接粘贴。", { exact: true }).first().waitFor();
  assert.equal(await plugin.locator("iframe").count(), 0);
  await lan.evaluate(() => {
    document.addEventListener("paste", async (event) => {
      event.preventDefault();
      const png = event.clipboardData?.files[0];
      const image = png?.type === "image/png" ? await createImageBitmap(png) : null;
      document.body.dataset.dimensions = image ? `${image.width}x${image.height}` : String(event.clipboardData?.types);
    }, { once: true });
  });
  await lan.locator("textarea").press("ControlOrMeta+v");
  await lan.waitForFunction(() => document.body.dataset.dimensions !== undefined);
  assert.equal(await lan.locator("body").getAttribute("data-dimensions"), `1440x${height * 2}`);
});
