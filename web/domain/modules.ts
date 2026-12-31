import type { UsageSelection } from "./period.ts";
import { asRecord, records, text, type UnknownRecord } from "./records.ts";
import type { UsageSummary } from "./usage.ts";
import { getModuleDiyStrategy } from "./module-diy.ts";

export type ModuleFormat = "text" | "number" | "tokens" | "money";
export type ModuleLayout = "inherit" | "rows" | "stacked";
export type ModuleAlignment = "inherit" | "left" | "center" | "right";
export type ModuleFontWeight = 400 | 500 | 600 | 700;
export type ModuleAppearance = {
  layout?: ModuleLayout;
  alignment?: ModuleAlignment;
  showTitle?: boolean;
  showCostContext?: boolean;
  showAverage?: boolean;
  showUnpriced?: boolean;
  showReasoning?: boolean;
  showCacheHitRate?: boolean;
  showCacheUnknown?: boolean;
  showBreakdownUsage?: boolean;
  showBreakdownAmount?: boolean;
  showTrendCaption?: boolean;
  showHeatmapLegend?: boolean;
  showHeatmapSummary?: boolean;
  showBarcodeValue?: boolean;
  showFooterSecondary?: boolean;
  titleSize?: number;
  titleWeight?: ModuleFontWeight;
  contentSize?: number;
  contentWeight?: ModuleFontWeight;
  spacing?: number;
};
export type ModuleConfiguration = {
  title?: string;
  appearance?: ModuleAppearance;
  noteText?: string;
  footerSecondary?: string;
  barcodeHeight?: number;
  configurationVersion?: 1;
};
export type ReceiptModule = {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
  source?: string;
  field?: string;
  valueLabel?: string;
  format?: ModuleFormat;
} & ModuleConfiguration;

export const MODULE_LIMITS = {
  title: 48,
  noteText: 500,
  footerSecondary: 120,
  titleSize: { min: 16, max: 48 },
  contentSize: { min: 14, max: 40 },
  spacing: { min: 0, max: 48 },
  barcodeHeight: { min: 64, max: 240 },
} as const;

export const MODULES: ReceiptModule[] = [
  {
    id: "cost",
    label: "费用总额",
    description: "主金额、平均调用费用与未计价调用",
    enabled: true,
    appearance: { showTitle: false, showCostContext: false, showAverage: true, showUnpriced: true },
  },
  {
    id: "calls",
    label: "网关调用",
    description: "总调用、成功与错误响应",
    enabled: true,
    appearance: { showTitle: false },
  },
  {
    id: "tokens",
    label: "Token 明细",
    description: "输入、输出与缓存 Token 合计",
    enabled: true,
    appearance: { showTitle: false, showReasoning: true },
  },
  {
    id: "models",
    label: "模型分项",
    description: "按应用列出模型、费用与用量",
    enabled: true,
    appearance: {
      layout: "inherit",
      alignment: "inherit",
      showTitle: true,
      showBreakdownAmount: true,
      showBreakdownUsage: true,
    },
  },
  {
    id: "providers",
    label: "供应商分项",
    description: "按上游供应商汇总费用与用量",
    enabled: true,
    appearance: { showTitle: true, showBreakdownAmount: true, showBreakdownUsage: true },
  },
  {
    id: "barcode",
    label: "票据条形码",
    description: "根据日期和调用次数生成 Code 39 条码",
    enabled: true,
    appearance: { showBarcodeValue: true },
  },
  {
    id: "footer",
    label: "小票落款",
    title: "MAGPIE / USAGE RECEIPT",
    description: "底部品牌与致谢落款",
    enabled: true,
    appearance: { showTitle: true },
  },
  { id: "quality", label: "请求质量", description: "所选区间的成功率与错误率", enabled: false },
  {
    id: "activity",
    label: "活跃概况",
    description: "活跃天数、日均调用与峰值日期",
    enabled: false,
  },
  { id: "cache", label: "缓存用量", description: "缓存读取、写入与未知状态", enabled: false },
  { id: "note", label: "自定义备注", description: "票面中间的个人留言", enabled: false },
  { id: "trend", label: "趋势统计", description: "按统计区间查看每日费用变化", enabled: false },
  {
    id: "coverage",
    label: "数据覆盖",
    description: "可见应用、模型、供应商与未计价调用",
    enabled: false,
  },
  { id: "token-mix", label: "Token 构成", description: "输入、输出与缓存占比", enabled: false },
];

const heatmap: ReceiptModule = {
  id: "heatmap",
  label: "用量热力图",
  description:
    "「近 30 日」显示过去一年，「全部」按年分图。按每日 Token 用量着色，无明细时按调用次数显示。",
  enabled: true,
};

function supportsHeatmap(period: UsageSelection["period"]) {
  return period === "month" || period === "all";
}

export function initializePeriodModules(
  modules: ReceiptModule[],
  period: UsageSelection["period"],
) {
  if (!supportsHeatmap(period) || modules.some(({ id }) => id === heatmap.id)) return modules;
  return setModuleEnabled([...modules, resetModuleConfiguration(heatmap)], heatmap.id, true);
}

export function modulesForPeriod(modules: ReceiptModule[], period: UsageSelection["period"]) {
  return supportsHeatmap(period) ? modules : modules.filter(({ id }) => id !== heatmap.id);
}

function boundedNumber(
  value: unknown,
  { min, max }: { min: number; max: number },
): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.round(value)))
    : undefined;
}

export function normalizeModuleAppearance(value: unknown, moduleId?: string): ModuleAppearance {
  const source = asRecord(value);
  if (moduleId === "barcode") {
    return typeof source.showBarcodeValue === "boolean"
      ? { showBarcodeValue: source.showBarcodeValue }
      : {};
  }
  const appearance: ModuleAppearance = {};
  if (source.layout === "inherit" || source.layout === "rows" || source.layout === "stacked")
    appearance.layout = source.layout;
  if (
    source.alignment === "inherit" ||
    source.alignment === "left" ||
    source.alignment === "center" ||
    source.alignment === "right"
  )
    appearance.alignment = source.alignment;
  if (typeof source.showTitle === "boolean") appearance.showTitle = source.showTitle;
  for (const { field } of moduleId ? getModuleDiyStrategy(moduleId).toggles : []) {
    if (typeof source[field] === "boolean") appearance[field] = source[field];
  }
  for (const key of ["titleSize", "contentSize", "spacing"] as const) {
    const number = boundedNumber(source[key], MODULE_LIMITS[key]);
    if (number !== undefined) appearance[key] = number;
  }
  for (const key of ["titleWeight", "contentWeight"] as const) {
    const weight = source[key];
    if (weight === 400 || weight === 500 || weight === 600 || weight === 700)
      appearance[key] = weight;
  }
  return appearance;
}

export function defaultModuleTitle(module: Pick<ReceiptModule, "id" | "label">): string {
  return MODULES.find(({ id }) => id === module.id)?.title || module.label;
}

export function moduleDisplayTitle(module: ReceiptModule): string {
  return typeof module.title === "string" ? module.title : defaultModuleTitle(module);
}

export function moduleSecondaryText(module: ReceiptModule): string {
  return typeof module.footerSecondary === "string" ? module.footerSecondary : "THANK YOU";
}

export function resetModuleConfiguration(module: ReceiptModule): ReceiptModule {
  const defaults = MODULES.find(({ id }) => id === module.id);
  return {
    ...module,
    title: defaults?.title ?? module.label,
    appearance: defaults?.appearance && { ...defaults.appearance },
    noteText: undefined,
    footerSecondary: undefined,
    barcodeHeight: undefined,
    configurationVersion: 1,
  };
}

export function normalizeModuleConfiguration(module: ReceiptModule, saved: unknown): ReceiptModule {
  const source = asRecord(saved);
  const normalized = resetModuleConfiguration(module);
  const legacyFooter =
    module.id === "footer" && source.configurationVersion !== 1 && source.title === module.label;
  if (module.id !== "barcode" && !legacyFooter && typeof source.title === "string") {
    normalized.title =
      module.id === "trend" && source.title === "每日趋势"
        ? module.label
        : source.title.slice(0, MODULE_LIMITS.title);
  }
  const appearance = normalizeModuleAppearance(source.appearance, module.id);
  if (Object.keys(appearance).length)
    normalized.appearance = { ...normalized.appearance, ...appearance };
  if (module.id === "note" && typeof source.noteText === "string")
    normalized.noteText = source.noteText.slice(0, MODULE_LIMITS.noteText);
  if (module.id === "footer" && typeof source.footerSecondary === "string")
    normalized.footerSecondary = source.footerSecondary.slice(0, MODULE_LIMITS.footerSecondary);
  if (module.id === "barcode") {
    const height = boundedNumber(source.barcodeHeight, MODULE_LIMITS.barcodeHeight);
    if (height !== undefined) normalized.barcodeHeight = height;
  }
  return normalized;
}

export function updateModuleConfiguration(
  module: ReceiptModule,
  patch: ModuleConfiguration,
): ReceiptModule {
  return normalizeModuleConfiguration(module, { ...module, ...patch, configurationVersion: 1 });
}

export type ExtensionContext = {
  magpie: unknown;
  usage: unknown;
  summary: UsageSummary;
  range: { from: string; date: string };
  selection: UsageSelection;
  timeZone: string;
};
export type ExtensionDataSource = {
  id: string;
  modules?: ExtensionModuleDefinition[];
  load: (context: ExtensionContext) => unknown;
};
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
    if (
      !definition ||
      typeof definition.id !== "string" ||
      !/^[a-z][a-z0-9_-]{0,31}$/.test(definition.id)
    )
      continue;
    if (typeof definition.load === "function") sources.set(definition.id, definition);
  }
  const definitionsWithModules = definitions.flatMap((definition) => definition.modules ?? []);
  for (const module of [...definitionsWithModules, ...moduleDefinitions]) {
    if (!module || typeof module.id !== "string" || !/^[a-z][a-z0-9_-]{0,31}$/.test(module.id))
      continue;
    if (!sources.has(module.source) || !/^[a-z][a-zA-Z0-9_.-]{0,63}$/.test(module.field || ""))
      continue;
    modules.push({
      id: `extension-${module.id}`,
      label: typeof module.label === "string" ? module.label.slice(0, 48) : module.id,
      description:
        typeof module.description === "string"
          ? module.description.slice(0, 80)
          : "来自本地扩展的数据模块",
      enabled: module.enabled === true,
      source: module.source,
      field: module.field,
      valueLabel:
        typeof module.valueLabel === "string"
          ? module.valueLabel.slice(0, 48)
          : module.label || module.id,
      format: isModuleFormat(module.format) ? module.format : "text",
    });
  }
  return { sources, modules: [...new Map(modules.map((module) => [module.id, module])).values()] };
}

function isModuleFormat(value: string | undefined): value is ModuleFormat {
  return value === "text" || value === "number" || value === "tokens" || value === "money";
}

export function resolveModules(
  saved: unknown,
  extensions: ReceiptModule[] = [],
): { modules: ReceiptModule[]; unknownIds: string[] } {
  const available = [...MODULES, ...extensions];
  const savedModules = records<UnknownRecord>(saved).filter(
    (item): item is UnknownRecord & { id: string } => typeof item.id === "string",
  );
  const legacyAgents = savedModules.find((item) => item.id === "agents");
  const savedModels = savedModules.find((item) => item.id === "models");
  const useAgents =
    legacyAgents &&
    (!savedModels || (legacyAgents.enabled === true && savedModels.enabled === false));
  const choices = savedModules
    .filter((item) => item.id !== (useAgents ? "models" : "agents"))
    .map((item) =>
      item.id === "agents"
        ? { ...item, id: "models", title: item.title === "应用分项" ? "模型分项" : item.title }
        : item,
    );
  const userOptions = new Map(choices.map((item) => [item.id, item] as const));
  if (userOptions.has(heatmap.id)) available.push(heatmap);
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
      return normalizeModuleConfiguration(
        {
          ...module,
          enabled: typeof saved?.enabled === "boolean" ? saved.enabled : module.enabled,
        },
        saved,
      );
    }),
    unknownIds: [...userOptions.keys()].filter(
      (id) => typeof id === "string" && !registered.has(id),
    ),
  };
}

export function reorderModules(
  modules: ReceiptModule[],
  orderedEnabledIds: string[] = [],
): ReceiptModule[] {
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

export function setModuleEnabled(
  modules: ReceiptModule[],
  id: string,
  enabled: boolean,
): ReceiptModule[] {
  const list = modules;
  const target = list.find((module) => module.id === id);
  if (!target) return list;
  const rest = list.filter((module) => module.id !== id);

  if (enabled) {
    const details =
      id === heatmap.id
        ? rest.findIndex(
            (item) =>
              item.enabled && ["models", "providers", "barcode", "footer"].includes(item.id),
          )
        : -1;
    const insertAt = details >= 0 ? details : rest.findLastIndex((item) => item.enabled) + 1;
    rest.splice(insertAt, 0, { ...target, enabled: true });
    return rest;
  }

  return [
    ...rest.filter((module) => module.enabled),
    { ...target, enabled: false },
    ...rest.filter((module) => !module.enabled),
  ];
}

export function moveModule(
  modules: ReceiptModule[],
  id: string,
  offset: number,
  period: UsageSelection["period"] = "all",
): ReceiptModule[] {
  const enabled = modules.filter((module) => module.enabled);
  const visible = new Set(modulesForPeriod(enabled, period));
  const order = Array.from(visible, (module) => module.id);
  const index = order.indexOf(id);
  const destination = index + offset;
  if (
    index < 0 ||
    !Number.isInteger(offset) ||
    !offset ||
    destination < 0 ||
    destination >= order.length
  )
    return modules;
  order.splice(index, 1);
  order.splice(destination, 0, id);
  let position = 0;
  return reorderModules(
    modules,
    enabled.map((item) => (visible.has(item) ? order[position++] : item.id)),
  );
}
