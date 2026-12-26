import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_OPTIONS, summarizeUsage } from "../web/core.ts";
import Receipt from "../web/receipt.tsx";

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
    extensionData: {}, extensionErrors: {}, backgroundImage: "",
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
    backgroundImage: "",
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
