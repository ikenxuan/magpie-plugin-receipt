import type { ReceiptOptions, UsageSelection, UsageSummary } from "../domain/core.ts";
import { parseDate } from "./trend.tsx";

const countFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const percentFormat = new Intl.NumberFormat("zh-CN", {
  style: "percent",
  maximumFractionDigits: 2,
});
export const count = (value: number) => countFormat.format(value);
export const percent = (value: number) => percentFormat.format(value);

const tokenUnits = [
  { id: "billions", divisor: 1_000_000_000, suffix: "B" },
  { id: "millions", divisor: 1_000_000, suffix: "M" },
  { id: "thousands", divisor: 1_000, suffix: "K" },
];

export function formatTokens(value: number, options: ReceiptOptions): string {
  const amount = Math.max(0, value || 0);
  const format = options.tokenFormat || "grouped";
  const unit = options.tokenUnit || "auto";
  const selected =
    unit === "auto" && format !== "grouped"
      ? tokenUnits.find(({ divisor }) => amount >= divisor)
      : tokenUnits.find(({ id }) => id === unit);
  if (!selected) return `${count(amount)}${format === "full" ? " tokens" : ""}`;
  const scaled = amount / selected.divisor;
  const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  const text = scaled.toLocaleString("en-US", { maximumFractionDigits: digits });
  return format === "full" ? `${text} ${selected.suffix} tokens` : `${text}${selected.suffix}`;
}

export function moneyParts(usd: number, options: ReceiptOptions, summary: UsageSummary | null) {
  const target = options.currency === "auto" ? summary?.currency : options.currency;
  const rate = target === "CNY" && summary && summary.rate > 0 ? summary.rate : null;
  const amount = Math.max(0, usd || 0) * (rate ?? 1);
  const [whole, fraction] = amount.toFixed(options.decimals).split(".");
  const integer = count(Number(whole));
  const decimal = fraction ? `.${fraction}` : "";
  const symbol = rate ? "¥" : "$";
  return {
    target,
    rate,
    integer,
    decimal,
    symbol,
    nonzero: whole !== "0" || /[1-9]/.test(decimal),
  };
}

export function formatMoney(
  usd: number,
  options: ReceiptOptions,
  summary: UsageSummary | null,
): string {
  const { symbol, integer, decimal } = moneyParts(usd, options, summary);
  return `${symbol}${integer}${decimal}`;
}

export function paidRows<T extends { cost: number }>(
  rows: T[],
  options: ReceiptOptions,
  summary: UsageSummary,
  more = 0,
  total = 0,
) {
  const paid = rows.filter(({ cost }) => moneyParts(cost, options, summary).nonzero);
  const items = paid.slice(0, 12);
  const hidden = paid.slice(items.length);
  const sum = (entries: T[]) => entries.reduce((value, entry) => value + entry.cost, 0);
  const missingCost = more > 0 ? Math.max(0, total - sum(rows)) : 0;
  const remaining = hidden.length + more;
  const remainder = sum(hidden) + missingCost;
  const amount = moneyParts(remainder, options, summary).nonzero
    ? formatMoney(remainder, options, summary)
    : "";
  return { items, remaining, amount };
}

export function periodText(summary: UsageSummary, selection: UsageSelection): string {
  const allHistory = selection.period === "all" || summary.from === "all";
  const start =
    allHistory && !parseDate(summary.from)
      ? summary.days
          .map(({ date }) => date)
          .filter((date) => parseDate(date))
          .sort()[0]
      : summary.from;
  const end = summary.date || summary.today;
  const timestamp = (date: string, side: "start" | "end") => {
    if (!parseDate(date)) return date || "—";
    if (side === "start") return `${date} 00:00:00`;
    if (date !== summary.today) return `${date} 23:59:59`;
    let time = "00:00:00";
    try {
      time = new Intl.DateTimeFormat("en-GB", {
        timeZone: summary.zone || undefined,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).format(new Date(summary.capturedAt));
    } catch {
      time = new Date(summary.capturedAt).toLocaleTimeString("en-GB", { hour12: false });
    }
    return `${date} ${time}`;
  };
  const range = `${timestamp(start || "", "start")} — ${timestamp(end, "end")}`;
  return allHistory
    ? start
      ? `全部历史 · ${range}`
      : `全部历史 · 至 ${timestamp(end, "end")}`
    : range;
}
