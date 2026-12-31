import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_OPTIONS, RECEIPT_LAYOUTS, summarizeUsage } from "../web/domain/core.ts";
import { usageHeatmap } from "../web/domain/heatmap.ts";
import {
  initializePeriodModules,
  modulesForPeriod,
  moveModule,
  resolveModules,
  setModuleEnabled,
  updateModuleConfiguration,
  type ReceiptModule,
} from "../web/domain/modules.ts";
import { receiptBands } from "../web/receipt/layout/bands.ts";
import Receipt from "../web/receipt/receipt.tsx";

const ids = (modules: ReceiptModule[]) =>
  modules.filter(({ enabled }) => enabled).map(({ id }) => id);

test("only the first visit to all history adds a heatmap, without breaking layout groups", () => {
  const original = resolveModules(DEFAULT_OPTIONS.modules).modules;
  assert.equal(initializePeriodModules(original, "week"), original);
  const modules = initializePeriodModules(original, "all");
  assert.equal(initializePeriodModules(modules, "all"), modules);
  assert.deepEqual(ids(modules), [
    "cost",
    "calls",
    "tokens",
    "heatmap",
    "models",
    "providers",
    "barcode",
    "footer",
  ]);
  for (const layout of RECEIPT_LAYOUTS) {
    const bands = receiptBands(layout, modules);
    const heatmap = bands.find((band) => band.items[0].id === "heatmap");
    assert.equal(heatmap?.columns, 1, layout.id);
    assert.equal(heatmap?.items.length, 1, layout.id);
    assert.deepEqual(
      bands.filter((band) => band !== heatmap),
      receiptBands(layout, original),
      layout.id,
    );
  }
  for (const period of ["day", "24h", "week", "month", "range"] as const) {
    assert.deepEqual(modulesForPeriod(modules, period), original);
  }
});

test("a removed heatmap stays in the all-history library, retaining its title and DIY choices", () => {
  const customized = initializePeriodModules(DEFAULT_OPTIONS.modules, "all").map((item) =>
    item.id === "heatmap"
      ? updateModuleConfiguration(item, {
          title: "我的用量",
          appearance: { showHeatmapLegend: false, showHeatmapSummary: false, alignment: "right" },
        })
      : item,
  );
  const moved = moveModule(customized, "heatmap", -1);
  const updated = moveModule(moved, "tokens", -1, "week");
  assert.deepEqual(ids(updated).slice(0, 4), ["cost", "tokens", "heatmap", "calls"]);
  assert.deepEqual(initializePeriodModules(resolveModules(updated).modules, "all"), updated);
  const removed = setModuleEnabled(updated, "heatmap", false);
  const restored = resolveModules(removed);
  assert.deepEqual(restored.unknownIds, []);
  assert.equal(initializePeriodModules(restored.modules, "all"), restored.modules);
  assert.equal(restored.modules.find(({ id }) => id === "heatmap")?.enabled, false);
  const added = setModuleEnabled(restored.modules, "heatmap", true);
  assert.deepEqual(
    added.find(({ id }) => id === "heatmap"),
    customized[3],
  );
  assert.deepEqual(ids(added).slice(3, 5), ["heatmap", "models"]);
});

test("monthly calendar cells include leap days, aggregate duplicates and use one scale across years", () => {
  const { days } = summarizeUsage({
    days: [
      { date: "2024-02-29", tokens: 1_000_000_000 },
      { date: "2024-02-30", tokens: 2_000_000_000 },
      { date: "2023-12-31", tokens: 1 },
      { date: "2023-12-30", tokens: 2_000_000_000 },
      { date: "2024-01-02", tokens: 3 },
      { date: "2024-01-01", calls: 100 },
      { date: "2024-01-03", tokens: 5 },
      { date: "2024-01-02", tokens: 1 },
      { date: "2024-03-01", tokens: 2_000_000_000 },
    ],
  });
  const data = usageHeatmap(days, "2023-12-31", "2024-02-29");
  assert.ok(data);
  assert.equal(data.metric, "tokens");
  assert.equal(data.peak, 1_000_000_000);
  assert.equal(data.peakDate, "2024-02-29");
  assert.equal(data.activeDays, 4);
  const [december, january, february] = data.years.flatMap((year) => year.months);
  assert.deepEqual(december, { month: 12, days: [{ day: 31, level: 1 }] });
  assert.equal(january.days.length, 31);
  assert.deepEqual(
    january.days.slice(0, 3).map(({ level }) => level),
    [0, 2, 3],
  );
  assert.equal(february.days.length, 29);
  assert.deepEqual(february.days.at(-1), { day: 29, level: 4 });
});

test("daily token totals use split counters only when a total is missing", () => {
  const { days } = summarizeUsage({
    days: [
      { date: "2026-01-01", input: 30, output: 10, cacheRead: 6, cacheWrite: 4 },
      { date: "2026-01-02", tokens: 0, input: 99, calls: 3 },
      { date: "2026-01-03", tokens: 50, input: 45 },
    ],
  });
  const data = usageHeatmap(days, "all", "2026-01-03");
  assert.equal(data?.peak, 50);
  assert.equal(data?.activeDays, 2);
  assert.deepEqual(
    data?.years[0].months[0].days.map(({ level }) => level),
    [4, 0, 4],
  );
});

test("missing or zero days stay empty, call-only data and sparse dates do not invent usage", () => {
  assert.equal(usageHeatmap([], "all", ""), null);
  const empty = summarizeUsage({
    days: [
      { date: "2026-01-02", tokens: 0 },
      { date: "2026-02-29", calls: 99 },
    ],
  });
  assert.equal(usageHeatmap(empty.days, "all", ""), null);
  const { days } = summarizeUsage({
    days: [
      { date: "2026-12-31", calls: 1 },
      { date: "2026-12-31", calls: 2 },
    ],
  });
  const data = usageHeatmap(days, "all", "2026-12-31");
  assert.equal(data?.metric, "calls");
  assert.equal(data?.peak, 3);
  assert.deepEqual(data?.years[0].months, [{ month: 12, days: [{ day: 31, level: 4 }] }]);
  const sparse = usageHeatmap([...days, { ...days[0], date: "1900-01-01" }], "all", "9999-12-31");
  assert.deepEqual(
    sparse?.years.map(({ year }) => year),
    ["1900", "2026"],
  );
});

test("the heatmap uses a single label per full year and combines the summary with its scale", () => {
  const modules = initializePeriodModules(DEFAULT_OPTIONS.modules, "all").filter(
    ({ id }) => id === "heatmap",
  );
  const summary = summarizeUsage({
    date: "2024-12-31",
    from: "2024-01-01",
    days: [{ date: "2024-03-26", tokens: 701 }],
  });
  const render = (
    showHeatmapSummary: boolean,
    showHeatmapLegend: boolean,
    from = summary.from,
    date = summary.date,
  ) =>
    renderToStaticMarkup(
      createElement(Receipt, {
        selection: { period: "all" },
        options: {
          ...DEFAULT_OPTIONS,
          tokenFormat: "full",
          modules: modules.map((item) => ({
            ...item,
            appearance: { showHeatmapSummary, showHeatmapLegend },
          })),
        },
        summary: { ...summary, from, date },
      }),
    );
  const markup = render(true, true);
  assert.match(markup, /aria-label="每日 Token 用量，单日峰值 701 tokens · 2024-03-26"/);
  assert.equal(markup.match(/<text\b/g)?.length, 1);
  assert.match(markup, />2024<\/text>/);
  const printed = markup.replace(/<[^>]+>/g, "");
  assert.equal(printed.match(/701 tokens/g)?.length, 1);
  assert.doesNotMatch(printed, /单日峰值|DAILY TOKENS|每日 Token 用量|2024-03-26/);
  assert.match(markup, /data-heatmap-level="4" fill="var\(--receipt-accent\)"/);
  assert.equal(markup.match(/data-heatmap-level=/g)?.length, 2);
  assert.equal(markup.match(/h14v14h-14Z/g)?.length, 366);
  const partial = render(true, true, "2023-12-31", "2024-03-26");
  assert.deepEqual(
    [...partial.matchAll(/<text\b[^>]*>([^<]+)<\/text>/g)].map((match) => match[1]),
    ["2023", "12", "2024", "01–03"],
  );
  assert.match(partial, /2023 年，12 月 31 日至 12 月 31 日/);
  assert.match(partial, /2024 年，1 月 1 日至 3 月 26 日/);
  assert.doesNotMatch(render(false, false), /单日峰值|<figcaption/);
  assert.doesNotMatch(render(false, true), /单日峰值|活跃 <strong/);
  assert.match(render(true, false), />峰值<span/);
});
