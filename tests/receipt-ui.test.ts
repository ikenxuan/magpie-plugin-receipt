import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_OPTIONS, summarizeUsage } from "../web/core.ts";
import Receipt from "../web/receipt.tsx";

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
