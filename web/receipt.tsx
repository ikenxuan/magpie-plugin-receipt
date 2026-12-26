import { Spinner } from "@heroui/react";
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import {
  FONTS, FONT_REGIONS, RECEIPT_BASE_WIDTH, createBarcode, customFontFamily, resolveReceiptTitle,
  type AgentSummary, type ModelSummary, type ProviderSummary, type ReceiptModule, type ReceiptOptions,
  type UsageSelection, type UsageSummary,
} from "./core.ts";
import { formatAgentName, resolveBrand } from "./brands.ts";
import TrendChart, { aggregateTrend, parseDate } from "./trend.tsx";

export type ReceiptProps = {
  options: ReceiptOptions;
  summary: UsageSummary | null;
  selection: UsageSelection;
  extensionData: Record<string, unknown>;
  extensionErrors: Record<string, string>;
  backgroundImage: string;
  priceConfigError?: string;
  loadError?: string;
};

const count = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format;
const tokenUnits = [
  { id: "billions", divisor: 1_000_000_000, suffix: "B" },
  { id: "millions", divisor: 1_000_000, suffix: "M" },
  { id: "thousands", divisor: 1_000, suffix: "K" },
];

export function formatTokens(value: number, options: ReceiptOptions): string {
  const amount = Math.max(0, value || 0);
  const format = options.tokenFormat || "grouped";
  const unit = options.tokenUnit || "auto";
  const selected = unit === "auto" && format !== "grouped"
    ? tokenUnits.find(({ divisor }) => amount >= divisor)
    : tokenUnits.find(({ id }) => id === unit);
  if (!selected) return `${count(amount)}${format === "full" ? " tokens" : ""}`;
  const scaled = amount / selected.divisor;
  const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  const text = scaled.toLocaleString("en-US", { maximumFractionDigits: digits });
  return format === "full" ? `${text} ${selected.suffix} tokens` : `${text}${selected.suffix}`;
}

function moneyParts(usd: number, options: ReceiptOptions, summary: UsageSummary | null) {
  const target = options.currency === "auto" ? summary?.currency : options.currency;
  const rate = target === "CNY" && summary && summary.rate > 0 ? summary.rate : null;
  const amount = Math.max(0, usd || 0) * (rate ?? 1);
  const [whole, fraction] = amount.toFixed(options.decimals).split(".");
  const integer = count(Number(whole));
  const decimal = fraction ? `.${fraction}` : "";
  const symbol = rate ? "¥" : "$";
  return { target, rate, integer, decimal, symbol };
}

export function formatMoney(usd: number, options: ReceiptOptions, summary: UsageSummary | null): string {
  const { symbol, integer, decimal } = moneyParts(usd, options, summary);
  return `${symbol}${integer}${decimal}`;
}

function periodText(summary: UsageSummary, selection: UsageSelection) {
  const allHistory = selection.period === "all" || summary.from === "all";
  const start = allHistory && !parseDate(summary.from)
    ? summary.days.map(({ date }) => date).filter(parseDate).sort()[0]
    : summary.from;
  const end = summary.date || summary.today;
  const timestamp = (date: string, side: "start" | "end") => {
    if (!parseDate(date)) return date || "—";
    if (side === "start") return `${date} 00:00:00`;
    if (date !== summary.today) return `${date} 23:59:59`;
    let time = "00:00:00";
    try {
      time = new Intl.DateTimeFormat("en-GB", {
        timeZone: summary.zone || undefined,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
      }).format(new Date(summary.capturedAt));
    } catch {
      time = new Date(summary.capturedAt).toLocaleTimeString("en-GB", { hour12: false });
    }
    return `${date} ${time}`;
  };
  const range = start === end
    ? `${timestamp(start, "start")} — ${timestamp(end, "end")}`
    : `${timestamp(start, "start")} — ${timestamp(end, "end")}`;
  return allHistory ? start ? `全部历史 · ${range}` : `全部历史 · 至 ${timestamp(end, "end")}` : range;
}

function receiptStyle(options: ReceiptOptions, background: string, image: string): CSSProperties {
  const fontStack = (fontId: string) => {
    const builtin = FONTS.find(({ id }) => id === fontId);
    const custom = options.customFonts.find(({ id }) => id === fontId);
    const family = custom ? customFontFamily(custom.assetId) : builtin?.family || "Instrument Sans";
    return `"${family}", "Instrument Sans", system-ui, sans-serif`;
  };
  const texture = background === "paper";
  const repeat = options.backgroundFit === "repeat";
  const style: CSSProperties & Record<`--${string}`, string> = {
    width: RECEIPT_BASE_WIDTH,
    fontFamily: fontStack(options.fontId),
    color: options.ink,
    backgroundColor: background === "transparent" ? "transparent" : options.paper,
    backgroundImage: texture ? "radial-gradient(#5d4d3010 .55px, transparent .7px)" : background === "image" ? `url("${image}")` : "none",
    backgroundSize: texture ? "4px 4px" : repeat ? "auto" : options.backgroundFit,
    backgroundRepeat: texture || repeat ? "repeat" : "no-repeat",
    "--receipt-paper": options.paper,
    "--receipt-ink": options.ink,
    "--receipt-accent": options.accent,
    "--receipt-muted": "color-mix(in srgb, var(--receipt-ink) 76%, transparent)",
    "--receipt-rule": "color-mix(in srgb, var(--receipt-ink) 22%, transparent)",
  };
  for (const { id } of FONT_REGIONS) {
    const font = options.fontRegions[id];
    style[`--receipt-font-${id}`] = fontStack(font && font !== "inherit" ? font : options.fontId);
  }
  return style;
}

type LineProps = { label: string; value: string; strong?: boolean; hint?: string; text?: boolean; prefix?: ReactNode };

function Line({ label, value, strong, hint, text, prefix }: LineProps) {
  return (
    <div className={`receipt-line grid min-w-0 grid-cols-[minmax(0,1fr)_fit-content(62%)] items-baseline gap-x-[20px] leading-[1.45] ${strong ? "strong font-semibold" : ""}`}>
      <span className="receipt-line-label flex min-w-0 items-center gap-3 [font-family:var(--receipt-font-body)] [overflow-wrap:anywhere]">
        {prefix}
        <span className="min-w-0">
        {label}
        {hint && <small className="line-hint mt-1 block text-[22px] font-normal text-(--receipt-muted)">{hint}</small>}
        </span>
      </span>
      <span className={`receipt-line-value min-w-0 text-right [font-family:var(--receipt-font-values)] ${strong ? "text-[34px]" : "text-[.94em]"}`}>
        {text || value.length < 9 ? value : <span className="inline-block whitespace-nowrap" data-fit-number>{value}</span>}
      </span>
    </div>
  );
}

function safeIconSource(source?: string): string {
  const value = String(source || "").trim();
  if (value.length > 1_000_000 || !/^data:image\/(?:png|jpe?g|webp|svg\+xml);base64,[a-z\d+/]+={0,2}$/i.test(value)) return "";
  return value;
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
  return (
    <span
      aria-hidden="true"
      className="receipt-stamp relative isolate grid shrink-0 place-items-center overflow-hidden text-(--receipt-ink) [filter:grayscale(1)_contrast(1.45)] [image-rendering:pixelated]"
      style={{ width: size, height: size }}
      title={name}
    >
      {iconSource ? (
        <img className="size-full object-contain" src={iconSource} alt="" />
      ) : (
        <Icon size={size} />
      )}
      <span
        className="pointer-events-none absolute inset-0 z-10 opacity-35"
        style={{
          backgroundImage: "radial-gradient(var(--receipt-paper) 0.65px, transparent 0.9px)",
          backgroundSize: "3px 3px",
        }}
      />
    </span>
  );
}

function compactHint(calls: number, tokens: number, options: ReceiptOptions): string {
  return [calls > 0 ? `${count(calls)} 次` : "", tokens > 0 ? formatTokens(tokens, options) : ""]
    .filter(Boolean)
    .join(" · ");
}

function ApplicationRow({
  agent,
  options,
  summary,
}: {
  agent: AgentSummary;
  options: ReceiptOptions;
  summary: UsageSummary;
}) {
  const visibleModels = agent.models.filter((model) => model.calls > 0 || model.cost > 0 || model.tokens > 0).slice(0, 12);
  const visibleCost = visibleModels.reduce((total, model) => total + model.cost, 0);
  const restCost = Math.max(0, agent.cost - visibleCost);
  const hasMore = agent.moreModels > 0 || agent.models.length > visibleModels.length;
  const parentHint = compactHint(agent.calls, agent.tokens, options);
  return (
    <div className="receipt-application border-b border-(--receipt-rule) pb-5 last:border-b-0">
      <div className="flex min-w-0 items-center justify-center gap-3 py-2 text-center">
        <StampIcon kind="agent" name={agent.name} hint={agent.id} source={agent.iconSrc} size={40} />
        <div className="min-w-0 flex-1 text-left">
          <div className="flex min-w-0 items-baseline justify-between gap-4">
            <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{formatAgentName(agent.name, agent.id)}</span>
            {agent.cost > 0 && <span className="shrink-0 text-[.94em] text-right [font-family:var(--receipt-font-values)]">{formatMoney(agent.cost, options, summary)}</span>}
          </div>
          {parentHint && <small className="mt-1 block text-[20px] font-normal text-(--receipt-muted) [font-family:var(--receipt-font-values)]">{parentHint}</small>}
        </div>
      </div>
      {visibleModels.length > 0 && (
        <div className="ml-8 grid gap-2 border-l-2 border-dotted border-(--receipt-rule) pl-4">
          {visibleModels.map((model, index) => (
            <ModelRow key={`${agent.id}-${model.name}-${index}`} model={model} options={options} summary={summary} />
          ))}
          {hasMore && restCost > 0 && (
            <div className="flex items-baseline justify-between gap-4 pt-1 text-[22px] text-(--receipt-muted)">
              <span>其余模型费用</span>
              <span className="shrink-0 [font-family:var(--receipt-font-values)]">{formatMoney(restCost, options, summary)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ModelRow({ model, options, summary }: { model: ModelSummary; options: ReceiptOptions; summary: UsageSummary }) {
  const hint = compactHint(model.calls, model.tokens, options);
  return (
    <div className="receipt-model-row flex min-w-0 items-center gap-2.5 py-1">
      <StampIcon kind="model" name={model.model || model.name} hint={model.iconHint} size={28} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-baseline justify-between gap-3">
          <span className="min-w-0 text-[24px] [overflow-wrap:anywhere]">{model.name}</span>
          {model.cost > 0 && <span className="shrink-0 text-right text-[24px] [font-family:var(--receipt-font-values)]">{formatMoney(model.cost, options, summary)}</span>}
        </div>
        {hint && <small className="mt-0.5 block text-[18px] text-(--receipt-muted) [font-family:var(--receipt-font-values)]">{hint}</small>}
      </div>
    </div>
  );
}

function ProviderRow({ provider, options, summary }: { provider: ProviderSummary; options: ReceiptOptions; summary: UsageSummary }) {
  const hint = compactHint(provider.calls, provider.tokens, options);
  return (
    <div className="receipt-provider-row flex min-w-0 items-center gap-3 border-b border-dotted border-(--receipt-rule) py-2 last:border-b-0">
      <StampIcon kind="provider" name={provider.name} hint={provider.id} source={provider.iconSrc} size={30} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-baseline justify-between gap-3">
          <span className="min-w-0 text-[24px] [overflow-wrap:anywhere]">{provider.name}</span>
          {provider.cost > 0 && <span className="shrink-0 text-right text-[24px] [font-family:var(--receipt-font-values)]">{formatMoney(provider.cost, options, summary)}</span>}
        </div>
        {hint && <small className="mt-0.5 block text-[18px] text-(--receipt-muted) [font-family:var(--receipt-font-values)]">{hint}</small>}
      </div>
    </div>
  );
}

function CallSummary({ summary }: { summary: UsageSummary }) {
  const successful = Math.max(0, summary.calls - summary.errors);
  const values = [
    { label: "调用", value: summary.calls },
    { label: "成功", value: successful },
    { label: "错误", value: summary.errors },
  ].filter((item) => item.value > 0);
  return (
    <div className="grid grid-cols-3 divide-x divide-dashed divide-(--receipt-rule) text-center">
      {values.map((item) => (
        <div className="grid gap-0.5 px-2" key={item.label}>
          <span className="text-[20px] text-(--receipt-muted)">{item.label}</span>
          <strong className="text-[30px] font-semibold leading-tight [font-family:var(--receipt-font-values)]">{count(item.value)}</strong>
        </div>
      ))}
      {!values.length && <span className="col-span-3 text-center text-[22px] text-(--receipt-muted)">暂无网关调用</span>}
    </div>
  );
}

function Section({ module, meta, children }: { module: ReceiptModule; meta: string; children: ReactNode }) {
  const compact = module.id === "calls";
  return (
    <section className={`receipt-section module-${module.id} border-b-2 border-dashed border-(--receipt-rule) ${compact ? "py-3" : "py-8"} last:border-b-0 last:pb-0`}>
      <h3 className={`receipt-section-heading ${compact ? "mb-2" : "mb-5"} flex items-baseline justify-between gap-4 text-[28px] font-semibold [font-family:var(--receipt-font-section)]`}>
        <span className="receipt-section-heading-title min-w-0">{module.title || module.label}</span>
        <small className="max-w-[58%] min-w-0 text-right text-[20px] font-normal text-(--receipt-muted) [font-family:var(--receipt-font-values)]">{meta}</small>
      </h3>
      {children}
    </section>
  );
}

function useReceiptLayout() {
  const article = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const root = article.current;
    if (!root) return;
    const numbers = [...root.querySelectorAll<HTMLElement>("[data-fit-number]")];
    function fit() {
      for (const number of numbers) number.style.removeProperty("font-size");
      const adjustments = numbers.map((number) => {
        const available = number.parentElement!.clientWidth;
        if (!available || number.scrollWidth <= available) return null;
        const size = parseFloat(getComputedStyle(number).fontSize);
        return { number, size: Math.floor(size * available / number.scrollWidth) };
      });
      for (const entry of adjustments) {
        if (entry) entry.number.style.fontSize = `${entry.size}px`;
      }
    }
    fit();
    document.fonts.addEventListener("loadingdone", fit);
    return () => document.fonts.removeEventListener("loadingdone", fit);
  });
  return article;
}

function TotalCost({ total }: { total: ReturnType<typeof moneyParts> }) {
  return (
    <div data-fit-number className="total-cost flex items-baseline gap-[.06em] text-[120px] leading-[1.1] whitespace-nowrap [font-family:var(--receipt-font-total)] [&>span]:shrink-0">
      <span className="currency-mark text-[.28em] font-medium text-(--receipt-accent)">{total.symbol}</span>
      <span className="amount-integer font-[650] tracking-[-.06em]">{total.integer}</span>
      {total.decimal && <span className="amount-decimal text-[.44em] font-medium tracking-[-.04em]">{total.decimal}</span>}
    </div>
  );
}

function Barcode({ summary, title, height }: { summary: UsageSummary; title: string; height: number }) {
  const barcode = createBarcode(`MP-${(summary.date || summary.today).replaceAll("-", "")}-${String(summary.calls).padStart(4, "0")}`);
  const scale = 340 / barcode.width;
  return (
    <div className="barcode-wrap grid place-items-center pt-10 pb-6" id="barcode-wrap">
      <svg id="barcode-svg" className="barcode-svg block w-full" style={{ height }} viewBox="0 0 360 100" preserveAspectRatio="none" role="img" aria-label={`装饰性 Code 39 条码 ${barcode.encoded}`}>
        <title>{title}</title>
        <desc>由日期和调用次数生成的装饰性 Code 39 条码</desc>
        <g id="barcode-bars" shapeRendering="crispEdges" fill="currentColor">
          {barcode.bars.map((bar) => <rect key={bar.x} className="barcode-bar" x={10 + bar.x * scale} y={0} width={bar.width * scale} height={100} />)}
        </g>
      </svg>
      <p id="barcode-caption" className="barcode-caption mt-6 text-center text-[22px] tracking-[.12em] [font-family:var(--receipt-font-barcode)]">{barcode.encoded}</p>
    </div>
  );
}

type ModuleProps = Pick<ReceiptProps, "options" | "extensionData" | "extensionErrors"> & {
  module: ReceiptModule;
  summary: UsageSummary;
};

function ReceiptSection({ module, summary, options, extensionData, extensionErrors }: ModuleProps) {
  const money = (usd: number) => formatMoney(usd, options, summary);
  const tokens = (value: number) => formatTokens(value, options);
  const rows = (meta: string, lines: LineProps[]) => (
    <Section module={module} meta={meta}>
      <div className="receipt-line-list grid gap-4">
        {lines.map((line) => <Line key={line.label} {...line} />)}
      </div>
    </Section>
  );
  switch (module.id) {
    case "cost": {
      const total = moneyParts(summary.cost, options, summary);
      const rateNote = total.rate ? `汇率 ${total.rate.toFixed(4)} CNY / USD`
        : total.target === "CNY" ? "当前汇率不可用，金额以 USD 显示" : "用量统计 · USD";
      return (
        <Section module={module} meta={total.rate ? "CNY" : "USD"}>
          <TotalCost total={total} />
          <div className="cost-caption my-5 flex flex-wrap justify-between gap-x-4 gap-y-2 text-[22px] text-(--receipt-muted) [font-family:var(--receipt-font-body)]">
            <span>{count(summary.calls)} 次网关调用</span>
            <span>{rateNote}</span>
          </div>
          <div className="receipt-line-list grid gap-3 text-[26px]">
            {summary.calls > 0 && <Line label="平均每次调用" value={money(summary.cost / summary.calls)} />}
            {summary.unpriced > 0 && <Line label="未计价调用" value={count(summary.unpriced)} />}
          </div>
        </Section>
      );
    }
    case "tokens": {
      const lines = [
        { label: "Token 合计", amount: summary.totalTokens, strong: true },
        { label: "输入", amount: summary.input },
        { label: "输出", amount: summary.output, hint: summary.reasoning > 0 ? `推理 ${tokens(summary.reasoning)}` : "" },
        { label: "缓存读取", amount: summary.cacheRead },
        { label: "缓存写入", amount: summary.cacheWrite },
      ].filter((line) => line.amount > 0);
      return rows("TOKENS", lines.map(({ label, amount, strong, hint }) => ({
        label,
        value: tokens(amount),
        strong,
        hint,
      })));
    }
    case "calls": return (
      <Section module={module} meta={`${count(summary.calls)} REQUESTS`}>
        <CallSummary summary={summary} />
      </Section>
    );
    case "cache": return rows("CACHE TOKENS", [
      ...(summary.cacheRead > 0 ? [{ label: "缓存读取", value: tokens(summary.cacheRead), strong: true }] : []),
      ...(summary.cacheWrite > 0 ? [{ label: "缓存写入", value: tokens(summary.cacheWrite) }] : []),
      ...(summary.cacheUnknown > 0 ? [{ label: "缓存状态未知", value: count(summary.cacheUnknown) }] : []),
    ]);
    case "models": {
      const items = summary.agents.filter((agent) => agent.calls > 0 || agent.cost > 0 || agent.tokens > 0).slice(0, 12);
      const displayedCost = items.reduce((sum, item) => sum + item.cost, 0);
      const remainder = Math.max(0, summary.cost - displayedCost);
      const incomplete = items.length < summary.agents.length || summary.moreAgents > 0;
      return (
        <Section module={module} meta={`${count(items.length)} 个应用 · 模型明细`}>
          <div className="receipt-line-list grid gap-4">
            {items.map((agent, index) => <ApplicationRow key={`${agent.id}-${index}`} agent={agent} options={options} summary={summary} />)}
            {!items.length && <p className="m-0 text-center text-[24px] text-(--receipt-muted)">暂无应用调用</p>}
            {incomplete && remainder > 0 && (
              <div className="flex items-baseline justify-between gap-4 pt-1 text-[22px] text-(--receipt-muted)">
                <span>其余应用费用</span>
                <span className="shrink-0 [font-family:var(--receipt-font-values)]">{money(remainder)}</span>
              </div>
            )}
          </div>
        </Section>
      );
    }
    case "providers": {
      const items = summary.providers.filter((provider) => provider.calls > 0 || provider.cost > 0 || provider.tokens > 0).slice(0, 12);
      const remainder = Math.max(0, summary.cost - items.reduce((sum, provider) => sum + provider.cost, 0));
      const incomplete = items.length < summary.providers.length;
      return (
        <Section module={module} meta={`${count(items.length)} 个供应商`}>
          <div className="receipt-line-list grid gap-1">
            {items.map((provider, index) => <ProviderRow key={`${provider.id}-${index}`} provider={provider} options={options} summary={summary} />)}
            {!items.length && <p className="m-0 py-1 text-center text-[22px] text-(--receipt-muted)">暂无供应商调用</p>}
            {incomplete && remainder > 0 && (
              <div className="flex items-baseline justify-between gap-3 pt-1 text-[20px] text-(--receipt-muted)">
                <span>其余供应商费用</span><span className="shrink-0 [font-family:var(--receipt-font-values)]">{money(remainder)}</span>
              </div>
            )}
          </div>
        </Section>
      );
    }
    case "trend": return (
      <Section module={module} meta="SPEND BY PERIOD">
        <TrendChart points={aggregateTrend(summary.days, summary.from, summary.date)} label="费用趋势" formatMoney={money} />
      </Section>
    );
    case "note": return (
      <Section module={module} meta="PERSONAL NOTE">
        <p className="m-0 text-[30px] text-center [overflow-wrap:anywhere] [font-family:var(--receipt-font-body)]">{options.note}</p>
      </Section>
    );
    case "barcode": return <Barcode summary={summary} title={module.title || module.label} height={options.barcodeHeight} />;
    case "footer": return (
      <div className="flex flex-wrap justify-between gap-4 pt-6 text-[18px] text-(--receipt-muted) [font-family:var(--receipt-font-barcode)]">
        <span>MAGPIE / USAGE RECEIPT</span><span>THANK YOU</span>
      </div>
    );
    default: {
      if (!module.source) return null;
      const error = extensionErrors[module.source];
      const value = (module.field || "").split(".").reduce<unknown>((source, field) => {
        if (!source || typeof source !== "object" || !Object.hasOwn(source, field)) return undefined;
        return (source as Record<string, unknown>)[field];
      }, extensionData[module.source]);
      let formatted = "—";
      if (value !== undefined && value !== null) {
        if (module.format === "money") formatted = money(Number(value));
        else if (module.format === "tokens") formatted = tokens(Number(value));
        else if (module.format === "number") formatted = (Number(value) || 0).toLocaleString("zh-CN", { maximumFractionDigits: 2 });
        else formatted = (typeof value === "object" ? JSON.stringify(value) : String(value)).slice(0, 120);
      }
      const label = error ? `数据源不可用 · ${error}` : module.valueLabel || module.label;
      return rows(module.source.toUpperCase(), [{ label, value: formatted, text: !module.format || module.format === "text" }]);
    }
  }
}

export default function Receipt({ options, summary, selection, extensionData, extensionErrors, backgroundImage, priceConfigError, loadError }: ReceiptProps) {
  const article = useReceiptLayout();
  const background = options.background === "image" && !backgroundImage ? "paper" : options.background;
  const modules = options.modules.filter((module) => module.enabled);
  const title = resolveReceiptTitle(options.receiptTitle, selection, summary?.today);
  const unpriced = priceConfigError ? `价格配置读取失败，已保留网关原始费用 · ${priceConfigError}`
    : summary?.unpriced ? `${count(summary.unpriced)} 次调用缺少价格，未计入已知费用。` : "";
  return (
    <article
      ref={article}
      id="receipt"
      className="receipt-paper mx-auto box-border min-h-[480px] origin-top-left overflow-hidden bg-center p-[48px] text-[30px] leading-[1.5] tabular-nums [overflow-wrap:anywhere]"
      style={receiptStyle(options, background, backgroundImage)}
      data-background={background}
      aria-label="Gateway 用量小票"
      aria-busy={!summary && !loadError}
    >
      <header className="receipt-header border-b-2 border-(--receipt-rule) pb-8">
        <span id="receipt-brand" className="block text-[24px] font-[550] tracking-[.06em] [font-family:var(--receipt-font-brand)]">{options.brand}</span>
        <h2 id="receipt-title-text" className="my-6 text-[48px] leading-tight font-[650] tracking-[-.04em] [overflow-wrap:anywhere] [font-family:var(--receipt-font-title)]">{title}</h2>
        <div className="receipt-period-row flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 text-[24px] text-(--receipt-muted) [font-family:var(--receipt-font-period)]">
          <span>账单周期</span>
          <span id="receipt-period-text" className="text-[22px]">{summary ? periodText(summary, selection) : loadError ? "—" : "读取中"}</span>
        </div>
      </header>
      <div id="receipt-sections" className="receipt-sections">
        {summary && modules.length ? modules.map((module) => (
          <ReceiptSection key={module.id} module={module} options={options} summary={summary} extensionData={extensionData} extensionErrors={extensionErrors} />
        )) : (
          <div className="grid min-h-[320px] content-center justify-items-center gap-4 text-center">
            {!summary && !loadError && <Spinner className="motion-reduce:animate-none" color="current" size="xl" />}
            <p className="text-[36px] font-[550]">{summary ? "小票内容已隐藏" : loadError ? "无法读取网关用量" : "正在读取网关账单"}</p>
            {summary && <small className="text-[24px]">在模块设置中重新启用一个数据模块</small>}
          </div>
        )}
      </div>
      <footer className="receipt-foot text-[24px] leading-relaxed [font-family:var(--receipt-font-body)]">
        <div className="unpriced-note mt-6" id="unpriced-note" hidden={!unpriced}>{unpriced}</div>
        <div className="status-block mt-6 text-(--receipt-accent)" id="load-state" role="status" hidden={!loadError}>{loadError}</div>
      </footer>
    </article>
  );
}
