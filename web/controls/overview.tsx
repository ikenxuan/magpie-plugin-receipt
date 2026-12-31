import { Alert, Button, Disclosure, EmptyState, Label, Meter } from "@heroui/react";
import { formatTokens } from "../receipt/receipt.tsx";
import type { Options } from "../platform/settings.ts";
import type { UsageSelection, UsageSummary } from "../domain/core.ts";
import { PERIOD_LABELS } from "./period.tsx";

export default function OverviewPanel({
  compact,
  summary,
  selection,
  options,
  money,
}: {
  compact: boolean;
  summary: UsageSummary | null;
  selection: UsageSelection;
  options: Options;
  money: (usd: number) => string;
}) {
  if (!summary) {
    return (
      <div aria-label="账单概览" className="grid min-w-0 gap-4">
        <div className="grid gap-1">
          <h2 className="m-0 text-base font-semibold">账单概览</h2>
          <p className="m-0 text-xs text-muted">选定周期的费用、调用与 Token 汇总。</p>
        </div>
        <EmptyState>等待账单数据。连接数据源后，此处会显示选定周期的关键指标。</EmptyState>
      </div>
    );
  }

  const succeeded = Math.max(0, summary.calls - summary.errors);
  const successRate = summary.calls > 0 ? (succeeded / summary.calls) * 100 : 0;
  const leaders = summary.agents.slice(0, 4);
  const periodLabel =
    selection.period === "all"
      ? "全部历史"
      : selection.period === "day"
        ? selection.date || summary.date
        : selection.period === "range"
          ? [selection.from, selection.to].filter(Boolean).join(" — ") || "自定义区间"
          : PERIOD_LABELS[selection.period].label;
  const metrics = [
    {
      label: "总费用",
      value: money(summary.cost),
      detail: `${summary.calls.toLocaleString("zh-CN")} 次调用`,
    },
    {
      label: "Token 合计",
      value: formatTokens(summary.totalTokens, options),
      detail: `输入 ${formatTokens(summary.input, options)} · 输出 ${formatTokens(summary.output, options)}`,
    },
    {
      label: "成功调用",
      value: succeeded.toLocaleString("zh-CN"),
      detail: summary.calls ? `${successRate.toFixed(1)}% 成功率` : "当前区间暂无调用",
    },
    {
      label: "错误调用",
      value: summary.errors.toLocaleString("zh-CN"),
      detail: summary.unpriced
        ? `${summary.unpriced.toLocaleString("zh-CN")} 次未计价`
        : "未发现缺价调用",
    },
  ];

  const ranking = leaders.length ? (
    <ul className="m-0 grid min-w-0 gap-3 p-0" aria-label="应用费用排行">
      {leaders.map((agent) => (
        <li
          className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1"
          key={agent.id}
        >
          <span className="truncate text-sm font-medium" title={agent.name}>
            {agent.name}
          </span>
          <span className="text-right font-mono text-sm tabular-nums">{money(agent.cost)}</span>
          <div className="col-span-2">
            <Meter
              aria-label={`${agent.name} 费用占比`}
              maxValue={summary.cost > 0 ? summary.cost : 1}
              minValue={0}
              value={summary.cost > 0 ? Math.min(summary.cost, agent.cost) : 0}
            >
              <Meter.Track>
                <Meter.Fill />
              </Meter.Track>
            </Meter>
          </div>
        </li>
      ))}
    </ul>
  ) : (
    <p className="m-0 text-sm text-muted">当前周期暂无应用分项。</p>
  );
  return (
    <section aria-label="账单概览" className="grid min-w-0 gap-3 lg:gap-5">
      <header className="grid gap-1">
        <h2 className="m-0 text-base font-semibold">账单概览</h2>
        <p className="m-0 truncate text-xs text-muted" title={periodLabel}>
          {periodLabel} · 数据更新于{" "}
          {new Date(summary.capturedAt).toLocaleTimeString("zh-CN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}
        </p>
      </header>
      {summary.errors > 0 && !compact ? (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{summary.errors.toLocaleString("zh-CN")} 次错误调用</Alert.Title>
            <Alert.Description>费用统计按当前上游返回记录计算。</Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}
      <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-3 sm:max-lg:grid-cols-4 lg:gap-x-4 lg:gap-y-5">
        {metrics.map((metric) => (
          <div className="grid min-w-0 gap-1" key={metric.label}>
            <span className="text-xs text-muted">{metric.label}</span>
            <strong
              className="text-lg font-semibold tabular-nums wrap-anywhere text-foreground lg:truncate"
              title={metric.value}
            >
              {metric.value}
            </strong>
            <span className="truncate text-xs text-muted" title={metric.detail}>
              {metric.detail}
            </span>
          </div>
        ))}
      </div>
      {summary.calls > 0 && (
        <Meter
          aria-label="调用成功率"
          color={summary.errors ? "warning" : "success"}
          maxValue={100}
          minValue={0}
          value={successRate}
        >
          <div className="flex items-center justify-between gap-3">
            <Label>调用成功率</Label>
            <Meter.Output />
          </div>
          <Meter.Track>
            <Meter.Fill />
          </Meter.Track>
        </Meter>
      )}
      {compact ? (
        <Disclosure>
          <Disclosure.Heading>
            <Button fullWidth slot="trigger" variant="tertiary">
              应用费用
              <span className="text-xs text-muted">
                {summary.models.length} 个模型 · {summary.providers.length} 个供应商
              </span>
              <Disclosure.Indicator />
            </Button>
          </Disclosure.Heading>
          <Disclosure.Content>
            <Disclosure.Body>{ranking}</Disclosure.Body>
          </Disclosure.Content>
        </Disclosure>
      ) : (
        <div className="grid min-w-0 gap-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="m-0 text-sm font-semibold">应用费用</h3>
            <span className="text-xs text-muted">前 {leaders.length} 项</span>
          </div>
          {ranking}
        </div>
      )}
      {!compact && summary.models.length ? (
        <p
          className="m-0 truncate text-xs text-muted"
          title={summary.models.map((model) => model.name || model.model).join("、")}
        >
          涉及 {summary.models.length} 个模型 · 共 {summary.providers.length} 个供应商
        </p>
      ) : null}
    </section>
  );
}
