import type { DaySummary, ReceiptModule } from "../domain/core.ts";
import { DAY_MS } from "../domain/period.ts";
import { moduleLayoutStyle, moduleTextStyle } from "./module-style.ts";

type CalendarUnit = "day" | "week" | "month" | "quarter" | "year";
export type TrendUnit = "hour" | CalendarUnit;
export type TrendBucket = {
  start: string;
  end: string;
  cost: number;
  calls: number;
  unit: TrendUnit;
};
export type TrendChartProps = {
  module?: ReceiptModule;
  points: TrendBucket[];
  label: string;
  formatMoney: (amount: number) => string;
  showCaption?: boolean;
};

const CHART_WIDTH = 624;
const PLOT_TOP = 12;
const PLOT_BOTTOM = 136;

export function parseDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    ? parsed
    : null;
}

function addDays(value: string, amount: number): string {
  const parsed = parseDate(value);
  if (!parsed) return value;
  parsed.setUTCDate(parsed.getUTCDate() + amount);
  return parsed.toISOString().slice(0, 10);
}

function formatDate(value: string, unit: TrendUnit): string {
  if (unit === "hour") return value.slice(11, 16);
  if (unit === "year") return value.slice(0, 4);
  if (unit === "quarter")
    return `${value.slice(0, 4)} Q${Math.floor((Number(value.slice(5, 7)) - 1) / 3) + 1}`;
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

function bucketStart(value: string, unit: CalendarUnit): string {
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

function nextBucket(value: string, unit: CalendarUnit): string {
  const parsed = parseDate(value);
  if (!parsed) return value;
  if (unit === "day") parsed.setUTCDate(parsed.getUTCDate() + 1);
  else if (unit === "week") parsed.setUTCDate(parsed.getUTCDate() + 7);
  else if (unit === "month") parsed.setUTCMonth(parsed.getUTCMonth() + 1);
  else if (unit === "quarter") parsed.setUTCMonth(parsed.getUTCMonth() + 3);
  else parsed.setUTCFullYear(parsed.getUTCFullYear() + 1);
  return parsed.toISOString().slice(0, 10);
}

function chooseUnit(spanDays: number): CalendarUnit {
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

  const ordered = [...normalized.values()].sort((first, second) =>
    first.date.localeCompare(second.date),
  );
  if (!ordered.length) return [];

  const validRangeStart = parseDate(rangeStart)?.toISOString().slice(0, 10);
  const validRangeEnd = parseDate(rangeEnd)?.toISOString().slice(0, 10);
  const start = validRangeStart || ordered[0].date;
  const end = validRangeEnd && validRangeEnd >= start ? validRangeEnd : ordered.at(-1)!.date;
  const spanDays =
    Math.floor((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1;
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
    const bucket = buckets.get(bucketStart(point.date, unit));
    if (bucket) {
      bucket.cost += point.cost;
      bucket.calls += point.calls;
    }
  }
  return [...buckets.values()];
}

function trendTicks(points: TrendBucket[], fontSize: number) {
  const slot = CHART_WIDTH / points.length;
  const ticks = new Map<number, { label: string; width: number; center: number }>();
  for (let count = Math.min(points.length, 7); count > 0; count--) {
    ticks.clear();
    const step = (points.length - 1) / Math.max(1, count - 1);
    let edge = 0;
    for (let position = 0; position < count; position++) {
      const index = Math.round(position * step);
      const point = points[index];
      const label = formatDate(point.start, point.unit);
      const width = label.length * fontSize * 0.6;
      const inset = width / 2 + 3;
      const center = Math.max(inset, Math.min(CHART_WIDTH - inset, (index + 0.5) * slot));
      if (center - width / 2 < edge) break;
      ticks.set(index, { label, width, center });
      edge = center + width / 2 + 6;
    }
    if (ticks.size === count) break;
  }
  return ticks;
}

export default function TrendChart({
  points,
  label,
  formatMoney,
  module,
  showCaption = true,
}: TrendChartProps) {
  const textStyle = module && moduleTextStyle(module);
  if (!points.length) {
    return (
      <p
        className="trend-empty m-0 p-3 text-center text-[22px] text-(--receipt-muted) [font-family:var(--receipt-font-body)]"
        style={textStyle}
      >
        所选区间没有用量记录。
      </p>
    );
  }

  const firstPoint = points[0]!;
  const lastPoint = points.at(-1)!;
  const firstDate = formatDate(firstPoint.start, firstPoint.unit);
  const lastDate = formatDate(lastPoint.start, lastPoint.unit);
  const interval = points.length === 1 ? firstDate : `${firstDate} 至 ${lastDate}`;
  const periodName: Record<CalendarUnit, string> = {
    day: "日",
    week: "周",
    month: "个月",
    quarter: "季度",
    year: "年",
  };
  const periodSummary =
    firstPoint.unit === "hour"
      ? "近 24 小时 · 按小时统计"
      : `${interval} · 共 ${points.length} ${periodName[firstPoint.unit]}`;
  const largest = points.reduce((current, point) => (point.cost > current.cost ? point : current));
  const description = `${label}。共 ${points.length} 个时间段，从 ${firstPoint.start} 到 ${lastPoint.end}。最高费用 ${formatMoney(largest.cost)}，始于 ${largest.start}。`;
  const maxCost = largest.cost;
  const fontSize = Number(textStyle?.fontSize) || 15;
  const chartHeight = PLOT_BOTTOM + 18 + fontSize * 2;
  const tickByIndex = trendTicks(points, fontSize);
  const slotWidth = CHART_WIDTH / points.length;
  const barWidth = Math.min(28, slotWidth * 0.64);
  const plotHeight = PLOT_BOTTOM - PLOT_TOP;

  return (
    <figure className="trend-chart-figure m-0 min-w-0">
      <svg
        className="trend-chart block h-auto w-full overflow-hidden [&_.trend-bar]:transition-colors [&_.trend-bar]:duration-150 [&_.trend-bar:hover]:fill-(--receipt-accent) motion-reduce:[&_.trend-bar]:transition-none"
        viewBox={`0 0 ${CHART_WIDTH} ${chartHeight}`}
        role="img"
        aria-label={`${label}，${periodSummary}，最高费用 ${formatMoney(largest.cost)}`}
      >
        <title>{label}</title>
        <desc>{description}</desc>
        <line
          x1="0"
          y1={PLOT_BOTTOM}
          x2={CHART_WIDTH}
          y2={PLOT_BOTTOM}
          stroke="color-mix(in srgb, var(--receipt-ink) 22%, transparent)"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        {points.map((point, index) => {
          const height = maxCost > 0 ? Math.max(1, (point.cost / maxCost) * plotHeight) : 1;
          const barLeft = index * slotWidth + (slotWidth - barWidth) / 2;
          const barTop = PLOT_BOTTOM - height;
          const tick = tickByIndex.get(index);
          const dateRange =
            point.start === point.end ? point.start : `${point.start} 至 ${point.end}`;
          return (
            <g className="trend-mark" key={`${point.start}-${index}`}>
              <rect
                className="trend-bar"
                x={barLeft.toFixed(2)}
                y={barTop.toFixed(2)}
                width={barWidth.toFixed(2)}
                height={height.toFixed(2)}
                rx="2"
                fill={
                  point === lastPoint
                    ? "var(--receipt-accent)"
                    : "color-mix(in srgb, var(--receipt-accent) 67%, var(--receipt-paper))"
                }
              >
                <title>{`${dateRange} · ${formatMoney(point.cost)} · ${point.calls} 次调用`}</title>
              </rect>
              {tick && (
                <text
                  className="trend-label"
                  x={tick.center.toFixed(2)}
                  y={PLOT_BOTTOM + 14 + fontSize}
                  textAnchor="middle"
                  textLength={tick.width.toFixed(2)}
                  lengthAdjust="spacingAndGlyphs"
                  fontFamily="var(--receipt-font-values)"
                  fontSize={fontSize}
                  fontWeight={textStyle?.fontWeight}
                  fill="var(--receipt-muted)"
                >
                  {tick.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {showCaption && (
        <figcaption
          className="trend-caption mt-1 flex flex-wrap justify-center gap-x-3.5 gap-y-1 text-center text-[16px] text-(--receipt-muted) [font-family:var(--receipt-font-body)] [overflow-wrap:anywhere]"
          style={{ ...moduleLayoutStyle(module, "flex"), ...textStyle }}
        >
          <span
            className="trend-period font-semibold text-(--receipt-ink) tabular-nums"
            style={textStyle}
          >
            {periodSummary}
          </span>
          <span className="trend-caption-hint">图表数据包含各期费用和调用数</span>
        </figcaption>
      )}
    </figure>
  );
}
