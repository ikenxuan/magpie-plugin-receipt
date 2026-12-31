import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { closeSettings, openSettings } from "./settings.ts";
import { THEME_GROUPS } from "../web/appearance/themes.ts";
import {
  FONT_CATEGORIES,
  FONTS,
  RECEIPT_LAYOUTS,
  RECEIPT_THEMES,
  type ReceiptModule,
} from "../web/domain/core.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const legacyPriceUrl = "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-legacy.json";
const endpoints = new Map([
  [
    "/llm-metadata/api/i18n/zh/newapi/vendors.json",
    {
      success: true,
      data: [{ name: "DeepSeek", description: "深度求索", status: 1 }],
    },
  ],
  [
    "/llm-metadata/api/i18n/zh/newapi/models.json",
    {
      success: true,
      data: [
        {
          model_name: "deepseek-flash",
          vendor_name: "DeepSeek",
          description: "DeepSeek Flash",
          tags: "推理,工具",
          status: 1,
        },
      ],
    },
  ],
  [
    "/llm-metadata/api/newapi/ratio_config-v1-base.json",
    {
      success: true,
      data: { billing_expr: { "deepseek-flash": "p * 0.15 + cr * 0.003 + c * 0.6" } },
    },
  ],
]);

test("standalone Web app renders examples, imports usage and persists settings", async (context) => {
  const server = await preview({
    configFile: path.join(root, "vite.config.ts"),
    preview: { host: "127.0.0.1", port: 0, strictPort: true },
  });
  context.after(() => server.close());
  const address = server.httpServer.address() as AddressInfo | null;
  assert.ok(
    address && address.address === "127.0.0.1",
    "preview must bind to loopback on an ephemeral port",
  );
  const origin = `http://127.0.0.1:${address.port}`;

  const browser = await chromium.launch(
    process.env.RECEIPT_BROWSER
      ? { executablePath: process.env.RECEIPT_BROWSER }
      : { channel: "chrome" },
  );
  context.after(() => browser.close());
  await context.test(
    "all font weights load offline and receipt fonts preserve their character grids",
    async (fonts) => {
      const page = await browser.newPage({ serviceWorkers: "block" });
      fonts.after(() => page.close());
      await page.route("**/*", (route) =>
        new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
      );
      await page.goto(origin);
      await page.locator('#connection-indicator[data-state="live"]').waitFor({ state: "attached" });
      const expectedFaces = FONTS.flatMap(({ family, files }) =>
        files.map(({ weight }) => `${family}:${weight}`),
      );
      const loadedFaces = await page.evaluate(async () => {
        const faces = await Promise.all([...document.fonts].map((face) => face.load()));
        return faces.map((face) => `${face.family.replaceAll('"', "")}:${face.weight}`);
      });
      for (const face of expectedFaces) assert.ok(loadedFaces.includes(face), `missing ${face}`);
      const fontFamilies = [
        "Inconsolata",
        "Share Tech Mono",
        "JetBrains Mono",
        "Sometype Mono",
        ...FONTS.filter(({ category }) => category === "cjk").map(({ family }) => family),
        "DotGothic16",
        "Workbench",
      ];
      const measurements = await page.evaluate(async (families) => {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d")!;
        const sample = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz¥$.,:/-";
        return Promise.all(
          families.map(async (family) => {
            const font = `400 40px "${family}"`;
            const chinese = family.startsWith("Fusion Pixel") ? "账單費用" : "";
            context.font = font;
            const widths = Array.from(sample, (character) => context.measureText(character).width);
            const cjkWidths = Array.from(
              chinese,
              (character) => context.measureText(character).width,
            );
            return { family, widths, cjkWidths };
          }),
        );
      }, fontFamilies);
      for (const { family, widths, cjkWidths } of measurements) {
        assert.ok(widths[0] <= 24.1, `${family} should not exceed 0.6em per Latin character`);
        assert.ok(
          widths.every((width) => Math.abs(width - widths[0]) < 0.05),
          `${family} Latin text should be monospaced`,
        );
        assert.ok(
          cjkWidths.every((width) => Math.abs(width - widths[0] * 2) < 0.05),
          `${family} Chinese text should use a full-width grid`,
        );
      }
    },
  );
  await context.test(
    "settings pages slide in both directions without a scrollbar shift or stale panels",
    async (motion) => {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 1340 },
        reducedMotion: "no-preference",
        serviceWorkers: "block",
      });
      motion.after(() => page.close());
      page.setDefaultTimeout(8_000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.stack || error.message));
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin === origin) return route.continue();
        const metadata = endpoints.get(url.pathname);
        return url.origin === "https://basellm.github.io" && metadata
          ? route.fulfill({ json: metadata })
          : route.abort();
      });
      await page.clock.install();
      await page.goto(origin);
      await page.locator('#connection-indicator[data-state="live"]').waitFor({ state: "attached" });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.clock.pauseAt(Date.now() + 60_000);

      const viewport = page.locator("[data-settings-pages]");
      const layout = () =>
        viewport.evaluate((stage) => {
          const frame = stage.getBoundingClientRect();
          const sidebar = stage.closest<HTMLElement>('.sidebar > [data-slot="scroll-shadow"]')!;
          const root = document.documentElement;
          return {
            widths: [root.clientWidth, sidebar.clientWidth, stage.clientWidth],
            scrollbars: [
              getComputedStyle(root).scrollbarWidth,
              getComputedStyle(sidebar).scrollbarWidth,
            ],
            shadow: {
              mode: sidebar.dataset.scrollShadowMode,
              faded:
                sidebar.hasAttribute("data-top-scroll") ||
                sidebar.hasAttribute("data-bottom-scroll") ||
                sidebar.hasAttribute("data-top-bottom-scroll"),
            },
            horizontalOverflow: Math.max(
              root.scrollWidth - root.clientWidth,
              sidebar.scrollWidth - sidebar.clientWidth,
            ),
            scrollable:
              /auto|scroll/.test(getComputedStyle(sidebar).overflowY) &&
              sidebar.scrollHeight > sidebar.clientHeight + 1,
            panels: stage.querySelectorAll('[role="tabpanel"]').length,
            pages: [...stage.querySelectorAll<HTMLElement>("[data-settings-page]")].map(
              (wrapper) => {
                const bounds = wrapper.getBoundingClientRect();
                const content = wrapper.querySelector<HTMLElement>(".settings-panel")!;
                return {
                  id: wrapper.dataset.settingsPage,
                  offset: bounds.left - frame.left,
                  inert: Boolean(content.closest("[inert]")),
                  visible:
                    content.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
                    Math.min(frame.right, bounds.right) - Math.max(frame.left, bounds.left) > 1,
                };
              },
            ),
          };
        });
      const initial = await layout();
      assert.equal(initial.scrollable, false, "the short overview should fit the sidebar");
      const checkFrame = async (selected: string, outgoing?: string, direction = 1) => {
        const frame = await layout();
        assert.deepEqual(
          frame.scrollbars,
          ["none", "none"],
          "document and sidebar scrollbars must stay hidden",
        );
        assert.deepEqual(
          frame.shadow,
          { mode: "manual", faded: false },
          "the sticky tabs must not fade behind a scroll shadow",
        );
        assert.deepEqual(
          frame.widths,
          initial.widths,
          "switching between short and tall tabs must not narrow the content",
        );
        assert.ok(
          frame.horizontalOverflow <= 1,
          `sliding pages must stay clipped: ${JSON.stringify(frame)}`,
        );
        assert.equal(frame.panels, 1, "only the current page should expose a tabpanel");
        assert.equal(frame.pages.length, outgoing ? 2 : 1);
        const current = frame.pages.find((item) => item.id === selected);
        assert.ok(
          current?.visible && !current.inert,
          `expected active ${selected} page: ${JSON.stringify(frame)}`,
        );
        if (outgoing) {
          const previous = frame.pages.find((item) => item.id === outgoing);
          assert.ok(
            previous?.visible && previous.inert,
            "the outgoing page should remain visible but not interactive",
          );
          assert.ok(
            previous.offset * direction < -1 && current.offset * direction > 1,
            `incorrect slide direction: ${JSON.stringify(frame)}`,
          );
        } else {
          assert.ok(
            Math.abs(current.offset) < 1,
            "the selected page should settle flush with the viewport",
          );
        }
        return frame;
      };
      const select = (id: string) => page.locator(`[data-settings-tab="${id}"]`).click();
      await select("modules");
      await page.clock.runFor(96);
      await checkFrame("modules", "overview");
      await page.clock.runFor(500);
      assert.equal(
        (await checkFrame("modules")).scrollable,
        true,
        "long settings must still scroll without a visible scrollbar",
      );
      const costModuleCard = page.locator('[data-module-id="cost"]');
      const costReceiptSection = page.locator('#receipt-preview [data-receipt-module="cost"]');
      await costModuleCard.hover();
      await page.waitForFunction(() =>
        document
          .querySelector('#receipt-preview [data-receipt-module="cost"]')
          ?.hasAttribute("data-highlighted"),
      );
      assert.match(
        (await costModuleCard.locator('[data-slot="card"]').getAttribute("class")) || "",
        /card--tertiary/,
        "hovered enabled modules should highlight their HeroUI card",
      );
      assert.equal(
        await costReceiptSection.evaluate(
          (element) => getComputedStyle(element, "::before").animationName,
        ),
        "receipt-module-breathe",
        "the corresponding receipt module should breathe while hovered",
      );
      await page.mouse.move(0, 0);
      await page.waitForFunction(
        () =>
          !document
            .querySelector('#receipt-preview [data-receipt-module="cost"]')
            ?.hasAttribute("data-highlighted"),
      );
      const costDragHandle = costModuleCard.getByRole("button", { name: "拖动排序费用总额" });
      await costDragHandle.hover();
      await page.clock.runFor(1);
      await page
        .getByRole("tooltip")
        .filter({ hasText: "拖动排序，或按空格键拿起和放下" })
        .waitFor();
      const moveCostTooltipTrigger = page.getByRole("button", { name: "下移费用总额" });
      await moveCostTooltipTrigger.hover();
      await page.clock.runFor(1);
      await page.getByRole("tooltip").filter({ hasText: "下移一位" }).waitFor();
      await page.mouse.move(0, 0);
      const moduleOrder = () =>
        page
          .locator('[aria-label="票面图层顺序"] [data-module-id]')
          .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.moduleId));
      assert.deepEqual(
        await moduleOrder(),
        ["cost", "calls", "tokens", "models", "providers", "barcode", "footer"],
        "enabled receipt modules should expose their current order",
      );
      const moveCostDown = page.getByRole("button", { name: "下移费用总额" });
      await moveCostDown.focus();
      await moveCostDown.press("Enter");
      await page.waitForFunction(
        () =>
          [
            ...document.querySelectorAll<HTMLElement>(
              '[aria-label="票面图层顺序"] [data-module-id]',
            ),
          ]
            .slice(0, 2)
            .map((item) => item.dataset.moduleId)
            .join(",") === "calls,cost",
      );
      await page.clock.runFor(1200);
      await page.waitForFunction(() => {
        const modules = JSON.parse(localStorage.getItem("receipt-options") || "{}").modules || [];
        return (
          modules
            .filter((module: { enabled: boolean }) => module.enabled)
            .slice(0, 2)
            .map((module: { id: string }) => module.id)
            .join(",") === "calls,cost"
        );
      });
      assert.deepEqual(
        (await moduleOrder()).slice(0, 2),
        ["calls", "cost"],
        "keyboard-accessible move controls should persist the new order",
      );
      const moveCostUp = page.getByRole("button", { name: "上移费用总额" });
      await moveCostUp.focus();
      await moveCostUp.press("Enter");
      await page.waitForFunction(
        () =>
          [
            ...document.querySelectorAll<HTMLElement>(
              '[aria-label="票面图层顺序"] [data-module-id]',
            ),
          ]
            .slice(0, 2)
            .map((item) => item.dataset.moduleId)
            .join(",") === "cost,calls",
      );
      await page.clock.runFor(1200);
      await page.waitForFunction(() => {
        const modules = JSON.parse(localStorage.getItem("receipt-options") || "{}").modules || [];
        return (
          modules
            .filter((module: { enabled: boolean }) => module.enabled)
            .slice(0, 2)
            .map((module: { id: string }) => module.id)
            .join(",") === "cost,calls"
        );
      });
      await select("overview");
      await page.clock.runFor(96);
      await checkFrame("overview", "modules", -1);
      await select("modules");
      await page.clock.runFor(600);
      await checkFrame("modules");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await select("overview");
      await page.clock.runFor(16);
      await checkFrame("overview");
      assert.deepEqual(errors, []);
    },
  );

  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(8_000);
  const pageErrors: string[] = [];
  const blockedExternal: string[] = [];
  const metadataRequests: string[] = [];
  let delayNextPriceResponse = true;
  let failPriceRequests = false;
  const screenshotDirectory = process.env.RECEIPT_SCREENSHOTS;
  if (screenshotDirectory) await mkdir(screenshotDirectory, { recursive: true });
  const screenshot = async (name: string, fullPage = true) => {
    if (!screenshotDirectory) return;
    if (fullPage) await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: path.join(screenshotDirectory, name),
      fullPage,
      animations: "disabled",
    });
  };
  page.on("pageerror", (error) => pageErrors.push(error.stack || error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    const metadata = endpoints.get(url.pathname);
    if (url.origin === "https://basellm.github.io" && metadata) {
      metadataRequests.push(url.pathname);
      if (
        delayNextPriceResponse &&
        url.pathname === "/llm-metadata/api/newapi/ratio_config-v1-base.json"
      ) {
        delayNextPriceResponse = false;
        await new Promise((resolve) => setTimeout(resolve, 750));
      }
      if (
        failPriceRequests &&
        url.pathname === "/llm-metadata/api/newapi/ratio_config-v1-base.json"
      ) {
        return route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ success: false }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(metadata),
      });
    }
    blockedExternal.push(url.href);
    return route.abort();
  });

  await page.addInitScript((priceConfigUrl) => {
    if (localStorage.getItem("receipt-options") === null) {
      localStorage.setItem(
        "receipt-options",
        JSON.stringify({
          priceConfigUrl,
          themeId: "thermal",
          background: "image",
          backgroundId: "legacy.png",
          backgroundFit: "cover",
          servicePort: 46222,
        }),
      );
    }
  }, legacyPriceUrl);
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  const initialRefreshButton = page.getByRole("button", { name: "正在刷新用量和模型目录" });
  await initialRefreshButton.waitFor();
  assert.equal(
    await initialRefreshButton.isDisabled(),
    true,
    "refresh should be disabled while initial metadata is loading",
  );
  assert.equal(
    await initialRefreshButton.evaluate((button) =>
      button.parentElement?.getAttribute("aria-busy"),
    ),
    "true",
    "initial metadata loading should be announced as busy",
  );
  await page.locator("#last-updated").waitFor();
  const receipt = page.locator("#receipt");
  await receipt.waitFor({ state: "visible" });
  await page.waitForFunction(() => {
    const node = document.querySelector("#receipt");
    return (
      node?.getAttribute("aria-busy") === "false" && Boolean(node.querySelector(".total-cost"))
    );
  });
  assert.match(
    await page.locator(".total-cost").innerText(),
    /[1-9]/,
    "example usage should show a nonzero total",
  );
  assert.match(await page.locator("#receipt-period-text").innerText(), /\d{4}-\d{2}-\d{2}/);
  assert.match(
    await page.locator(".module-models").innerText(),
    /deepseek|claude/i,
    "example model usage should be visible",
  );
  assert.match(await page.locator("body").innerText(), /示例/);
  await page.waitForFunction(
    () => document.querySelector("#connection-indicator")?.getAttribute("data-state") === "live",
  );
  await page.locator("#last-updated").filter({ hasText: "Web 示例账单 · 当前区间" }).waitFor();
  await screenshot("receipt-workspace-1440.png");
  const refreshButton = page.getByRole("button", { name: "刷新用量和模型目录", exact: true });
  await refreshButton.waitFor();
  await page.waitForFunction(
    () =>
      !Object.hasOwn(JSON.parse(localStorage.getItem("receipt-options") || "{}"), "priceConfigUrl"),
  );
  const migrated = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("receipt-options") || "{}"),
  );
  assert.equal(migrated.servicePort, 46222);
  assert.equal(migrated.layout, "thermal", "legacy theme-only settings should keep their layout");
  assert.equal(await receipt.getAttribute("data-receipt-layout"), "thermal");
  assert.ok(
    !["background", "backgroundId", "backgroundFit"].some((key) => Object.hasOwn(migrated, key)),
  );
  assert.deepEqual(
    [...metadataRequests].sort(),
    [...endpoints.keys()].sort(),
    "initial load must ignore the legacy price URL and request each official source once",
  );
  const waitForMetadataRefresh = () =>
    Promise.all(
      [...endpoints.keys()].map((endpoint) =>
        page.waitForResponse(
          (response) => new URL(response.url()).pathname === endpoint && response.ok(),
        ),
      ),
    );
  delayNextPriceResponse = true;
  const initialRefreshResponses = waitForMetadataRefresh();
  await refreshButton.click();
  const refreshingButton = page.getByRole("button", { name: "正在刷新用量和模型目录" });
  await refreshingButton.waitFor();
  assert.equal(
    await refreshingButton.isDisabled(),
    true,
    "refresh should stay disabled while requests are pending",
  );
  assert.equal(
    await refreshingButton.evaluate((button) => button.parentElement?.getAttribute("aria-busy")),
    "true",
    "refresh progress should be announced as busy",
  );
  await initialRefreshResponses;
  await page.locator("#last-updated").filter({ hasText: "用量、模型目录与价格已刷新。" }).waitFor();
  await page
    .locator('[role="status"][aria-live="polite"]')
    .filter({ hasText: "用量、模型目录与价格已刷新。" })
    .waitFor();
  assert.equal(
    await refreshButton.isDisabled(),
    false,
    "refresh control should re-enable after a successful refresh",
  );
  failPriceRequests = true;
  const failedPriceRefresh = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/llm-metadata/api/newapi/ratio_config-v1-base.json" &&
      response.status() === 503,
  );
  await refreshButton.click();
  await failedPriceRefresh;
  await page
    .locator("#last-updated")
    .filter({ hasText: "用量已刷新；部分模型或价格接口读取失败。" })
    .waitFor();
  assert.doesNotMatch(await receipt.innerText(), /价格配置读取失败|次调用缺少价格/);
  failPriceRequests = false;
  const recoveredRefreshResponses = waitForMetadataRefresh();
  await refreshButton.click();
  await recoveredRefreshResponses;
  await page.locator("#last-updated").filter({ hasText: "用量、模型目录与价格已刷新。" }).waitFor();
  await page.locator('[data-settings-tab="appearance"]').click();
  const themePanel = page.getByRole("region", { name: "票面主题" });
  const themeSelect = themePanel.locator('[data-slot="select-trigger"]');
  const layoutPanel = page.getByRole("region", { name: "票面布局" });
  const selectLayout = async (id: string) => {
    const choice = RECEIPT_LAYOUTS.find((item) => item.id === id);
    assert.ok(choice, `missing layout ${id}`);
    await layoutPanel.locator('[data-slot="select-trigger"]').click();
    const option = page.getByRole("option").filter({ hasText: choice.name });
    await option.click();
    await page.locator(`#receipt[data-receipt-layout="${id}"]`).waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    return choice;
  };
  const checkExport = async (width: number, format: "PNG" | "SVG") => {
    await page.locator('[data-settings-tab="export"]').click();
    if (format === "SVG") {
      await page.getByRole("button", { name: /图片格式/ }).click();
      await page.getByRole("option", { name: "SVG" }).click();
    }
    const scale = format === "PNG" ? 2 : 1;
    const height = await receipt.evaluate((paper) =>
      Math.ceil(parseFloat(getComputedStyle(paper).height)),
    );
    const details = page.locator('[data-export-details][data-state="ready"]');
    await details.waitFor({ timeout: 15_000 });
    assert.equal(await details.getAttribute("data-width"), String(width * scale));
    assert.equal(await details.getAttribute("data-height"), String(height * scale));
    assert.match(
      await page.getByRole("button", { name: /清晰度/ }).innerText(),
      new RegExp(`2× · ${width * 2} px`),
    );
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: `${format} 导出小票` }).click();
    const bytes = await readFile(await (await download).path());
    assert.equal(await details.getAttribute("data-bytes"), String(bytes.length));
    if (format === "PNG") {
      assert.equal(bytes.toString("ascii", 1, 4), "PNG");
      assert.equal(bytes.readUInt32BE(16), width * scale);
      assert.equal(bytes.readUInt32BE(20), height * scale);
    } else {
      assert.match(bytes.toString("utf8"), /@font-face\{font-family:"Fusion Pixel 12"/);
      assert.doesNotMatch(bytes.toString("utf8"), /@font-face\{font-family:"Fusion Pixel 8"/);
      const geometry = await page.evaluate((source) => {
        const svg = new DOMParser().parseFromString(source, "image/svg+xml");
        return {
          viewBox: svg.documentElement.getAttribute("viewBox"),
          objectWidth: svg.querySelector("foreignObject")?.getAttribute("width"),
          paperWidth: svg.querySelector<HTMLElement>("#receipt")?.style.width,
        };
      }, bytes.toString("utf8"));
      assert.deepEqual(geometry, {
        viewBox: `0 0 ${width} ${height}`,
        objectWidth: String(width),
        paperWidth: `${width}px`,
      });
    }
    await page.locator('[data-settings-tab="appearance"]').click();
  };
  await page.setViewportSize({ width: 375, height: 812 });
  await openSettings(page, "appearance");
  await layoutPanel.locator('[data-slot="select-trigger"]').click();
  const layoutMenu = page.getByRole("listbox");
  await layoutMenu.waitFor();
  assert.equal(await layoutMenu.getByRole("option").count(), RECEIPT_LAYOUTS.length);
  assert.equal(await layoutMenu.getByRole("group").count(), 3);
  assert.ok(
    await layoutMenu.evaluate((menu) => {
      const bounds = menu.getBoundingClientRect();
      return (
        bounds.left >= -1 &&
        bounds.right <= window.innerWidth + 1 &&
        menu.scrollWidth <= menu.clientWidth + 1
      );
    }),
    "the grouped layout menu should fit the phone viewport",
  );
  await screenshot("receipt-layout-picker-375.png", false);
  await page.keyboard.press("Escape");
  await layoutMenu.waitFor({ state: "hidden" });
  await themeSelect.click();
  const themeMenu = page.getByRole("listbox");
  await themeMenu.waitFor();
  assert.equal(await themeMenu.getByRole("option").count(), RECEIPT_THEMES.length);
  assert.equal(await themeMenu.getByRole("group").count(), THEME_GROUPS.length);
  for (const group of THEME_GROUPS) {
    const section = themeMenu.getByRole("group", { name: group.name, exact: true });
    const presets = RECEIPT_THEMES.filter((preset) => preset.group === group.id);
    assert.equal(await section.getByRole("option").count(), presets.length, group.name);
    for (const preset of presets) {
      assert.equal(await section.getByText(preset.name, { exact: true }).count(), 1, preset.name);
    }
  }
  assert.ok(
    await themeMenu.evaluate((menu) => {
      const bounds = menu.getBoundingClientRect();
      return (
        bounds.left >= -1 &&
        bounds.right <= innerWidth + 1 &&
        menu.scrollWidth <= menu.clientWidth + 1
      );
    }),
    "the grouped theme menu should fit the phone viewport",
  );
  await screenshot("receipt-theme-picker-375.png", false);
  await page.keyboard.press("Escape");
  await themeMenu.waitFor({ state: "hidden" });
  const mobile = await selectLayout("compact");
  await checkExport(mobile.width, "PNG");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await themeSelect.click();
  await page.getByRole("option", { name: /蓝墨账本/ }).click();
  await page.waitForFunction(() => {
    const options = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    return (
      options.themeId === "ledger" &&
      options.layout === "compact" &&
      options.fontId === "jetbrains-mono" &&
      options.paper === "#f4f8fd"
    );
  });
  await themePanel.getByText("深色模式", { exact: true }).click();
  assert.ok(await themePanel.getByRole("radio", { name: /深色模式/ }).isChecked());
  await page.waitForFunction(() => {
    const options = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    return (
      options.layout === "compact" &&
      options.themeMode === "dark" &&
      options.paper === "#111a27" &&
      options.ink === "#e7effa"
    );
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await receipt.locator(".total-cost").waitFor();
  assert.equal(await receipt.getAttribute("data-receipt-layout"), "compact");
  await page.locator('[data-settings-tab="appearance"]').click();
  assert.ok(await themePanel.getByRole("radio", { name: /深色模式/ }).isChecked());
  assert.match(await themeSelect.innerText(), /蓝墨账本/);
  for (const theme of [...RECEIPT_THEMES].reverse()) {
    await themeSelect.click();
    await page.getByRole("option", { name: new RegExp(theme.name) }).click();
    for (const mode of ["dark", "light"] as const) {
      const label = mode === "dark" ? "深色模式" : "浅色模式";
      await themePanel.getByText(label, { exact: true }).click();
      const actual = await receipt.evaluate(async (element) => {
        await document.fonts.ready;
        const style = getComputedStyle(element);
        return {
          layout: element.getAttribute("data-receipt-layout"),
          paper: style.getPropertyValue("--receipt-paper"),
          family: style.fontFamily.split(",")[0].replaceAll('"', ""),
          overflow: element.scrollWidth - element.clientWidth,
        };
      });
      assert.equal(actual.layout, "compact", "theme and mode must not replace the chosen layout");
      assert.equal(actual.paper, theme[mode].paper);
      assert.equal(actual.family, FONTS.find(({ id }) => id === theme.fontId)?.family);
      assert.ok(actual.overflow <= 1, `${theme.name} ${mode} overflows by ${actual.overflow}px`);
    }
  }
  assert.ok(await themePanel.getByRole("radio", { name: /浅色模式/ }).isChecked());
  await page.waitForFunction(() => {
    const options = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    return (
      options.themeId === "classic" &&
      options.themeMode === "light" &&
      options.fontId === "ibm-plex-mono"
    );
  });
  const wide = await selectLayout("arcade");
  await themeSelect.click();
  await page.getByRole("option", { name: /霓虹灯牌/ }).click();
  await page.waitForFunction(() => {
    const options = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    return (
      options.themeId === "neon" &&
      options.fontId === "fusion-pixel-12" &&
      options.layout === "arcade"
    );
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await receipt.locator(".total-cost").waitFor();
  await page.locator('[data-period="24h"]').click();
  await receipt.locator(".total-cost").waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await screenshot("receipt-neon-wide.png", false);
  await checkExport(wide.width, "SVG");
  await themeSelect.click();
  await page.getByRole("option", { name: /经典热敏/ }).click();
  for (const preset of RECEIPT_LAYOUTS) {
    await selectLayout(preset.id);
    const geometry = await receipt.evaluate((paper) => {
      const title = paper.querySelector<HTMLElement>("#receipt-title-text")!;
      const column = title.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(title);
      const text = range.getBoundingClientRect();
      const [summary, thirdColumn, breakdowns, closing] = [
        [".module-cost", ".module-calls"],
        [".module-calls", ".module-tokens"],
        [".module-models", ".module-providers"],
        [".barcode-wrap", ".receipt-signature"],
      ].map(([left, right]) => {
        const first = paper.querySelector(left)!.getBoundingClientRect();
        const second = paper.querySelector(right)!.getBoundingClientRect();
        return Math.abs(first.top - second.top) < 1 && first.right < second.left;
      });
      const amounts = [
        ...paper.querySelectorAll<HTMLElement>(".receipt-model-row [data-fit-number]"),
      ];
      const details = paper.querySelector(".module-models .receipt-section-body")!;
      const applications = [...details.querySelectorAll(".receipt-application")];
      return {
        title: title.textContent,
        titleFits:
          title.offsetHeight <= parseFloat(getComputedStyle(title).lineHeight) + 1 &&
          text.left >= column.left - 1 &&
          text.right <= column.right + 1,
        theme: getComputedStyle(paper).getPropertyValue("--receipt-paper"),
        summary,
        thirdColumn,
        breakdowns,
        closing,
        tables: paper.querySelectorAll(".receipt-breakdown-table").length,
        split:
          applications[0].getBoundingClientRect().right <
          applications[1].getBoundingClientRect().left,
        pricesFit:
          amounts.length > 0 &&
          amounts.every(
            (amount) =>
              parseFloat(getComputedStyle(amount).fontSize) >= 23 &&
              amount.scrollWidth <= amount.clientWidth + 1,
          ),
        overflow: paper.scrollWidth - paper.clientWidth,
      };
    });
    const parallel = ["paired", "compare", "board"].includes(preset.flow);
    assert.equal(geometry.title, "近 24 小时账单");
    assert.ok(geometry.titleFits, `${preset.name} 24-hour title must fit its column on one line`);
    assert.equal(geometry.theme, RECEIPT_THEMES[0].light.paper);
    assert.equal(geometry.summary, parallel, `${preset.name} summary columns`);
    assert.equal(geometry.thirdColumn, preset.flow === "board", `${preset.name} third column`);
    assert.equal(
      geometry.breakdowns,
      ["compare", "board"].includes(preset.flow),
      `${preset.name} details`,
    );
    assert.equal(geometry.closing, parallel, `${preset.name} signature`);
    assert.equal(geometry.tables, preset.details === "table" ? 2 : 0, `${preset.name} tables`);
    assert.equal(geometry.split, preset.details === "split", `${preset.name} application columns`);
    assert.ok(geometry.pricesFit, `${preset.name} long IDs must not squeeze amounts`);
    assert.ok(geometry.overflow <= 1, `${preset.name} content must fit the paper`);
    if (screenshotDirectory) {
      await page.locator("#receipt-frame").screenshot({
        path: path.join(screenshotDirectory, `receipt-layout-${preset.id}.png`),
        animations: "disabled",
        style: ".workspace-shell > header { visibility: hidden; }",
      });
    }
  }
  await page.locator('[data-period="day"]').click();
  await themePanel.getByText("深色模式", { exact: true }).click();
  await selectLayout("terminal");
  assert.equal(
    await receipt.evaluate((paper) => getComputedStyle(paper).getPropertyValue("--receipt-paper")),
    RECEIPT_THEMES[0].dark.paper,
  );
  await screenshot("receipt-layout-wide-dark.png", false);
  await themePanel.getByText("浅色模式", { exact: true }).click();
  await selectLayout("classic");
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await openSettings(page, "appearance");
    const colorTriggers = await page
      .locator('[data-slot="color-picker-trigger"]')
      .evaluateAll((triggers) =>
        triggers.map((trigger) => {
          const label = trigger.querySelector('[data-slot="label"]')!;
          const range = document.createRange();
          range.selectNodeContents(label);
          const labelBounds = label.getBoundingClientRect();
          const triggerBounds = trigger.getBoundingClientRect();
          return {
            text: trigger.textContent,
            label: label.textContent,
            lines: range.getClientRects().length,
            labelFits:
              labelBounds.left >= triggerBounds.left && labelBounds.right <= triggerBounds.right,
            children: [...trigger.children].map((child) => child.getAttribute("data-slot")),
          };
        }),
      );
    assert.equal(colorTriggers.length, 3);
    assert.ok(
      colorTriggers.every(
        (trigger) => trigger.lines === 1 && trigger.labelFits && trigger.text === trigger.label,
      ),
      `${width}px color labels should stay intact without extra hex values in the trigger: ${JSON.stringify(colorTriggers)}`,
    );
    assert.ok(
      colorTriggers.every((trigger) => trigger.children.join(",") === "color-swatch,label"),
      "color triggers should use the official ColorSwatch + Label example",
    );
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  const paperPicker = page.getByRole("button", { name: /纸张/ }).first();
  await paperPicker.click();
  await page.getByRole("slider").first().waitFor();
  assert.equal(await page.getByRole("textbox", { name: "纸张十六进制颜色" }).count(), 1);
  const colorPopover = page.locator('[data-slot="color-picker-popover"]');
  const initialColorLayout = await page.evaluate(() => {
    const popover = document
      .querySelector('[data-slot="color-picker-popover"]')
      ?.getBoundingClientRect();
    const area = document.querySelector('[data-slot="color-area"]')?.getBoundingClientRect();
    const swatches = document.querySelector<HTMLElement>('[data-slot="color-swatch-picker"]');
    const children = [...document.querySelector('[data-slot="color-picker-popover"]')!.children]
      .map((child) => child.getAttribute("data-slot"))
      .filter(Boolean);
    return {
      popover: popover && { left: popover.left, right: popover.right, width: popover.width },
      areaWidth: area?.width,
      swatchesWidth: swatches?.getBoundingClientRect().width,
      children,
    };
  });
  assert.ok(initialColorLayout.popover, "HeroUI color picker popover should be visible");
  assert.ok(
    initialColorLayout.popover.width <= 320,
    `color picker should remain under 320px at desktop widths: ${JSON.stringify(initialColorLayout)}`,
  );
  assert.ok(
    initialColorLayout.areaWidth &&
      Math.abs(initialColorLayout.areaWidth - (initialColorLayout.popover.width - 16)) <= 1,
    `color area should fill the official popover with equal 8px insets: ${JSON.stringify(initialColorLayout)}`,
  );
  assert.deepEqual(
    initialColorLayout.children,
    ["color-swatch-picker", "color-area", "color-slider", "color-field"],
    "color controls should be direct popover children, without a custom fixed-width wrapper",
  );
  assert.ok(
    initialColorLayout.swatchesWidth &&
      initialColorLayout.swatchesWidth <= initialColorLayout.popover.width - 12,
    `color swatches should wrap inside the HeroUI popover: ${JSON.stringify(initialColorLayout)}`,
  );
  assert.ok(
    initialColorLayout.popover.left >= -1 && initialColorLayout.popover.right <= 1441,
    "color picker should stay within the desktop viewport",
  );
  await screenshot("receipt-color-picker-open-1440.png", false);
  await page.getByRole("textbox", { name: "纸张十六进制颜色" }).fill("#334455");
  await page.getByRole("textbox", { name: "纸张十六进制颜色" }).press("Enter");
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("receipt-options") || "{}").paper === "#334455",
  );
  await page.locator('[aria-label="选择颜色 #f3f4f6"]').click();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("receipt-options") || "{}").paper === "#f3f4f6",
  );
  await screenshot("receipt-color-picker-1440.png");
  await page.keyboard.press("Escape");
  await colorPopover.waitFor({ state: "hidden" });
  assert.match(await themeSelect.innerText(), /自定义配色/);
  await themeSelect.click();
  await themeMenu.getByRole("option", { name: /自定义配色/, selected: true }).waitFor();
  assert.equal(await themeMenu.getByRole("group").count(), THEME_GROUPS.length);
  await page.keyboard.press("Escape");
  await themeMenu.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 320, height: 900 });
  await openSettings(page, "appearance");
  await paperPicker.click();
  await colorPopover.waitFor({ state: "visible" });
  const narrowColorLayout = await page.evaluate(() => {
    const popover = document
      .querySelector('[data-slot="color-picker-popover"]')
      ?.getBoundingClientRect();
    return {
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      popover: popover && { left: popover.left, right: popover.right, width: popover.width },
    };
  });
  assert.ok(narrowColorLayout.popover, "color picker should open at narrow viewport widths");
  assert.ok(
    narrowColorLayout.popover.width <= 320,
    "color picker should not force its trigger column wider",
  );
  assert.ok(
    narrowColorLayout.popover.left >= -1 &&
      narrowColorLayout.popover.right <= narrowColorLayout.viewport + 1,
    "color picker should stay within a narrow viewport",
  );
  assert.ok(
    narrowColorLayout.document <= narrowColorLayout.viewport + 1,
    "color picker should not cause horizontal page overflow",
  );
  await page.keyboard.press("Escape");
  await colorPopover.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.locator('[data-settings-tab="overview"]').click();
  const overview = page.locator('[aria-label="账单概览"]');
  await overview.waitFor({ state: "visible" });
  const overviewText = await overview.innerText();
  for (const metric of ["总费用", "Token 合计", "成功调用", "错误调用"]) {
    assert.ok(overviewText.includes(metric), `overview should show the ${metric} metric`);
  }
  const overviewValues = await overview.locator("strong").allInnerTexts();
  assert.equal(overviewValues.length, 4, "overview should render all four metric values");
  assert.match(overviewValues[0], /[¥$][\d,.]+/, "overview should show the bill total");
  assert.match(
    overviewValues[1],
    /[1-9][\d,.]*(?:K|M|B)?/,
    "overview should show nonzero token usage",
  );
  assert.match(overviewValues[2], /[1-9][\d,.]*/, "overview should show successful calls");
  assert.match(
    overviewValues[3],
    /\d[\d,.]*/,
    "overview should show the error call count, including zero",
  );
  const quickPeriods = page.locator('[aria-label="快捷统计区间"]');
  const periodButtons = quickPeriods.locator("[data-period]");
  assert.deepEqual(await periodButtons.allInnerTexts(), [
    "今日",
    "近 24 小时",
    "近 7 日",
    "近 30 日",
    "全部",
  ]);
  await page.setViewportSize({ width: 320, height: 900 });
  await page.locator("[data-settings-open]").waitFor();
  assert.ok(
    await quickPeriods.evaluate((group) => {
      const bounds = group.getBoundingClientRect();
      return (
        bounds.left >= -1 &&
        bounds.right <= window.innerWidth + 1 &&
        group.scrollWidth <= group.clientWidth + 1 &&
        [...group.querySelectorAll("[data-period]")].every(
          (button) => button.scrollWidth <= button.clientWidth + 1,
        )
      );
    }),
    "all five quick periods and their labels should fit at 320px",
  );
  const selectedPeriod = quickPeriods.locator('[data-period][data-selected="true"]');
  await quickPeriods.locator('[data-period="24h"]').click();
  assert.equal(await selectedPeriod.getAttribute("data-period"), "24h");
  await openSettings(page, "overview");
  assert.match(await overview.innerText(), /近 24 小时/);
  await closeSettings(page);
  assert.equal(await receipt.locator("#receipt-title-text").textContent(), "近 24 小时账单");
  const [rollingStart, rollingEnd] = await receipt
    .locator("#receipt-period-text")
    .evaluate((node) => {
      const timestamps =
        (node.textContent ?? "").match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/g) ?? [];
      return timestamps.map((timestamp) => Date.parse(timestamp.replace(" ", "T")));
    });
  assert.equal(rollingEnd - rollingStart, 86_400_000, "receipt should show exactly 24 hours");
  await quickPeriods.locator('[data-period="day"]').click();
  assert.equal(await selectedPeriod.getAttribute("data-period"), "day");
  assert.equal(await receipt.locator("#receipt-title-text").textContent(), "今日账单");
  assert.match(
    await receipt.locator("#receipt-period-text").innerText(),
    /^(\d{4}-\d{2}-\d{2}) 00:00:00 — \1 /,
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('[data-period="month"]').click();
  assert.equal(await page.locator('[data-period="month"]').getAttribute("data-selected"), "true");
  await receipt.locator('[data-receipt-module="heatmap"]').waitFor();
  await page.getByRole("button", { name: "指定日期或日期区间" }).click();
  assert.ok(
    (await page.getByRole("spinbutton").count()) >= 3,
    "HeroUI date fields should expose editable date segments",
  );
  const dateMode = page.locator('[data-period-mode="date"]');
  const rangeMode = page.locator('[data-period-mode="range"]');
  assert.equal(
    await dateMode.getAttribute("data-selected"),
    "true",
    "a quick period should reset the custom picker to single-date mode",
  );
  assert.equal(await page.locator('[data-slot="date-picker"]').count(), 1);
  assert.equal(await page.locator('[data-slot="date-range-picker"]').count(), 0);
  const initialDateText = await page.locator("#receipt-period-text").innerText();
  await page.getByRole("spinbutton").first().press("ArrowDown");
  await page.waitForFunction(
    (initial) => document.querySelector("#receipt-period-text")?.textContent !== initial,
    initialDateText,
  );
  const datePicker = page.locator('[data-slot="date-picker-trigger"]');
  await datePicker.click();
  await page.getByRole("grid", { name: "选择统计日期" }).waitFor();
  await page.keyboard.press("Escape");
  await rangeMode.click();
  assert.equal(
    await page.locator('[data-slot="date-picker"]').count(),
    0,
    "range mode must unmount the single-date picker",
  );
  assert.equal(
    await page.locator('[data-slot="date-range-picker"]').count(),
    1,
    "range mode must mount the range picker",
  );
  assert.equal(
    await page.getByRole("spinbutton").count(),
    6,
    "range mode should expose only two three-segment dates",
  );
  const dateRangePicker = page.locator('[data-slot="date-range-picker-trigger"]');
  await dateRangePicker.click();
  await page.getByRole("grid", { name: "选择统计日期区间" }).waitFor();
  await page.keyboard.press("Escape");
  await page.locator('[data-period="week"]').click();
  assert.equal(
    await page.locator('[data-period="week"]').getAttribute("data-selected"),
    "true",
    "quick period selection should take precedence over a partial custom range",
  );
  assert.equal(
    await dateMode.getAttribute("data-selected"),
    "true",
    "changing the quick period should discard stale range-edit mode",
  );
  assert.equal(await page.locator('[data-slot="date-range-picker"]').count(), 0);
  await page.locator('[data-settings-tab="overview"]').click();

  await page.locator('[role="tab"][data-settings-tab="models"]').click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll("#model-price-source-status")].some((node) =>
      node.textContent?.includes("1 个官方价格模型"),
    ),
  );
  assert.equal(
    await page.getByRole("textbox", { name: "价格接口" }).count(),
    0,
    "users cannot change the price source",
  );
  assert.equal(
    await page
      .getByTestId("new-rule")
      .getByRole("textbox", { name: "归并显示名称" })
      .getAttribute("placeholder"),
    "例如 deepseek-v4.1-flash",
    "the sample receipt should suggest an upstream ID instead of the catalog ID",
  );
  const reloadCatalog = page.getByRole("button", { name: "重新读取价格和模型目录", exact: true });
  const beforeReload = metadataRequests.length;
  delayNextPriceResponse = true;
  const catalogResponses = waitForMetadataRefresh();
  await reloadCatalog.click();
  assert.equal(
    await reloadCatalog.isDisabled(),
    true,
    "catalog refresh should be disabled while loading",
  );
  await catalogResponses;
  await reloadCatalog.and(page.locator(":enabled")).waitFor();
  assert.match(await page.locator("#model-price-source-status").innerText(), /1 个官方价格模型/);
  assert.deepEqual(
    metadataRequests.slice(beforeReload).sort(),
    [...endpoints.keys()].sort(),
    "catalog refresh should request each official source once",
  );

  await page.locator('[role="tab"][data-settings-tab="appearance"]').click();
  const fontTrigger = page
    .getByTestId("font-default")
    .locator('[data-slot="autocomplete-trigger"]');
  const fontSearch = page.getByRole("searchbox", { name: "搜索默认字体" });
  const fontPopover = page.locator('[data-slot="autocomplete-popover"]');
  const chooseFont = async (name: string, id: string) => {
    await fontTrigger.getByRole("button").press("Enter");
    await fontSearch.waitFor();
    await fontSearch.fill(name);
    await fontPopover.getByRole("option", { name, exact: true }).waitFor();
    assert.equal(
      await fontPopover.getByRole("option").count(),
      1,
      "search should filter the font list",
    );
    const bounds = await fontPopover.boundingBox();
    const trigger = await fontTrigger.boundingBox();
    assert.ok(
      bounds && trigger && bounds.width <= trigger.width + 1,
      "font results should not exceed the trigger width",
    );
    assert.ok(
      bounds.x >= -1 && bounds.x + bounds.width <= page.viewportSize()!.width + 1,
      "font results should stay on screen",
    );
    await fontSearch.press("ArrowDown");
    await fontSearch.press("Enter");
    await fontPopover.waitFor({ state: "hidden" });
    await page.waitForFunction(
      (expected) => JSON.parse(localStorage.getItem("receipt-options") || "{}").fontId === expected,
      id,
    );
    assert.equal((await fontTrigger.innerText()).trim(), name);
  };
  await fontTrigger.getByRole("button").press("Enter");
  await fontSearch.waitFor();
  const fontGroups = FONT_CATEGORIES.map(({ label }) => label);
  for (const group of fontGroups) await fontPopover.getByText(group, { exact: true }).waitFor();
  assert.equal(await fontPopover.getByRole("option").count(), FONTS.length);
  const instrumentOption = fontPopover.getByRole("option", {
    name: "Instrument Sans",
    exact: true,
  });
  const instrumentSample = instrumentOption.locator('span[style*="font-family"]').first();
  assert.equal(
    await instrumentSample.innerText(),
    "AaBb · 0123456789 · ¥ 2,048.50",
    "font options should show a legible sample instead of only the family name",
  );
  assert.match(
    await instrumentSample.evaluate((sample) => getComputedStyle(sample).fontFamily),
    /Instrument Sans/,
    "font samples should render using their corresponding font family",
  );
  await fontSearch.fill("中文点阵");
  const chineseFonts = FONTS.filter(({ category }) => category === "cjk");
  await fontPopover.getByRole("option", { name: "Instrument Sans" }).waitFor({ state: "hidden" });
  assert.equal(await fontPopover.getByRole("option").count(), chineseFonts.length);
  for (const font of chineseFonts) {
    const sample = fontPopover
      .getByRole("option", { name: font.name })
      .getByText(/今日账单/)
      .last();
    assert.ok(
      await sample.evaluate(
        (element, family) => getComputedStyle(element).fontFamily.includes(family),
        font.family,
      ),
    );
  }
  await screenshot("receipt-chinese-fonts.png", false);
  await fontSearch.press("Escape");
  assert.equal(await fontSearch.inputValue(), "");
  await fontSearch.press("Escape");
  await fontPopover.waitFor({ state: "hidden" });
  await chooseFont("缝合像素 8px", "fusion-pixel-8");
  await chooseFont("Courier Prime", "courier-prime");
  const fontRegionTrigger = page
    .locator('[aria-label="字体"] [data-slot="autocomplete-trigger"]')
    .nth(1);
  const fontRegionSearch = page.getByRole("searchbox", { name: "搜索店面名称" });
  const chooseRegionFont = async (name: string, id: string) => {
    await fontRegionTrigger.getByRole("button").press("Enter");
    await fontRegionSearch.waitFor();
    const regionPopover = page.locator('[data-slot="autocomplete-popover"]:visible');
    await fontRegionSearch.fill(name);
    const option = regionPopover.getByRole("option", { name, exact: true });
    await option.waitFor();
    await option.click();
    await regionPopover.waitFor({ state: "hidden" });
    await page.waitForFunction(
      (expected) =>
        JSON.parse(localStorage.getItem("receipt-options") || "{}").fontRegions?.brand === expected,
      id,
    );
    assert.equal((await fontRegionTrigger.innerText()).trim(), name);
  };
  await fontRegionTrigger.getByRole("button").press("Enter");
  await fontRegionSearch.waitFor();
  const regionPopover = page.locator('[data-slot="autocomplete-popover"]:visible');
  for (const group of ["继承默认字体", ...fontGroups])
    await regionPopover.getByText(group, { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await regionPopover.waitFor({ state: "hidden" });
  await chooseRegionFont("跟随默认字体", "inherit");
  await chooseRegionFont("VT323", "vt323");
  await themePanel.getByText("深色模式", { exact: true }).click();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("receipt-options") || "{}").themeMode === "dark",
  );
  const darkSettings = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("receipt-options") || "{}"),
  );
  assert.equal(darkSettings.fontId, "courier-prime");
  assert.equal(darkSettings.fontRegions.brand, "vt323");
  await themePanel.getByText("浅色模式", { exact: true }).click();
  assert.ok(await page.getByRole("checkbox", { name: "上传后设为默认字体" }).isChecked());
  const longFontName = "小票打印字体超长名称自动完成选择宽度回归测试用字形".repeat(3);
  const fontChooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "选择字体文件" }).click();
  await (
    await fontChooser
  ).setFiles({
    name: `${longFontName}.ttf`,
    mimeType: "font/ttf",
    buffer: await readFile(
      path.join(root, "web/fonts/instrumentsans/InstrumentSans[wdth,wght].ttf"),
    ),
  });
  await page.waitForFunction((name) => {
    const options = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    return options.customFonts?.[0]?.name === name && options.customFonts[0].id === options.fontId;
  }, longFontName);
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await openSettings(page, "appearance");
    await fontTrigger.scrollIntoViewIfNeeded();
    const geometry = await fontTrigger.evaluate((trigger) => {
      const rect = trigger.getBoundingClientRect();
      const sidebar = trigger.closest(".sidebar")!.getBoundingClientRect();
      const ellipsis = [...trigger.querySelectorAll<HTMLElement>("*")].some((element) => {
        const style = getComputedStyle(element);
        return (
          element.clientWidth > 0 &&
          element.scrollWidth > element.clientWidth &&
          style.textOverflow === "ellipsis" &&
          style.whiteSpace === "nowrap" &&
          style.overflowX === "hidden"
        );
      });
      const ancestors = [];
      for (
        let element: HTMLElement | null = trigger as HTMLElement;
        element && !element.matches(".sidebar");
        element = element.parentElement
      ) {
        const bounds = element.getBoundingClientRect();
        ancestors.push({
          tag: element.tagName.toLowerCase(),
          className: element.className.toString(),
          width: bounds.width,
          scrollWidth: element.scrollWidth,
          minWidth: getComputedStyle(element).minWidth,
          columns: getComputedStyle(element).gridTemplateColumns,
        });
      }
      return {
        width: rect.width,
        sidebar: sidebar.width,
        fits: rect.left >= sidebar.left - 1 && rect.right <= sidebar.right + 1,
        ellipsis,
        ancestors,
      };
    });
    assert.ok(
      geometry.fits && geometry.ellipsis,
      `${width}px long selected font must truncate inside the sidebar: ${JSON.stringify(geometry)}`,
    );
  }
  const sidebarScroll = page.locator('[data-slot="drawer-body"]');
  for (const tab of ["overview", "modules", "appearance", "models", "export"]) {
    await openSettings(page, tab);
    if (tab === "export") {
      await page.locator('[data-export-details][data-state="ready"]').waitFor();
      const columns = await page.locator("[data-export-details] dd").evaluateAll((values) =>
        values.map((node) => {
          const label = getComputedStyle(node.previousElementSibling!);
          const value = getComputedStyle(node.querySelector("strong")!);
          const rect = node.getBoundingClientRect();
          return {
            larger: parseFloat(value.fontSize) > parseFloat(label.fontSize),
            heavier: Number(value.fontWeight) > Number(label.fontWeight),
            left: rect.left,
            right: rect.right,
            top: rect.top,
            overflow: node.scrollWidth - node.clientWidth,
          };
        }),
      );
      assert.equal(columns.length, 2);
      assert.ok(columns[0].right <= columns[1].left && columns[0].top === columns[1].top);
      assert.ok(
        columns.every((column) => column.larger && column.heavier && column.overflow <= 1),
        JSON.stringify(columns),
      );
    }
    const overflow = await sidebarScroll.evaluate((sidebar) => {
      const panel = sidebar.querySelector<HTMLElement>('[role="tabpanel"]')!;
      return {
        page: document.documentElement.scrollWidth - window.innerWidth,
        sidebar: sidebar.scrollWidth - sidebar.clientWidth,
        panel: panel.scrollWidth - panel.clientWidth,
        fields: [...panel.querySelectorAll<HTMLElement>('input[data-slot="input"]')]
          .filter((input) => input.offsetWidth > input.parentElement!.clientWidth + 1)
          .map((input) => input.getAttribute("aria-label") || input.id),
      };
    });
    assert.ok(
      overflow.page <= 1 && overflow.sidebar <= 1 && overflow.panel <= 1 && !overflow.fields.length,
      `${tab} controls should fit a 320px viewport: ${JSON.stringify(overflow)}`,
    );
    await screenshot(`receipt-sidebar-320-${tab}.png`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('[data-settings-tab="modules"]').click();
  const moduleLibrary = page.getByRole("region", { name: "模块库" });
  await moduleLibrary.waitFor();
  assert.deepEqual(
    await moduleLibrary
      .getByRole("button")
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label"))),
    [
      "添加请求质量",
      "添加活跃概况",
      "添加缓存用量",
      "添加自定义备注",
      "添加趋势统计",
      "添加数据覆盖",
      "添加Token 构成",
    ],
  );
  const requestQuality = receipt.locator(".module-quality");
  assert.equal(
    await requestQuality.count(),
    0,
    "new statistical presets should not alter existing receipts by default",
  );
  await moduleLibrary.getByRole("button", { name: "添加请求质量" }).click();
  await requestQuality.getByText("成功率", { exact: true }).waitFor({ state: "attached" });
  await page.getByRole("button", { name: "从票面移除请求质量" }).click();
  await requestQuality.waitFor({ state: "detached" });
  const moduleOrder = () =>
    page
      .locator('[aria-label="票面图层顺序"] [data-module-id]')
      .evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.moduleId));
  assert.deepEqual(
    (await moduleOrder()).slice(0, 2),
    ["cost", "calls"],
    "module drag should start from the default saved order",
  );
  const firstHandle = page.getByRole("button", { name: "拖动排序费用总额" });
  const secondCard = page.locator('[data-module-id="calls"]');
  await firstHandle.scrollIntoViewIfNeeded();
  const firstBounds = await firstHandle.boundingBox();
  const targetBounds = await secondCard.boundingBox();
  assert.ok(firstBounds && targetBounds, "module drag handle and target card should be visible");
  await page.mouse.move(
    firstBounds.x + firstBounds.width / 2,
    firstBounds.y + firstBounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    targetBounds.x + targetBounds.width / 2,
    targetBounds.y + targetBounds.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll<HTMLElement>('[aria-label="票面图层顺序"] [data-module-id]')]
        .slice(0, 2)
        .map((item) => item.dataset.moduleId)
        .join(",") === "calls,cost",
  );
  await page.waitForTimeout(1500);
  const savedModuleOrder = await page.evaluate(() => {
    const modules = JSON.parse(localStorage.getItem("receipt-options") || "{}").modules || [];
    return modules
      .filter((module: { enabled: boolean }) => module.enabled)
      .slice(0, 2)
      .map((module: { id: string }) => module.id);
  });
  assert.deepEqual(
    savedModuleOrder,
    ["calls", "cost"],
    `pointer drag should persist the new order: ${JSON.stringify({ savedModuleOrder, rendered: (await moduleOrder()).slice(0, 2) })}`,
  );
  const costHandle = page.getByRole("button", { name: "拖动排序费用总额" });
  await costHandle.focus();
  await costHandle.press("Space");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Space");
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll<HTMLElement>('[aria-label="票面图层顺序"] [data-module-id]')]
        .slice(0, 2)
        .map((item) => item.dataset.moduleId)
        .join(",") === "cost,calls",
  );
  await page.waitForFunction(() => {
    const modules = JSON.parse(localStorage.getItem("receipt-options") || "{}").modules || [];
    return (
      modules
        .filter((module: { enabled: boolean }) => module.enabled)
        .slice(0, 2)
        .map((module: { id: string }) => module.id)
        .join(",") === "cost,calls"
    );
  });
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 812, height: 375 },
  ]) {
    await page.setViewportSize(viewport);
    await openSettings(page, "modules");
    const moduleCard = page.locator('[data-module-id="cost"]');
    const trigger = moduleCard.getByRole("button", { name: "编辑费用总额" });
    if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click();
    await moduleCard.locator('[data-slot="input"]').waitFor();
    const layout = await moduleCard.evaluate((card) => {
      const input = card.querySelector<HTMLElement>('[data-slot="input"]');
      return {
        radius: Number.parseFloat(getComputedStyle(card).borderTopLeftRadius),
        width: card.clientWidth,
        scrollWidth: card.scrollWidth,
        inputWidth: input?.clientWidth ?? 0,
        inputParentWidth: input?.parentElement?.clientWidth ?? 0,
      };
    });
    assert.ok(
      layout.radius > 0,
      `HeroUI module cards should retain rounded corners at ${viewport.width}px`,
    );
    assert.ok(
      layout.scrollWidth <= layout.width + 1,
      `module cards should not overflow at ${viewport.width}px: ${JSON.stringify(layout)}`,
    );
    assert.ok(
      layout.inputWidth <= layout.inputParentWidth + 1,
      `module title fields should fit at ${viewport.width}px: ${JSON.stringify(layout)}`,
    );
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('[data-settings-tab="appearance"]').click();
  await chooseFont("Instrument Sans", "instrument-sans");
  await page.locator('[data-settings-tab="modules"]').click();
  await page.getByRole("button", { name: "票头文案" }).click();
  const brand = page.getByRole("textbox", { name: "店面名称" });
  await brand.fill("隔离测试品牌");
  const title = page.getByRole("textbox", { name: "小票标题" });
  await title.fill("七天消费明细");
  assert.equal(await page.locator("#receipt-title-text").textContent(), "七天消费明细");
  await title.clear();
  assert.equal(await page.locator("#receipt-title-text").textContent(), "近 7 日账单");
  await page.waitForFunction(() => {
    const value = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    return value.brand === "隔离测试品牌";
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await receipt.waitFor({ state: "visible" });
  await page.waitForFunction(
    () => document.querySelector("#receipt-brand")?.textContent === "隔离测试品牌",
  );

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
    agents: [
      {
        name: "导入的应用",
        calls: 7,
        cost: 12.34,
        input: 10_000,
        output: 2_000,
        cacheRead: 1_000,
        cacheWrite: 400,
        models: [
          {
            model: "imported-usage-model-with-a-very-long-provider-specific-version-that-must-wrap",
            providerName: "导入的供应商",
            calls: 7,
            cost: 12.34,
            input: 10_000,
            output: 2_000,
            cacheRead: 1_000,
            cacheWrite: 400,
          },
        ],
      },
    ],
  };
  const importUsage = async () => {
    const jsonChooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "选择 JSON 文件" }).click();
    await (
      await jsonChooser
    ).setFiles({
      name: "gateway-usage.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(imported)),
    });
    await receipt.locator(".module-providers").filter({ hasText: "导入的供应商" }).waitFor();
  };
  await importUsage();
  assert.match(await page.locator("#receipt-period-text").innerText(), new RegExp(importedStart));
  assert.match(await page.locator("#receipt-period-text").innerText(), new RegExp(today));
  assert.match(await page.locator(".module-models").innerText(), /imported-usage-model/);
  assert.match(await page.locator(".total-cost").innerText(), /12/);
  assert.equal(
    await page.getByRole("button", { name: "导入数据模式下无法刷新用量" }).isDisabled(),
    true,
    "imported usage should disable live refresh",
  );
  assert.match(
    await page
      .getByText("当前用量来自导入文件，已停用实时刷新；选择日期或切换区间可返回示例数据。", {
        exact: true,
      })
      .innerText(),
    /已停用实时刷新/,
  );

  await page.locator('[data-settings-tab="export"]').click();
  await page.getByRole("button", { name: /图片格式/ }).click();
  await page.getByRole("option", { name: /SVG/ }).click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: /SVG 导出小票/ }).click();
  const markup = await readFile(await (await downloaded).path(), "utf8");
  const embeddedFontFaces = markup.match(/@font-face\s*\{/g) || [];
  assert.ok(embeddedFontFaces.length > 0, "SVG should embed the selected receipt fonts");
  assert.ok(
    embeddedFontFaces.length < 15,
    "SVG should embed only fonts used by the receipt, not the full preset library",
  );
  const layout = await page.evaluate(async (svg) => {
    const frame = document.createElement("iframe");
    frame.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    await new Promise<void>((resolve) => {
      frame.onload = () => resolve();
      document.body.append(frame);
    });
    const exported = frame.contentDocument!;
    await exported.fonts.ready;
    const rows = [
      "#receipt-title-text",
      ".module-cost .receipt-line-value",
      ".receipt-model-row span.min-w-0",
    ].map((selector) => {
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
  assert.equal(
    layout.heading,
    "nowrap",
    "prevent fractional rounding from reflowing single-line headings",
  );
  assert.equal(layout.rows[1].preview, 1, "amounts should stay on one line");
  assert.ok(layout.rows[2].preview > 1, "the long model ID must wrap in the preview");
  for (const row of layout.rows)
    assert.equal(row.image, row.preview, "SVG must preserve preview line count");

  await page.getByRole("button", { name: "恢复示例" }).click();
  await page.waitForFunction(
    () => !document.querySelector(".module-models")?.textContent?.includes("imported-usage-model"),
  );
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
    assert.ok(
      layout.document <= layout.viewport + 1,
      `${width}px page should not scroll horizontally`,
    );
    assert.ok(layout.receipt, `receipt should remain visible at ${width}px`);
    assert.ok(
      layout.receipt.left >= -1 && layout.receipt.right <= width + 1,
      `receipt should fit ${width}px viewport`,
    );
  }

  for (const width of [1200, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    const sidebarWidth = await page
      .locator("#editor")
      .evaluate((sidebar) => sidebar.getBoundingClientRect().width);
    assert.ok(
      sidebarWidth <= 561,
      `${width}px workspace should cap the control panel at 560px, got ${sidebarWidth}px`,
    );
    assert.ok(
      sidebarWidth >= 400,
      `${width}px workspace should keep a usable control panel, got ${sidebarWidth}px`,
    );
  }

  await page.locator('[data-settings-tab="modules"]').click();
  const costModule = page.locator('[data-module-id="cost"]');
  await costModule.getByRole("button", { name: "高级 DIY" }).click();
  const costAlignment = costModule
    .locator('[data-slot="select"]')
    .filter({ hasText: "金额与摘要对齐" })
    .locator('[data-slot="select-trigger"]');
  await costAlignment.click();
  await page.getByRole("option", { name: /居中/ }).click();
  await page.getByRole("button", { name: "下移费用总额" }).click();
  await page.waitForFunction(() => {
    const settings = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    return (
      settings.modules?.[1]?.id === "cost" && settings.modules[1].appearance?.alignment === "center"
    );
  });
  const stressSettings = await page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    const modules: ReceiptModule[] = settings.modules;
    return {
      ...settings,
      modules: modules.map((module) => ({
        ...module,
        enabled: true,
        title: "长模块名称主题兼容与布局边界检查",
        appearance: {
          ...module.appearance,
          showTitle: true,
          ...(module.id === "barcode" && { showBarcodeValue: false }),
          ...(module.id === "cost" && { showCostContext: true }),
          ...(!["note", "trend"].includes(module.id) && { layout: "stacked" }),
          alignment: "center",
          titleSize: 48,
          titleWeight: 700,
          contentSize: 40,
          contentWeight: 700,
          spacing: 48,
        },
      })),
    };
  });
  await page.evaluate((settings) => {
    localStorage.setItem("receipt-options", JSON.stringify(settings));
  }, stressSettings);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => document.querySelector("#receipt")?.getAttribute("aria-busy") === "false",
  );
  await importUsage();
  await page.locator('[data-settings-tab="appearance"]').click();
  const savedOrder: string[] = stressSettings.modules.map((module: ReceiptModule) => module.id);
  assert.ok(savedOrder.includes("heatmap"), "the monthly heatmap should still be configured");
  const expectedOrder = savedOrder.filter((id) => id !== "heatmap");
  for (const preset of RECEIPT_LAYOUTS) {
    await page.setViewportSize({ width: preset.group === "mobile" ? 375 : 1600, height: 900 });
    await openSettings(page, "appearance");
    await selectLayout(preset.id);
    const metrics = await page.evaluate(async () => {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const paper = document.querySelector<HTMLElement>("#receipt")!;
      const bounds = paper.getBoundingClientRect();
      const frame = document.querySelector("#receipt-frame")!.getBoundingClientRect();
      const modules = [...paper.querySelectorAll<HTMLElement>("[data-receipt-module]")];
      const amount = paper.querySelector<HTMLElement>(".module-cost .total-cost")!;
      const section = amount.closest(".module-cost")!.getBoundingClientRect();
      const row = amount.getBoundingClientRect();
      const first = amount.firstElementChild!.getBoundingClientRect();
      const last = amount.lastElementChild!.getBoundingClientRect();
      return {
        width: paper.offsetWidth,
        withinFrame:
          frame.left >= -1 &&
          frame.right <= window.innerWidth + 1 &&
          Math.abs(frame.width - bounds.width) <= 1 &&
          Math.abs(frame.height - bounds.height) <= 2,
        order: modules.map((module) => module.dataset.receiptModule),
        overflowing: [paper, ...modules]
          .filter((module) => {
            const rect = module.getBoundingClientRect();
            return (
              module.scrollWidth > module.clientWidth + 2 ||
              rect.width === 0 ||
              rect.height === 0 ||
              rect.left < bounds.left - 1 ||
              rect.right > bounds.right + 1
            );
          })
          .map((module) => ({
            id: module.dataset.receiptModule ?? module.id,
            scrollWidth: module.scrollWidth,
            clientWidth: module.clientWidth,
          })),
        centered:
          getComputedStyle(amount).justifyContent === "center" &&
          first.left >= section.left - 1 &&
          last.right <= section.right + 1 &&
          Math.abs((first.left + last.right - row.left - row.right) / 2) <= 2,
        barcodeCaption: Boolean(paper.querySelector("#barcode-caption")),
      };
    });
    assert.equal(metrics.width, preset.width, `${preset.id} native width`);
    assert.ok(metrics.withinFrame, `${preset.id} must fit the scaled preview`);
    assert.deepEqual(
      metrics.order,
      expectedOrder,
      `${preset.id} should keep all modules available for the imported date range in order`,
    );
    assert.deepEqual(metrics.overflowing, [], `customized modules should fit ${preset.id}`);
    assert.ok(metrics.centered, `${preset.id} should center the amount in its section`);
    assert.equal(metrics.barcodeCaption, false, `${preset.id} should preserve hidden labels`);
  }
  await page.locator('[data-settings-tab="modules"]').click();
  await page
    .locator('[data-module-id="quality"]')
    .getByRole("button", { name: /^从票面移除/ })
    .click();
  await page.locator('[data-settings-tab="appearance"]').click();
  await selectLayout("compact");
  await page.waitForFunction(() => {
    const settings = JSON.parse(localStorage.getItem("receipt-options") || "{}");
    return (
      settings.layout === "compact" &&
      settings.modules.some((module: ReceiptModule) => module.id === "quality" && !module.enabled)
    );
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await receipt.locator(".total-cost").waitFor();
  await importUsage();
  assert.equal(await receipt.getAttribute("data-receipt-layout"), "compact");
  assert.deepEqual(
    await receipt
      .locator("[data-receipt-module]")
      .evaluateAll((modules) =>
        modules.map((module) => module.getAttribute("data-receipt-module")),
      ),
    expectedOrder.filter((id: string) => id !== "quality"),
  );
  assert.equal(await receipt.locator("#barcode-caption").count(), 0);

  await page.setViewportSize({ width: 1600, height: 900 });
  await page.locator('[data-settings-tab="appearance"]').click();
  await selectLayout("arcade");
  await page.locator('[data-settings-tab="modules"]').click();
  await page
    .locator('[data-module-id="providers"]')
    .getByRole("button", { name: /^从票面移除/ })
    .click();
  await receipt.locator(".module-providers").waitFor({ state: "detached" });
  const modelDetails = await receipt.locator(".module-models").boundingBox();
  const sections = await receipt.locator(".receipt-sections").boundingBox();
  const barcode = await receipt.locator(".barcode-wrap").boundingBox();
  assert.ok(modelDetails && sections && barcode);
  assert.ok(
    Math.abs(modelDetails.width - sections.width) < 1,
    "unpaired models must use the full available row",
  );
  assert.ok(
    modelDetails.y + modelDetails.height <= barcode.y,
    "the barcode cannot move beside unpaired models",
  );

  assert.deepEqual(pageErrors, []);
  assert.deepEqual(
    blockedExternal,
    [],
    "standalone app must not contact unmocked external services",
  );
});
