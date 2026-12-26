import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_OPTIONS, summarizeUsage } from "../web/domain/core.ts";
import Receipt from "../web/receipt/receipt.tsx";

function renderBill(usage: unknown, currency = "USD") {
  return renderToStaticMarkup(createElement(Receipt, {
    options: {
      ...DEFAULT_OPTIONS, currency, decimals: 2,
      modules: DEFAULT_OPTIONS.modules.map((module) => ({
        ...module, enabled: ["cost", "models", "providers"].includes(module.id),
      })),
    },
    summary: summarizeUsage(usage),
    selection: { period: "all" },
    extensionData: {}, extensionErrors: {},
  }));
}

test("receipt excludes zero and displayed-zero rows in the active currency", () => {
  const usage = {
    rate: 7,
    agents: [
      { name: "ZeroAgent", models: [{ model: "free", provider: "FreeProvider", cost: 0, calls: 9 }] },
      { name: "TinyAgent", models: [{ model: "tiny", provider: "TinyProvider", cost: .001, calls: 1 }] },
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
    model: `model-${index}`, provider: `provider-${index}`, cost: 1, calls: 1,
  }));
  const markup = renderBill({
    cost: 20, moreAgents: 2,
    agents: [{ name: "Paid", cost: 16, moreModels: 3, models: [
      ...models, { model: "free-model", provider: "free-provider", cost: 0, calls: 1 },
    ] }],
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
  const markup = renderBill({ rate: 6.5, calls: 1, cost: .2 }, "CNY");
  assert.match(markup, /id="receipt-title-text"[^>]*text-\[76px\][^>]*>全部账单/);
  assert.match(markup, /receipt-period-row[^>]*text-\[18px\]/);
  assert.match(markup, /whitespace-nowrap" data-fit-number="true">¥1\.30/);
});

test("optional insights preserve saved modules and render only reported usage", () => {
  const enabledIds = ["quality", "token-mix", "activity", "coverage"];
  assert.deepEqual(DEFAULT_OPTIONS.modules.filter(({ id }) => enabledIds.includes(id)).map(({ enabled }) => enabled), [false, false, false, false]);
  function renderInsights(usage: unknown) {
    return renderToStaticMarkup(createElement(Receipt, {
      options: {
        ...DEFAULT_OPTIONS,
        modules: DEFAULT_OPTIONS.modules.map((module) => ({ ...module, enabled: enabledIds.includes(module.id) })),
      },
      summary: summarizeUsage(usage), selection: { period: "all" },
      extensionData: {}, extensionErrors: {},
    }));
  }
  const markup = renderInsights({
    from: "2026-12-23", date: "2026-12-26", calls: 10, errors: 2, unpriced: 1, moreAgents: 2,
    input: 600, output: 300, cacheRead: 100, cacheWrite: 0, reasoning: 100,
    agents: [{ name: "Local", models: [{ model: "model-one", provider: "Provider" }] }],
    days: [
      { date: "2026-12-22", calls: 200 }, { date: "2026-12-23", calls: 0 },
      { date: "2026-12-24", calls: 5 }, { date: "2026-12-24", calls: 2 }, { date: "2026-12-25", calls: 3 },
      { date: "2026-12-27", calls: 200 }, { date: "bad-date", calls: 300 },
    ],
  });
  for (const id of enabledIds) assert.match(markup, new RegExp(`class="receipt-section module-${id}`));
  const content = markup.replace(/<[^>]+>/g, "");
  assert.match(content, /成功率80%错误率20%/);
  assert.match(content, /输入占比60%输出占比30%缓存读取占比10%/);
  assert.doesNotMatch(content, /缓存写入占比/);
  assert.match(content, /活跃天数2活跃日均调用5单日峰值调用2026-12-247/);
  assert.match(content, /可见应用1可见模型接口未展开全部模型明细1可识别供应商1未展开应用2未计价调用1/);
  assert.doesNotMatch(renderInsights({}), /module-(quality|token-mix|activity|coverage)/);
  assert.match(renderInsights({ calls: 1, errors: 2 }).replace(/<[^>]+>/g, ""), /成功率0%错误率100%/);
});

test("receipt groups app and model rows, shows provider stamps, seconds and omits zero details", () => {
  const summary = summarizeUsage({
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
    agents: [{
      id: "claude-code",
      name: "claude code",
      icon: "agent-icon",
      calls: 2,
      cost: 0.42,
      input: 1200,
      output: 0,
      models: [{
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
      }],
    }],
    icons: {
      "agent-icon": { src: "data:image/png;base64,AA==" },
      "provider-icon": { src: "data:image/svg+xml;base64,PHN2Zy8+" },
    },
  }, new Date("2026-12-25T12:34:56Z").getTime());
  const markup = renderToStaticMarkup(createElement(Receipt, {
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
  }));

  assert.match(markup, /class="receipt-section module-models/);
  assert.match(markup, /class="receipt-application/);
  assert.match(markup, /radial-gradient\(var\(--receipt-paper\) 0\.65px, transparent 0\.9px\)/);
  assert.match(markup, /Claude Code/);
  assert.match(markup, /class="receipt-model-row/);
  assert.match(markup, /deepseek-v3/);
  assert.match(markup, /class="receipt-section module-providers/);
  assert.match(markup, /class="receipt-provider-row/);
  assert.match(markup, /data:image\/svg\+xml;base64,PHN2Zy8\+/);
  assert.match(markup, /2026-12-25 00:00:00 — 2026-12-25 12:34:56/);
  assert.doesNotMatch(markup, /缓存读取|缓存写入|输出|错误响应/);
  assert.doesNotMatch(markup, /其余模型费用|其余供应商费用/);
});
