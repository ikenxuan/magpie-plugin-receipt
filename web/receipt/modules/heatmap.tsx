import { useMemo } from "react";
import type { ReceiptModule, ReceiptOptions, UsageSummary } from "../../domain/core.ts";
import { usageHeatmap, type HeatmapYear } from "../../domain/heatmap.ts";
import { Section } from "../components.tsx";
import { count, formatTokens } from "../format.ts";
import { moduleLayoutStyle, moduleListStyle, moduleTextStyle } from "../module-style.ts";

const colors = [
  "color-mix(in srgb, var(--receipt-ink) 13%, var(--receipt-paper))",
  ...[32, 54, 77].map(
    (amount) => `color-mix(in srgb, var(--receipt-accent) ${amount}%, var(--receipt-paper))`,
  ),
  "var(--receipt-accent)",
];

const column = (week: number) => 36 + week * 17;
const row = (weekday: number) => 39 + weekday * 17;
const yearMonth = (date: string) => date.slice(0, 7).replace("-", ".");

function YearGrid({ year, from, to, days }: HeatmapYear) {
  const width = column(days.at(-1)!.week) + 14;
  const startMonth = Number(from.slice(5, 7));
  const ticks = days.filter(({ date }) => {
    if (!date.endsWith("-01")) return false;
    const month = Number(date.slice(5, 7));
    return month !== startMonth && (month - startMonth) % 3 === 0;
  });
  const paths = colors.map(() => "");
  let activeDays = 0;
  for (const { week, weekday, level } of days) {
    if (level) activeDays++;
    paths[level] += `M${column(week)} ${row(weekday)}h14v14h-14Z`;
  }
  return (
    <svg
      role="img"
      aria-label={`${from} 至 ${to}，活跃 ${activeDays} 天。每列一周，从左到右按时间排列，从上到下为周日至周六。`}
      data-heatmap-year={year}
      data-from={from}
      data-to={to}
      className="block h-auto w-full"
      viewBox={`-4 -7 ${width + 8} ${row(6) + 21}`}
      fontFamily="var(--receipt-font-values)"
      fontSize="27"
      fill="var(--receipt-muted)"
    >
      <text
        x={column(0)}
        y="25"
        fontWeight="600"
        fill="var(--receipt-ink)"
        textLength="112"
        lengthAdjust="spacingAndGlyphs"
      >
        {yearMonth(from)}
      </text>
      {ticks.map(({ date, week }) => (
        <text key={date} x={column(week) + 7} y="25" textAnchor="middle">
          {date.slice(5, 7)}
        </text>
      ))}
      <text
        x={width}
        y="25"
        textAnchor="end"
        fontWeight="600"
        fill="var(--receipt-ink)"
        textLength="112"
        lengthAdjust="spacingAndGlyphs"
      >
        {yearMonth(to)}
      </text>
      {["一", "三", "五"].map((label, index) => (
        <text key={label} x="12" y={row(index * 2 + 1) + 15} textAnchor="middle" fontSize="23">
          {label}
        </text>
      ))}
      {paths.map(
        (path, level) =>
          path && <path key={level} data-heatmap-level={level} fill={colors[level]} d={path} />,
      )}
    </svg>
  );
}

export default function UsageHeatmap({
  summary: { days, heatmapDays, from, date, today },
  options,
  module,
}: {
  summary: UsageSummary;
  options: ReceiptOptions;
  module: ReceiptModule;
}) {
  const data = useMemo(
    () => usageHeatmap(heatmapDays ?? days, heatmapDays ? "" : from, date || today),
    [heatmapDays, days, from, date, today],
  );
  const textStyle = moduleTextStyle(module);
  const { years, activeDays, metric, peak, peakDate } = data;
  const peakLabel =
    metric === "tokens"
      ? `${formatTokens(peak, options)}${options.tokenFormat === "full" ? "" : " Token"}`
      : `${count(peak)} 次`;
  const showSummary = module.appearance?.showHeatmapSummary !== false;
  const showLegend = activeDays > 0 && module.appearance?.showHeatmapLegend !== false;
  const metricLabel = metric === "tokens" ? "每日 Token 用量" : "每日调用次数";
  const peakDescription = `单日峰值 ${peakLabel} · ${peakDate}`;
  return (
    <Section module={module}>
      <figure
        aria-label={showSummary && peakDate ? `${metricLabel}，${peakDescription}` : metricLabel}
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
            {peakDate && (
              <span
                className="inline-flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1"
                title={showSummary ? peakDescription : undefined}
              >
                {showLegend ? (
                  <span className="inline-flex items-center gap-1.5">
                    0
                    {colors.map((color) => (
                      <span
                        key={color}
                        className="size-[.82em]"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </span>
                ) : (
                  "峰值"
                )}
                <span className="min-w-0 text-(--receipt-ink)" data-fit-number>
                  {peakLabel}
                </span>
              </span>
            )}
          </figcaption>
        )}
      </figure>
    </Section>
  );
}
