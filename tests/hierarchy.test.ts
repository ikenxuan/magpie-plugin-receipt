import assert from "node:assert/strict";
import test from "node:test";
import { applyModelPricing, summarizeUsage } from "../web/domain/core.ts";

const appIcon = "data:image/png;base64,AAAA";
const providerIcon = "data:image/svg+xml;base64,PHN2Zy8+";

test("usage hierarchy keeps application, model and provider metadata together", () => {
  const capturedAt = 1_735_000_000_000;
  const summary = summarizeUsage(
    {
      date: "2026-12-26",
      from: "2026-12-25",
      calls: 3,
      cost: 3,
      icons: {
        "app-icon": { src: appIcon },
        "provider-icon": { src: providerIcon },
      },
      agents: [
        {
          id: "claude-code",
          name: "Claude Code",
          icon: "app-icon",
          calls: 3,
          cost: 3,
          models: [
            {
              model: "magpie/deepseek-chat",
              provider: "magpie",
              providerName: "Magpie",
              icon: "provider-icon",
              calls: 1,
              cost: 1,
              input: 10,
              output: 4,
            },
            {
              model: "upstream/deepseek-chat",
              provider: "magpie",
              providerName: "Magpie",
              icon: "provider-icon",
              calls: 2,
              cost: 2,
              input: 20,
              output: 8,
            },
          ],
          moreModels: 1,
        },
      ],
    },
    capturedAt,
  );

  assert.equal(summary.capturedAt, capturedAt);
  assert.equal(summary.agents.length, 1);
  assert.equal(summary.agents[0]?.name, "Claude Code");
  assert.equal(summary.agents[0]?.iconSrc, appIcon);
  assert.equal(summary.agents[0]?.models.length, 2);
  assert.equal(summary.agents[0]?.moreModels, 1);
  assert.equal(summary.modelDetailsIncomplete, true);
  assert.equal(summary.models.length, 2);
  assert.equal(summary.models[0]?.providerIcon, providerIcon);
  assert.equal(summary.providers.length, 1);
  assert.equal(summary.providers[0]?.id, "magpie");
  assert.equal(summary.providers[0]?.name, "Magpie");
  assert.equal(summary.providers[0]?.calls, 3);
  assert.equal(summary.providers[0]?.iconSrc, providerIcon);
});

test("missing application totals are reconstructed from model rows and provider IDs merge", () => {
  const summary = summarizeUsage({
    agents: [
      {
        id: "a",
        name: "App A",
        models: [{ model: "m", provider: "same", calls: 2, cost: 1, input: 5, output: 2 }],
      },
      {
        id: "b",
        name: "App B",
        models: [{ model: "m", provider: "same", calls: 1, cost: 0.5, input: 3, output: 1 }],
      },
    ],
  });

  assert.deepEqual(
    summary.agents.map(({ calls, cost, tokens }) => ({ calls, cost, tokens })),
    [
      { calls: 2, cost: 1, tokens: 7 },
      { calls: 1, cost: 0.5, tokens: 4 },
    ],
  );
  assert.equal(summary.providers.length, 1);
  assert.equal(summary.providers[0]?.calls, 3);
  assert.equal(summary.providers[0]?.cost, 1.5);
  assert.equal(summary.models.length, 1);
  assert.equal(summary.models[0]?.calls, 3);
  assert.equal(summary.models[0]?.tokens, 11);
});

test("pricing a mapped family updates parent, child, global and provider totals", () => {
  const raw = summarizeUsage({
    cost: 3,
    agents: [
      {
        id: "app",
        name: "Claude Code",
        calls: 3,
        cost: 3,
        models: [
          {
            model: "vendor/deepseek-a",
            provider: "vendor-a",
            providerName: "Vendor A",
            calls: 1,
            cost: 1,
            input: 1_000_000,
            output: 0,
          },
          {
            model: "vendor/deepseek-b",
            provider: "vendor-b",
            providerName: "Vendor B",
            calls: 2,
            cost: 2,
            input: 2_000_000,
            output: 0,
          },
        ],
      },
    ],
  });
  const priced = applyModelPricing(
    raw,
    {
      modelMappings: [{ name: "deepseek-flash", ids: ["vendor/deepseek-a", "vendor/deepseek-b"] }],
    },
    { billing_expr: { "deepseek-flash": "p * 0.15" } },
  );

  assert.equal(priced.models.length, 1);
  assert.equal(priced.models[0]?.name, "deepseek-flash");
  assert.deepEqual(priced.models[0]?.sourceIds?.sort(), ["vendor/deepseek-a", "vendor/deepseek-b"]);
  assert.ok(Math.abs((priced.models[0]?.cost ?? 0) - 0.45) < 1e-9);
  assert.equal(priced.agents[0]?.models[0]?.name, "deepseek-flash");
  assert.ok(Math.abs((priced.agents[0]?.cost ?? 0) - 0.45) < 1e-9);
  assert.equal(priced.providers.find((provider) => provider.id === "vendor-a")?.cost, 0.15);
  assert.equal(priced.providers.find((provider) => provider.id === "vendor-b")?.cost, 0.3);
  assert.ok(Math.abs(priced.cost - 0.45) < 1e-9);
});

test("invalid or oversized icon sources are ignored", () => {
  const summary = summarizeUsage({
    icons: {
      html: { src: "data:text/html;base64,PGh0bWw+" },
      raw: { src: "data:image/svg+xml,<svg/>" },
      huge: { src: `data:image/png;base64,${"A".repeat(1_000_001)}` },
    },
    agents: [
      {
        id: "app",
        icon: "html",
        models: [{ model: "m", provider: "p", icon: "raw", calls: 1, cost: 1 }],
      },
    ],
  });
  assert.equal(summary.agents[0]?.iconSrc, undefined);
  assert.equal(summary.providers[0]?.iconSrc, undefined);
  assert.equal(summary.models[0]?.providerIcon, undefined);
});
