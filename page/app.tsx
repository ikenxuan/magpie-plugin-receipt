import {
  DEFAULT_OPTIONS,
  DEFAULT_FONT_REGIONS,
  FONTS,
  FONT_CATEGORIES,
  FONT_REGIONS,
  MAX_CUSTOM_FONTS,
  RECEIPT_BASE_WIDTH,
  createBarcode,
  customFontFamily,
  customFontIdFor,
  fontMimeForAsset,
  getPeriodRange,
  moveModule as moveModuleInList,
  normalizeExtensions,
  normalizeCustomFonts,
  normalizeFontRegions,
  reorderModules,
  resolveReceiptTitle,
  resolveFontId,
  resolveModules,
  setModuleEnabled as setModuleEnabledInList,
  applyModelPricing,
  evaluateBillingExpression,
  resolvePriceModel,
  findCatalogModel,
  normalizeModelCatalog,
  ORIGINAL_PRICE_MODEL,
  summarizeUsage,
  QUICK_PERIODS,
  type BuiltinFont,
  type BillingUsage,
  type CustomFont,
  type ExtensionContext,
  type FontRegionId,
  type ModelCatalogEntry,
  type ModelMapping,
  type PriceConfig,
  type ReceiptModule,
  type ReceiptOptions,
  type UsageSelection,
  type UsageSummary,
  type QuickPeriod,
} from "./core.ts";
import { dataSources, receiptModules } from "./extensions.ts";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import ModelConfig from "./model-config.tsx";
import Workspace from "./workspace.tsx";
import { createTrendChart } from "./trend.ts";

const FONT_LIMIT = 16 * 1024 * 1024;
const MAX_IMAGE_SIDE = 16384;
const MAX_IMAGE_PIXELS = 40_000_000;
type ExportFormat = "png" | "jpeg" | "webp" | "svg";
type AppOptions = ReceiptOptions & Required<Pick<ReceiptOptions, "tokenFormat" | "tokenUnit" | "modelMappings" | "priceConfigUrl">> & { fontData: string; fontFormat: string };
type DisplayMoney = { amount: number; currency: "USD"; rateUnavailable?: boolean } | { amount: number; currency: "CNY"; rate: number };
type MoneyText = { money: DisplayMoney; markup: string; text: string };
type FontDefinition = { id: string; name: string; family: string; category: string };

const EXPORT_MIME: Record<Exclude<ExportFormat, "svg">, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};
const FONT_FORMATS: Record<string, string> = {
  woff2: "font/woff2",
  woff: "font/woff",
  ttf: "font/ttf",
  otf: "font/otf",
};
const FONT_CSS_FORMATS: Record<string, string> = {
  "font/woff2": "woff2",
  "font/woff": "woff",
  "font/ttf": "truetype",
  "font/otf": "opentype",
};
const DEFAULT_PRICE_CONFIG_URL = "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json";
type RuntimeFont = { face: FontFace; data: string; mime: string };
type LayerDrag = {
  pointerId: number;
  row: HTMLLIElement;
  handle: HTMLButtonElement;
  list: HTMLOListElement;
  grabOffsetY: number;
  startY: number;
  pointerY: number;
  originalIds: string[];
  moved: boolean;
  scrollFrame: number;
};
type AppState = {
  options: AppOptions;
  summary: UsageSummary | null;
  selection: UsageSelection;
  timeZone: string;
  today: string;
  visible: boolean;
  loading: boolean;
  refreshRequested: boolean;
  refreshTimer: number | null;
  saveTimer: number | null;
  saving: boolean;
  lastSaveStarted: number;
  savedRevision: number;
  saveRetryDelay: number;
  optionsRevision: number;
  fontRuntime: Map<string, RuntimeFont>;
  layerDrag: LayerDrag | null;
  backgroundData: string;
  backgroundMime: string;
  exporting: boolean;
  extensionData: Record<string, unknown>;
  extensionErrors: Record<string, string>;
  rawSummary: UsageSummary | null;
  officialModelCatalog: ModelCatalogEntry[];
  observedModels: ModelCatalogEntry[];
  modelCatalog: ModelCatalogEntry[];
  modelCatalogError: string;
  priceConfig: PriceConfig | null;
  priceConfigUrl: string;
  priceConfigError: string;
  loadingPriceConfig: boolean;
  eventSource: EventSource | null;
};
type GatewayUsageResponse = { today?: string; zone?: string; [key: string]: unknown };
type ExportResult = { path?: string };
type MagpieBridge = {
  ready: Promise<void>;
  visible?: boolean;
  service?: string;
  options: { get: () => Promise<unknown>; set: (value: ReceiptOptions) => Promise<void> };
  read: (capability: "usage:day", range: { from: string; date: string; tz: string }) => Promise<GatewayUsageResponse>;
  onVisibility: (listener: (visible: boolean) => void) => void;
  image?: { save: (blob: Blob, name: string) => Promise<{ path?: string }> };
};
type UploadAssetResponse = { id: string };

declare global {
  interface Window {
    magpie: MagpieBridge;
  }
}

const magpie = window.magpie;

let embeddedBuiltinFonts: Promise<string> | undefined;
const extensions = normalizeExtensions(dataSources, receiptModules);
const serviceBase = new URL(".", location.href);
const session = document.querySelector<HTMLMetaElement>('meta[name="receipt-session"]')?.content || "";

type InputSelector = "#selected-day" | "#range-start" | "#range-end" | "#brand-name" | "#receipt-title" | "#receipt-note"
  | "#paper-color" | "#ink-color" | "#accent-color" | "#barcode-height" | "#font-file" | "#background-file" | "#apply-uploaded-font";
type SelectSelector = "#currency" | "#decimals" | "#token-format" | "#token-unit" | "#paper-mode" | "#background-fit" | "#global-font"
  | "#export-format" | "#export-scale";
function $(selector: InputSelector): HTMLInputElement;
function $(selector: SelectSelector): HTMLSelectElement;
function $(selector: "#copy-image-button" | "#refresh-button" | "#export-button"): HTMLButtonElement;
function $(selector: "#layer-list"): HTMLOListElement;
function $(selector: "#barcode-bars"): SVGGElement;
function $(selector: "#barcode-svg"): SVGSVGElement;
function $(selector: string): HTMLElement;
function $(selector: string): Element {
  const found = document.querySelector(selector);
  if (!found) throw new Error(`页面缺少必要元素：${selector}`);
  return found;
}

function onField(selector: InputSelector | SelectSelector, type: "input" | "change", handler: (value: string) => void): void {
  const field = $(selector);
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.addEventListener(type, () => handler(field.value));
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const state: AppState = {
  options: normalizeOptions(DEFAULT_OPTIONS),
  summary: null,
  selection: { period: "day", date: "" },
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
  today: "",
  visible: true,
  loading: false,
  refreshRequested: false,
  refreshTimer: null,
  saveTimer: null,
  saving: false,
  lastSaveStarted: 0,
  savedRevision: 0,
  saveRetryDelay: 2000,
  optionsRevision: 0,
  fontRuntime: new Map(),
  layerDrag: null,
  backgroundData: "",
  backgroundMime: "",
  exporting: false,
  extensionData: {},
  extensionErrors: {},
  rawSummary: null,
  officialModelCatalog: [],
  observedModels: [],
  modelCatalog: [],
  modelCatalogError: "",
  priceConfig: null,
  priceConfigUrl: "",
  priceConfigError: "",
  loadingPriceConfig: false,
  eventSource: null,
};
const workspaceRoot = createRoot($("#root"));
flushSync(() => workspaceRoot.render(<Workspace
  onPeriod={periodChanged}
  onApplyRange={applyDateRange}
  onRefresh={refreshUsage}
  onExport={exportReceipt}
  onCopy={copyReceiptImage}
  onRemoveBackground={removeBackground}
/>));
const receipt = $("#receipt");
const modelConfigRoot = createRoot($("#model-config-root"));

function assetURL(folder: string, id: string): string {
  return new URL(`assets/${folder}/${encodeURIComponent(id)}`, serviceBase).href;
}

async function serviceRequest(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  headers.set("X-Receipt-Session", session);
  const response = await fetch(new URL(path, serviceBase), { ...options, headers, cache: "no-store" });
  if (!response.ok) {
    let message = `本地服务请求失败（${response.status}）`;
    try { message = (await response.json()).error || message; } catch { /* Keep the status message. */ }
    throw new Error(message);
  }
  return response;
}

async function uploadAsset(endpoint: string, file: File): Promise<UploadAssetResponse> {
  const url = new URL(`api/${endpoint}`, serviceBase);
  url.searchParams.set("name", file.name || "custom.bin");
  const response = await serviceRequest(url.href, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: file,
  });
  return response.json();
}

async function assetDataURL(folder: string, id: string, mimeType: string): Promise<string> {
  const response = await fetch(assetURL(folder, id), { cache: "force-cache" });
  if (!response.ok) throw new Error("自定义资源文件无法读取。");
  const data = bufferToBase64(await response.arrayBuffer());
  return `data:${mimeType};base64,${data}`;
}

async function refreshExtensions(context: ExtensionContext): Promise<{ data: Record<string, unknown>; errors: Record<string, string> }> {
  const entries = await Promise.all([...extensions.sources].map(async ([id, source]) => {
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("数据源读取超时"));
        }, 10_000);
      });
      const sourceContext = { ...context, signal: controller.signal };
      const value = await Promise.race([source.load(sourceContext), timeout]);
      return [id, value, ""];
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return [id, undefined, message.slice(0, 120)];
    } finally {
      clearTimeout(timer);
    }
  }));
  return {
    data: Object.fromEntries(entries.map(([id, value]) => [id, value])),
    errors: Object.fromEntries(entries.filter(([, , error]) => error).map(([id, , error]) => [id, error])),
  };
}

function escapeHTML(value: unknown): string {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function validColor(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function cleanText(value: unknown, fallback: string, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : fallback;
}

function normalizeOptions(saved: unknown): AppOptions {
  const source: Record<string, unknown> = saved && typeof saved === "object" && !Array.isArray(saved) ? saved as Record<string, unknown> : {};
  const modules = resolveModules(source.modules, extensions.modules).modules.map((module) => ({
    ...module,
    title: cleanText(module.title, module.label, 48) || module.label,
  }));
  const customFonts = normalizeCustomFonts(source.customFonts, {
    assetId: source.customFontId,
    name: source.customFont,
    fontId: source.fontId,
  });
  const availableFontIds = customFonts.map(({ id }) => id);
  const fontId = resolveFontId(source.fontId, customFonts);
  const legacyFontData = typeof source.fontData === "string" && source.fontData.length <= Math.ceil(640 * 1024 * 4 / 3) + 8
    ? source.fontData
    : "";
  const background = typeof source.background === "string" ? source.background : "";
  const currency = typeof source.currency === "string" ? source.currency : "";
  const tokenFormat = typeof source.tokenFormat === "string" ? source.tokenFormat : "";
  const tokenUnit = typeof source.tokenUnit === "string" ? source.tokenUnit : "";
  const backgroundId = typeof source.backgroundId === "string"
    ? source.backgroundId
    : typeof source.customBackground === "string" ? source.customBackground : "";
  const backgroundFit = typeof source.backgroundFit === "string" ? source.backgroundFit : "";
  const modelMappings = Array.isArray(source.modelMappings)
    ? source.modelMappings.map((item: unknown) => {
      const mapping = item && typeof item === "object" && !Array.isArray(item) ? item as Record<string, unknown> : {};
      const ids = Array.isArray(mapping.ids)
        ? [...new Set(mapping.ids.filter((id): id is string => typeof id === "string").flatMap((id) => id.split(/[\r\n,，]+/)).map((id) => id.trim().slice(0, 160)).filter(Boolean))].slice(0, 64)
        : [];
      return {
        name: typeof mapping.name === "string" ? mapping.name.trim().slice(0, 80) : "",
        priceModel: typeof mapping.priceModel === "string" ? mapping.priceModel.trim().slice(0, 160) : "",
        ids,
      };
    }).filter((mapping) => mapping.name && mapping.ids.length).slice(0, 200)
    : [];

  return {
    ...DEFAULT_OPTIONS,
    ...source,
    brand: cleanText(source.brand, DEFAULT_OPTIONS.brand, 40) || DEFAULT_OPTIONS.brand,
    receiptTitle: cleanText(source.receiptTitle, DEFAULT_OPTIONS.receiptTitle, 40) || DEFAULT_OPTIONS.receiptTitle,
    note: cleanText(source.note, DEFAULT_OPTIONS.note, 100),
    modules,
    background: ["paper", "solid", "transparent", "image"].includes(background) ? background : DEFAULT_OPTIONS.background,
    paper: validColor(source.paper, DEFAULT_OPTIONS.paper),
    ink: validColor(source.ink, DEFAULT_OPTIONS.ink),
    accent: validColor(source.accent, DEFAULT_OPTIONS.accent),
    currency: ["auto", "USD", "CNY"].includes(currency) ? currency : "auto",
    decimals: [2, 3, 4, 6].includes(Number(source.decimals)) ? Number(source.decimals) : 4,
    tokenFormat: ["grouped", "compact", "full"].includes(tokenFormat) ? tokenFormat : "grouped",
    tokenUnit: ["auto", "tokens", "thousands", "millions", "billions"].includes(tokenUnit) ? tokenUnit : "auto",
    barcodeHeight: Math.max(64, Math.min(240, Number(source.barcodeHeight) || DEFAULT_OPTIONS.barcodeHeight)),
    customFont: cleanText(source.customFont, "", 100),
    customFontId: customFonts[0]?.assetId || "",
    fontData: legacyFontData,
    fontFormat: typeof source.fontFormat === "string" && Object.values(FONT_FORMATS).includes(source.fontFormat) ? source.fontFormat : "",
    fontId,
    fontRegions: normalizeFontRegions(source.fontRegions, availableFontIds),
    customFonts,
    backgroundId: /^[a-f0-9]{64}\.(?:png|jpeg|webp)$/.test(backgroundId) ? backgroundId : "",
    backgroundFit: ["cover", "contain", "repeat"].includes(backgroundFit) ? backgroundFit : "cover",
    priceConfigUrl: typeof source.priceConfigUrl === "string" && source.priceConfigUrl.trim()
      ? source.priceConfigUrl.trim().slice(0, 500)
      : DEFAULT_PRICE_CONFIG_URL,
    modelMappings,
  };
}

async function loadPriceConfig(force = false): Promise<void> {
  const url = state.options?.priceConfigUrl;
  if (!url || (!force && url === state.priceConfigUrl && state.priceConfig)) return;
  state.priceConfigUrl = url;
  state.priceConfigError = "";
  renderModelCatalog();
  try {
    let config: PriceConfig;
    if (url === DEFAULT_PRICE_CONFIG_URL) {
      const endpoint = new URL("api/metadata/prices", serviceBase);
      if (force) endpoint.searchParams.set("refresh", "1");
      config = await (await serviceRequest(endpoint.href)).json() as PriceConfig;
    } else {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      config = await response.json() as PriceConfig;
    }
    const expressions = config?.data?.billing_expr || config?.billing_expr;
    if (!expressions || typeof expressions !== "object" || Array.isArray(expressions)) throw new Error("接口中未找到 billing_expr 模型价格表");
    state.priceConfig = config;
    renderModelCatalog();
    if (state.rawSummary) {
      state.summary = applyModelPricing(state.rawSummary, state.options, state.priceConfig, new Date(), state.officialModelCatalog);
      renderReceipt();
    }
  } catch (error) {
    state.priceConfigError = errorMessage(error);
    renderModelCatalog();
  }
}

async function loadModelCatalog(): Promise<void> {
  try {
    const vendorEndpoint = new URL("api/metadata/vendors", serviceBase);
    const modelEndpoint = new URL("api/metadata/models", serviceBase);
    const [vendorsResponse, modelsResponse] = await Promise.all([
      serviceRequest(vendorEndpoint.href),
      serviceRequest(modelEndpoint.href),
    ]);
    if (!vendorsResponse.ok || !modelsResponse.ok) throw new Error("模型目录请求失败");
    const [vendorsPayload, modelsPayload] = await Promise.all([vendorsResponse.json(), modelsResponse.json()]) as [unknown, unknown];
    const vendorRows = vendorsPayload && typeof vendorsPayload === "object" && "data" in vendorsPayload && Array.isArray(vendorsPayload.data)
      ? vendorsPayload.data as Array<Record<string, unknown>>
      : [];
    const vendors = new Map(vendorRows
      .filter((vendor): vendor is Record<string, unknown> & { name: string } => typeof vendor.name === "string")
      .map((vendor) => [vendor.name, vendor] as const));
    state.officialModelCatalog = normalizeModelCatalog(modelsPayload)
      .map((model) => ({ ...model, vendorInfo: vendors.get(model.vendor) }))
      .sort((a, b) => a.vendor.localeCompare(b.vendor, "zh-CN") || a.name.localeCompare(b.name, "zh-CN") || a.id.localeCompare(b.id));
    state.modelCatalogError = "";
  } catch (error) {
    state.officialModelCatalog = [];
    state.modelCatalogError = errorMessage(error);
  }
  renderModelCatalog();
}

function localDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: state.timeZone || undefined,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function count(value: unknown): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.max(0, Number(value) || 0));
}

function formatTokens(value: unknown): string {
  const number = Math.max(0, Number(value) || 0);
  const unit = state.options?.tokenUnit || "auto";
  const format = state.options?.tokenFormat || "grouped";
  let divisor = 1;
  let suffix = " tokens";
  if (unit === "thousands") { divisor = 1_000; suffix = "K tokens"; }
  if (unit === "millions") { divisor = 1_000_000; suffix = "M tokens"; }
  if (unit === "billions") { divisor = 1_000_000_000; suffix = "B tokens"; }
  if (unit === "auto" && format !== "grouped") {
    if (number >= 1_000_000_000) { divisor = 1_000_000_000; suffix = "B tokens"; }
    else if (number >= 1_000_000) { divisor = 1_000_000; suffix = "M tokens"; }
    else if (number >= 1_000) { divisor = 1_000; suffix = "K tokens"; }
  }
  const scaled = number / divisor;
  const digits = divisor === 1 ? 0 : (scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2);
  const text = format === "grouped" && divisor === 1
    ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(number)
    : new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(scaled);
  return format === "full" ? `${text} ${suffix}` : (format === "compact" || divisor > 1 ? `${text}${suffix.replace(" tokens", "")}` : text);
}

function displayMoney(usdValue: number): DisplayMoney {
  const summary = state.summary;
  const requested = state.options.currency;
  const target = requested === "auto" ? summary?.currency ?? "USD" : requested;

  if (target === "CNY" && summary && summary.rate > 0) {
    return { amount: Math.max(0, usdValue) * summary.rate, currency: "CNY", rate: summary.rate };
  }

  if (target === "CNY") {
    return { amount: Math.max(0, usdValue), currency: "USD", rateUnavailable: true };
  }

  return { amount: Math.max(0, usdValue), currency: "USD" };
}

function moneyText(usdValue: number): MoneyText {
  const money = displayMoney(usdValue);
  const formatted = money.amount.toFixed(state.options.decimals);
  const [integer, fraction] = formatted.split(".");
  const groupedInteger = count(integer);
  const symbol = money.currency === "CNY" ? "¥" : "$";
  return {
    money,
    markup: `<span class="currency-mark">${symbol}</span><span class="amount-integer">${groupedInteger}</span><span class="amount-decimal">.${fraction}</span>`,
    text: `${symbol}${groupedInteger}.${fraction}`,
  };
}

function moneyLine(usdValue: number): string {
  return moneyText(usdValue).text;
}

function extensionField(source: unknown, field: string): unknown {
  return field.split(".").reduce<unknown>((value, part) => {
    if (!value || typeof value !== "object" || !Object.hasOwn(value, part)) return undefined;
    return (value as Record<string, unknown>)[part];
  }, source);
}

function extensionModule(module: ReceiptModule): string {
  const source = module.source || "";
  const value = extensionField(state.extensionData[source], module.field || "");
  const error = state.extensionErrors[source];
  let formatted = "—";
  if (value !== undefined && value !== null) {
    if (module.format === "money") formatted = moneyLine(Number(value) || 0);
    else if (module.format === "tokens") formatted = formatTokens(value);
    else if (module.format === "number") formatted = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 }).format(Number(value) || 0);
    else formatted = (typeof value === "object" ? JSON.stringify(value) : String(value)).slice(0, 120);
  }
  const detail = error ? `数据源不可用 · ${error}` : module.valueLabel || "";
  return moduleSection(module, source.toUpperCase(), `<div class="receipt-lines">${receiptLine(detail, formatted)}</div>`);
}

function receiptLine(label: string, value: string, options: { strong?: boolean; hint?: string } = {}): string {
  const classes = options.strong ? "receipt-line strong" : "receipt-line";
  const hint = options.hint ? `<small class="line-hint">${escapeHTML(options.hint)}</small>` : "";
  return `<div class="${classes}"><span class="receipt-line-label">${escapeHTML(label)}${hint}</span><span class="receipt-line-value">${escapeHTML(value)}</span></div>`;
}

function moduleSection(module: ReceiptModule, meta: string, content: string, extraClass = ""): string {
  return `<section class="receipt-module module-${module.id} ${extraClass}"><div class="module-heading"><span class="module-heading-title">${escapeHTML(module.title)}</span><small>${escapeHTML(meta)}</small></div>${content}</section>`;
}

function costModule(module: ReceiptModule, summary: UsageSummary): string {
  const total = moneyText(summary.cost);
  const costPerCall = summary.calls ? moneyLine(summary.cost / summary.calls) : moneyLine(0);
  const moneyNote = total.money.currency === "CNY"
    ? `按 Magpie 当前汇率 ${total.money.rate.toFixed(4)} CNY / USD`
    : total.money.rateUnavailable
      ? "当前汇率不可用，金额以 USD 显示"
      : "Magpie 用量统计 · USD";
  const content = `<div class="total-cost">${total.markup}</div><div class="cost-caption"><span>${count(summary.calls)} 次网关调用</span><span>${escapeHTML(moneyNote)}</span></div><div class="receipt-lines cost-supporting-lines">${receiptLine("平均每次调用", costPerCall)}${receiptLine("未计价调用", count(summary.unpriced))}</div>`;
  return moduleSection(module, total.money.currency, content, "cost-module");
}

function tokensModule(module: ReceiptModule, summary: UsageSummary): string {
  const content = `<div class="receipt-lines">${receiptLine("Token 合计", formatTokens(summary.totalTokens), { strong: true })}${receiptLine("输入", formatTokens(summary.input))}${receiptLine("输出", formatTokens(summary.output), { hint: summary.reasoning ? `推理 ${formatTokens(summary.reasoning)}` : "" })}${receiptLine("缓存读取", formatTokens(summary.cacheRead))}${receiptLine("缓存写入", formatTokens(summary.cacheWrite))}</div>`;
  return moduleSection(module, "TOKENS", content);
}

function callsModule(module: ReceiptModule, summary: UsageSummary): string {
  const successful = Math.max(0, summary.calls - summary.errors);
  const content = `<div class="receipt-lines">${receiptLine("调用总数", count(summary.calls), { strong: true })}${receiptLine("成功响应", count(successful))}${receiptLine("错误响应", count(summary.errors))}</div>`;
  return moduleSection(module, "REQUESTS", content);
}

function cacheModule(module: ReceiptModule, summary: UsageSummary): string {
  const content = `<div class="receipt-lines">${receiptLine("缓存读取", count(summary.cacheRead), { strong: true })}${receiptLine("缓存写入", count(summary.cacheWrite))}${receiptLine("缓存状态未知", count(summary.cacheUnknown))}</div>`;
  return moduleSection(module, "CACHE TOKENS", content);
}

function modelsModule(module: ReceiptModule, summary: UsageSummary): string {
  const items = summary.models.slice(0, 7);
  const rows = items.map((model) => receiptLine(model.name, moneyLine(model.cost), { hint: `${count(model.calls)} 次 · ${formatTokens(model.tokens)}` }));
  if (!rows.length) rows.push(receiptLine("暂无模型调用", moneyLine(0)));
  const omitted = `${count(items.length)} 个模型分项`;
  if (summary.models.length > items.length || summary.modelDetailsIncomplete) {
    rows.push(receiptLine("其余模型费用", moneyLine(Math.max(0, summary.cost - items.reduce((sum, model) => sum + model.cost, 0)))));
  }
  return moduleSection(module, omitted, `<div class="receipt-lines model-lines">${rows.join("")}</div>`);
}

function agentsModule(module: ReceiptModule, summary: UsageSummary): string {
  const items = summary.agents.slice(0, 7);
  const rows = items.map((agent) => receiptLine(agent.name, moneyLine(agent.cost), { hint: `${count(agent.calls)} 次 · ${formatTokens(agent.tokens)}` }));
  if (!rows.length) rows.push(receiptLine("暂无应用调用", moneyLine(0)));
  if (summary.agents.length > items.length || summary.moreAgents) {
    rows.push(receiptLine("其余应用费用", moneyLine(Math.max(0, summary.cost - items.reduce((sum, agent) => sum + agent.cost, 0)))));
  }
  const omitted = `${count(items.length)} 个应用分项`;
  return moduleSection(module, omitted, `<div class="receipt-lines agent-lines">${rows.join("")}</div>`);
}

function trendModule(module: ReceiptModule, summary: UsageSummary): string {
  const chart = createTrendChart(
    summary.days,
    summary.from,
    summary.date,
    "费用趋势",
    moneyLine,
  );
  return moduleSection(module, "SPEND BY PERIOD", chart);
}

function noteModule(module: ReceiptModule): string {
  return moduleSection(module, "PERSONAL NOTE", `<p class="receipt-note-text">${escapeHTML(state.options.note || "")}</p>`);
}

function renderBarcode(summary: UsageSummary): void {
  const barcodeWrap = receipt.querySelector("#barcode-wrap");
  if (!barcodeWrap) return;
  const barcode = createBarcode(`MP-${(summary.date || summary.today).replaceAll("-", "")}-${String(summary.calls).padStart(4, "0")}`);
  const group = $("#barcode-bars");
  const scale = 340 / barcode.width;
  const bars = barcode.bars.map(({ x, width }) => {
    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("class", "barcode-bar");
    rect.setAttribute("x", String(10 + x * scale));
    rect.setAttribute("y", "0");
    rect.setAttribute("width", String(width * scale));
    rect.setAttribute("height", "100");
    return rect;
  });
  group.replaceChildren(...bars);
  $("#barcode-caption").textContent = barcode.encoded;
  $("#barcode-svg").setAttribute("aria-label", `装饰性 Code 39 条码 ${barcode.encoded}`);
}

function fontDefinition(fontId: string): BuiltinFont | FontDefinition | null {
  const builtin = FONTS.find(({ id }) => id === fontId);
  if (builtin) return builtin;
  const custom = state.options?.customFonts?.find(({ id }) => id === fontId);
  if (!custom) return null;
  return {
    id: custom.id,
    name: custom.name,
    family: customFontFamily(custom.assetId),
    category: "custom",
  };
}

function fontStack(fontId: string): string {
  const definition = fontDefinition(fontId);
  if (!definition) return '"Instrument Sans", sans-serif';
  return `"${definition.family}", "Instrument Sans", sans-serif`;
}

function resolvedRegionFont(regionId: FontRegionId): string {
  const selected = state.options?.fontRegions?.[regionId];
  return selected && selected !== "inherit" ? selected : state.options.fontId;
}

function updateReceiptAppearance(): void {
  const hasImage = state.options.background === "image" && state.options.backgroundId;
  receipt.dataset.background = state.options.background === "image" && !hasImage ? "paper" : state.options.background;
  $("#receipt-frame").dataset.background = receipt.dataset.background;
  receipt.style.setProperty("--receipt-paper", state.options.paper);
  receipt.style.setProperty("--receipt-ink", state.options.ink);
  receipt.style.setProperty("--receipt-accent", state.options.accent);
  receipt.style.setProperty("--barcode-height", `${state.options.barcodeHeight}px`);
  receipt.style.setProperty("--receipt-background-image", hasImage ? `url("${assetURL("backgrounds", state.options.backgroundId)}")` : paperTexture());
  const texture = state.options.background === "paper";
  receipt.style.setProperty("--receipt-background-size", texture ? "4px 4px" : state.options.backgroundFit === "repeat" ? "auto" : state.options.backgroundFit);
  receipt.style.setProperty("--receipt-background-repeat", texture || state.options.backgroundFit === "repeat" ? "repeat" : "no-repeat");
  receipt.style.setProperty("--receipt-font", fontStack(state.options.fontId));
  receipt.style.setProperty("--receipt-font-default", fontStack(state.options.fontId));
  for (const region of FONT_REGIONS) {
    receipt.style.setProperty(`--receipt-font-${region.id}`, fontStack(resolvedRegionFont(region.id)));
  }
}

function paperTexture(): string {
  return state.options.background === "paper"
    ? "radial-gradient(#5d4d3010 .55px, transparent .7px)"
    : "none";
}

function barcodeModule(module: ReceiptModule): string {
  return `<div class="barcode-wrap" id="barcode-wrap"><svg id="barcode-svg" class="barcode-svg" viewBox="0 0 360 100" preserveAspectRatio="none" role="img"><title>${escapeHTML(module.title)}</title><desc>由日期和调用次数生成的装饰性 Code 39 条码</desc><g id="barcode-bars" shape-rendering="crispEdges"></g></svg><p id="barcode-caption" class="barcode-caption"></p></div>`;
}

function footerModule(): string {
  return '<div class="footer-credit"><span>MAGPIE / USAGE RECEIPT</span><span>THANK YOU</span></div>';
}

function moduleIcon(moduleId: string): string {
  const icons: Record<string, string> = {
    cost: '<path d="M10 3.2v13.6M13.4 6.2c-.7-.9-1.9-1.4-3.4-1.4-2 0-3.4 1-3.4 2.5 0 3.5 6.8 1.6 6.8 5.1 0 1.5-1.4 2.6-3.5 2.6-1.6 0-3-.6-3.8-1.7"/>',
    tokens: '<path d="M4 6.2h12M4 10h8M4 13.8h10"/><circle cx="15.5" cy="10" r="1.1" fill="currentColor" stroke="none"/>',
    calls: '<path d="M5.2 4.2 8 9l-2.2 2.2c1.1 2.2 2.8 3.9 5 5L13 14l4.8 2.8-1 2.2c-.5 1-1.7 1.4-2.8 1-4.6-1.6-8.2-5.2-9.8-9.8-.4-1.1 0-2.3 1-2.8Z" transform="translate(0 -1.5) scale(.92)"/>',
    cache: '<ellipse cx="10" cy="5.5" rx="6" ry="2.5"/><path d="M4 5.5v4.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V5.5M4 10v4.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V10"/>',
    models: '<rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1.2"/><rect x="11" y="3.5" width="5.5" height="5.5" rx="1.2"/><rect x="3.5" y="11" width="5.5" height="5.5" rx="1.2"/><rect x="11" y="11" width="5.5" height="5.5" rx="1.2"/>',
    agents: '<circle cx="10" cy="6.2" r="2.8"/><path d="M4.5 16.2c.5-3 2.6-4.7 5.5-4.7s5 1.7 5.5 4.7"/>',
    trend: '<path d="M3.5 15.5h13M5.5 12.5v-3M9 12.5V6.5M12.5 12.5v-5M16 12.5V4"/>',
    note: '<path d="M5 4.5h10v8.2l-3 2.8H5Z"/><path d="M7.5 7.5h5M7.5 10h3.5"/>',
    barcode: '<path d="M4 5v10M6.5 5v10M9 5v10M12 5v10M14 5v10M16 5v10"/>',
    footer: '<path d="M4 6h12M4 10h12M4 14h7"/>',
  };
  return `<svg class="module-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${icons[moduleId] || '<rect x="4" y="4" width="12" height="12" rx="2"/><path d="M7 10h6"/>'}</svg>`;
}

function enabledModules(): ReceiptModule[] {
  return state.options.modules.filter((module) => module.enabled);
}

function updateModuleList(): void {
  const layers = $("#layer-list");
  const library = $("#module-library");
  const enabled = enabledModules();
  const disabled = state.options.modules.filter((module) => !module.enabled);
  const enabledCount = $("#enabled-module-count");
  const libraryCount = $("#library-module-count");
  if (enabledCount) enabledCount.textContent = `${enabled.length} 个模块`;
  if (libraryCount) libraryCount.textContent = `${disabled.length} 个可用`;
  if (layers) {
    layers.innerHTML = enabled.length
      ? enabled.map((module, index) => `
        <li class="layer-row" data-module-id="${escapeHTML(module.id)}">
          <button class="layer-handle" type="button" data-drag-handle aria-label="拖动调整${escapeHTML(module.title)}的位置" title="拖动排序">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor"><circle cx="7" cy="5" r="1.3"/><circle cx="13" cy="5" r="1.3"/><circle cx="7" cy="10" r="1.3"/><circle cx="13" cy="10" r="1.3"/><circle cx="7" cy="15" r="1.3"/><circle cx="13" cy="15" r="1.3"/></svg>
          </button>
          <span class="layer-index">${String(index + 1).padStart(2, "0")}</span>
          <span class="layer-symbol">${moduleIcon(module.id)}</span>
          <div class="layer-copy">
            <input class="module-title" type="text" maxlength="48" aria-label="${escapeHTML(module.label)}显示名称" value="${escapeHTML(module.title)}">
            <small>${escapeHTML(module.description || "自定义数据模块")}</small>
          </div>
          <div class="layer-actions">
            <button class="icon-action" type="button" data-move="up" aria-label="上移${escapeHTML(module.title)}" title="上移" ${index === 0 ? "disabled" : ""}>
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5-5 5 5"/></svg>
              <span>上移</span>
            </button>
            <button class="icon-action" type="button" data-move="down" aria-label="下移${escapeHTML(module.title)}" title="下移" ${index === enabled.length - 1 ? "disabled" : ""}>
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m5 8 5 5 5-5"/></svg>
              <span>下移</span>
            </button>
            <button class="icon-action remove-action" type="button" data-remove-module aria-label="从票面移除${escapeHTML(module.title)}" title="从票面移除">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M5 5l10 10M15 5 5 15"/></svg>
              <span>移除</span>
            </button>
          </div>
        </li>`).join("")
      : `<li class="layer-empty"><strong>票面还是空的</strong><span>从下方组件库添加一个模块。</span></li>`;
  }
  if (library) {
    library.innerHTML = disabled.length
      ? disabled.map((module) => `
        <li class="library-row" data-module-id="${escapeHTML(module.id)}">
          <span class="library-symbol">${moduleIcon(module.id)}</span>
          <div class="library-copy">
            <strong>${escapeHTML(module.title)}</strong>
            <small>${escapeHTML(module.description || "自定义数据模块")}</small>
          </div>
          <button class="add-module-button" type="button" data-add-module aria-label="添加${escapeHTML(module.title)}到票面">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M10 4v12M4 10h12"/></svg>
            <span>添加</span>
          </button>
        </li>`).join("")
      : `<li class="library-empty"><span>所有模块都已在票面中。</span></li>`;
  }
  const noteEnabled = state.options.modules.some((module) => module.id === "note" && module.enabled);
  const barcodeEnabled = state.options.modules.some((module) => module.id === "barcode" && module.enabled);
  const noteField = $("#note-field");
  const barcodeField = $("#barcode-field");
  if (noteField) noteField.hidden = !noteEnabled;
  if (barcodeField) barcodeField.hidden = !barcodeEnabled;
}

function updateModelMappingList() {
  if (!modelConfigRoot || !state.options) return;
  const expressions = state.priceConfig?.data?.billing_expr || state.priceConfig?.billing_expr || {};
  const observedIDs = new Set(state.observedModels.map((item) => item.id));
  const catalog = [
    ...state.observedModels.map((item) => ({ ...item, observed: true })),
    ...state.officialModelCatalog
      .filter((item) => !observedIDs.has(item.id))
      .map((item) => ({ ...item, observed: false })),
  ];
  const priceModelOptions = Object.keys(expressions)
    .sort((first, second) => first.localeCompare(second, "zh-CN"))
    .map((id) => {
      const item = findCatalogModel(state.officialModelCatalog, id);
      const details = item?.description ? ` · ${item.description}` : "";
      return { id, label: `${item?.vendor ? `${item.vendor} · ` : ""}${id}${details}` };
    });
  const summary = state.summary;
  const mappings = state.options.modelMappings.map((mapping) => {
    const priceModel = mapping.priceModel === ORIGINAL_PRICE_MODEL
      ? ORIGINAL_PRICE_MODEL
      : mapping.priceModel || resolvePriceModel(mapping.name, mapping.ids, state.priceConfig, state.officialModelCatalog);
    const usageCost = summary?.models.find((item) => item.name === mapping.name)?.cost;
    return {
      ...mapping,
      priceModel,
      priceSummary: priceModel === ORIGINAL_PRICE_MODEL
        ? "归并模型 ID，并保留每个上游记录中的原始费用。"
        : priceModel
          ? priceModelSummary(priceModel, usageCost)
          : "没有匹配到价格模型；保留 Magpie 原始费用。",
    };
  });
  let priceStatus = state.priceConfigError;
  if (!priceStatus && state.priceConfig) {
    priceStatus = `${catalog.length ? `${state.modelCatalog.length} 个模型已读取 · ` : ""}${priceModelOptions.length} 个官方价格条目已载入。`;
  }
  modelConfigRoot.render(<ModelConfig
    catalog={catalog}
    mappings={mappings}
    priceModelOptions={priceModelOptions}
    priceStatus={priceStatus || "正在读取模型目录和价格…"}
    priceUrl={state.options.priceConfigUrl}
    loadingPrice={state.loadingPriceConfig === true}
    modelCatalogError={state.modelCatalogError}
    resolvePrice={(name, ids) => resolvePriceModel(name, ids, state.priceConfig, state.officialModelCatalog)}
    describePrice={(priceModel) => priceModel ? priceModelSummary(priceModel) : ""}
    describeDraft={(priceModel, name, ids) => {
      const base = priceModel ? priceModelSummary(priceModel) : "没有自动匹配到价格。归并仍会生效，费用会保留上游原始记录。";
      if (!priceModel || !state.rawSummary || !name || !ids.length) return base;
      const merged = applyModelPricing(state.rawSummary, {
        ...state.options,
        modelMappings: [
          ...state.options.modelMappings.filter((mapping) => mapping.name.toLowerCase() !== name.toLowerCase()),
          { name, ids, priceModel },
        ],
      }, state.priceConfig, new Date(), state.officialModelCatalog);
      const estimate = merged.models.find((item) => item.name === name)?.cost;
      return estimate !== undefined && Number.isFinite(estimate)
        ? `${base} · 当前区间 ${moneyLine(estimate)}。时段价格按当前 UTC 档位估算。`
        : base;
    }}
    onAddMapping={(mapping) => saveModelMappings([
      ...state.options.modelMappings.filter((item) => item.name.toLowerCase() !== mapping.name.toLowerCase()),
      mapping,
    ].slice(0, 200))}
    onRemoveMapping={(index) => saveModelMappings(state.options.modelMappings.filter((_, itemIndex) => itemIndex !== index))}
    onRemoveMappingID={(index, id) => {
      const mappings = [...state.options.modelMappings];
      const ids = mappings[index]?.ids.filter((item) => item !== id);
      if (!ids?.length) mappings.splice(index, 1);
      else mappings[index] = { ...mappings[index], ids };
      saveModelMappings(mappings);
    }}
    onRenameMapping={(index, name) => {
      const mappings = [...state.options.modelMappings];
      if (mappings.some((item, itemIndex) => itemIndex !== index && item.name.toLowerCase() === name.toLowerCase())) return;
      mappings[index] = { ...mappings[index], name };
      saveModelMappings(mappings);
    }}
    onSelectPrice={(index, priceModel) => {
      const mappings = [...state.options.modelMappings];
      mappings[index] = { ...mappings[index], priceModel };
      saveModelMappings(mappings);
    }}
    onUpdatePriceUrl={(priceUrl) => {
      const value = priceUrl.trim().slice(0, 500);
      if (!/^https:\/\//i.test(value) || value === state.options.priceConfigUrl) return;
      setOption("priceConfigUrl", value);
      void refreshUsage();
    }}
    onReloadPrice={async () => {
      state.loadingPriceConfig = true;
      updateModelMappingList();
      try {
        await loadPriceConfig(true);
        await refreshUsage();
      } finally {
        state.loadingPriceConfig = false;
        updateModelMappingList();
      }
    }}
  />);
}

function renderModelCatalog() {
  const unique = new Map<string, ModelCatalogEntry>();
  for (const item of state.officialModelCatalog) {
    if (item?.id && !unique.has(item.id)) unique.set(item.id, item);
  }
  for (const item of state.observedModels) {
    if (item?.id && !unique.has(item.id)) unique.set(item.id, item);
  }
  state.modelCatalog = [...unique.values()];
  updateModelMappingList();
}

function priceModelSummary(id: string, usageCost?: number, automatic = false): string {
  if (id === ORIGINAL_PRICE_MODEL) return "保留每个上游模型记录中的原始费用。";
  const expressions = state.priceConfig?.data?.billing_expr || state.priceConfig?.billing_expr || {};
  const expression = expressions[id] || "";
  const item = findCatalogModel(state.officialModelCatalog, id);
  const rates = expression ? ([
    ["输入", { input: 1_000_000 }],
    ["输出", { output: 1_000_000 }],
    ["缓存读", { cacheRead: 1_000_000 }],
  ] as const).map(([label, usage]) => `${label} ${formatUSD(evaluateSafely(expression, usage))}`).join(" · ") : "费率不可用";
  const cost = usageCost !== undefined && Number.isFinite(usageCost) && state.summary ? ` · 当前区间估算 ${moneyLine(usageCost)}` : "";
  const metadata = [item?.vendorInfo?.description, item?.description, item?.tags?.join(" · ")].filter(Boolean).join(" · ");
  const period = /\b(?:weekday|hour)\s*\(/.test(expression) ? "当前 UTC 时段" : "当前价格";
  return `${automatic ? "自动匹配" : "计价模型"}：${item?.vendor ? `${item.vendor} · ` : ""}${id} · ${period} · ${rates} USD / 百万 token${metadata ? ` · ${metadata}` : ""}${cost}`;
}

function evaluateSafely(expression: string, usage: BillingUsage): number {
  try {
    return evaluateBillingExpression(expression, usage, new Date());
  } catch {
    return 0;
  }
}

function formatUSD(value: number): string {
  return `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(Math.max(0, Number(value) || 0))}`;
}

function saveModelMappings(mappings: ModelMapping[]): void {
  state.options.modelMappings = mappings;
  state.optionsRevision += 1;
  updateModelMappingList();
  if (state.rawSummary) state.summary = applyModelPricing(state.rawSummary, state.options, state.priceConfig, new Date(), state.officialModelCatalog);
  renderReceipt();
  scheduleSave();
  void refreshUsage();
}

function renderReceipt() {
  if (!state.summary || !state.options) return;
  const summary = state.summary;
  const selected = state.options.modules.filter((module) => module.enabled);
  const moduleMarkup = selected.map((module) => {
    switch (module.id) {
      case "cost": return costModule(module, summary);
      case "tokens": return tokensModule(module, summary);
      case "calls": return callsModule(module, summary);
      case "cache": return cacheModule(module, summary);
      case "models": return modelsModule(module, summary);
      case "agents": return agentsModule(module, summary);
      case "trend": return trendModule(module, summary);
      case "note": return noteModule(module);
      case "barcode": return barcodeModule(module);
      case "footer": return footerModule();
      default: return module.source ? extensionModule(module) : "";
    }
  }).join("");

  $("#receipt-brand").textContent = state.options.brand;
  $("#receipt-title-text").textContent = resolveReceiptTitle(
    state.options.receiptTitle,
    state.selection,
    summary.today || state.today || localDate(),
  );
  const allHistory = state.selection.period === "all" || summary.from === "all";
  const start = allHistory && !validDate(summary.from)
    ? summary.days.map(({ date }) => date).filter(validDate).sort()[0]
    : summary.from;
  const rangeText = start === summary.date ? start : `${start || "—"} — ${summary.date || "—"}`;
  $("#receipt-period-text").textContent = allHistory
    ? start ? `全部历史 · ${rangeText}` : "全部历史"
    : rangeText;
  $("#receipt-sections").innerHTML = moduleMarkup || `<div class="empty-state"><p>小票内容已隐藏</p><small>在模块设置中重新启用一个数据模块</small></div>`;
  $("#unpriced-note").hidden = summary.unpriced === 0 && !state.priceConfigError;
  $("#unpriced-note").textContent = state.priceConfigError
    ? `价格配置读取失败，已保留网关原始费用 · ${state.priceConfigError}`
    : `${count(summary.unpriced)} 次调用缺少价格，未计入已知费用。`;
  $("#load-state").hidden = true;
  updateReceiptAppearance();
  renderBarcode(summary);
  fitTotalCost();
  fitReceiptPreview();
}

function fitTotalCost() {
  const total = receipt.querySelector<HTMLElement>(".total-cost");
  if (!total) return;
  total.style.removeProperty("font-size");
  const styles = getComputedStyle(total);
  const gaps = parseFloat(styles.gap) * (total.children.length - 1);
  const naturalWidth = [...total.children].reduce((width, child) => width + child.scrollWidth, 0);
  const available = total.clientWidth - gaps;
  if (naturalWidth > available && available > 0) {
    total.style.fontSize = `${Math.floor(parseFloat(styles.fontSize) * available / naturalWidth)}px`;
  }
}

function fitReceiptPreview() {
  const frame = $("#receipt-frame");
  const scale = Math.min(1, frame.clientWidth / RECEIPT_BASE_WIDTH);
  receipt.style.transform = `scale(${scale})`;
  frame.style.height = `${Math.ceil(receipt.offsetHeight * scale)}px`;
}

function setConnection(status: "live" | "connecting" | "error", label: string): void {
  const indicator = $("#connection-indicator");
  indicator.dataset.state = status;
  $("#connection-indicator span").textContent = label;
}

function updateLastUpdated() {
  const label = new Intl.DateTimeFormat("zh-CN", {
    timeZone: state.timeZone || undefined,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());
  $("#last-updated").textContent = `更新于 ${label}`;
}

function setDateError(message = "") {
  $("#date-error").textContent = message;
}

function exportFormat(value: string): ExportFormat {
  return value === "jpeg" || value === "webp" || value === "svg" ? value : "png";
}

function setActivePeriod() {
  document.querySelectorAll<HTMLButtonElement>(".period-button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.period === state.selection.period));
  });
}

function showReadError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  $("#load-state").textContent = state.summary
    ? `更新失败：${message} · 小票保留最近一次成功读取的数据`
    : `无法读取网关用量：${message}`;
  $("#load-state").hidden = false;
  setConnection("error", "连接中断");
}

async function refreshUsage() {
  if (!state.visible) return;
  if (state.loading) {
    state.refreshRequested = true;
    return;
  }

  state.loading = true;
  const selectionKey = JSON.stringify(state.selection);
  const button = $("#refresh-button");
  button.setAttribute("aria-busy", "true");
  if (!state.summary) receipt.setAttribute("aria-busy", "true");
  setConnection("connecting", state.summary ? "正在更新" : "正在连接");

  try {
    await loadPriceConfig();
    const today = localDate();
    const range = getPeriodRange(state.selection, today);
    const response = await magpie.read("usage:day", { ...range, tz: state.timeZone });
    if (selectionKey !== JSON.stringify(state.selection)) {
      state.refreshRequested = true;
      return;
    }
    state.today = response.today || today;
    const timeZone = response.zone || Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (timeZone !== state.timeZone) {
      state.timeZone = timeZone;
      if (["week", "month", "all"].includes(state.selection.period)) state.refreshRequested = true;
    }
    const rawSummary = summarizeUsage(response);
    state.rawSummary = rawSummary;
    const summary = applyModelPricing(rawSummary, state.options, state.priceConfig, new Date(), state.officialModelCatalog);
    state.observedModels = rawSummary.models.map((model) => ({
      id: model.model || model.name,
      name: model.name || model.model,
      vendor: "当前网关用量",
      description: "来自 Magpie usage:day 记录的上游模型 ID",
      icon: "",
      endpoints: [],
      status: 1,
      nameRule: 0,
      tags: [],
    }));
    renderModelCatalog();
    const extensionResult = await refreshExtensions({
      magpie,
      usage: response,
      summary,
      range,
      selection: { ...state.selection },
      timeZone: state.timeZone,
    });
    if (selectionKey !== JSON.stringify(state.selection)) {
      state.refreshRequested = true;
      return;
    }
    state.summary = summary;
    state.extensionData = extensionResult.data;
    state.extensionErrors = extensionResult.errors;
    updateModelMappingList();
    $("#selected-day").max = state.today;
    $("#range-start").max = state.today;
    $("#range-end").max = state.today;
    renderReceipt();
    updateLastUpdated();
    setConnection("live", "实时更新");
  } catch (error) {
    if (selectionKey !== JSON.stringify(state.selection)) state.refreshRequested = true;
    else showReadError(error);
  } finally {
    state.loading = false;
    button.removeAttribute("aria-busy");
    receipt.setAttribute("aria-busy", "false");
    if (state.refreshRequested && state.visible) {
      state.refreshRequested = false;
      void refreshUsage();
    }
  }
}

function startPolling() {
  if (state.refreshTimer) clearInterval(state.refreshTimer);
  state.refreshTimer = window.setInterval(() => void refreshUsage(), 30_000);
}

function stopPolling() {
  if (state.refreshTimer) clearInterval(state.refreshTimer);
  state.refreshTimer = null;
}

function startUsageEvents() {
  if (state.eventSource || !serviceBase) return;
  const endpoint = new URL("api/events", serviceBase);
  endpoint.searchParams.set("session", session);
  const events = new EventSource(endpoint);
  events.addEventListener("usage", () => void refreshUsage());
  events.onopen = () => {
    void refreshUsage();
  };
  events.onerror = () => {
    if (state.summary) setConnection("connecting", "定时更新中");
  };
  state.eventSource = events;
}

function stopUsageEvents() {
  state.eventSource?.close();
  state.eventSource = null;
}

function applyOptionsToControls() {
  $("#brand-name").value = state.options.brand;
  $("#receipt-title").value = state.options.receiptTitle;
  $("#receipt-note").value = state.options.note;
  $("#currency").value = state.options.currency;
  $("#decimals").value = String(state.options.decimals);
  $("#token-format").value = state.options.tokenFormat;
  $("#token-unit").value = state.options.tokenUnit;
  $("#paper-color").value = state.options.paper;
  $("#ink-color").value = state.options.ink;
  $("#accent-color").value = state.options.accent;
  $("#paper-mode").value = state.options.background;
  $("#background-fit").value = state.options.backgroundFit;
  $("#barcode-height").value = String(state.options.barcodeHeight);
  updateFontControls();
  updateModuleList();
  updateModelMappingList();
  updateReceiptAppearance();
}

function setOption<Key extends keyof AppOptions>(key: Key, value: AppOptions[Key]): void {
  state.options[key] = value;
  state.optionsRevision += 1;
  updateReceiptAppearance();
  renderReceipt();
  scheduleSave();
}

function scheduleSave(wait = 350) {
  if (state.saveTimer !== null) window.clearTimeout(state.saveTimer);
  $("#settings-status").textContent = "正在保存设置…";
  const interval = Math.max(wait, state.lastSaveStarted + 1100 - Date.now());
  state.saveTimer = window.setTimeout(() => void saveOptions(), interval);
}

async function saveOptions() {
  if (state.saving || state.savedRevision === state.optionsRevision) return;
  state.saving = true;
  state.lastSaveStarted = Date.now();
  const revision = state.optionsRevision;
  const snapshot = JSON.parse(JSON.stringify(state.options));
  try {
    await magpie.options.set(snapshot);
    state.savedRevision = revision;
    state.saveRetryDelay = 2000;
    $("#settings-status").textContent = revision === state.optionsRevision ? "设置已保存" : "正在保存设置…";
    if (revision !== state.optionsRevision) scheduleSave();
  } catch (error) {
    scheduleSave(state.saveRetryDelay);
    state.saveRetryDelay = Math.min(30_000, state.saveRetryDelay * 2);
    $("#settings-status").textContent = error && typeof error === "object" && "code" in error && error.code === "options_too_large"
      ? "设置超过 Magpie 的 1 MiB 限制，请精简扩展配置。"
      : `设置保存失败，将自动重试 · ${errorMessage(error)}`;
  } finally {
    state.saving = false;
  }
}

function updateModule(id: string, patch: Partial<ReceiptModule>): void {
  const index = state.options.modules.findIndex((module) => module.id === id);
  if (index < 0) return;
  state.options.modules[index] = { ...state.options.modules[index], ...patch };
  state.optionsRevision += 1;
  updateModuleList();
  renderReceipt();
  scheduleSave();
}

function commitModuleOrder(ids: string[], { save = true, refreshList = true } = {}): void {
  state.options.modules = reorderModules(state.options.modules, ids);
  state.optionsRevision += 1;
  if (refreshList) updateModuleList();
  renderReceipt();
  if (save) scheduleSave();
}

function previewModuleOrder(ids: string[]): void {
  state.options.modules = reorderModules(state.options.modules, ids);
  renderReceipt();
}

function moveModule(id: string, direction: number, focusHandle = false): void {
  const next = moveModuleInList(state.options.modules, id, direction);
  if (next === state.options.modules) return;
  state.options.modules = next;
  state.optionsRevision += 1;
  updateModuleList();
  renderReceipt();
  scheduleSave();
  if (focusHandle) {
    const row = $("#layer-list").querySelector(`[data-module-id="${CSS.escape(id)}"]`);
    row?.querySelector<HTMLButtonElement>("[data-drag-handle]")?.focus();
  }
}

function setModuleEnabled(id: string, enabled: boolean): void {
  state.options.modules = setModuleEnabledInList(state.options.modules, id, enabled);
  state.optionsRevision += 1;
  updateModuleList();
  renderReceipt();
  scheduleSave();
}

function layerIds(list: HTMLOListElement): string[] {
  return [...list.querySelectorAll<HTMLLIElement>(".layer-row")].map((item) => item.dataset.moduleId || "").filter(Boolean);
}

function startLayerDrag(event: PointerEvent): void {
  if (!(event.target instanceof Element)) return;
  const handle = event.target.closest<HTMLButtonElement>("[data-drag-handle]");
  const row = event.target.closest<HTMLLIElement>(".layer-row");
  if (!handle || !row || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0) || state.layerDrag) return;
  event.preventDefault();
  const list = $("#layer-list");
  const rect = row.getBoundingClientRect();
  state.layerDrag = {
    pointerId: event.pointerId,
    row,
    handle,
    list,
    grabOffsetY: Math.max(0, Math.min(rect.height, event.clientY - rect.top)),
    startY: event.clientY,
    pointerY: event.clientY,
    originalIds: layerIds(list),
    moved: false,
    scrollFrame: 0,
  };
  handle.setPointerCapture(event.pointerId);
  row.classList.add("is-dragging");
  row.style.zIndex = "2";
  row.style.transform = "translateY(0)";
  list.classList.add("is-sorting");
  document.body.classList.add("is-layer-dragging");
}

function positionLayerDrag(drag: LayerDrag): void {
  const rows = [...drag.list.querySelectorAll<HTMLLIElement>(".layer-row")];
  let before = null;
  for (const candidate of rows) {
    if (candidate === drag.row) continue;
    const bounds = candidate.getBoundingClientRect();
    if (drag.pointerY < bounds.top + bounds.height / 2) {
      before = candidate;
      break;
    }
  }
  const reference = before || null;
  const alreadyPlaced = reference ? drag.row.nextElementSibling === reference : drag.row === rows.at(-1);
  if (!alreadyPlaced) {
    drag.list.insertBefore(drag.row, reference);
    previewModuleOrder(layerIds(drag.list));
  }
  drag.row.style.transform = "none";
  const rowRect = drag.row.getBoundingClientRect();
  const targetTop = drag.pointerY - drag.grabOffsetY;
  const delta = Math.max(-180, Math.min(180, targetTop - rowRect.top));
  drag.row.style.transform = `translateY(${delta}px)`;
}

function layerAutoScrollSpeed(drag: LayerDrag): number {
  const topEdge = 76 + 64;
  const bottomEdge = window.innerHeight - 64;
  if (drag.pointerY < topEdge && window.scrollY > 0) {
    return -Math.max(4, Math.min(18, Math.ceil((topEdge - drag.pointerY) / 5)));
  }
  if (drag.pointerY > bottomEdge && window.scrollY + window.innerHeight < document.documentElement.scrollHeight) {
    return Math.max(4, Math.min(18, Math.ceil((drag.pointerY - bottomEdge) / 5)));
  }
  return 0;
}

function startLayerAutoScroll(drag: LayerDrag): void {
  if (drag.scrollFrame) return;
  const step = () => {
    if (state.layerDrag !== drag) {
      drag.scrollFrame = 0;
      return;
    }
    const speed = layerAutoScrollSpeed(drag);
    if (speed) {
      const previous = window.scrollY;
      window.scrollBy(0, speed);
      if (window.scrollY !== previous) positionLayerDrag(drag);
    }
    drag.scrollFrame = requestAnimationFrame(step);
  };
  drag.scrollFrame = requestAnimationFrame(step);
}

function moveLayerDrag(event: PointerEvent): void {
  const drag = state.layerDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  event.preventDefault();
  drag.pointerY = event.clientY;
  if (!drag.moved && Math.abs(event.clientY - drag.startY) > 6) drag.moved = true;
  if (!drag.moved) {
    drag.row.style.transform = `translateY(${Math.max(-16, Math.min(16, event.clientY - drag.startY))}px)`;
    return;
  }
  positionLayerDrag(drag);
  startLayerAutoScroll(drag);
}

function finishLayerDrag(drag: LayerDrag, { cancel = false } = {}): void {
  if (state.layerDrag !== drag) return;
  state.layerDrag = null;
  if (drag.scrollFrame) cancelAnimationFrame(drag.scrollFrame);
  drag.row.classList.remove("is-dragging");
  drag.row.style.removeProperty("z-index");
  drag.row.style.removeProperty("transform");
  drag.list.classList.remove("is-sorting");
  document.body.classList.remove("is-layer-dragging");
  if (drag.handle?.hasPointerCapture?.(drag.pointerId)) drag.handle.releasePointerCapture(drag.pointerId);
  if (drag.moved) {
    if (cancel) {
      previewModuleOrder(drag.originalIds);
      updateModuleList();
    } else {
      commitModuleOrder(layerIds(drag.list));
    }
  } else {
    updateModuleList();
  }
}

function endLayerDrag(event: PointerEvent): void {
  const drag = state.layerDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (event.type === "pointerup") {
    drag.pointerY = event.clientY;
    if (drag.moved) positionLayerDrag(drag);
  }
  finishLayerDrag(drag, { cancel: event.type === "pointercancel" });
}

function updateFontControls() {
  const globalSelect = $("#global-font");
  const regionContainer = $("#font-region-list");
  const customList = $("#custom-font-list");
  const customCount = $("#custom-font-count");
  if (!globalSelect || !regionContainer) return;

  const options = [
    ...FONTS.map((font) => ({ id: font.id, label: font.name, category: font.category })),
    ...state.options.customFonts.map((font) => ({ id: font.id, label: font.name, category: "custom" })),
  ];
  globalSelect.innerHTML = FONT_CATEGORIES.map((category) => {
    const items = options.filter((font) => font.category === category.id);
    if (!items.length) return "";
    return `<optgroup label="${escapeHTML(category.label)}">${items.map((font) => `<option value="${escapeHTML(font.id)}">${escapeHTML(font.label)}</option>`).join("")}</optgroup>`;
  }).join("") + (state.options.customFonts.length
    ? `<optgroup label="自定义字体">${state.options.customFonts.map((font) => `<option value="${escapeHTML(font.id)}">${escapeHTML(font.name)}</option>`).join("")}</optgroup>`
    : "");
  globalSelect.value = state.options.fontId;

  const globalName = fontDefinition(state.options.fontId)?.name || "Instrument Sans";
  regionContainer.innerHTML = FONT_REGIONS.map((region) => {
    const value = state.options.fontRegions[region.id];
    const groupedOptions = FONT_CATEGORIES.map((category) => {
      const items = options.filter((font) => font.category === category.id);
      if (!items.length) return "";
      return `<optgroup label="${escapeHTML(category.label)}">${items.map((font) => `<option value="${escapeHTML(font.id)}">${escapeHTML(font.label)}</option>`).join("")}</optgroup>`;
    }).join("") + (state.options.customFonts.length
      ? `<optgroup label="自定义字体">${state.options.customFonts.map((font) => `<option value="${escapeHTML(font.id)}">${escapeHTML(font.name)}</option>`).join("")}</optgroup>`
      : "");
    return `
      <div class="region-font-row">
        <label for="font-region-${region.id}">
          <strong>${escapeHTML(region.label)}</strong>
          <small>${escapeHTML(region.description)}</small>
        </label>
        <select id="font-region-${region.id}" data-font-region="${region.id}">
          <option value="inherit">跟随默认 · ${escapeHTML(globalName)}</option>
          ${groupedOptions}
        </select>
      </div>`;
  }).join("");
  regionContainer.querySelectorAll("select").forEach((select) => {
    const region = FONT_REGIONS.find(({ id }) => id === select.dataset.fontRegion);
    if (region) select.value = state.options.fontRegions[region.id] || "inherit";
  });

  if (customCount) {
    customCount.textContent = `${state.options.customFonts.length} / ${MAX_CUSTOM_FONTS}`;
  }
  if (customList) {
    customList.innerHTML = state.options.customFonts.length
      ? state.options.customFonts.map((font) => `
        <li class="custom-font-row" data-font-id="${escapeHTML(font.id)}">
          <span class="custom-font-preview" style="font-family:&quot;${escapeHTML(customFontFamily(font.assetId))}&quot;, sans-serif">Aa 小票</span>
          <span class="custom-font-copy">
            <strong>${escapeHTML(font.name)}</strong>
            <small>${escapeHTML(font.assetId.split(".").at(-1)?.toUpperCase())} · 自定义字体</small>
          </span>
          <button class="text-button remove-custom-font" type="button" data-remove-font="${escapeHTML(font.id)}" aria-label="移除自定义字体 ${escapeHTML(font.name)}">移除</button>
        </li>`).join("")
      : `<li class="custom-font-empty">还没有上传自定义字体。</li>`;
  }
}

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

async function installCustomFont(font: CustomFont, data: string, format: string): Promise<void> {
  const family = customFontFamily(font.assetId);
  const face = new FontFace(family, `url("data:${format};base64,${data}")`);
  await face.load();
  const existing = state.fontRuntime.get(font.id);
  if (existing?.face) document.fonts.delete(existing.face);
  document.fonts.add(face);
  state.fontRuntime.set(font.id, { face, data, mime: format });
}

async function loadCustomFonts() {
  const status = $("#font-status");
  const failed = [];
  for (const font of state.options.customFonts) {
    if (state.fontRuntime.has(font.id)) continue;
    const mime = fontMimeForAsset(font.assetId) || font.format;
    try {
      const data = (await assetDataURL("fonts", font.assetId, mime)).split(",")[1];
      await installCustomFont(font, data, mime);
    } catch (error) {
      failed.push(`${font.name}: ${errorMessage(error)}`);
    }
  }
  if (failed.length) status.textContent = `部分自定义字体载入失败：${failed.join("；")}`;
  else if (state.options.customFonts.length) status.textContent = `已载入 ${state.options.customFonts.length} 个自定义字体。`;
  updateFontControls();
  updateReceiptAppearance();
  renderReceipt();
}

async function migrateLegacyFont() {
  const { fontData, fontFormat, customFont } = state.options;
  if (!fontData || !fontFormat) return;
  const bytes = Uint8Array.from(atob(fontData), (character) => character.charCodeAt(0));
  const extensionByFormat: Record<string, string> = { "font/woff2": "woff2", "font/woff": "woff", "font/ttf": "ttf", "font/otf": "otf" };
  const extension = extensionByFormat[fontFormat];
  const file = new File([bytes], customFont || `legacy.${extension}`, { type: fontFormat });
  const asset = await uploadAsset("fonts", file);
  const migrated = normalizeCustomFonts([{ assetId: asset.id, name: customFont || `旧版字体.${extension}` }])[0];
  if (!migrated) {
    state.options.fontData = "";
    state.options.fontFormat = "";
    state.options.customFont = "";
    state.options.customFontId = "";
    $("#font-status").textContent = "旧版字体无法迁移，已保留当前字体。";
    return;
  }
  const fontDataBase64 = fontData;
  state.options.fontData = "";
  state.options.fontFormat = "";
  state.options.customFont = "";
  state.options.customFontId = "";
  if (!state.options.customFonts.some((font) => font.id === migrated.id) && state.options.customFonts.length < MAX_CUSTOM_FONTS) {
    state.options.customFonts = [...state.options.customFonts, migrated];
  }
  if (!state.options.fontRegions || !state.options.fontRegions.title) state.options.fontRegions = { ...DEFAULT_FONT_REGIONS };
  await installCustomFont(migrated, fontDataBase64, fontFormat);
  updateFontControls();
  state.optionsRevision += 1;
  scheduleSave();
  $("#font-status").textContent = `已迁移旧版字体 ${migrated.name}。`;
}

async function uploadFont(file?: File): Promise<void> {
  if (!file) return;
  const extension = file.name.toLowerCase().split(".").at(-1) || "";
  const format = FONT_FORMATS[extension];
  const status = $("#font-status");
  if (!format) {
    status.textContent = "请选择 WOFF2、WOFF、TTF 或 OTF 字体。";
    return;
  }
  if (file.size > FONT_LIMIT) {
    status.textContent = "字体文件不能超过 16 MiB。";
    return;
  }
  if (state.options.customFonts.length >= MAX_CUSTOM_FONTS) {
    status.textContent = `最多可保存 ${MAX_CUSTOM_FONTS} 个自定义字体。`;
    return;
  }

  status.textContent = "正在载入字体…";
  try {
    const asset = await uploadAsset("fonts", file);
    const fontData = bufferToBase64(await file.arrayBuffer());
    const id = customFontIdFor(asset.id);
    const existing = state.options.customFonts.find((font) => font.id === id);
    const font = existing || {
      id,
      name: file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "自定义字体",
      assetId: asset.id,
      format,
    };
    await installCustomFont(font, fontData, format);
    if (!existing) state.options.customFonts = [...state.options.customFonts, font];
    state.options.customFontId = asset.id;
    state.options.customFont = font.name;
    state.options.fontData = "";
    state.options.fontFormat = format;
    if ($("#apply-uploaded-font").checked) state.options.fontId = font.id;
    state.optionsRevision += 1;
    updateFontControls();
    updateReceiptAppearance();
    renderReceipt();
    scheduleSave();
    status.textContent = existing
      ? `${font.name} 已存在，并已设为默认字体。`
      : `已载入 ${font.name}，可在各区域分别选用。`;
  } catch (error) {
    status.textContent = `字体载入失败：${errorMessage(error)}`;
  } finally {
    $("#font-file").value = "";
  }
}

async function loadCustomBackground() {
  if (!state.options.backgroundId) return;
  state.backgroundMime = backgroundMime(state.options.backgroundId);
  state.backgroundData = await assetDataURL("backgrounds", state.options.backgroundId, state.backgroundMime);
  updateReceiptAppearance();
  renderReceipt();
  $("#background-status").textContent = "已载入自定义纸张背景。";
}

function backgroundMime(filename: string): string {
  const extension = filename.toLowerCase().split(".").at(-1);
  if (extension === "jpg" || extension === "jpeg") return EXPORT_MIME.jpeg;
  return extension === "webp" ? EXPORT_MIME.webp : EXPORT_MIME.png;
}

async function uploadBackground(file?: File): Promise<void> {
  const status = $("#background-status");
  if (!file) return;
  if (file.size > 24 * 1024 * 1024) {
    status.textContent = "图片文件不能超过 24 MiB。";
    return;
  }
  status.textContent = "正在载入背景图片…";
  try {
    const asset = await uploadAsset("backgrounds", file);
    const mime = backgroundMime(asset.id);
    const data = bufferToBase64(await file.arrayBuffer());
    state.backgroundData = `data:${mime};base64,${data}`;
    state.backgroundMime = mime;
    state.options.backgroundId = asset.id;
    state.options.background = "image";
    state.optionsRevision += 1;
    $("#paper-mode").value = "image";
    updateReceiptAppearance();
    renderReceipt();
    scheduleSave();
    status.textContent = `已载入 ${file.name}。`;
  } catch (error) {
    status.textContent = `背景图片载入失败：${errorMessage(error)}`;
  } finally {
    $("#background-file").value = "";
  }
}

function removeBackground() {
  state.backgroundData = "";
  state.backgroundMime = "";
  state.options.backgroundId = "";
  if (state.options.background === "image") state.options.background = "paper";
  state.optionsRevision += 1;
  $("#paper-mode").value = state.options.background;
  updateReceiptAppearance();
  renderReceipt();
  $("#background-status").textContent = "已移除自定义背景图片。";
  scheduleSave();
}

function removeFont(fontId: string): void {
  const target = state.options.customFonts.find((font) => font.id === fontId);
  if (!target) return;
  const runtime = state.fontRuntime.get(target.id);
  if (runtime?.face) document.fonts.delete(runtime.face);
  state.fontRuntime.delete(target.id);
  state.options.customFonts = state.options.customFonts.filter((font) => font.id !== target.id);
  if (state.options.fontId === target.id) state.options.fontId = DEFAULT_OPTIONS.fontId;
  for (const region of FONT_REGIONS) {
    if (state.options.fontRegions[region.id] === target.id) {
      state.options.fontRegions[region.id] = region.defaultFont;
    }
  }
  state.options.customFontId = state.options.customFonts[0]?.assetId || "";
  state.options.customFont = state.options.customFonts[0]?.name || "";
  state.optionsRevision += 1;
  updateReceiptAppearance();
  renderReceipt();
  updateFontControls();
  $("#font-status").textContent = `已移除 ${target.name}，引用区域已自动回退。`;
  scheduleSave();
}

function periodChanged(period: QuickPeriod): void {
  state.selection = { period, date: "", from: "", to: "" };
  $("#selected-day").value = "";
  const range = getPeriodRange(state.selection, localDate());
  $("#range-start").value = range.from === "all" ? "" : range.from || localDate();
  $("#range-end").value = range.date || localDate();
  setActivePeriod();
  setDateError();
  void refreshUsage();
}

function applyDateSelection(value: string): void {
  if (value && !validDate(value)) {
    setDateError("请选择有效日期。");
    return;
  }
  const today = state.today || localDate();
  if (value && value > today) {
    setDateError("不能查询未来日期。");
    return;
  }
  state.selection = { period: "day", date: value, from: "", to: "" };
  $("#range-start").value = value || localDate();
  $("#range-end").value = value || localDate();
  setActivePeriod();
  setDateError();
  void refreshUsage();
}

function applyDateRange() {
  const from = $("#range-start").value;
  const to = $("#range-end").value;
  const today = state.today || localDate();
  if (!validDate(from) || !validDate(to)) {
    setDateError("请选择有效的开始和结束日期。");
    return;
  }
  if (from > to) {
    setDateError("开始日期需早于或等于结束日期。");
    return;
  }
  if (to > today) {
    setDateError("结束日期不能晚于今天。");
    return;
  }
  state.selection = { period: "range", date: "", from, to };
  $("#selected-day").value = "";
  setActivePeriod();
  setDateError();
  void refreshUsage();
}

function updateExportButton(): void {
  const format = exportFormat($("#export-format").value);
  const labels: Record<ExportFormat, string> = {
    png: "保存 PNG 小票",
    jpeg: "保存 JPEG 小票",
    webp: "保存 WebP 小票",
    svg: "保存 SVG 小票",
  };
  $("#export-button span").textContent = labels[format] || labels.png;
}

function copyComputedStyles(source: Element, target: Element): void {
  const styles = getComputedStyle(source);
  for (let index = 0; index < styles.length; index += 1) {
    const property = styles.item(index);
    (target as HTMLElement).style.setProperty(property, styles.getPropertyValue(property));
  }
  const sourceChildren = [...source.children];
  const targetChildren = [...target.children];
  for (let index = 0; index < sourceChildren.length; index += 1) {
    const targetChild = targetChildren[index];
    if (targetChild) copyComputedStyles(sourceChildren[index], targetChild);
  }
}

async function builtinFontCSS(): Promise<string> {
  if (!embeddedBuiltinFonts) {
    const files = FONTS.flatMap((font) => font.files.map((file) => ({ ...file, family: font.family })));
    embeddedBuiltinFonts = Promise.all(files.map(async ({ family, path, weight, style }) => {
      const response = await fetch(new URL(`fonts/${path}`, serviceBase));
      if (!response.ok) throw new Error(`无法载入导出字体 ${family}。`);
      const data = bufferToBase64(await response.arrayBuffer());
      return `@font-face{font-family:"${family}";src:url(data:font/ttf;base64,${data}) format("truetype");font-weight:${weight};font-style:${style || "normal"}}`;
    })).then((fonts) => fonts.join("\n"));
    embeddedBuiltinFonts.catch(() => { embeddedBuiltinFonts = undefined; });
  }
  return embeddedBuiltinFonts;
}

function customFontCSS(): string {
  return state.options.customFonts.flatMap((font) => {
    const runtime = state.fontRuntime.get(font.id);
    if (!runtime?.data || !runtime.mime) return [];
    const format = FONT_CSS_FORMATS[runtime.mime] || "truetype";
    return [`@font-face{font-family:"${customFontFamily(font.assetId)}";src:url(data:${runtime.mime};base64,${runtime.data}) format("${format}")}`];
  }).join("\n");
}

async function createReceiptSVG(): Promise<{ markup: string; width: number; height: number; background: string; paper: string; name: string }> {
  const builtinFonts = await builtinFontCSS();
  await document.fonts.ready;
  // Preview transforms never change the 720px layout used for export.
  const width = RECEIPT_BASE_WIDTH;
  const height = Math.ceil(receipt.scrollHeight);
  const clone = receipt.cloneNode(true) as HTMLElement;
  copyComputedStyles(receipt, clone);
  clone.style.width = `${width}px`;
  clone.style.height = `${height}px`;
  clone.style.margin = "0";
  clone.style.transform = "none";
  clone.style.boxShadow = "none";
  const backgroundImage = getComputedStyle(receipt).backgroundImage;
  clone.style.setProperty("--receipt-background-image", backgroundImage);
  clone.style.backgroundImage = backgroundImage;
  if (state.options.background === "image" && state.backgroundData) {
    const embeddedBackground = `url("${state.backgroundData}")`;
    clone.style.setProperty("--receipt-background-image", embeddedBackground);
    clone.style.backgroundImage = embeddedBackground;
    clone.style.backgroundColor = state.options.paper;
    clone.style.backgroundPosition = "center";
    clone.style.backgroundSize = state.options.backgroundFit === "repeat" ? "auto" : state.options.backgroundFit;
    clone.style.backgroundRepeat = state.options.backgroundFit === "repeat" ? "repeat" : "no-repeat";
  }
  clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");

  const embeddedFont = customFontCSS();
  const serialized = new XMLSerializer().serializeToString(clone);
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><title>Magpie 费用小票</title><foreignObject x="0" y="0" width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;overflow:hidden"><style>${builtinFonts}\n${embeddedFont}</style>${serialized}</div></foreignObject></svg>`;
  return { markup, width, height, background: state.options.background, paper: state.options.paper, name: exportName(state.summary) };
}

async function imageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  // Data URLs keep a foreignObject SVG origin-clean in Chromium and WebKit.
  const url = await blobDataURL(blob);
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("无法渲染小票图像。"));
    image.src = url;
  });
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("浏览器未能生成图像文件。")), type, quality);
  });
}

function blobDataURL(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("无法读取导出的图像数据。"));
    reader.onerror = () => reject(new Error("无法读取导出的图像数据。"));
    reader.readAsDataURL(blob);
  });
}

function exportName(summary: UsageSummary | null): string {
  if (!summary) return `magpie-receipt-${localDate()}`;
  const from = summary.from || summary.date || "usage";
  const to = summary.date || localDate();
  return `magpie-receipt-${from}-${to}`.replace(/[^a-zA-Z0-9_-]/g, "-");
}

async function saveExport(blob: Blob, format: ExportFormat, name: string): Promise<ExportResult> {
  const endpoint = new URL("api/exports", serviceBase);
  endpoint.searchParams.set("format", format);
  endpoint.searchParams.set("name", name);
  const response = await serviceRequest(endpoint.href, {
    method: "POST",
    headers: { "Content-Type": blob.type || "application/octet-stream" },
    body: blob,
  });
  return await response.json() as ExportResult;
}

async function renderReceiptImage(scale: number, format: Exclude<ExportFormat, "svg"> = "png"): Promise<{ blob: Blob; width: number; height: number; name: string }> {
  if (![1, 2, 3, 4].includes(scale)) throw new Error("请选择 1× 到 4× 的清晰度。");
  const { markup, width: sourceWidth, height: sourceHeight, background, paper, name } = await createReceiptSVG();
  const targetWidth = RECEIPT_BASE_WIDTH * scale;
  const targetHeight = sourceHeight * scale;
  if (targetWidth > MAX_IMAGE_SIDE || targetHeight > MAX_IMAGE_SIDE) {
    throw new Error(`图片尺寸为 ${targetWidth} × ${targetHeight} px，超过每边 ${MAX_IMAGE_SIDE} px 的绘图范围，请降低倍率、减少模块或选择 SVG。`);
  }
  if (targetWidth * targetHeight > MAX_IMAGE_PIXELS) {
    throw new Error("图片超过 4000 万像素，请降低倍率或减少模块。");
  }
  const scaledMarkup = markup.replace(`width="${sourceWidth}" height="${sourceHeight}"`, `width="${targetWidth}" height="${targetHeight}"`);
  const source = await imageFromBlob(new Blob([scaledMarkup], { type: "image/svg+xml;charset=utf-8" }));
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const context = canvas.getContext("2d", { alpha: format !== "jpeg" });
  if (!context) throw new Error("无法建立图像绘制环境。");
  if (format === "jpeg") {
    context.fillStyle = background === "transparent" ? "#ffffff" : paper;
    context.fillRect(0, 0, targetWidth, targetHeight);
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, targetWidth, targetHeight);
  const mime = EXPORT_MIME[format];
  const blob = await canvasBlob(canvas, mime, format === "png" ? undefined : 0.94);
  if (blob.type !== mime) throw new Error(`当前 Magpie 内置浏览器不支持 ${format.toUpperCase()} 图像编码。`);
  return { blob, width: targetWidth, height: targetHeight, name };
}

async function copyReceiptImage(): Promise<void> {
  const button = $("#copy-image-button");
  const status = $("#export-status");
  if (!state.summary) {
    status.textContent = "读取网关用量后即可复制。";
    return;
  }
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
    status.textContent = "当前浏览器不支持复制图片，请使用导出按钮保存后复制。";
    return;
  }
  if (state.exporting) return;
  state.exporting = true;
  button.disabled = true;
  status.textContent = "正在渲染并复制图片…";
  try {
    const scale = Number($("#export-scale").value);
    const { blob, width, height } = await renderReceiptImage(scale, "png");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    status.textContent = `图片已复制 · ${width} × ${height} px，可以直接粘贴。`;
  } catch (error) {
    status.textContent = `复制失败：${errorMessage(error)}`;
  } finally {
    state.exporting = false;
    button.disabled = false;
  }
}

async function exportReceipt(): Promise<void> {
  const button = $("#export-button");
  const status = $("#export-status");
  if (!state.summary) {
    status.textContent = "读取网关用量后即可导出。";
    return;
  }

  if (state.exporting) return;
  state.exporting = true;
  button.disabled = true;
  status.textContent = "正在渲染小票…";
  try {
    const format = exportFormat($("#export-format").value);
    const scale = Number($("#export-scale").value);
    if (![1, 2, 3, 4].includes(scale)) throw new Error("请选择 1× 到 4× 的清晰度。");
    const { markup, width: sourceWidth, height: sourceHeight, name } = await createReceiptSVG();
    const targetWidth = RECEIPT_BASE_WIDTH * scale;
    const targetHeight = sourceHeight * scale;
    // Rasterize the SVG at the requested resolution so text and bars stay sharp.
    const scaledMarkup = markup.replace(`width="${sourceWidth}" height="${sourceHeight}"`, `width="${targetWidth}" height="${targetHeight}"`);

    if (format === "svg") {
      const saved = await saveExport(new Blob([scaledMarkup], { type: "image/svg+xml" }), format, name);
      status.textContent = `SVG 已保存 · ${targetWidth} × ${targetHeight} px${saved.path ? ` · ${saved.path}` : ""}`;
      return;
    }

    const { blob, width: renderedWidth, height: renderedHeight } = await renderReceiptImage(scale, format);

    if (format === "png") {
      const saved = blob.size <= 16 * 1024 * 1024 && magpie.image?.save
        ? await magpie.image.save(blob, name)
        : await saveExport(blob, format, name);
      status.textContent = `PNG 已保存 · ${renderedWidth} × ${renderedHeight} px${saved?.path ? ` · ${saved.path}` : ""}`;
      return;
    }
    const saved = await saveExport(blob, format, name);
    status.textContent = `${format.toUpperCase()} 已保存至 Downloads · ${renderedWidth} × ${renderedHeight} px${saved.path ? ` · ${saved.path}` : ""}`;
  } catch (error) {
      status.textContent = `导出失败：${errorMessage(error)}`;
  } finally {
    state.exporting = false;
    button.disabled = false;
  }
}

function bindControls() {
  document.querySelectorAll<HTMLButtonElement>(".period-button").forEach((button) => {
    button.addEventListener("click", () => {
      const period = button.dataset.period;
      if (period && QUICK_PERIODS.includes(period as QuickPeriod)) periodChanged(period as QuickPeriod);
    });
  });
  onField("#selected-day", "change", applyDateSelection);
  $("#export-format").addEventListener("change", updateExportButton);
  $("#font-file").addEventListener("change", () => void uploadFont($("#font-file").files?.[0]));
  $("#global-font").addEventListener("change", (event) => {
    const select = event.currentTarget;
    if (!(select instanceof HTMLSelectElement)) return;
    state.options.fontId = resolveFontId(select.value, state.options.customFonts);
    state.optionsRevision += 1;
    updateFontControls();
    updateReceiptAppearance();
    renderReceipt();
    scheduleSave();
  });
  $("#font-region-list").addEventListener("change", (event) => {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const select = event.target.closest<HTMLSelectElement>("[data-font-region]");
    if (!select) return;
    const regionId = select.dataset.fontRegion;
    const region = FONT_REGIONS.find(({ id }) => id === regionId);
    if (!region) return;
    const value = select.value === "inherit"
      ? "inherit"
      : resolveFontId(select.value, state.options.customFonts);
    state.options.fontRegions[region.id] = value;
    state.optionsRevision += 1;
    updateReceiptAppearance();
    renderReceipt();
    scheduleSave();
  });
  $("#custom-font-list").addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>("[data-remove-font]");
    const fontId = button?.dataset.removeFont;
    if (fontId) removeFont(fontId);
  });
  $("#background-file").addEventListener("change", () => void uploadBackground($("#background-file").files?.[0]));

  onField("#brand-name", "input", (value) => setOption("brand", value.slice(0, 40)));
  onField("#receipt-title", "input", (value) => setOption("receiptTitle", value.slice(0, 40)));
  onField("#receipt-note", "input", (value) => setOption("note", value.slice(0, 100)));
  onField("#currency", "change", (value) => setOption("currency", value));
  onField("#decimals", "change", (value) => setOption("decimals", Number(value)));
  onField("#token-format", "change", (value) => setOption("tokenFormat", value));
  onField("#token-unit", "change", (value) => setOption("tokenUnit", value));
  onField("#paper-color", "input", (value) => setOption("paper", value));
  onField("#ink-color", "input", (value) => setOption("ink", value));
  onField("#accent-color", "input", (value) => setOption("accent", value));
  $("#paper-mode").addEventListener("change", (event) => {
    const select = event.currentTarget;
    if (!(select instanceof HTMLSelectElement)) return;
    if (select.value === "image" && !state.options.backgroundId) {
      select.value = "paper";
      $("#background-status").textContent = "请先上传纸张图片。";
      return;
    }
    setOption("background", select.value);
  });
  onField("#background-fit", "change", (value) => setOption("backgroundFit", value));
  $("#barcode-height").addEventListener("change", (event) => {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement)) return;
    const height = Math.max(64, Math.min(240, Number(input.value) || 128));
    input.value = String(height);
    setOption("barcodeHeight", height);
  });
  $("#layer-list").addEventListener("change", (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    const row = event.target.closest<HTMLLIElement>(".layer-row");
    if (!row) return;
    const module = state.options.modules.find((item) => item.id === row.dataset.moduleId);
    if (!module) return;
    if (event.target.matches(".module-title")) updateModule(module.id, { title: event.target.value.trim().slice(0, 48) || module.label });
  });
  $("#layer-list").addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const remove = event.target.closest<HTMLElement>("[data-remove-module]");
    if (remove) {
      const row = remove.closest<HTMLElement>(".layer-row");
      if (row?.dataset.moduleId) setModuleEnabled(row.dataset.moduleId, false);
      return;
    }
    const button = event.target.closest<HTMLButtonElement>("[data-move]");
    if (!button) return;
    const row = button.closest<HTMLElement>(".layer-row");
    if (row?.dataset.moduleId) moveModule(row.dataset.moduleId, button.dataset.move === "up" ? -1 : 1);
  });
  $("#layer-list").addEventListener("keydown", (event) => {
    if (!(event instanceof KeyboardEvent) || !(event.target instanceof Element)) return;
    const handle = event.target.closest<HTMLButtonElement>("[data-drag-handle]");
    if (!handle || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const row = handle.closest<HTMLElement>(".layer-row");
    if (row?.dataset.moduleId) moveModule(row.dataset.moduleId, event.key === "ArrowUp" ? -1 : 1, true);
  });
  $("#module-library").addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>("[data-add-module]");
    if (!button) return;
    const row = button.closest<HTMLElement>(".library-row");
    if (row?.dataset.moduleId) setModuleEnabled(row.dataset.moduleId, true);
  });
  const layerList = $("#layer-list");
  layerList.addEventListener("pointerdown", startLayerDrag);
  layerList.addEventListener("pointermove", moveLayerDrag);
  layerList.addEventListener("pointerup", endLayerDrag);
  layerList.addEventListener("pointercancel", endLayerDrag);
  document.addEventListener("keydown", (event) => {
    if (event instanceof KeyboardEvent && event.key === "Escape" && state.layerDrag) finishLayerDrag(state.layerDrag, { cancel: true });
  });
}

async function boot() {
  try {
    await magpie.ready;
    const savedOptions = await magpie.options.get();
    state.options = normalizeOptions(savedOptions);
    state.today = localDate();
    $("#range-start").value = state.today;
    $("#range-end").value = state.today;
    $("#selected-day").max = state.today;
    $("#range-start").max = state.today;
    $("#range-end").max = state.today;
    applyOptionsToControls();
    updateModelMappingList();
    updateExportButton();
    bindControls();
    void loadModelCatalog();
    const previewObserver = new ResizeObserver(fitReceiptPreview);
    previewObserver.observe($("#receipt-frame"));
    previewObserver.observe(receipt);
    void document.fonts.ready.then(() => { fitTotalCost(); fitReceiptPreview(); });

    try {
      await loadCustomFonts();
      await migrateLegacyFont();
    } catch (error) {
      $("#font-status").textContent = `自定义字体载入失败：${errorMessage(error)}`;
    }
    try { await loadCustomBackground(); }
    catch (error) { $("#background-status").textContent = `背景图片载入失败：${errorMessage(error)}`; }

    state.visible = magpie.visible !== false;
    magpie.onVisibility((visible) => {
      state.visible = visible;
      if (visible) {
        startUsageEvents();
        void refreshUsage();
        startPolling();
      } else {
        stopUsageEvents();
        stopPolling();
      }
    });
    if (state.visible) startUsageEvents();
    await refreshUsage();
    if (state.visible) startPolling();
  } catch (error) {
    $("#load-state").textContent = `Magpie 页面初始化失败：${errorMessage(error)}`;
    $("#load-state").hidden = false;
    setConnection("error", "无法连接");
    receipt.setAttribute("aria-busy", "false");
  }
}

void boot();
