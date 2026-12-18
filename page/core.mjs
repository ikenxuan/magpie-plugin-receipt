export const RECEIPT_BASE_WIDTH = 720;

export const MODULES = [
  { id: "cost", label: "费用总额", enabled: true },
  { id: "tokens", label: "Token 明细", enabled: true },
  { id: "calls", label: "网关调用", enabled: true },
  { id: "cache", label: "缓存用量", enabled: false },
  { id: "models", label: "模型分项", enabled: true },
  { id: "agents", label: "应用分项", enabled: false },
  { id: "trend", label: "每日趋势", enabled: true },
  { id: "note", label: "自定义备注", enabled: false },
  { id: "barcode", label: "票据条形码", enabled: true },
  { id: "footer", label: "小票落款", enabled: true },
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
  fontId: "",
  customBackground: "",
  backgroundId: "",
  backgroundFit: "cover",
  servicePort: 46137,
};

export const QUICK_PERIODS = ["day", "week", "month", "all"];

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
