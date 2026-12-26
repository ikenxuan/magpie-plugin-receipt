import { resolveBrand } from "../../models/brands.ts";
import type {
  AgentSummary,
  ProviderSummary,
  ReceiptModule,
  ReceiptOptions,
  UsageSummary,
} from "../../domain/core.ts";
import { formatAgentName } from "../../models/brands.ts";
import { count, formatMoney, formatTokens, paidRows } from "../format.ts";
import { Remainder, Section } from "../components.tsx";
import { moduleLayoutStyle, moduleListStyle, moduleTextStyle } from "../module-style.ts";

function safeIconSource(source?: string): string {
  const value = String(source || "").trim();
  if (
    value.length > 1_000_000 ||
    !/^data:image\/(?:png|jpe?g|webp|svg\+xml);base64,[a-z\d+/]+={0,2}$/i.test(value)
  )
    return "";
  return value;
}

function iconSourceFollowsInk(source: string): boolean {
  if (!source.startsWith("data:image/svg+xml;base64,")) return false;
  try {
    const svg = atob(source.slice(source.indexOf(",") + 1));
    return /(?:currentColor|var\(\s*--receipt-ink\s*\))/i.test(svg);
  } catch {
    return false;
  }
}

function StampIcon({
  kind,
  name,
  hint,
  source,
  size = 36,
}: {
  kind: "model" | "agent" | "provider";
  name: string;
  hint?: string;
  source?: string;
  size?: number;
}) {
  const brand = resolveBrand(kind, name, hint);
  const Icon = brand.Icon;
  const iconSource = safeIconSource(source);
  const followsInk = iconSource && iconSourceFollowsInk(iconSource);
  return (
    <span
      aria-hidden="true"
      className={`receipt-stamp relative isolate grid shrink-0 place-items-center overflow-hidden text-(--receipt-ink) ${iconSource && !followsInk ? "receipt-stamp-image" : ""}`}
      style={{ width: size, height: size }}
      title={name}
    >
      {iconSource ? (
        <img
          className={`size-full object-contain ${followsInk ? "" : "grayscale [filter:var(--receipt-stamp-image-filter)] [image-rendering:pixelated]"}`}
          src={iconSource}
          alt=""
        />
      ) : (
        <Icon size={size} />
      )}
      {iconSource && !followsInk && (
        <span
          className="receipt-stamp-texture pointer-events-none absolute inset-0 z-10"
          aria-hidden="true"
          style={{
            backgroundImage: "radial-gradient(var(--receipt-paper) 0.65px, transparent 0.9px)",
            backgroundSize: "3px 3px",
            opacity: 0.35,
          }}
        />
      )}
    </span>
  );
}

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
          source={agent.iconSrc}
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
        source={provider.iconSrc}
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

export function ApplicationBreakdown({
  module,
  options,
  summary,
}: {
  module: ReceiptModule;
  options: ReceiptOptions;
  summary: UsageSummary;
}) {
  const { items, remaining, amount } = paidRows(
    summary.agents,
    options,
    summary,
    summary.moreAgents,
    summary.cost,
  );
  const showAmount = module.appearance?.showBreakdownAmount !== false;
  if (!items.length && !amount) return null;
  return (
    <Section
      module={module}
      meta={`${count(items.length + (amount ? remaining : 0))} 个应用 · 模型明细`}
    >
      <div className="receipt-line-list grid gap-4" style={moduleListStyle(module)}>
        {items.map((agent, index) => (
          <ApplicationRow
            key={`${agent.id}-${index}`}
            agent={agent}
            module={module}
            options={options}
            summary={summary}
          />
        ))}
        <Remainder
          module={module}
          label="其余应用费用"
          remaining={remaining}
          amount={showAmount ? amount : ""}
        />
      </div>
    </Section>
  );
}

export function ProviderBreakdown({
  module,
  options,
  summary,
}: {
  module: ReceiptModule;
  options: ReceiptOptions;
  summary: UsageSummary;
}) {
  const { items, remaining, amount } = paidRows(summary.providers, options, summary);
  const showAmount = module.appearance?.showBreakdownAmount !== false;
  if (!items.length) return null;
  return (
    <Section module={module} meta={`${count(items.length + remaining)} 个供应商`}>
      <div className="receipt-line-list grid gap-1" style={moduleListStyle(module)}>
        {items.map((provider, index) => (
          <ProviderRow
            key={`${provider.id}-${index}`}
            provider={provider}
            module={module}
            options={options}
            summary={summary}
          />
        ))}
        <Remainder
          module={module}
          label="其余供应商费用"
          remaining={remaining}
          amount={showAmount ? amount : ""}
        />
      </div>
    </Section>
  );
}
