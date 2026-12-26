import assert from "node:assert/strict";
import test from "node:test";
import {
  applyModelPricing,
  estimateModelCost,
  evaluateBillingExpression,
  summarizeUsage,
} from "../web/domain/core.ts";

const flashExpression =
  'weekday("UTC") >= 1 && weekday("UTC") <= 5 && hour("UTC") >= 1 && hour("UTC") < 4 ? tier("peak", p * 0.3 + cr * 0.006 + c * 1.2) : tier("off_peak", p * 0.15 + cr * 0.003 + c * 0.6)';

function summarizeModels(models: Array<Record<string, unknown>>) {
  return summarizeUsage({
    cost: models.reduce((total, model) => total + Number(model.cost || 0), 0),
    agents: [{ models }],
  });
}

test("New API price formulas use the requested timezone and current tier", () => {
  const at = new Date("2026-12-28T02:00:00Z");
  assert.equal(
    evaluateBillingExpression(
      flashExpression,
      {
        input: 500_000,
        output: 100_000,
        cacheRead: 150_000,
      },
      at,
    ),
    0.2709,
  );
  assert.equal(evaluateBillingExpression('hour("Asia/Taipei")', {}, at), 10 / 1_000_000);
  assert.equal(evaluateBillingExpression('tier("fixed", fixed(0.04)) * image_count', {}, at), 0.04);
  assert.equal(
    evaluateBillingExpression("max(0, abs(-3) - floor(1.8)) + ceil(1.1)", {}, at),
    4 / 1_000_000,
  );
  assert.equal(
    evaluateBillingExpression(
      'has(header("X-Mode"), "fast") ? 2 : 1',
      {
        headers: { "x-mode": "fast" },
      },
      at,
    ),
    2 / 1_000_000,
  );
});

test("time-dependent group prices keep the recorded cost when per-call timestamps are unavailable", () => {
  const raw = summarizeModels([
    {
      model: "gateway/deepseek-chat",
      calls: 1,
      cost: 2,
      input: 500_000,
      output: 100_000,
      cacheRead: 150_000,
    },
    {
      model: "vendor/deepseek-reasoner",
      calls: 1,
      cost: 2,
      input: 500_000,
      output: 100_000,
      cacheRead: 150_000,
    },
  ]);
  const priced = applyModelPricing(
    raw,
    {
      modelMappings: [
        { name: "deepseek-flash", ids: ["gateway/deepseek-chat", "vendor/deepseek-reasoner"] },
      ],
    },
    { billing_expr: { "deepseek-flash": flashExpression } },
    new Date("2026-12-28T02:00:00Z"),
  );

  assert.equal(priced.models.length, 1);
  assert.equal(priced.models[0]?.name, "deepseek-flash");
  assert.equal(priced.models[0]?.cost, 4);
  assert.equal(priced.cost, 4);
});

test("grouped upstream IDs share a linear New API price formula", () => {
  const raw = summarizeModels([
    {
      model: "gateway/deepseek-chat",
      calls: 1,
      cost: 2,
      input: 500_000,
      output: 100_000,
      cacheRead: 150_000,
    },
    {
      model: "vendor/deepseek-reasoner",
      calls: 1,
      cost: 2,
      input: 500_000,
      output: 100_000,
      cacheRead: 150_000,
    },
  ]);
  const priced = applyModelPricing(
    raw,
    {
      modelMappings: [
        { name: "deepseek-flash", ids: ["gateway/deepseek-chat", "vendor/deepseek-reasoner"] },
      ],
    },
    { billing_expr: { "deepseek-flash": 'tier("standard", p * 0.15 + cr * 0.003 + c * 0.6)' } },
  );

  assert.equal(priced.models[0]?.name, "deepseek-flash");
  assert.equal(priced.models[0]?.cost, 0.2709);
  assert.equal(priced.cost, 0.2709);
});

test("missing input, output, or cache data keeps upstream costs", () => {
  const config = { billing_expr: { model: 'tier("standard", p * 0.15 + cr * 0.003 + c * 0.6)' } };
  const incompleteModels = [
    [{ model: "model", calls: 1, cost: 2, input: 500_000, cacheRead: 150_000 }],
    [{ model: "model", calls: 1, cost: 2, input: 500_000, output: 100_000 }],
    [{ model: "model", calls: 1, cost: 2, output: 100_000, cacheRead: 150_000 }],
  ];

  for (const models of incompleteModels) {
    const raw = summarizeModels(models);
    assert.equal(estimateModelCost(config.billing_expr.model!, raw.models), null);
    const priced = applyModelPricing(
      raw,
      { modelMappings: [{ name: "priced", ids: ["model"] }] },
      config,
    );
    assert.equal(priced.models[0]?.cost, 2);
    assert.equal(priced.cost, 2);
  }
});

test("request-dependent and per-call pricing require the matching request facts", () => {
  const model = {
    name: "model",
    model: "model",
    calls: 4,
    cost: 2,
    tokens: 24,
    input: 20,
    output: 4,
  };
  assert.equal(
    estimateModelCost('param("enable_thinking") ? tier("thinking", p * 2) : tier("standard", p)', [
      model,
    ]),
    null,
  );
  assert.equal(
    estimateModelCost('tier("image", fixed(0.04)) * image_count', [{ ...model, imageCount: 5 }]),
    0.2,
  );
  assert.equal(estimateModelCost('tier("call", fixed(0.04))', [model]), 0.16);
});

test("incomplete model pages do not replace logged aggregate cost", () => {
  const raw = summarizeUsage({
    cost: 12,
    moreAgents: 1,
    agents: [{ models: [{ model: "model", calls: 1, cost: 2, input: 1_000_000, output: 0 }] }],
  });
  const priced = applyModelPricing(
    raw,
    { modelMappings: [{ name: "priced", ids: ["model"] }] },
    {
      billing_expr: { model: 'tier("standard", p * 0.15 + c * 0.6)' },
    },
  );

  assert.equal(priced.models[0]?.cost, 2);
  assert.equal(priced.cost, 12);
});
