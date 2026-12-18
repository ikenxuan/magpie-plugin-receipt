import test from "node:test";
import assert from "node:assert/strict";
import { createBarcode, getPeriodRange, MODULES, normalizeExtensions, resolveModules, resolveReceiptTitle, shiftDate, summarizeUsage } from "../page/core.mjs";

test("quick periods and explicit dates use inclusive calendar days", () => {
  const today = "2026-12-18";
  assert.deepEqual(getPeriodRange({ period: "day", date: "2026-02-01" }, today), { from: "2026-02-01", date: "2026-02-01" });
  assert.deepEqual(getPeriodRange({ period: "week" }, today), { from: "2026-12-12", date: today });
  assert.deepEqual(getPeriodRange({ period: "month" }, today), { from: "2026-11-19", date: today });
  assert.deepEqual(getPeriodRange({ period: "range", from: "2026-01-03", to: "2026-02-03" }, today), { from: "2026-01-03", date: "2026-02-03" });
  assert.deepEqual(getPeriodRange({ period: "all" }, today), { from: "all", date: today });
});

test("calendar stepping stays correct across month and year boundaries", () => {
  assert.equal(shiftDate("2024-03-01", -1), "2024-02-29");
  assert.equal(shiftDate("2027-01-01", -1), "2026-12-31");
});

test("default receipt titles follow the selected range while custom titles remain unchanged", () => {
  const today = "2026-12-19";
  assert.equal(resolveReceiptTitle("今日账单", { period: "day", date: today }, today), "今日账单");
  assert.equal(resolveReceiptTitle("今日账单", { period: "day", date: "2026-12-18" }, today), "当日账单");
  assert.equal(resolveReceiptTitle("今日账单", { period: "week" }, today), "近 7 日账单");
  assert.equal(resolveReceiptTitle("今日账单", { period: "month" }, today), "近 30 日账单");
  assert.equal(resolveReceiptTitle("今日账单", { period: "all" }, today), "全部账单");
  assert.equal(resolveReceiptTitle("今日账单", { period: "range" }, today), "区间账单");
  assert.equal(resolveReceiptTitle("十二月运营账单", { period: "week" }, today), "十二月运营账单");
});

test("usage totals aggregate models across applications and include cache in token details", () => {
  const summary = summarizeUsage({
    from: "2026-12-18", date: "2026-12-18", today: "2026-12-18",
    calls: 3, errors: 1, cost: 1.25, input: 100, output: 25, cacheRead: 30, cacheWrite: 5, reasoning: 4,
    agents: [
      { name: "Agent A", calls: 2, cost: 0.75, input: 60, output: 15, models: [{ model: "model-a", providerName: "Provider", calls: 2, cost: 0.75, input: 60, output: 15, cacheRead: 10 }] },
      { name: "Agent B", calls: 1, cost: 0.5, input: 40, output: 10, models: [{ model: "model-a", providerName: "Provider", calls: 1, cost: 0.5, input: 40, output: 10, cacheRead: 20 }] },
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
      { name: "Codex", models: [
        { model: "gpt-5", provider: "a", providerName: "Provider A", calls: 2, cost: 1.25, input: 100, output: 20, cacheRead: 30, cacheWrite: 10 },
        { model: "gpt-5", provider: "b", providerName: "Provider B", calls: 3, cost: 0.5, input: 200, output: 40 },
      ] },
      { name: "Other app", models: [
        { model: "gpt-5", provider: "c", calls: 1, cost: 0.25, input: 10, output: 5, cacheWrite: 5 },
        { model: "gpt-5-mini", provider: "a", calls: 1, cost: 0.1, input: 5 },
      ] },
    ],
  });
  assert.deepEqual(summary.models, [
    { name: "gpt-5", model: "gpt-5", calls: 6, cost: 2, tokens: 420 },
    { name: "gpt-5-mini", model: "gpt-5-mini", calls: 1, cost: 0.1, tokens: 5 },
  ]);
});

test("usage summaries tolerate missing and malformed optional records", () => {
  const summary = summarizeUsage({
    calls: "2", input: 10, output: 5, cacheRead: 3, cacheWrite: 2,
    currency: "CNY", rate: 7.2, moreAgents: 4,
    agents: [null, "invalid", { name: "Agent", models: [null, { model: "m", calls: 1, cost: 0.5 }] }],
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

test("saved module order retains user choices and restores newly available built-ins", () => {
  const result = resolveModules([
    { id: "trend", enabled: false, title: "花费趋势" },
    { id: "gone", enabled: true, title: "Removed" },
    { id: "cost", enabled: true },
  ]);
  assert.deepEqual(result.modules.slice(0, 2).map(({ id }) => id), ["trend", "cost"]);
  assert.equal(result.modules[0].title, "花费趋势");
  assert.equal(result.modules[0].enabled, false);
  assert.ok(result.modules.some(({ id }) => id === "barcode"));
  assert.deepEqual(result.unknownIds, ["gone"]);
});

test("malformed saved module settings fall back to the current built-ins", () => {
  const result = resolveModules([null, { id: 8 }, { id: "note", enabled: false }]);
  assert.equal(result.modules.length, MODULES.length);
  assert.equal(result.modules.find(({ id }) => id === "note").enabled, false);
});

test("custom receipt modules accept registered sources and preserve order and saved visibility", () => {
  const sources = normalizeExtensions([
    { id: "billing", load: async () => ({ invoices: 3 }) },
    { id: "invalid source!", load: () => ({}) },
    { id: "billing", modules: [{ id: "invoices", source: "billing", field: "invoices", label: "发票", format: "number" }] },
    { id: "missing", modules: [{ id: "unsafe", source: "remote", field: "message" }] },
  ]);
  const resolved = resolveModules([{ id: "extension-invoices", enabled: true, title: "账单份数" }], sources.modules);

  assert.deepEqual(sources.modules.map(({ id }) => id), ["extension-invoices"]);
  assert.equal(sources.sources.has("billing"), true);
  assert.equal(resolved.modules[0].title, "账单份数");
  assert.equal(resolved.modules[0].enabled, true);
  assert.equal(resolved.modules[0].source, "billing");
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
