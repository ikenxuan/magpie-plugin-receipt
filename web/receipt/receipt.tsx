import { Spinner } from "@heroui/react";
import { getReceiptLayout } from "../appearance/layouts.ts";
import {
  resolveReceiptTitle,
  type ReceiptOptions,
  type UsageSelection,
  type UsageSummary,
} from "../domain/core.ts";
import { modulesForPeriod } from "../domain/modules.ts";
import ReceiptSection from "./section.tsx";
import { count, periodText } from "./format.ts";
import { receiptStyle, useReceiptLayout } from "./components.tsx";
import { receiptBands } from "./layout/bands.ts";
import { ReceiptPrintContent } from "./thermal-print.tsx";

export { formatMoney, formatTokens } from "./format.ts";

export type ReceiptProps = {
  options: ReceiptOptions;
  summary: UsageSummary | null;
  selection: UsageSelection;
  extensionData?: Record<string, unknown>;
  extensionErrors?: Record<string, string>;
  priceConfigError?: string;
  loadError?: string;
};

export default function Receipt({
  options,
  summary,
  selection,
  extensionData = {},
  extensionErrors = {},
  priceConfigError,
  loadError,
}: ReceiptProps) {
  const article = useReceiptLayout();
  const layout = getReceiptLayout(options.layout);
  const thermalTexture = options.thermalTexture !== false;
  const bands = receiptBands(layout, modulesForPeriod(options.modules, selection.period));
  const title = resolveReceiptTitle(options.receiptTitle, selection, summary?.today);
  const unpriced = priceConfigError
    ? `价格配置读取失败，已保留网关原始费用 · ${priceConfigError}`
    : summary?.unpriced
      ? `${count(summary.unpriced)} 次调用缺少价格，未计入已知费用。`
      : "";
  return (
    <article
      ref={article}
      id="receipt"
      className="receipt-paper mx-auto box-border min-h-[480px] origin-top-left overflow-hidden bg-center p-[48px] text-[30px] leading-[1.5] tabular-nums [overflow-wrap:anywhere]"
      style={receiptStyle(options, layout.width)}
      data-receipt-layout={layout.id}
      data-flow={layout.flow}
      data-metrics={layout.metrics}
      data-details={layout.details}
      data-thermal-texture={thermalTexture}
      aria-label="Gateway 用量小票"
      aria-busy={!summary && !loadError}
    >
      <ReceiptPrintContent enabled={thermalTexture}>
        <header className="receipt-header border-b-2 border-(--receipt-rule) pb-8">
          <span
            id="receipt-brand"
            className="block text-[24px] font-[550] tracking-[.06em] [font-family:var(--receipt-font-brand)]"
          >
            {options.brand}
          </span>
          <h2
            id="receipt-title-text"
            className="my-6 text-[76px] leading-tight font-[650] tracking-[-.04em] [overflow-wrap:anywhere] [font-family:var(--receipt-font-title)]"
          >
            {title}
          </h2>
          <div className="receipt-period-row flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 text-[18px] text-(--receipt-muted) [font-family:var(--receipt-font-period)]">
            <span>账单周期</span>
            <span id="receipt-period-text" className="max-w-full whitespace-nowrap" data-fit-number>
              {summary
                ? periodText(summary, selection, layout.flow === "sidebar")
                : loadError
                  ? "—"
                  : "读取中"}
            </span>
          </div>
        </header>
        <div id="receipt-sections" className="receipt-sections">
          {summary && bands.length ? (
            bands.map(({ columns, items }) => {
              const sections = items.map((module) => (
                <ReceiptSection
                  key={module.id}
                  module={module}
                  options={options}
                  summary={summary}
                  extensionData={extensionData}
                  extensionErrors={extensionErrors}
                />
              ));
              return columns === 1 ? (
                sections[0]
              ) : (
                <div className="receipt-band" data-columns={columns} key={items[0].id}>
                  {sections}
                </div>
              );
            })
          ) : (
            <div className="grid min-h-[320px] content-center justify-items-center gap-4 text-center">
              {!summary && !loadError && <Spinner color="current" size="xl" />}
              <p className="text-[36px] font-[550]">
                {summary ? "小票内容已隐藏" : loadError ? "无法读取网关用量" : "正在读取网关账单"}
              </p>
              {summary && <small className="text-[24px]">在模块设置中重新启用一个数据模块</small>}
            </div>
          )}
        </div>
        <footer className="receipt-foot text-[24px] leading-relaxed [font-family:var(--receipt-font-body)]">
          <div className="unpriced-note mt-6" id="unpriced-note" hidden={!unpriced}>
            {unpriced}
          </div>
          <div
            className="status-block mt-6 text-(--receipt-accent)"
            id="load-state"
            role="status"
            hidden={!loadError}
          >
            {loadError}
          </div>
        </footer>
      </ReceiptPrintContent>
    </article>
  );
}
