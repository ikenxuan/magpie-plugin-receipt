import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test, { type TestContext } from "node:test";
import { chromium, type Locator, type Page } from "playwright-core";
import { startReceiptServer } from "../src/server.ts";
import { RECEIPT_THEMES, shiftDate } from "../web/domain/core.ts";
import type { Bridge } from "../web/platform/settings.ts";
import { magpieBaseStyles } from "./fixtures/magpie-base.ts";
import { sampleSvgPathFill } from "./fixtures/svg-path.ts";
import { capturePrintPixels, comparePrintPixels } from "./fixtures/thermal-pixels.ts";
import { closeSettings, openSettings } from "./settings.ts";

const upstreamIcon = (shapes: string) => ({
  src: `data:image/svg+xml;base64,${Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">${shapes}</svg>`,
  ).toString("base64")}`,
});
const opaqueIcon = upstreamIcon(
  '<rect width="32" height="32" fill="red"/><circle cx="16" cy="16" r="10" fill="lime"/>',
);
const paleBadgeIcon = upstreamIcon(
  '<circle cx="16" cy="16" r="15" fill="#faf7ef"/><circle cx="16" cy="16" r="9" fill="none" stroke="#284c95" stroke-width="3"/>',
);
const darkBadgeIcon = upstreamIcon(
  '<rect x="1" y="1" width="30" height="30" rx="7" fill="#202c43"/><path d="M16 7L25 16L16 25L7 16Z" fill="none" stroke="#fff9ee" stroke-width="3"/>',
);
const ids = ["deepseek-v4.1-flash", "vendor/deepseek-v4.1-flash-free"];
const longCatalogId = `deepseek-${"upstream-id-".repeat(16)}flash`;
const longPriceId = `price-${"provider-specific-".repeat(16)}flash`;
const longModelDescription =
  "DeepSeek provider-specific compatibility model with a deliberately long model interface description for narrow popover regression checks. ".repeat(
    2,
  );
const expandedCatalog = Array.from({ length: 1200 }, (_, index) => ({
  model_name: `catalog-${index % 2 ? "deepseek" : "minimax"}-model-${String(index).padStart(3, "0")}`,
  vendor_name: index % 2 ? "DeepSeek" : "MiniMax",
  description: `Official model interface ${index} · ${index % 2 ? "DeepSeek" : "MiniMax"}`,
}));
expandedCatalog.push({
  model_name: longCatalogId,
  vendor_name: "DeepSeek",
  description: longModelDescription,
});
const expandedPrices = Object.fromEntries([
  ...expandedCatalog.map((model, index) => [model.model_name, `p * ${0.05 + (index % 5) / 100}`]),
  [longPriceId, "p * 0.33"],
]);
const metadata = {
  vendors: [{ name: "DeepSeek" }, { name: "MiniMax" }],
  models: [
    { model_name: "DeepSeek-Flash", vendor_name: "MiniMax" },
    {
      model_name: "deepseek-flash",
      vendor_name: "DeepSeek",
      description: "DeepSeek V4.1 Flash",
      tags: "工具,推理",
    },
    { model_name: ids[0], vendor_name: "DeepSeek", description: "Official directory overlap" },
    ...expandedCatalog,
  ],
  prices: {
    billing_expr: {
      "DeepSeek-Flash": "p * 0.9",
      "deepseek-flash": 'tier("standard", p * 0.15 + cr * 0.003 + c * 0.6)',
      [ids[0]]: "p * 0.2",
      ...expandedPrices,
    },
  },
};
const observedModels = [
  {
    model: ids[0],
    providerId: "deepseek",
    providerName: "DeepSeek",
    icon: "upstream-brand",
    calls: 1,
    cost: 2,
    input: 500_000,
    output: 100_000,
    cacheRead: 150_000,
  },
  {
    model: ids[0],
    providerId: "relay",
    providerName: "备用网关",
    calls: 0,
    cost: 0,
    input: 0,
    output: 0,
    cacheRead: 0,
  },
  {
    model: ids[1],
    providerId: "minimax",
    providerName: "MiniMax",
    icon: "upstream-brand",
    calls: 1,
    cost: 2,
    input: 500_000,
    output: 100_000,
    cacheRead: 150_000,
  },
  {
    model: "relay/customClaudeV5",
    providerId: "relay",
    providerName: "备用网关",
    calls: 0,
    cost: 0,
    input: 0,
    output: 0,
    cacheRead: 0,
  },
];

const usageDetails = {
  icons: { "upstream-brand": opaqueIcon },
  agents: [{ id: "codex", name: "Codex", icon: "upstream-brand", models: observedModels }],
};

async function isolatedPlugin(
  context: TestContext,
  details: { icons: Record<string, { src: string }>; agents: unknown[] } = usageDetails,
) {
  const directory = await mkdtemp(path.join(tmpdir(), "receipt-ui-"));
  const service = await startReceiptServer({
    directory,
    pageDirectory: fileURLToPath(new URL("../dist/page/", import.meta.url)),
    port: 0,
    downloads: directory,
    metadataFetcher: async (type) => ({ success: true, data: metadata[type] }),
  });
  context.after(async () => {
    await service.close();
    assert.ok(directory.startsWith(path.join(tmpdir(), "receipt-ui-")));
    await rm(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${service.port}`;
  const bridge = `${base}/_magpie/plugin/${"a".repeat(32)}/_magpie/bridge.js`;
  const browser = await chromium.launch(
    process.env.RECEIPT_BROWSER
      ? { executablePath: process.env.RECEIPT_BROWSER }
      : { channel: "chrome" },
  );
  context.after(() => browser.close());
  const browserContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    serviceWorkers: "block",
  });
  await browserContext.route("**/*", async (route) => {
    const url = route.request().url();
    const { origin, pathname, search } = new URL(url);
    if (origin !== base && origin !== "http://receipt.test") return route.abort();
    if (pathname !== new URL(bridge).pathname) {
      if (origin === base) return route.continue();
      if (pathname === "/api/events") return route.fulfill({ status: 204 });
      const session = route.request().headers()["x-receipt-session"];
      const response = await browserContext.request.get(`${base}${pathname}${search}`, {
        headers: session ? { "x-receipt-session": session } : {},
      });
      return route.fulfill({ response });
    }
    return route.fulfill({
      contentType: "text/javascript",
      body: `
      const base = document.createElement('style');
      base.dataset.magpie = 'base';
      base.textContent = ${JSON.stringify(magpieBaseStyles)};
      document.head.prepend(base);
      const wall = new URLSearchParams(location.search).get('wall') === '1';
      const panel = new URLSearchParams(location.search).get('panel') === '1';
      window.magpie = {
      theme: { wall, panel },
      ready: Promise.resolve().then(() => {
        document.documentElement.toggleAttribute('data-magpie-wall', wall);
        document.documentElement.toggleAttribute('data-magpie-panel', panel);
      }), visible: true, onVisibility() {},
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
        return { from: range.from === 'all' ? undefined : range.from, date, today: '2026-12-25', calls: 2, cost: 4, input: 1000000, output: 200000, cacheRead: 300000, days,
          ...${JSON.stringify(details)} };
      }
    };`,
    });
  });
  return { browserContext, base, bridge, directory };
}

async function enableTrend(page: Page) {
  await page.locator('[data-settings-tab="modules"]').click();
  await page.getByRole("button", { name: "添加趋势统计" }).click();
  await page.locator("#receipt .module-trend").waitFor();
}

async function copiedStampPixels(page: Page) {
  return page.evaluate(async () => {
    const blob = (window as typeof window & { copiedPng?: Blob }).copiedPng;
    const receipt = document.querySelector<HTMLElement>("#receipt");
    if (!blob || !receipt) return null;
    const image = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(image, 0, 0);
    image.close();
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const bounds = receipt.getBoundingClientRect();
    const colors = getComputedStyle(receipt);
    const [ink, paper] = [colors.color, colors.backgroundColor].map((color) =>
      (color.match(/\d+(?:\.\d+)?/g) ?? []).slice(0, 3).map(Number),
    );
    const difference = ink.map((channel, index) => channel - paper[index]);
    const magnitude = difference.reduce((sum, channel) => sum + channel ** 2, 0);
    const sampler = {
      pixel(column: number, row: number) {
        const offset = (row * canvas.width + column) * 4;
        const color = [pixels[offset], pixels[offset + 1], pixels[offset + 2]];
        const coverage =
          color.reduce(
            (sum, channel, index) => sum + (channel - paper[index]) * difference[index],
            0,
          ) / magnitude;
        const error = Math.max(
          ...color.map((channel, index) =>
            Math.abs(
              channel - paper[index] - Math.max(0, Math.min(1, coverage)) * difference[index],
            ),
          ),
        );
        return { coverage, error };
      },
      point(point: DOMPoint) {
        return this.pixel(
          Math.floor(((point.x - bounds.left) * canvas.width) / bounds.width),
          Math.floor(((point.y - bounds.top) * canvas.height) / bounds.height),
        ).coverage;
      },
    };
    const stamps = [...receipt.querySelectorAll<HTMLElement>(".receipt-stamp")].map((stamp) => {
      const box = stamp.getBoundingClientRect();
      const glyphs = [...stamp.querySelectorAll<SVGGeometryElement>("[data-stamp-glyph] path")].map(
        (glyph) => ({
          glyph,
          geometry: new Path2D(glyph.getAttribute("d") || ""),
          fillRule:
            getComputedStyle(glyph).fillRule === "evenodd"
              ? ("evenodd" as const)
              : ("nonzero" as const),
          inverse: glyph.getScreenCTM()!.inverse(),
        }),
      );
      const left = Math.max(
        0,
        Math.floor(((box.left - bounds.left) * canvas.width) / bounds.width),
      );
      const top = Math.max(0, Math.floor(((box.top - bounds.top) * canvas.height) / bounds.height));
      const right = Math.min(
        canvas.width,
        Math.ceil(((box.right - bounds.left) * canvas.width) / bounds.width),
      );
      const bottom = Math.min(
        canvas.height,
        Math.ceil(((box.bottom - bounds.top) * canvas.height) / bounds.height),
      );
      let printed = 0;
      let missingInk = 0;
      let tonalError = 0;
      for (let row = top; row < bottom; row += 1) {
        for (let column = left; column < right; column += 1) {
          const point = new DOMPoint(
            bounds.left + ((column + 0.5) * bounds.width) / canvas.width,
            bounds.top + ((row + 0.5) * bounds.height) / canvas.height,
          );
          const pixel = sampler.pixel(column, row);
          tonalError = Math.max(tonalError, pixel.error);
          if (
            !glyphs.some(({ geometry, fillRule, inverse }) => {
              const local = point.matrixTransform(inverse);
              return context.isPointInPath(geometry, local.x, local.y, fillRule);
            })
          )
            continue;
          if (pixel.coverage > 0.9) printed += 1;
          if (
            pixel.coverage < 0.85 &&
            [
              new DOMPoint(point.x - bounds.width / canvas.width, point.y),
              new DOMPoint(point.x + bounds.width / canvas.width, point.y),
              new DOMPoint(point.x, point.y - bounds.height / canvas.height),
              new DOMPoint(point.x, point.y + bounds.height / canvas.height),
            ].every((neighbor) =>
              glyphs.some(({ geometry, fillRule, inverse }) => {
                const local = neighbor.matrixTransform(inverse);
                return context.isPointInPath(geometry, local.x, local.y, fillRule);
              }),
            )
          )
            missingInk += 1;
        }
      }
      const root = stamp.querySelector<SVGSVGElement>(":scope > svg")!;
      const center = sampler.point(new DOMPoint(16, 16).matrixTransform(root.getScreenCTM()!));
      const terminalCutout =
        stamp.dataset.brand === "Codex"
          ? sampler.point(new DOMPoint(14, 15.4).matrixTransform(glyphs[0].glyph.getScreenCTM()!))
          : undefined;
      return {
        name: stamp.title,
        brand: stamp.dataset.brand,
        printed,
        missingInk,
        tonalError,
        center,
        terminalCutout,
      };
    });
    return { width: canvas.width, height: canvas.height, bytes: blob.size, stamps };
  });
}

test("plugin requests catalogs locally and never falls back to standalone without a session", async (context) => {
  const { browserContext, base, bridge } = await isolatedPlugin(context);
  const page = await browserContext.newPage();
  const entry = `${base}/?bridge=${encodeURIComponent(bridge)}`;
  const connections: URL[] = [];
  page.on("request", (request) => {
    if (["fetch", "xhr", "eventsource"].includes(request.resourceType()))
      connections.push(new URL(request.url()));
  });
  await page.route(
    entry,
    async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/<meta name="receipt-session"[^>]*>/, "");
      await route.fulfill({ response, body });
    },
    { times: 1 },
  );
  await page.goto(entry);
  await page.getByRole("alert").filter({ hasText: "未连接到 Magpie" }).waitFor();
  assert.equal(connections.length, 0);

  const catalogs = Object.keys(metadata).map((type) =>
    page.waitForResponse(`${base}/api/metadata/${type}`),
  );
  await page.reload();
  for (const response of await Promise.all(catalogs)) assert.equal(response.status(), 200);
  assert.deepEqual(new Set(connections.map((url) => url.origin)), new Set([base]));
  await page.close();
});

test("retains Magpie wall and panel transparency while removing base control defaults", async (context) => {
  const { browserContext, base, bridge } = await isolatedPlugin(context);
  const page = await browserContext.newPage();
  for (const mode of ["wall=1", "panel=1"]) {
    await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}&${mode}`);
    await page.locator(".workspace-shell").waitFor({ state: "visible" });
    const styles = await page.evaluate(() => {
      const bridgeStyle = document.querySelector<HTMLStyleElement>('style[data-magpie="base"]')!;
      return {
        disabled: bridgeStyle.sheet?.disabled,
        selectors: [...(bridgeStyle.sheet?.cssRules || [])].map(
          (rule) => (rule as CSSStyleRule).selectorText,
        ),
        backgrounds: ["html", "body", ".workspace-shell"].map(
          (selector) => getComputedStyle(document.querySelector(selector)!).backgroundColor,
        ),
        bodySpacing: [
          getComputedStyle(document.body).margin,
          getComputedStyle(document.body).padding,
        ],
      };
    });
    assert.equal(styles.disabled, false, `${mode} should keep the bridge stylesheet active`);
    assert.ok(
      styles.selectors.some((selector) =>
        selector.includes(mode.startsWith("wall") ? "data-magpie-wall" : "data-magpie-panel"),
      ),
      `${mode} should keep the matching Magpie transparency rule`,
    );
    assert.ok(
      styles.selectors.every(
        (selector) =>
          selector.includes("data-magpie-wall") || selector.includes("data-magpie-panel"),
      ),
      `${mode} should remove generic host control rules`,
    );
    assert.deepEqual(
      styles.backgrounds,
      ["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"],
      `${mode} should expose the host wallpaper or panel surface`,
    );
    assert.deepEqual(
      styles.bodySpacing,
      ["0px", "0px"],
      `${mode} should retain the app's full-width body layout`,
    );
  }
  await page.close();
});

test("receipt stamps preserve outlines and thermal texture in every light and dark theme", async (context) => {
  const { browserContext, base, bridge } = await isolatedPlugin(context, {
    icons: {
      ...usageDetails.icons,
      transparent: upstreamIcon('<rect x="8" y="8" width="16" height="16" fill="blue"/>'),
      "pale-badge": paleBadgeIcon,
      "dark-badge": darkBadgeIcon,
    },
    agents: [
      ...usageDetails.agents,
      {
        name: "Local Tool",
        icon: "transparent",
        models: [
          { model: "gpt-4o", provider: "Local Cloud", cost: 1, icon: "upstream-brand" },
          { model: "gpt-4o", provider: "Pale Badge", cost: 1, icon: "pale-badge" },
          { model: "gpt-4o", provider: "Dark Badge", cost: 1, icon: "dark-badge" },
        ],
      },
    ],
  });
  const page = await browserContext.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(`
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write: async ([item]) => {
        window.copiedPng = await item.getType("image/png");
      } },
    });
  `);
  await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  await page.locator('#receipt .receipt-stamp[data-brand="Codex"]').waitFor();
  for (const name of ["Local Tool", "Local Cloud"]) {
    const path = page.locator(`#receipt .receipt-stamp[title="${name}"] [data-stamp-glyph] > path`);
    await path.waitFor({ state: "visible" });
    const shape = await path.evaluate(sampleSvgPathFill, {
      center: [16.5, 16.5],
      margin: [1.5, 1.5],
      edge: [7.5, 16.5],
    });
    assert.deepEqual(
      shape,
      { center: true, margin: false, edge: name === "Local Cloud" },
      `${name} must retain its original silhouette`,
    );
  }
  for (const name of ["Pale Badge", "Dark Badge"]) {
    const path = page.locator(`#receipt .receipt-stamp[title="${name}"] [data-stamp-glyph] > path`);
    await path.waitFor({ state: "visible" });
    const shape = await path.evaluate(sampleSvgPathFill, {
      center: [16.5, 16.5],
      corner: [0.5, 0.5],
      background: [3.5, 16.5],
      outline: [24.5, 16.5],
    });
    assert.deepEqual(
      shape,
      { center: false, corner: false, background: false, outline: true },
      `${name} must preserve its linework instead of printing the badge background`,
    );
  }
  const codexPath = page.locator(
    '#receipt .receipt-stamp[data-brand="Codex"] [data-stamp-glyph] path',
  );
  await codexPath.waitFor({ state: "visible" });
  const codexShape = {
    ...(await codexPath.evaluate((element: SVGPathElement) => ({
      fillRule: getComputedStyle(element).fillRule,
      clipRule: element.getAttribute("clip-rule"),
    }))),
    ...(await codexPath.evaluate(sampleSvgPathFill, {
      body: [12, 12],
      terminalCutout: [14, 15.4],
    })),
  };
  assert.deepEqual(codexShape, {
    fillRule: "evenodd",
    clipRule: "evenodd",
    body: true,
    terminalCutout: false,
  });
  await page.locator('[data-settings-tab="appearance"]').click();
  const panel = page.getByRole("region", { name: "票面主题" });
  for (const theme of RECEIPT_THEMES) {
    await panel.locator('[data-slot="select-trigger"]').click();
    await page.getByRole("option", { name: new RegExp(theme.name) }).click();
    for (const mode of ["dark", "light"] as const) {
      await panel.getByText(mode === "dark" ? "深色模式" : "浅色模式", { exact: true }).click();
      const result = await page.locator("#receipt").evaluate((receipt) => {
        const ink = getComputedStyle(receipt).color;
        const content = receipt.querySelector<HTMLElement>(":scope > .receipt-print-content")!;
        const printStyle = getComputedStyle(content);
        const stamps = [...receipt.querySelectorAll<HTMLElement>(".receipt-stamp")];
        return {
          ink: getComputedStyle(receipt).getPropertyValue("--receipt-ink"),
          print: {
            enabled: receipt.getAttribute("data-thermal-texture"),
            texture: content.dataset.printTexture,
            mask: printStyle.maskImage.startsWith('url("data:image/svg+xml,'),
            mode: printStyle.maskMode,
            size: printStyle.maskSize,
          },
          brands: stamps.map((stamp) => stamp.dataset.brand ?? ""),
          mismatches: stamps
            .filter((stamp) => {
              const svg = stamp.querySelector<SVGSVGElement>(":scope > svg");
              const glyph = svg?.querySelector<SVGGElement>(":scope > g[data-stamp-glyph]");
              const path = glyph?.querySelector("path");
              const vector = glyph?.querySelector(":scope > svg");
              return (
                !svg ||
                svg.dataset.printTexture !== "none" ||
                !glyph ||
                glyph.getAttribute("fill") !== "currentColor" ||
                !path ||
                getComputedStyle(path).fill !== ink ||
                (vector && vector.getAttribute("fill") !== "currentColor") ||
                stamp.querySelector(
                  "pattern, mask, filter, image, img, [opacity], [fill-opacity]",
                ) ||
                stamp.childElementCount !== 1 ||
                getComputedStyle(stamp).filter !== "none" ||
                getComputedStyle(stamp).opacity !== "1"
              );
            })
            .map((stamp) => stamp.title),
        };
      });
      assert.equal(result.ink, theme[mode].ink);
      assert.deepEqual(result.print, {
        enabled: "true",
        texture: "thermal",
        mask: true,
        mode: "alpha",
        size: "8px 8px",
      });
      assert.deepEqual(result.brands.sort(), [
        "Codex",
        "DeepSeek",
        "DeepSeek",
        "DeepSeek",
        "Minimax",
        "OpenAI",
        "agent",
        "provider",
        "provider",
        "provider",
      ]);
      assert.deepEqual(result.mismatches, [], `${theme.name} ${mode} must print in receipt ink`);
      if (process.env.RECEIPT_SCREENSHOTS && theme.id === "classic") {
        await mkdir(process.env.RECEIPT_SCREENSHOTS, { recursive: true });
        await page.locator("#receipt .module-models").screenshot({
          path: path.join(process.env.RECEIPT_SCREENSHOTS, `receipt-stamps-${mode}.png`),
          animations: "disabled",
        });
        await page.locator("#receipt .module-providers").screenshot({
          path: path.join(process.env.RECEIPT_SCREENSHOTS, `receipt-supplier-stamps-${mode}.png`),
          animations: "disabled",
        });
      }
      if (theme.id === "classic") {
        await page.locator('[data-settings-tab="export"]').click();
        await page.evaluate(() => {
          delete (window as typeof window & { copiedPng?: Blob }).copiedPng;
        });
        await page.getByRole("button", { name: "复制渲染图片" }).click();
        await page.waitForFunction(
          () => (window as typeof window & { copiedPng?: Blob }).copiedPng instanceof Blob,
          undefined,
          { timeout: 15_000 },
        );
        const png = await copiedStampPixels(page);
        assert.ok(png && png.width === 1440 && png.height > 0 && png.bytes > 0);
        assert.equal(png.stamps.length, result.brands.length);
        for (const stamp of png.stamps) {
          assert.ok(stamp.printed > 4, `${mode} ${stamp.name} must survive PNG rendering`);
          assert.ok(
            stamp.missingInk > 1,
            `${mode} ${stamp.name} must retain thermal gaps inside its silhouette in PNG`,
          );
          assert.ok(
            stamp.tonalError < 8,
            `${mode} ${stamp.name} must only blend receipt ink with paper, not a colored overlay (${stamp.tonalError})`,
          );
          if (["Pale Badge", "Dark Badge"].includes(stamp.name))
            assert.ok(
              stamp.center < 0.1,
              `${mode} ${stamp.name} must retain its open center in PNG`,
            );
          if (stamp.brand === "Codex")
            assert.ok(
              stamp.terminalCutout !== undefined && stamp.terminalCutout < 0.1,
              `${mode} Codex must retain its original terminal cutout in PNG`,
            );
        }
        await page.locator('[data-settings-tab="appearance"]').click();
      }
    }
  }
});

test("thermal printing covers text, chart, barcode and icons in PNG while preserving the paper and saved toggle", async (context) => {
  const { browserContext, base, bridge } = await isolatedPlugin(context);
  const page = await browserContext.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(`
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write: async ([item]) => {
        window.copiedPng = await item.getType("image/png");
      } },
    });
  `);
  await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  await page.locator("#receipt .receipt-stamp").first().waitFor();
  await enableTrend(page);
  const content = page.locator("#receipt > .receipt-print-content");
  const appearance = page.locator('[data-settings-tab="appearance"]');
  const texture = page.getByRole("switch", { name: "热敏打印纹理", exact: true });
  const setTexture = async (enabled: boolean) => {
    await appearance.click();
    if ((await texture.isChecked()) !== enabled) {
      await texture.focus();
      await texture.press("Space");
    }
    await page.waitForFunction((expected) => {
      const saved = JSON.parse(sessionStorage.getItem("options") || "{}");
      const receipt = document.querySelector<HTMLElement>("#receipt");
      const content = receipt?.querySelector<HTMLElement>(":scope > .receipt-print-content");
      return (
        saved.thermalTexture === expected &&
        receipt?.dataset.thermalTexture === String(expected) &&
        content?.dataset.printTexture === (expected ? "thermal" : "none")
      );
    }, enabled);
    assert.equal(await texture.isChecked(), enabled);
    assert.equal(
      await content.evaluate((node) => getComputedStyle(node).maskImage !== "none"),
      enabled,
    );
  };
  const capture = async (key: string) => {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    if (process.env.RECEIPT_SCREENSHOTS) {
      await mkdir(process.env.RECEIPT_SCREENSHOTS, { recursive: true });
      for (const [name, selector] of Object.entries({
        text: ".total-cost",
        chart: ".module-trend",
        barcode: "#barcode-wrap",
      })) {
        await page.locator(`#receipt ${selector}`).screenshot({
          path: path.join(process.env.RECEIPT_SCREENSHOTS, `receipt-thermal-${key}-${name}.png`),
          animations: "disabled",
        });
      }
    }
    await page.locator('[data-settings-tab="export"]').click();
    await page.evaluate(() => {
      delete (window as typeof window & { copiedPng?: Blob }).copiedPng;
    });
    await page.getByRole("button", { name: "复制渲染图片" }).click();
    await page.waitForFunction(
      () => (window as typeof window & { copiedPng?: Blob }).copiedPng instanceof Blob,
      undefined,
      { timeout: 15_000 },
    );
    const size = await page.evaluate(capturePrintPixels, key);
    assert.equal(size.width, 1440);
    assert.ok(size.height > 0);
  };
  await appearance.click();
  assert.equal(await texture.isChecked(), true, "thermal printing should be enabled by default");
  await setTexture(false);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#receipt .receipt-stamp").first().waitFor();
  await appearance.click();
  assert.equal(await texture.isChecked(), false, "disabled texture must survive a reload");
  for (const mode of ["light", "dark"]) {
    await appearance.click();
    await page.getByText(mode === "dark" ? "深色模式" : "浅色模式", { exact: true }).click();
    await setTexture(false);
    await capture(`${mode}-off`);
    await setTexture(true);
    await capture(`${mode}-on`);
    const result = await page.evaluate(comparePrintPixels, mode);
    assert.equal(result.sameSize, true, `${mode} texture must not alter the PNG dimensions`);
    for (const [name, region] of Object.entries(result.regions)) {
      assert.equal(region.sameBounds, true, `${mode} ${name} texture must not move content`);
      assert.equal(region.opaque, true, `${mode} ${name} must retain an opaque paper background`);
      if (name === "paper")
        assert.equal(region.changed, 0, `${mode} texture must not draw an overlay on the paper`);
      else {
        assert.ok(region.changed > 4, `${mode} ${name} must visibly acquire thermal gaps in PNG`);
        assert.ok(
          region.sourceInk > 4 && region.retainedInk > region.sourceInk / 2,
          `${mode} ${name} must retain its original ink and shape`,
        );
        assert.ok(
          region.unexpectedInk <= region.sourceInk * 0.02,
          `${mode} ${name} may only remove ink toward the paper color`,
        );
      }
    }
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#receipt .receipt-stamp").first().waitFor();
  await appearance.click();
  assert.equal(await texture.isChecked(), true, "enabled texture must survive a reload");
  assert.equal(await content.getAttribute("data-print-texture"), "thermal");
});

test("rolling receipts use gateway totals, not the calendar bridge's totals", async (context) => {
  const details = { ...usageDetails, zone: "UTC", currency: "CNY", rate: 7 };
  const { browserContext, base, bridge } = await isolatedPlugin(context, details);
  const page = await browserContext.newPage();
  const totals = { calls: 5, cost: 1.25, input: 375, output: 125 };
  const capturedAt = Date.parse("2027-01-01T01:23:45Z");
  const json = {
    ...totals,
    capturedAt,
    hours: [{ time: capturedAt - 3_600_000, calls: 5, cost: 1.25, tokens: 500 }],
    agents: [{ id: "codex", models: [{ model: "rolling-only", ...totals }] }],
  };
  await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  const cost = page.locator("#receipt .total-cost");
  await cost.waitFor();
  await enableTrend(page);
  await page.locator('[data-settings-tab="overview"]').click();
  const rolling = page.locator('[data-period="24h"]');
  await rolling.click();
  await page.locator("#load-state").waitFor();
  assert.equal(await cost.count(), 0, "a missing gateway must not leave today's bill on screen");
  await page.locator('[data-period="week"]').click();
  await cost.waitFor();
  await page.route("**/api/usage/24h", (route) => route.fulfill({ json }));
  await rolling.click();
  await page.getByText("rolling-only", { exact: true }).first().waitFor();
  assert.equal(await cost.textContent(), "¥8.7500");
  assert.equal(
    await page.locator("#receipt-period-text").innerText(),
    "2026-12-31 01:23:45 — 2027-01-01 01:23:45",
  );
  assert.match(await page.locator('[aria-label="账单概览"]').innerText(), /5 次调用/);
  assert.match(await page.locator(".trend-period").innerText(), /近 24 小时/);
  await page.locator('[data-period="day"]').click();
  await page.locator("#receipt .receipt-model-row").first().waitFor();
  assert.doesNotMatch(await page.locator("#receipt").innerText(), /rolling-only/);
});

test("the annual heatmap supplements a 30-day receipt without changing its totals or trend", async (context) => {
  const { browserContext, base, bridge } = await isolatedPlugin(context, { icons: {}, agents: [] });
  const page = await browserContext.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: new Date("2026-06-17T12:00:00Z") });
  await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  await page.locator("#receipt .total-cost").waitFor();
  await enableTrend(page);
  const today = await page.evaluate(() => new Intl.DateTimeFormat("sv-SE").format(new Date()));
  const history = await page.evaluateHandle(
    ({ monthStart, older }) => {
      const { magpie } = window as Window & { magpie?: Bridge };
      if (!magpie) throw new Error("Missing test bridge");
      const read = magpie.read.bind(magpie);
      const state = { unavailable: true };
      magpie.read = async (capability, range) => {
        if (range.from === "all" || range.from >= monthStart) return read(capability, range);
        if (state.unavailable) throw new Error("History unavailable");
        const day = { date: older, calls: 300, cost: 99, tokens: 8_000_000 };
        const days = range.from <= older && older <= range.date ? [day] : [];
        return { ...range, calls: day.calls, cost: day.cost, days };
      };
      return state;
    },
    { monthStart: shiftDate(today, -29), older: shiftDate(today, -360) },
  );
  const heatmap = page.locator('[data-receipt-module="heatmap"]');
  const years = heatmap.locator("svg[data-heatmap-year]");
  const selectMonth = async (activeDays: number) => {
    await page.locator('[data-period="month"]').click();
    await heatmap
      .locator("figcaption")
      .filter({ hasText: `活跃 ${activeDays} 天` })
      .waitFor();
    assert.equal(await years.count(), 1);
    assert.equal(await page.locator("#receipt .total-cost").textContent(), "$4.0000");
    assert.equal(await page.locator(".receipt-call-summary strong").first().textContent(), "2");
    assert.equal(await page.locator(".trend-mark").count(), 30);
  };
  await selectMonth(30);
  await page.locator('[data-period="week"]').click();
  await heatmap.waitFor({ state: "detached" });
  await history.evaluate((state) => {
    state.unavailable = false;
  });
  await selectMonth(31);
  const cells = async (level: number) => {
    const path = await years.locator(`path[data-heatmap-level="${level}"]`).getAttribute("d");
    return path?.match(/M/g)?.length;
  };
  assert.equal(await cells(4), 1, "only the older record reaches the peak");
  const empty = await cells(0);
  assert.ok(empty === 334 || empty === 335, "every remaining day gets a placeholder");
  await page.locator('[data-period="all"]').click();
  await years.nth(1).waitFor();
});

test("add and restore a priced rule in an isolated receipt page", async (context) => {
  const { browserContext, base, bridge, directory } = await isolatedPlugin(context);
  const page = await browserContext.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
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
  await page.waitForFunction(
    () =>
      document.querySelector('[data-settings-tab="models"]')?.getAttribute("aria-selected") ===
      "true",
  );
  await page.locator("#model-config-root").waitFor({ state: "visible" });
  const indicatorStyle = await page
    .locator('[data-slot="autocomplete-indicator-button"]')
    .first()
    .evaluate((button) => {
      const style = getComputedStyle(button);
      const icon = button.querySelector("svg")!.getBoundingClientRect();
      return {
        border: style.borderWidth,
        padding: style.padding,
        background: style.backgroundColor,
        iconWidth: icon.width,
        iconHeight: icon.height,
      };
    });
  assert.equal(
    indicatorStyle.border,
    "0px",
    "Magpie bridge defaults must not add an extra border to the HeroUI indicator",
  );
  assert.equal(
    indicatorStyle.padding,
    "0px",
    "Magpie bridge defaults must not pad or crop the HeroUI indicator",
  );
  assert.equal(
    indicatorStyle.background,
    "rgba(0, 0, 0, 0)",
    "HeroUI indicator must not become a separate white button",
  );
  assert.equal(indicatorStyle.iconWidth, 16);
  assert.equal(indicatorStyle.iconHeight, 16);
  const assertSvgInsideButton = async (button: Locator, label: string) => {
    const bounds = await button.evaluate((node) => {
      const buttonBounds = node.getBoundingClientRect();
      const iconRect = node.querySelector("svg")?.getBoundingClientRect();
      return (
        iconRect && {
          button: {
            left: buttonBounds.left,
            right: buttonBounds.right,
            top: buttonBounds.top,
            bottom: buttonBounds.bottom,
          },
          icon: {
            left: iconRect.left,
            right: iconRect.right,
            top: iconRect.top,
            bottom: iconRect.bottom,
            width: iconRect.width,
            height: iconRect.height,
          },
        }
      );
    });
    if (!bounds) throw new Error(`${label} button should contain an SVG`);
    assert.ok(
      bounds.icon.width > 0 && bounds.icon.height > 0,
      `${label} SVG should have a visible size`,
    );
    assert.ok(
      bounds.icon.left >= bounds.button.left - 1 && bounds.icon.right <= bounds.button.right + 1,
      `${label} SVG should fit horizontally inside its button`,
    );
    assert.ok(
      bounds.icon.top >= bounds.button.top - 1 && bounds.icon.bottom <= bounds.button.bottom + 1,
      `${label} SVG should fit vertically inside its button`,
    );
  };
  const assertFieldInputDefaults = async (input: Locator, label: string) => {
    const style = await input.evaluate((node) => {
      const computed = getComputedStyle(node);
      return {
        borderWidth: computed.borderWidth,
        borderRadius: computed.borderRadius,
        background: computed.backgroundColor,
      };
    });
    assert.equal(style.borderWidth, "0px", `${label} should not get a host border`);
    assert.equal(
      style.borderRadius,
      "0px",
      `${label} should follow the HeroUI compound field shape`,
    );
    assert.equal(
      style.background,
      "rgba(0, 0, 0, 0)",
      `${label} should keep its HeroUI transparent fill`,
    );
  };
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
  const draft = page.getByTestId("new-rule");
  const draftName = draft.getByRole("textbox", { name: "归并显示名称" });
  const modelPicker = draft.getByTestId("model-ids");
  const expectedPriceCount = Object.keys(metadata.prices.billing_expr).length.toLocaleString(
    "zh-CN",
  );
  await page
    .locator("#model-price-source-status")
    .filter({ hasText: `${expectedPriceCount} 个官方价格` })
    .waitFor();
  await draft.getByPlaceholder(`例如 ${ids[1]}`, { exact: true }).waitFor();
  const refreshPrices = page.getByRole("button", { name: "重新读取价格和模型目录" });
  const sourcesTooltip = page.locator('[data-slot="popover-dialog"]');
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await openSettings(page, "models");
    await refreshPrices.hover();
    await sourcesTooltip.waitFor();
    await sourcesTooltip.evaluate(async (element) => {
      await Promise.all(element.getAnimations().map((animation) => animation.finished));
    });
    const button = await refreshPrices.boundingBox();
    const tooltip = await sourcesTooltip.boundingBox();
    const arrow = await sourcesTooltip.locator('[data-slot="popover-overlay-arrow"]').boundingBox();
    assert.ok(button && tooltip && arrow);
    const offset = tooltip.y - button.y - button.height;
    assert.ok(offset >= 0 && offset <= 16, `${width}px: tooltip gap is ${offset}px`);
    assert.ok(
      Math.abs(arrow.x + arrow.width / 2 - button.x - button.width / 2) <= 2,
      `${width}px: tooltip arrow must point to refresh, not a source link`,
    );
    assert.ok(tooltip.x >= 0 && tooltip.x + tooltip.width <= width && tooltip.height <= 240);
    if (width === 320) {
      await screenshot("receipt-price-sources-320.png", false);
      await page.mouse.move(0, 0);
      await sourcesTooltip.waitFor({ state: "hidden" });
      await closeSettings(page);
    }
  }
  assert.doesNotMatch(await sourcesTooltip.innerText(), /https?:\/\//);
  assert.match(
    await sourcesTooltip.innerText(),
    /供应商目录[\s\S]*vendors\.json[\s\S]*模型目录[\s\S]*models\.json[\s\S]*价格表[\s\S]*ratio_config-v1-base\.json/,
  );
  await screenshot("receipt-price-sources.png", false);
  const links = sourcesTooltip.getByRole("link");
  const firstSourceDetail = sourcesTooltip.locator("p").nth(1);
  await links.first().hover();
  await firstSourceDetail.hover();
  await page.waitForTimeout(800);
  assert.equal(
    await sourcesTooltip.isVisible(),
    true,
    "source details should remain visible while the pointer stays inside the source panel",
  );
  assert.deepEqual(
    await links.evaluateAll((nodes) =>
      nodes.map((node) => [node.getAttribute("href"), node.getAttribute("target")]),
    ),
    [
      ["https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/vendors.json", "_blank"],
      ["https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/models.json", "_blank"],
      ["https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json", "_blank"],
    ],
  );
  await browserContext.route("https://basellm.github.io/**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: "{}",
    }),
  );
  const [priceSource] = await Promise.all([
    page.waitForEvent("popup"),
    links.getByText("价格表", { exact: true }).click(),
  ]);
  await priceSource.waitForURL(
    "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json",
  );
  await priceSource.close();
  await page.mouse.move(0, 0);
  const modelTrigger = modelPicker.locator('[data-slot="autocomplete-trigger"]');
  const popover = page.locator('[data-slot="autocomplete-popover"]:visible');
  const searchModels = popover.locator("input");
  assert.equal(
    await modelPicker.locator('[data-slot="autocomplete-trigger"]').count(),
    1,
    "upstream model IDs must use HeroUI Autocomplete",
  );
  const addModel = async (id: string) => {
    await modelTrigger.click();
    await searchModels.fill(id);
    const option = page.getByRole("option").filter({ hasText: id }).first();
    await option.waitFor();
    const layout = await popover.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      const trigger = document
        .querySelector('[data-testid="model-ids"] [data-slot="autocomplete-trigger"]')
        ?.getBoundingClientRect();
      const list = node.querySelector<HTMLElement>('[data-slot="list-box"]');
      return {
        left: rect.left,
        right: rect.right,
        width: rect.width,
        listHeight: list?.clientHeight ?? 0,
        triggerWidth: trigger?.width ?? 0,
        viewport: window.innerWidth,
      };
    });
    assert.ok(
      layout.width <= layout.triggerWidth + 1,
      `model autocomplete should match trigger width (${layout.width} > ${layout.triggerWidth})`,
    );
    assert.ok(
      layout.right <= layout.viewport + 1,
      `model autocomplete should stay inside viewport (${layout.right} > ${layout.viewport})`,
    );
    assert.ok(
      layout.listHeight <= 320,
      `model options should remain in the bounded HeroUI list (${layout.listHeight})`,
    );
    await option.click();
    await draft.locator(`[aria-label="移除模型 ID ${id}"]`).waitFor();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await popover.waitFor({ state: "hidden" });
  };
  await modelPicker.locator('[data-slot="autocomplete-trigger"]').click();
  const initialPopover = page
    .locator('[data-slot="autocomplete-popover"]')
    .filter({ visible: true })
    .first();
  await initialPopover.getByText("上游供应商", { exact: true }).waitFor();
  await initialPopover.getByText("模型接口", { exact: true }).waitFor();
  assert.ok(
    (await initialPopover.innerText()).includes("DeepSeek"),
    "model directory should show vendor names",
  );
  assert.ok(
    (await initialPopover.innerText()).includes("MiniMax"),
    "model interface section should show its vendor names",
  );
  const checkVirtualList = async (lastId: string) => {
    const list = popover.locator('[data-slot="list-box"]');
    const options = list.getByRole("option");
    await options.first().waitFor();
    assert.ok(
      (await options.count()) < 80,
      "large directories must only mount a small window of options",
    );
    await list.evaluate((node) => {
      node.scrollTop = node.scrollHeight;
    });
    await options.filter({ hasText: lastId }).waitFor();
    assert.ok((await options.count()) < 80, "scrolling must recycle options");
    await list.evaluate((node) => {
      node.scrollTop = 0;
    });
  };
  await screenshot("receipt-model-choices.png", false);
  await initialPopover.locator('[data-brand="Claude"] svg').first().waitFor();
  await checkVirtualList("catalog-minimax-model-998");
  const unfilteredMetrics = await initialPopover.evaluate((node) => {
    const list = node.querySelector<HTMLElement>('[data-slot="list-box"]');
    return {
      height: node.getBoundingClientRect().height,
      listHeight: list?.clientHeight ?? 0,
      listScrollHeight: list?.scrollHeight ?? 0,
    };
  });
  assert.ok(
    unfilteredMetrics.height <= 390,
    `model popover height should remain bounded (${unfilteredMetrics.height}px)`,
  );
  assert.ok(
    unfilteredMetrics.listHeight <= 320,
    `model results list should use HeroUI's height limit (${unfilteredMetrics.listHeight}px)`,
  );
  assert.ok(
    unfilteredMetrics.listScrollHeight > unfilteredMetrics.listHeight,
    "a long model directory should scroll inside the HeroUI list",
  );
  await assertFieldInputDefaults(
    initialPopover.locator('[data-slot="search-field-input"]'),
    "model SearchField input",
  );
  await assertSvgInsideButton(
    modelPicker.locator('[data-slot="autocomplete-indicator-button"]'),
    "model Autocomplete indicator",
  );
  await searchModels.fill(ids[0]);
  const sharedProviderChoice = page.getByRole("option").filter({ hasText: ids[0] }).first();
  await sharedProviderChoice.waitFor();
  assert.match(await sharedProviderChoice.innerText(), /DeepSeek.*备用网关.*官方模型接口已收录/);
  assert.equal(await sharedProviderChoice.locator('[data-brand="DeepSeek"] svg').count(), 1);
  assert.ok(
    await sharedProviderChoice
      .locator('[data-brand="DeepSeek"] svg')
      .evaluate((svg) => /(?:fill|stroke)="#(?:[\da-f]{3,8})"/i.test(svg.outerHTML)),
    "the DeepSeek model selector should use a color logo in the control panel",
  );
  await searchModels.fill(longCatalogId);
  const longModelChoice = page.getByRole("option").filter({ hasText: longCatalogId }).first();
  await longModelChoice.waitFor();
  const truncatedId = await longModelChoice
    .locator(`span[title="${longCatalogId}"]`)
    .evaluate((node) => ({
      clientWidth: node.clientWidth,
      scrollWidth: node.scrollWidth,
    }));
  assert.ok(
    truncatedId.clientWidth < truncatedId.scrollWidth,
    "long model IDs should be clipped inside their option",
  );
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await popover.waitFor({ state: "hidden" });
  await addModel(ids[0]);
  assert.equal(await draftName.inputValue(), "deepseek");
  await addModel(ids[1]);
  assert.match(
    await draft
      .locator('[data-testid="price-model"] [data-slot="autocomplete-trigger"]')
      .innerText(),
    /^deepseek-flash\s*自动匹配$/,
  );
  const choosePrice = async (picker: Locator, id: string) => {
    await picker.locator('[data-slot="autocomplete-trigger"]').click();
    const visiblePricePopover = page.locator('[data-slot="autocomplete-popover"]:visible').last();
    const search = visiblePricePopover.locator("input");
    await search.fill(id);
    const option = visiblePricePopover.getByRole("option").filter({ hasText: id }).first();
    await option.waitFor();
    await option.click();
    await visiblePricePopover.waitFor({ state: "hidden" });
  };
  const assertLongPriceLayout = async (
    picker: Locator,
    minVisibleWidth = 0,
    maxVisibleWidth = 192,
  ) => {
    const layout = await picker
      .locator('[data-slot="autocomplete-trigger"]')
      .evaluate((trigger) => {
        const value = trigger.querySelector<HTMLElement>("span[title]")!;
        const triggerBounds = trigger.getBoundingClientRect();
        const sidebarBounds = trigger.closest<HTMLElement>(".sidebar")!.getBoundingClientRect();
        const scroller = trigger.closest<HTMLElement>(
          '.sidebar > [data-slot="scroll-shadow"][data-orientation="vertical"], [data-slot="drawer-body"]',
        )!;
        return {
          triggerFits:
            triggerBounds.left >= sidebarBounds.left - 1 &&
            triggerBounds.right <= sidebarBounds.right + 1,
          visibleValueWidth: value.clientWidth,
          fullValueWidth: value.scrollWidth,
          horizontalOverflow: scroller.scrollWidth - scroller.clientWidth,
        };
      });
    assert.ok(
      layout.triggerFits,
      `price trigger should fit in the sidebar: ${JSON.stringify(layout)}`,
    );
    assert.ok(
      layout.visibleValueWidth > minVisibleWidth &&
        layout.visibleValueWidth <= maxVisibleWidth &&
        layout.fullValueWidth > layout.visibleValueWidth,
      `selected long price should use an ellipsized value: ${JSON.stringify(layout)}`,
    );
    assert.ok(
      layout.horizontalOverflow <= 1,
      `long prices must not widen the internal sidebar scroller: ${JSON.stringify(layout)}`,
    );
  };
  const draftPricePicker = draft.locator('[data-testid="price-model"]');
  await draftPricePicker.locator('[data-slot="autocomplete-trigger"]').click();
  await popover.getByText("计价方式", { exact: true }).waitFor();
  await popover.getByTitle("DeepSeek", { exact: true }).waitFor();
  await screenshot("receipt-price-choices.png", false);
  await checkVirtualList("catalog-minimax-model-1198");
  await searchModels.fill("deepseek-flash");
  const priceOption = popover.getByRole("option").filter({ hasText: "DeepSeek V4.1 Flash" });
  await priceOption.waitFor();
  assert.equal(await priceOption.locator('[data-brand="DeepSeek"] svg').count(), 1);
  assert.ok(
    await priceOption
      .locator('[data-brand="DeepSeek"] svg')
      .evaluate((svg) => /(?:fill|stroke)="#(?:[\da-f]{3,8})"/i.test(svg.outerHTML)),
    "the DeepSeek price selector should use a color logo in the control panel",
  );
  await popover.getByTitle("MiniMax", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await popover.waitFor({ state: "hidden" });
  await choosePrice(draftPricePicker, longPriceId);
  await page.setViewportSize({ width: 320, height: 900 });
  await openSettings(page, "models");
  await assertLongPriceLayout(draftPricePicker);
  await closeSettings(page);
  await openSettings(page, "overview");
  await openSettings(page, "models");
  assert.equal(await draftName.inputValue(), "deepseek");
  for (const id of ids) assert.ok(await draft.getByTitle(id, { exact: true }).isVisible());
  assert.ok(await draftPricePicker.getByTitle(longPriceId, { exact: true }).isVisible());
  await closeSettings(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openSettings(page, "models");
  await assertLongPriceLayout(draftPricePicker, 192, 560);
  await choosePrice(draftPricePicker, "自动匹配");
  await draftName.click();
  const compactModelOptions = await modelPicker
    .locator("select option")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value).filter(Boolean),
    );
  const compactPriceOptions = await draftPricePicker
    .locator("select option")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value).filter(Boolean),
    );
  assert.equal(
    compactModelOptions.length,
    2,
    "a closed, unfocused model picker should only retain its selected collection items",
  );
  assert.equal(
    compactPriceOptions.length,
    1,
    "a closed, unfocused price picker should only retain its selected collection item",
  );
  const draftIds = page.locator('[aria-label="待归并模型 ID"]');
  assert.equal(await draftIds.locator('button[aria-label^="移除模型 ID "]').count(), 2);
  await draftIds.locator(`[aria-label="移除模型 ID ${ids[1]}"]`).click();
  assert.equal(await draftIds.locator('button[aria-label^="移除模型 ID "]').count(), 1);
  await addModel(ids[1]);
  assert.equal(await draftIds.locator('button[aria-label^="移除模型 ID "]').count(), 2);
  await draft.getByRole("button", { name: "添加归并规则" }).click();
  assert.deepEqual(errors, []);
  await page.waitForFunction(() =>
    JSON.parse(sessionStorage.getItem("options") || "{}").modelMappings?.some(
      (mapping: { ids: string[] }) => mapping.ids.length === 2,
    ),
  );
  assert.equal(await draftName.getAttribute("placeholder"), "例如 relay/customClaudeV5");
  await page.reload();
  await modelTab.click();
  const savedRules = page.locator('[aria-labelledby="saved-model-heading"]');
  const items = savedRules.locator('[data-slot="accordion-item"]');
  const deepseekRule = items.filter({ hasText: "deepseek" }).first();
  const savedTrigger = deepseekRule.locator('[data-slot="accordion-trigger"]');
  const checkRuleHover = async (button: typeof savedTrigger) => {
    await button.hover();
    const radii = await button.evaluate((trigger) => {
      const style = getComputedStyle(trigger);
      return [
        style.borderTopLeftRadius,
        style.borderTopRightRadius,
        style.borderBottomRightRadius,
        style.borderBottomLeftRadius,
      ];
    });
    assert.ok(
      radii.every((radius) => parseFloat(radius) > 0),
      `expected rounded hover edges: ${radii.join(", ")}`,
    );
  };
  await checkRuleHover(savedTrigger);
  const expandDeepseek = async () => {
    if ((await savedTrigger.getAttribute("aria-expanded")) !== "true") await savedTrigger.click();
    await deepseekRule.getByTestId("edit-rule").waitFor();
  };
  assert.equal(await savedRules.getByTestId("edit-rule").count(), 0);
  await expandDeepseek();
  await deepseekRule.getByText(/当前区间估算 \$0\.2709/).waitFor();
  const reloaded = ["prices", "models", "vendors"].map((endpoint) =>
    page.waitForResponse(
      (response) => response.url().includes(`/api/metadata/${endpoint}?refresh=1`) && response.ok(),
    ),
  );
  await refreshPrices.hover();
  await sourcesTooltip.waitFor();
  await refreshPrices.click();
  await Promise.all(reloaded);
  await page.mouse.move(0, 0);
  await sourcesTooltip.waitFor({ state: "hidden" });
  await page
    .locator("#model-price-source-status")
    .filter({ hasText: new RegExp(`${expectedPriceCount} 个官方价格`) })
    .waitFor();
  assert.match(
    await page.innerText("#model-price-source-status"),
    new RegExp(`${expectedPriceCount} 个官方价格`),
  );
  assert.match(
    await deepseekRule
      .locator('[data-testid="price-model"] [data-slot="autocomplete-trigger"]')
      .innerText(),
    /^deepseek-flash\s*自动匹配$/,
  );
  assert.match(await page.innerText("#model-config-root"), /当前区间估算 \$0\.2709/);
  const savedPricePicker = deepseekRule.locator('[data-testid="price-model"]');
  const savedName = deepseekRule.locator('[aria-label="归并显示名称"]');
  const saveRule = deepseekRule.getByRole("button", { name: "保存规则" });
  const cancelRule = deepseekRule.getByRole("button", { name: "取消编辑" });
  assert.ok((await saveRule.isDisabled()) && (await cancelRule.isDisabled()));
  await modelTrigger.click();
  await searchModels.fill(ids[0]);
  await popover.getByText("没有匹配的模型。").waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await popover.waitFor({ state: "hidden" });
  await deepseekRule.getByTestId("model-ids").locator('[data-slot="autocomplete-trigger"]').click();
  await popover.getByText("已选模型", { exact: true }).waitFor();
  assert.match(await popover.innerText(), /已选模型[\s\S]*上游供应商[\s\S]*模型接口/);
  for (const id of ids) assert.equal(await popover.getByTitle(id, { exact: true }).count(), 1);
  await page.keyboard.press("Escape");
  await popover.waitFor({ state: "hidden" });
  await draftName.fill("另一条规则");
  await savedName.fill("修改中");
  assert.ok((await saveRule.isEnabled()) && (await cancelRule.isEnabled()));
  await deepseekRule.locator(`[aria-label="移除模型 ID ${ids[0]}"]`).click();
  await deepseekRule.getByRole("button", { name: "取消编辑" }).click();
  assert.equal(await savedName.inputValue(), "deepseek");
  assert.ok((await saveRule.isDisabled()) && (await cancelRule.isDisabled()));
  assert.equal(await deepseekRule.locator('button[aria-label^="移除模型 ID "]').count(), 2);
  await choosePrice(savedPricePicker, longPriceId);
  await page.setViewportSize({ width: 320, height: 900 });
  await openSettings(page, "models");
  await expandDeepseek();
  await assertLongPriceLayout(savedPricePicker);
  await openSettings(page, "overview");
  await openSettings(page, "models");
  await expandDeepseek();
  assert.equal(await draftName.inputValue(), "另一条规则");
  assert.ok(await savedPricePicker.getByTitle(longPriceId, { exact: true }).isVisible());
  assert.ok(await saveRule.isEnabled());
  await closeSettings(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openSettings(page, "models");
  await expandDeepseek();
  const total = page.locator("#receipt .total-cost");
  assert.equal(await total.textContent(), "$0.2709");
  await saveRule.click();
  await page.waitForFunction(
    () => document.querySelector("#receipt .total-cost")?.textContent === "$0.4290",
  );
  assert.equal(await total.textContent(), "$0.4290");
  assert.ok((await saveRule.isDisabled()) && (await cancelRule.isDisabled()));
  await page.waitForFunction(
    (priceId) =>
      JSON.parse(sessionStorage.getItem("options") || "{}").modelMappings[0].priceModel === priceId,
    longPriceId,
  );
  assert.equal(
    await draftName.inputValue(),
    "另一条规则",
    "saving an existing rule must leave the add form intact",
  );
  await choosePrice(savedPricePicker, "自动匹配");
  await saveRule.click();
  await page.waitForFunction(
    () => document.querySelector("#receipt .total-cost")?.textContent === "$0.2709",
  );
  assert.equal(await total.textContent(), "$0.2709");
  await page.waitForFunction(
    () => !JSON.parse(sessionStorage.getItem("options") || "{}").modelMappings[0].priceModel,
  );
  await draftName.fill("");
  assert.match(await deepseekRule.innerText(), /当前区间估算 \$0\.2709/);
  await savedName.scrollIntoViewIfNeeded();
  await screenshot("receipt-rule-inline.png", false);

  const assertLayout = async (
    width: number,
    { dark = false, screenshotName }: { dark?: boolean; screenshotName?: string } = {},
  ) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    if (width < 1024) {
      await page.locator("[data-settings-open]").waitFor();
      assert.equal(await page.locator("#editor:visible").count(), 0);
      assert.ok(await page.locator("#receipt-frame").isVisible());
    }
    await openSettings(page, "models");
    await expandDeepseek();
    await page.locator('[aria-label="deepseek 上游模型 ID"]').waitFor();
    if (screenshotName) await screenshot(screenshotName);
    assert.equal(
      await page.locator(".settings-panel:visible").count(),
      1,
      `${width}px should render only the selected settings panel`,
    );
    const layout = await page.evaluate(() => {
      const frame = document.querySelector("#receipt-frame")?.getBoundingClientRect();
      const controls = document.querySelector(".sidebar")?.getBoundingClientRect();
      const viewport = window.innerWidth;
      const scrollWidth =
        document.scrollingElement?.scrollWidth || document.documentElement.scrollWidth;
      const overflowing = [...document.querySelectorAll<HTMLElement>("body *")]
        .map((node) => ({ node, rect: node.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width && (rect.left < -1 || rect.right > viewport + 1))
        .slice(0, 24)
        .map(({ node, rect }) => {
          const styles = getComputedStyle(node);
          const parent = node.parentElement?.getBoundingClientRect();
          return `${node.tagName.toLowerCase()}${node.getAttribute("data-slot") ? `[data-slot=${node.getAttribute("data-slot")}]` : ""} ${Math.round(rect.left)}..${Math.round(rect.right)} ${styles.width}/${styles.minWidth} parent ${Math.round(parent?.left ?? 0)}..${Math.round(parent?.right ?? 0)} ${node.textContent?.trim().slice(0, 48)}`;
        });
      return {
        viewport,
        scrollWidth,
        frame: frame && { left: frame.left, right: frame.right, width: frame.width },
        controls: controls && {
          left: controls.left,
          right: controls.right,
          width: controls.width,
        },
        overflowing,
      };
    });
    assert.ok(
      layout.scrollWidth <= layout.viewport + 1,
      `${width}px page overflows horizontally: ${layout.overflowing.join(" | ")}`,
    );
    assert.ok(layout.frame, `receipt-frame is visible at ${width}px`);
    assert.ok(layout.controls, `controls are visible at ${width}px`);
    assert.ok(
      layout.frame.left >= -1 && layout.frame.right <= layout.viewport + 1,
      `receipt-frame exceeds ${width}px viewport`,
    );
    assert.ok(
      layout.controls.left >= -1 && layout.controls.right <= layout.viewport + 1,
      `controls exceed ${width}px viewport`,
    );
    if (width >= 1440)
      assert.ok(layout.controls.width >= 400, "desktop settings panel should remain usable");
    if (width <= 390)
      assert.ok(layout.frame.width >= width * 0.9, "phone previews should use the available width");
    if (width < 1024) {
      const dialog = await page.locator('[data-slot="drawer-dialog"]').boundingBox();
      assert.ok(
        dialog && dialog.y >= -1 && Math.abs(dialog.y + dialog.height - 1000) <= 2,
        `${width}px settings should open at the bottom of the viewport`,
      );
      assert.equal(await page.locator('[data-slot="drawer-body"] #editor.sidebar').count(), 1);
    } else {
      assert.ok(
        layout.controls.right <= layout.frame.left + 1,
        `${width}px settings should sit beside the receipt without overlap`,
      );
    }
    const modelSelect = await modelTrigger.boundingBox();
    const periodLabels = await page.locator('[data-period="month"]').evaluate((node) => ({
      label: getComputedStyle(node.querySelector(".period-label")!).display,
      compact: getComputedStyle(node.querySelector(".period-compact")!).display,
    }));
    assert.equal(periodLabels.label !== "none", width > 520);
    assert.equal(periodLabels.compact !== "none", width <= 520);
    assert.ok(
      modelSelect && modelSelect.width >= 150,
      `model selector is too narrow at ${width}px (${modelSelect?.width ?? "missing"})`,
    );
    assert.equal(await page.getByRole("textbox", { name: "价格接口" }).count(), 0);
    const refresh = await refreshPrices.boundingBox();
    assert.ok(
      refresh &&
        refresh.x >= layout.controls.left &&
        refresh.x + refresh.width <= layout.controls.right,
      `price refresh button should fit in the sidebar at ${width}px`,
    );
    const tabIds = await page
      .locator('[role="tab"][data-settings-tab]')
      .evaluateAll((tabs) => tabs.map((tab) => (tab as HTMLElement).dataset.settingsTab || ""));
    const tabLayout = await page.locator('[role="tab"][data-settings-tab]').evaluateAll((tabs) => {
      const list = tabs[0]?.parentElement?.getBoundingClientRect();
      return tabs.map((tab) => {
        const rect = tab.getBoundingClientRect();
        return {
          visible: rect.width > 0 && rect.height > 0,
          left: rect.left,
          right: rect.right,
          listLeft: list?.left,
          listRight: list?.right,
        };
      });
    });
    assert.deepEqual(
      tabIds,
      ["overview", "modules", "appearance", "models", "export"],
      "settings tabs should follow the requested order",
    );
    if (width < 1024) {
      assert.equal(await page.locator("[data-settings-open]").count(), 1);
      assert.equal(
        await page.locator('[data-slot="drawer-dialog"] [data-settings-tab]').count(),
        tabIds.length,
      );
    }
    for (const tab of tabLayout) {
      assert.ok(tab.visible, `settings tab should remain visible at ${width}px`);
      assert.ok(
        tab.left >= (tab.listLeft || 0) - 1 && tab.right <= (tab.listRight || width) + 1,
        `settings tab should fit inside its HeroUI list at ${width}px`,
      );
    }
    for (const tabId of tabIds) {
      await openSettings(page, tabId);
      assert.equal(
        await page.locator(".settings-panel:visible").count(),
        1,
        `${tabId} should display only its own settings`,
      );
      const selectedTabId = await page
        .locator(`[role="tab"][data-settings-tab="${tabId}"]`)
        .getAttribute("id");
      const panelTabId = await page
        .locator('[role="tabpanel"]:visible')
        .getAttribute("aria-labelledby");
      assert.equal(
        panelTabId,
        selectedTabId,
        `${tabId} should activate its matching settings panel`,
      );
      const overflow = await page.evaluate(() => {
        const root = document.scrollingElement || document.documentElement;
        const body = document.querySelector('[data-slot="drawer-body"]') ?? root;
        return Math.max(root.scrollWidth - root.clientWidth, body.scrollWidth - body.clientWidth);
      });
      assert.ok(overflow <= 1, `${tabId} overflows horizontally at ${width}px`);
    }
    await openSettings(page, "models");
    await closeSettings(page);
  };

  await screenshot("receipt-model-1440.png");
  for (const width of [1600, 1440, 1024, 768, 390, 320]) {
    await assertLayout(width, {
      screenshotName:
        width === 1024
          ? "receipt-model-1024.png"
          : width === 390
            ? "receipt-model-390.png"
            : undefined,
    });
  }
  await assertLayout(1440, { dark: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await page.locator('[role="tab"][data-settings-tab="modules"]').click();
  const barcodeCard = page.locator('[data-module-id="barcode"]');
  const barcodeSwitch = barcodeCard.getByRole("switch", { name: "显示条码编号" });
  const barcode = page.locator("#receipt #barcode-svg");
  const caption = page.locator("#receipt #barcode-caption");
  await barcode.waitFor();
  assert.equal(await barcode.evaluate((node) => (node as SVGElement).style.height), "96px");
  assert.equal(await barcodeCard.getByRole("switch").count(), 1);
  assert.equal(await barcodeCard.getByRole("button", { name: "高级 DIY" }).count(), 0);
  assert.equal(await barcodeCard.locator("input:not([type=checkbox])").count(), 0);
  assert.equal(await page.locator("#barcode-title, #barcode-svg title").count(), 0);
  assert.equal(await barcodeSwitch.isChecked(), true);
  const number = await caption.innerText();
  assert.match(number, /^\*MP-\d{8}-\d{4}.\*$/);
  await barcodeSwitch.press("Space");
  await caption.waitFor({ state: "detached" });
  assert.ok(await barcode.isVisible(), "hiding the number must leave the barcode intact");
  await page.waitForFunction(() => {
    const settings = JSON.parse(sessionStorage.getItem("options") || "{}");
    return (
      settings.modules?.find((module: { id: string }) => module.id === "barcode")?.appearance
        ?.showBarcodeValue === false
    );
  });
  await page.reload();
  await page.locator('[role="tab"][data-settings-tab="modules"]').click();
  assert.equal(await barcodeSwitch.isChecked(), false);
  await barcodeSwitch.press("Space");
  assert.equal(await caption.innerText(), number);
  assert.equal(await page.locator("#receipt .module-trend, #receipt .cost-caption").count(), 0);
  assert.deepEqual(await page.locator("#receipt .receipt-section-heading-title").allInnerTexts(), [
    "模型分项",
    "供应商分项",
  ]);
  const costCard = page.locator('[data-module-id="cost"]');
  const costDiy = costCard.getByRole("button", { name: "高级 DIY" });
  await costDiy.click();
  const spacingField = costCard
    .locator('[data-slot="number-field"]')
    .filter({ hasText: "模块间距" });
  const spacing = spacingField.locator('[data-slot="number-field-input"]');
  await spacing.fill("20");
  await spacing.blur();
  for (const [action, expected] of [
    ["increment", 21],
    ["decrement", 20],
  ] as const) {
    await spacingField.locator(`[data-slot="number-field-${action}-button"]`).click();
    await page.waitForFunction(
      (value) =>
        document.querySelector<HTMLElement>("#receipt .module-cost")?.style.paddingBlock ===
        `${value}px`,
      expected,
    );
    assert.equal(await spacing.inputValue(), String(expected));
  }
  await assertFieldInputDefaults(spacing, "module spacing NumberField input");
  await screenshot("receipt-modules-1440.png");
  await page.setViewportSize({ width: 320, height: 900 });
  await openSettings(page, "modules");
  await costCard.getByRole("button", { name: "编辑费用总额" }).click();
  if (!(await spacing.isVisible())) await costDiy.click();
  assert.equal(await spacing.inputValue(), "20");
  await assertSvgInsideButton(
    spacingField.locator('[data-slot="number-field-increment-button"]'),
    "module spacing increment control",
  );
  if (screenshotDirectory)
    await spacingField.screenshot({
      path: path.join(screenshotDirectory, "receipt-number-field-320.png"),
      animations: "disabled",
    });
  await closeSettings(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await openSettings(page, "modules");
  if (!(await spacing.isVisible())) await costDiy.click();
  await costCard.getByRole("button", { name: "重置费用总额配置" }).click();
  await page.locator('[role="tab"][data-settings-tab="overview"]').click();
  const dateDisclosure = page.getByRole("button", { name: "指定日期或日期区间" });
  await dateDisclosure.click();
  const dateMode = page.locator('[data-period-mode="date"]');
  const rangeMode = page.locator('[data-period-mode="range"]');
  await dateMode.waitFor();
  assert.equal(await dateMode.getAttribute("data-selected"), "true");
  assert.equal(
    await page.locator('[data-slot="date-picker"]').count(),
    1,
    "date mode should render only a single-date picker",
  );
  assert.equal(
    await page.locator('[data-slot="date-range-picker"]').count(),
    0,
    "date mode should not retain an active date-range picker",
  );
  const openDateCalendar = async () => {
    await page.locator('[data-slot="date-picker-trigger"]').click();
    const calendarPopover = page.locator('[data-slot="date-picker-popover"]:visible');
    await calendarPopover.locator('[data-slot="calendar-grid-header"]').waitFor();
    return calendarPopover;
  };
  const assertCalendarHeader = async (header: Locator, label: string) => {
    const cells = await header.locator("th").evaluateAll((nodes) =>
      nodes.map((node) => {
        const style = getComputedStyle(node);
        const range = document.createRange();
        range.selectNodeContents(node);
        const text = node.textContent?.trim() || "";
        const bounds = node.getBoundingClientRect();
        const textBounds = range.getBoundingClientRect();
        return {
          text,
          lines: range.getClientRects().length,
          visible: bounds.width > 0 && bounds.height > 0,
          textFits:
            textBounds.left >= bounds.left - 1 &&
            textBounds.right <= bounds.right + 1 &&
            textBounds.top >= bounds.top - 1 &&
            textBounds.bottom <= bounds.bottom + 1,
          paddingLeft: style.paddingLeft,
          paddingRight: style.paddingRight,
          borderBottomWidth: style.borderBottomWidth,
        };
      }),
    );
    assert.equal(cells.length, 7, `${label} should show all seven weekdays`);
    assert.ok(
      cells.every(
        (cell) => cell.text.length > 0 && cell.lines === 1 && cell.visible && cell.textFits,
      ),
      `${label} localized weekdays should stay on one visible, unclipped line: ${JSON.stringify(cells)}`,
    );
    assert.ok(
      cells.every(
        (cell) =>
          cell.paddingLeft === "0px" &&
          cell.paddingRight === "0px" &&
          cell.borderBottomWidth === "0px",
      ),
      `${label} weekday headers should keep HeroUI spacing and no host border: ${JSON.stringify(cells)}`,
    );
  };
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 900 : 1000 });
    if (width < 1024) {
      await page.locator("[data-settings-open]").waitFor();
      assert.equal(await dateDisclosure.getAttribute("aria-expanded"), "false");
    } else {
      await openSettings(page, "overview");
    }
    if ((await dateDisclosure.getAttribute("aria-expanded")) !== "true")
      await dateDisclosure.click();
    const singleCalendar = await openDateCalendar();
    await assertCalendarHeader(
      singleCalendar.locator('[data-slot="calendar-grid-header"]'),
      `${width}px single-date calendar`,
    );
    await assertSvgInsideButton(
      singleCalendar.locator('[data-slot="calendar-nav-button"]').first(),
      `${width}px calendar navigation`,
    );
    const yearTrigger = singleCalendar.locator('[data-slot="calendar-year-picker-trigger"]');
    await yearTrigger.click();
    const yearGrid = singleCalendar.locator('[data-slot="calendar-year-picker-grid"]');
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-slot="calendar-year-picker-grid"]')
          ?.getAttribute("aria-hidden") === "false",
    );
    assert.ok(
      (await yearGrid.locator('[data-slot="calendar-year-picker-year-cell"]').count()) > 0,
      `${width}px year picker should contain selectable years`,
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-slot="calendar-year-picker-grid"]')
          ?.getAttribute("aria-hidden") === "true",
    );
    assert.ok(
      await singleCalendar.locator('[data-slot="calendar-grid"]').isVisible(),
      `${width}px day grid should return after closing the year picker`,
    );
    if (width === 320) await screenshot("receipt-calendar-single-320.png", false);
    await page.keyboard.press("Escape");
    await rangeMode.click();
    assert.equal(
      await rangeMode.getAttribute("data-selected"),
      "true",
      "date-range mode should be selected explicitly",
    );
    assert.notEqual(
      await dateMode.getAttribute("data-selected"),
      "true",
      "single-date and range modes must be mutually exclusive",
    );
    assert.equal(
      await page.locator('[data-slot="date-picker"]').count(),
      0,
      "range mode should unmount the single-date picker",
    );
    assert.equal(
      await page.locator('[data-slot="date-range-picker"]').count(),
      1,
      "range mode should render one range picker",
    );
    assert.equal(
      await page.getByRole("spinbutton").count(),
      6,
      `${width}px range mode should show exactly two three-segment dates`,
    );
    await page.locator('[data-slot="date-range-picker-trigger"]').click();
    const rangeCalendar = page.locator('[data-slot="date-range-picker-popover"]:visible');
    await rangeCalendar.locator('[data-slot="range-calendar-grid-header"]').waitFor();
    await assertCalendarHeader(
      rangeCalendar.locator('[data-slot="range-calendar-grid-header"]'),
      `${width}px date-range calendar`,
    );
    await assertSvgInsideButton(
      rangeCalendar.locator('[data-slot="range-calendar-nav-button"]').first(),
      `${width}px range-calendar navigation`,
    );
    if (width === 320) await screenshot("receipt-calendar-range-320.png", false);
    await page.keyboard.press("Escape");
    if (width === 1440) {
      const rangeDates = { today: "2026-12-25", start: "2026-12-24", crossesMonth: false };
      const ariaDate = (value: string) => {
        const [year, month, day] = value.split("-").map(Number);
        return `${year}年${month}月${day}日`;
      };
      const startLabel = ariaDate(rangeDates.start);
      const endLabel = ariaDate(rangeDates.today);
      await page.locator('[data-slot="date-range-picker-trigger"]').click();
      await page
        .locator(
          '[data-slot="date-range-picker-popover"]:visible [data-slot="range-calendar-grid-header"]',
        )
        .waitFor();
      if (rangeDates.crossesMonth)
        await page.locator('[data-slot="range-calendar-nav-button"]').first().click();
      const selectDate = async (dateLabel: string) => {
        const cell = rangeCalendar.getByRole("button", { name: new RegExp(dateLabel) });
        await cell.waitFor();
        await cell.click();
      };
      await selectDate(startLabel);
      if (rangeDates.crossesMonth)
        await page.locator('[data-slot="range-calendar-nav-button"]').last().click();
      await selectDate(endLabel);
      const appliedRange = `${rangeDates.start} 00:00:00 — ${rangeDates.today}`;
      await page.waitForFunction(
        (expected) =>
          document.querySelector("#receipt-period-text")?.textContent?.startsWith(expected),
        appliedRange,
      );
      assert.ok(
        (await page.locator("#receipt-period-text").innerText()).startsWith(appliedRange),
        "selecting both dates should immediately apply the exact range to the receipt",
      );
      assert.equal(
        await rangeMode.getAttribute("data-selected"),
        "true",
        "a completed range must keep range mode selected",
      );
      assert.equal(
        await page.locator('[data-slot="date-picker"]').count(),
        0,
        "a completed range must remain mutually exclusive with single-date mode",
      );
      assert.equal(
        await page.locator('[data-slot="date-range-picker"]').count(),
        1,
        "a completed range should be represented by the active range picker",
      );
    }
    await dateMode.click();
    assert.equal(
      await dateMode.getAttribute("data-selected"),
      "true",
      "switching back should select single-date mode",
    );
    assert.equal(
      await page.locator('[data-slot="date-range-picker"]').count(),
      0,
      "switching back should remove the stale range picker",
    );
    assert.equal(
      await page.getByRole("spinbutton").count(),
      3,
      `${width}px single-date mode should show exactly one three-segment date`,
    );
  }
  await page.locator('[role="tab"][data-settings-tab="overview"]').click();
  await page.locator('[role="tab"][data-settings-tab="export"]').click();
  await page
    .locator(
      '[data-export-details][data-state="ready"][data-width="1440"][data-height][data-bytes]',
    )
    .waitFor();
  await screenshot("receipt-export-1440.png");

  const selectByLabel = async (label: string, option: RegExp) => {
    await page.getByRole("button", { name: new RegExp(label) }).click();
    await page.getByRole("option", { name: option }).click();
  };
  await page.locator('[role="tab"][data-settings-tab="overview"]').click();
  const checkTokenTotal = async (expected: string) => {
    await page.locator('[aria-label="账单概览"]').getByText(expected, { exact: true }).waitFor();
    await page.waitForFunction(
      (text) =>
        document
          .querySelector(".module-tokens .receipt-line.strong .receipt-line-value")
          ?.textContent?.trim() === text,
      expected,
    );
  };
  await selectByLabel("Token 显示格式", /紧凑单位/);
  await selectByLabel("Token 单位换算", /自动/);
  await checkTokenTotal("1.5M");
  await selectByLabel("Token 显示格式", /完整单位/);
  await selectByLabel("Token 单位换算", /百万 Token/);
  await checkTokenTotal("1.5 M tokens");
  await selectByLabel("Token 显示格式", /分组数字/);
  await selectByLabel("Token 单位换算", /^千 Token$/);
  await checkTokenTotal("1,500K");
  await selectByLabel("Token 单位换算", /自动/);
  await checkTokenTotal("1.5M");
  await selectByLabel("Token 单位换算", /^Token$/);
  await checkTokenTotal("1,500,000");

  await page.locator('[role="tab"][data-settings-tab="export"]').click();
  await page.getByRole("button", { name: /图片格式/ }).click();
  const formatOptions = page.getByRole("listbox", { name: "图片格式" }).getByRole("option");
  assert.deepEqual(await formatOptions.allInnerTexts(), ["PNG", "JPEG", "WebP", "SVG"]);
  await formatOptions.filter({ hasText: "PNG" }).click();
  await page.getByRole("button", { name: /清晰度/ }).click();
  const scaleOptions = page.getByRole("listbox", { name: "清晰度" }).getByRole("option");
  assert.deepEqual(await scaleOptions.allInnerTexts(), [
    "1× · 720 px",
    "2× · 1440 px",
    "3× · 2160 px",
    "4× · 2880 px",
  ]);
  await scaleOptions.filter({ hasText: "2×" }).click();
  const exportButton = page.getByRole("button", { name: "PNG 导出小票" });
  const copyButton = page.getByRole("button", { name: "复制渲染图片" });
  assert.equal((await exportButton.boundingBox())?.y, (await copyButton.boundingBox())?.y);
  await page.getByRole("button", { name: "复制渲染图片" }).click();
  const copyStatus = page
    .locator(".settings-panel:visible [role='status']")
    .filter({ hasText: /图片已复制|复制失败|未允许自动复制/ });
  await copyStatus.waitFor({ timeout: 15_000 });
  assert.match(await copyStatus.innerText(), /图片已复制/);
  assert.deepEqual(
    await page.evaluate(() => (window as typeof window & { copiedTypes?: string[] }).copiedTypes),
    ["image/png"],
  );
  const copiedImage = await copiedStampPixels(page);
  assert.ok(
    copiedImage && copiedImage.width > 0 && copiedImage.height > 0,
    "clipboard should contain a rendered PNG",
  );
  await page
    .locator(
      `[data-export-details][data-state="ready"][data-width="${copiedImage.width}"][data-height="${copiedImage.height}"][data-bytes="${copiedImage.bytes}"]`,
    )
    .waitFor();
  const details = page.locator("[data-export-details]");
  assert.deepEqual(await details.locator("dt").allInnerTexts(), ["分辨率", "文件大小"]);
  const expectedSize =
    copiedImage.bytes >= 1024 ** 2
      ? `${(copiedImage.bytes / 1024 ** 2).toFixed(2)} MB`
      : `${(copiedImage.bytes / 1024).toFixed(2)} KB`;
  assert.deepEqual(await details.locator("dd").allInnerTexts(), [
    `${copiedImage.width} × ${copiedImage.height} px`,
    expectedSize,
  ]);
  const codex = copiedImage.stamps.find((stamp) => stamp.brand === "Codex");
  assert.ok(
    codex && codex.printed > 4 && codex.missingInk > 1,
    "copied Codex must retain thermal texture",
  );
  assert.ok(codex.tonalError < 8, "copied Codex must only use receipt ink and paper");
  assert.ok(
    codex.terminalCutout !== undefined && codex.terminalCutout < 0.1,
    "copied Codex must retain negative space",
  );
  await page.getByRole("button", { name: "PNG 导出小票" }).click();
  const exportStatus = page
    .locator(".settings-panel:visible [role='status']")
    .filter({ hasText: /PNG 已生成|导出失败/ });
  await exportStatus.waitFor({ timeout: 15_000 });
  assert.match(await exportStatus.innerText(), /PNG 已生成/);
  const exportedFiles = await readdir(directory);
  assert.ok(
    exportedFiles.some((name) => /^magpie-receipt-.*\.png$/.test(name)),
    "PNG export should stay inside the isolated test directory",
  );

  await enableTrend(page);
  for (const period of ["month", "all"]) {
    await page.locator(`[data-period="${period}"]`).click();
    await page.waitForFunction(
      (selectedPeriod) =>
        document
          .querySelector(`[data-period="${selectedPeriod}"]`)
          ?.getAttribute("data-selected") === "true" &&
        (document.querySelector("#connection-indicator") as HTMLElement | null)?.dataset.state ===
          "live",
      period,
    );
    const labels = await page.locator(".trend-label").evaluateAll((nodes) =>
      nodes
        .filter((node) => node.textContent.trim())
        .map((node) => {
          const rect = node.getBoundingClientRect();
          return { text: node.textContent.trim(), left: rect.left, right: rect.right };
        }),
    );
    assert.equal(labels.length, 7, `${period} trend should show seven readable date ticks`);
    for (let index = 1; index < labels.length; index += 1) {
      assert.ok(
        labels[index - 1].right <= labels[index].left + 1,
        `${period} trend labels overlap: ${labels[index - 1].text} and ${labels[index].text}`,
      );
    }
    await screenshot(`receipt-trend-${period}-1440.png`);
  }
  const allPeriods = await page.locator(".trend-mark").count();
  assert.equal(
    await page.locator('[data-heatmap-year="2023"]').count(),
    1,
    "missing gateway start date should not hide the first year",
  );
  const today = await page.evaluate(() => new Intl.DateTimeFormat("sv-SE").format(new Date()));
  const currentMonth = today.slice(0, 7).replace("-", "/");
  const monthCount = (Number(today.slice(0, 4)) - 2023) * 12 + Number(today.slice(5, 7));
  assert.equal(allPeriods, monthCount, "all history should include every month since January 2023");
  assert.match(
    await page.innerText("#receipt-period-text"),
    new RegExp(`全部历史 · 2023-01-01 00:00:00 — ${today} \\d{2}:\\d{2}:\\d{2}`),
  );
  assert.match(
    await page.locator(".trend-caption").innerText(),
    new RegExp(`共 ${monthCount} 个月`),
  );
  assert.match(
    await page.locator(".trend-caption").innerText(),
    new RegExp(`2023/01 至 ${currentMonth} · 共 ${monthCount} 个月`),
  );
  assert.doesNotMatch(await page.locator(".trend-caption").innerText(), /最近\s*14\s*天/);
  const bars = await page.locator(".trend-bar").evaluateAll((nodes) =>
    nodes.map((node) => {
      const parent = node.parentElement;
      const rect = node.getBoundingClientRect();
      return { left: rect.left, right: rect.right, parent: parent?.getAttribute("class") };
    }),
  );
  for (let index = 1; index < bars.length; index += 1) {
    assert.ok(
      bars[index - 1].right <= bars[index].left + 1,
      `rendered trend bars overlap in slots ${index - 1} and ${index}`,
    );
  }
  await page.locator(".module-models .receipt-model-row").first().waitFor();
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await openSettings(page, "overview");
    const tabs = await page.getByRole("tab").evaluateAll((nodes) =>
      nodes.map((tab) => {
        const range = document.createRange();
        range.selectNodeContents(tab.querySelector("span")!);
        const icon = tab.querySelector("svg")!.getBoundingClientRect();
        return {
          text: tab.getAttribute("aria-label"),
          top: tab.getBoundingClientRect().top,
          lines: range.getClientRects().length,
          iconVisible: icon.width > 0 && icon.height > 0,
          overflow: tab.scrollWidth > tab.clientWidth,
        };
      }),
    );
    assert.deepEqual(
      tabs.map((tab) => tab.text),
      ["概览", "模块", "外观", "模型", "导出"],
    );
    assert.ok(
      tabs.every(
        (tab) =>
          tab.top === tabs[0].top &&
          !tab.overflow &&
          (width < 360 ? tab.iconVisible && tab.lines === 0 : !tab.iconVisible && tab.lines === 1),
      ),
      `settings tabs must fit on one line at ${width}px: ${JSON.stringify(tabs)}`,
    );
    await closeSettings(page);
    for (const selector of [
      ".module-models .receipt-model-row",
      ".module-providers .receipt-provider-row",
    ]) {
      const rows = await page.locator(selector).evaluateAll((nodes) =>
        nodes.map((node) => {
          const content = node.querySelector(":scope > div > div");
          const label = content?.children[0]?.getBoundingClientRect();
          const value = content?.children[1]?.getBoundingClientRect();
          return label && value ? { labelRight: label.right, valueLeft: value.left } : null;
        }),
      );
      assert.ok(rows.length > 0, `${selector} should render rows at ${width}px`);
      for (const row of rows.filter(Boolean)) {
        assert.ok(
          row && row.labelRight <= row.valueLeft + 1,
          `${selector} label and amount columns should not overlap at ${width}px`,
        );
      }
    }
  }
  const totalTokenLine = await page
    .locator(".module-tokens .receipt-line.strong .receipt-line-value")
    .evaluate((node) => {
      const styles = getComputedStyle(node);
      return {
        text: node.textContent?.trim(),
        height: node.getBoundingClientRect().height,
        fontSize: Number.parseFloat(styles.fontSize),
      };
    });
  assert.match(totalTokenLine.text || "", /1,500,000/);
  assert.ok(
    totalTokenLine.height <= totalTokenLine.fontSize * 1.6,
    `token totals should stay on one line (${totalTokenLine.text}: ${totalTokenLine.height}px)`,
  );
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
  await items.nth(23).waitFor();
  await checkRuleHover(items.nth(12).locator('[data-slot="accordion-trigger"]'));
  assert.equal(
    await savedRules.getByTestId("edit-rule").count(),
    0,
    "collapsed rules should not mount editors in advance",
  );
  const firstRule = items.nth(0);
  const firstTrigger = firstRule.locator('[data-slot="accordion-trigger"]');
  await firstTrigger.click();
  const firstName = firstRule.locator('[aria-label="归并显示名称"]');
  await firstName.fill("第一条独立草稿");
  await items.nth(1).locator('[data-slot="accordion-trigger"]').click();
  assert.equal(await savedRules.getByTestId("edit-rule").filter({ visible: true }).count(), 2);
  await firstTrigger.click();
  const compactSavedOptions = await firstRule
    .getByTestId("model-ids")
    .locator("select option")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value).filter(Boolean),
    );
  assert.equal(
    compactSavedOptions.length,
    1,
    "a collapsed, unfocused saved rule should keep its original model ID in the compact collection",
  );
  await firstTrigger.click();
  assert.equal(await firstName.inputValue(), "第一条独立草稿");
  await firstRule.getByRole("button", { name: "保存规则" }).click();
  await page.waitForFunction(
    () =>
      JSON.parse(sessionStorage.getItem("options") || "{}").modelMappings[0].name ===
      "第一条独立草稿",
  );
  const removeRule = items
    .nth(1)
    .getByRole("button", { name: "删除 expanded rule 1", exact: true });
  await removeRule.click();
  assert.equal(await items.count(), 24);
  assert.equal(await page.getByRole("dialog").count(), 0);
  await items.nth(1).getByRole("button", { name: "取消", exact: true }).click();
  await removeRule.click();
  await items.nth(1).getByRole("button", { name: "确认删除" }).click();
  await page.waitForFunction(
    () => JSON.parse(sessionStorage.getItem("options") || "{}").modelMappings.length === 23,
  );
  const stickyState = await page.locator(".sidebar").evaluate((node) => ({
    position: getComputedStyle(node).position,
    scrollHeight: node.querySelector<HTMLElement>(".scroll-shadow")?.scrollHeight || 0,
    clientHeight: node.querySelector<HTMLElement>(".scroll-shadow")?.clientHeight || 0,
    overflowY: getComputedStyle(node.querySelector<HTMLElement>(".scroll-shadow")!).overflowY,
  }));
  assert.equal(stickyState.position, "sticky");
  assert.ok(
    stickyState.scrollHeight > stickyState.clientHeight,
    "HeroUI ScrollShadow should scroll internally when settings exceed viewport height",
  );
  assert.match(stickyState.overflowY, /auto|scroll/);
  await page.evaluate(() => window.scrollTo(0, 800));
  await page.waitForFunction(() => window.scrollY >= 400);
  const stickyTop = await page
    .locator(".sidebar")
    .evaluate((node) => node.getBoundingClientRect().top);
  assert.ok(
    stickyTop >= 68 && stickyTop <= 92,
    `settings panel should stay below the sticky header (${stickyTop}px)`,
  );
  const internalScroll = await page
    .locator(".sidebar > .scroll-shadow--vertical")
    .evaluate((node) => {
      node.scrollTop = 96;
      return node.scrollTop;
    });
  assert.ok(
    internalScroll >= 80,
    "tall settings panel should scroll internally without leaving the page",
  );
  assert.deepEqual(errors, []);
});

test("clipboard permission denial falls back to the plugin bridge with a rendered PNG", async (context) => {
  const { browserContext, base, bridge } = await isolatedPlugin(context);
  const page = await browserContext.newPage();
  await page.goto(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  await page.locator("#receipt .total-cost").waitFor();
  assert.equal(
    await page.evaluate(() => window.isSecureContext),
    true,
    "loopback should naturally expose the secure-context clipboard path",
  );
  const attempts = await page.evaluateHandle(`(() => {
    const calls = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write: async () => {
        calls.push("clipboard");
        throw new DOMException("Clipboard permission denied", "NotAllowedError");
      } },
    });
    window.magpie.image = { async copy(blob) {
      const bitmap = await createImageBitmap(blob);
      calls.push("bridge:" + blob.type + ":" + bitmap.width);
      bitmap.close();
    } };
    return calls;
  })()`);
  await page.locator('[data-settings-tab="export"]').click();
  await page.getByRole("button", { name: "复制渲染图片" }).click();
  await page
    .getByText("图片已复制，可以直接粘贴。", { exact: true })
    .first()
    .waitFor({ timeout: 15_000 });
  assert.deepEqual(await attempts.jsonValue(), ["clipboard", "bridge:image/png:1440"]);
  assert.equal(
    await page.getByAltText("已渲染的 PNG 小票").count(),
    0,
    "successful bridge copies should not open a manual preview",
  );
});

test("HTTP can copy through the host bridge or offer a full-size PNG for manual copying", async (context) => {
  const { browserContext, base, bridge } = await isolatedPlugin(context);
  const lan = await browserContext.newPage();
  const lanBridge = bridge.replace(base, "http://receipt.test");
  await lan.route("http://receipt.test/host", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<iframe width="1200" height="800" src="/?bridge=${encodeURIComponent(lanBridge)}"></iframe>`,
    }),
  );
  lan.setDefaultTimeout(30_000);
  await lan.goto("http://receipt.test/host", { waitUntil: "domcontentloaded" });
  const plugin = lan.frameLocator("iframe");
  await plugin.locator("#receipt .total-cost").waitFor();
  const renders = await plugin.locator("#receipt").evaluateHandle((receipt) => {
    const probe = { count: 0, duringSlide: 0, canvasEncodes: 0 };
    const serialize: XMLSerializer["serializeToString"] = Object.getOwnPropertyDescriptor(
      XMLSerializer.prototype,
      "serializeToString",
    )!.value;
    XMLSerializer.prototype.serializeToString = function (node) {
      if (node instanceof Element && node.id === receipt.id) {
        probe.count++;
        if (document.querySelector("[data-settings-sliding]")) probe.duringSlide++;
      }
      return serialize.call(this, node);
    };
    const toBlob: HTMLCanvasElement["toBlob"] = Object.getOwnPropertyDescriptor(
      HTMLCanvasElement.prototype,
      "toBlob",
    )!.value;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      probe.canvasEncodes++;
      return toBlob.apply(this, args);
    };
    return probe;
  });
  assert.equal(await plugin.locator("body").evaluate(() => window.isSecureContext), false);
  assert.equal(
    await plugin.locator("body").evaluate(() => typeof navigator.clipboard?.write),
    "undefined",
  );
  await plugin.locator('[data-settings-tab="export"]').click();
  await plugin.locator('[data-settings-page="overview"]').waitFor({ state: "detached" });
  const details = plugin.locator(
    '[data-export-details][data-state="ready"][data-width="1440"][data-height][data-bytes]',
  );
  await details.waitFor();
  const expectedHeight = await plugin
    .locator("#receipt")
    .evaluate((node) => Math.ceil(parseFloat(getComputedStyle(node).height)) * 2);
  assert.equal(await details.getAttribute("data-height"), String(expectedHeight));
  const measured = await renders.jsonValue();
  assert.equal(
    measured.duringSlide,
    0,
    "the export page should not render while the GSAP tab transition is running",
  );
  assert.equal(
    measured.count,
    1,
    "idle measurement should serialize one PNG after the transition settles",
  );
  assert.equal(measured.canvasEncodes, 1, "idle measurement should encode one PNG");
  const copy = plugin.getByRole("button", { name: "复制渲染图片" });
  await copy.click();
  const dialog = plugin.getByRole("dialog", { name: "复制小票图片" });
  await dialog.getByText(/请右键或长按下方小票/).waitFor();
  assert.equal(await plugin.getByText("图片已复制，可以直接粘贴。", { exact: true }).count(), 0);
  const preview = dialog.getByAltText("已渲染的 PNG 小票");
  const dimensions = await preview.evaluate(async (image: HTMLImageElement) => {
    await image.decode();
    return { width: image.naturalWidth, height: image.naturalHeight };
  });
  assert.deepEqual(dimensions, { width: 1440, height: expectedHeight });
  await dialog.getByRole("button", { name: "关闭", exact: true }).click();
  await dialog.waitFor({ state: "detached" });
  const sent = await plugin.locator("body").evaluateHandle(() => {
    const host = window as Window & {
      magpie?: { image?: { copy: (blob: Blob) => Promise<void> } };
    };
    const images: Array<{ type: string; width: number; height: number }> = [];
    host.magpie!.image = {
      async copy(blob) {
        const bitmap = await createImageBitmap(blob);
        images.push({ type: blob.type, width: bitmap.width, height: bitmap.height });
        bitmap.close();
      },
    };
    return images;
  });
  await copy.click();
  await plugin.getByText("图片已复制，可以直接粘贴。", { exact: true }).first().waitFor();
  assert.deepEqual(await sent.jsonValue(), [{ type: "image/png", ...dimensions }]);
  const copied = await renders.jsonValue();
  assert.equal(copied.count, 1, "the user-initiated copy should reuse the measured receipt image");
  assert.equal(copied.canvasEncodes, 1, "copying should reuse the existing PNG encode");
});
