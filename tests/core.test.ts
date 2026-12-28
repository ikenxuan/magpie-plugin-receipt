import test from "node:test";
import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  BUILTIN_FONT_IDS,
  DEFAULT_OPTIONS,
  DEFAULT_FONT_REGIONS,
  FONT_CATEGORIES,
  FONTS,
  FONT_REGIONS,
  RECEIPT_LAYOUTS,
  RECEIPT_THEMES,
  MODULES,
  QUICK_PERIODS,
  applyModelPricing,
  createBarcode,
  evaluateBillingExpression,
  customFontFamily,
  customFontIdFor,
  fontMimeForAsset,
  getPeriodRange,
  getReceiptLayout,
  findCatalogModel,
  resolvePriceModel,
  moveModule,
  normalizeDateRange,
  normalizeModelCatalog,
  normalizeCustomFonts,
  normalizeExtensions,
  normalizeFontRegions,
  reorderModules,
  resolveFontId,
  resolveModules,
  resolveReceiptTitle,
  setModuleEnabled,
  shiftDate,
  summarizeUsage,
  type ReceiptModule,
} from "../web/domain/core.ts";
import { THEME_GROUPS } from "../web/appearance/themes.ts";
import {
  MODULE_LIMITS,
  normalizeModuleAppearance,
  resetModuleConfiguration,
  updateModuleConfiguration,
} from "../web/domain/modules.ts";
import { summarizeRollingUsage } from "../web/domain/usage.ts";
import { periodText } from "../web/receipt/format.ts";
import Receipt, { formatMoney, formatTokens } from "../web/receipt/receipt.tsx";
import TrendChart, { aggregateTrend } from "../web/receipt/trend.tsx";

function renderTrend(points: ReturnType<typeof aggregateTrend>): string {
  return renderToStaticMarkup(
    createElement(TrendChart, {
      points,
      label: "费用趋势",
      formatMoney: (amount) => `$${amount.toFixed(2)}`,
    }),
  );
}

function verifyTicks(html: string, count: number) {
  const ticks = [
    ...html.matchAll(
      /<text class="trend-label" x="([\d.]+)"[^>]*text-anchor="middle" textLength="([\d.]+)" lengthAdjust="spacingAndGlyphs"[^>]*>([^<]+)<\/text>/g,
    ),
  ];
  assert.equal(ticks.length, count);
  let previousRight = 0;
  for (const [, center, width, label] of ticks) {
    const left = Number(center) - Number(width) / 2;
    const right = Number(center) + Number(width) / 2;
    assert.ok(
      left >= previousRight + 2 && right <= 622,
      `trend date ${label} should fit within chart without overlap`,
    );
    previousRight = right;
  }
}

test("new-api billing expressions calculate token prices without executing JavaScript", () => {
  const expression = 'tier("standard", p * 0.15 + cr * 0.003 + c * 0.6)';
  assert.equal(
    evaluateBillingExpression(expression, {
      input: 1_000_000,
      output: 200_000,
      cacheRead: 300_000,
    }),
    0.2709,
  );
  assert.equal(
    evaluateBillingExpression('len <= 100 ? tier("short", p * 2) : tier("long", p * 4)', {
      input: 100,
    }),
    0.0002,
  );
  assert.equal(
    evaluateBillingExpression('tier("image", fixed(0.04)) * image_count', { imageCount: 3 }),
    0.12,
  );
});

test("new-api model catalog preserves vendor and model metadata for visual selection", () => {
  const catalog = normalizeModelCatalog({
    data: [
      {
        model_name: "deepseek-flash",
        vendor_name: "DeepSeek",
        description: "Flash",
        tags: "推理,工具",
        status: 1,
      },
      { model_name: "", vendor_name: "Ignored" },
    ],
  });
  assert.equal(catalog.length, 1);
  assert.deepEqual(catalog[0], {
    id: "deepseek-flash",
    name: "deepseek-flash",
    vendor: "DeepSeek",
    description: "Flash",
    icon: "",
    tags: ["推理", "工具"],
    endpoints: [],
    status: 1,
    nameRule: 0,
  });
  assert.equal(findCatalogModel(catalog, "DEEPSEEK-FLASH")?.vendor, "DeepSeek");
});

test("new-api price model matching prefers a normalized group name before source IDs", () => {
  const config = {
    data: {
      billing_expr: {
        "DeepSeek-Flash": 'tier("standard", p * 0.15 + c * 0.6)',
        "deepseek-flash": 'tier("canonical", p * 0.15 + c * 0.6)',
        "deepseek-v4.1-flash": 'tier("standard", p * 0.15 + c * 0.6)',
      },
    },
  };
  assert.equal(
    resolvePriceModel(
      "deepseek-flash",
      ["deepseek-v4.1-flash", "deepseek-v4.1-flash-free"],
      config,
    ),
    "deepseek-flash",
  );
  assert.equal(
    resolvePriceModel("another-group", ["deepseek-v4.1-flash"], config),
    "deepseek-v4.1-flash",
  );
  assert.equal(
    resolvePriceModel("DeepSeek V4.1 Flash", ["DeepSeek-Flash"], config),
    "deepseek-v4.1-flash",
  );
  assert.equal(resolvePriceModel("", ["deepseek-v4.1-flash"], config), "deepseek-v4.1-flash");
  assert.equal(
    resolvePriceModel("deepseek", ["deepseek-v4.1-flash", "vendor/ds"], config),
    "deepseek-flash",
  );
  assert.equal(resolvePriceModel("DeepSeek", ["DeepSeek-Flash"], config), "deepseek-flash");
});

test("vendor aliases resolve to the vendor's canonical price model without case-collision errors", () => {
  const config = {
    data: {
      billing_expr: {
        "DeepSeek-Flash": 'tier("other-vendor", p * 0.9)',
        "deepseek-flash": 'tier("deepseek", p * 0.15)',
        "deepseek-r1": 'tier("reasoning", p * 0.6)',
      },
    },
  };
  const catalog = normalizeModelCatalog({
    data: [
      { model_name: "DeepSeek-Flash", vendor_name: "MiniMax (minimax.io)", tags: "推理" },
      { model_name: "deepseek-flash", vendor_name: "DeepSeek", tags: "推理" },
      { model_name: "deepseek-r1", vendor_name: "DeepSeek", tags: "推理" },
    ],
  });

  assert.equal(
    resolvePriceModel("deepseek", ["deepseek-r1", "upstream:deepseek-chat"], config, catalog),
    "deepseek-flash",
  );
  assert.equal(resolvePriceModel("DeepSeek-Flash", [], config, catalog), "DeepSeek-Flash");
  assert.equal(findCatalogModel(catalog, "DeepSeek-Flash")?.vendor, "MiniMax (minimax.io)");
  assert.equal(findCatalogModel(catalog, "DEEPSEEK-FLASH"), null);
});

test("a missing price cannot be replaced by another vendor's case variant", () => {
  const config = {
    billing_expr: { "DeepSeek-Flash": "p * 0.9", "other-flash": "p", "other-pro": "p * 2" },
  };
  const catalog = normalizeModelCatalog([
    { model_name: "DeepSeek-Flash", vendor_name: "MiniMax" },
    { model_name: "deepseek-flash", vendor_name: "DeepSeek" },
    { model_name: "other-flash", vendor_name: "Other" },
    { model_name: "other-pro", vendor_name: "Other" },
  ]);
  assert.equal(resolvePriceModel("deepseek", ["deepseek-flash"], config, catalog), "");
  assert.equal(resolvePriceModel("other", [], config, catalog), "");
  assert.equal(resolvePriceModel("DeepSeek-Flash", [], config, catalog), "DeepSeek-Flash");
});

test("saved mappings share draft matching, manual overrides, and missing-price fallback", () => {
  const config = {
    billing_expr: { "deepseek-flash": "p * 0.15", "DeepSeek-Flash": "p * 0.9", upstream: "p * 3" },
  };
  const raw = summarizeUsage({
    cost: 9,
    agents: [
      {
        models: [
          { model: "upstream", cost: 2, input: 500_000 },
          { model: "vendor/ds", cost: 3, input: 500_000 },
        ],
      },
    ],
  });
  const mapping = { name: "deepseek", ids: ["upstream", "vendor/ds"], priceModel: "" };
  const auto = applyModelPricing(raw, { modelMappings: [mapping] }, config);
  assert.equal(auto.models[0].cost, 0.15);
  assert.equal(auto.cost, 4.15);
  const override = applyModelPricing(
    raw,
    { modelMappings: [{ ...mapping, priceModel: "DeepSeek-Flash" }] },
    config,
  );
  assert.equal(override.models[0].cost, 0.9);
  const missing = applyModelPricing(
    raw,
    { modelMappings: [{ ...mapping, priceModel: "removed" }] },
    config,
  );
  assert.equal(missing.models[0].cost, 5);
  assert.equal(missing.cost, raw.cost);
  const original = applyModelPricing(
    raw,
    { modelMappings: [{ ...mapping, priceModel: "@original" }] },
    config,
  );
  assert.equal(original.models[0].name, "deepseek");
  assert.equal(original.models[0].cost, 5);
  assert.equal(original.cost, raw.cost);
  const catalog = normalizeModelCatalog([{ model_name: "DeepSeek-Flash", vendor_name: "MiniMax" }]);
  const single = applyModelPricing(
    raw,
    { modelMappings: [{ ...mapping, name: "MiniMax" }] },
    config,
    new Date(),
    catalog,
  );
  assert.equal(single.models[0].cost, 0.9);
});

test("grouped upstream model IDs preserve logged costs for time-dependent formulas", () => {
  const priceConfig = {
    data: {
      billing_expr: {
        "deepseek-flash":
          'weekday("UTC") >= 1 && weekday("UTC") <= 5 && ((hour("UTC") >= 1 && hour("UTC") < 4) || (hour("UTC") >= 6 && hour("UTC") < 10)) ? tier("peak", p * 0.3 + cr * 0.006 + c * 1.2) : tier("off_peak", p * 0.15 + cr * 0.003 + c * 0.6)',
      },
    },
  };
  const raw = summarizeUsage({
    cost: 4,
    agents: [
      {
        models: [
          {
            model: "gateway/deepseek-chat",
            calls: 1,
            cost: 2,
            input: 500_000,
            output: 100_000,
            cacheRead: 150_000,
          },
          {
            model: "vendor:deepseek-reasoner",
            calls: 1,
            cost: 2,
            input: 500_000,
            output: 100_000,
            cacheRead: 150_000,
          },
        ],
      },
    ],
  });
  const options = {
    modelMappings: [
      {
        name: "deepseek",
        ids: ["gateway/deepseek-chat", "vendor:deepseek-reasoner"],
        priceModel: "deepseek-flash",
      },
    ],
  };
  const offPeak = applyModelPricing(raw, options, priceConfig, new Date("2026-12-27T15:00:00Z"));
  const peak = applyModelPricing(raw, options, priceConfig, new Date("2026-12-28T02:00:00Z"));

  assert.equal(offPeak.models.length, 1);
  assert.equal(offPeak.models[0].name, "deepseek");
  assert.equal(offPeak.models[0].cost, 4);
  assert.equal(offPeak.cost, 4);
  assert.equal(peak.models[0].cost, 4);
  assert.equal(peak.cost, 4);
});

test("only calendar periods and explicit dates use inclusive calendar days", () => {
  const today = "2026-12-18";
  assert.deepEqual(QUICK_PERIODS, ["day", "24h", "week", "month", "all"]);
  assert.deepEqual(getPeriodRange({ period: "24h" }, today), { period: "24h" });
  assert.deepEqual(getPeriodRange({ period: "day", date: "2026-02-01" }, today), {
    from: "2026-02-01",
    date: "2026-02-01",
  });
  assert.deepEqual(getPeriodRange({ period: "week" }, today), { from: "2026-12-12", date: today });
  assert.deepEqual(getPeriodRange({ period: "month" }, today), { from: "2026-11-19", date: today });
  assert.deepEqual(
    getPeriodRange({ period: "range", from: "2026-01-03", to: "2026-02-03" }, today),
    { from: "2026-01-03", date: "2026-02-03" },
  );
  assert.deepEqual(getPeriodRange({ period: "all" }, today), { from: "all", date: today });
});

test("rolling hours keep a fixed instant across DST and clip the two partial clock hours", () => {
  const capturedAt = Date.parse("2026-03-08T12:34:56.123Z");
  const hours = Array.from({ length: 25 }, (_, index) => ({
    time: Date.parse("2026-03-07T12:00:00Z") + index * 3_600_000,
    calls: 1,
    cost: 0.25,
    tokens: 100,
  }));
  const summary = summarizeRollingUsage({ capturedAt, hours }, "America/New_York");
  assert.equal(periodText(summary, { period: "24h" }), "2026-03-07 07:34:56 — 2026-03-08 08:34:56");
  assert.equal(summary.hours?.[0].start, "2026-03-07 07:34:56");
  assert.equal(summary.hours?.at(-1)?.end, "2026-03-08 08:34:56");
  assert.deepEqual(
    summary.days.map((day) => day.calls),
    [17, 8],
  );
  const markup = renderToStaticMarkup(
    createElement(Receipt, {
      options: {
        ...DEFAULT_OPTIONS,
        modules: setModuleEnabled(DEFAULT_OPTIONS.modules, "trend", true),
      },
      summary,
      selection: { period: "24h" },
    }),
  );
  assert.match(markup, /近 24 小时 · 按小时统计/);
  assert.doesNotMatch(markup, /共 2 日|共 25 小时/);
  verifyTicks(markup, 7);
});

test("date ranges are ordered before the latest-date boundary is checked", () => {
  assert.deepEqual(normalizeDateRange("2026-12-24", "2026-12-26", "2026-12-26"), {
    from: "2026-12-24",
    to: "2026-12-26",
  });
  assert.deepEqual(normalizeDateRange("2026-12-26", "2026-12-24", "2026-12-26"), {
    from: "2026-12-24",
    to: "2026-12-26",
  });
  assert.equal(normalizeDateRange("2026-12-27", "2026-12-26", "2026-12-26"), null);
});

test("all history aggregates every month and keeps empty periods in the chart", () => {
  const days = [
    { date: "2023-01-04", cost: 4, calls: 2, tokens: 0 },
    { date: "2023-03-04", cost: 6, calls: 3, tokens: 0 },
    { date: "2026-12-25", cost: 10, calls: 5, tokens: 0 },
  ];

  const buckets = aggregateTrend(days, "all", "2026-12-25");

  assert.equal(buckets.length, 48);
  assert.deepEqual(buckets[0], {
    start: "2023-01-04",
    end: "2023-01-31",
    cost: 4,
    calls: 2,
    unit: "month",
  });
  assert.equal(buckets[1].cost, 0);
  assert.equal(buckets[2].cost, 6);
  assert.equal(buckets.at(-1)?.cost, 10);
  const html = renderTrend(buckets);
  assert.equal((html.match(/class="trend-mark"/g) || []).length, 48);
  verifyTicks(html, 7);
  assert.match(html, /2023\/01/);
  assert.match(html, /2026\/12/);
  assert.match(html, /2023\/01 至 2026\/12 · 共 48 个月/);
  assert.doesNotMatch(html, /最近 14 日/);
});

test("monthly trend retains daily rows and chart bars never overlap", () => {
  const days = Array.from({ length: 30 }, (_, index) => ({
    date: `2026-11-${String(index + 1).padStart(2, "0")}`,
    cost: index + 1,
    calls: 1,
    tokens: 0,
  }));
  const buckets = aggregateTrend(days, "2026-11-26", "2026-12-25");
  assert.equal(buckets.length, 30);
  assert.ok(buckets.every((bucket) => bucket.unit === "day"));
  const html = renderTrend(buckets);
  assert.match(html, /11\/26 至 12\/25 · 共 30 日/);
  verifyTicks(html, 7);

  const marks = [
    ...html.matchAll(/<rect class="trend-bar" x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/g),
  ];
  assert.equal(marks.length, 30);
  for (let index = 1; index < marks.length; index += 1) {
    const previousRight = Number(marks[index - 1][1]) + Number(marks[index - 1][2]);
    const nextLeft = Number(marks[index][1]);
    assert.ok(previousRight <= nextLeft + 0.01, `chart bars overlap at ${index}`);
  }
});

test("the date of a single trend bar stays centered; an empty series has no marks", () => {
  const html = renderTrend(aggregateTrend([{ date: "2026-12-25", cost: 0, calls: 1, tokens: 10 }]));
  verifyTicks(html, 1);
  assert.match(html, /class="trend-label" x="312\.00"/);
  assert.doesNotMatch(renderTrend([]), /trend-mark/);
});

test("grouped token numbers honor automatic thresholds and explicit units", () => {
  const grouped = (amount: number, tokenUnit = "auto") =>
    formatTokens(amount, { ...DEFAULT_OPTIONS, tokenFormat: "grouped", tokenUnit });
  assert.equal(grouped(999), "999");
  assert.equal(grouped(1_000), "1K");
  assert.equal(grouped(1_000_000), "1M");
  assert.equal(grouped(1_000_000_000), "1B");
  assert.equal(grouped(1_500_000), "1.5M");
  assert.equal(grouped(1_500_000, "tokens"), "1,500,000");
  assert.equal(grouped(1_500_000, "thousands"), "1,500K");
  assert.equal(grouped(1_500_000, "millions"), "1.5M");
  assert.equal(grouped(1_500_000_000, "billions"), "1.5B");
});

test("receipt keeps the 720px export canvas and long values intact with custom fonts", () => {
  const summary = summarizeUsage({
    from: "2026-12-01",
    date: "2026-12-25",
    today: "2026-12-25",
    calls: 1,
    cost: 9_876_543.2109,
    input: 1_500_000,
    output: 350_000,
    cacheRead: 0,
    cacheWrite: 0,
    agents: [
      {
        name: "Desktop / 编辑器长名称",
        calls: 1,
        cost: 9_876_543.2109,
        input: 1_500_000,
        output: 350_000,
        models: [
          {
            model: "very-long-provider/model-with-a-long-name-and-many-segments",
            calls: 1,
            cost: 9_876_543.2109,
            input: 1_500_000,
            output: 350_000,
          },
        ],
      },
    ],
  });
  const markup = renderToStaticMarkup(
    createElement(Receipt, {
      options: {
        ...DEFAULT_OPTIONS,
        tokenUnit: "tokens",
        fontRegions: { ...DEFAULT_FONT_REGIONS, values: "press-start-2p" },
      },
      summary,
      selection: { period: "all" },
      extensionData: {},
      extensionErrors: {},
    }),
  );
  assert.match(markup, /<article id="receipt"[^>]*width:720px/);
  assert.match(markup, /--receipt-font-values:&quot;Press Start 2P&quot;/);
  assert.match(markup, /class="receipt-line-value[^>]*><span[^>]*>1,850,000</);
  assert.match(markup, /\$9,876,543\.2109/);
  assert.match(markup, /very-long-provider\/model-with-a-long-name-and-many-segments/);
  assert.equal(formatMoney(summary.cost, DEFAULT_OPTIONS, summary), "$9,876,543.2109");
  assert.equal(
    formatTokens(summary.totalTokens, {
      ...DEFAULT_OPTIONS,
      tokenFormat: "full",
      tokenUnit: "auto",
    }),
    "1.85 M tokens",
  );
});

test("calendar stepping stays correct across month and year boundaries", () => {
  assert.equal(shiftDate("2024-03-01", -1), "2024-02-29");
  assert.equal(shiftDate("2027-01-01", -1), "2026-12-31");
});

test("default receipt titles follow the selected range while custom titles remain unchanged", () => {
  const today = "2026-12-19";
  assert.equal(resolveReceiptTitle("今日账单", { period: "day", date: today }, today), "今日账单");
  assert.equal(
    resolveReceiptTitle("今日账单", { period: "day", date: "2026-12-18" }, today),
    "当日账单",
  );
  assert.equal(resolveReceiptTitle("今日账单", { period: "week" }, today), "近 7 日账单");
  assert.equal(resolveReceiptTitle("今日账单", { period: "24h" }, today), "近 24 小时账单");
  assert.equal(resolveReceiptTitle("自定义", { period: "24h" }, today), "自定义");
  assert.equal(resolveReceiptTitle("今日账单", { period: "month" }, today), "近 30 日账单");
  assert.equal(resolveReceiptTitle("今日账单", { period: "all" }, today), "全部账单");
  assert.equal(resolveReceiptTitle("今日账单", { period: "range" }, today), "区间账单");
  assert.equal(resolveReceiptTitle("十二月运营账单", { period: "week" }, today), "十二月运营账单");
});

test("usage totals aggregate models across applications and include cache in token details", () => {
  const summary = summarizeUsage({
    from: "2026-12-18",
    date: "2026-12-18",
    today: "2026-12-18",
    calls: 3,
    errors: 1,
    cost: 1.25,
    input: 100,
    output: 25,
    cacheRead: 30,
    cacheWrite: 5,
    reasoning: 4,
    agents: [
      {
        name: "Agent A",
        calls: 2,
        cost: 0.75,
        input: 60,
        output: 15,
        models: [
          {
            model: "model-a",
            providerName: "Provider",
            calls: 2,
            cost: 0.75,
            input: 60,
            output: 15,
            cacheRead: 10,
          },
        ],
      },
      {
        name: "Agent B",
        calls: 1,
        cost: 0.5,
        input: 40,
        output: 10,
        models: [
          {
            model: "model-a",
            providerName: "Provider",
            calls: 1,
            cost: 0.5,
            input: 40,
            output: 10,
            cacheRead: 20,
          },
        ],
      },
    ],
  });
  assert.equal(summary.calls, 3);
  assert.equal(summary.input + summary.output, 125);
  assert.equal(summary.totalTokens, 160);
  assert.equal(summary.cacheRead, 30);
  assert.equal(summary.currency, "USD");
  assert.equal(summary.rate, 0);
  assert.equal(summary.models.length, 1);
  assert.equal(summary.models[0].calls, 3);
  assert.equal(summary.models[0].cost, 1.25);
  assert.equal(summary.models[0].tokens, 155);
});

test("identical model IDs merge across providers and agents without exposing provider names", () => {
  const summary = summarizeUsage({
    agents: [
      {
        name: "Codex",
        models: [
          {
            model: "gpt-5",
            provider: "a",
            providerName: "Provider A",
            calls: 2,
            cost: 1.25,
            input: 100,
            output: 20,
            cacheRead: 30,
            cacheWrite: 10,
          },
          {
            model: "gpt-5",
            provider: "b",
            providerName: "Provider B",
            calls: 3,
            cost: 0.5,
            input: 200,
            output: 40,
          },
        ],
      },
      {
        name: "Other app",
        models: [
          {
            model: "gpt-5",
            provider: "c",
            calls: 1,
            cost: 0.25,
            input: 10,
            output: 5,
            cacheWrite: 5,
          },
          { model: "gpt-5-mini", provider: "a", calls: 1, cost: 0.1, input: 5 },
        ],
      },
    ],
  });
  assert.deepEqual(summary.models, [
    { name: "gpt-5", model: "gpt-5", calls: 6, cost: 2, tokens: 420 },
    { name: "gpt-5-mini", model: "gpt-5-mini", calls: 1, cost: 0.1, tokens: 5 },
  ]);
});

test("usage summaries tolerate missing and malformed optional records", () => {
  const summary = summarizeUsage({
    calls: "2",
    input: 10,
    output: 5,
    cacheRead: 3,
    cacheWrite: 2,
    currency: "CNY",
    rate: 7.2,
    moreAgents: 4,
    agents: [
      null,
      "invalid",
      { name: "Agent", models: [null, { model: "m", calls: 1, cost: 0.5 }] },
    ],
    days: [null, { date: "2026-12-18", calls: 2 }],
  });

  assert.equal(summary.calls, 2);
  assert.equal(summary.totalTokens, 20);
  assert.equal(summary.currency, "CNY");
  assert.equal(summary.rate, 7.2);
  assert.equal(summary.moreAgents, 4);
  assert.equal(summary.models.length, 1);
  assert.equal(summary.days.length, 1);
});

test("new receipts use the default module order, DIY switches and Magpie branding", () => {
  const { modules } = resolveModules(undefined);
  assert.deepEqual(modules, DEFAULT_OPTIONS.modules);
  assert.equal(DEFAULT_OPTIONS.brand, "MAGPIE GATEWAY");
  assert.equal(DEFAULT_OPTIONS.barcodeHeight, 96);
  assert.ok(modules.every(({ configurationVersion }) => configurationVersion === 1));
  assert.deepEqual(
    modules.filter(({ enabled }) => enabled).map(({ id }) => id),
    ["cost", "calls", "tokens", "models", "providers", "barcode", "footer"],
  );
  assert.deepEqual(
    modules.filter(({ enabled }) => !enabled).map(({ id }) => id),
    ["quality", "activity", "cache", "note", "trend", "coverage", "token-mix"],
  );
  assert.equal(modules.find(({ id }) => id === "footer")?.title, "MAGPIE / USAGE RECEIPT");
  assert.deepEqual(
    modules.filter(({ enabled }) => enabled).map(({ appearance }) => appearance),
    [
      { showTitle: false, showCostContext: false, showAverage: true, showUnpriced: true },
      { showTitle: false },
      { showTitle: false, showReasoning: true },
      {
        layout: "inherit",
        alignment: "inherit",
        showTitle: true,
        showBreakdownAmount: true,
        showBreakdownUsage: true,
      },
      { showTitle: true, showBreakdownAmount: true, showBreakdownUsage: true },
      { showBarcodeValue: true },
      { showTitle: true },
    ],
  );
});

test("saved DIY overrides merge with defaults and resetting a module restores only its own settings", () => {
  const { modules } = resolveModules([
    { id: "trend", enabled: true },
    {
      id: "cost",
      enabled: false,
      title: "支出",
      appearance: { showTitle: true, showAverage: false },
    },
  ]);
  const [trend, cost] = modules;
  assert.equal(trend.id, "trend");
  assert.equal(trend.enabled, true);
  assert.deepEqual(cost.appearance, {
    showTitle: true,
    showCostContext: false,
    showAverage: false,
    showUnpriced: true,
  });
  const reset = resetModuleConfiguration(cost);
  assert.equal(reset.enabled, false);
  assert.equal(reset.title, "费用总额");
  assert.deepEqual(reset.appearance, DEFAULT_OPTIONS.modules[0].appearance);
  assert.notEqual(reset.appearance, MODULES[0].appearance);
  assert.equal(cost.title, "支出");
  assert.equal(cost.appearance?.showTitle, true);
});

test("saved module order retains user choices and restores newly available built-ins", () => {
  const result = resolveModules([
    { id: "trend", enabled: false, title: "花费趋势" },
    { id: "gone", enabled: true, title: "Removed" },
    { id: "cost", enabled: true },
  ]);
  assert.deepEqual(
    result.modules.slice(0, 2).map(({ id }) => id),
    ["trend", "cost"],
  );
  assert.equal(result.modules[0].title, "花费趋势");
  assert.equal(result.modules[0].enabled, false);
  assert.ok(result.modules.some(({ id }) => id === "barcode"));
  assert.deepEqual(result.unknownIds, ["gone"]);
});

test("malformed saved module settings fall back to the current built-ins", () => {
  const result = resolveModules([null, { id: 8 }, { id: "note", enabled: false }]);
  assert.equal(result.modules.length, MODULES.length);
  assert.equal(result.modules.find(({ id }) => id === "note")?.enabled, false);
});

test("module DIY configuration normalizes bounded fields and leaves appearance untrusted data out", () => {
  const saved = resolveModules([
    {
      id: "note",
      enabled: true,
      title: "A custom module title that exceeds the saved title limit by quite a lot",
      noteText: "n".repeat(MODULE_LIMITS.noteText + 4),
      appearance: {
        layout: "raw-css();",
        alignment: "center",
        showTitle: false,
        titleSize: 90,
        titleWeight: 650,
        contentSize: 10,
        contentWeight: 700,
        spacing: -10,
        style: "color:red;position:fixed",
      },
    },
  ]).modules.find(({ id }) => id === "note");
  assert.ok(saved);
  assert.equal(saved.title?.length, MODULE_LIMITS.title);
  assert.equal(saved.noteText?.length, MODULE_LIMITS.noteText);
  assert.deepEqual(saved.appearance, {
    alignment: "center",
    showTitle: false,
    titleSize: MODULE_LIMITS.titleSize.max,
    contentWeight: 700,
    contentSize: MODULE_LIMITS.contentSize.min,
    spacing: MODULE_LIMITS.spacing.min,
  });
  assert.deepEqual(
    normalizeModuleAppearance({
      layout: "stacked",
      titleWeight: 700,
      style: "url(javascript:alert(1))",
    }),
    {
      layout: "stacked",
      titleWeight: 700,
    },
  );
  assert.deepEqual(
    resolveModules([
      {
        id: "cost",
        appearance: { showCostContext: false, showAverage: false, showCacheHitRate: false },
      },
    ]).modules.find(({ id }) => id === "cost")?.appearance,
    { showCostContext: false, showAverage: false, showTitle: false, showUnpriced: true },
  );
});

test("module DIY fields are module scoped, resettable, and survive module reorder", () => {
  const modules = resolveModules([
    {
      id: "note",
      enabled: true,
      noteText: "A note",
      title: "My note",
      appearance: { alignment: "center" },
    },
    {
      id: "barcode",
      enabled: true,
      title: "Legacy barcode title",
      barcodeHeight: 999,
      appearance: { showTitle: true, titleSize: 32, layout: "stacked", showBarcodeValue: false },
    },
    {
      id: "footer",
      enabled: true,
      title: "MAGPIE / USAGE RECEIPT",
      footerSecondary: "THANK YOU",
      configurationVersion: 1,
    },
  ]).modules;
  const note = modules.find(({ id }) => id === "note");
  const barcode = modules.find(({ id }) => id === "barcode");
  const footer = modules.find(({ id }) => id === "footer");
  assert.equal(note?.noteText, "A note");
  assert.deepEqual(note?.appearance, { alignment: "center" });
  assert.equal(barcode?.barcodeHeight, MODULE_LIMITS.barcodeHeight.max);
  assert.equal(barcode?.title, "票据条形码");
  assert.deepEqual(barcode?.appearance, { showBarcodeValue: false });
  assert.deepEqual(resetModuleConfiguration(barcode!).appearance, { showBarcodeValue: true });
  assert.equal(footer?.title, "MAGPIE / USAGE RECEIPT");
  assert.equal(footer?.footerSecondary, "THANK YOU");

  const edited = updateModuleConfiguration(note!, {
    title: "Changed",
    appearance: { titleSize: 32, contentWeight: 600 },
  });
  assert.equal(edited.title, "Changed");
  assert.deepEqual(edited.appearance, { titleSize: 32, contentWeight: 600 });
  const reset = resetModuleConfiguration(edited);
  assert.equal(reset.title, "自定义备注");
  assert.equal(reset.noteText, undefined);
  assert.equal(reset.appearance, undefined);
  assert.equal(reset.configurationVersion, 1);

  const customIds = modules
    .filter(({ id }) => ["note", "barcode", "footer"].includes(id))
    .map(({ id }) => id);
  const reordered = moveModule(
    modules,
    "footer",
    modules.findIndex(({ id }) => id === "note") - modules.findIndex(({ id }) => id === "footer"),
  );
  assert.deepEqual(
    reordered.filter(({ id }) => customIds.includes(id)).map(({ id }) => id),
    ["footer", "note", "barcode"],
  );
  assert.equal(reordered.find(({ id }) => id === "note")?.noteText, "A note");
});

test("footer title migration distinguishes legacy defaults from a newly chosen label", () => {
  const legacy = resolveModules([{ id: "footer", enabled: true, title: "小票落款" }]).modules.find(
    ({ id }) => id === "footer",
  );
  assert.equal(legacy?.title, "MAGPIE / USAGE RECEIPT");
  const intentional = resolveModules([
    { id: "footer", enabled: true, title: "小票落款", configurationVersion: 1 },
  ]).modules.find(({ id }) => id === "footer");
  assert.equal(intentional?.title, "小票落款");
});

test("custom receipt modules accept registered sources and preserve order and saved visibility", () => {
  const sources = normalizeExtensions([
    { id: "billing", load: async () => ({ invoices: 3 }) },
    { id: "invalid source!", load: () => ({}) },
    {
      id: "billing",
      load: () => ({}),
      modules: [
        { id: "invoices", source: "billing", field: "invoices", label: "发票", format: "number" },
      ],
    },
    {
      id: "missing",
      load: () => ({}),
      modules: [{ id: "unsafe", source: "remote", field: "message" }],
    },
  ]);
  const resolved = resolveModules(
    [{ id: "extension-invoices", enabled: true, title: "账单份数" }],
    sources.modules,
  );

  assert.deepEqual(
    sources.modules.map(({ id }) => id),
    ["extension-invoices"],
  );
  assert.equal(sources.sources.has("billing"), true);
  assert.equal(resolved.modules[0]?.title, "账单份数");
  assert.equal(resolved.modules[0]?.enabled, true);
  assert.equal(resolved.modules[0]?.source, "billing");
  assert.ok(resolved.modules.some(({ id }) => id === "barcode"));
});

test("Code 39 barcode is valid, predictable and unique for distinct receipt values", () => {
  const first = createBarcode("MP-20261218-0042");
  const second = createBarcode("MP-20261218-0043");
  assert.equal(first.encoded[0], "*");
  assert.equal(first.encoded.at(-1), "*");
  assert.notEqual(first.encoded, second.encoded);
  assert.ok(first.bars.length > 50);
  assert.ok(first.width > 100);
  assert.ok(first.bars.every(({ x, width }) => x >= 0 && width > 0));
});

test("built-in fonts have distinct families, complete groups and licensed local files", async () => {
  assert.ok(FONTS.length >= 35);
  assert.equal(new Set(FONTS.map(({ id }) => id)).size, FONTS.length);
  assert.equal(new Set(FONTS.map(({ family }) => family)).size, FONTS.length);
  assert.deepEqual(new Set(FONTS.map(({ id }) => id)), new Set(BUILTIN_FONT_IDS));
  assert.deepEqual(
    new Set(FONTS.map(({ category }) => category)),
    new Set(FONT_CATEGORIES.map(({ id }) => id)),
  );
  assert.ok(FONTS.filter(({ category }) => category === "cjk").length >= 3);
  for (const font of FONTS) {
    assert.ok(font.files.length > 0);
    for (const file of font.files) {
      const url = new URL(`../web/fonts/${file.path}`, import.meta.url);
      await access(url);
      await access(new URL("OFL.txt", url));
    }
  }
});

test("receipt layouts cover three output sizes and resolve older saved IDs independently of themes", () => {
  assert.ok(RECEIPT_LAYOUTS.length >= 10);
  assert.equal(new Set(RECEIPT_LAYOUTS.map(({ id }) => id)).size, RECEIPT_LAYOUTS.length);
  assert.equal(new Set(RECEIPT_LAYOUTS.map(({ name }) => name)).size, RECEIPT_LAYOUTS.length);
  assert.deepEqual(
    new Set(RECEIPT_LAYOUTS.map(({ group }) => group)),
    new Set(["mobile", "document", "wide"]),
  );
  for (const layout of RECEIPT_LAYOUTS) {
    assert.equal(getReceiptLayout(layout.id), layout);
    assert.equal(
      layout.group,
      layout.width < 800 ? "mobile" : layout.width < 1200 ? "document" : "wide",
    );
  }
  assert.equal(getReceiptLayout("unknown").id, "classic");
  assert.equal(getReceiptLayout(undefined).id, DEFAULT_OPTIONS.layout);
});

test("grouped themes have unique IDs, accessible paired palettes and available fonts", () => {
  assert.ok(RECEIPT_THEMES.length >= 30);
  assert.equal(new Set(RECEIPT_THEMES.map(({ id }) => id)).size, RECEIPT_THEMES.length);
  assert.equal(new Set(RECEIPT_THEMES.map(({ name }) => name)).size, RECEIPT_THEMES.length);
  assert.deepEqual(
    new Set(RECEIPT_THEMES.map(({ group }) => group)),
    new Set(THEME_GROUPS.map(({ id }) => id)),
  );
  assert.equal(RECEIPT_THEMES[0].id, DEFAULT_OPTIONS.themeId);
  assert.ok(RECEIPT_THEMES.every((theme) => !("layout" in theme)));
  const luminance = (hex: string) => {
    const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
    const [red, green, blue] = channels.map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  for (const theme of RECEIPT_THEMES) {
    assert.ok(
      BUILTIN_FONT_IDS.includes(theme.fontId),
      `${theme.name} references an available font`,
    );
    assert.ok(
      luminance(theme.light.paper) > 0.85 && luminance(theme.dark.paper) < 0.025,
      theme.name,
    );
    for (const palette of [theme.light, theme.dark]) {
      const paper = luminance(palette.paper);
      for (const color of [palette.ink, palette.accent]) {
        const foreground = luminance(color);
        const contrast =
          (Math.max(paper, foreground) + 0.05) / (Math.min(paper, foreground) + 0.05);
        assert.ok(
          contrast >= 4.5,
          `${theme.name}: ${color} on ${palette.paper} has contrast ${contrast}`,
        );
      }
    }
  }
});

test("region font mapping supports independent regions and falls back for invalid choices", () => {
  const custom = normalizeCustomFonts([{ assetId: `${"a".repeat(64)}.ttf`, name: "Pixel Custom" }]);
  assert.equal(custom.length, 1);
  assert.equal(custom[0].id, customFontIdFor(custom[0].assetId));
  assert.equal(fontMimeForAsset(custom[0].assetId), "font/ttf");
  assert.match(customFontFamily(custom[0].assetId), /^ReceiptCustom-[a-f0-9]{12}$/);

  const regions = normalizeFontRegions(
    {
      brand: "press-start-2p",
      total: custom[0].id,
      body: "missing-font",
      values: "inherit",
    },
    custom.map(({ id }) => id),
  );
  assert.equal(regions.brand, "press-start-2p");
  assert.equal(regions.total, custom[0].id);
  assert.equal(regions.body, DEFAULT_FONT_REGIONS.body);
  assert.equal(regions.values, "inherit");
  assert.deepEqual(
    Object.keys(regions),
    FONT_REGIONS.map(({ id }) => id),
  );
});

test("custom fonts deduplicate, validate assets, migrate legacy entries and enforce the limit", () => {
  const valid = `${"b".repeat(64)}.woff2`;
  const second = `${"c".repeat(64)}.otf`;
  const normalized = normalizeCustomFonts(
    [
      { assetId: valid, name: "  First  " },
      { assetId: valid, name: "Duplicate" },
      { assetId: "bad.ttf", name: "Unsafe" },
    ],
    { assetId: second, name: "Legacy" },
  );
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].name, "First");
  assert.equal(normalized[1].assetId, second);
  assert.equal(normalized[1].format, "font/otf");
  assert.equal(resolveFontId("custom-does-not-exist", normalized), "instrument-sans");
  assert.equal(resolveFontId(normalized[0].id, normalized), normalized[0].id);

  const many = Array.from({ length: 15 }, (_, index) => ({
    assetId: `${index.toString(16).padStart(64, "0")}.ttf`,
    name: `Font ${index}`,
  }));
  assert.equal(normalizeCustomFonts(many).length, 12);
});

test("module hot-swapping keeps enabled layers ordered and returns disabled modules to the library", () => {
  const initial: ReceiptModule[] = [
    { id: "cost", enabled: true, label: "Cost", description: "" },
    { id: "tokens", enabled: true, label: "Tokens", description: "" },
    { id: "cache", enabled: false, label: "Cache", description: "" },
  ];
  const added = setModuleEnabled(initial, "cache", true);
  assert.deepEqual(
    added.filter(({ enabled }) => enabled).map(({ id }) => id),
    ["cost", "tokens", "cache"],
  );
  assert.equal(added.find(({ id }) => id === "cache")?.enabled, true);

  const moved = moveModule(added, "cache", -1);
  assert.deepEqual(
    moved.filter(({ enabled }) => enabled).map(({ id }) => id),
    ["cost", "cache", "tokens"],
  );
  const dropped = moveModule(added, "cost", 2);
  assert.deepEqual(
    dropped.map(({ id }) => id),
    ["tokens", "cache", "cost"],
  );
  assert.deepEqual(moveModule(dropped, "cost", -2), added);
  assert.equal(moveModule(dropped, "cost", 1), dropped);
  assert.equal(moveModule(initial, "cache", -1), initial);
  const reordered = reorderModules(moved, ["tokens", "cost", "cache"]);
  assert.deepEqual(
    reordered.filter(({ enabled }) => enabled).map(({ id }) => id),
    ["tokens", "cost", "cache"],
  );
  assert.ok(reordered.slice(3).every(({ enabled }) => !enabled));

  const removed = setModuleEnabled(reordered, "cost", false);
  assert.deepEqual(
    removed.filter(({ enabled }) => enabled).map(({ id }) => id),
    ["tokens", "cache"],
  );
  assert.ok(removed.slice(2).every(({ enabled }) => !enabled));
});
