export type FontCategoryId = "sans" | "serif" | "print" | "pixel";
export type FontCategory = { id: FontCategoryId; label: string };
export type FontFile = { path: string; weight: string; style: string };
export type BuiltinFont = {
  id: string;
  name: string;
  category: FontCategoryId;
  family: string;
  description: string;
  files: FontFile[];
};
export type FontRegionId = "brand" | "title" | "period" | "total" | "section" | "body" | "values" | "barcode";
export type FontRegion = {
  id: FontRegionId;
  label: string;
  description: string;
  defaultFont: string;
};
export type CustomFont = { id: string; name: string; assetId: string; format: string };
export type ModuleFormat = "text" | "number" | "tokens" | "money";
export type ReceiptModule = {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
  title?: string;
  source?: string;
  field?: string;
  valueLabel?: string;
  format?: ModuleFormat;
};
export type ModelSummary = {
  name: string;
  model: string;
  sourceIds?: string[];
  iconHint?: string;
  providerIcon?: string;
  calls: number;
  cost: number;
  tokens: number;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
  cacheWrite1h?: number;
  cacheWrite12h?: number;
  audioInput?: number;
  audioOutput?: number;
  imageInput?: number;
  imageCacheRead?: number;
  imageOutput?: number;
  imageCount?: number;
};
type UsageTotals = { id: string; name: string; calls: number; cost: number; tokens: number; iconSrc?: string };
export type ProviderSummary = UsageTotals;
export type AgentSummary = UsageTotals & { models: ModelSummary[]; moreModels: number };
type ModelUsage = ModelSummary & { agentId: string; providerId: string; providerName: string; providerIcon?: string };
export type DaySummary = { date: string; calls: number; tokens: number; cost: number };
export type UsageSummary = {
  capturedAt: number;
  from: string;
  date: string;
  today: string;
  calls: number;
  errors: number;
  cost: number;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  reasoning: number;
  unpriced: number;
  cacheUnknown: number;
  totalTokens: number;
  currency: "USD" | "CNY";
  rate: number;
  zone: string;
  moreAgents: number;
  modelDetailsIncomplete: boolean;
  modelUsage: ModelUsage[];
  models: ModelSummary[];
  agents: AgentSummary[];
  providers: ProviderSummary[];
  days: DaySummary[];
};
const USAGE_FIELDS = [
  "input", "output", "cacheRead", "cacheWrite", "cacheWrite1h", "cacheWrite12h",
  "audioInput", "audioOutput", "imageInput", "imageCacheRead", "imageOutput", "imageCount",
] as const;

function addModelUsage(model: ModelSummary, entry: UnknownRecord): void {
  for (const field of USAGE_FIELDS) {
    const raw = entry[field];
    const count = typeof raw === "number" || (typeof raw === "string" && raw.trim()) ? Number(raw) : NaN;
    const complete = !Object.hasOwn(model, field) || model[field] !== undefined;
    Object.defineProperty(model, field, {
      value: complete && count >= 0 && Number.isFinite(count) ? (model[field] ?? 0) + count : undefined,
      enumerable: false,
      configurable: true,
    });
  }
}
export type ModelCatalogEntry = {
  id: string;
  name: string;
  vendor: string;
  description: string;
  icon: string;
  tags: string[];
  endpoints: unknown[];
  status: number;
  nameRule: number;
  vendorInfo?: { description?: string; [key: string]: unknown };
  observed?: boolean;
};
export type ModelMapping = { name: string; ids: string[]; priceModel?: string };
export type ModelRuleDisplay = ModelMapping & { priceSummary: string };
export const ORIGINAL_PRICE_MODEL = "@original";
export type PriceConfigData = { billing_expr?: Record<string, string> };
export type PriceConfig = PriceConfigData & { data?: PriceConfigData };
export type BillingUsage = {
  input?: number;
  promptTokens?: number;
  output?: number;
  completionTokens?: number;
  cacheRead?: number;
  cacheWrite?: number;
  cacheWrite1h?: number;
  cacheWrite12h?: number;
  audioInput?: number;
  audioOutput?: number;
  imageInput?: number;
  imageCacheRead?: number;
  imageOutput?: number;
  imageCount?: number;
  params?: Record<string, BillingValue>;
  parameters?: Record<string, BillingValue>;
  headers?: Record<string, string>;
};
export type ReceiptOptions = {
  brand: string;
  receiptTitle: string;
  note: string;
  modules: ReceiptModule[];
  background: string;
  paper: string;
  ink: string;
  accent: string;
  currency: string;
  decimals: number;
  barcodeHeight: number;
  customFont: string;
  customFontId: string;
  fontId: string;
  fontRegions: Record<FontRegionId, string>;
  customFonts: CustomFont[];
  customBackground: string;
  backgroundId: string;
  backgroundFit: string;
  servicePort: number;
  tokenFormat?: string;
  tokenUnit?: string;
  modelMappings?: ModelMapping[];
  priceConfigUrl?: string;
};
type UnknownRecord = Record<string, unknown>;
type BillingValue = number | string | boolean | null;
type BillingToken =
  | { type: "number"; value: number }
  | { type: "string" | "identifier" | "operator" | "eof"; value: string };

export const RECEIPT_BASE_WIDTH = 720;

export const FONT_CATEGORIES: FontCategory[] = [
  { id: "sans", label: "现代无衬线" },
  { id: "serif", label: "编辑衬线" },
  { id: "print", label: "打印小票" },
  { id: "pixel", label: "像素复古" },
];

export const FONTS: BuiltinFont[] = [
  {
    id: "instrument-sans",
    name: "Instrument Sans",
    category: "sans",
    family: "Instrument Sans",
    description: "清晰克制的现代无衬线",
    files: [
      { path: "instrumentsans/InstrumentSans[wdth,wght].ttf", weight: "100 900", style: "normal" },
    ],
  },
  {
    id: "instrument-serif",
    name: "Instrument Serif",
    category: "serif",
    family: "Instrument Serif",
    description: "高对比编辑衬线",
    files: [
      { path: "instrumentserif/InstrumentSerif-Regular.ttf", weight: "400", style: "normal" },
    ],
  },
  {
    id: "ibm-plex-mono",
    name: "IBM Plex Mono",
    category: "print",
    family: "IBM Plex Mono",
    description: "经典等宽 · 明细与数字",
    files: [
      { path: "ibmplexmono/IBMPlexMono-Regular.ttf", weight: "400", style: "normal" },
    ],
  },
  {
    id: "courier-prime",
    name: "Courier Prime",
    category: "print",
    family: "Courier Prime",
    description: "打字机小票质感",
    files: [
      { path: "courierprime/CourierPrime-Regular.ttf", weight: "400", style: "normal" },
      { path: "courierprime/CourierPrime-Bold.ttf", weight: "700", style: "normal" },
    ],
  },
  {
    id: "space-mono",
    name: "Space Mono",
    category: "print",
    family: "Space Mono",
    description: "现代几何等宽",
    files: [
      { path: "spacemono/SpaceMono-Regular.ttf", weight: "400", style: "normal" },
    ],
  },
  {
    id: "press-start-2p",
    name: "Press Start 2P",
    category: "pixel",
    family: "Press Start 2P",
    description: "8-bit 街机标题",
    files: [
      { path: "pressstart2p/PressStart2P-Regular.ttf", weight: "400", style: "normal" },
    ],
  },
  {
    id: "silkscreen",
    name: "Silkscreen",
    category: "pixel",
    family: "Silkscreen",
    description: "轻量像素标题",
    files: [
      { path: "silkscreen/Silkscreen-Regular.ttf", weight: "400", style: "normal" },
    ],
  },
  {
    id: "vt323",
    name: "VT323",
    category: "pixel",
    family: "VT323",
    description: "终端屏幕像素字",
    files: [
      { path: "vt323/VT323-Regular.ttf", weight: "400", style: "normal" },
    ],
  },
];

export const FONT_REGIONS: FontRegion[] = [
  { id: "brand", label: "店面名称", description: "票头品牌与店铺名", defaultFont: "ibm-plex-mono" },
  { id: "title", label: "小票标题", description: "账单主标题", defaultFont: "instrument-sans" },
  { id: "period", label: "周期与时间", description: "统计日期与账单周期", defaultFont: "ibm-plex-mono" },
  { id: "total", label: "费用总额", description: "最醒目的金额数字", defaultFont: "instrument-sans" },
  { id: "section", label: "模块标题", description: "各数据模块的名称", defaultFont: "instrument-sans" },
  { id: "body", label: "明细正文", description: "指标名称、说明与备注", defaultFont: "instrument-sans" },
  { id: "values", label: "明细数值", description: "金额、数量、模型 ID 与辅助标签", defaultFont: "ibm-plex-mono" },
  { id: "barcode", label: "条码与落款", description: "条码编号与底部落款", defaultFont: "ibm-plex-mono" },
];

export const DEFAULT_FONT_REGIONS = Object.fromEntries(
  FONT_REGIONS.map(({ id, defaultFont }) => [id, defaultFont]),
) as Record<FontRegionId, string>;

export const BUILTIN_FONT_IDS = FONTS.map(({ id }) => id);
const CUSTOM_FONT_ASSET = /^[a-f0-9]{64}\.(?:woff2?|ttf|otf)$/;
const FONT_MIME: Record<string, string> = {
  woff2: "font/woff2",
  woff: "font/woff",
  ttf: "font/ttf",
  otf: "font/otf",
};
export const MAX_CUSTOM_FONTS = 12;

export const MODULES: ReceiptModule[] = [
  { id: "cost", label: "费用总额", description: "主金额、平均调用费用与未计价调用", enabled: true },
  { id: "tokens", label: "Token 明细", description: "输入、输出与缓存 Token 合计", enabled: true },
  { id: "calls", label: "网关调用", description: "总调用、成功与错误响应", enabled: true },
  { id: "cache", label: "缓存用量", description: "缓存读取、写入与未知状态", enabled: false },
  { id: "models", label: "模型分项", description: "按应用列出模型、费用与用量", enabled: true },
  { id: "providers", label: "供应商分项", description: "按上游供应商汇总费用与用量", enabled: true },
  { id: "trend", label: "趋势统计", description: "按统计区间查看每日费用变化", enabled: true },
  { id: "note", label: "自定义备注", description: "票面中间的个人留言", enabled: false },
  { id: "barcode", label: "票据条形码", description: "可调高度的 Code 39 装饰条码", enabled: true },
  { id: "footer", label: "小票落款", description: "底部品牌与致谢落款", enabled: true },
];

export const DEFAULT_OPTIONS: ReceiptOptions = {
  brand: "MAGPIE GATEWAY",
  receiptTitle: "今日账单",
  note: "感谢使用 Magpie",
  modules: MODULES,
  background: "paper",
  paper: "#f8f4ec",
  ink: "#282821",
  accent: "#ad593f",
  currency: "auto",
  decimals: 4,
  barcodeHeight: 128,
  customFont: "",
  customFontId: "",
  fontId: "instrument-sans",
  fontRegions: DEFAULT_FONT_REGIONS,
  customFonts: [],
  customBackground: "",
  backgroundId: "",
  backgroundFit: "cover",
  servicePort: 46137,
};

export const QUICK_PERIODS = ["day", "week", "month", "all"] as const;
export type QuickPeriod = (typeof QUICK_PERIODS)[number];
export type UsageSelection = { period: QuickPeriod | "range"; date?: string; from?: string; to?: string };

export function fontMimeForAsset(assetId: string): string {
  const extension = String(assetId).split(".").at(-1) ?? "";
  return FONT_MIME[extension] || "";
}

export function customFontIdFor(assetId: string): string {
  return `custom-${assetId}`;
}

export function customFontFamily(assetId: string): string {
  return `ReceiptCustom-${String(assetId).slice(0, 12)}`;
}

export function normalizeCustomFonts(saved: unknown, legacy: UnknownRecord = {}): CustomFont[] {
  const entries: CustomFont[] = [];
  const add = (assetId: string, name: unknown, fallbackName: string): void => {
    if (!CUSTOM_FONT_ASSET.test(assetId)) return;
    const id = customFontIdFor(assetId);
    if (entries.some((entry) => entry.id === id) || entries.length >= MAX_CUSTOM_FONTS) return;
    const cleaned = typeof name === "string" ? name.trim().slice(0, 80) : "";
    entries.push({
      id,
      name: cleaned || fallbackName,
      assetId,
      format: fontMimeForAsset(assetId),
    });
  };

  for (const item of Array.isArray(saved) ? saved : []) {
    if (!item || typeof item !== "object") continue;
    const data = asRecord(item);
    const assetId = typeof data.assetId === "string"
      ? data.assetId
      : typeof data.id === "string" && data.id.startsWith("custom-")
        ? data.id.slice("custom-".length)
        : "";
    add(assetId, data.name, `自定义字体 ${entries.length + 1}`);
  }

  const legacyCandidates = [
    legacy.assetId,
    legacy.customFontId,
    legacy.fontId,
  ];
  for (const candidate of legacyCandidates) {
    if (typeof candidate === "string") {
      add(candidate, legacy.name ?? legacy.customFont, "自定义字体");
    }
  }
  return entries;
}

export function normalizeFontRegions(saved: unknown, availableFontIds: string[] = []): Record<FontRegionId, string> {
  const source = asRecord(saved);
  const allowed = new Set([...BUILTIN_FONT_IDS, ...availableFontIds, "inherit"]);
  const result = Object.fromEntries(FONT_REGIONS.map((region) => {
    const value = source[region.id];
    return [region.id, typeof value === "string" && allowed.has(value) ? value : region.defaultFont];
  }));
  return result as Record<FontRegionId, string>;
}

export function resolveFontId(value: unknown, customFonts: CustomFont[] = []): string {
  const allowed = new Set([...BUILTIN_FONT_IDS, ...customFonts.map(({ id }) => id)]);
  return typeof value === "string" && allowed.has(value) ? value : DEFAULT_OPTIONS.fontId;
}

export type ExtensionContext = { magpie: unknown; usage: unknown; summary: UsageSummary; range: { from: string; date: string }; selection: UsageSelection; timeZone: string };
export type ExtensionDataSource = { id: string; modules?: ExtensionModuleDefinition[]; load: (context: ExtensionContext) => unknown | Promise<unknown> };
export type ExtensionModuleDefinition = {
  id: string;
  source: string;
  field: string;
  label?: string;
  description?: string;
  enabled?: boolean;
  valueLabel?: string;
  format?: string;
};
export function normalizeExtensions(
  definitions: ExtensionDataSource[] = [],
  moduleDefinitions: ExtensionModuleDefinition[] = [],
): { sources: Map<string, ExtensionDataSource>; modules: ReceiptModule[] } {
  const sources = new Map<string, ExtensionDataSource>();
  const modules: ReceiptModule[] = [];
  if (!Array.isArray(definitions)) return { sources, modules };

  for (const definition of definitions) {
    if (!definition || typeof definition.id !== "string" || !/^[a-z][a-z0-9_-]{0,31}$/.test(definition.id)) continue;
    if (typeof definition.load === "function") sources.set(definition.id, definition);
  }
  const definitionsWithModules = definitions.flatMap((definition) => definition.modules ?? []);
  for (const module of [...definitionsWithModules, ...moduleDefinitions]) {
    if (!module || typeof module.id !== "string" || !/^[a-z][a-z0-9_-]{0,31}$/.test(module.id)) continue;
    if (!sources.has(module.source) || !/^[a-z][a-zA-Z0-9_.-]{0,63}$/.test(module.field || "")) continue;
    modules.push({
      id: `extension-${module.id}`,
      label: typeof module.label === "string" ? module.label.slice(0, 48) : module.id,
      description: typeof module.description === "string"
        ? module.description.slice(0, 80)
        : "来自本地扩展的数据模块",
      enabled: module.enabled === true,
      source: module.source,
      field: module.field,
      valueLabel: typeof module.valueLabel === "string" ? module.valueLabel.slice(0, 48) : module.label || module.id,
      format: isModuleFormat(module.format) ? module.format : "text",
    });
  }
  return { sources, modules: [...new Map(modules.map((module) => [module.id, module])).values()] };
}

function isModuleFormat(value: string | undefined): value is ModuleFormat {
  return value === "text" || value === "number" || value === "tokens" || value === "money";
}

const CODE39: Record<string, string> = {
  0: "111221211", 1: "211211112", 2: "112211112", 3: "212211111",
  4: "111221112", 5: "211221111", 6: "112221111", 7: "111211212",
  8: "211211211", 9: "112211211", A: "211112112", B: "112112112",
  C: "212112111", D: "111122112", E: "211122111", F: "112122111",
  G: "111112212", H: "211112211", I: "112112211", J: "111122211",
  K: "211111122", L: "112111122", M: "212111121", N: "111121122",
  O: "211121121", P: "112121121", Q: "111111222", R: "211111221",
  S: "112111221", T: "111121221", U: "221111112", V: "122111112",
  W: "222111111", X: "121121112", Y: "221121111", Z: "122121111",
  "-": "121111212", ".": "221111211", $: "121212111",
  "/": "121211121", "+": "121112121", "%": "111212121", " ": "122111211",
  "*": "121121211",
};

export function shiftDate(date: string, amount: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export function normalizeDateRange(start: string, end: string, latest: string): { from: string; to: string } | null {
  const from = start <= end ? start : end;
  const to = start <= end ? end : start;
  return to <= latest ? { from, to } : null;
}

export function getPeriodRange(selection: UsageSelection, today: string): { from: string; date: string } {
  switch (selection.period) {
    case "day": {
      if (!selection.date) return { from: "", date: "" };
      const date = selection.date;
      return { from: date, date };
    }
    case "week":
      return { from: shiftDate(today, -6), date: today };
    case "month":
      return { from: shiftDate(today, -29), date: today };
    case "all":
      return { from: "all", date: today };
    case "range":
      return { from: selection.from || "", date: selection.to || "" };
    default:
      throw new Error(`Unknown usage period: ${selection.period}`);
  }
}

export function resolveReceiptTitle(value: unknown, selection: Partial<UsageSelection> = {}, today = ""): string {
  const configured = typeof value === "string" ? value.trim().slice(0, 40) : "";
  if (configured && configured !== DEFAULT_OPTIONS.receiptTitle) return configured;

  switch (selection.period) {
    case "day":
      return selection.date && selection.date !== today ? "当日账单" : "今日账单";
    case "week":
      return "近 7 日账单";
    case "month":
      return "近 30 日账单";
    case "all":
      return "全部账单";
    case "range":
      return "区间账单";
    default:
      return DEFAULT_OPTIONS.receiptTitle;
  }
}

function positive(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

function asRecord(value: unknown): UnknownRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as UnknownRecord
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function records<T extends object = UnknownRecord>(value: unknown): T[] {
  return Array.isArray(value)
    ? value.filter((item): item is T => item !== null && typeof item === "object" && !Array.isArray(item))
    : [];
}

function billingTokens(source: string): BillingToken[] {
  const tokens: BillingToken[] = [];
  let index = 0;
  while (index < source.length) {
    const rest = source.slice(index);
    const whitespace = rest.match(/^\s+/);
    if (whitespace) { index += whitespace[0].length; continue; }
    const number = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
    if (number) { tokens.push({ type: "number", value: Number(number[0]) }); index += number[0].length; continue; }
    const string = rest.match(/^"([^"\\]*(?:\\.[^"\\]*)*)"/);
    if (string) { tokens.push({ type: "string", value: string[1].replace(/\\(["\\])/g, "$1") }); index += string[0].length; continue; }
    const identifier = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (identifier) { tokens.push({ type: "identifier", value: identifier[0] }); index += identifier[0].length; continue; }
    const operator = ["<=", ">=", "==", "!=", "&&", "||"].find((value) => rest.startsWith(value));
    if (operator) { tokens.push({ type: "operator", value: operator }); index += operator.length; continue; }
    const character = rest[0];
    if (character && "+-*/%<>()?,:!".includes(character)) { tokens.push({ type: "operator", value: character }); index += 1; continue; }
    throw new Error(`Unsupported billing expression token near ${rest.slice(0, 16)}`);
  }
  tokens.push({ type: "eof", value: "" });
  return tokens;
}

function billingValue(value: BillingValue): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Invalid numeric billing value");
  return value;
}

function zonedTimeParts(date: Date, zone: string): Record<string, string> {
  const format = (timeZone: string): Record<string, string> => Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    }).formatToParts(date).map((part) => [part.type, part.value]),
  );
  try {
    return format(zone.trim() || "UTC");
  } catch {
    return format("UTC");
  }
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Evaluate a new-api billing expression and return its USD amount. */
export function evaluateBillingExpression(expression: string, usage: BillingUsage = {}, at: Date = new Date()): number {
  if (typeof expression !== "string" || !expression.trim()) throw new Error("Billing expression is empty");
  const tokens = billingTokens(expression.trim().replace(/^v1:/, ""));
  const identifiers = new Set(tokens.filter((token) => token.type === "identifier").map((token) => token.value));
  if (identifiers.has("image_count") && usage.imageCount !== undefined
      && (!Number.isInteger(usage.imageCount) || usage.imageCount < 1 || usage.imageCount > 128)) {
    throw new Error("Invalid image count");
  }
  let cursor = 0;
  const peek = (): BillingToken => tokens[cursor] ?? { type: "eof", value: "" };
  const take = (value?: string): BillingToken => {
    if (value && peek().value !== value) throw new Error(`Expected ${value} in billing expression`);
    return tokens[cursor++] ?? { type: "eof", value: "" };
  };
  const cacheRead = positive(usage.cacheRead);
  const write1h = positive(usage.cacheWrite1h);
  const write12h = positive(usage.cacheWrite12h);
  const shortWrite = Math.max(0, positive(usage.cacheWrite) - write1h - write12h);
  const imageInput = positive(usage.imageInput);
  const imageCache = positive(usage.imageCacheRead);
  const imageSplit = identifiers.has("img_cr") && imageCache <= cacheRead && imageCache <= imageInput
    ? imageCache : 0;
  const billableWrite = shortWrite + (identifiers.has("cc1h") ? 0 : write1h * 1.6)
    + (identifiers.has("cc12h") ? 0 : write12h * 2);
  const separateCache = usage.input !== undefined || usage.promptTokens === undefined;
  const input = positive(usage.input ?? usage.promptTokens);
  const len = separateCache ? input + cacheRead + shortWrite + write1h + write12h : input;
  const vars = {
    p: Math.max(0, len - cacheRead - shortWrite - write1h - write12h
      + (identifiers.has("cr") ? 0 : cacheRead - imageSplit) + (identifiers.has("cc") ? 0 : billableWrite)
      - (identifiers.has("ai") ? positive(usage.audioInput) : 0)
      - (identifiers.has("img") ? imageInput - imageSplit : 0)),
    c: Math.max(0, positive(usage.output ?? usage.completionTokens)
      - (identifiers.has("ao") ? positive(usage.audioOutput) : 0)
      - (identifiers.has("img_o") ? positive(usage.imageOutput) : 0)),
    cr: cacheRead - imageSplit,
    cc: billableWrite,
    cc1h: write1h,
    cc12h: write12h,
    ai: positive(usage.audioInput),
    ao: positive(usage.audioOutput),
    len,
    img: imageInput - imageSplit,
    img_cr: imageSplit,
    img_o: positive(usage.imageOutput),
    image_count: usage.imageCount === undefined ? 1 : positive(usage.imageCount),
  };
  const parameters = usage.params && typeof usage.params === "object"
    ? usage.params
    : (usage.parameters && typeof usage.parameters === "object" ? usage.parameters : {});
  const date = at instanceof Date && Number.isFinite(at.getTime()) ? at : new Date();
  const zones = new Map<string, Record<string, string>>();
  const call = (name: string, args: BillingValue[]): BillingValue => {
    const arity = ["tier", "has", "max", "min"].includes(name) ? 2 : 1;
    if (args.length !== arity) throw new Error(`Invalid billing arguments: ${name}`);
    switch (name) {
      case "tier": return billingValue(args[1]);
      case "fixed": return billingValue(args[0]) * 1_000_000;
      case "param": {
        const key = String(args[0] ?? "").trim();
        return Object.hasOwn(parameters, key) ? parameters[key] : null;
      }
      case "header": {
        const key = String(args[0] ?? "").trim().toLocaleLowerCase();
        const value = Object.entries(usage.headers || {}).find(([name]) => name.trim().toLocaleLowerCase() === key)?.[1];
        return value ?? "";
      }
      case "has": return args[0] !== null && args[1] !== null && String(args[1]) !== ""
        && String(args[0]).includes(String(args[1]));
      case "hour": case "minute": case "weekday": case "month": case "day": {
        const zone = String(args[0] ?? "UTC");
        const parts = zones.get(zone) ?? zonedTimeParts(date, zone);
        zones.set(zone, parts);
        return name === "weekday" ? WEEKDAY_INDEX[parts.weekday] : Number(parts[name]);
      }
      case "max": return Math.max(billingValue(args[0]), billingValue(args[1]));
      case "min": return Math.min(billingValue(args[0]), billingValue(args[1]));
      case "abs": return Math.abs(billingValue(args[0]));
      case "ceil": return Math.ceil(billingValue(args[0]));
      case "floor": return Math.floor(billingValue(args[0]));
      default: throw new Error(`Unsupported billing function: ${name}`);
    }
  };
  const primary = (): BillingValue => {
    const token = peek();
    if (token.type === "number") { take(); return token.value; }
    if (token.type === "string") { take(); return token.value; }
    if (token.type === "identifier") {
      take();
      if (peek().value !== "(") {
        if (token.value === "nil" || token.value === "null") return null;
        if (Object.hasOwn(vars, token.value)) return vars[token.value as keyof typeof vars];
        if (token.value === "true") return true;
        if (token.value === "false") return false;
        throw new Error(`Unknown billing variable: ${token.value}`);
      }
      take("(");
      const args: BillingValue[] = [];
      if (peek().value !== ")") { do { args.push(expressionPart(0)); } while (peek().value === "," && (take(","), true)); }
      take(")");
      return call(token.value, args);
    }
    if (token.value === "(") { take(); const value = expressionPart(0); take(")"); return value; }
    if (token.value === "+" || token.value === "-" || token.value === "!") {
      take();
      const value = primary();
      if (token.value === "!") return !Boolean(value);
      return token.value === "-" ? -billingValue(value) : billingValue(value);
    }
    throw new Error("Expected billing expression value");
  };
  const precedence: Record<string, number> = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, "<=": 4, ">": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };
  const apply = (operator: string, left: BillingValue, right: BillingValue): BillingValue => {
    switch (operator) {
      case "||": return Boolean(left) || Boolean(right);
      case "&&": return Boolean(left) && Boolean(right);
      case "==": return left === right;
      case "!=": return left !== right;
      case "<": return Number(left) < Number(right);
      case "<=": return Number(left) <= Number(right);
      case ">": return Number(left) > Number(right);
      case ">=": return Number(left) >= Number(right);
      case "+": return billingValue(left) + billingValue(right);
      case "-": return billingValue(left) - billingValue(right);
      case "*": return billingValue(left) * billingValue(right);
      case "/": return billingValue(left) / billingValue(right);
      case "%": return billingValue(left) % billingValue(right);
      default: throw new Error(`Unsupported billing operator: ${operator}`);
    }
  };
  function expressionPart(minPrecedence: number): BillingValue {
    let left = primary();
    while (true) {
      const operator = peek().value;
      if (operator === "?" && minPrecedence <= 0) {
        take("?"); const yes = expressionPart(0); take(":"); const no = expressionPart(0); left = Boolean(left) ? yes : no; continue;
      }
      const current = precedence[String(operator)];
      if (!current || current < minPrecedence) break;
      take();
      const right = expressionPart(current + 1);
      left = apply(String(operator), left, right);
    }
    return left;
  }
  const value = expressionPart(0);
  if (peek().type !== "eof") throw new Error("Unexpected trailing billing expression input");
  const amount = billingValue(value);
  if (amount < 0) throw new Error("Negative billing result");
  return amount / 1_000_000;
}

function byCost(left: Pick<UsageTotals, "cost" | "name">, right: Pick<UsageTotals, "cost" | "name">): number {
  return right.cost - left.cost || left.name.localeCompare(right.name);
}

function accumulateModel(models: Map<string, ModelSummary>, entry: ModelUsage, name: string, cost: number, iconHint?: string) {
  const model = models.get(name) ?? { name, model: name, calls: 0, cost: 0, tokens: 0 };
  const sourceIds = [...new Set([...(model.sourceIds ?? []), ...(entry.sourceIds ?? []), entry.model])];
  if (sourceIds.length > 1 || sourceIds[0] !== name) model.sourceIds = sourceIds;
  else delete model.sourceIds;
  model.calls += entry.calls;
  model.cost += cost;
  model.tokens += entry.tokens;
  if (iconHint) model.iconHint ??= iconHint;
  if (entry.providerIcon) model.providerIcon ??= entry.providerIcon;
  addModelUsage(model, entry);
  models.set(name, model);
}

type ModelAdjustment = { name: string; cost?: number; iconHint: string };

function groupUsage(agents: AgentSummary[], modelUsage: ModelUsage[], adjustments?: Map<ModelUsage, ModelAdjustment>) {
  const models = new Map<string, ModelSummary>();
  const providers = new Map<string, ProviderSummary>();
  const agentModels = new Map<string, Map<string, ModelSummary>>();
  const pricedAgents = new Set<string>();
  for (const entry of modelUsage) {
    const adjustment = adjustments?.get(entry);
    const { name, iconHint } = adjustment ?? entry;
    const cost = adjustment?.cost ?? entry.cost;
    if (adjustment?.cost !== undefined) pricedAgents.add(entry.agentId);
    accumulateModel(models, entry, name, cost, iconHint);
    const children = agentModels.get(entry.agentId) ?? new Map<string, ModelSummary>();
    accumulateModel(children, entry, name, cost, iconHint);
    agentModels.set(entry.agentId, children);

    if (!entry.providerId && !entry.providerName) continue;
    const id = entry.providerId || entry.providerName;
    const key = entry.providerId ? `id:${id}` : `name:${id}`;
    const provider = providers.get(key) ?? { id, name: id, calls: 0, cost: 0, tokens: 0 };
    if (entry.providerName) provider.name = entry.providerName;
    if (entry.providerIcon) provider.iconSrc ??= entry.providerIcon;
    provider.calls += entry.calls;
    provider.cost += cost;
    provider.tokens += entry.tokens;
    providers.set(key, provider);
  }
  return {
    models: [...models.values()].sort(byCost),
    providers: [...providers.values()].sort(byCost),
    agents: agents.map((agent) => {
      const children = [...(agentModels.get(agent.id)?.values() ?? [])].sort(byCost);
      const cost = pricedAgents.has(agent.id) ? replaceModelCost(agent.cost, agent.models, children) : agent.cost;
      return { ...agent, cost, models: children };
    }).sort(byCost),
  };
}

function replaceModelCost(original: number, before: ModelSummary[], after: ModelSummary[]): number {
  const sumCost = (models: ModelSummary[]) => models.reduce((sum, model) => sum + model.cost, 0);
  return Math.max(0, original - sumCost(before)) + sumCost(after);
}

function usageTotal(value: unknown, fallback: number): number {
  return (typeof value === "number" || (typeof value === "string" && value.trim())) && Number.isFinite(Number(value))
    ? positive(value) : fallback;
}

function identifier(value: unknown): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : text(value).trim();
}

export function summarizeUsage(day: unknown = {}, capturedAt = Date.now()): UsageSummary {
  const source = asRecord(day);
  const icons = asRecord(source.icons);
  const iconSource = (key: unknown) => {
    if (typeof key !== "string" || !Object.hasOwn(icons, key)) return undefined;
    const icon = text(asRecord(icons[key]).src);
    return /^data:image\/(?:png|jpe?g|webp|svg\+xml);base64,[a-z\d+/]+={0,2}$/i.test(icon) && icon.length <= 1_000_000
      ? icon
      : undefined;
  };
  const modelUsage: ModelUsage[] = [];
  const agents = new Map<string, AgentSummary>();
  const totals = { calls: 0, cost: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  const fields = Object.keys(totals) as Array<keyof typeof totals>;
  let modelDetailsIncomplete = positive(source.moreAgents) > 0;
  for (const agent of records(source.agents)) {
    const id = identifier(agent.id) || text(agent.name).trim() || "其他应用";
    const name = text(agent.name).trim() || id;
    const parent: AgentSummary = agents.get(id) ?? { id, name, calls: 0, cost: 0, tokens: 0, models: [], moreModels: 0 };
    parent.iconSrc ??= iconSource(agent.icon);
    parent.moreModels += positive(agent.moreModels);
    const entries = records(agent.models);
    modelDetailsIncomplete ||= parent.moreModels > 0 || (!entries.length && (positive(agent.calls) > 0 || positive(agent.cost) > 0));
    const aggregate = (field: keyof typeof totals) => {
      const amount = usageTotal(agent[field], entries.reduce((sum, entry) => sum + positive(entry[field]), 0));
      totals[field] += amount;
      return amount;
    };
    parent.calls += aggregate("calls");
    parent.cost += aggregate("cost");
    parent.tokens += aggregate("input") + aggregate("output") + aggregate("cacheRead") + aggregate("cacheWrite");
    agents.set(id, parent);

    for (const entry of entries) {
      const model = text(entry.model).trim() || "未知模型";
      const provider = asRecord(entry.provider);
      const usage: ModelUsage = {
        agentId: id, name: model, model,
        sourceIds: [model],
        providerId: identifier(entry.provider) || identifier(entry.providerId) || identifier(provider.id),
        providerName: text(entry.providerName).trim() || text(provider.name).trim(),
        providerIcon: iconSource(entry.icon),
        calls: positive(entry.calls), cost: positive(entry.cost),
        tokens: positive(entry.input) + positive(entry.output) + positive(entry.cacheRead) + positive(entry.cacheWrite),
      };
      addModelUsage(usage, entry);
      modelUsage.push(usage);
    }
  }
  for (const field of fields) totals[field] = usageTotal(source[field], totals[field]);
  const { input, output, cacheRead, cacheWrite } = totals;

  return {
    capturedAt,
    from: text(source.from) || text(source.date),
    date: text(source.date),
    today: text(source.today) || text(source.date),
    ...totals,
    errors: positive(source.errors),
    reasoning: positive(source.reasoning),
    unpriced: positive(source.unpriced),
    cacheUnknown: positive(source.cacheUnknown),
    totalTokens: input + output + cacheRead + cacheWrite,
    currency: source.currency === "CNY" ? "CNY" : "USD",
    rate: positive(source.rate),
    zone: text(source.zone),
    moreAgents: positive(source.moreAgents),
    modelDetailsIncomplete,
    modelUsage,
    ...groupUsage([...agents.values()], modelUsage),
    days: records(source.days).map((point) => ({
      date: text(point.date),
      calls: positive(point.calls),
      tokens: positive(point.tokens),
      cost: positive(point.cost),
    })),
  };
}

export function normalizeModelCatalog(payload: unknown): ModelCatalogEntry[] {
  const source = asRecord(payload);
  const rows = records<UnknownRecord>(source.data || source.models || payload);
  return rows.map((item): ModelCatalogEntry | null => {
    const modelId = typeof item.model_name === "string" ? item.model_name.trim() : "";
    if (!modelId) return null;
    return {
      id: modelId,
      name: modelId,
      vendor: typeof item.vendor_name === "string" ? item.vendor_name.trim() : "",
      description: typeof item.description === "string" ? item.description.trim() : "",
      icon: typeof item.icon === "string" ? item.icon.trim() : "",
      tags: typeof item.tags === "string"
        ? item.tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean)
        : Array.isArray(item.tags) ? item.tags.map((tag: unknown) => String(tag).trim()).filter(Boolean) : [],
      endpoints: Array.isArray(item.endpoints) ? item.endpoints : [],
      status: Number(item.status) || 0,
      nameRule: Number(item.name_rule) || 0,
    };
  }).filter((item): item is ModelCatalogEntry => item !== null);
}

export function findCatalogModel(catalog: unknown, modelId: string): ModelCatalogEntry | null {
  const source = String(modelId || "").trim();
  const key = source.toLowerCase();
  if (!key) return null;
  const models = records<ModelCatalogEntry>(catalog);
  const exact = models.find((item) => item.id.trim() === source);
  if (exact) return exact;
  const matches = models.filter((item) => item.id.trim().toLowerCase() === key);
  return matches.length === 1 ? matches[0] : null;
}

function normalizedModelKey(value: string): string {
  return String(value || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function resolvePriceModel(
  name: string,
  modelIds: string[] = [],
  priceConfig: PriceConfig | null = null,
  modelCatalog: ModelCatalogEntry[] = [],
): string {
  const config = priceConfig?.data || priceConfig || {};
  const expressions = config.billing_expr && typeof config.billing_expr === "object" ? config.billing_expr : {};
  const groupName = String(name || "").trim();
  if (groupName && Object.hasOwn(expressions, groupName)) return groupName;
  const group = normalizedModelKey(groupName);
  if (group === "deepseek" && Object.hasOwn(expressions, "deepseek-flash")) return "deepseek-flash";

  const keys = Object.keys(expressions);
  if (!keys.length) return "";
  const models = modelCatalog;
  const folded = new Map<string, string>();
  for (const id of [...keys, ...models.map((item) => item.id)]) {
    const key = normalizedModelKey(id);
    if (!key) continue;
    folded.set(key, folded.has(key) && folded.get(key) !== id ? "" : id);
  }
  const match = folded.get(group);
  if (match && Object.hasOwn(expressions, match)) return match;
  if (group) {
    const available = models.filter((item) => normalizedModelKey(item.vendor) === group
      && Object.hasOwn(expressions, item.id)
      && !item.tags?.some((tag) => /已弃用|deprecated/i.test(tag)));
    if (available.length === 1) return available[0].id;
  }

  const candidates = (Array.isArray(modelIds) ? modelIds : []).map((id) => String(id || "").trim()).filter(Boolean);
  for (const candidate of candidates) {
    if (Object.hasOwn(expressions, candidate)) return candidate;
  }
  for (const candidate of candidates) {
    const id = folded.get(normalizedModelKey(candidate));
    if (id && Object.hasOwn(expressions, id)) return id;
  }
  return "";
}

function indexModelMappings(
  mappings: ModelMapping[] | undefined,
  priceConfig: PriceConfig | null,
  modelCatalog: ModelCatalogEntry[],
): Map<string, { name: string; priceModel: string }> {
  const index = new Map<string, { name: string; priceModel: string }>();
  for (const mapping of records<ModelMapping>(mappings)) {
    const aliases = mapping.ids.map((id) => id.trim()).filter(Boolean);
    const name = mapping.name.trim();
    const selectedPrice = String(mapping.priceModel || "").trim();
    const priceModel = selectedPrice === ORIGINAL_PRICE_MODEL
      ? ""
      : selectedPrice || resolvePriceModel(name, aliases, priceConfig, modelCatalog);
    for (const id of aliases) {
      if (!index.has(id)) index.set(id, { name: name || id, priceModel });
    }
  }
  return index;
}

export function estimateModelCost(expression: string, models: ModelSummary[], now = new Date()): number | null {
  if (!expression || !models.length) return null;
  try {
    const identifiers = new Set(billingTokens(expression).filter((token) => token.type === "identifier").map((token) => token.value));
    if (["param", "header", "hour", "minute", "weekday", "day", "month"].some((name) => identifiers.has(name))) return null;
    const fixed = identifiers.has("fixed");
    const images = identifiers.has("image_count");
    let total = 0;
    for (const model of models) {
      if (images && model.imageCount === undefined) return null;
      if (fixed && !images && !model.calls) return null;
      if (identifiers.has("len") && model.calls !== 1) return null;
      if (((identifiers.has("p") || identifiers.has("len")) && model.input === undefined)
        || (identifiers.has("c") && model.output === undefined)
        || (identifiers.has("cr") && model.cacheRead === undefined)
        || (identifiers.has("cc") && model.cacheWrite === undefined)
        || (identifiers.has("cc1h") && model.cacheWrite1h === undefined)
        || (identifiers.has("cc12h") && model.cacheWrite12h === undefined)
        || (identifiers.has("ai") && model.audioInput === undefined)
        || (identifiers.has("ao") && model.audioOutput === undefined)
        || (identifiers.has("img") && model.imageInput === undefined)
        || (identifiers.has("img_cr") && model.imageCacheRead === undefined)
        || (identifiers.has("img_o") && model.imageOutput === undefined)) return null;
      const cost = evaluateBillingExpression(expression, model, now);
      total += fixed && !images ? cost * model.calls : cost;
    }
    return Number.isFinite(total) ? total : null;
  } catch {
    return null;
  }
}

export function applyModelPricing(
  summary: UsageSummary,
  options: Partial<ReceiptOptions> = {},
  priceConfig: PriceConfig | null = null,
  now = new Date(),
  modelCatalog: ModelCatalogEntry[] = [],
): UsageSummary {
  const config = priceConfig?.data || priceConfig || {};
  const expressions = config.billing_expr && typeof config.billing_expr === "object" ? config.billing_expr : {};
  const mappings = indexModelMappings(options.modelMappings, priceConfig, modelCatalog);
  const catalogIcons = new Map(modelCatalog.map((item) => [item.id, item.icon || item.vendor]));
  const groups = new Map<string, { entries: ModelUsage[]; priceModel: string }>();
  const adjustments = new Map<ModelUsage, ModelAdjustment>();
  for (const entry of summary.modelUsage) {
    const source = entry.model;
    const resolved = mappings.get(source) ?? { name: source, priceModel: source };
    const group = groups.get(resolved.name) ?? { entries: [], priceModel: resolved.priceModel };
    group.entries.push(entry);
    if (group.priceModel !== resolved.priceModel) group.priceModel = "";
    groups.set(resolved.name, group);
  }
  let priced = false;
  for (const [name, { entries, priceModel }] of groups) {
    const expression = !summary.modelDetailsIncomplete && priceModel && Object.hasOwn(expressions, priceModel)
      ? expressions[priceModel] : "";
    const costs = expression ? entries.map((entry) => estimateModelCost(expression, [entry], now)) : [];
    const canPrice = costs.length > 0 && costs.every((amount) => amount !== null);
    priced ||= canPrice;
    entries.forEach((entry, index) => {
      const iconHint = catalogIcons.get(priceModel) || catalogIcons.get(entry.model) || priceModel || entry.model;
      adjustments.set(entry, { name, iconHint, cost: canPrice ? costs[index] : undefined });
    });
  }
  const grouped = groupUsage(summary.agents, summary.modelUsage, adjustments);
  return {
    ...summary,
    ...grouped,
    cost: priced ? replaceModelCost(summary.cost, summary.models, grouped.models) : summary.cost,
  };
}

export function resolveModules(saved: unknown, extensions: ReceiptModule[] = []): { modules: ReceiptModule[]; unknownIds: string[] } {
  const available = [...MODULES, ...extensions];
  const savedModules = records<UnknownRecord>(saved).filter((item): item is UnknownRecord & { id: string } => typeof item.id === "string");
  const legacyAgents = savedModules.find((item) => item.id === "agents");
  const savedModels = savedModules.find((item) => item.id === "models");
  const useAgents = legacyAgents && (!savedModels || (legacyAgents.enabled === true && savedModels.enabled === false));
  const choices = savedModules.filter((item) => item.id !== (useAgents ? "models" : "agents"))
    .map((item) => item.id === "agents"
      ? { ...item, id: "models", title: item.title === "应用分项" ? "模型分项" : item.title }
      : item);
  const userOptions = new Map(choices.map((item) => [item.id, item] as const));
  const registered = new Set(available.map((module) => module.id));
  const ordered = [...new Set(choices.map((item) => text(item.id)))]
    .map((id) => available.find((module) => module.id === id))
    .filter((module): module is ReceiptModule => module !== undefined);
  const used = new Set(ordered.map((module) => module.id));

  for (const module of available) {
    if (used.has(module.id)) continue;
    if (module.id === "providers" && used.has("models")) {
      ordered.splice(ordered.findIndex((item) => item.id === "models") + 1, 0, module);
    } else ordered.push(module);
  }

  return {
    modules: ordered.map((module): ReceiptModule => {
      const saved = userOptions.get(module.id);
      const savedTitle = text(saved?.title).slice(0, 48);
      return {
        ...module,
        enabled: typeof saved?.enabled === "boolean" ? saved.enabled : module.enabled,
        title: module.id === "trend" && savedTitle === "每日趋势"
          ? "趋势统计"
          : savedTitle || module.label,
      };
    }),
    unknownIds: [...userOptions.keys()].filter((id) => typeof id === "string" && !registered.has(id)),
  };
}

export function reorderModules(modules: ReceiptModule[], orderedEnabledIds: string[] = []): ReceiptModule[] {
  const list = modules;
  const enabledById = new Map<string, ReceiptModule>();
  for (const module of list) {
    if (module.enabled) enabledById.set(module.id, module);
  }

  const seen = new Set<string>();
  const enabled: ReceiptModule[] = [];
  for (const id of orderedEnabledIds) {
    const module = enabledById.get(id);
    if (!module || seen.has(id)) continue;
    seen.add(id);
    enabled.push(module);
  }
  for (const [id, module] of enabledById) {
    if (!seen.has(id)) enabled.push(module);
  }

  return [...enabled, ...list.filter((module) => !module.enabled)];
}

export function setModuleEnabled(modules: ReceiptModule[], id: string, enabled: boolean): ReceiptModule[] {
  const list = modules;
  const target = list.find((module) => module.id === id);
  if (!target) return list;
  const rest = list.filter((module) => module.id !== id);

  if (enabled) {
    let insertAt = 0;
    for (let index = rest.length - 1; index >= 0; index -= 1) {
      if (rest[index].enabled) {
        insertAt = index + 1;
        break;
      }
    }
    rest.splice(insertAt, 0, { ...target, enabled: true });
    return rest;
  }

  return [
    ...rest.filter((module) => module.enabled),
    { ...target, enabled: false },
    ...rest.filter((module) => !module.enabled),
  ];
}

export function moveModule(modules: ReceiptModule[], id: string, direction: number): ReceiptModule[] {
  const list = modules;
  const enabled = list.filter((module) => module.enabled);
  const index = enabled.findIndex((module) => module.id === id);
  const destination = index + direction;
  if (index < 0 || destination < 0 || destination >= enabled.length) return list;
  [enabled[index], enabled[destination]] = [enabled[destination], enabled[index]];
  return reorderModules(list, enabled.map((module) => module.id));
}

export function createBarcode(value: string): { value: string; encoded: string; bars: Array<{ x: number; width: number }>; width: number } {
  const readable = String(value).toUpperCase().replace(/[^A-Z0-9. -$/+%]/g, "-").slice(0, 20) || "MAGPIE";
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";
  const checksum = alphabet[[...readable].reduce((sum, character) => sum + Math.max(0, alphabet.indexOf(character)), 0) % alphabet.length];
  const encoded = `*${readable}${checksum}*`;
  const bars: Array<{ x: number; width: number }> = [];
  let cursor = 0;

  for (let charIndex = 0; charIndex < encoded.length; charIndex += 1) {
    const pattern = CODE39[encoded[charIndex]] ?? "";
    for (let index = 0; index < pattern.length; index += 1) {
      const width = pattern[index] === "2" ? 2.4 : 1;
      if (index % 2 === 0) bars.push({ x: cursor, width });
      cursor += width;
    }
    if (charIndex < encoded.length - 1) cursor += 1;
  }

  return { value: readable, encoded, bars, width: cursor };
}
