import type { UsageSummary } from "../../domain/core.ts";
import { count, percent } from "../format.ts";
import { parseDate } from "../../domain/period.ts";

type InsightLine = { label: string; value: string; hint?: string; strong?: boolean };
type InsightSection = { meta: string; lines: InsightLine[] };

const average = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function requestQuality({ calls, errors }: UsageSummary): InsightSection {
  const errorRate = Math.min(errors, calls) / calls;
  return {
    meta: "REQUEST QUALITY",
    lines:
      calls > 0
        ? [
            { label: "成功率", value: percent(1 - errorRate), strong: true },
            ...(errors > 0 ? [{ label: "错误率", value: percent(errorRate) }] : []),
          ]
        : [],
  };
}

function tokenMix(summary: UsageSummary): InsightSection {
  const tokens = [
    { label: "输入占比", amount: summary.input },
    { label: "输出占比", amount: summary.output },
    { label: "缓存读取占比", amount: summary.cacheRead },
    { label: "缓存写入占比", amount: summary.cacheWrite },
  ];
  return {
    meta: "TOKEN MIX",
    lines:
      summary.totalTokens > 0
        ? tokens
            .filter(({ amount }) => amount > 0)
            .map(({ label, amount }) => ({ label, value: percent(amount / summary.totalTokens) }))
        : [],
  };
}

function activity({ days, from, date }: UsageSummary): InsightSection {
  const start = parseDate(from) ? from : "";
  const end = parseDate(date) ? date : "";
  const dailyCalls = new Map<string, number>();
  for (const point of days) {
    if (
      !point.calls ||
      (start && point.date < start) ||
      (end && point.date > end) ||
      !parseDate(point.date)
    )
      continue;
    dailyCalls.set(point.date, (dailyCalls.get(point.date) ?? 0) + point.calls);
  }
  let peakDate = "";
  let peak = 0;
  let calls = 0;
  for (const [day, amount] of dailyCalls) {
    calls += amount;
    if (amount > peak || (amount === peak && day < peakDate)) {
      peakDate = day;
      peak = amount;
    }
  }
  return {
    meta: "DAILY ACTIVITY",
    lines:
      dailyCalls.size > 0
        ? [
            { label: "活跃天数", value: count(dailyCalls.size), strong: true },
            { label: "活跃日均调用", value: average.format(calls / dailyCalls.size) },
            { label: "单日峰值调用", value: count(peak), hint: peakDate },
          ]
        : [],
  };
}

function dataCoverage(summary: UsageSummary): InsightSection {
  return {
    meta: "DATA COVERAGE",
    lines: [
      { label: "可见应用", amount: summary.agents.length },
      {
        label: "可见模型",
        amount: summary.models.length,
        hint: summary.modelDetailsIncomplete ? "接口未展开全部模型明细" : undefined,
      },
      { label: "可识别供应商", amount: summary.providers.length },
      { label: "未展开应用", amount: summary.moreAgents },
      { label: "未计价调用", amount: summary.unpriced },
    ]
      .filter(({ amount }) => amount > 0)
      .map(({ label, amount, hint }) => ({ label, value: count(amount), hint })),
  };
}

export function receiptInsight(
  moduleId: string,
  summary: UsageSummary,
): InsightSection | undefined {
  switch (moduleId) {
    case "quality":
      return requestQuality(summary);
    case "token-mix":
      return tokenMix(summary);
    case "activity":
      return activity(summary);
    case "coverage":
      return dataCoverage(summary);
    default:
      return undefined;
  }
}
