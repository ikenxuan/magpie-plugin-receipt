export const DEFAULT_RECEIPT_TITLE = "今日账单";

export const QUICK_PERIODS = ["day", "week", "month", "all"] as const;
export type QuickPeriod = (typeof QUICK_PERIODS)[number];
export type UsageSelection = {
  period: QuickPeriod | "range";
  date?: string;
  from?: string;
  to?: string;
};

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
): { from: string; date: string } {
  switch (selection.period) {
    case "day": {
      if (!selection.date) return { from: "", date: "" };
      const date = selection.date;
      return { from: date, date };
    }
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
