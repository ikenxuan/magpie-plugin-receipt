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
  calls: number;
  cost: number;
  tokens: number;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
};
export type AgentSummary = { name: string; calls: number; cost: number; tokens: number };
export type DaySummary = { date: string; calls: number; tokens: number; cost: number };
export type UsageSummary = {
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
  models: ModelSummary[];
  agents: AgentSummary[];
  days: DaySummary[];
};
type WorkingModelSummary = ModelSummary & Required<Pick<ModelSummary, "input" | "output" | "cacheRead" | "cacheWrite">>;

function createWorkingModelSummary(name: string): WorkingModelSummary {
  const model = { name, model: name, calls: 0, cost: 0, tokens: 0 } as WorkingModelSummary;
  for (const field of ["input", "output", "cacheRead", "cacheWrite"] as const) {
    Object.defineProperty(model, field, { value: 0, writable: true, enumerable: false, configurable: true });
  }
  return model;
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
  imageCount?: number;
  params?: Record<string, BillingValue>;
  parameters?: Record<string, BillingValue>;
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
type BillingValue = number | string | boolean;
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
  { id: "models", label: "模型分项", description: "按模型 ID 合并费用与调用量", enabled: true },
  { id: "agents", label: "应用分项", description: "按调用应用汇总费用与 Token", enabled: false },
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
    if (character && "+-*/%<>()?,:".includes(character)) { tokens.push({ type: "operator", value: character }); index += 1; continue; }
    throw new Error(`Unsupported billing expression token near ${rest.slice(0, 16)}`);
  }
  tokens.push({ type: "eof", value: "" });
  return tokens;
}

function billingValue(value: BillingValue): number {
  if (typeof value === "boolean") return value ? 1 : 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

/** Evaluate a new-api billing expression and return its USD amount. */
export function evaluateBillingExpression(expression: string, usage: BillingUsage = {}, at: Date = new Date()): number {
  if (typeof expression !== "string" || !expression.trim()) throw new Error("Billing expression is empty");
  const tokens = billingTokens(expression);
  let cursor = 0;
  const peek = (): BillingToken => tokens[cursor] ?? { type: "eof", value: "" };
  const take = (value?: string): BillingToken => {
    if (value && peek().value !== value) throw new Error(`Expected ${value} in billing expression`);
    return tokens[cursor++] ?? { type: "eof", value: "" };
  };
  const vars = {
    p: positive(usage.input ?? usage.promptTokens),
    c: positive(usage.output ?? usage.completionTokens),
    cr: positive(usage.cacheRead),
    cc: positive(usage.cacheWrite),
    cc1h: positive(usage.cacheWrite1h),
    cc12h: positive(usage.cacheWrite12h),
    ai: positive(usage.audioInput),
    ao: positive(usage.audioOutput),
    len: positive(usage.input ?? usage.promptTokens),
    image_count: positive(usage.imageCount),
    n: positive(usage.imageCount),
  };
  const parameters = usage.params && typeof usage.params === "object"
    ? usage.params
    : (usage.parameters && typeof usage.parameters === "object" ? usage.parameters : {});
  const date = at instanceof Date && Number.isFinite(at.getTime()) ? at : new Date();
  const call = (name: string, args: BillingValue[]): BillingValue => {
    switch (name) {
      case "tier": return billingValue(args[1]);
      case "fixed": return billingValue(args[0]) * 1_000_000;
      case "weekday": return date.getUTCDay();
      case "hour": return date.getUTCHours();
      case "param": return parameters[String(args[0] ?? "")] ?? 0;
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
        const variable = vars[token.value as keyof typeof vars];
        if (variable !== undefined) return variable;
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
    if (token.value === "+" || token.value === "-") { take(); const value = primary(); return token.value === "-" ? -billingValue(value) : billingValue(value); }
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
      case "/": return billingValue(right) === 0 ? 0 : billingValue(left) / billingValue(right);
      case "%": return billingValue(right) === 0 ? 0 : billingValue(left) % billingValue(right);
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
  return Math.max(0, billingValue(value)) / 1_000_000;
}

export function summarizeUsage(day: unknown = {}): UsageSummary {
  const source = asRecord(day);
  const models = new Map<string, WorkingModelSummary>();
  const agents = new Map<string, AgentSummary>();
  let modelDetailsIncomplete = positive(source.moreAgents) > 0;

  for (const agent of records(source.agents)) {
    const agentName = text(agent.name) || "其他应用";
    const agentKey = text(agent.id) || agentName;
    const agentSummary = agents.get(agentKey) || { name: agentName, calls: 0, cost: 0, tokens: 0 };
    agentSummary.calls += positive(agent.calls);
    agentSummary.cost += positive(agent.cost);
    agentSummary.tokens += positive(agent.input) + positive(agent.output) + positive(agent.cacheRead) + positive(agent.cacheWrite);
    agents.set(agentKey, agentSummary);
    modelDetailsIncomplete ||= positive(agent.moreModels) > 0;

    for (const entry of records(agent.models)) {
      const modelName = text(entry.model) || "未知模型";
      const key = modelName;
      const model = models.get(key) || createWorkingModelSummary(modelName);
      model.calls += positive(entry.calls);
      model.cost += positive(entry.cost);
      model.tokens += positive(entry.input) + positive(entry.output) + positive(entry.cacheRead) + positive(entry.cacheWrite);
      for (const field of ["input", "output", "cacheRead", "cacheWrite"] as const) {
        Object.defineProperty(model, field, {
          value: positive(model[field]) + positive(entry[field]),
          writable: true,
          enumerable: false,
          configurable: true,
        });
      }
      models.set(key, model);
    }
  }

  const input = positive(source.input);
  const output = positive(source.output);
  const cacheRead = positive(source.cacheRead);
  const cacheWrite = positive(source.cacheWrite);

  return {
    from: text(source.from) || text(source.date),
    date: text(source.date),
    today: text(source.today) || text(source.date),
    calls: positive(source.calls),
    errors: positive(source.errors),
    cost: positive(source.cost),
    input,
    output,
    cacheRead,
    cacheWrite,
    reasoning: positive(source.reasoning),
    unpriced: positive(source.unpriced),
    cacheUnknown: positive(source.cacheUnknown),
    totalTokens: input + output + cacheRead + cacheWrite,
    currency: source.currency === "CNY" ? "CNY" : "USD",
    rate: positive(source.rate),
    zone: text(source.zone),
    moreAgents: positive(source.moreAgents),
    modelDetailsIncomplete,
    models: [...models.values()].sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name)),
    agents: [...agents.values()].sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name)),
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
  const models = new Map<string, WorkingModelSummary>();
  let pricedEntries = 0;
  const originalModelCost = summary.models.reduce((sum, entry) => sum + positive(entry.cost), 0);
  for (const entry of summary.models) {
    const source = String(entry.model || entry.name || "未知模型");
    const resolved = mappings.get(source) || { name: source, priceModel: source };
    const model = models.get(resolved.name) || createWorkingModelSummary(resolved.name);
    const input = positive(entry.input);
    const output = positive(entry.output);
    const cacheRead = positive(entry.cacheRead);
    const cacheWrite = positive(entry.cacheWrite);
    model.calls += positive(entry.calls);
    model.tokens += positive(entry.tokens);
    model.input = positive(model.input) + input;
    model.output = positive(model.output) + output;
    model.cacheRead = positive(model.cacheRead) + cacheRead;
    model.cacheWrite = positive(model.cacheWrite) + cacheWrite;
    const expression = resolved.priceModel && Object.hasOwn(expressions, resolved.priceModel) ? expressions[resolved.priceModel] : null;
    let calculated = null;
    if (expression) {
      try {
        calculated = evaluateBillingExpression(expression, {
          input, output, cacheRead, cacheWrite,
        }, now);
      } catch {
        calculated = null;
      }
    }
    const cost = calculated === null ? positive(entry.cost) : calculated;
    model.cost += cost;
    if (calculated !== null) pricedEntries += 1;
    models.set(resolved.name, model);
  }
  const next = {
    ...summary,
    models: [...models.values()].sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name)),
  };
  if (pricedEntries > 0) {
    const remainder = Math.max(0, positive(summary.cost) - originalModelCost);
    next.cost = remainder + [...models.values()].reduce((sum, model) => sum + model.cost, 0);
  }
  return next;
}

export function resolveModules(saved: unknown, extensions: ReceiptModule[] = []): { modules: ReceiptModule[]; unknownIds: string[] } {
  const available = [...MODULES, ...extensions];
  const choices = records<UnknownRecord>(saved).filter((item): item is UnknownRecord & { id: string } => typeof item.id === "string");
  const userOptions = new Map(choices.map((item) => [item.id, item] as const));
  const registered = new Set(available.map((module) => module.id));
  const ordered = [...new Set(choices.map((item) => text(item.id)))]
    .map((id) => available.find((module) => module.id === id))
    .filter((module): module is ReceiptModule => module !== undefined);
  const used = new Set(ordered.map((module) => module.id));

  for (const module of available) {
    if (!used.has(module.id)) ordered.push(module);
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
