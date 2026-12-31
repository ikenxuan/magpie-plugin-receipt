import { useMemo } from "react";
import type { ReceiptModule, ReceiptOptions, UsageSummary } from "../../domain/core.ts";
import { usageHeatmap, type HeatmapYear } from "../../domain/heatmap.ts";
import { Section } from "../components.tsx";
import { count, formatTokens } from "../format.ts";
import { moduleLayoutStyle, moduleListStyle, moduleTextStyle } from "../module-style.ts";

const colors = [
  "color-mix(in srgb, var(--receipt-ink) 10%, var(--receipt-paper))",
  ...[32, 54, 77].map(
    (amount) => `color-mix(in srgb, var(--receipt-accent) ${amount}%, var(--receipt-paper))`,
  ),
  "var(--receipt-accent)",
];

const column = (day: number) => 80 + (day - 1) * 17 + Math.min(2, Math.floor((day - 1) / 10)) * 7;
const row = (month: number) => (month - 1) * 17 + Math.floor((month - 1) / 3) * 7;
const twoDigits = (value: number) => String(value).padStart(2, "0");

function YearGrid({ year, months }: HeatmapYear) {
  const first = months[0];
  const last = months.at(-1)!;
  const monthRange =
    first === last ? twoDigits(first.month) : `${twoDigits(first.month)}–${twoDigits(last.month)}`;
  const height = row(last.month) - row(first.month) + 14;
  const inset = Math.max(0, (46 - height) / 2);
  const paths = colors.map(() => "");
  let activeDays = 0;
  for (const month of months) {
    const top = row(month.month) - row(first.month) + inset;
    for (const { day, level } of month.days) {
      if (level) activeDays++;
      paths[level] += `M${column(day)} ${top}h14v14h-14Z`;
    }
  }
  return (
    <svg
      role="img"
      aria-label={`${year} 年，${first.month} 月 ${first.days[0].day} 日至 ${last.month} 月 ${last.days.at(-1)!.day} 日，活跃 ${activeDays} 天。每行一个月，按季度分组，每格一天。`}
      data-heatmap-year={year}
      className="block h-auto w-full"
      viewBox={`0 0 ${column(31) + 14} ${height + 2 * inset}`}
      fontFamily="var(--receipt-font-values)"
    >
      <text
        x="0"
        y="20"
        fontWeight="600"
        fontSize="25"
        fill="var(--receipt-ink)"
        textLength="60"
        lengthAdjust="spacingAndGlyphs"
      >
        {year}
      </text>
      {months.length < 12 && (
        <text
          x="0"
          y="43"
          fontSize="19"
          fill="var(--receipt-muted)"
          textLength={monthRange.length * 12}
          lengthAdjust="spacingAndGlyphs"
        >
          {monthRange}
        </text>
      )}
      {paths.map(
        (path, level) =>
          path && <path key={level} data-heatmap-level={level} fill={colors[level]} d={path} />,
      )}
    </svg>
  );
}

export default function UsageHeatmap({
  summary: { days, from, date, today },
  options,
  module,
}: {
  summary: UsageSummary;
  options: ReceiptOptions;
  module: ReceiptModule;
}) {
  const data = useMemo(() => usageHeatmap(days, from, date || today), [days, from, date, today]);
  const textStyle = moduleTextStyle(module);
  if (!data)
    return (
      <Section module={module}>
        <p className="m-0 text-center text-[22px] text-(--receipt-muted)" style={textStyle}>
          暂无每日用量记录。
        </p>
      </Section>
    );
  const { years, activeDays, metric, peak, peakDate } = data;
  const peakLabel =
    metric === "tokens"
      ? `${formatTokens(peak, options)}${options.tokenFormat === "full" ? "" : " Token"}`
      : `${count(peak)} 次`;
  const showSummary = module.appearance?.showHeatmapSummary !== false;
  const showLegend = module.appearance?.showHeatmapLegend !== false;
  const metricLabel = metric === "tokens" ? "每日 Token 用量" : "每日调用次数";
  const peakDescription = `单日峰值 ${peakLabel} · ${peakDate}`;
  return (
    <Section module={module}>
      <figure
        aria-label={showSummary ? `${metricLabel}，${peakDescription}` : metricLabel}
        className="m-0 mx-auto grid min-w-0 gap-4 text-[21px] [font-family:var(--receipt-font-body)]"
        style={{
          maxWidth: years.length === 1 ? 840 : 1440,
          ...textStyle,
          ...moduleListStyle(module),
        }}
      >
        <div
          className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,460px),1fr))] items-start gap-8"
          style={moduleListStyle(module)}
        >
          {years.map((year) => (
            <YearGrid key={year.year} {...year} />
          ))}
        </div>
        {(showSummary || showLegend) && (
          <figcaption
            className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-(--receipt-muted)"
            style={moduleLayoutStyle(module, "flex")}
          >
            {showSummary && (
              <span>
                活跃 <strong className="text-(--receipt-ink)">{count(activeDays)}</strong> 天
              </span>
            )}
            <span
              className="inline-flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1"
              title={showSummary ? peakDescription : undefined}
            >
              {showLegend ? (
                <span className="inline-flex items-center gap-1.5">
                  0
                  {colors.map((color) => (
                    <span key={color} className="size-[.82em]" style={{ backgroundColor: color }} />
                  ))}
                </span>
              ) : (
                "峰值"
              )}
              <span className="min-w-0 text-(--receipt-ink)" data-fit-number>
                {peakLabel}
              </span>
            </span>
          </figcaption>
        )}
      </figure>
    </Section>
  );
}
