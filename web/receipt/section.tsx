import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import type { ReceiptModule, ReceiptOptions, UsageSummary } from "../domain/core.ts";
import { aggregateTrend } from "./trend.tsx";
import TrendChart from "./trend.tsx";
import { receiptInsight } from "./modules/insights.ts";
import UsageHeatmap from "./modules/heatmap.tsx";
import { ApplicationBreakdown, ProviderBreakdown } from "./modules/breakdowns.tsx";
import {
  Barcode,
  CallSummary,
  Line,
  Section,
  TotalCost,
  type ReceiptLineProps,
} from "./components.tsx";
import { count, formatMoney, formatTokens, moneyParts, percent } from "./format.ts";
import {
  moduleLayoutStyle,
  moduleListStyle,
  moduleRootStyle,
  moduleTextStyle,
  moduleTitleStyle,
} from "./module-style.ts";
import { moduleDisplayTitle, moduleSecondaryText } from "../domain/modules.ts";

type ModuleProps = {
  options: ReceiptOptions;
  extensionData: Record<string, unknown>;
  extensionErrors: Record<string, string>;
  module: ReceiptModule;
  summary: UsageSummary;
};

export default function ReceiptSection({
  module,
  summary,
  options,
  extensionData,
  extensionErrors,
}: ModuleProps) {
  const money = (usd: number) => formatMoney(usd, options, summary);
  const tokens = (value: number) => formatTokens(value, options);
  const rows = (meta: string, lines: ReceiptLineProps[]) =>
    lines.length ? (
      <Section module={module} meta={meta}>
        <div
          className="receipt-line-list receipt-metrics grid min-w-0 gap-4"
          style={moduleListStyle(module)}
        >
          {lines.map((line) => (
            <Line key={line.label} module={module} {...line} />
          ))}
        </div>
      </Section>
    ) : null;
  switch (module.id) {
    case "cost": {
      const total = moneyParts(summary.cost, options, summary);
      const rateNote = total.rate
        ? `汇率 ${total.rate.toFixed(4)} CNY / USD`
        : total.target === "CNY"
          ? "当前汇率不可用，金额以 USD 显示"
          : "用量统计 · USD";
      return (
        <Section module={module} meta={total.rate ? "CNY" : "USD"}>
          <TotalCost total={total} module={module} />
          {module.appearance?.showCostContext !== false && (
            <div
              className="cost-caption my-5 flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-2 text-[22px] text-(--receipt-muted) [font-family:var(--receipt-font-body)]"
              style={{ ...moduleLayoutStyle(module, "flex"), ...moduleTextStyle(module) }}
            >
              <span>{count(summary.calls)} 次网关调用</span>
              <span>{rateNote}</span>
            </div>
          )}
          {((module.appearance?.showAverage !== false && summary.calls > 0) ||
            (module.appearance?.showUnpriced !== false && summary.unpriced > 0)) && (
            <div
              className="receipt-line-list grid gap-3 text-[26px]"
              style={moduleListStyle(module)}
            >
              {summary.calls > 0 && module.appearance?.showAverage !== false && (
                <Line
                  module={module}
                  label="平均每次调用"
                  value={money(summary.cost / summary.calls)}
                />
              )}
              {summary.unpriced > 0 && module.appearance?.showUnpriced !== false && (
                <Line module={module} label="未计价调用" value={count(summary.unpriced)} />
              )}
            </div>
          )}
        </Section>
      );
    }
    case "tokens": {
      const inputTotal = summary.input + summary.cacheRead + summary.cacheWrite;
      const hitRate = summary.cacheRead > 0 ? percent(summary.cacheRead / inputTotal) : null;
      const lines = [
        { label: "Token 合计", amount: summary.totalTokens, strong: true },
        { label: "输入", amount: summary.input },
        {
          label: "输出",
          amount: summary.output,
          hint:
            module.appearance?.showReasoning !== false && summary.reasoning > 0
              ? `推理 ${tokens(summary.reasoning)}`
              : "",
        },
        {
          label: "缓存读取",
          amount: summary.cacheRead,
          valueSuffix: hitRate && module.appearance?.showCacheHitRate !== false && (
            <span className="cache-hit-rate text-[.82em] text-(--receipt-muted)">
              （
              <CheckCircleIcon
                role="img"
                aria-label="缓存命中率"
                className="inline-block align-[-.125em]"
                size="1em"
                weight="fill"
              />
              {hitRate}）
            </span>
          ),
        },
        { label: "缓存写入", amount: summary.cacheWrite },
      ].filter((line) => line.amount > 0);
      return rows(
        "TOKENS",
        lines.map(({ amount, ...line }) => ({ ...line, value: tokens(amount) })),
      );
    }
    case "calls":
      return (
        <Section module={module} meta={`${count(summary.calls)} REQUESTS`}>
          <CallSummary summary={summary} module={module} />
        </Section>
      );
    case "cache": {
      const lines = [
        ...(summary.cacheRead > 0
          ? [{ label: "缓存读取", value: tokens(summary.cacheRead), strong: true }]
          : []),
        ...(summary.cacheWrite > 0
          ? [{ label: "缓存写入", value: tokens(summary.cacheWrite) }]
          : []),
        ...(module.appearance?.showCacheUnknown !== false && summary.cacheUnknown > 0
          ? [{ label: "缓存状态未知", value: count(summary.cacheUnknown) }]
          : []),
      ];
      return rows("CACHE TOKENS", lines);
    }
    case "models":
      return <ApplicationBreakdown module={module} options={options} summary={summary} />;
    case "providers":
      return <ProviderBreakdown module={module} options={options} summary={summary} />;
    case "heatmap":
      return <UsageHeatmap module={module} options={options} summary={summary} />;
    case "trend":
      return (
        <Section module={module} meta="SPEND BY PERIOD">
          <TrendChart
            module={module}
            points={
              summary.hours?.map((hour) => ({ ...hour, unit: "hour" as const })) ??
              aggregateTrend(summary.days, summary.from, summary.date)
            }
            label="费用趋势"
            formatMoney={money}
            showCaption={module.appearance?.showTrendCaption !== false}
          />
        </Section>
      );
    case "note":
      return (
        <Section module={module} meta="PERSONAL NOTE">
          <p
            className="m-0 text-center text-[30px] whitespace-pre-wrap [overflow-wrap:anywhere] [font-family:var(--receipt-font-body)]"
            style={moduleTextStyle(module)}
          >
            {module.noteText ?? options.note}
          </p>
        </Section>
      );
    case "barcode":
      return (
        <Barcode
          summary={summary}
          module={module}
          height={module.barcodeHeight ?? options.barcodeHeight}
        />
      );
    case "footer": {
      const primary = module.appearance?.showTitle !== false && moduleDisplayTitle(module);
      const secondary =
        module.appearance?.showFooterSecondary !== false && moduleSecondaryText(module);
      if (!primary && !secondary) return null;
      return (
        <div
          data-receipt-module="footer"
          className="receipt-signature flex min-w-0 flex-wrap justify-between gap-4 pt-6 text-[18px] text-(--receipt-muted) [font-family:var(--receipt-font-barcode)]"
          style={{ ...moduleRootStyle(module), ...moduleLayoutStyle(module, "flex") }}
        >
          {primary && (
            <span
              className="footer-primary min-w-0 [overflow-wrap:anywhere]"
              style={moduleTitleStyle(module)}
            >
              {primary}
            </span>
          )}
          {secondary && (
            <span
              className="footer-secondary min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]"
              style={moduleTextStyle(module)}
            >
              {secondary}
            </span>
          )}
        </div>
      );
    }
    default: {
      const insight = receiptInsight(module.id, summary);
      if (insight) return rows(insight.meta, insight.lines);
      if (!module.source) return null;
      const error = extensionErrors[module.source];
      const value = (module.field || "").split(".").reduce<unknown>((source, field) => {
        if (!source || typeof source !== "object" || !Object.hasOwn(source, field))
          return undefined;
        return (source as Record<string, unknown>)[field];
      }, extensionData[module.source]);
      let formatted = "—";
      if (value !== undefined && value !== null) {
        if (module.format === "money") formatted = money(Number(value));
        else if (module.format === "tokens") formatted = tokens(Number(value));
        else if (module.format === "number")
          formatted = (Number(value) || 0).toLocaleString("zh-CN", { maximumFractionDigits: 2 });
        else
          formatted = (
            typeof value === "string"
              ? value
              : typeof value === "bigint"
                ? value.toString()
                : (JSON.stringify(value) ?? "—")
          ).slice(0, 120);
      }
      const label = error ? `数据源不可用 · ${error}` : module.valueLabel || module.label;
      return rows(module.source.toUpperCase(), [
        { label, value: formatted, text: !module.format || module.format === "text" },
      ]);
    }
  }
}
