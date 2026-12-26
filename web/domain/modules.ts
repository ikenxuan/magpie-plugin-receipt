import type { UsageSelection } from "./period.ts";
import { records, text, type UnknownRecord } from "./records.ts";
import type { UsageSummary } from "./usage.ts";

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
  { id: "quality", label: "请求质量", description: "所选区间的成功率与错误率", enabled: false },
  { id: "token-mix", label: "Token 构成", description: "输入、输出与缓存占比", enabled: false },
  { id: "activity", label: "活跃概况", description: "活跃天数、日均调用与峰值日期", enabled: false },
  { id: "coverage", label: "数据覆盖", description: "可见应用、模型、供应商与未计价调用", enabled: false },
];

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

export function moveModule(modules: ReceiptModule[], id: string, offset: number): ReceiptModule[] {
  const enabled = modules.filter((module) => module.enabled).map((module) => module.id);
  const index = enabled.indexOf(id);
  const destination = index + offset;
  if (index < 0 || !Number.isInteger(offset) || !offset || destination < 0 || destination >= enabled.length) return modules;
  enabled.splice(index, 1);
  enabled.splice(destination, 0, id);
  return reorderModules(modules, enabled);
}
