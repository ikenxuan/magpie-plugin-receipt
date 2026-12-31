import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_OPTIONS, RECEIPT_LAYOUTS, summarizeUsage } from "../web/domain/core.ts";
import { heatmapYearStart, usageHeatmap } from "../web/domain/heatmap.ts";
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

test("the first monthly or all-history visit adds one heatmap without breaking layout groups", () => {
  const original = resolveModules(DEFAULT_OPTIONS.modules).modules;
  assert.equal(initializePeriodModules(original, "week"), original);
  const modules = initializePeriodModules(original, "all");
  assert.deepEqual(initializePeriodModules(original, "month"), modules);
  assert.equal(initializePeriodModules(modules, "all"), modules);
  assert.equal(initializePeriodModules(modules, "month"), modules);
  assert.equal(modulesForPeriod(modules, "month"), modules);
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
  for (const period of ["day", "24h", "week", "range"] as const) {
    assert.deepEqual(modulesForPeriod(modules, period), original);
  }
});

test("a removed heatmap stays in both libraries, retaining its title and DIY choices", () => {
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
  assert.equal(initializePeriodModules(restored.modules, "month"), restored.modules);
  assert.equal(restored.modules.find(({ id }) => id === "heatmap")?.enabled, false);
  const added = setModuleEnabled(restored.modules, "heatmap", true);
  assert.deepEqual(
    added.find(({ id }) => id === "heatmap"),
    customized[3],
  );
  assert.deepEqual(ids(added).slice(3, 5), ["heatmap", "models"]);
});

test("weeks run left to right with Sunday first, including leap days and merged duplicates", () => {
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
  assert.equal(data.metric, "tokens");
  assert.equal(data.peak, 1_000_000_000);
  assert.equal(data.peakDate, "2024-02-29");
  assert.equal(data.activeDays, 4);
  assert.equal(data.years.length, 1);
  const calendar = data.years[0];
  assert.equal(calendar.from, "2023-03-01");
  assert.equal(calendar.days.length, 366);
  const sunday = calendar.days.findIndex(({ date }) => date === "2023-12-31");
  assert.deepEqual(
    calendar.days
      .slice(sunday, sunday + 4)
      .map(({ week, weekday, level }) => [week, weekday, level]),
    [
      [44, 0, 1],
      [44, 1, 0],
      [44, 2, 2],
      [44, 3, 3],
    ],
  );
  assert.deepEqual(calendar.days[sunday + 7], {
    date: "2024-01-07",
    week: 45,
    weekday: 0,
    level: 0,
  });
  assert.deepEqual(calendar.days.at(-1), { date: "2024-02-29", week: 52, weekday: 4, level: 4 });
});

test("year windows meet without gaps or overlaps and share a scale across empty years", () => {
  assert.equal(heatmapYearStart("2024-02-29"), "2023-03-01");
  assert.equal(heatmapYearStart("2025-02-28"), "2024-02-29");
  const { days } = summarizeUsage({
    days: [
      { date: "2022-02-28", tokens: 1 },
      { date: "2024-02-28", tokens: 20 },
      { date: "2024-02-29", tokens: 20 },
      { date: "2025-02-28", tokens: 30 },
    ],
  });
  const { years } = usageHeatmap(days, "all", "2025-02-28");
  assert.deepEqual(
    years.map(({ from, to }) => [from, to]),
    [
      ["2021-03-01", "2022-02-28"],
      ["2022-03-01", "2023-02-28"],
      ["2023-03-01", "2024-02-28"],
      ["2024-02-29", "2025-02-28"],
    ],
  );
  assert.ok(years[1].days.every(({ level }) => level === 0));
  assert.equal(years[2].days.at(-1)?.level, years[3].days[0].level);
  assert.equal(years[3].days.at(-1)?.level, 4);
  const dates = years.flatMap((year) => year.days.map(({ date }) => date));
  assert.equal(new Set(dates).size, 365 * 4 + 1);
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
  assert.equal(data.peak, 50);
  assert.equal(data.activeDays, 2);
  assert.deepEqual(
    data.years[0].days.slice(-3).map(({ level }) => level),
    [4, 0, 4],
  );
});

test("an empty year keeps neutral cells for every date, including a short last week", () => {
  const empty = summarizeUsage({
    days: [
      { date: "2026-01-02", tokens: 0 },
      { date: "2026-02-29", calls: 99 },
    ],
  });
  for (const days of [[], empty.days]) {
    const data = usageHeatmap(days, "all", "2026-06-17");
    assert.equal(data.activeDays, 0);
    assert.equal(data.peakDate, "");
    assert.equal(data.years.length, 1);
    const calendar = data.years[0];
    assert.equal(calendar.days.length, 365);
    assert.ok(calendar.days.every(({ level }) => level === 0));
    assert.equal(calendar.days[0].date, "2025-06-18");
    assert.equal(calendar.days.at(-1)?.date, "2026-06-17");
  }
  const leap = usageHeatmap([], "all", "2028-12-31").years[0];
  assert.equal(leap.days.length, 366);
  assert.equal(leap.days.at(-1)?.week, 53);
});

test("call-only data and widely separated dates do not invent usage", () => {
  const { days } = summarizeUsage({
    days: [
      { date: "2026-12-31", calls: 1 },
      { date: "2026-12-31", calls: 2 },
    ],
  });
  const data = usageHeatmap(days, "all", "2026-12-31");
  assert.equal(data.metric, "calls");
  assert.equal(data.peak, 3);
  assert.equal(data.years[0].days.at(-1)?.level, 4);
  const sparse = usageHeatmap([...days, { ...days[0], date: "1900-01-01" }], "all", "9999-12-31");
  assert.deepEqual(
    sparse.years.map(({ year }) => year),
    ["1900", "2026", "9999"],
  );
});

test("the heatmap prints sparse month and weekday labels and combines the summary with its scale", () => {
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
  assert.deepEqual(
    [...markup.matchAll(/<text\b[^>]*>([^<]+)<\/text>/g)].map((match) => match[1]),
    ["2024.01", "04", "07", "10", "2024.12", "一", "三", "五"],
  );
  const printed = markup.replace(/<[^>]+>/g, "");
  assert.equal(printed.match(/701 tokens/g)?.length, 1);
  assert.doesNotMatch(printed, /单日峰值|DAILY TOKENS|每日 Token 用量|2024-03-26/);
  assert.match(markup, /data-heatmap-level="4" fill="var\(--receipt-accent\)"/);
  assert.equal(markup.match(/data-heatmap-level=/g)?.length, 2);
  assert.equal(markup.match(/h14v14h-14Z/g)?.length, 366);
  const partial = render(true, true, "2023-12-31", "2024-03-26");
  assert.match(partial, /2023-03-27 至 2024-03-26，活跃 1 天/);
  const empty = render(true, true, "all", "2024-03-25");
  assert.match(empty, /活跃 0 天/);
  assert.match(empty, /data-heatmap-level="0"/);
  assert.doesNotMatch(empty, /峰值|暂无每日用量记录|data-heatmap-level="[1-4]"/);
  assert.doesNotMatch(render(false, false), /单日峰值|<figcaption/);
  assert.doesNotMatch(render(false, true), /单日峰值|活跃 <strong/);
  assert.match(render(true, false), />峰值<span/);
});
