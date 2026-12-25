export const RECEIPT_BASE_WIDTH = 720;

export const FONT_CATEGORIES = [
  { id: "sans", label: "现代无衬线" },
  { id: "serif", label: "编辑衬线" },
  { id: "print", label: "打印小票" },
  { id: "pixel", label: "像素复古" },
];

export const FONTS = [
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

export const FONT_REGIONS = [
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
);

export const BUILTIN_FONT_IDS = FONTS.map(({ id }) => id);
const CUSTOM_FONT_ASSET = /^[a-f0-9]{64}\.(?:woff2?|ttf|otf)$/;
const FONT_MIME = {
  woff2: "font/woff2",
  woff: "font/woff",
  ttf: "font/ttf",
  otf: "font/otf",
};
export const MAX_CUSTOM_FONTS = 12;

export const MODULES = [
  { id: "cost", label: "费用总额", description: "主金额、平均调用费用与未计价调用", enabled: true },
  { id: "tokens", label: "Token 明细", description: "输入、输出与缓存 Token 合计", enabled: true },
  { id: "calls", label: "网关调用", description: "总调用、成功与错误响应", enabled: true },
  { id: "cache", label: "缓存用量", description: "缓存读取、写入与未知状态", enabled: false },
  { id: "models", label: "模型分项", description: "按模型 ID 合并费用与调用量", enabled: true },
  { id: "agents", label: "应用分项", description: "按调用应用汇总费用与 Token", enabled: false },
  { id: "trend", label: "每日趋势", description: "区间内最近 14 日的费用柱状图", enabled: true },
  { id: "note", label: "自定义备注", description: "票面中间的个人留言", enabled: false },
  { id: "barcode", label: "票据条形码", description: "可调高度的 Code 39 装饰条码", enabled: true },
  { id: "footer", label: "小票落款", description: "底部品牌与致谢落款", enabled: true },
];

export const DEFAULT_OPTIONS = {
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

export const QUICK_PERIODS = ["day", "week", "month", "all"];

export function fontMimeForAsset(assetId) {
  const extension = String(assetId).split(".").at(-1);
  return FONT_MIME[extension] || "";
}

export function customFontIdFor(assetId) {
  return `custom-${assetId}`;
}

export function customFontFamily(assetId) {
  return `ReceiptCustom-${String(assetId).slice(0, 12)}`;
}

export function normalizeCustomFonts(saved, legacy = {}) {
  const entries = [];
  const add = (assetId, name, fallbackName) => {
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
    const assetId = typeof item.assetId === "string"
      ? item.assetId
      : typeof item.id === "string" && item.id.startsWith("custom-")
        ? item.id.slice("custom-".length)
        : "";
    add(assetId, item.name, `自定义字体 ${entries.length + 1}`);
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

export function normalizeFontRegions(saved, availableFontIds = []) {
  const source = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  const allowed = new Set([...BUILTIN_FONT_IDS, ...availableFontIds, "inherit"]);
  return Object.fromEntries(FONT_REGIONS.map((region) => {
    const value = source[region.id];
    return [region.id, typeof value === "string" && allowed.has(value) ? value : region.defaultFont];
  }));
}

export function resolveFontId(value, customFonts = []) {
  const allowed = new Set([...BUILTIN_FONT_IDS, ...customFonts.map(({ id }) => id)]);
  return typeof value === "string" && allowed.has(value) ? value : DEFAULT_OPTIONS.fontId;
}

export function normalizeExtensions(definitions = [], moduleDefinitions = []) {
  const sources = new Map();
  const modules = [];
  if (!Array.isArray(definitions)) return { sources, modules };

  for (const definition of definitions) {
    if (!definition || typeof definition.id !== "string" || !/^[a-z][a-z0-9_-]{0,31}$/.test(definition.id)) continue;
    if (typeof definition.load === "function") sources.set(definition.id, definition);
  }
  const definitionsWithModules = definitions.flatMap((definition) =>
    Array.isArray(definition?.modules) ? definition.modules : []);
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
      format: ["text", "number", "tokens", "money"].includes(module.format) ? module.format : "text",
    });
  }
  return { sources, modules: [...new Map(modules.map((module) => [module.id, module])).values()] };
}

const CODE39 = {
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

export function shiftDate(date, amount) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export function getPeriodRange(selection, today) {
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
      return { from: selection.from, date: selection.to };
    default:
      throw new Error(`Unknown usage period: ${selection.period}`);
  }
}

export function resolveReceiptTitle(value, selection = {}, today = "") {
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

function positive(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

function records(value) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === "object") : [];
}

function billingTokens(source) {
  const tokens = [];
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
    if ("+-*/%<>()?,:".includes(rest[0])) { tokens.push({ type: "operator", value: rest[0] }); index += 1; continue; }
    throw new Error(`Unsupported billing expression token near ${rest.slice(0, 16)}`);
  }
  tokens.push({ type: "eof", value: "" });
  return tokens;
}

function billingValue(value) {
  if (typeof value === "boolean") return value ? 1 : 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

/** Evaluate a new-api billing expression and return its USD amount. */
export function evaluateBillingExpression(expression, usage = {}, at = new Date()) {
  if (typeof expression !== "string" || !expression.trim()) throw new Error("Billing expression is empty");
  const tokens = billingTokens(expression);
  let cursor = 0;
  const peek = () => tokens[cursor];
  const take = (value) => {
    if (value && peek().value !== value) throw new Error(`Expected ${value} in billing expression`);
    return tokens[cursor++];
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
  const call = (name, args) => {
    switch (name) {
      case "tier": return billingValue(args[1]);
      case "fixed": return billingValue(args[0]) * 1_000_000;
      case "weekday": return date.getUTCDay();
      case "hour": return date.getUTCHours();
      case "param": return parameters[String(args[0] ?? "")] ?? 0;
      default: throw new Error(`Unsupported billing function: ${name}`);
    }
  };
  const primary = () => {
    const token = peek();
    if (token.type === "number") { take(); return token.value; }
    if (token.type === "string") { take(); return token.value; }
    if (token.type === "identifier") {
      take();
      if (peek().value !== "(") return Object.hasOwn(vars, token.value) ? vars[token.value] : (token.value === "true" ? true : token.value === "false" ? false : (() => { throw new Error(`Unknown billing variable: ${token.value}`); })());
      take("(");
      const args = [];
      if (peek().value !== ")") { do { args.push(expressionPart(0)); } while (peek().value === "," && (take(","), true)); }
      take(")");
      return call(token.value, args);
    }
    if (token.value === "(") { take(); const value = expressionPart(0); take(")"); return value; }
    if (token.value === "+" || token.value === "-") { take(); const value = primary(); return token.value === "-" ? -billingValue(value) : billingValue(value); }
    throw new Error("Expected billing expression value");
  };
  const precedence = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, "<=": 4, ">": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };
  const apply = (operator, left, right) => {
    switch (operator) {
      case "||": return Boolean(left) || Boolean(right);
      case "&&": return Boolean(left) && Boolean(right);
      case "==": return left === right;
      case "!=": return left !== right;
      case "<": return left < right;
      case "<=": return left <= right;
      case ">": return left > right;
      case ">=": return left >= right;
      case "+": return billingValue(left) + billingValue(right);
      case "-": return billingValue(left) - billingValue(right);
      case "*": return billingValue(left) * billingValue(right);
      case "/": return billingValue(right) === 0 ? 0 : billingValue(left) / billingValue(right);
      case "%": return billingValue(right) === 0 ? 0 : billingValue(left) % billingValue(right);
      default: throw new Error(`Unsupported billing operator: ${operator}`);
    }
  };
  function expressionPart(minPrecedence) {
    let left = primary();
    while (true) {
      const operator = peek().value;
      if (operator === "?" && minPrecedence <= 0) {
        take("?"); const yes = expressionPart(0); take(":"); const no = expressionPart(0); left = Boolean(left) ? yes : no; continue;
      }
      const current = precedence[operator];
      if (!current || current < minPrecedence) break;
      take();
      const right = expressionPart(current + 1);
      left = apply(operator, left, right);
    }
    return left;
  }
  const value = expressionPart(0);
  if (peek().type !== "eof") throw new Error("Unexpected trailing billing expression input");
  return Math.max(0, billingValue(value)) / 1_000_000;
}

export function summarizeUsage(day = {}) {
  const source = day && typeof day === "object" ? day : {};
  const models = new Map();
  const agents = new Map();
  let modelDetailsIncomplete = positive(source.moreAgents) > 0;

  for (const agent of records(source.agents)) {
    const agentName = agent.name || "其他应用";
    const agentKey = agent.id || agentName;
    const agentSummary = agents.get(agentKey) || { name: agentName, calls: 0, cost: 0, tokens: 0 };
    agentSummary.calls += positive(agent.calls);
    agentSummary.cost += positive(agent.cost);
    agentSummary.tokens += positive(agent.input) + positive(agent.output) + positive(agent.cacheRead) + positive(agent.cacheWrite);
    agents.set(agentKey, agentSummary);
    modelDetailsIncomplete ||= positive(agent.moreModels) > 0;

    for (const entry of records(agent.models)) {
      const modelName = entry.model || "未知模型";
      const key = modelName;
      const model = models.get(key) || { name: modelName, model: modelName, calls: 0, cost: 0, tokens: 0 };
      model.calls += positive(entry.calls);
      model.cost += positive(entry.cost);
      model.tokens += positive(entry.input) + positive(entry.output) + positive(entry.cacheRead) + positive(entry.cacheWrite);
      for (const field of ["input", "output", "cacheRead", "cacheWrite"]) {
        const current = Number(model[field]) || 0;
        Object.defineProperty(model, field, { value: current + positive(entry[field]), writable: true, enumerable: false, configurable: true });
      }
      models.set(key, model);
    }
  }

  const input = positive(source.input);
  const output = positive(source.output);
  const cacheRead = positive(source.cacheRead);
  const cacheWrite = positive(source.cacheWrite);

  return {
    from: source.from || source.date || "",
    date: source.date || "",
    today: source.today || source.date || "",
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
    zone: typeof source.zone === "string" ? source.zone : "",
    moreAgents: positive(source.moreAgents),
    modelDetailsIncomplete,
    models: [...models.values()].sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name)),
    agents: [...agents.values()].sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name)),
    days: records(source.days).map((point) => ({
      date: point.date,
      calls: positive(point.calls),
      tokens: positive(point.tokens),
      cost: positive(point.cost),
    })),
  };
}

export function normalizeModelCatalog(payload) {
  const source = payload && typeof payload === "object" ? payload : {};
  const rows = records(source.data || source.models || payload);
  return rows.map((item) => {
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
        : Array.isArray(item.tags) ? item.tags.map((tag) => String(tag).trim()).filter(Boolean) : [],
      endpoints: Array.isArray(item.endpoints) ? item.endpoints : [],
      status: Number(item.status) || 0,
      nameRule: Number(item.name_rule) || 0,
    };
  }).filter(Boolean);
}

export function findCatalogModel(catalog, modelId) {
  const source = String(modelId || "").trim();
  const key = source.toLowerCase();
  if (!key) return null;
  const models = records(catalog);
  const exact = models.find((item) => String(item.id || item.model_name || "").trim() === source);
  if (exact) return exact;
  const matches = models.filter((item) => String(item.id || item.model_name || "").trim().toLowerCase() === key);
  return matches.length === 1 ? matches[0] : null;
}

export function resolvePriceModel(name, modelIds = [], priceConfig = null, modelCatalog = []) {
  const config = priceConfig?.data || priceConfig || {};
  const expressions = config.billing_expr && typeof config.billing_expr === "object" ? config.billing_expr : {};
  const keys = Object.keys(expressions);
  const candidates = [name, ...(Array.isArray(modelIds) ? modelIds : [])]
    .map((candidate) => String(candidate || "").trim())
    .filter(Boolean);
  const groupName = String(name || "").trim();
  if (Object.hasOwn(expressions, groupName)) return groupName;

  const normalized = (value) => String(value || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const foldedKeys = (candidate) => keys.filter((key) => normalized(key) === normalized(candidate));
  const group = normalized(groupName);
  const models = records(modelCatalog);
  const matchingVendors = [...new Set(models
    .filter((item) => normalized(item.vendor) === group)
    .map((item) => item.vendor))];
  if (group && matchingVendors.length === 1) {
    const vendor = matchingVendors[0];
    const vendorModels = models.filter((item) => item.vendor === vendor && Object.hasOwn(expressions, item.id));
    const canonicalFlash = vendorModels.find((item) => normalized(item.id) === `${group}flash`);
    if (canonicalFlash) return canonicalFlash.id;
    const unambiguous = vendorModels.filter((item) => !item.tags?.some((tag) => /已弃用|deprecated/i.test(tag)));
    if (unambiguous.length === 1) return unambiguous[0].id;
  }

  for (const candidate of candidates.slice(1)) {
    if (Object.hasOwn(expressions, candidate)) return candidate;
  }
  const normalizedNameMatches = foldedKeys(groupName);
  if (normalizedNameMatches.length === 1) return normalizedNameMatches[0];
  for (const candidate of candidates.slice(1)) {
    const matches = foldedKeys(candidate);
    if (matches.length === 1) return matches[0];
  }
  return "";
}

function resolveModelMapping(modelName, mappings) {
  const source = String(modelName || "未知模型");
  for (const mapping of records(mappings)) {
    const aliases = Array.isArray(mapping.aliases)
      ? mapping.aliases
      : String(mapping.aliases || mapping.ids || "").split(/[\n,，]/);
    if (aliases.some((alias) => String(alias).trim() && String(alias).trim() === source)) {
      return {
        name: String(mapping.name || mapping.displayName || source).trim() || source,
        priceModel: String(mapping.priceModel || mapping.model || mapping.name || source).trim() || source,
      };
    }
  }
  return { name: source, priceModel: source };
}

export function applyModelPricing(summary, options = {}, priceConfig = null, now = new Date()) {
  if (!summary || typeof summary !== "object") return summary;
  const config = priceConfig?.data || priceConfig || {};
  const expressions = config.billing_expr && typeof config.billing_expr === "object" ? config.billing_expr : {};
  const mappings = Array.isArray(options.modelMappings) ? options.modelMappings : [];
  const models = new Map();
  let pricedEntries = 0;
  const originalModelCost = [...records(summary.models)].reduce((sum, entry) => sum + positive(entry.cost), 0);
  for (const entry of records(summary.models)) {
    const resolved = resolveModelMapping(entry.model || entry.name, mappings);
    const model = models.get(resolved.name) || {
      name: resolved.name, model: resolved.name, calls: 0, cost: 0, tokens: 0,
    };
    model.calls += positive(entry.calls);
    model.tokens += positive(entry.tokens);
    const expression = expressions[resolved.priceModel] || expressions[entry.model] || expressions[entry.name];
    const input = positive(entry.input);
    const output = positive(entry.output);
    const cacheRead = positive(entry.cacheRead);
    const cacheWrite = positive(entry.cacheWrite);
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

export function resolveModules(saved, extensions = []) {
  const available = [...MODULES, ...extensions];
  const choices = records(saved).filter((item) => typeof item.id === "string");
  const userOptions = new Map(choices.map((item) => [item.id, item]));
  const registered = new Set(available.map((module) => module.id));
  const ordered = [...new Set(choices.map((item) => item.id))]
    .map((id) => available.find((module) => module.id === id)).filter(Boolean);
  const used = new Set(ordered.map((module) => module.id));

  for (const module of available) {
    if (!used.has(module.id)) ordered.push(module);
  }

  return {
    modules: ordered.map((module) => ({
      ...module,
      enabled: typeof userOptions.get(module.id)?.enabled === "boolean"
        ? userOptions.get(module.id).enabled
        : module.enabled,
      title: typeof userOptions.get(module.id)?.title === "string"
        ? userOptions.get(module.id).title.slice(0, 48)
        : module.label,
    })),
    unknownIds: [...userOptions.keys()].filter((id) => !registered.has(id)),
  };
}

export function reorderModules(modules, orderedEnabledIds = []) {
  const list = records(modules).filter((module) => typeof module.id === "string");
  const enabledById = new Map();
  for (const module of list) {
    if (module.enabled) enabledById.set(module.id, module);
  }

  const seen = new Set();
  const enabled = [];
  for (const id of Array.isArray(orderedEnabledIds) ? orderedEnabledIds : []) {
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

export function setModuleEnabled(modules, id, enabled) {
  const list = records(modules).filter((module) => typeof module.id === "string");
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

export function moveModule(modules, id, direction) {
  const list = records(modules).filter((module) => typeof module.id === "string");
  const enabled = list.filter((module) => module.enabled);
  const index = enabled.findIndex((module) => module.id === id);
  const destination = index + direction;
  if (index < 0 || destination < 0 || destination >= enabled.length) return list;
  [enabled[index], enabled[destination]] = [enabled[destination], enabled[index]];
  return reorderModules(list, enabled.map((module) => module.id));
}

export function createBarcode(value) {
  const readable = String(value).toUpperCase().replace(/[^A-Z0-9. -$/+%]/g, "-").slice(0, 20) || "MAGPIE";
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";
  const checksum = alphabet[[...readable].reduce((sum, character) => sum + Math.max(0, alphabet.indexOf(character)), 0) % alphabet.length];
  const encoded = `*${readable}${checksum}*`;
  const bars = [];
  let cursor = 0;

  for (let charIndex = 0; charIndex < encoded.length; charIndex += 1) {
    const pattern = CODE39[encoded[charIndex]];
    for (let index = 0; index < pattern.length; index += 1) {
      const width = pattern[index] === "2" ? 2.4 : 1;
      if (index % 2 === 0) bars.push({ x: cursor, width });
      cursor += width;
    }
    if (charIndex < encoded.length - 1) cursor += 1;
  }

  return { value: readable, encoded, bars, width: cursor };
}
