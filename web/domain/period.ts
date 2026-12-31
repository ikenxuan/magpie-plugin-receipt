export const DEFAULT_RECEIPT_TITLE = "今日账单";

export const QUICK_PERIODS = ["day", "24h", "week", "month", "all"] as const;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;
export type QuickPeriod = (typeof QUICK_PERIODS)[number];
export type UsageSelection = {
  period: QuickPeriod | "range";
  date?: string;
  from?: string;
  to?: string;
};

export function parseDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    ? parsed
    : null;
}

export function receiptClock(zone: string): Intl.DateTimeFormat {
  const options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  };
  try {
    return new Intl.DateTimeFormat("sv-SE", { ...options, timeZone: zone || undefined });
  } catch {
    return new Intl.DateTimeFormat("sv-SE", options);
  }
}

export function shiftDate(date: string, amount: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export function normalizeDateRange(
  start: string,
  end: string,
  latest: string,
): { from: string; to: string } | null {
  const from = start <= end ? start : end;
  const to = start <= end ? end : start;
  return to <= latest ? { from, to } : null;
}

export function getPeriodRange(
  selection: UsageSelection,
  today: string,
): { from: string; date: string } | { period: "24h" } {
  switch (selection.period) {
    case "day": {
      if (!selection.date) return { from: "", date: "" };
      const date = selection.date;
      return { from: date, date };
    }
    case "24h":
      return { period: "24h" };
    case "week":
      return { from: shiftDate(today, -6), date: today };
    case "month":
      return { from: shiftDate(today, -29), date: today };
    case "all":
      return { from: "all", date: today };
    case "range":
      return { from: selection.from || "", date: selection.to || "" };
    default:
      throw new Error(`Unknown usage period: ${String(selection.period)}`);
  }
}

export function resolveReceiptTitle(
  value: unknown,
  selection: Partial<UsageSelection> = {},
  today = "",
): string {
  const configured = typeof value === "string" ? value.trim().slice(0, 40) : "";
  if (configured && configured !== DEFAULT_RECEIPT_TITLE) return configured;

  switch (selection.period) {
    case "day":
      return selection.date && selection.date !== today ? "当日账单" : "今日账单";
    case "24h":
      return "近 24 小时账单";
    case "week":
      return "近 7 日账单";
    case "month":
      return "近 30 日账单";
    case "all":
      return "全部账单";
    case "range":
      return "区间账单";
    default:
      return DEFAULT_RECEIPT_TITLE;
  }
}
