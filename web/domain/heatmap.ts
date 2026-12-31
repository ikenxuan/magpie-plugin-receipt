import { parseDate } from "./period.ts";
import { dailyTotals, type DaySummary } from "./usage.ts";

export type HeatmapYear = {
  year: string;
  months: { month: number; days: { day: number; level: number }[] }[];
};

export function usageHeatmap(days: DaySummary[], from: string, to: string) {
  const start = parseDate(from) ? from : "";
  const end = parseDate(to) ? to : "";
  const records = dailyTotals(days).filter(
    ({ date }) => (!start || date >= start) && (!end || date <= end),
  );
  const metric = records.some(({ tokens }) => tokens > 0) ? "tokens" : "calls";
  const active = records.filter((point) => point[metric] > 0);
  if (!active.length) return null;

  const amounts = active.map((point) => point[metric]).sort((left, right) => left - right);
  const peak = amounts.at(-1)!;
  const peakDate = active.find((point) => point[metric] === peak)!.date;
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

  const first = start || records[0].date;
  const last = end || records.at(-1)!.date;
  const firstYear = Number(first.slice(0, 4));
  const lastYear = Number(last.slice(0, 4));
  const years: HeatmapYear[] = [];
  const reportedYears = new Set(records.map(({ date }) => date.slice(0, 4)));
  for (let index = firstYear; index <= lastYear; index++) {
    const year = String(index).padStart(4, "0");
    if (lastYear - firstYear > 20 && !reportedYears.has(year)) continue;
    const months: HeatmapYear["months"] = [];
    for (let month = 1; month <= 12; month++) {
      const prefix = `${year}-${String(month).padStart(2, "0")}`;
      if (prefix < first.slice(0, 7) || prefix > last.slice(0, 7)) continue;
      const calendar = new Date(`${prefix}-01T00:00:00Z`);
      calendar.setUTCMonth(month, 0);
      const cells = [];
      for (let day = 1; day <= calendar.getUTCDate(); day++) {
        const date = `${prefix}-${String(day).padStart(2, "0")}`;
        if (date >= first && date <= last) cells.push({ day, level: levels.get(date) ?? 0 });
      }
      months.push({ month, days: cells });
    }
    years.push({ year, months });
  }
  return { years, metric, activeDays: active.length, peak, peakDate };
}
