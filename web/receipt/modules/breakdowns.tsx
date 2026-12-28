import { formatAgentName } from "../../models/brands.ts";
import { getReceiptLayout } from "../../appearance/layouts.ts";
import type {
  AgentSummary,
  ProviderSummary,
  ReceiptModule,
  ReceiptOptions,
  UsageSummary,
} from "../../domain/core.ts";
import { count, formatMoney, formatTokens, paidRows } from "../format.ts";
import { Remainder, Section } from "../components.tsx";
import { moduleLayoutStyle, moduleListStyle, moduleTextStyle } from "../module-style.ts";
import { StampIcon } from "../stamp-icon.tsx";
import { BreakdownTable, type BreakdownRows } from "./breakdown-table.tsx";

type BreakdownProps = {
  module: ReceiptModule;
  options: ReceiptOptions;
  summary: UsageSummary;
};

function compactHint(calls: number, tokens: number, options: ReceiptOptions): string {
  return [calls > 0 ? `${count(calls)} 次` : "", tokens > 0 ? formatTokens(tokens, options) : ""]
    .filter(Boolean)
    .join(" · ");
}

function ModelRow({
  model,
  module,
  options,
  summary,
}: {
  model: AgentSummary["models"][number];
  module: ReceiptModule;
  options: ReceiptOptions;
  summary: UsageSummary;
}) {
  const showUsage = module.appearance?.showBreakdownUsage !== false;
  const showAmount = module.appearance?.showBreakdownAmount !== false;
  const hint = showUsage ? compactHint(model.calls, model.tokens, options) : "";
  return (
    <div
      className="receipt-model-row flex min-w-0 items-center gap-2.5 py-1"
      style={moduleTextStyle(module)}
    >
      <StampIcon kind="model" name={model.model || model.name} hint={model.iconHint} size={28} />
      <div className="min-w-0 flex-1">
        <div
          className="flex min-w-0 items-baseline justify-between gap-3"
          style={moduleLayoutStyle(module, "flex")}
        >
          <span
            className="min-w-0 text-[24px] [overflow-wrap:anywhere]"
            style={moduleTextStyle(module)}
          >
            {model.name}
          </span>
          {showAmount && (
            <span
              className="min-w-0 whitespace-nowrap text-right text-[24px] [font-family:var(--receipt-font-values)]"
              style={moduleTextStyle(module)}
              data-fit-number
            >
              {formatMoney(model.cost, options, summary)}
            </span>
          )}
        </div>
        {hint && (
          <small className="mt-0.5 block text-[18px] text-(--receipt-muted) [font-family:var(--receipt-font-values)]">
            {hint}
          </small>
        )}
      </div>
    </div>
  );
}

function ApplicationRow({
  agent,
  module,
  options,
  summary,
}: {
  agent: AgentSummary;
  module: ReceiptModule;
  options: ReceiptOptions;
  summary: UsageSummary;
}) {
  const { items, remaining, amount } = paidRows(
    agent.models,
    options,
    summary,
    agent.moreModels,
    agent.cost,
  );
  const parentHint = compactHint(agent.calls, agent.tokens, options);
  const showUsage = module.appearance?.showBreakdownUsage !== false;
  const showAmount = module.appearance?.showBreakdownAmount !== false;
  return (
    <div
      className="receipt-application border-b border-(--receipt-rule) pb-5 last:border-b-0"
      style={moduleTextStyle(module)}
    >
      <div className="flex min-w-0 items-center justify-center gap-3 py-2 text-center">
        <StampIcon
          kind="agent"
          name={agent.name}
          hint={agent.id}
          path={agent.iconSrc && summary.stampPaths?.get(agent.iconSrc)}
          size={40}
        />
        <div className="min-w-0 flex-1 text-left" style={moduleTextStyle(module)}>
          <div
            className="flex min-w-0 items-baseline justify-between gap-4"
            style={moduleLayoutStyle(module, "flex")}
          >
            <span
              className="min-w-0 font-semibold [overflow-wrap:anywhere]"
              style={moduleTextStyle(module)}
            >
              {formatAgentName(agent.name, agent.id)}
            </span>
            {showAmount && (
              <span
                className="min-w-0 whitespace-nowrap text-right text-[.94em] [font-family:var(--receipt-font-values)]"
                style={moduleTextStyle(module)}
                data-fit-number
              >
                {formatMoney(agent.cost, options, summary)}
              </span>
            )}
          </div>
          {showUsage && parentHint && (
            <small className="mt-1 block text-[20px] font-normal text-(--receipt-muted) [font-family:var(--receipt-font-values)]">
              {parentHint}
            </small>
          )}
        </div>
      </div>
      {(items.length > 0 || (showAmount && amount)) && (
        <div
          className="ml-8 grid gap-2 border-l-2 border-dotted border-(--receipt-rule) pl-4"
          style={moduleListStyle(module)}
        >
          {items.map((model, index) => (
            <ModelRow
              key={`${agent.id}-${model.name}-${index}`}
              model={model}
              module={module}
              options={options}
              summary={summary}
            />
          ))}
          <Remainder
            module={module}
            label="其余模型费用"
            remaining={remaining}
            amount={showAmount ? amount : ""}
          />
        </div>
      )}
    </div>
  );
}

function ProviderRow({
  provider,
  module,
  options,
  summary,
}: {
  provider: ProviderSummary;
  module: ReceiptModule;
  options: ReceiptOptions;
  summary: UsageSummary;
}) {
  const showUsage = module.appearance?.showBreakdownUsage !== false;
  const showAmount = module.appearance?.showBreakdownAmount !== false;
  const hint = showUsage ? compactHint(provider.calls, provider.tokens, options) : "";
  return (
    <div
      className="receipt-provider-row flex min-w-0 items-center gap-3 border-b border-dotted border-(--receipt-rule) py-2 last:border-b-0"
      style={moduleTextStyle(module)}
    >
      <StampIcon
        kind="provider"
        name={provider.name}
        hint={provider.id}
        path={provider.iconSrc && summary.stampPaths?.get(provider.iconSrc)}
        size={30}
      />
      <div className="min-w-0 flex-1">
        <div
          className="flex min-w-0 items-baseline justify-between gap-3"
          style={moduleLayoutStyle(module, "flex")}
        >
          <span
            className="min-w-0 text-[24px] [overflow-wrap:anywhere]"
            style={moduleTextStyle(module)}
          >
            {provider.name}
          </span>
          {showAmount && (
            <span
              className="min-w-0 whitespace-nowrap text-right text-[24px] [font-family:var(--receipt-font-values)]"
              style={moduleTextStyle(module)}
              data-fit-number
            >
              {formatMoney(provider.cost, options, summary)}
            </span>
          )}
        </div>
        {hint && (
          <small className="mt-0.5 block text-[18px] text-(--receipt-muted) [font-family:var(--receipt-font-values)]">
            {hint}
          </small>
        )}
      </div>
    </div>
  );
}

function BreakdownSection({ rows, ...props }: BreakdownProps & { rows: BreakdownRows }) {
  const { module, options } = props;
  const { items, remaining, amount } = rows;
  const { layout, alignment, showBreakdownUsage, showBreakdownAmount } = module.appearance ?? {};
  const showAmount = showBreakdownAmount !== false;
  if (!items.length && !(showAmount && amount)) return null;
  const table =
    getReceiptLayout(options.layout).details === "table" &&
    items.length > 0 &&
    (showAmount || showBreakdownUsage !== false) &&
    layout !== "stacked" &&
    (!alignment || alignment === "inherit");
  const applications = module.id === "models";
  const meta = applications
    ? `${count(items.length + (amount ? remaining : 0))} 个应用 · 模型明细`
    : `${count(items.length + remaining)} 个供应商`;
  return (
    <Section module={module} meta={meta}>
      {table ? (
        <BreakdownTable {...props} rows={rows} />
      ) : (
        <div
          className={`receipt-line-list grid ${applications ? "gap-4" : "gap-1"}`}
          style={moduleListStyle(module)}
        >
          {items.map((item, index) =>
            "models" in item ? (
              <ApplicationRow key={`${item.id}-${index}`} agent={item} {...props} />
            ) : (
              <ProviderRow key={`${item.id}-${index}`} provider={item} {...props} />
            ),
          )}
          <Remainder
            module={module}
            label={applications ? "其余应用费用" : "其余供应商费用"}
            remaining={remaining}
            amount={showAmount ? amount : ""}
          />
        </div>
      )}
    </Section>
  );
}

export function ApplicationBreakdown(props: BreakdownProps) {
  const { summary, options } = props;
  const rows = paidRows(summary.agents, options, summary, summary.moreAgents, summary.cost);
  return <BreakdownSection {...props} rows={rows} />;
}

export function ProviderBreakdown(props: BreakdownProps) {
  const { summary, options } = props;
  return <BreakdownSection {...props} rows={paidRows(summary.providers, options, summary)} />;
}
