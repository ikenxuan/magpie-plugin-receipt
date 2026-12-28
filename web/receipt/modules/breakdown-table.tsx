import type {
  AgentSummary,
  ModelSummary,
  ProviderSummary,
  ReceiptModule,
  ReceiptOptions,
  UsageSummary,
} from "../../domain/core.ts";
import { formatAgentName } from "../../models/brands.ts";
import { count, formatMoney, formatTokens, paidRows } from "../format.ts";
import { moduleTextStyle } from "../module-style.ts";
import { StampIcon } from "../stamp-icon.tsx";

export type BreakdownRows = ReturnType<typeof paidRows<AgentSummary | ProviderSummary>>;

export function BreakdownTable({
  module,
  options,
  summary,
  rows,
}: {
  module: ReceiptModule;
  options: ReceiptOptions;
  summary: UsageSummary;
  rows: BreakdownRows;
}) {
  const applications = module.id === "models";
  const showUsage = module.appearance?.showBreakdownUsage !== false;
  const showAmount = module.appearance?.showBreakdownAmount !== false;
  const spacing = module.appearance?.spacing;
  const rowStyle = moduleTextStyle(module);
  const cellStyle = { paddingBlock: spacing === undefined ? 10 : spacing / 2 };
  const numberCell = (value: string) => (
    <td style={cellStyle}>
      <div className="ml-3 [font-family:var(--receipt-font-values)]">
        <span className="inline-block whitespace-nowrap" data-fit-number>
          {value}
        </span>
      </div>
    </td>
  );
  const remainder = (
    label: string,
    { remaining, amount }: Pick<BreakdownRows, "remaining" | "amount">,
  ) =>
    showAmount && amount ? (
      <tr className="text-[.9em] text-(--receipt-muted)">
        <th
          scope="row"
          colSpan={showUsage ? 3 : 1}
          className="text-left [font-weight:inherit]"
          style={cellStyle}
        >
          {label}（剩余 {count(remaining)} 个）
        </th>
        {numberCell(amount)}
      </tr>
    ) : null;
  const row = (item: AgentSummary | ModelSummary | ProviderSummary, key: string) => {
    const model = "model" in item;
    const agent = "models" in item;
    return (
      <tr
        key={key}
        className={
          agent
            ? "bg-[color-mix(in_srgb,var(--receipt-ink)_5%,transparent)] font-semibold"
            : model
              ? "receipt-model-row border-b border-dotted border-(--receipt-rule) last:border-b-0"
              : "receipt-provider-row border-b border-(--receipt-rule)"
        }
        style={rowStyle}
      >
        <th
          scope={agent ? "rowgroup" : "row"}
          className="text-left [font-weight:inherit]"
          style={cellStyle}
        >
          <div className={`flex items-center gap-3 ${model ? "pl-9" : ""}`}>
            <StampIcon
              kind={model ? "model" : agent ? "agent" : "provider"}
              name={model ? item.model || item.name : item.name}
              hint={model ? item.iconHint : item.id}
              path={!model && item.iconSrc ? summary.stampPaths?.get(item.iconSrc) : undefined}
              size={model ? 26 : 32}
            />
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {agent ? formatAgentName(item.name, item.id) : item.name}
            </span>
          </div>
        </th>
        {showUsage && numberCell(item.calls > 0 ? count(item.calls) : "—")}
        {showUsage && numberCell(item.tokens > 0 ? formatTokens(item.tokens, options) : "—")}
        {showAmount && numberCell(formatMoney(item.cost, options, summary))}
      </tr>
    );
  };
  return (
    <table className="receipt-breakdown-table w-full table-fixed border-collapse text-right text-[24px] tabular-nums">
      <thead className="border-b-2 border-(--receipt-rule) text-[20px] text-(--receipt-muted) [&_th]:pb-2 [&_th]:font-medium">
        <tr>
          <th scope="col" className="text-left">
            {applications ? "应用 / 模型" : "供应商"}
          </th>
          {showUsage && (
            <th scope="col" className="w-[14%] text-right">
              调用
            </th>
          )}
          {showUsage && (
            <th scope="col" className="w-[23%] text-right">
              Token
            </th>
          )}
          {showAmount && (
            <th scope="col" className="w-[24%] text-right">
              费用
            </th>
          )}
        </tr>
      </thead>
      {rows.items.map((item, index) => {
        const models =
          "models" in item
            ? paidRows(item.models, options, summary, item.moreModels, item.cost)
            : null;
        return (
          <tbody key={`${item.id}-${index}`} className={models ? "receipt-application" : undefined}>
            {row(item, item.id)}
            {models?.items.map((model, position) => row(model, `${model.name}-${position}`))}
            {models && remainder("其余模型费用", models)}
          </tbody>
        );
      })}
      {showAmount && rows.amount && (
        <tfoot>{remainder(applications ? "其余应用费用" : "其余供应商费用", rows)}</tfoot>
      )}
    </table>
  );
}
