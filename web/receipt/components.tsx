import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import {
  FONTS,
  FONT_REGIONS,
  RECEIPT_BASE_WIDTH,
  createBarcode,
  customFontFamily,
  type ReceiptModule,
  type ReceiptOptions,
  type UsageSummary,
} from "../domain/core.ts";
import { count, moneyParts } from "./format.ts";
import {
  moduleLayoutStyle,
  moduleListStyle,
  moduleRootStyle,
  moduleTotalCostStyle,
  moduleTextStyle,
  moduleTitleStyle,
  moduleTitleVisible,
} from "./module-style.ts";
import { moduleDisplayTitle } from "../domain/modules.ts";

export type ReceiptLineProps = {
  label: string;
  value: string;
  strong?: boolean;
  hint?: string;
  text?: boolean;
  prefix?: ReactNode;
  valueSuffix?: ReactNode;
};

export function Line({
  label,
  value,
  strong,
  hint,
  text,
  prefix,
  valueSuffix,
  module,
}: ReceiptLineProps & { module: ReceiptModule }) {
  return (
    <div
      className={`receipt-line grid min-w-0 grid-cols-[minmax(0,1fr)_fit-content(62%)] items-baseline gap-x-[20px] leading-[1.45] ${strong ? "strong font-semibold" : ""}`}
      style={{ ...moduleLayoutStyle(module, "line"), ...moduleTextStyle(module) }}
    >
      <span
        className="receipt-line-label flex min-w-0 items-center gap-3 [font-family:var(--receipt-font-body)] [overflow-wrap:anywhere]"
        style={moduleTextStyle(module)}
      >
        {prefix}
        <span className="min-w-0">
          {label}
          {hint && (
            <small
              className="line-hint mt-1 block text-[22px] font-normal text-(--receipt-muted)"
              style={moduleTextStyle(module)}
            >
              {hint}
            </small>
          )}
        </span>
      </span>
      <span
        className={`receipt-line-value min-w-0 text-right [font-family:var(--receipt-font-values)] ${strong ? "text-[34px]" : "text-[.94em]"}`}
        style={moduleTextStyle(module)}
      >
        {text ? (
          value
        ) : (
          <span className="inline-block whitespace-nowrap" data-fit-number>
            {value}
            {valueSuffix}
          </span>
        )}
      </span>
    </div>
  );
}

export function Remainder({
  label,
  remaining,
  amount,
  module,
}: {
  label: string;
  remaining: number;
  amount: string;
  module: ReceiptModule;
}) {
  if (!amount) return null;
  return (
    <div
      className="flex min-w-0 items-baseline justify-between gap-4 pt-1 text-[22px] text-(--receipt-muted)"
      style={{ ...moduleLayoutStyle(module, "flex"), ...moduleTextStyle(module) }}
    >
      <span>
        {label}（剩余 {count(remaining)} 个）
      </span>
      <span
        className="min-w-0 whitespace-nowrap [font-family:var(--receipt-font-values)]"
        data-fit-number
      >
        {amount}
      </span>
    </div>
  );
}

export function Section({
  module,
  meta,
  children,
}: {
  module: ReceiptModule;
  meta: string;
  children: ReactNode;
}) {
  const compact = module.id === "calls";
  return (
    <section
      data-receipt-module={module.id}
      className={`receipt-section module-${module.id} border-b-2 border-dashed border-(--receipt-rule) ${compact ? "py-3" : "py-8"} last:border-b-0 last:pb-0`}
      style={moduleRootStyle(module)}
    >
      {moduleTitleVisible(module) && (
        <h3
          className={`receipt-section-heading ${compact ? "mb-2" : "mb-5"} flex items-baseline justify-between gap-4 text-[28px] font-semibold [font-family:var(--receipt-font-section)]`}
          style={{ ...moduleLayoutStyle(module, "heading"), ...moduleTitleStyle(module) }}
        >
          <span className="receipt-section-heading-title min-w-0">
            {moduleDisplayTitle(module)}
          </span>
          <small
            className="max-w-[58%] min-w-0 text-right text-[20px] font-normal text-(--receipt-muted) [font-family:var(--receipt-font-values)]"
            style={moduleTitleStyle(module, true)}
          >
            {meta}
          </small>
        </h3>
      )}
      {children}
    </section>
  );
}

export function CallSummary({ summary, module }: { summary: UsageSummary; module: ReceiptModule }) {
  const successful = Math.max(0, summary.calls - summary.errors);
  const values = [
    { label: "调用", value: summary.calls },
    { label: "成功", value: successful },
    { label: "错误", value: summary.errors },
  ].filter((item) => item.value > 0);
  const columns = values.length > 0 ? values.length : 1;
  return (
    <div
      className={`grid ${module.appearance?.layout === "stacked" ? "divide-y" : "divide-x"} divide-dashed divide-(--receipt-rule) text-center`}
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        ...moduleLayoutStyle(module, "summary"),
      }}
    >
      {values.map((item) => (
        <div className="grid gap-0.5 px-2" key={item.label}>
          <span className="text-[20px] text-(--receipt-muted)" style={moduleTextStyle(module)}>
            {item.label}
          </span>
          <strong
            className="text-[30px] font-semibold leading-tight [font-family:var(--receipt-font-values)]"
            style={moduleTextStyle(module)}
          >
            {count(item.value)}
          </strong>
        </div>
      ))}
      {!values.length && (
        <span
          className="text-center text-[22px] text-(--receipt-muted)"
          style={moduleTextStyle(module)}
        >
          暂无网关调用
        </span>
      )}
    </div>
  );
}

export function TotalCost({
  total,
  module,
}: {
  total: ReturnType<typeof moneyParts>;
  module: ReceiptModule;
}) {
  return (
    <div
      data-fit-number
      className="total-cost flex min-w-0 items-baseline gap-[.06em] text-[120px] leading-[1.1] whitespace-nowrap [font-family:var(--receipt-font-total)] [&>span]:shrink-0"
      style={moduleTotalCostStyle(module)}
    >
      <span className="currency-mark text-[.5em] font-medium text-(--receipt-accent)">
        {total.symbol}
      </span>
      <span className="amount-integer font-[650] tracking-[-.06em]">{total.integer}</span>
      {total.decimal && (
        <span className="amount-decimal text-[.44em] font-medium tracking-[-.04em]">
          {total.decimal}
        </span>
      )}
    </div>
  );
}

export function Barcode({
  summary,
  module,
  height,
}: {
  summary: UsageSummary;
  module: ReceiptModule;
  height: number;
}) {
  const barcode = createBarcode(
    `MP-${(summary.date || summary.today).replaceAll("-", "")}-${String(summary.calls).padStart(4, "0")}`,
  );
  const scale = 340 / barcode.width;
  return (
    <div
      data-receipt-module="barcode"
      className="barcode-wrap grid min-w-0 gap-4 pt-10 pb-6"
      id="barcode-wrap"
      style={{ ...moduleRootStyle(module), ...moduleListStyle(module) }}
    >
      <svg
        id="barcode-svg"
        className="barcode-svg block w-full"
        style={{ height }}
        viewBox="0 0 360 100"
        preserveAspectRatio="none"
        role="img"
        aria-label={`装饰性 Code 39 条码 ${barcode.encoded}`}
      >
        {moduleTitleVisible(module) && <title>{moduleDisplayTitle(module)}</title>}
        <desc>由日期和调用次数生成的装饰性 Code 39 条码</desc>
        <g id="barcode-bars" shapeRendering="crispEdges" fill="currentColor">
          {barcode.bars.map((bar) => (
            <rect
              key={bar.x}
              className="barcode-bar"
              x={10 + bar.x * scale}
              y={0}
              width={bar.width * scale}
              height={100}
            />
          ))}
        </g>
      </svg>
      <div
        className="flex min-w-0 flex-wrap items-baseline justify-center gap-3 text-center"
        style={moduleLayoutStyle(module, "flex")}
      >
        {moduleTitleVisible(module) && (
          <p
            id="barcode-title"
            className="m-0 min-w-0 text-[28px] font-semibold [font-family:var(--receipt-font-section)] [overflow-wrap:anywhere]"
            style={moduleTitleStyle(module)}
          >
            {moduleDisplayTitle(module)}
          </p>
        )}
        {module.appearance?.showBarcodeValue !== false && (
          <p
            id="barcode-caption"
            className="m-0 min-w-0 text-[22px] tracking-[.12em] [font-family:var(--receipt-font-barcode)] [overflow-wrap:anywhere]"
            style={moduleTextStyle(module)}
          >
            {barcode.encoded}
          </p>
        )}
      </div>
    </div>
  );
}

function stampImageFilter(paper: string): string {
  const channel = (start: number) => parseInt(paper.slice(start, start + 2), 16);
  const brightness = 0.299 * channel(1) + 0.587 * channel(3) + 0.114 * channel(5);
  const darken = "contrast(.65) brightness(.6)";
  return brightness < 128 ? `${darken} invert(1)` : darken;
}

export function receiptStyle(options: ReceiptOptions): CSSProperties {
  const fontStack = (fontId: string) => {
    const builtin = FONTS.find(({ id }) => id === fontId);
    const custom = options.customFonts.find(({ id }) => id === fontId);
    const family = custom ? customFontFamily(custom.assetId) : builtin?.family || "Instrument Sans";
    const pixelFallback =
      builtin?.category === "pixel" && builtin.id !== "fusion-pixel" ? ', "Fusion Pixel"' : "";
    return `"${family}"${pixelFallback}, "Instrument Sans", system-ui, sans-serif`;
  };
  const style: CSSProperties & Record<`--${string}`, string> = {
    width: RECEIPT_BASE_WIDTH,
    fontFamily: fontStack(options.fontId),
    color: options.ink,
    backgroundColor: options.paper,
    backgroundImage: "radial-gradient(#5d4d3010 .55px, transparent .7px)",
    backgroundSize: "4px 4px",
    backgroundRepeat: "repeat",
    "--receipt-paper": options.paper,
    "--receipt-ink": options.ink,
    "--receipt-accent": options.accent,
    "--receipt-muted": "color-mix(in srgb, var(--receipt-ink) 76%, transparent)",
    "--receipt-rule": "color-mix(in srgb, var(--receipt-ink) 22%, transparent)",
    "--receipt-stamp-image-filter": stampImageFilter(options.paper),
  };
  for (const { id } of FONT_REGIONS) {
    const font = options.fontRegions[id];
    style[`--receipt-font-${id}`] = fontStack(font && font !== "inherit" ? font : options.fontId);
  }
  return style;
}

export function useReceiptLayout() {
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
        return { number, size: Math.floor((size * available) / number.scrollWidth) };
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
