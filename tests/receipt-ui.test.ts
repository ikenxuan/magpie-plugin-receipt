import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_OPTIONS, RECEIPT_LAYOUTS, summarizeUsage } from "../web/domain/core.ts";
import { resolveModules, setModuleEnabled, type ReceiptModule } from "../web/domain/modules.ts";
import { receiptBands } from "../web/receipt/layout/bands.ts";
import Receipt from "../web/receipt/receipt.tsx";
import { StampIcon } from "../web/receipt/stamp-icon.tsx";

function receiptStamps(markup: string) {
  assert.match(markup, /class="receipt-print-content\b[^>]*data-print-texture="thermal"/);
  const stamps = markup.match(/<span\b[^>]*class="receipt-stamp\b[^>]*>[\s\S]*?<\/span>/g) ?? [];
  for (const stamp of stamps) {
    assert.match(stamp, /<svg\b[^>]*fill="currentColor"[^>]*data-print-texture="none"/);
    assert.match(stamp, /<g\b[^>]*data-stamp-glyph[^>]*fill="currentColor"/);
    assert.doesNotMatch(
      stamp,
      /<(?:pattern|mask|filter|image|img)\b|(?:[\s;])(?:fill-)?opacity(?:=|:)|mix-blend-mode|invert\(|--receipt-paper|data:image/,
    );
  }
  return stamps;
}

function renderBill(usage: unknown, currency = "USD") {
  return renderToStaticMarkup(
    createElement(Receipt, {
      options: {
        ...DEFAULT_OPTIONS,
        currency,
        decimals: 2,
        modules: DEFAULT_OPTIONS.modules.map((module) => ({
          ...module,
          enabled: ["cost", "models", "providers"].includes(module.id),
        })),
      },
      summary: summarizeUsage(usage),
      selection: { period: "all" },
      extensionData: {},
      extensionErrors: {},
    }),
  );
}

test("receipt excludes zero and displayed-zero rows in the active currency", () => {
  const usage = {
    rate: 7,
    agents: [
      {
        name: "ZeroAgent",
        models: [{ model: "free", provider: "FreeProvider", cost: 0, calls: 9 }],
      },
      {
        name: "TinyAgent",
        models: [{ model: "tiny", provider: "TinyProvider", cost: 0.001, calls: 1 }],
      },
    ],
  };
  const usd = renderBill(usage);
  assert.doesNotMatch(usd, /module-models|module-providers/);
  const cny = renderBill(usage, "CNY");
  assert.doesNotMatch(cny, /ZeroAgent|FreeProvider|其余模型费用|其余供应商费用/);
  assert.match(cny, /TinyAgent/);
  assert.match(cny, /TinyProvider/);
  assert.match(cny, /¥0\.01/);
});

test("receipt counts paid hidden rows and upstream omissions without attributing missing costs to providers", () => {
  const models = Array.from({ length: 13 }, (_, index) => ({
    model: `model-${index}`,
    provider: `provider-${index}`,
    cost: 1,
    calls: 1,
  }));
  const markup = renderBill({
    cost: 20,
    moreAgents: 2,
    agents: [
      {
        name: "Paid",
        cost: 16,
        moreModels: 3,
        models: [...models, { model: "free-model", provider: "free-provider", cost: 0, calls: 1 }],
      },
    ],
  });
  assert.equal(markup.match(/class="receipt-model-row/g)?.length, 12);
  assert.equal(markup.match(/class="receipt-provider-row/g)?.length, 12);
  assert.doesNotMatch(markup, /free-model|free-provider/);
  const text = markup.replace(/<[^>]+>/g, "");
  assert.match(text, /其余模型费用（剩余 4 个）\$4\.00/);
  assert.match(text, /其余应用费用（剩余 2 个）\$4\.00/);
  assert.match(text, /其余供应商费用（剩余 1 个）\$1\.00/);
});

test("receipt emphasizes the title and keeps short money values unbroken", () => {
  const markup = renderBill({ rate: 6.5, calls: 1, cost: 0.2 }, "CNY");
  assert.match(markup, /id="receipt-title-text"[^>]*text-\[76px\][^>]*>全部账单/);
  assert.match(markup, /receipt-period-row[^>]*text-\[18px\]/);
  assert.match(markup, /currency-mark text-\[\.5em\][^>]*>¥/);
  assert.match(renderBill({ cost: 12.34 }), /currency-mark text-\[\.5em\][^>]*>\$/);
  assert.match(markup, /whitespace-nowrap" data-fit-number="true">¥1\.30/);
});

test("token detail appends an input cache hit rate without counting output or duplicating the cache module", () => {
  const renderTokens = (usage: unknown) =>
    renderToStaticMarkup(
      createElement(Receipt, {
        options: {
          ...DEFAULT_OPTIONS,
          tokenFormat: "compact",
          modules: DEFAULT_OPTIONS.modules.map((module) => ({
            ...module,
            enabled: ["tokens", "cache"].includes(module.id),
          })),
        },
        summary: summarizeUsage(usage),
        selection: { period: "all" },
      }),
    );
  const markup = renderTokens({
    input: 2_000_000,
    cacheRead: 22_500_000,
    cacheWrite: 500_000,
    output: 5_000_000,
  });
  assert.match(
    markup,
    /data-fit-number="true">22\.5M<span[^>]*>（<svg[^>]*aria-label="缓存命中率"[^>]*>.*<\/svg>90%）/,
  );
  assert.equal(markup.match(/缓存命中率/g)?.length, 1);
  assert.match(renderTokens({ cacheRead: 1 }).replace(/<[^>]+>/g, ""), /缓存读取1（100%）/);
  assert.match(
    renderTokens({ input: 2, cacheRead: 1 }).replace(/<[^>]+>/g, ""),
    /缓存读取1（33\.33%）/,
  );
  assert.doesNotMatch(renderTokens({ input: 12, cacheRead: 0 }), /缓存读取|缓存命中率|NaN/);
});

test("the default receipt omits summary headings and prints a numbered barcode without a title", () => {
  const markup = renderToStaticMarkup(
    createElement(Receipt, {
      options: DEFAULT_OPTIONS,
      summary: summarizeUsage({
        date: "2026-12-27",
        calls: 2,
        cost: 1,
        unpriced: 1,
        input: 100,
        output: 50,
        reasoning: 20,
        agents: [{ name: "Codex", models: [{ model: "gpt-4o", provider: "OpenAI", cost: 1 }] }],
      }),
      selection: { period: "all" },
    }),
  );
  assert.deepEqual(
    [...markup.matchAll(/data-receipt-module="([^"]+)"/g)].map((match) => match[1]),
    ["cost", "calls", "tokens", "models", "providers", "barcode", "footer"],
  );
  assert.doesNotMatch(markup, /费用总额|网关调用|Token 明细|cost-caption|barcode-title|票据条形码/);
  assert.match(markup, /平均每次调用.*未计价调用.*推理 20.*模型分项.*供应商分项/);
  assert.doesNotMatch(markup, /unpriced-note|次调用缺少价格|未计入已知费用/);
  assert.match(markup, /id="barcode-svg"[^>]*style="height:96px"/);
  assert.match(markup, /id="barcode-caption"[^>]*>\*MP-20261227-0002.\*<\/p>/);
  assert.match(markup, /MAGPIE \/ USAGE RECEIPT/);
});

test("thermal printing changes only the receipt content layer, never the paper or its layout", () => {
  assert.equal(DEFAULT_OPTIONS.thermalTexture, true);
  const modules = setModuleEnabled(DEFAULT_OPTIONS.modules, "trend", true);
  const render = (thermalTexture: boolean) =>
    renderToStaticMarkup(
      createElement(Receipt, {
        options: { ...DEFAULT_OPTIONS, thermalTexture, modules },
        summary: summarizeUsage({
          date: "2026-12-25",
          calls: 2,
          cost: 1.25,
          days: [{ date: "2026-12-25", cost: 1.25 }],
          agents: [{ name: "Codex", models: [{ model: "gpt-4o", cost: 1.25 }] }],
        }),
        selection: { period: "day", date: "2026-12-25" },
      }),
    );
  const printed = render(true);
  const plain = render(false);
  assert.match(printed, /<article\b[^>]*data-thermal-texture="true"/);
  assert.match(printed, /<div class="receipt-print-content\b[^>]*mask-image:url\(/);
  assert.equal(printed.match(/mask-image:/g)?.length, 1);
  assert.match(plain, /<article\b[^>]*data-thermal-texture="false"/);
  assert.doesNotMatch(plain, /mask-image:|data-print-texture="thermal"|<pattern\b/);
  assert.equal(printed.slice(printed.indexOf("<header")), plain.slice(plain.indexOf("<header")));
  for (const selector of [
    "receipt-title-text",
    "receipt-stamp",
    "trend-bar",
    "barcode-bar",
    "receipt-foot",
  ]) {
    assert.ok(printed.includes(selector), `missing ${selector} in the thermal receipt`);
  }
});

test("recognized receipt brands share monochrome thermal printing without changing their vector geometry", () => {
  const summary = summarizeUsage({
    agents: [
      {
        name: "Codex",
        icon: "agent",
        models: [
          { model: "deepseek", provider: "DeepSeek", cost: 1, icon: "provider" },
          { model: "gpt-4o", provider: "OpenAI", cost: 1, icon: "provider" },
        ],
      },
    ],
    icons: {
      agent: { src: "data:image/png;base64,AA==" },
      provider: { src: "data:image/svg+xml;base64,PHN2ZyBmaWxsPSJjdXJyZW50Q29sb3IiLz4=" },
    },
  });
  const renderPaper = (paper: string, ink: string) =>
    renderToStaticMarkup(
      createElement(Receipt, {
        options: {
          ...DEFAULT_OPTIONS,
          paper,
          ink,
          themeId: "custom",
          modules: DEFAULT_OPTIONS.modules.map((module) => ({
            ...module,
            enabled: ["models", "providers"].includes(module.id),
          })),
        },
        summary,
        selection: { period: "all" },
      }),
    );
  for (const [paper, ink] of [
    ["#191915", "#e9e3ce"],
    ["#fffdf7", "#303846"],
  ]) {
    const markup = renderPaper(paper, ink);
    assert.match(markup, new RegExp(`--receipt-ink:${ink}`));
    const stamps = receiptStamps(markup);
    assert.equal(stamps.length, 5, "application, model and provider vectors must all be printed");
    assert.doesNotMatch(markup, /<img|data:image\/[^,]+;base64/);
    assert.match(markup, /data-brand="Codex"[^>]*><svg[^>]*fill="currentColor"/);
    assert.equal(
      markup.match(/data-brand="DeepSeek"[^>]*><svg[^>]*fill="currentColor"/g)?.length,
      2,
    );
    assert.equal(stamps.filter((stamp) => stamp.includes('data-brand="OpenAI"')).length, 2);
    const codex = stamps.find((stamp) => stamp.includes('data-brand="Codex"'))!;
    const codexGlyph = codex.slice(codex.indexOf("<g "));
    assert.match(codexGlyph, /<svg\b[^>]*fill-rule="evenodd"/);
    assert.match(codexGlyph, /<path\b[^>]*clip-rule="evenodd"[^>]*d="M8\.086\.457/);
  }
});

test("standalone traced stamps retain a local thermal pattern without filling their holes", () => {
  const outline = "M4 4H28V28H4ZM9 9V23H23V9Z";
  const markup = renderToStaticMarkup(
    createElement(StampIcon, {
      kind: "provider",
      name: "Custom outlined supplier",
      path: outline,
    }),
  );
  assert.match(markup, /data-brand="provider"/);
  assert.match(markup, /<svg\b[^>]*fill="currentColor"[^>]*data-print-texture="thermal"/);
  const pattern = /<pattern\b[^>]*\bid="([^"]+)"[^>]*>/.exec(markup);
  assert.ok(pattern);
  assert.match(pattern[0], /patternUnits="objectBoundingBox"/);
  assert.match(markup, /<pattern\b[^>]*>[\s\S]*?<path\b[^>]*fill="currentColor"/);
  assert.ok(markup.includes(`fill="url(#${pattern[1]})"`));
  assert.ok(markup.includes(`d="${outline}"`));
  assert.match(markup, /<g\b[^>]*data-stamp-glyph[^>]*><path\b[^>]*shape-rendering="crispEdges"/);
});

test("invalid upstream stamps fall back to a monochrome symbol without embedding the original image", () => {
  const markup = renderBill({
    agents: [
      {
        name: "Custom Agent",
        icon: "custom-agent",
        models: [
          { model: "custom-model", provider: "Custom Cloud", cost: 1, icon: "custom-cloud" },
        ],
      },
    ],
    icons: {
      "custom-agent": { src: "data:image/png;base64,AA==" },
      "custom-cloud": { src: "data:image/svg+xml;base64,PHN2Zy8+" },
    },
  });
  assert.equal(receiptStamps(markup).length, 3);
  assert.doesNotMatch(markup, /stamp-image-filter|<img|data:image\/[^,]+;base64/);
});

test("module DIY controls affect titles, note copy, barcode height, footer copy and export markup", () => {
  const modules = resolveModules([
    {
      id: "note",
      enabled: true,
      title: "Private note",
      noteText: "Printed memo",
      appearance: {
        showTitle: false,
        contentSize: 26,
        contentWeight: 600,
        alignment: "center",
        layout: "stacked",
        spacing: 18,
      },
    },
    {
      id: "barcode",
      enabled: true,
      title: "Transaction code",
      barcodeHeight: 200,
      appearance: { showTitle: true, titleSize: 36 },
    },
    {
      id: "footer",
      enabled: true,
      title: "SHOP / RECEIPT",
      footerSecondary: "Visit again",
      configurationVersion: 1,
      appearance: {
        layout: "stacked",
        alignment: "center",
        titleSize: 34,
        titleWeight: 700,
        contentSize: 22,
        contentWeight: 500,
      },
    },
  ]).modules.filter(({ id }) => ["note", "barcode", "footer"].includes(id));
  const markup = renderToStaticMarkup(
    createElement(Receipt, {
      options: { ...DEFAULT_OPTIONS, note: "Legacy global note", modules },
      summary: summarizeUsage({ calls: 2, cost: 1, date: "2026-12-27", agents: [] }),
      selection: { period: "all" },
    }),
  );
  assert.match(markup, /module-note[^>]*padding-block:18px/);
  assert.match(markup, /Printed memo/);
  assert.doesNotMatch(markup, /Private note|Legacy global note/);
  assert.match(markup, /id="barcode-svg"[^>]*style="height:200px"/);
  assert.doesNotMatch(markup, /barcode-title|Transaction code|票据条形码/);
  assert.match(markup, /id="barcode-caption"/);
  assert.match(markup, /footer-primary[^>]*font-size:34px;font-weight:700[^>]*>SHOP \/ RECEIPT/);
  assert.match(markup, /footer-secondary[^>]*font-size:22px;font-weight:500[^>]*>Visit again/);
  assert.match(
    markup,
    /data-receipt-module="footer"[^>]*flex-direction:column[^>]*text-align:center/,
  );
});

test("module title visibility and alignment override the inherited receipt layout", () => {
  const modules = resolveModules([
    {
      id: "tokens",
      enabled: true,
      appearance: {
        showTitle: false,
        layout: "stacked",
        alignment: "right",
        titleSize: 38,
        titleWeight: 700,
        contentSize: 24,
        contentWeight: 500,
        spacing: 12,
      },
    },
  ]).modules.filter(({ id }) => id === "tokens");
  const markup = renderToStaticMarkup(
    createElement(Receipt, {
      options: { ...DEFAULT_OPTIONS, layout: "centered", modules },
      summary: summarizeUsage({ input: 100, output: 25, calls: 1 }),
      selection: { period: "all" },
    }),
  );
  assert.doesNotMatch(markup, /receipt-section-heading-title/);
  assert.match(markup, /receipt-line-list[^>]*row-gap:12px/);
  assert.match(
    markup,
    /receipt-line grid[^>]*grid-template-columns:minmax\(0, 1fr\)[^>]*justify-items:stretch[^>]*text-align:right[^>]*font-size:24px[^>]*font-weight:500/,
  );
});

test("main amount alignment fills the receipt width in every preset layout", () => {
  for (const layout of RECEIPT_LAYOUTS) {
    const modules = DEFAULT_OPTIONS.modules.map((module) => ({
      ...module,
      enabled: module.id === "cost",
      appearance: module.id === "cost" ? { alignment: "center" as const } : module.appearance,
    }));
    const markup = renderToStaticMarkup(
      createElement(Receipt, {
        options: { ...DEFAULT_OPTIONS, layout: layout.id, themeId: "ledger", modules },
        summary: summarizeUsage({ calls: 1234, cost: 12.34 }),
        selection: { period: "all" },
      }),
    );
    assert.match(markup, new RegExp(`style="width:${layout.width}px;`));
    assert.match(markup, new RegExp(`data-receipt-layout="${layout.id}"`));
    assert.match(
      markup,
      /class="total-cost [^"]*" style="width:100%;justify-content:center"/,
      `${layout.id} should center the main amount across the module width`,
    );
  }
});

test("column groups never move modules across notes, extensions or missing breakdowns", () => {
  const modules = [
    "tokens",
    "calls",
    "cost",
    "note",
    "providers",
    "extension-test",
    "models",
    "barcode",
    "footer",
  ].map((id) => ({
    id,
    enabled: id !== "calls",
    label: id,
    description: id,
  }));
  for (const layout of RECEIPT_LAYOUTS) {
    const bands = receiptBands(layout, modules);
    assert.deepEqual(
      bands.flatMap(({ items }) => items),
      modules.filter(({ enabled }) => enabled),
    );
    assert.equal(bands[0].columns, layout.flow === "board" ? 3 : 1);
    if (!["compare", "board"].includes(layout.flow)) continue;
    for (const list of [modules, setModuleEnabled(modules, "providers", false)]) {
      const groups = receiptBands(layout, list).map(({ items }) => items.map(({ id }) => id));
      assert.deepEqual(groups.slice(-3), [["extension-test"], ["models"], ["barcode", "footer"]]);
    }
  }
});

test("empty providers and a fully hidden signature leave the model and barcode rows independent", () => {
  for (const layout of ["modern", "arcade"] as const) {
    const modules = DEFAULT_OPTIONS.modules.map((module) => ({
      ...module,
      enabled: ["models", "providers", "barcode", "footer"].includes(module.id),
      appearance:
        module.id === "footer"
          ? { showTitle: false, showFooterSecondary: false }
          : module.appearance,
    }));
    const markup = renderToStaticMarkup(
      createElement(Receipt, {
        options: { ...DEFAULT_OPTIONS, layout, modules },
        summary: summarizeUsage({
          agents: [{ name: "Codex", cost: 1, models: [{ model: "example", cost: 1 }] }],
        }),
        selection: { period: "all" },
      }),
    );
    assert.doesNotMatch(markup, /module-providers|receipt-signature/);
    assert.match(
      markup,
      /data-receipt-module="models"[\s\S]*<\/section><\/div><div class="receipt-band"[^>]*><div data-receipt-module="barcode"/,
    );
  }
});

test("ledger and reconciliation tables preserve row groups, totals, visibility and DIY overrides", () => {
  const summary = summarizeUsage({
    agents: [
      {
        name: "Example",
        calls: 7,
        cost: 12.34,
        models: [
          { model: "paid-model", provider: "paid-provider", calls: 7, input: 300, cost: 12.34 },
          { model: "free-model", provider: "free-provider", calls: 1, input: 30, cost: 0 },
        ],
      },
    ],
  });
  for (const layout of ["ledger", "terminal"] as const) {
    const render = (showBreakdownUsage: boolean, showBreakdownAmount: boolean, stacked = false) =>
      renderToStaticMarkup(
        createElement(Receipt, {
          options: {
            ...DEFAULT_OPTIONS,
            layout,
            currency: "USD",
            decimals: 2,
            modules: DEFAULT_OPTIONS.modules.map<ReceiptModule>((module) => ({
              ...module,
              enabled: ["models", "providers"].includes(module.id),
              appearance: {
                showBreakdownUsage,
                showBreakdownAmount,
                layout: stacked ? "stacked" : "inherit",
              },
            })),
          },
          summary,
          selection: { period: "all" },
        }),
      );
    const markup = render(true, true);
    assert.equal(markup.match(/<table /g)?.length, 2);
    assert.equal(markup.match(/\$12\.34/g)?.length, 3);
    assert.match(markup, /<th scope="rowgroup"/);
    assert.match(markup, /paid-model/);
    assert.match(markup, /paid-provider/);
    assert.doesNotMatch(markup, /free-model|free-provider/);
    assert.doesNotMatch(render(true, false), /\$12\.34|>费用</);
    assert.doesNotMatch(render(false, true), />调用<|>Token</);
    assert.doesNotMatch(render(false, false), /<table |\$12\.34|>调用<|>Token</);
    const stacked = render(true, true, true);
    assert.doesNotMatch(stacked, /<table /);
    assert.match(stacked, /flex-direction:column/);
    assert.match(stacked, /paid-model/);
  }
});

test("module-specific DIY switches control only their matching receipt content", () => {
  const modules = DEFAULT_OPTIONS.modules.map((module) => ({
    ...module,
    enabled: [
      "cost",
      "tokens",
      "cache",
      "models",
      "providers",
      "trend",
      "barcode",
      "footer",
    ].includes(module.id),
    appearance: {
      ...module.appearance,
      ...(module.id === "cost" && {
        showCostContext: false,
        showAverage: false,
        showUnpriced: false,
      }),
      ...(module.id === "tokens" && { showReasoning: false, showCacheHitRate: false }),
      ...(module.id === "cache" && { showCacheUnknown: false }),
      ...(["models", "providers"].includes(module.id) && {
        showBreakdownUsage: false,
        showBreakdownAmount: false,
      }),
      ...(module.id === "trend" && { showTrendCaption: false }),
      ...(module.id === "barcode" && { showBarcodeValue: false }),
      ...(module.id === "footer" && { showFooterSecondary: false }),
    },
  }));
  const markup = renderToStaticMarkup(
    createElement(Receipt, {
      options: { ...DEFAULT_OPTIONS, modules },
      summary: summarizeUsage({
        calls: 5,
        errors: 1,
        cost: 1.25,
        unpriced: 2,
        input: 100,
        output: 50,
        reasoning: 20,
        cacheRead: 25,
        cacheWrite: 5,
        cacheUnknown: 3,
        days: [{ date: "2026-12-27", cost: 1.25, calls: 5, tokens: 180 }],
        agents: [
          {
            name: "Agent with usage",
            cost: 1.25,
            calls: 5,
            input: 100,
            output: 50,
            models: [{ model: "model-with-usage", cost: 1.25, calls: 5, input: 100 }],
          },
        ],
        providers: [{ name: "Provider with usage", cost: 1.25, calls: 5, input: 100 }],
      }),
      selection: { period: "all" },
    }),
  );
  assert.doesNotMatch(markup, /次网关调用|平均每次调用|未计价调用/);
  assert.doesNotMatch(markup, /推理 20|缓存命中率|状态未知/);
  assert.match(markup, /model-with-usage|Provider with usage/);
  assert.doesNotMatch(markup, /5 次 · 100/);
  const modelSection =
    markup.match(/<section data-receipt-module="models"[\s\S]*?<\/section>/)?.[0] ?? "";
  const providerSection =
    markup.match(/<section data-receipt-module="providers"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.doesNotMatch(modelSection, /data-fit-number/);
  assert.doesNotMatch(providerSection, /data-fit-number/);
  assert.doesNotMatch(markup, /trend-caption|barcode-caption|THANK YOU/);
  assert.match(markup, /class="total-cost/);
});

test("optional insights preserve saved modules and render only reported usage", () => {
  const enabledIds = ["quality", "token-mix", "activity", "coverage"];
  assert.deepEqual(
    DEFAULT_OPTIONS.modules
      .filter(({ id }) => enabledIds.includes(id))
      .map(({ enabled }) => enabled),
    [false, false, false, false],
  );
  function renderInsights(usage: unknown) {
    return renderToStaticMarkup(
      createElement(Receipt, {
        options: {
          ...DEFAULT_OPTIONS,
          modules: DEFAULT_OPTIONS.modules.map((module) => ({
            ...module,
            enabled: enabledIds.includes(module.id),
          })),
        },
        summary: summarizeUsage(usage),
        selection: { period: "all" },
        extensionData: {},
        extensionErrors: {},
      }),
    );
  }
  const markup = renderInsights({
    from: "2026-12-23",
    date: "2026-12-26",
    calls: 10,
    errors: 2,
    unpriced: 1,
    moreAgents: 2,
    input: 600,
    output: 300,
    cacheRead: 100,
    cacheWrite: 0,
    reasoning: 100,
    agents: [{ name: "Local", models: [{ model: "model-one", provider: "Provider" }] }],
    days: [
      { date: "2026-12-22", calls: 200 },
      { date: "2026-12-23", calls: 0 },
      { date: "2026-12-24", calls: 5 },
      { date: "2026-12-24", calls: 2 },
      { date: "2026-12-25", calls: 3 },
      { date: "2026-12-27", calls: 200 },
      { date: "bad-date", calls: 300 },
    ],
  });
  for (const id of enabledIds)
    assert.match(markup, new RegExp(`class="receipt-section module-${id}`));
  const content = markup.replace(/<[^>]+>/g, "");
  assert.match(content, /成功率80%错误率20%/);
  assert.match(content, /输入占比60%输出占比30%缓存读取占比10%/);
  assert.doesNotMatch(content, /缓存写入占比/);
  assert.match(content, /活跃天数2活跃日均调用5单日峰值调用2026-12-247/);
  assert.match(
    content,
    /可见应用1可见模型接口未展开全部模型明细1可识别供应商1未展开应用2未计价调用1/,
  );
  assert.doesNotMatch(renderInsights({}), /module-(quality|token-mix|activity|coverage)/);
  assert.match(
    renderInsights({ calls: 1, errors: 2 }).replace(/<[^>]+>/g, ""),
    /成功率0%错误率100%/,
  );
});

test("receipt groups app and model rows, shows provider stamps, seconds and omits zero details", () => {
  const summary = summarizeUsage(
    {
      from: "2026-12-25",
      date: "2026-12-25",
      today: "2026-12-25",
      capturedAt: new Date("2026-12-25T12:34:56Z").getTime(),
      zone: "UTC",
      calls: 2,
      errors: 1,
      cost: 0.42,
      input: 1200,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      agents: [
        {
          id: "claude-code",
          name: "claude code",
          icon: "agent-icon",
          calls: 2,
          cost: 0.42,
          input: 1200,
          output: 0,
          models: [
            {
              model: "proxy/deepseek-v3",
              provider: "provider-a",
              providerName: "DeepSeek",
              icon: "provider-icon",
              calls: 2,
              cost: 0.42,
              input: 1200,
              output: 0,
              cacheRead: 0,
              cacheWrite: 0,
            },
          ],
        },
      ],
      icons: {
        "agent-icon": { src: "data:image/png;base64,AA==" },
        "provider-icon": { src: "data:image/svg+xml;base64,PHN2Zy8+" },
      },
    },
    new Date("2026-12-25T12:34:56Z").getTime(),
  );
  const markup = renderToStaticMarkup(
    createElement(Receipt, {
      options: {
        ...DEFAULT_OPTIONS,
        modules: DEFAULT_OPTIONS.modules.map((module) => ({
          ...module,
          enabled: ["models", "providers", "tokens", "calls"].includes(module.id),
        })),
      },
      summary,
      selection: { period: "all" },
      extensionData: {},
      extensionErrors: {},
    }),
  );

  assert.match(markup, /class="receipt-section module-models/);
  assert.match(markup, /class="receipt-application/);
  assert.equal(receiptStamps(markup).length, 3);
  assert.doesNotMatch(markup, /radial-gradient\(var\(--receipt-paper\)/);
  assert.match(markup, /data-brand="ClaudeCode"[^>]*><svg[^>]*fill="currentColor"/);
  assert.match(markup, /Claude Code/);
  assert.match(markup, /class="receipt-model-row/);
  assert.match(markup, /deepseek-v3/);
  assert.match(markup, /class="receipt-section module-providers/);
  assert.match(markup, /class="receipt-provider-row/);
  assert.equal(markup.match(/data-brand="DeepSeek"[^>]*><svg[^>]*fill="currentColor"/g)?.length, 2);
  assert.doesNotMatch(markup, /<img|data:image\/[^,]+;base64/);
  assert.match(markup, /2026-12-25 00:00:00 — 2026-12-25 12:34:56/);
  assert.doesNotMatch(markup, /缓存读取|缓存写入|输出|错误响应/);
  assert.doesNotMatch(markup, /其余模型费用|其余供应商费用/);
});
