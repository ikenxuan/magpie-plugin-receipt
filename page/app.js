// Generated with npm run build. Edit page/*.mjs, then rebuild.
(() => {
  // page/core.mjs
  var RECEIPT_BASE_WIDTH = 720;
  var FONT_CATEGORIES = [
    { id: "sans", label: "现代无衬线" },
    { id: "serif", label: "编辑衬线" },
    { id: "print", label: "打印小票" },
    { id: "pixel", label: "像素复古" }
  ];
  var FONTS = [
    {
      id: "instrument-sans",
      name: "Instrument Sans",
      category: "sans",
      family: "Instrument Sans",
      description: "清晰克制的现代无衬线",
      files: [
        { path: "instrumentsans/InstrumentSans[wdth,wght].ttf", weight: "100 900", style: "normal" }
      ]
    },
    {
      id: "instrument-serif",
      name: "Instrument Serif",
      category: "serif",
      family: "Instrument Serif",
      description: "高对比编辑衬线",
      files: [
        { path: "instrumentserif/InstrumentSerif-Regular.ttf", weight: "400", style: "normal" }
      ]
    },
    {
      id: "ibm-plex-mono",
      name: "IBM Plex Mono",
      category: "print",
      family: "IBM Plex Mono",
      description: "经典等宽 · 明细与数字",
      files: [
        { path: "ibmplexmono/IBMPlexMono-Regular.ttf", weight: "400", style: "normal" }
      ]
    },
    {
      id: "courier-prime",
      name: "Courier Prime",
      category: "print",
      family: "Courier Prime",
      description: "打字机小票质感",
      files: [
        { path: "courierprime/CourierPrime-Regular.ttf", weight: "400", style: "normal" },
        { path: "courierprime/CourierPrime-Bold.ttf", weight: "700", style: "normal" }
      ]
    },
    {
      id: "space-mono",
      name: "Space Mono",
      category: "print",
      family: "Space Mono",
      description: "现代几何等宽",
      files: [
        { path: "spacemono/SpaceMono-Regular.ttf", weight: "400", style: "normal" }
      ]
    },
    {
      id: "press-start-2p",
      name: "Press Start 2P",
      category: "pixel",
      family: "Press Start 2P",
      description: "8-bit 街机标题",
      files: [
        { path: "pressstart2p/PressStart2P-Regular.ttf", weight: "400", style: "normal" }
      ]
    },
    {
      id: "silkscreen",
      name: "Silkscreen",
      category: "pixel",
      family: "Silkscreen",
      description: "轻量像素标题",
      files: [
        { path: "silkscreen/Silkscreen-Regular.ttf", weight: "400", style: "normal" }
      ]
    },
    {
      id: "vt323",
      name: "VT323",
      category: "pixel",
      family: "VT323",
      description: "终端屏幕像素字",
      files: [
        { path: "vt323/VT323-Regular.ttf", weight: "400", style: "normal" }
      ]
    }
  ];
  var FONT_REGIONS = [
    { id: "brand", label: "店面名称", description: "票头品牌与店铺名", defaultFont: "ibm-plex-mono" },
    { id: "title", label: "小票标题", description: "账单主标题", defaultFont: "instrument-sans" },
    { id: "period", label: "周期与时间", description: "统计日期与账单周期", defaultFont: "ibm-plex-mono" },
    { id: "total", label: "费用总额", description: "最醒目的金额数字", defaultFont: "instrument-sans" },
    { id: "section", label: "模块标题", description: "各数据模块的名称", defaultFont: "instrument-sans" },
    { id: "body", label: "明细正文", description: "指标名称、说明与备注", defaultFont: "instrument-sans" },
    { id: "values", label: "明细数值", description: "金额、数量、模型 ID 与辅助标签", defaultFont: "ibm-plex-mono" },
    { id: "barcode", label: "条码与落款", description: "条码编号与底部落款", defaultFont: "ibm-plex-mono" }
  ];
  var DEFAULT_FONT_REGIONS = Object.fromEntries(
    FONT_REGIONS.map(({ id, defaultFont }) => [id, defaultFont])
  );
  var BUILTIN_FONT_IDS = FONTS.map(({ id }) => id);
  var CUSTOM_FONT_ASSET = /^[a-f0-9]{64}\.(?:woff2?|ttf|otf)$/;
  var FONT_MIME = {
    woff2: "font/woff2",
    woff: "font/woff",
    ttf: "font/ttf",
    otf: "font/otf"
  };
  var MAX_CUSTOM_FONTS = 12;
  var MODULES = [
    { id: "cost", label: "费用总额", description: "主金额、平均调用费用与未计价调用", enabled: true },
    { id: "tokens", label: "Token 明细", description: "输入、输出与缓存 Token 合计", enabled: true },
    { id: "calls", label: "网关调用", description: "总调用、成功与错误响应", enabled: true },
    { id: "cache", label: "缓存用量", description: "缓存读取、写入与未知状态", enabled: false },
    { id: "models", label: "模型分项", description: "按模型 ID 合并费用与调用量", enabled: true },
    { id: "agents", label: "应用分项", description: "按调用应用汇总费用与 Token", enabled: false },
    { id: "trend", label: "每日趋势", description: "区间内最近 14 日的费用柱状图", enabled: true },
    { id: "note", label: "自定义备注", description: "票面中间的个人留言", enabled: false },
    { id: "barcode", label: "票据条形码", description: "可调高度的 Code 39 装饰条码", enabled: true },
    { id: "footer", label: "小票落款", description: "底部品牌与致谢落款", enabled: true }
  ];
  var DEFAULT_OPTIONS = {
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
    servicePort: 46137
  };
  function fontMimeForAsset(assetId) {
    const extension = String(assetId).split(".").at(-1);
    return FONT_MIME[extension] || "";
  }
  function customFontIdFor(assetId) {
    return `custom-${assetId}`;
  }
  function customFontFamily(assetId) {
    return `ReceiptCustom-${String(assetId).slice(0, 12)}`;
  }
  function normalizeCustomFonts(saved, legacy = {}) {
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
        format: fontMimeForAsset(assetId)
      });
    };
    for (const item of Array.isArray(saved) ? saved : []) {
      if (!item || typeof item !== "object") continue;
      const assetId = typeof item.assetId === "string" ? item.assetId : typeof item.id === "string" && item.id.startsWith("custom-") ? item.id.slice("custom-".length) : "";
      add(assetId, item.name, `自定义字体 ${entries.length + 1}`);
    }
    const legacyCandidates = [
      legacy.assetId,
      legacy.customFontId,
      legacy.fontId
    ];
    for (const candidate of legacyCandidates) {
      if (typeof candidate === "string") {
        add(candidate, legacy.name ?? legacy.customFont, "自定义字体");
      }
    }
    return entries;
  }
  function normalizeFontRegions(saved, availableFontIds = []) {
    const source = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    const allowed = /* @__PURE__ */ new Set([...BUILTIN_FONT_IDS, ...availableFontIds, "inherit"]);
    return Object.fromEntries(FONT_REGIONS.map((region) => {
      const value = source[region.id];
      return [region.id, typeof value === "string" && allowed.has(value) ? value : region.defaultFont];
    }));
  }
  function resolveFontId(value, customFonts = []) {
    const allowed = /* @__PURE__ */ new Set([...BUILTIN_FONT_IDS, ...customFonts.map(({ id }) => id)]);
    return typeof value === "string" && allowed.has(value) ? value : DEFAULT_OPTIONS.fontId;
  }
  function normalizeExtensions(definitions = [], moduleDefinitions = []) {
    const sources = /* @__PURE__ */ new Map();
    const modules = [];
    if (!Array.isArray(definitions)) return { sources, modules };
    for (const definition of definitions) {
      if (!definition || typeof definition.id !== "string" || !/^[a-z][a-z0-9_-]{0,31}$/.test(definition.id)) continue;
      if (typeof definition.load === "function") sources.set(definition.id, definition);
    }
    const definitionsWithModules = definitions.flatMap((definition) => Array.isArray(definition?.modules) ? definition.modules : []);
    for (const module of [...definitionsWithModules, ...moduleDefinitions]) {
      if (!module || typeof module.id !== "string" || !/^[a-z][a-z0-9_-]{0,31}$/.test(module.id)) continue;
      if (!sources.has(module.source) || !/^[a-z][a-zA-Z0-9_.-]{0,63}$/.test(module.field || "")) continue;
      modules.push({
        id: `extension-${module.id}`,
        label: typeof module.label === "string" ? module.label.slice(0, 48) : module.id,
        description: typeof module.description === "string" ? module.description.slice(0, 80) : "来自本地扩展的数据模块",
        enabled: module.enabled === true,
        source: module.source,
        field: module.field,
        valueLabel: typeof module.valueLabel === "string" ? module.valueLabel.slice(0, 48) : module.label || module.id,
        format: ["text", "number", "tokens", "money"].includes(module.format) ? module.format : "text"
      });
    }
    return { sources, modules: [...new Map(modules.map((module) => [module.id, module])).values()] };
  }
  var CODE39 = {
    0: "111221211",
    1: "211211112",
    2: "112211112",
    3: "212211111",
    4: "111221112",
    5: "211221111",
    6: "112221111",
    7: "111211212",
    8: "211211211",
    9: "112211211",
    A: "211112112",
    B: "112112112",
    C: "212112111",
    D: "111122112",
    E: "211122111",
    F: "112122111",
    G: "111112212",
    H: "211112211",
    I: "112112211",
    J: "111122211",
    K: "211111122",
    L: "112111122",
    M: "212111121",
    N: "111121122",
    O: "211121121",
    P: "112121121",
    Q: "111111222",
    R: "211111221",
    S: "112111221",
    T: "111121221",
    U: "221111112",
    V: "122111112",
    W: "222111111",
    X: "121121112",
    Y: "221121111",
    Z: "122121111",
    "-": "121111212",
    ".": "221111211",
    $: "121212111",
    "/": "121211121",
    "+": "121112121",
    "%": "111212121",
    " ": "122111211",
    "*": "121121211"
  };
  function shiftDate(date, amount) {
    const value = /* @__PURE__ */ new Date(`${date}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + amount);
    return value.toISOString().slice(0, 10);
  }
  function getPeriodRange(selection, today) {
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
  function resolveReceiptTitle(value, selection = {}, today = "") {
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
      if (whitespace) {
        index += whitespace[0].length;
        continue;
      }
      const number = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
      if (number) {
        tokens.push({ type: "number", value: Number(number[0]) });
        index += number[0].length;
        continue;
      }
      const string = rest.match(/^"([^"\\]*(?:\\.[^"\\]*)*)"/);
      if (string) {
        tokens.push({ type: "string", value: string[1].replace(/\\(["\\])/g, "$1") });
        index += string[0].length;
        continue;
      }
      const identifier = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/);
      if (identifier) {
        tokens.push({ type: "identifier", value: identifier[0] });
        index += identifier[0].length;
        continue;
      }
      const operator = ["<=", ">=", "==", "!=", "&&", "||"].find((value) => rest.startsWith(value));
      if (operator) {
        tokens.push({ type: "operator", value: operator });
        index += operator.length;
        continue;
      }
      if ("+-*/%<>()?,:".includes(rest[0])) {
        tokens.push({ type: "operator", value: rest[0] });
        index += 1;
        continue;
      }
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
  function evaluateBillingExpression(expression, usage = {}, at = /* @__PURE__ */ new Date()) {
    if (typeof expression !== "string" || !expression.trim()) throw new Error("Billing expression is empty");
    const tokens = billingTokens(expression);
    let cursor = 0;
    const peek = () => tokens[cursor];
    const take = (value2) => {
      if (value2 && peek().value !== value2) throw new Error(`Expected ${value2} in billing expression`);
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
      n: positive(usage.imageCount)
    };
    const parameters = usage.params && typeof usage.params === "object" ? usage.params : usage.parameters && typeof usage.parameters === "object" ? usage.parameters : {};
    const date = at instanceof Date && Number.isFinite(at.getTime()) ? at : /* @__PURE__ */ new Date();
    const call = (name, args) => {
      switch (name) {
        case "tier":
          return billingValue(args[1]);
        case "fixed":
          return billingValue(args[0]) * 1e6;
        case "weekday":
          return date.getUTCDay();
        case "hour":
          return date.getUTCHours();
        case "param":
          return parameters[String(args[0] ?? "")] ?? 0;
        default:
          throw new Error(`Unsupported billing function: ${name}`);
      }
    };
    const primary = () => {
      const token = peek();
      if (token.type === "number") {
        take();
        return token.value;
      }
      if (token.type === "string") {
        take();
        return token.value;
      }
      if (token.type === "identifier") {
        take();
        if (peek().value !== "(") return Object.hasOwn(vars, token.value) ? vars[token.value] : token.value === "true" ? true : token.value === "false" ? false : (() => {
          throw new Error(`Unknown billing variable: ${token.value}`);
        })();
        take("(");
        const args = [];
        if (peek().value !== ")") {
          do {
            args.push(expressionPart(0));
          } while (peek().value === "," && (take(","), true));
        }
        take(")");
        return call(token.value, args);
      }
      if (token.value === "(") {
        take();
        const value2 = expressionPart(0);
        take(")");
        return value2;
      }
      if (token.value === "+" || token.value === "-") {
        take();
        const value2 = primary();
        return token.value === "-" ? -billingValue(value2) : billingValue(value2);
      }
      throw new Error("Expected billing expression value");
    };
    const precedence = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, "<=": 4, ">": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };
    const apply = (operator, left, right) => {
      switch (operator) {
        case "||":
          return Boolean(left) || Boolean(right);
        case "&&":
          return Boolean(left) && Boolean(right);
        case "==":
          return left === right;
        case "!=":
          return left !== right;
        case "<":
          return left < right;
        case "<=":
          return left <= right;
        case ">":
          return left > right;
        case ">=":
          return left >= right;
        case "+":
          return billingValue(left) + billingValue(right);
        case "-":
          return billingValue(left) - billingValue(right);
        case "*":
          return billingValue(left) * billingValue(right);
        case "/":
          return billingValue(right) === 0 ? 0 : billingValue(left) / billingValue(right);
        case "%":
          return billingValue(right) === 0 ? 0 : billingValue(left) % billingValue(right);
        default:
          throw new Error(`Unsupported billing operator: ${operator}`);
      }
    };
    function expressionPart(minPrecedence) {
      let left = primary();
      while (true) {
        const operator = peek().value;
        if (operator === "?" && minPrecedence <= 0) {
          take("?");
          const yes = expressionPart(0);
          take(":");
          const no = expressionPart(0);
          left = Boolean(left) ? yes : no;
          continue;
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
    return Math.max(0, billingValue(value)) / 1e6;
  }
  function summarizeUsage(day = {}) {
    const source = day && typeof day === "object" ? day : {};
    const models = /* @__PURE__ */ new Map();
    const agents = /* @__PURE__ */ new Map();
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
        cost: positive(point.cost)
      }))
    };
  }
  function normalizeModelCatalog(payload) {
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
        tags: typeof item.tags === "string" ? item.tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean) : Array.isArray(item.tags) ? item.tags.map((tag) => String(tag).trim()).filter(Boolean) : [],
        endpoints: Array.isArray(item.endpoints) ? item.endpoints : [],
        status: Number(item.status) || 0,
        nameRule: Number(item.name_rule) || 0
      };
    }).filter(Boolean);
  }
  function findCatalogModel(catalog, modelId) {
    const source = String(modelId || "").trim();
    const key = source.toLowerCase();
    if (!key) return null;
    const models = records(catalog);
    const exact = models.find((item) => String(item.id || item.model_name || "").trim() === source);
    if (exact) return exact;
    const matches = models.filter((item) => String(item.id || item.model_name || "").trim().toLowerCase() === key);
    return matches.length === 1 ? matches[0] : null;
  }
  function resolvePriceModel(name, modelIds = [], priceConfig = null, modelCatalog = []) {
    const config = priceConfig?.data || priceConfig || {};
    const expressions = config.billing_expr && typeof config.billing_expr === "object" ? config.billing_expr : {};
    const keys = Object.keys(expressions);
    const candidates = [name, ...Array.isArray(modelIds) ? modelIds : []].map((candidate) => String(candidate || "").trim()).filter(Boolean);
    const groupName = String(name || "").trim();
    if (Object.hasOwn(expressions, groupName)) return groupName;
    const normalized = (value) => String(value || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    const foldedKeys = (candidate) => keys.filter((key) => normalized(key) === normalized(candidate));
    const group = normalized(groupName);
    const models = records(modelCatalog);
    const matchingVendors = [...new Set(models.filter((item) => normalized(item.vendor) === group).map((item) => item.vendor))];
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
      const aliases = Array.isArray(mapping.aliases) ? mapping.aliases : String(mapping.aliases || mapping.ids || "").split(/[\n,，]/);
      if (aliases.some((alias) => String(alias).trim() && String(alias).trim() === source)) {
        return {
          name: String(mapping.name || mapping.displayName || source).trim() || source,
          priceModel: String(mapping.priceModel || mapping.model || mapping.name || source).trim() || source
        };
      }
    }
    return { name: source, priceModel: source };
  }
  function applyModelPricing(summary, options = {}, priceConfig = null, now = /* @__PURE__ */ new Date()) {
    if (!summary || typeof summary !== "object") return summary;
    const config = priceConfig?.data || priceConfig || {};
    const expressions = config.billing_expr && typeof config.billing_expr === "object" ? config.billing_expr : {};
    const mappings = Array.isArray(options.modelMappings) ? options.modelMappings : [];
    const models = /* @__PURE__ */ new Map();
    let pricedEntries = 0;
    const originalModelCost = [...records(summary.models)].reduce((sum, entry) => sum + positive(entry.cost), 0);
    for (const entry of records(summary.models)) {
      const resolved = resolveModelMapping(entry.model || entry.name, mappings);
      const model = models.get(resolved.name) || {
        name: resolved.name,
        model: resolved.name,
        calls: 0,
        cost: 0,
        tokens: 0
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
            input,
            output,
            cacheRead,
            cacheWrite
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
      models: [...models.values()].sort((a, b) => b.cost - a.cost || a.name.localeCompare(b.name))
    };
    if (pricedEntries > 0) {
      const remainder = Math.max(0, positive(summary.cost) - originalModelCost);
      next.cost = remainder + [...models.values()].reduce((sum, model) => sum + model.cost, 0);
    }
    return next;
  }
  function resolveModules(saved, extensions2 = []) {
    const available = [...MODULES, ...extensions2];
    const choices = records(saved).filter((item) => typeof item.id === "string");
    const userOptions = new Map(choices.map((item) => [item.id, item]));
    const registered = new Set(available.map((module) => module.id));
    const ordered = [...new Set(choices.map((item) => item.id))].map((id) => available.find((module) => module.id === id)).filter(Boolean);
    const used = new Set(ordered.map((module) => module.id));
    for (const module of available) {
      if (!used.has(module.id)) ordered.push(module);
    }
    return {
      modules: ordered.map((module) => ({
        ...module,
        enabled: typeof userOptions.get(module.id)?.enabled === "boolean" ? userOptions.get(module.id).enabled : module.enabled,
        title: typeof userOptions.get(module.id)?.title === "string" ? userOptions.get(module.id).title.slice(0, 48) : module.label
      })),
      unknownIds: [...userOptions.keys()].filter((id) => !registered.has(id))
    };
  }
  function reorderModules(modules, orderedEnabledIds = []) {
    const list = records(modules).filter((module) => typeof module.id === "string");
    const enabledById = /* @__PURE__ */ new Map();
    for (const module of list) {
      if (module.enabled) enabledById.set(module.id, module);
    }
    const seen = /* @__PURE__ */ new Set();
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
  function setModuleEnabled(modules, id, enabled) {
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
      ...rest.filter((module) => !module.enabled)
    ];
  }
  function moveModule(modules, id, direction) {
    const list = records(modules).filter((module) => typeof module.id === "string");
    const enabled = list.filter((module) => module.enabled);
    const index = enabled.findIndex((module) => module.id === id);
    const destination = index + direction;
    if (index < 0 || destination < 0 || destination >= enabled.length) return list;
    [enabled[index], enabled[destination]] = [enabled[destination], enabled[index]];
    return reorderModules(list, enabled.map((module) => module.id));
  }
  function createBarcode(value) {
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

  // page/extensions.mjs
  var dataSources = [];
  var receiptModules = [];

  // page/app.mjs
  var FONT_LIMIT = 16 * 1024 * 1024;
  var MAX_IMAGE_SIDE = 16384;
  var MAX_IMAGE_PIXELS = 4e7;
  var EXPORT_MIME = {
    png: "image/png",
    jpeg: "image/jpeg",
    webp: "image/webp"
  };
  var FONT_FORMATS = {
    woff2: "font/woff2",
    woff: "font/woff",
    ttf: "font/ttf",
    otf: "font/otf"
  };
  var FONT_CSS_FORMATS = {
    "font/woff2": "woff2",
    "font/woff": "woff",
    "font/ttf": "truetype",
    "font/otf": "opentype"
  };
  var DEFAULT_PRICE_CONFIG_URL = "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json";
  var embeddedBuiltinFonts;
  var extensions = normalizeExtensions(dataSources, receiptModules);
  var serviceBase = new URL(".", location.href);
  var session = document.querySelector('meta[name="receipt-session"]')?.content || "";
  var $ = (selector) => document.querySelector(selector);
  var receipt = $("#receipt");
  var state = {
    options: null,
    summary: null,
    selection: { period: "day", date: "", from: "", to: "" },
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
    saveRetryDelay: 2e3,
    optionsRevision: 0,
    fontRuntime: /* @__PURE__ */ new Map(),
    layerDrag: null,
    activeTab: "export",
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
    eventSource: null
  };
  function assetURL(folder, id) {
    return new URL(`assets/${folder}/${encodeURIComponent(id)}`, serviceBase).href;
  }
  async function serviceRequest(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set("X-Receipt-Session", session);
    const response = await fetch(new URL(path, serviceBase), { ...options, headers, cache: "no-store" });
    if (!response.ok) {
      let message = `本地服务请求失败（${response.status}）`;
      try {
        message = (await response.json()).error || message;
      } catch {
      }
      throw new Error(message);
    }
    return response;
  }
  async function uploadAsset(endpoint, file) {
    const url = new URL(`api/${endpoint}`, serviceBase);
    url.searchParams.set("name", file.name || `custom.${file.extension || "bin"}`);
    const response = await serviceRequest(url.href, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: file
    });
    return response.json();
  }
  async function assetDataURL(folder, id, mimeType) {
    const response = await fetch(assetURL(folder, id), { cache: "force-cache" });
    if (!response.ok) throw new Error("自定义资源文件无法读取。");
    const data = bufferToBase64(await response.arrayBuffer());
    return `data:${mimeType};base64,${data}`;
  }
  async function refreshExtensions(context) {
    const entries = await Promise.all([...extensions.sources].map(async ([id, source]) => {
      const controller = new AbortController();
      let timer;
      try {
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new Error("数据源读取超时"));
          }, 1e4);
        });
        const value = await Promise.race([source.load({ ...context, signal: controller.signal }), timeout]);
        return [id, value, ""];
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return [id, void 0, message.slice(0, 120)];
      } finally {
        clearTimeout(timer);
      }
    }));
    return {
      data: Object.fromEntries(entries.map(([id, value]) => [id, value])),
      errors: Object.fromEntries(entries.filter(([, , error]) => error).map(([id, , error]) => [id, error]))
    };
  }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }
  function validColor(value, fallback) {
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  }
  function cleanText(value, fallback, limit) {
    return typeof value === "string" ? value.trim().slice(0, limit) : fallback;
  }
  function normalizeOptions(saved) {
    const source = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    const modules = resolveModules(source.modules, extensions.modules).modules.map((module) => ({
      ...module,
      title: cleanText(module.title, module.label, 48) || module.label
    }));
    const customFonts = normalizeCustomFonts(source.customFonts, {
      assetId: source.customFontId,
      name: source.customFont,
      fontId: source.fontId
    });
    const availableFontIds = customFonts.map(({ id }) => id);
    const fontId = resolveFontId(source.fontId, customFonts);
    const legacyFontData = typeof source.fontData === "string" && source.fontData.length <= Math.ceil(640 * 1024 * 4 / 3) + 8 ? source.fontData : "";
    return {
      ...DEFAULT_OPTIONS,
      ...source,
      brand: cleanText(source.brand, DEFAULT_OPTIONS.brand, 40) || DEFAULT_OPTIONS.brand,
      receiptTitle: cleanText(source.receiptTitle, DEFAULT_OPTIONS.receiptTitle, 40) || DEFAULT_OPTIONS.receiptTitle,
      note: cleanText(source.note, DEFAULT_OPTIONS.note, 100),
      modules,
      background: ["paper", "solid", "transparent", "image"].includes(source.background) ? source.background : DEFAULT_OPTIONS.background,
      paper: validColor(source.paper, DEFAULT_OPTIONS.paper),
      ink: validColor(source.ink, DEFAULT_OPTIONS.ink),
      accent: validColor(source.accent, DEFAULT_OPTIONS.accent),
      currency: ["auto", "USD", "CNY"].includes(source.currency) ? source.currency : "auto",
      decimals: [2, 3, 4, 6].includes(Number(source.decimals)) ? Number(source.decimals) : 4,
      tokenFormat: ["grouped", "compact", "full"].includes(source.tokenFormat) ? source.tokenFormat : "grouped",
      tokenUnit: ["auto", "tokens", "thousands", "millions", "billions"].includes(source.tokenUnit) ? source.tokenUnit : "auto",
      barcodeHeight: Math.max(64, Math.min(240, Number(source.barcodeHeight) || DEFAULT_OPTIONS.barcodeHeight)),
      customFont: cleanText(source.customFont, "", 100),
      customFontId: customFonts[0]?.assetId || "",
      fontData: legacyFontData,
      fontFormat: Object.values(FONT_FORMATS).includes(source.fontFormat) ? source.fontFormat : "",
      fontId,
      fontRegions: normalizeFontRegions(source.fontRegions, availableFontIds),
      customFonts,
      backgroundId: /^[a-f0-9]{64}\.(?:png|jpeg|webp)$/.test(source.backgroundId || source.customBackground) ? source.backgroundId || source.customBackground : "",
      backgroundFit: ["cover", "contain", "repeat"].includes(source.backgroundFit) ? source.backgroundFit : "cover",
      priceConfigUrl: typeof source.priceConfigUrl === "string" && source.priceConfigUrl.trim() ? source.priceConfigUrl.trim().slice(0, 500) : DEFAULT_PRICE_CONFIG_URL,
      modelMappings: Array.isArray(source.modelMappings) ? source.modelMappings.map((item) => ({
        name: typeof item?.name === "string" ? item.name.trim().slice(0, 80) : "",
        priceModel: typeof item?.priceModel === "string" ? item.priceModel.trim().slice(0, 160) : "",
        ids: Array.isArray(item?.ids) ? [...new Set(item.ids.filter((id) => typeof id === "string").flatMap((id) => id.split(/[\r\n,，]+/)).map((id) => id.trim().slice(0, 160)).filter(Boolean))].slice(0, 64) : []
      })).filter((item) => item.name && item.ids.length).slice(0, 200) : []
    };
  }
  async function loadPriceConfig(force = false) {
    const url = state.options?.priceConfigUrl;
    if (!url || !force && url === state.priceConfigUrl && state.priceConfig) return;
    state.priceConfigUrl = url;
    state.priceConfigError = "";
    renderModelCatalog();
    try {
      let config;
      if (url === DEFAULT_PRICE_CONFIG_URL) {
        const endpoint = new URL("api/metadata/prices", serviceBase);
        if (force) endpoint.searchParams.set("refresh", "1");
        config = await (await serviceRequest(endpoint.href)).json();
      } else {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        config = await response.json();
      }
      const expressions = config?.data?.billing_expr || config?.billing_expr;
      if (!expressions || typeof expressions !== "object" || Array.isArray(expressions)) throw new Error("接口中未找到 billing_expr 模型价格表");
      state.priceConfig = config;
      renderModelCatalog();
      if (state.rawSummary) {
        state.summary = applyModelPricing(state.rawSummary, state.options, state.priceConfig, /* @__PURE__ */ new Date());
        renderReceipt();
      }
    } catch (error) {
      state.priceConfigError = error.message || String(error);
      renderModelCatalog();
    }
  }
  async function loadModelCatalog() {
    try {
      const vendorEndpoint = new URL("api/metadata/vendors", serviceBase);
      const modelEndpoint = new URL("api/metadata/models", serviceBase);
      const [vendorsResponse, modelsResponse] = await Promise.all([
        serviceRequest(vendorEndpoint.href),
        serviceRequest(modelEndpoint.href)
      ]);
      if (!vendorsResponse.ok || !modelsResponse.ok) throw new Error("模型目录请求失败");
      const [vendorsPayload, modelsPayload] = await Promise.all([vendorsResponse.json(), modelsResponse.json()]);
      const vendors = new Map((Array.isArray(vendorsPayload?.data) ? vendorsPayload.data : []).filter((vendor) => vendor?.name).map((vendor) => [vendor.name, vendor]));
      state.officialModelCatalog = normalizeModelCatalog(modelsPayload).map((model) => ({ ...model, vendorInfo: vendors.get(model.vendor) || null })).sort((a, b) => a.vendor.localeCompare(b.vendor, "zh-CN") || a.name.localeCompare(b.name, "zh-CN") || a.id.localeCompare(b.id));
      state.modelCatalogError = "";
    } catch (error) {
      state.officialModelCatalog = [];
      state.modelCatalogError = error.message || String(error);
    }
    renderModelCatalog();
  }
  function localDate() {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: state.timeZone || void 0,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(/* @__PURE__ */ new Date());
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${values.year}-${values.month}-${values.day}`;
  }
  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = /* @__PURE__ */ new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }
  function count(value) {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.max(0, Number(value) || 0));
  }
  function formatTokens(value) {
    const number = Math.max(0, Number(value) || 0);
    const unit = state.options?.tokenUnit || "auto";
    const format = state.options?.tokenFormat || "grouped";
    let divisor = 1;
    let suffix = " tokens";
    if (unit === "thousands") {
      divisor = 1e3;
      suffix = "K tokens";
    }
    if (unit === "millions") {
      divisor = 1e6;
      suffix = "M tokens";
    }
    if (unit === "billions") {
      divisor = 1e9;
      suffix = "B tokens";
    }
    if (unit === "auto" && format !== "grouped") {
      if (number >= 1e9) {
        divisor = 1e9;
        suffix = "B tokens";
      } else if (number >= 1e6) {
        divisor = 1e6;
        suffix = "M tokens";
      } else if (number >= 1e3) {
        divisor = 1e3;
        suffix = "K tokens";
      }
    }
    const scaled = number / divisor;
    const digits = divisor === 1 ? 0 : scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
    const text = format === "grouped" && divisor === 1 ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(number) : new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(scaled);
    return format === "full" ? `${text} ${suffix}` : format === "compact" || divisor > 1 ? `${text}${suffix.replace(" tokens", "")}` : text;
  }
  function displayMoney(usdValue) {
    const summary = state.summary;
    const requested = state.options.currency;
    const target = requested === "auto" ? summary.currency : requested;
    if (target === "CNY" && summary.rate > 0) {
      return { amount: Math.max(0, usdValue) * summary.rate, currency: "CNY", rate: summary.rate };
    }
    if (target === "CNY") {
      return { amount: Math.max(0, usdValue), currency: "USD", rateUnavailable: true };
    }
    return { amount: Math.max(0, usdValue), currency: "USD" };
  }
  function moneyText(usdValue) {
    const money = displayMoney(usdValue);
    const formatted = money.amount.toFixed(state.options.decimals);
    const [integer, fraction] = formatted.split(".");
    const groupedInteger = count(integer);
    const symbol = money.currency === "CNY" ? "¥" : "$";
    return {
      money,
      markup: `<span class="currency-mark">${symbol}</span><span class="amount-integer">${groupedInteger}</span><span class="amount-decimal">.${fraction}</span>`,
      text: `${symbol}${groupedInteger}.${fraction}`
    };
  }
  function moneyLine(usdValue) {
    return moneyText(usdValue).text;
  }
  function extensionField(source, field) {
    return field.split(".").reduce((value, part) => {
      if (!value || typeof value !== "object" || !Object.hasOwn(value, part)) return void 0;
      return value[part];
    }, source);
  }
  function extensionModule(module) {
    const value = extensionField(state.extensionData[module.source], module.field);
    const error = state.extensionErrors[module.source];
    let formatted = "—";
    if (value !== void 0 && value !== null) {
      if (module.format === "money") formatted = moneyLine(Number(value) || 0);
      else if (module.format === "tokens") formatted = formatTokens(value);
      else if (module.format === "number") formatted = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 }).format(Number(value) || 0);
      else formatted = (typeof value === "object" ? JSON.stringify(value) : String(value)).slice(0, 120);
    }
    const detail = error ? `数据源不可用 · ${error}` : module.valueLabel;
    return moduleSection(module, module.source.toUpperCase(), `<div class="receipt-lines">${receiptLine(detail, formatted)}</div>`);
  }
  function receiptLine(label, value, options = {}) {
    const classes = options.strong ? "receipt-line strong" : "receipt-line";
    const hint = options.hint ? `<small class="line-hint">${escapeHTML(options.hint)}</small>` : "";
    return `<div class="${classes}"><span class="receipt-line-label">${escapeHTML(label)}${hint}</span><span class="receipt-line-value">${escapeHTML(value)}</span></div>`;
  }
  function moduleSection(module, meta, content, extraClass = "") {
    return `<section class="receipt-module module-${module.id} ${extraClass}"><div class="module-heading"><span class="module-heading-title">${escapeHTML(module.title)}</span><small>${escapeHTML(meta)}</small></div>${content}</section>`;
  }
  function costModule(module, summary) {
    const total = moneyText(summary.cost);
    const costPerCall = summary.calls ? moneyLine(summary.cost / summary.calls) : moneyLine(0);
    const moneyNote = total.money.currency === "CNY" ? `按 Magpie 当前汇率 ${total.money.rate.toFixed(4)} CNY / USD` : total.money.rateUnavailable ? "当前汇率不可用，金额以 USD 显示" : "Magpie 用量统计 · USD";
    const content = `<div class="total-cost">${total.markup}</div><div class="cost-caption"><span>${count(summary.calls)} 次网关调用</span><span>${escapeHTML(moneyNote)}</span></div><div class="receipt-lines cost-supporting-lines">${receiptLine("平均每次调用", costPerCall)}${receiptLine("未计价调用", count(summary.unpriced))}</div>`;
    return moduleSection(module, total.money.currency, content, "cost-module");
  }
  function tokensModule(module, summary) {
    const content = `<div class="receipt-lines">${receiptLine("Token 合计", formatTokens(summary.totalTokens), { strong: true })}${receiptLine("输入", formatTokens(summary.input))}${receiptLine("输出", formatTokens(summary.output), { hint: summary.reasoning ? `推理 ${formatTokens(summary.reasoning)}` : "" })}${receiptLine("缓存读取", formatTokens(summary.cacheRead))}${receiptLine("缓存写入", formatTokens(summary.cacheWrite))}</div>`;
    return moduleSection(module, "TOKENS", content);
  }
  function callsModule(module, summary) {
    const successful = Math.max(0, summary.calls - summary.errors);
    const content = `<div class="receipt-lines">${receiptLine("调用总数", count(summary.calls), { strong: true })}${receiptLine("成功响应", count(successful))}${receiptLine("错误响应", count(summary.errors))}</div>`;
    return moduleSection(module, "REQUESTS", content);
  }
  function cacheModule(module, summary) {
    const content = `<div class="receipt-lines">${receiptLine("缓存读取", count(summary.cacheRead), { strong: true })}${receiptLine("缓存写入", count(summary.cacheWrite))}${receiptLine("缓存状态未知", count(summary.cacheUnknown))}</div>`;
    return moduleSection(module, "CACHE TOKENS", content);
  }
  function modelsModule(module, summary) {
    const items = summary.models.slice(0, 7);
    const rows = items.map((model) => receiptLine(model.name, moneyLine(model.cost), { hint: `${count(model.calls)} 次 · ${formatTokens(model.tokens)}` }));
    if (!rows.length) rows.push(receiptLine("暂无模型调用", moneyLine(0)));
    const omitted = `${count(items.length)} 个模型分项`;
    if (summary.models.length > items.length || summary.modelDetailsIncomplete) {
      rows.push(receiptLine("其余模型费用", moneyLine(Math.max(0, summary.cost - items.reduce((sum, model) => sum + model.cost, 0)))));
    }
    return moduleSection(module, omitted, `<div class="receipt-lines model-lines">${rows.join("")}</div>`);
  }
  function agentsModule(module, summary) {
    const items = summary.agents.slice(0, 7);
    const rows = items.map((agent) => receiptLine(agent.name, moneyLine(agent.cost), { hint: `${count(agent.calls)} 次 · ${formatTokens(agent.tokens)}` }));
    if (!rows.length) rows.push(receiptLine("暂无应用调用", moneyLine(0)));
    if (summary.agents.length > items.length || summary.moreAgents) {
      rows.push(receiptLine("其余应用费用", moneyLine(Math.max(0, summary.cost - items.reduce((sum, agent) => sum + agent.cost, 0)))));
    }
    const omitted = `${count(items.length)} 个应用分项`;
    return moduleSection(module, omitted, `<div class="receipt-lines agent-lines">${rows.join("")}</div>`);
  }
  function trendPoints(summary) {
    const end = summary.date || summary.today || localDate();
    let start = summary.from && summary.from !== "all" ? summary.from : shiftDate(end, -13);
    if (!validDate(start) || !validDate(end)) return [];
    if (start > end) start = end;
    const span = Math.floor((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 864e5);
    if (span > 13) start = shiftDate(end, -13);
    const byDate = new Map(summary.days.map((point) => [point.date, point]));
    const points = [];
    for (let date = start; date <= end; date = shiftDate(date, 1)) {
      const point = byDate.get(date);
      points.push({ date, cost: point?.cost || 0, calls: point?.calls || 0 });
    }
    return points;
  }
  function trendModule(module, summary) {
    const points = trendPoints(summary);
    const maxCost = Math.max(0, ...points.map(({ cost }) => cost));
    const bars = points.map((point) => {
      const height = maxCost ? Math.max(5, point.cost / maxCost * 100) : 3;
      const label = point.date.slice(5).replace("-", "/");
      const todayClass = point.date === summary.date ? "today" : "";
      return `<div class="trend-bar-cell" aria-label="${escapeHTML(point.date)} · ${escapeHTML(moneyLine(point.cost))}"><span class="trend-bar ${todayClass}" style="--bar-height:${height.toFixed(1)}%"></span><span class="trend-label">${escapeHTML(label)}</span></div>`;
    });
    const moreNote = summary.from && summary.from !== "all" && trendPoints(summary).length === 14 ? `<p class="micro-disclaimer">显示区间内最近 14 日</p>` : "";
    return moduleSection(module, "DAILY SPEND", `<div class="trend-bars" style="--bar-count:${Math.max(points.length, 1)}">${bars.join("")}</div>${moreNote}`);
  }
  function noteModule(module) {
    return moduleSection(module, "PERSONAL NOTE", `<p class="receipt-note-text">${escapeHTML(state.options.note || "")}</p>`);
  }
  function renderBarcode(summary) {
    const barcodeWrap = $("#barcode-wrap");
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
  function fontDefinition(fontId) {
    const builtin = FONTS.find(({ id }) => id === fontId);
    if (builtin) return builtin;
    const custom = state.options?.customFonts?.find(({ id }) => id === fontId);
    if (!custom) return null;
    return {
      id: custom.id,
      name: custom.name,
      family: customFontFamily(custom.assetId),
      category: "custom"
    };
  }
  function fontStack(fontId) {
    const definition = fontDefinition(fontId);
    if (!definition) return '"Instrument Sans", sans-serif';
    return `"${definition.family}", "Instrument Sans", sans-serif`;
  }
  function resolvedRegionFont(regionId) {
    const selected = state.options?.fontRegions?.[regionId];
    return selected && selected !== "inherit" ? selected : state.options.fontId;
  }
  function updateReceiptAppearance() {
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
  function paperTexture() {
    return state.options.background === "paper" ? "radial-gradient(#5d4d3010 .55px, transparent .7px)" : "none";
  }
  function barcodeModule(module) {
    return `<div class="barcode-wrap" id="barcode-wrap"><svg id="barcode-svg" class="barcode-svg" viewBox="0 0 360 100" preserveAspectRatio="none" role="img"><title>${escapeHTML(module.title)}</title><desc>由日期和调用次数生成的装饰性 Code 39 条码</desc><g id="barcode-bars" shape-rendering="crispEdges"></g></svg><p id="barcode-caption" class="barcode-caption"></p></div>`;
  }
  function footerModule() {
    return '<div class="footer-credit"><span>MAGPIE / USAGE RECEIPT</span><span>THANK YOU</span></div>';
  }
  function moduleIcon(moduleId) {
    const icons = {
      cost: '<path d="M10 3.2v13.6M13.4 6.2c-.7-.9-1.9-1.4-3.4-1.4-2 0-3.4 1-3.4 2.5 0 3.5 6.8 1.6 6.8 5.1 0 1.5-1.4 2.6-3.5 2.6-1.6 0-3-.6-3.8-1.7"/>',
      tokens: '<path d="M4 6.2h12M4 10h8M4 13.8h10"/><circle cx="15.5" cy="10" r="1.1" fill="currentColor" stroke="none"/>',
      calls: '<path d="M5.2 4.2 8 9l-2.2 2.2c1.1 2.2 2.8 3.9 5 5L13 14l4.8 2.8-1 2.2c-.5 1-1.7 1.4-2.8 1-4.6-1.6-8.2-5.2-9.8-9.8-.4-1.1 0-2.3 1-2.8Z" transform="translate(0 -1.5) scale(.92)"/>',
      cache: '<ellipse cx="10" cy="5.5" rx="6" ry="2.5"/><path d="M4 5.5v4.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V5.5M4 10v4.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V10"/>',
      models: '<rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1.2"/><rect x="11" y="3.5" width="5.5" height="5.5" rx="1.2"/><rect x="3.5" y="11" width="5.5" height="5.5" rx="1.2"/><rect x="11" y="11" width="5.5" height="5.5" rx="1.2"/>',
      agents: '<circle cx="10" cy="6.2" r="2.8"/><path d="M4.5 16.2c.5-3 2.6-4.7 5.5-4.7s5 1.7 5.5 4.7"/>',
      trend: '<path d="M3.5 15.5h13M5.5 12.5v-3M9 12.5V6.5M12.5 12.5v-5M16 12.5V4"/>',
      note: '<path d="M5 4.5h10v8.2l-3 2.8H5Z"/><path d="M7.5 7.5h5M7.5 10h3.5"/>',
      barcode: '<path d="M4 5v10M6.5 5v10M9 5v10M12 5v10M14 5v10M16 5v10"/>',
      footer: '<path d="M4 6h12M4 10h12M4 14h7"/>'
    };
    return `<svg class="module-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${icons[moduleId] || '<rect x="4" y="4" width="12" height="12" rx="2"/><path d="M7 10h6"/>'}</svg>`;
  }
  function enabledModules() {
    return state.options.modules.filter((module) => module.enabled);
  }
  function updateModuleList() {
    const layers = $("#layer-list");
    const library = $("#module-library");
    const enabled = enabledModules();
    const disabled = state.options.modules.filter((module) => !module.enabled);
    const enabledCount = $("#enabled-module-count");
    const libraryCount = $("#library-module-count");
    if (enabledCount) enabledCount.textContent = `${enabled.length} 个模块`;
    if (libraryCount) libraryCount.textContent = `${disabled.length} 个可用`;
    if (layers) {
      layers.innerHTML = enabled.length ? enabled.map((module, index) => `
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
        </li>`).join("") : `<li class="layer-empty"><strong>票面还是空的</strong><span>从下方组件库添加一个模块。</span></li>`;
    }
    if (library) {
      library.innerHTML = disabled.length ? disabled.map((module) => `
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
        </li>`).join("") : `<li class="library-empty"><span>所有模块都已在票面中。</span></li>`;
    }
    const noteEnabled = state.options.modules.some((module) => module.id === "note" && module.enabled);
    const barcodeEnabled = state.options.modules.some((module) => module.id === "barcode" && module.enabled);
    const noteField = $("#note-field");
    const barcodeField = $("#barcode-field");
    if (noteField) noteField.hidden = !noteEnabled;
    if (barcodeField) barcodeField.hidden = !barcodeEnabled;
  }
  function updateModelMappingList() {
    const list = $("#model-mapping-list");
    const count2 = $("#model-mapping-count");
    if (!list || !state.options) return;
    const mappings = state.options.modelMappings || [];
    if (count2) count2.textContent = `${mappings.length} 个归并规则`;
    list.innerHTML = mappings.length ? mappings.map((mapping, index) => {
      const priceModel = mapping.priceModel || resolvePriceModel(mapping.name, mapping.ids, state.priceConfig, state.officialModelCatalog);
      const usageCost = state.summary?.models.find((item) => item.name === mapping.name)?.cost;
      return `
      <li class="model-mapping-row" data-mapping-index="${index}">
        <div class="model-mapping-fields">
          <label><span>显示名称</span><input data-mapping-name type="text" maxlength="80" value="${escapeHTML(mapping.name)}" aria-label="归并模型显示名称"></label>
          <div class="mapping-tags" aria-label="已归并上游模型 ID">${mapping.ids.map((id) => `<span class="mapping-tag">${escapeHTML(id)}<button type="button" data-remove-mapping-id="${escapeHTML(id)}" aria-label="移除 ${escapeHTML(id)}">×</button></span>`).join("")}</div>
          <label><span>计价模型</span><select data-mapping-price aria-label="价格模型 ID">${priceModelOptions(priceModel)}</select></label>
          <p class="model-price-summary">${escapeHTML(modelPriceSummary(priceModel, usageCost))}</p>
        </div>
        <button class="text-button remove-mapping" type="button" data-remove-mapping>移除</button>
      </li>`;
    }).join("") : '<li class="model-mapping-empty">暂无归并规则。将不同供应商返回的模型 ID 放入同一条规则即可合并显示与计价。</li>';
  }
  function renderDraftMappingTags() {
    const container = $("#model-mapping-draft-tags");
    const input = $("#model-mapping-ids");
    if (!container || !input) return;
    const ids = parseModelIds(input.value);
    container.innerHTML = ids.length ? ids.map((id) => `<span class="mapping-tag">${escapeHTML(id)}<button type="button" data-remove-draft-id="${escapeHTML(id)}" aria-label="移除 ${escapeHTML(id)}">×</button></span>`).join("") : '<span class="mapping-tags-empty">尚未选择模型</span>';
    const details = $("#model-catalog-info");
    if (details) {
      const selected = ids.map((id) => findCatalogModel(state.modelCatalog, id)).filter(Boolean);
      details.textContent = selected.length ? selected.slice(0, 4).map((item) => [item.vendor, item.vendorInfo?.description, item.description, item.tags?.join(" · ")].filter(Boolean).join(" · ")).join("\n") + (selected.length > 4 ? `
及另外 ${selected.length - 4} 个模型` : "") : ids.length ? "这些是 Magpie 实际上游 ID；它们未必与目录中的官方价格 ID 同名。" : "从当前用量或 new-api 模型目录选择上游模型。";
    }
    updateDraftMappingPreview();
  }
  function renderModelCatalog() {
    const unique = /* @__PURE__ */ new Map();
    for (const item of state.officialModelCatalog) {
      if (item?.id && !unique.has(item.id)) unique.set(item.id, item);
    }
    for (const item of state.observedModels) {
      if (item?.id && !unique.has(item.id)) unique.set(item.id, item);
    }
    state.modelCatalog = [...unique.values()];
    const select = $("#model-catalog-select");
    if (!select) return;
    select.disabled = !state.modelCatalog.length;
    const groups = /* @__PURE__ */ new Map();
    for (const item of state.observedModels) {
      if (!groups.has("当前网关用量 · Magpie 上游 ID")) groups.set("当前网关用量 · Magpie 上游 ID", []);
      groups.get("当前网关用量 · Magpie 上游 ID").push(item);
    }
    const directoryIds = new Set(state.observedModels.map((item) => item.id.toLowerCase()));
    for (const item of state.officialModelCatalog.filter((entry) => !directoryIds.has(entry.id.toLowerCase()))) {
      const vendor = item.vendor || "其他供应商";
      if (!groups.has(vendor)) groups.set(vendor, []);
      groups.get(vendor).push(item);
    }
    select.innerHTML = state.modelCatalog.length ? `<option value="">选择上游模型并添加标签…</option>${[...groups.entries()].map(([vendor, items]) => `<optgroup label="${escapeHTML(vendor)}">${items.map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name || item.id)} · ${escapeHTML(item.id)}</option>`).join("")}</optgroup>`).join("")}` : `<option value="">${state.modelCatalogError ? `模型目录暂不可用：${escapeHTML(state.modelCatalogError)}` : "正在读取模型目录…"}</option>`;
    const draftPrice = $("#model-mapping-price");
    if (draftPrice) draftPrice.innerHTML = priceModelOptions(draftPrice.value);
    document.querySelectorAll("[data-mapping-price]").forEach((priceSelect) => {
      priceSelect.innerHTML = priceModelOptions(priceSelect.value);
    });
    renderDraftMappingTags();
    autoSelectDraftPriceModel();
    updateModelMappingList();
  }
  function priceModelOptions(selected = "") {
    const expressions = state.priceConfig?.data?.billing_expr || state.priceConfig?.billing_expr || {};
    const catalogById = new Map(state.officialModelCatalog.map((item) => [item.id, item]));
    const ids = Object.keys(expressions).sort((a, b) => a.localeCompare(b, "zh-CN"));
    const options = ids.map((id) => {
      const catalog = catalogById.get(id);
      const label = catalog?.vendor ? `${catalog.vendor} · ${id}` : id;
      return `<option value="${escapeHTML(id)}"${id === selected ? " selected" : ""}>${escapeHTML(label)}</option>`;
    });
    if (selected && !ids.includes(selected)) options.unshift(`<option value="${escapeHTML(selected)}" selected>${escapeHTML(selected)} · 当前未在价格表中</option>`);
    const emptyLabel = ids.length ? "选择计价模型…" : state.priceConfigError ? "价格表读取失败，请点击重新读取" : "正在读取价格模型…";
    return `<option value="">${emptyLabel}</option>${options.join("")}`;
  }
  function autoSelectDraftPriceModel() {
    const priceInput = $("#model-mapping-price");
    if (!priceInput) return;
    const name = $("#model-mapping-name").value.trim();
    const ids = parseModelIds($("#model-mapping-ids").value);
    const match = resolvePriceModel(name, ids, state.priceConfig, state.officialModelCatalog);
    if (priceInput.dataset.autoSelected === "true" || !priceInput.value) {
      priceInput.value = match;
      priceInput.dataset.autoSelected = match ? "true" : "false";
    }
    const status = $("#price-model-status");
    if (status) {
      if (priceInput.value) {
        status.textContent = priceModelSummary(priceInput.value);
      } else if (match) {
        status.textContent = priceModelSummary(match, void 0, true);
      } else if (state.priceConfig) {
        const expressions = state.priceConfig?.data?.billing_expr || state.priceConfig?.billing_expr || {};
        status.textContent = `${Object.keys(expressions).length} 个价格已读取，当前未匹配到计价模型；请从目录中选择一个。`;
      } else if (state.priceConfigError) {
        status.textContent = `价格读取失败：${state.priceConfigError}`;
      } else {
        status.textContent = "正在读取 new-api 价格表…";
      }
    }
    updateDraftMappingPreview();
  }
  function priceModelSummary(id, usageCost, automatic = false) {
    const expressions = state.priceConfig?.data?.billing_expr || state.priceConfig?.billing_expr || {};
    const expression = expressions[id] || "";
    const item = findCatalogModel(state.officialModelCatalog, id);
    const rates = expression ? [
      ["输入", { input: 1e6 }],
      ["输出", { output: 1e6 }],
      ["缓存读", { cacheRead: 1e6 }]
    ].map(([label, usage]) => `${label} ${formatUSD(evaluateSafely(expression, usage))}`).join(" · ") : "费率不可用";
    const cost = Number.isFinite(usageCost) ? ` · 当前区间估算 ${displayMoney(usageCost)}` : "";
    const metadata = [item?.vendorInfo?.description, item?.description, item?.tags?.join(" · ")].filter(Boolean).join(" · ");
    const period = /\b(?:weekday|hour)\s*\(/.test(expression) ? "当前 UTC 时段" : "当前价格";
    return `${automatic ? "自动匹配" : "计价模型"}：${item?.vendor ? `${item.vendor} · ` : ""}${id} · ${period} · ${rates} USD / 百万 token${metadata ? ` · ${metadata}` : ""}${cost}`;
  }
  function evaluateSafely(expression, usage) {
    try {
      return evaluateBillingExpression(expression, usage, /* @__PURE__ */ new Date());
    } catch {
      return 0;
    }
  }
  function formatUSD(value) {
    return `$${new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(Math.max(0, Number(value) || 0))}`;
  }
  function updateDraftMappingPreview() {
    const preview = $("#model-mapping-draft-preview");
    if (!preview || !state.options || !state.rawSummary) return;
    const name = $("#model-mapping-name").value.trim();
    const ids = parseModelIds($("#model-mapping-ids").value);
    const priceModel = $("#model-mapping-price").value || resolvePriceModel(name, ids, state.priceConfig, state.officialModelCatalog);
    if (!name || !ids.length || !priceModel) {
      preview.textContent = "选好上游模型后会在这里预览自动匹配结果与当前区间费用。";
      return;
    }
    const mappings = [...state.options.modelMappings || []];
    const existing = mappings.findIndex((mapping) => mapping.name.toLowerCase() === name.toLowerCase());
    const draft = { name, ids, priceModel };
    if (existing >= 0) mappings[existing] = draft;
    else mappings.push(draft);
    const summary = applyModelPricing(state.rawSummary, { ...state.options, modelMappings: mappings }, state.priceConfig, /* @__PURE__ */ new Date());
    const usageCost = summary.models.find((item) => item.name === name)?.cost;
    preview.textContent = `${priceModelSummary(priceModel, usageCost, true)}。金额是当前统计区间估算；new-api 的分时价格无法从聚合用量还原每次调用时段。`;
  }
  function parseModelIds(value) {
    return [...new Set(String(value || "").split(/[\r\n,，]+/).map((id) => id.trim().slice(0, 160)).filter(Boolean))].slice(0, 64);
  }
  function saveModelMappings(mappings) {
    state.options.modelMappings = mappings;
    state.optionsRevision += 1;
    updateModelMappingList();
    if (state.rawSummary) state.summary = applyModelPricing(state.rawSummary, state.options, state.priceConfig, /* @__PURE__ */ new Date());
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
        case "cost":
          return costModule(module, summary);
        case "tokens":
          return tokensModule(module, summary);
        case "calls":
          return callsModule(module, summary);
        case "cache":
          return cacheModule(module, summary);
        case "models":
          return modelsModule(module, summary);
        case "agents":
          return agentsModule(module, summary);
        case "trend":
          return trendModule(module, summary);
        case "note":
          return noteModule(module);
        case "barcode":
          return barcodeModule(module);
        case "footer":
          return footerModule();
        default:
          return module.source ? extensionModule(module) : "";
      }
    }).join("");
    $("#receipt-brand").textContent = state.options.brand;
    $("#receipt-title-text").textContent = resolveReceiptTitle(
      state.options.receiptTitle,
      state.selection,
      summary.today || state.today || localDate()
    );
    const rangeText = summary.from === summary.date ? summary.date : `${summary.from || "—"} — ${summary.date || "—"}`;
    $("#receipt-period-text").textContent = state.selection.period === "all" ? `全部历史 · ${rangeText}` : rangeText;
    $("#receipt-sections").innerHTML = moduleMarkup || `<div class="empty-state"><p>小票内容已隐藏</p><small>在模块设置中重新启用一个数据模块</small></div>`;
    $("#unpriced-note").hidden = summary.unpriced === 0 && !state.priceConfigError;
    $("#unpriced-note").textContent = state.priceConfigError ? `价格配置读取失败，已保留网关原始费用 · ${state.priceConfigError}` : `${count(summary.unpriced)} 次调用缺少价格，未计入已知费用。`;
    $("#load-state").hidden = true;
    updateReceiptAppearance();
    renderBarcode(summary);
    fitTotalCost();
    fitReceiptPreview();
  }
  function fitTotalCost() {
    const total = receipt.querySelector(".total-cost");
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
  function setConnection(status, label) {
    const indicator = $("#connection-indicator");
    indicator.dataset.state = status;
    indicator.querySelector("span").textContent = label;
  }
  function updateLastUpdated() {
    const label = new Intl.DateTimeFormat("zh-CN", {
      timeZone: state.timeZone || void 0,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    }).format(/* @__PURE__ */ new Date());
    $("#last-updated").textContent = `更新于 ${label}`;
  }
  function setDateError(message = "") {
    $("#date-error").textContent = message;
  }
  function setActivePeriod() {
    document.querySelectorAll(".period-button").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.period === state.selection.period));
    });
  }
  function showReadError(error) {
    const message = error instanceof Error ? error.message : String(error);
    $("#load-state").textContent = state.summary ? `更新失败：${message} · 小票保留最近一次成功读取的数据` : `无法读取网关用量：${message}`;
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
      const summary = applyModelPricing(rawSummary, state.options, state.priceConfig, /* @__PURE__ */ new Date());
      state.observedModels = rawSummary.models.map((model) => ({
        id: model.model || model.name,
        name: model.name || model.model,
        vendor: "当前网关用量",
        description: "来自 Magpie usage:day 记录的上游模型 ID",
        tags: []
      }));
      renderModelCatalog();
      const extensionResult = await refreshExtensions({
        magpie,
        usage: response,
        summary,
        range,
        selection: { ...state.selection },
        timeZone: state.timeZone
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
    state.refreshTimer = setInterval(() => void refreshUsage(), 3e4);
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
    $("#price-config-url").value = state.options.priceConfigUrl;
    updateFontControls();
    updateModuleList();
    updateModelMappingList();
    updateReceiptAppearance();
  }
  function setOption(key, value) {
    state.options[key] = value;
    state.optionsRevision += 1;
    updateReceiptAppearance();
    renderReceipt();
    scheduleSave();
  }
  function scheduleSave(wait = 350) {
    clearTimeout(state.saveTimer);
    $("#settings-status").textContent = "正在保存设置…";
    const interval = Math.max(wait, state.lastSaveStarted + 1100 - Date.now());
    state.saveTimer = setTimeout(() => void saveOptions(), interval);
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
      state.saveRetryDelay = 2e3;
      $("#settings-status").textContent = revision === state.optionsRevision ? "设置已保存" : "正在保存设置…";
      if (revision !== state.optionsRevision) scheduleSave();
    } catch (error) {
      scheduleSave(state.saveRetryDelay);
      state.saveRetryDelay = Math.min(3e4, state.saveRetryDelay * 2);
      $("#settings-status").textContent = error?.code === "options_too_large" ? "设置超过 Magpie 的 1 MiB 限制，请精简扩展配置。" : `设置保存失败，将自动重试 · ${error.message || error}`;
    } finally {
      state.saving = false;
    }
  }
  function updateModule(id, patch) {
    const index = state.options.modules.findIndex((module) => module.id === id);
    if (index < 0) return;
    state.options.modules[index] = { ...state.options.modules[index], ...patch };
    state.optionsRevision += 1;
    updateModuleList();
    renderReceipt();
    scheduleSave();
  }
  function commitModuleOrder(ids, { save = true, refreshList = true } = {}) {
    state.options.modules = reorderModules(state.options.modules, ids);
    state.optionsRevision += 1;
    if (refreshList) updateModuleList();
    renderReceipt();
    if (save) scheduleSave();
  }
  function previewModuleOrder(ids) {
    state.options.modules = reorderModules(state.options.modules, ids);
    renderReceipt();
  }
  function moveModule2(id, direction, focusHandle = false) {
    const next = moveModule(state.options.modules, id, direction);
    if (next === state.options.modules) return;
    state.options.modules = next;
    state.optionsRevision += 1;
    updateModuleList();
    renderReceipt();
    scheduleSave();
    if (focusHandle) {
      const row = $("#layer-list").querySelector(`[data-module-id="${CSS.escape(id)}"]`);
      row?.querySelector("[data-drag-handle]")?.focus();
    }
  }
  function setModuleEnabled2(id, enabled) {
    state.options.modules = setModuleEnabled(state.options.modules, id, enabled);
    state.optionsRevision += 1;
    updateModuleList();
    renderReceipt();
    scheduleSave();
  }
  function startLayerDrag(event) {
    const handle = event.target.closest("[data-drag-handle]");
    const row = event.target.closest(".layer-row");
    if (!handle || !row || !event.isPrimary || event.pointerType === "mouse" && event.button !== 0 || state.layerDrag) return;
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
      originalIds: [...list.querySelectorAll(".layer-row")].map((item) => item.dataset.moduleId),
      moved: false,
      scrollFrame: 0
    };
    handle.setPointerCapture(event.pointerId);
    row.classList.add("is-dragging");
    row.style.zIndex = "2";
    row.style.transform = "translateY(0)";
    list.classList.add("is-sorting");
    document.body.classList.add("is-layer-dragging");
  }
  function positionLayerDrag(drag) {
    const rows = [...drag.list.querySelectorAll(".layer-row")];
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
      previewModuleOrder([...drag.list.querySelectorAll(".layer-row")].map((item) => item.dataset.moduleId));
    }
    drag.row.style.transform = "none";
    const rowRect = drag.row.getBoundingClientRect();
    const targetTop = drag.pointerY - drag.grabOffsetY;
    const delta = Math.max(-180, Math.min(180, targetTop - rowRect.top));
    drag.row.style.transform = `translateY(${delta}px)`;
  }
  function layerAutoScrollSpeed(drag) {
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
  function startLayerAutoScroll(drag) {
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
  function moveLayerDrag(event) {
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
  function finishLayerDrag(drag, { cancel = false } = {}) {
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
        commitModuleOrder([...drag.list.querySelectorAll(".layer-row")].map((item) => item.dataset.moduleId));
      }
    } else {
      updateModuleList();
    }
  }
  function endLayerDrag(event) {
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
      ...state.options.customFonts.map((font) => ({ id: font.id, label: font.name, category: "custom" }))
    ];
    globalSelect.innerHTML = FONT_CATEGORIES.map((category) => {
      const items = options.filter((font) => font.category === category.id);
      if (!items.length) return "";
      return `<optgroup label="${escapeHTML(category.label)}">${items.map((font) => `<option value="${escapeHTML(font.id)}">${escapeHTML(font.label)}</option>`).join("")}</optgroup>`;
    }).join("") + (state.options.customFonts.length ? `<optgroup label="自定义字体">${state.options.customFonts.map((font) => `<option value="${escapeHTML(font.id)}">${escapeHTML(font.name)}</option>`).join("")}</optgroup>` : "");
    globalSelect.value = state.options.fontId;
    const globalName = fontDefinition(state.options.fontId)?.name || "Instrument Sans";
    regionContainer.innerHTML = FONT_REGIONS.map((region) => {
      const value = state.options.fontRegions[region.id];
      const groupedOptions = FONT_CATEGORIES.map((category) => {
        const items = options.filter((font) => font.category === category.id);
        if (!items.length) return "";
        return `<optgroup label="${escapeHTML(category.label)}">${items.map((font) => `<option value="${escapeHTML(font.id)}">${escapeHTML(font.label)}</option>`).join("")}</optgroup>`;
      }).join("") + (state.options.customFonts.length ? `<optgroup label="自定义字体">${state.options.customFonts.map((font) => `<option value="${escapeHTML(font.id)}">${escapeHTML(font.name)}</option>`).join("")}</optgroup>` : "");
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
      select.value = state.options.fontRegions[select.dataset.fontRegion] || "inherit";
    });
    if (customCount) {
      customCount.textContent = `${state.options.customFonts.length} / ${MAX_CUSTOM_FONTS}`;
    }
    if (customList) {
      customList.innerHTML = state.options.customFonts.length ? state.options.customFonts.map((font) => `
        <li class="custom-font-row" data-font-id="${escapeHTML(font.id)}">
          <span class="custom-font-preview" style="font-family:&quot;${escapeHTML(customFontFamily(font.assetId))}&quot;, sans-serif">Aa 小票</span>
          <span class="custom-font-copy">
            <strong>${escapeHTML(font.name)}</strong>
            <small>${escapeHTML(font.assetId.split(".").at(-1).toUpperCase())} · 自定义字体</small>
          </span>
          <button class="text-button remove-custom-font" type="button" data-remove-font="${escapeHTML(font.id)}" aria-label="移除自定义字体 ${escapeHTML(font.name)}">移除</button>
        </li>`).join("") : `<li class="custom-font-empty">还没有上传自定义字体。</li>`;
    }
  }
  function selectSettingsTab(tabId, focus = false) {
    const tabs = [...document.querySelectorAll('[role="tab"][data-settings-tab]')];
    if (!tabs.some((tab) => tab.dataset.settingsTab === tabId)) return;
    state.activeTab = tabId;
    for (const tab of tabs) {
      const active = tab.dataset.settingsTab === tabId;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      if (panel) panel.hidden = !active;
      if (active && focus) tab.focus();
    }
  }
  function bufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 32768) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
    }
    return btoa(binary);
  }
  async function installCustomFont(font, data, format) {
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
        failed.push(`${font.name}: ${error.message || error}`);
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
    const extensionByFormat = { "font/woff2": "woff2", "font/woff": "woff", "font/ttf": "ttf", "font/otf": "otf" };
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
  async function uploadFont(file) {
    if (!file) return;
    const extension = file.name.toLowerCase().split(".").at(-1);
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
      const existing = state.options.customFonts.find((font2) => font2.id === id);
      const font = existing || {
        id,
        name: file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "自定义字体",
        assetId: asset.id,
        format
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
      status.textContent = existing ? `${font.name} 已存在，并已设为默认字体。` : `已载入 ${font.name}，可在各区域分别选用。`;
    } catch (error) {
      status.textContent = `字体载入失败：${error.message || error}`;
    } finally {
      $("#font-file").value = "";
    }
  }
  async function loadCustomBackground() {
    if (!state.options.backgroundId) return;
    const extension = state.options.backgroundId.split(".").at(-1);
    const formats = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };
    state.backgroundMime = formats[extension] || "image/png";
    state.backgroundData = await assetDataURL("backgrounds", state.options.backgroundId, state.backgroundMime);
    updateReceiptAppearance();
    renderReceipt();
    $("#background-status").textContent = "已载入自定义纸张背景。";
  }
  async function uploadBackground(file) {
    const status = $("#background-status");
    if (!file) return;
    if (file.size > 24 * 1024 * 1024) {
      status.textContent = "图片文件不能超过 24 MiB。";
      return;
    }
    status.textContent = "正在载入背景图片…";
    try {
      const asset = await uploadAsset("backgrounds", file);
      const mime = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" }[file.name.toLowerCase().split(".").at(-1).replace("jpg", "jpeg")];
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
      status.textContent = `背景图片载入失败：${error.message || error}`;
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
  function removeFont(fontId) {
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
  function periodChanged(period) {
    state.selection = { period, date: "", from: "", to: "" };
    $("#selected-day").value = "";
    const range = getPeriodRange(state.selection, localDate());
    $("#range-start").value = range.from === "all" ? "" : range.from || localDate();
    $("#range-end").value = range.date || localDate();
    setActivePeriod();
    setDateError();
    void refreshUsage();
  }
  function applyDateSelection(value) {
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
  function updateExportButton() {
    const format = $("#export-format").value;
    const labels = {
      png: "保存 PNG 小票",
      jpeg: "保存 JPEG 小票",
      webp: "保存 WebP 小票",
      svg: "保存 SVG 小票"
    };
    $("#export-button span").textContent = labels[format] || labels.png;
  }
  function copyComputedStyles(source, target) {
    const styles = getComputedStyle(source);
    for (let index = 0; index < styles.length; index += 1) {
      const property = styles.item(index);
      target.style.setProperty(property, styles.getPropertyValue(property));
    }
    const sourceChildren = [...source.children];
    const targetChildren = [...target.children];
    for (let index = 0; index < sourceChildren.length; index += 1) {
      if (targetChildren[index]) copyComputedStyles(sourceChildren[index], targetChildren[index]);
    }
  }
  async function builtinFontCSS() {
    if (!embeddedBuiltinFonts) {
      const files = FONTS.flatMap((font) => font.files.map((file) => ({ ...file, family: font.family })));
      embeddedBuiltinFonts = Promise.all(files.map(async ({ family, path, weight, style }) => {
        const response = await fetch(new URL(`fonts/${path}`, serviceBase));
        if (!response.ok) throw new Error(`无法载入导出字体 ${family}。`);
        const data = bufferToBase64(await response.arrayBuffer());
        return `@font-face{font-family:"${family}";src:url(data:font/ttf;base64,${data}) format("truetype");font-weight:${weight};font-style:${style || "normal"}}`;
      })).then((fonts) => fonts.join("\n"));
      embeddedBuiltinFonts.catch(() => {
        embeddedBuiltinFonts = void 0;
      });
    }
    return embeddedBuiltinFonts;
  }
  function customFontCSS() {
    return state.options.customFonts.flatMap((font) => {
      const runtime = state.fontRuntime.get(font.id);
      if (!runtime?.data || !runtime.mime) return [];
      const format = FONT_CSS_FORMATS[runtime.mime] || "truetype";
      return [`@font-face{font-family:"${customFontFamily(font.assetId)}";src:url(data:${runtime.mime};base64,${runtime.data}) format("${format}")}`];
    }).join("\n");
  }
  async function createReceiptSVG() {
    const builtinFonts = await builtinFontCSS();
    await document.fonts.ready;
    const width = RECEIPT_BASE_WIDTH;
    const height = Math.ceil(receipt.scrollHeight);
    const clone = receipt.cloneNode(true);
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
    const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><title>Magpie 费用小票</title><foreignObject x="0" y="0" width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${width}px;height:${height}px;overflow:hidden"><style>${builtinFonts}
${embeddedFont}</style>${serialized}</div></foreignObject></svg>`;
    return { markup, width, height, background: state.options.background, paper: state.options.paper, name: exportName(state.summary) };
  }
  async function imageFromBlob(blob) {
    const url = await blobDataURL(blob);
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("无法渲染小票图像。"));
      image.src = url;
    });
  }
  function canvasBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("浏览器未能生成图像文件。")), type, quality);
    });
  }
  function blobDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("无法读取导出的图像数据。"));
      reader.readAsDataURL(blob);
    });
  }
  function exportName(summary) {
    const from = summary.from || summary.date || "usage";
    const to = summary.date || localDate();
    return `magpie-receipt-${from}-${to}`.replace(/[^a-zA-Z0-9_-]/g, "-");
  }
  async function saveExport(blob, format, name) {
    const endpoint = new URL("api/exports", serviceBase);
    endpoint.searchParams.set("format", format);
    endpoint.searchParams.set("name", name);
    const response = await serviceRequest(endpoint.href, {
      method: "POST",
      headers: { "Content-Type": blob.type || "application/octet-stream" },
      body: blob
    });
    return response.json();
  }
  async function renderReceiptImage(scale, format = "png") {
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
    const blob = await canvasBlob(canvas, mime, format === "png" ? void 0 : 0.94);
    if (blob.type !== mime) throw new Error(`当前 Magpie 内置浏览器不支持 ${format.toUpperCase()} 图像编码。`);
    return { blob, width: targetWidth, height: targetHeight, name };
  }
  async function copyReceiptImage() {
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
      status.textContent = `复制失败：${error.message || error}`;
    } finally {
      state.exporting = false;
      button.disabled = false;
    }
  }
  async function exportReceipt() {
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
      const format = $("#export-format").value;
      const scale = Number($("#export-scale").value);
      if (![1, 2, 3, 4].includes(scale)) throw new Error("请选择 1× 到 4× 的清晰度。");
      const { markup, width: sourceWidth, height: sourceHeight, name } = await createReceiptSVG();
      const targetWidth = RECEIPT_BASE_WIDTH * scale;
      const targetHeight = sourceHeight * scale;
      const scaledMarkup = markup.replace(`width="${sourceWidth}" height="${sourceHeight}"`, `width="${targetWidth}" height="${targetHeight}"`);
      if (format === "svg") {
        const saved2 = await saveExport(new Blob([scaledMarkup], { type: "image/svg+xml" }), format, name);
        status.textContent = `SVG 已保存 · ${targetWidth} × ${targetHeight} px${saved2.path ? ` · ${saved2.path}` : ""}`;
        return;
      }
      const { blob, width: renderedWidth, height: renderedHeight } = await renderReceiptImage(scale, format);
      if (format === "png") {
        const saved2 = blob.size <= 16 * 1024 * 1024 && magpie.image?.save ? await magpie.image.save(blob, name) : await saveExport(blob, format, name);
        status.textContent = `PNG 已保存 · ${renderedWidth} × ${renderedHeight} px${saved2?.path ? ` · ${saved2.path}` : ""}`;
        return;
      }
      const saved = await saveExport(blob, format, name);
      status.textContent = `${format.toUpperCase()} 已保存至 Downloads · ${renderedWidth} × ${renderedHeight} px${saved.path ? ` · ${saved.path}` : ""}`;
    } catch (error) {
      status.textContent = `导出失败：${error.message || error}`;
    } finally {
      state.exporting = false;
      button.disabled = false;
    }
  }
  function bindControls() {
    document.querySelectorAll(".period-button").forEach((button) => {
      button.addEventListener("click", () => periodChanged(button.dataset.period));
    });
    const tabs = [...document.querySelectorAll('[role="tab"][data-settings-tab]')];
    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => selectSettingsTab(tab.dataset.settingsTab));
      tab.addEventListener("keydown", (event) => {
        const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
        if (!keys.includes(event.key)) return;
        event.preventDefault();
        let next = index;
        if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
        if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === "Home") next = 0;
        if (event.key === "End") next = tabs.length - 1;
        selectSettingsTab(tabs[next].dataset.settingsTab, true);
      });
    });
    $("#selected-day").addEventListener("change", (event) => applyDateSelection(event.target.value));
    $("#apply-range").addEventListener("click", applyDateRange);
    $("#refresh-button").addEventListener("click", () => void refreshUsage());
    $("#export-button").addEventListener("click", () => void exportReceipt());
    $("#copy-image-button").addEventListener("click", () => void copyReceiptImage());
    $("#export-format").addEventListener("change", updateExportButton);
    $("#font-file").addEventListener("change", (event) => void uploadFont(event.target.files?.[0]));
    $("#global-font").addEventListener("change", (event) => {
      state.options.fontId = resolveFontId(event.target.value, state.options.customFonts);
      state.optionsRevision += 1;
      updateFontControls();
      updateReceiptAppearance();
      renderReceipt();
      scheduleSave();
    });
    $("#font-region-list").addEventListener("change", (event) => {
      const select = event.target.closest("[data-font-region]");
      if (!select) return;
      const regionId = select.dataset.fontRegion;
      const region = FONT_REGIONS.find(({ id }) => id === regionId);
      if (!region) return;
      const value = select.value === "inherit" ? "inherit" : resolveFontId(select.value, state.options.customFonts);
      state.options.fontRegions[regionId] = value;
      state.optionsRevision += 1;
      updateReceiptAppearance();
      renderReceipt();
      scheduleSave();
    });
    $("#custom-font-list").addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove-font]");
      if (button) removeFont(button.dataset.removeFont);
    });
    $("#background-file").addEventListener("change", (event) => void uploadBackground(event.target.files?.[0]));
    $("#remove-background").addEventListener("click", removeBackground);
    $("#brand-name").addEventListener("input", (event) => setOption("brand", event.target.value.slice(0, 40)));
    $("#receipt-title").addEventListener("input", (event) => setOption("receiptTitle", event.target.value.slice(0, 40)));
    $("#receipt-note").addEventListener("input", (event) => setOption("note", event.target.value.slice(0, 100)));
    $("#currency").addEventListener("change", (event) => setOption("currency", event.target.value));
    $("#decimals").addEventListener("change", (event) => setOption("decimals", Number(event.target.value)));
    $("#token-format").addEventListener("change", (event) => setOption("tokenFormat", event.target.value));
    $("#token-unit").addEventListener("change", (event) => setOption("tokenUnit", event.target.value));
    $("#paper-color").addEventListener("input", (event) => setOption("paper", event.target.value));
    $("#ink-color").addEventListener("input", (event) => setOption("ink", event.target.value));
    $("#accent-color").addEventListener("input", (event) => setOption("accent", event.target.value));
    $("#paper-mode").addEventListener("change", (event) => {
      if (event.target.value === "image" && !state.options.backgroundId) {
        event.target.value = "paper";
        $("#background-status").textContent = "请先上传纸张图片。";
        return;
      }
      setOption("background", event.target.value);
    });
    $("#background-fit").addEventListener("change", (event) => setOption("backgroundFit", event.target.value));
    $("#barcode-height").addEventListener("change", (event) => {
      const height = Math.max(64, Math.min(240, Number(event.target.value) || 128));
      event.target.value = String(height);
      setOption("barcodeHeight", height);
    });
    $("#price-config-url").addEventListener("change", (event) => {
      setOption("priceConfigUrl", event.target.value.trim().slice(0, 500));
      void refreshUsage();
    });
    $("#reload-price-config").addEventListener("click", async () => {
      const button = $("#reload-price-config");
      button.disabled = true;
      button.textContent = "读取中…";
      await loadPriceConfig(true);
      button.disabled = false;
      button.textContent = "重新读取";
      await refreshUsage();
    });
    $("#model-catalog-select").addEventListener("change", (event) => {
      const id = event.target.value;
      if (!id) return;
      const input = $("#model-mapping-ids");
      const ids = parseModelIds(input.value);
      if (!ids.includes(id)) input.value = [...ids, id].join("\n");
      const selectedModel = findCatalogModel(state.modelCatalog, id);
      const nameInput = $("#model-mapping-name");
      if (!nameInput.value.trim()) {
        const knownFamily = /^(deepseek|claude|gemini|qwen|llama|mistral|grok)(?:[-_.:/]|$)/i.exec(id)?.[1];
        nameInput.value = selectedModel?.vendor && selectedModel.vendor !== "当前网关用量" ? selectedModel.vendor.toLowerCase() : knownFamily?.toLowerCase() || id.split(/[/:]/)[0].toLowerCase();
      }
      event.target.value = "";
      renderDraftMappingTags();
      autoSelectDraftPriceModel();
    });
    $("#model-mapping-name").addEventListener("input", autoSelectDraftPriceModel);
    $("#model-mapping-price").addEventListener("change", (event) => {
      event.target.dataset.autoSelected = "false";
      $("#price-model-status").textContent = event.target.value ? priceModelSummary(event.target.value) : "请选择计价模型；价格按 USD / 百万 token 的 new-api 表达式计算。";
      updateDraftMappingPreview();
    });
    $("#model-mapping-draft-tags").addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove-draft-id]");
      if (!button) return;
      const input = $("#model-mapping-ids");
      input.value = parseModelIds(input.value).filter((id) => id !== button.dataset.removeDraftId).join("\n");
      renderDraftMappingTags();
      autoSelectDraftPriceModel();
    });
    $("#add-model-mapping").addEventListener("click", () => {
      const nameInput = $("#model-mapping-name");
      const idsInput = $("#model-mapping-ids");
      const priceInput = $("#model-mapping-price");
      const name = nameInput.value.trim().slice(0, 80);
      const ids = parseModelIds(idsInput.value);
      const priceModel = priceInput.value.trim().slice(0, 160) || resolvePriceModel(name, ids, state.priceConfig, state.officialModelCatalog);
      const status = $("#model-mapping-status");
      if (!name || !ids.length || !priceModel) {
        status.textContent = "请填写显示名称、选择模型 ID；价格表中没有匹配项，请手动选择计价模型。";
        return;
      }
      const mappings = [...state.options.modelMappings || []];
      const existing = mappings.findIndex((mapping) => mapping.name.toLowerCase() === name.toLowerCase());
      const next = { name, ids, priceModel };
      if (existing >= 0) mappings[existing] = next;
      else mappings.push(next);
      saveModelMappings(mappings.slice(0, 200));
      nameInput.value = "";
      idsInput.value = "";
      priceInput.value = "";
      priceInput.dataset.autoSelected = "false";
      renderDraftMappingTags();
      status.textContent = existing >= 0 ? "已更新归并规则。" : "已添加归并规则。";
    });
    $("#model-mapping-list").addEventListener("change", (event) => {
      const row = event.target.closest("[data-mapping-index]");
      if (!row) return;
      const index = Number(row.dataset.mappingIndex);
      const current = state.options.modelMappings?.[index];
      if (!current) return;
      const name = event.target.matches("[data-mapping-name]") ? event.target.value.trim().slice(0, 80) : current.name;
      const priceModel = event.target.matches("[data-mapping-price]") ? event.target.value.trim().slice(0, 160) : current.priceModel;
      const mappings = [...state.options.modelMappings];
      if (!name) {
        mappings.splice(index, 1);
      } else {
        mappings[index] = { ...current, name, priceModel };
      }
      saveModelMappings(mappings);
    });
    $("#model-mapping-list").addEventListener("click", (event) => {
      const removeId = event.target.closest("[data-remove-mapping-id]");
      if (removeId) {
        const row2 = removeId.closest("[data-mapping-index]");
        const index2 = Number(row2?.dataset.mappingIndex);
        const current = state.options.modelMappings?.[index2];
        if (!current) return;
        const ids = current.ids.filter((id) => id !== removeId.dataset.removeMappingId);
        const mappings = [...state.options.modelMappings];
        if (ids.length) mappings[index2] = { ...current, ids };
        else mappings.splice(index2, 1);
        saveModelMappings(mappings);
        return;
      }
      const button = event.target.closest("[data-remove-mapping]");
      if (!button) return;
      const row = button.closest("[data-mapping-index]");
      if (!row) return;
      const index = Number(row.dataset.mappingIndex);
      saveModelMappings(state.options.modelMappings.filter((_, itemIndex) => itemIndex !== index));
    });
    $("#layer-list").addEventListener("change", (event) => {
      const row = event.target.closest(".layer-row");
      if (!row) return;
      const module = state.options.modules.find((item) => item.id === row.dataset.moduleId);
      if (!module) return;
      if (event.target.matches(".module-title")) updateModule(module.id, { title: event.target.value.trim().slice(0, 48) || module.label });
    });
    $("#layer-list").addEventListener("click", (event) => {
      const remove = event.target.closest("[data-remove-module]");
      if (remove) {
        const row2 = remove.closest(".layer-row");
        setModuleEnabled2(row2.dataset.moduleId, false);
        return;
      }
      const button = event.target.closest("[data-move]");
      if (!button) return;
      const row = button.closest(".layer-row");
      moveModule2(row.dataset.moduleId, button.dataset.move === "up" ? -1 : 1);
    });
    $("#layer-list").addEventListener("keydown", (event) => {
      const handle = event.target.closest("[data-drag-handle]");
      if (!handle || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const row = handle.closest(".layer-row");
      moveModule2(row.dataset.moduleId, event.key === "ArrowUp" ? -1 : 1, true);
    });
    $("#module-library").addEventListener("click", (event) => {
      const button = event.target.closest("[data-add-module]");
      if (!button) return;
      const row = button.closest(".library-row");
      setModuleEnabled2(row.dataset.moduleId, true);
    });
    const layerList = $("#layer-list");
    layerList.addEventListener("pointerdown", startLayerDrag);
    layerList.addEventListener("pointermove", moveLayerDrag);
    layerList.addEventListener("pointerup", endLayerDrag);
    layerList.addEventListener("pointercancel", endLayerDrag);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && state.layerDrag) finishLayerDrag(state.layerDrag, { cancel: true });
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
      updateExportButton();
      bindControls();
      void loadModelCatalog();
      selectSettingsTab(state.activeTab);
      const previewObserver = new ResizeObserver(fitReceiptPreview);
      previewObserver.observe($("#receipt-frame"));
      previewObserver.observe(receipt);
      void document.fonts.ready.then(() => {
        fitTotalCost();
        fitReceiptPreview();
      });
      try {
        await loadCustomFonts();
        await migrateLegacyFont();
      } catch (error) {
        $("#font-status").textContent = `自定义字体载入失败：${error.message || error}`;
      }
      try {
        await loadCustomBackground();
      } catch (error) {
        $("#background-status").textContent = `背景图片载入失败：${error.message || error}`;
      }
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
      $("#load-state").textContent = `Magpie 页面初始化失败：${error.message || error}`;
      $("#load-state").hidden = false;
      setConnection("error", "无法连接");
      receipt.setAttribute("aria-busy", "false");
    }
  }
  void boot();
})();
