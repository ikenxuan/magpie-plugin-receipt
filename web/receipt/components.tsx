import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import {
  FONTS,
  FONT_REGIONS,
  createBarcode,
  customFontFamily,
  type ReceiptModule,
  type ReceiptOptions,
  type UsageSummary,
} from "../domain/core.ts";
import { receiptFontFamily } from "../domain/fonts.ts";
import { count, moneyParts } from "./format.ts";
import {
  moduleLayoutStyle,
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
      className="col-span-full flex min-w-0 items-baseline justify-between gap-4 pt-1 text-[22px] text-(--receipt-muted)"
      style={{ ...moduleLayoutStyle(module, "flex"), ...moduleTextStyle(module) }}
    >
      <span className="min-w-0">
        {label}（剩余 {count(remaining)} 个）
      </span>
      <span
        className="min-w-0 max-w-full whitespace-nowrap [font-family:var(--receipt-font-values)]"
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
  meta?: string;
  children: ReactNode;
}) {
  const compact = module.id === "calls";
  return (
    <section
      data-receipt-module={module.id}
      data-module-layout={module.appearance?.layout ?? "inherit"}
      data-alignment={module.appearance?.alignment ?? "inherit"}
      className={`receipt-section module-${module.id} min-w-0 border-b-2 border-dashed border-(--receipt-rule) ${compact ? "py-3" : "py-8"}`}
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
          {meta && (
            <small
              className="max-w-[58%] min-w-0 text-right text-[20px] font-normal text-(--receipt-muted) [font-family:var(--receipt-font-values)]"
              style={moduleTitleStyle(module, true)}
            >
              {meta}
            </small>
          )}
        </h3>
      )}
      <div className="receipt-section-body min-w-0">{children}</div>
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
      className={`receipt-call-summary grid min-w-0 ${module.appearance?.layout === "stacked" ? "divide-y" : "divide-x"} divide-dashed divide-(--receipt-rule) text-center`}
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        ...moduleLayoutStyle(module, "summary"),
      }}
    >
      {values.map((item) => (
        <div className="grid min-w-0 grid-cols-1 gap-0.5 px-2" key={item.label}>
          <span className="text-[20px] text-(--receipt-muted)" style={moduleTextStyle(module)}>
            {item.label}
          </span>
          <strong
            className="min-w-0 text-[30px] font-semibold leading-tight whitespace-nowrap [font-family:var(--receipt-font-values)]"
            style={moduleTextStyle(module)}
            data-fit-number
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
      className="barcode-wrap grid min-w-0 grid-cols-1 content-center justify-items-center gap-4 pt-10 pb-6"
      id="barcode-wrap"
    >
      <svg
        id="barcode-svg"
        className="barcode-svg block w-full max-w-[760px]"
        style={{ height }}
        viewBox="0 0 360 100"
        preserveAspectRatio="none"
        role="img"
        aria-label={`装饰性 Code 39 条码 ${barcode.encoded}`}
      >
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
      {module.appearance?.showBarcodeValue !== false && (
        <p
          id="barcode-caption"
          className="m-0 min-w-0 text-center text-[22px] tracking-[.12em] [font-family:var(--receipt-font-barcode)] [overflow-wrap:anywhere]"
        >
          {barcode.encoded}
        </p>
      )}
    </div>
  );
}

export function receiptStyle(options: ReceiptOptions, width: number): CSSProperties {
  const fontStack = (fontId: string) => {
    const builtin = FONTS.find(({ id }) => id === fontId);
    const custom = options.customFonts.find(({ id }) => id === fontId);
    const family = custom ? customFontFamily(custom.assetId) : builtin?.family || "Instrument Sans";
    return receiptFontFamily(family, builtin?.category);
  };
  const style: CSSProperties & Record<`--${string}`, string> = {
    width,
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
  };
  for (const { id } of FONT_REGIONS) {
    const font = options.fontRegions[id];
    style[`--receipt-font-${id}`] = fontStack(font && font !== "inherit" ? font : options.fontId);
  }
  return style;
}

export function useReceiptFrame(paperWidth: number) {
  const previewFrame = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const frame = previewFrame.current;
    const root = frame?.querySelector<HTMLElement>("#receipt-root");
    if (!frame || !root) return;
    const resize = () => {
      const { width, height } = getComputedStyle(root);
      const scale = Math.min(1, parseFloat(width) / paperWidth);
      root.style.transform = `scale(${scale})`;
      frame.style.height = `${Math.ceil(parseFloat(height) * scale)}px`;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    return () => observer.disconnect();
  }, [paperWidth]);
  return previewFrame;
}

export function useReceiptLayout() {
  const article = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const root = article.current;
    if (!root) return;
    const fields = [...root.querySelectorAll<HTMLElement>("[data-fit-number], [data-fit-title]")];
    const fitted = new Map<HTMLElement, { original: string; adjusted: string }>();
    function reset() {
      for (const [field, { original, adjusted }] of fitted) {
        if (field.style.fontSize === adjusted) field.style.fontSize = original;
      }
      fitted.clear();
    }
    function fit() {
      reset();
      const adjustments = fields.map((field) => {
        const available = Math.min(field.clientWidth, field.parentElement!.clientWidth);
        if (!available) return null;
        let required = field.scrollWidth;
        if (field.hasAttribute("data-fit-title")) {
          const range = document.createRange();
          range.selectNodeContents(field);
          const scale = field.getBoundingClientRect().width / field.clientWidth;
          if (scale) required = range.getBoundingClientRect().width / scale;
        } else if (field.classList.contains("total-cost")) {
          const gap = parseFloat(getComputedStyle(field).columnGap);
          required = Array.from(field.children).reduce(
            (width, part) => width + parseFloat(getComputedStyle(part).width) + gap,
            -gap,
          );
        }
        if (required <= available) return null;
        const size = parseFloat(getComputedStyle(field).fontSize);
        const fittedSize = Math.max(1, Math.floor((size * (available - 1)) / required));
        return { field, adjusted: `${fittedSize}px` };
      });
      for (const entry of adjustments) {
        if (!entry) continue;
        const { field, adjusted } = entry;
        fitted.set(field, { original: field.style.fontSize, adjusted });
        field.style.fontSize = adjusted;
      }
    }
    fit();
    document.fonts.addEventListener("loadingdone", fit);
    return () => {
      document.fonts.removeEventListener("loadingdone", fit);
      reset();
    };
  });
  return article;
}
