// Generated with npm run build. Edit page/*.mjs, then rebuild.
(() => {
  // page/core.mjs
  var RECEIPT_BASE_WIDTH = 720;
  var MODULES = [
    { id: "cost", label: "费用总额", enabled: true },
    { id: "tokens", label: "Token 明细", enabled: true },
    { id: "calls", label: "网关调用", enabled: true },
    { id: "cache", label: "缓存用量", enabled: false },
    { id: "models", label: "模型分项", enabled: true },
    { id: "agents", label: "应用分项", enabled: false },
    { id: "trend", label: "每日趋势", enabled: true },
    { id: "note", label: "自定义备注", enabled: false },
    { id: "barcode", label: "票据条形码", enabled: true },
    { id: "footer", label: "小票落款", enabled: true }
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
    fontId: "",
    customBackground: "",
    backgroundId: "",
    backgroundFit: "cover",
    servicePort: 46137
  };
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
    jpeg: "image/jpeg",
    webp: "image/webp"
  };
  var BUILTIN_FONTS = [
    { family: "Instrument Serif", file: "instrumentserif/InstrumentSerif-Regular.ttf", weight: "400" },
    { family: "Instrument Sans", file: "instrumentsans/InstrumentSans[wdth,wght].ttf", weight: "100 900" },
    { family: "IBM Plex Mono", file: "ibmplexmono/IBMPlexMono-Regular.ttf", weight: "400" }
  ];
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
    fontFace: null,
    fontData: "",
    fontMime: "",
    backgroundData: "",
    backgroundMime: "",
    exporting: false,
    extensionData: {},
    extensionErrors: {},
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
      barcodeHeight: Math.max(64, Math.min(240, Number(source.barcodeHeight) || DEFAULT_OPTIONS.barcodeHeight)),
      customFont: cleanText(source.customFont, "", 100),
      customFontId: /^[a-f0-9]{64}\.(?:woff2?|ttf|otf)$/.test(source.customFontId || source.fontId) ? source.customFontId || source.fontId : "",
      fontData: legacyFontData,
      fontFormat: ["font/woff2", "font/woff", "font/ttf", "font/otf"].includes(source.fontFormat) ? source.fontFormat : "",
      backgroundId: /^[a-f0-9]{64}\.(?:png|jpeg|webp)$/.test(source.backgroundId || source.customBackground) ? source.backgroundId || source.customBackground : "",
      backgroundFit: ["cover", "contain", "repeat"].includes(source.backgroundFit) ? source.backgroundFit : "cover"
    };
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
      else if (module.format === "tokens") formatted = `${count(value)} tokens`;
      else if (module.format === "number") formatted = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 }).format(Number(value) || 0);
      else formatted = (typeof value === "object" ? JSON.stringify(value) : String(value)).slice(0, 120);
    }
    const detail = error ? `数据源不可用 · ${error}` : module.valueLabel;
    return moduleSection(module, module.source.toUpperCase(), `<div class="receipt-lines">${receiptLine(detail, formatted)}</div>`);
  }
  function receiptLine(label, value, options = {}) {
    const classes = options.strong ? "receipt-line strong" : "receipt-line";
    const hint = options.hint ? `<small class="line-hint">${escapeHTML(options.hint)}</small>` : "";
    return `<div class="${classes}"><span>${escapeHTML(label)}${hint}</span><span>${escapeHTML(value)}</span></div>`;
  }
  function moduleSection(module, meta, content, extraClass = "") {
    return `<section class="receipt-module module-${module.id} ${extraClass}"><div class="module-heading"><span>${escapeHTML(module.title)}</span><small>${escapeHTML(meta)}</small></div>${content}</section>`;
  }
  function costModule(module, summary) {
    const total = moneyText(summary.cost);
    const costPerCall = summary.calls ? moneyLine(summary.cost / summary.calls) : moneyLine(0);
    const moneyNote = total.money.currency === "CNY" ? `按 Magpie 当前汇率 ${total.money.rate.toFixed(4)} CNY / USD` : total.money.rateUnavailable ? "当前汇率不可用，金额以 USD 显示" : "Magpie 用量统计 · USD";
    const content = `<div class="total-cost">${total.markup}</div><div class="cost-caption"><span>${count(summary.calls)} 次网关调用</span><span>${escapeHTML(moneyNote)}</span></div><div class="receipt-lines cost-supporting-lines">${receiptLine("平均每次调用", costPerCall)}${receiptLine("未计价调用", count(summary.unpriced))}</div>`;
    return moduleSection(module, total.money.currency, content, "cost-module");
  }
  function tokensModule(module, summary) {
    const content = `<div class="receipt-lines">${receiptLine("Token 合计", count(summary.totalTokens), { strong: true })}${receiptLine("输入", count(summary.input))}${receiptLine("输出", count(summary.output), { hint: summary.reasoning ? `推理 ${count(summary.reasoning)}` : "" })}${receiptLine("缓存读取", count(summary.cacheRead))}${receiptLine("缓存写入", count(summary.cacheWrite))}</div>`;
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
    const rows = items.map((model) => receiptLine(model.name, moneyLine(model.cost), { hint: `${count(model.calls)} 次 · ${count(model.tokens)} tokens` }));
    if (!rows.length) rows.push(receiptLine("暂无模型调用", moneyLine(0)));
    const omitted = `${count(items.length)} 个模型分项`;
    if (summary.models.length > items.length || summary.modelDetailsIncomplete) {
      rows.push(receiptLine("其余模型费用", moneyLine(Math.max(0, summary.cost - items.reduce((sum, model) => sum + model.cost, 0)))));
    }
    return moduleSection(module, omitted, `<div class="receipt-lines model-lines">${rows.join("")}</div>`);
  }
  function agentsModule(module, summary) {
    const items = summary.agents.slice(0, 7);
    const rows = items.map((agent) => receiptLine(agent.name, moneyLine(agent.cost), { hint: `${count(agent.calls)} 次 · ${count(agent.tokens)} tokens` }));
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
    for (const variable of ["--receipt-font", "--serif", "--mono"]) {
      if (state.fontFace) receipt.style.setProperty(variable, '"ReceiptCustom", sans-serif');
      else receipt.style.removeProperty(variable);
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
    $("#unpriced-note").hidden = summary.unpriced === 0;
    $("#unpriced-note").textContent = `${count(summary.unpriced)} 次调用缺少价格，未计入已知费用。`;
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
      const summary = summarizeUsage(response);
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
  function updateModuleList() {
    const list = $("#module-list");
    list.innerHTML = state.options.modules.map((module, index) => `<li class="module-row" data-module-id="${escapeHTML(module.id)}"><label class="module-toggle-target"><input class="module-toggle" type="checkbox" aria-label="启用${escapeHTML(module.title)}模块" ${module.enabled ? "checked" : ""}></label><input class="module-title" type="text" maxlength="48" aria-label="模块显示名称" value="${escapeHTML(module.title)}"><button class="module-move" type="button" data-move="up" aria-label="上移${escapeHTML(module.title)}" ${index === 0 ? "disabled" : ""}>↑</button><button class="module-move" type="button" data-move="down" aria-label="下移${escapeHTML(module.title)}" ${index === state.options.modules.length - 1 ? "disabled" : ""}>↓</button></li>`).join("");
    $("#note-field").hidden = !state.options.modules.find((module) => module.id === "note")?.enabled;
  }
  function applyOptionsToControls() {
    $("#brand-name").value = state.options.brand;
    $("#receipt-title").value = state.options.receiptTitle;
    $("#receipt-note").value = state.options.note;
    $("#currency").value = state.options.currency;
    $("#decimals").value = String(state.options.decimals);
    $("#paper-color").value = state.options.paper;
    $("#ink-color").value = state.options.ink;
    $("#accent-color").value = state.options.accent;
    $("#paper-mode").value = state.options.background;
    $("#background-fit").value = state.options.backgroundFit;
    $("#barcode-height").value = String(state.options.barcodeHeight);
    updateModuleList();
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
  function moveModule(id, direction) {
    const index = state.options.modules.findIndex((module2) => module2.id === id);
    const destination = index + direction;
    if (index < 0 || destination < 0 || destination >= state.options.modules.length) return;
    const [module] = state.options.modules.splice(index, 1);
    state.options.modules.splice(destination, 0, module);
    state.optionsRevision += 1;
    updateModuleList();
    renderReceipt();
    scheduleSave();
  }
  function bufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 32768) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
    }
    return btoa(binary);
  }
  async function installFont(data, format) {
    const source = `url("data:${format};base64,${data}")`;
    const face = new FontFace("ReceiptCustom", source);
    await face.load();
    if (state.fontFace) document.fonts.delete(state.fontFace);
    document.fonts.add(face);
    state.fontFace = face;
    state.fontData = data;
    state.fontMime = format;
    updateReceiptAppearance();
    renderReceipt();
  }
  async function loadCustomFont() {
    const { customFontId, fontData, fontFormat } = state.options;
    if (customFontId) {
      const extension = customFontId.split(".").at(-1);
      const formats = { woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" };
      state.fontMime = formats[extension] || fontFormat;
      state.fontData = (await assetDataURL("fonts", customFontId, state.fontMime)).split(",")[1];
      await installFont(state.fontData, state.fontMime);
      $("#font-status").textContent = state.options.customFont || "已载入自定义字体";
      return;
    }
    if (!fontData || !fontFormat) return;
    state.fontData = fontData;
    state.fontMime = fontFormat;
    await installFont(fontData, fontFormat);
    await migrateLegacyFont();
    $("#font-status").textContent = state.options.customFont || "已载入旧版自定义字体";
  }
  async function migrateLegacyFont() {
    const bytes = Uint8Array.from(atob(state.options.fontData), (character) => character.charCodeAt(0));
    const extensionByFormat = { "font/woff2": "woff2", "font/woff": "woff", "font/ttf": "ttf", "font/otf": "otf" };
    const extension = extensionByFormat[state.options.fontFormat];
    const file = new File([bytes], state.options.customFont || `legacy.${extension}`, { type: state.options.fontFormat });
    const asset = await uploadAsset("fonts", file);
    state.options.customFontId = asset.id;
    state.options.fontData = "";
    state.optionsRevision += 1;
    scheduleSave();
  }
  async function uploadFont(file) {
    if (!file) return;
    const extension = file.name.toLowerCase().split(".").at(-1);
    const formats = { woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" };
    const format = formats[extension];
    const status = $("#font-status");
    if (!format) {
      status.textContent = "请选择 WOFF2、WOFF、TTF 或 OTF 字体。";
      return;
    }
    if (file.size > FONT_LIMIT) {
      status.textContent = "字体文件不能超过 16 MiB。";
      return;
    }
    status.textContent = "正在载入字体…";
    try {
      const asset = await uploadAsset("fonts", file);
      const fontData = bufferToBase64(await file.arrayBuffer());
      await installFont(fontData, format);
      state.options.customFont = file.name;
      state.options.customFontId = asset.id;
      state.options.fontData = "";
      state.options.fontFormat = format;
      state.optionsRevision += 1;
      status.textContent = `已载入 ${file.name}`;
      scheduleSave();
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
  function removeFont() {
    if (state.fontFace) document.fonts.delete(state.fontFace);
    state.fontFace = null;
    state.fontData = "";
    state.fontMime = "";
    state.options.customFont = "";
    state.options.customFontId = "";
    state.options.fontData = "";
    state.options.fontFormat = "";
    state.optionsRevision += 1;
    updateReceiptAppearance();
    renderReceipt();
    $("#font-status").textContent = "已移除自定义字体。";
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
      embeddedBuiltinFonts = Promise.all(BUILTIN_FONTS.map(async ({ family, file, weight }) => {
        const response = await fetch(new URL(`fonts/${file}`, serviceBase));
        if (!response.ok) throw new Error(`无法载入导出字体 ${family}。`);
        const data = bufferToBase64(await response.arrayBuffer());
        return `@font-face{font-family:"${family}";src:url(data:font/ttf;base64,${data}) format("truetype");font-weight:${weight};font-style:normal}`;
      })).then((fonts) => fonts.join("\n"));
      embeddedBuiltinFonts.catch(() => {
        embeddedBuiltinFonts = void 0;
      });
    }
    return embeddedBuiltinFonts;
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
    const embeddedFont = state.fontData && state.fontMime ? `@font-face{font-family:ReceiptCustom;src:url(data:${state.fontMime};base64,${state.fontData})}` : "";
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
      const { markup, width: sourceWidth, height: sourceHeight, background, paper, name } = await createReceiptSVG();
      const targetWidth = RECEIPT_BASE_WIDTH * scale;
      const targetHeight = sourceHeight * scale;
      const scaledMarkup = markup.replace(`width="${sourceWidth}" height="${sourceHeight}"`, `width="${targetWidth}" height="${targetHeight}"`);
      if (format === "svg") {
        const saved2 = await saveExport(new Blob([scaledMarkup], { type: "image/svg+xml" }), format, name);
        status.textContent = `SVG 已保存 · ${targetWidth} × ${targetHeight} px${saved2.path ? ` · ${saved2.path}` : ""}`;
        return;
      }
      if (targetWidth > MAX_IMAGE_SIDE || targetHeight > MAX_IMAGE_SIDE) {
        throw new Error(`图片尺寸为 ${targetWidth} × ${targetHeight} px，超过每边 ${MAX_IMAGE_SIDE} px 的绘图范围，请降低倍率、减少模块或选择 SVG。`);
      }
      if (targetWidth * targetHeight > MAX_IMAGE_PIXELS) {
        throw new Error("图片超过 4000 万像素，请降低倍率、减少模块或选择 SVG。");
      }
      const svgBlob = new Blob([scaledMarkup], { type: "image/svg+xml;charset=utf-8" });
      const source = await imageFromBlob(svgBlob);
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
      if (format === "png") {
        const blob2 = await canvasBlob(canvas, "image/png");
        const saved2 = blob2.size <= 16 * 1024 * 1024 ? await magpie.image.save(blob2, name) : await saveExport(blob2, format, name);
        status.textContent = `PNG 已保存 · ${targetWidth} × ${targetHeight} px${saved2?.path ? ` · ${saved2.path}` : ""}`;
        return;
      }
      const mime = EXPORT_MIME[format];
      if (!mime) throw new Error("请选择 PNG、JPEG、WebP 或 SVG 格式。");
      const blob = await canvasBlob(canvas, mime, 0.94);
      if (blob.type !== mime) throw new Error(`当前 Magpie 内置浏览器不支持 ${format.toUpperCase()} 图像编码。`);
      const saved = await saveExport(blob, format, name);
      status.textContent = `${format.toUpperCase()} 已保存至 Downloads · ${targetWidth} × ${targetHeight} px${saved.path ? ` · ${saved.path}` : ""}`;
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
    $("#selected-day").addEventListener("change", (event) => applyDateSelection(event.target.value));
    $("#apply-range").addEventListener("click", applyDateRange);
    $("#refresh-button").addEventListener("click", () => void refreshUsage());
    $("#export-button").addEventListener("click", () => void exportReceipt());
    $("#export-format").addEventListener("change", updateExportButton);
    $("#font-file").addEventListener("change", (event) => void uploadFont(event.target.files?.[0]));
    $("#remove-font").addEventListener("click", removeFont);
    $("#background-file").addEventListener("change", (event) => void uploadBackground(event.target.files?.[0]));
    $("#remove-background").addEventListener("click", removeBackground);
    $("#brand-name").addEventListener("input", (event) => setOption("brand", event.target.value.slice(0, 40)));
    $("#receipt-title").addEventListener("input", (event) => setOption("receiptTitle", event.target.value.slice(0, 40)));
    $("#receipt-note").addEventListener("input", (event) => setOption("note", event.target.value.slice(0, 100)));
    $("#currency").addEventListener("change", (event) => setOption("currency", event.target.value));
    $("#decimals").addEventListener("change", (event) => setOption("decimals", Number(event.target.value)));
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
    $("#module-list").addEventListener("change", (event) => {
      const row = event.target.closest(".module-row");
      if (!row) return;
      const module = state.options.modules.find((item) => item.id === row.dataset.moduleId);
      if (!module) return;
      if (event.target.matches(".module-toggle")) updateModule(module.id, { enabled: event.target.checked });
      if (event.target.matches(".module-title")) updateModule(module.id, { title: event.target.value.trim().slice(0, 48) || module.label });
    });
    $("#module-list").addEventListener("click", (event) => {
      const button = event.target.closest("[data-move]");
      if (!button) return;
      const row = button.closest(".module-row");
      moveModule(row.dataset.moduleId, button.dataset.move === "up" ? -1 : 1);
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
      const previewObserver = new ResizeObserver(fitReceiptPreview);
      previewObserver.observe($("#receipt-frame"));
      previewObserver.observe(receipt);
      void document.fonts.ready.then(() => {
        fitTotalCost();
        fitReceiptPreview();
      });
      try {
        await loadCustomFont();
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
