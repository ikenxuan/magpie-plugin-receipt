import type { DaySummary } from "./core.ts";

export type TrendBucket = {
  start: string;
  end: string;
  cost: number;
  calls: number;
  unit: TrendUnit;
};

type TrendUnit = "day" | "week" | "month" | "quarter" | "year";

const DAY_MS = 86_400_000;
const CHART_WIDTH = 624;
const PLOT_TOP = 12;
const PLOT_BOTTOM = 136;

function parseDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? parsed : null;
}

function addDays(value: string, amount: number): string {
  const parsed = parseDate(value);
  if (!parsed) return value;
  parsed.setUTCDate(parsed.getUTCDate() + amount);
  return parsed.toISOString().slice(0, 10);
}

function formatDate(value: string, unit: TrendUnit): string {
  if (unit === "year") return value.slice(0, 4);
  if (unit === "quarter") return `${value.slice(0, 4)} Q${Math.floor((Number(value.slice(5, 7)) - 1) / 3) + 1}`;
  if (unit === "month") return value.slice(0, 7).replace("-", "/");
  return value.slice(5).replace("-", "/");
}

function weekStart(value: string): string {
  const parsed = parseDate(value);
  if (!parsed) return value;
  const mondayOffset = (parsed.getUTCDay() + 6) % 7;
  parsed.setUTCDate(parsed.getUTCDate() - mondayOffset);
  return parsed.toISOString().slice(0, 10);
}

function bucketStart(value: string, unit: TrendUnit): string {
  if (unit === "day") return value;
  if (unit === "week") return weekStart(value);
  const parsed = parseDate(value);
  if (!parsed) return value;
  const year = parsed.getUTCFullYear();
  if (unit === "year") return `${year}-01-01`;
  if (unit === "month") return `${value.slice(0, 7)}-01`;
  const quarterMonth = Math.floor(parsed.getUTCMonth() / 3) * 3 + 1;
  return `${year}-${String(quarterMonth).padStart(2, "0")}-01`;
}

function nextBucket(value: string, unit: TrendUnit): string {
  const parsed = parseDate(value);
  if (!parsed) return value;
  if (unit === "day") parsed.setUTCDate(parsed.getUTCDate() + 1);
  else if (unit === "week") parsed.setUTCDate(parsed.getUTCDate() + 7);
  else if (unit === "month") parsed.setUTCMonth(parsed.getUTCMonth() + 1);
  else if (unit === "quarter") parsed.setUTCMonth(parsed.getUTCMonth() + 3);
  else parsed.setUTCFullYear(parsed.getUTCFullYear() + 1);
  return parsed.toISOString().slice(0, 10);
}

function chooseUnit(spanDays: number): "day" | "week" | "month" | "quarter" | "year" {
  if (spanDays <= 45) return "day";
  if (spanDays <= 370) return "week";
  if (spanDays <= 5_480) return "month";
  if (spanDays <= 43_800) return "quarter";
  return "year";
}

export function aggregateTrend(days: DaySummary[], rangeStart = "", rangeEnd = ""): TrendBucket[] {
  const normalized = new Map<string, DaySummary>();
  for (const point of days) {
    if (!parseDate(point.date)) continue;
    const current = normalized.get(point.date);
    normalized.set(point.date, {
      date: point.date,
      cost: (current?.cost ?? 0) + Math.max(0, Number(point.cost) || 0),
      calls: (current?.calls ?? 0) + Math.max(0, Number(point.calls) || 0),
      tokens: (current?.tokens ?? 0) + Math.max(0, Number(point.tokens) || 0),
    });
  }
  const ordered = [...normalized.values()].sort((first, second) => first.date.localeCompare(second.date));
  if (!ordered.length) return [];

  const validRangeStart = parseDate(rangeStart)?.toISOString().slice(0, 10);
  const validRangeEnd = parseDate(rangeEnd)?.toISOString().slice(0, 10);
  const start = validRangeStart && validRangeStart !== "all" ? validRangeStart : ordered[0].date;
  const end = validRangeEnd && validRangeEnd >= start ? validRangeEnd : ordered.at(-1)!.date;
  const spanDays = Math.floor((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1;
  const unit = chooseUnit(spanDays);
  const buckets = new Map<string, TrendBucket>();
  let intervalStart = bucketStart(start, unit);
  while (intervalStart <= end) {
    const intervalEnd = addDays(nextBucket(intervalStart, unit), -1);
    const clippedStart = intervalStart < start ? start : intervalStart;
    const clippedEnd = intervalEnd > end ? end : intervalEnd;
    buckets.set(intervalStart, { start: clippedStart, end: clippedEnd, cost: 0, calls: 0, unit });
    intervalStart = nextBucket(intervalStart, unit);
  }

  for (const point of ordered) {
    if (point.date < start || point.date > end) continue;
    const key = bucketStart(point.date, unit);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.cost += point.cost;
      bucket.calls += point.calls;
    }
  }
  return [...buckets.values()];
}

function selectedTicks(length: number): Set<number> {
  const count = Math.min(length, 7);
  return new Set(Array.from({ length: count }, (_, index) => (
    count <= 1 ? 0 : Math.round(index * (length - 1) / (count - 1))
  )));
}

export function renderTrendChart(points: TrendBucket[], label: string, formatMoney: (amount: number) => string): string {
  const description = points.length
    ? `${label}. ${points.length} 个时间段，从 ${points[0].start} 到 ${points.at(-1)!.end}。费用最高的时间段是 ${points.reduce((largest, point) => point.cost > largest.cost ? point : largest).start}，${formatMoney(Math.max(...points.map((point) => point.cost)))}。`
    : `${label}暂无可用数据。`;
  if (!points.length) return `<p class="trend-empty">所选区间没有逐日用量记录。</p>`;

  const firstPoint = points[0]!;
  const lastPoint = points.at(-1)!;
  const interval = points.length === 1
    ? formatDate(firstPoint.start, firstPoint.unit)
    : `${formatDate(firstPoint.start, firstPoint.unit)} 至 ${formatDate(lastPoint.start, lastPoint.unit)}`;
  const periodName: Record<TrendUnit, string> = {
    day: "日",
    week: "周",
    month: "个月",
    quarter: "季度",
    year: "年",
  };
  const periodSummary = `${interval} · 共 ${points.length} ${periodName[firstPoint.unit]}`;

  const maxCost = Math.max(...points.map((point) => point.cost), 0);
  const tickIndexes = selectedTicks(points.length);
  const slotWidth = CHART_WIDTH / points.length;
  const barWidth = Math.min(28, slotWidth * 0.64);
  const scale = PLOT_BOTTOM - PLOT_TOP;
  const bars = points.map((point, index) => {
    const height = maxCost > 0 ? Math.max(1, point.cost / maxCost * scale) : 1;
    const x = index * slotWidth + (slotWidth - barWidth) / 2;
    const y = PLOT_BOTTOM - height;
    const interval = point.start === point.end ? point.start : `${point.start} 至 ${point.end}`;
    const title = `${interval} · ${formatMoney(point.cost)} · ${point.calls} 次调用`;
    return `<g class="trend-mark"><rect class="trend-bar" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${height.toFixed(2)}" rx="2"><title>${title}</title></rect>${tickIndexes.has(index) ? `<text class="trend-label" x="${(index * slotWidth + slotWidth / 2).toFixed(2)}" y="165" text-anchor="middle">${formatDate(point.start, point.unit)}</text>` : ""}</g>`;
  }).join("");
  const labelSafe = label.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const descriptionSafe = description.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return `<figure class="trend-chart-card"><svg class="trend-chart" viewBox="0 0 ${CHART_WIDTH} 184" role="img" aria-label="${labelSafe}"><title>${labelSafe}</title><desc>${descriptionSafe}</desc><line class="trend-axis" x1="0" y1="${PLOT_BOTTOM}" x2="${CHART_WIDTH}" y2="${PLOT_BOTTOM}"/>${bars}</svg><figcaption class="trend-caption"><span class="trend-period">${periodSummary}</span><span class="trend-caption-hint">悬停柱体查看费用与调用数</span></figcaption></figure>`;
}

export function createTrendChart(days: DaySummary[], rangeStart: string, rangeEnd: string, label: string, formatMoney: (amount: number) => string): string {
  return renderTrendChart(aggregateTrend(days, rangeStart, rangeEnd), label, formatMoney);
}
