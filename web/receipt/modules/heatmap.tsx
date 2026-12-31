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

const column = (day: number) => 62 + (day - 1) * 17 + Math.floor((day - 1) / 5) * 4;
const row = (index: number) => 31 + index * 17;

function YearGrid({ year, months }: HeatmapYear) {
  const paths = colors.map(() => "");
  let activeDays = 0;
  for (const [index, month] of months.entries()) {
    for (const { day, level } of month.days) {
      if (level) activeDays++;
      paths[level] += `M${column(day)} ${row(index)}h14v14h-14Z`;
    }
  }
  return (
    <svg
      role="img"
      aria-label={`${year} 年，${months[0].month} 月至 ${months.at(-1)!.month} 月，活跃 ${activeDays} 天。每行一个月，从左到右为 1 至 31 日。`}
      data-heatmap-year={year}
      className="block h-auto w-full"
      viewBox={`0 0 ${column(31) + 22} ${row(months.length)}`}
      fontFamily="var(--receipt-font-values)"
      fontSize="17"
      fill="var(--receipt-muted)"
    >
      <text
        x="0"
        y="20"
        fontWeight="600"
        fontSize="21"
        fill="var(--receipt-ink)"
        textLength="50"
        lengthAdjust="spacingAndGlyphs"
      >
        {year}
      </text>
      {[1, 5, 10, 15, 20, 25, 31].map((day) => (
        <text key={day} x={column(day) + 7} y="20" textAnchor="middle">
          {day}
        </text>
      ))}
      {months.map(({ month }, index) => (
        <text key={month} x="50" y={row(index) + 13} textAnchor="end">
          {month}月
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
      <Section module={module} meta="DAILY USAGE">
        <p className="m-0 text-center text-[22px] text-(--receipt-muted)" style={textStyle}>
          暂无每日用量记录。
        </p>
      </Section>
    );
  const { years, activeDays, metric, peak, peakDate } = data;
  const tokens = metric === "tokens";
  const peakLabel = tokens ? formatTokens(peak, options) : `${count(peak)} 次`;
  const captionStyle = moduleLayoutStyle(module, "flex");
  return (
    <Section module={module} meta={tokens ? "DAILY TOKENS" : "DAILY CALLS"}>
      <figure
        className="m-0 mx-auto grid min-w-0 gap-4 text-[21px] [font-family:var(--receipt-font-body)]"
        style={{
          maxWidth: years.length === 1 ? 840 : 1440,
          ...textStyle,
          ...moduleListStyle(module),
        }}
      >
        {module.appearance?.showHeatmapSummary !== false && (
          <figcaption
            className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
            style={captionStyle}
          >
            <span>
              活跃 <strong>{count(activeDays)}</strong> 天
            </span>
            <span>
              单日峰值 <strong>{peakLabel}</strong>{" "}
              <span className="text-(--receipt-muted)">· {peakDate}</span>
            </span>
          </figcaption>
        )}
        <div
          className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,460px),1fr))] items-start gap-x-8 gap-y-5"
          style={moduleListStyle(module)}
        >
          {years.map((year) => (
            <YearGrid key={year.year} {...year} />
          ))}
        </div>
        {module.appearance?.showHeatmapLegend !== false && (
          <div
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-(--receipt-muted)"
            style={captionStyle}
          >
            <span>{tokens ? "每日 Token 用量" : "每日调用次数"}</span>
            <span className="inline-flex items-center gap-1.5">
              0
              {colors.map((color) => (
                <span key={color} className="size-[.82em]" style={{ backgroundColor: color }} />
              ))}
              {peakLabel}
            </span>
          </div>
        )}
      </figure>
    </Section>
  );
}
