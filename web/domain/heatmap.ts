import { DAY_MS, parseDate, shiftDate } from "./period.ts";
import { dailyTotals, type DaySummary } from "./usage.ts";

export type HeatmapYear = {
  year: string;
  from: string;
  to: string;
  days: { date: string; week: number; weekday: number; level: number }[];
};

function anniversary(end: string, year: number) {
  const prefix = String(year).padStart(4, "0");
  const date = prefix + end.slice(4);
  return parseDate(date) ? date : `${prefix}-02-28`;
}

export function heatmapYearStart(end: string, year = Number(end.slice(0, 4))) {
  return year === 0 ? "0000-01-01" : shiftDate(anniversary(end, year - 1), 1);
}

function calendar(end: string, year: number, levels: Map<string, number>): HeatmapYear {
  const from = heatmapYearStart(end, year);
  const to = anniversary(end, year);
  const first = parseDate(from)!;
  const length = (Date.parse(to) - first.getTime()) / DAY_MS + 1;
  const days = Array.from({ length }, (_, index) => {
    const offset = first.getUTCDay() + index;
    const date = new Date(first.getTime() + index * DAY_MS).toISOString().slice(0, 10);
    return {
      date,
      week: Math.floor(offset / 7),
      weekday: offset % 7,
      level: levels.get(date) ?? 0,
    };
  });
  return { year: to.slice(0, 4), from, to, days };
}

export function usageHeatmap(days: DaySummary[], from: string, to: string) {
  const start = parseDate(from) ? from : "";
  const totals = dailyTotals(days);
  const end = parseDate(to) ? to : (totals.at(-1)?.date ?? new Date().toISOString().slice(0, 10));
  const records = totals.filter(({ date }) => date >= start && date <= end);
  const metric = records.some(({ tokens }) => tokens > 0) ? "tokens" : "calls";
  const active = records.filter((point) => point[metric] > 0);

  const amounts = active.map((point) => point[metric]).sort((left, right) => left - right);
  const peak = amounts.at(-1) ?? 0;
  const peakDate = active.find((point) => point[metric] === peak)?.date ?? "";
  const quartiles = [0.25, 0.5, 0.75].map(
    (ratio) => amounts[Math.ceil(amounts.length * ratio) - 1],
  );
  const levels = new Map<string, number>();
  for (const point of active) {
    const value = point[metric];
    levels.set(
      point.date,
      value === peak ? 4 : 1 + quartiles.filter((limit) => value > limit).length,
    );
  }

  const lastYear = Number(end.slice(0, 4));
  const windowYear = (date: string) =>
    Number(date.slice(0, 4)) + (date.slice(5) > end.slice(5) ? 1 : 0);
  const firstYear = windowYear(active[0]?.date ?? end);
  const years: HeatmapYear[] = [];
  if (lastYear - firstYear > 20) {
    const reported = new Set(active.map(({ date }) => windowYear(date)));
    for (const year of reported.add(lastYear)) years.push(calendar(end, year, levels));
  } else {
    for (let year = firstYear; year <= lastYear; year++) years.push(calendar(end, year, levels));
  }
  return { years, metric, activeDays: active.length, peak, peakDate };
}
