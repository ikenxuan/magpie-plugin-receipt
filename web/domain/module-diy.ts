import type { ModuleLayout } from "./modules.ts";

export type ModuleDiyToggle =
  | "showCostContext"
  | "showAverage"
  | "showUnpriced"
  | "showReasoning"
  | "showCacheHitRate"
  | "showCacheUnknown"
  | "showBreakdownUsage"
  | "showBreakdownAmount"
  | "showTrendCaption"
  | "showHeatmapLegend"
  | "showHeatmapSummary"
  | "showFooterSecondary";

export type ModuleDiyChoice<T extends string> = {
  id: T;
  label: string;
  description: string;
};

export type ModuleDiyStrategy = {
  layoutLabel: string;
  layouts: readonly ModuleDiyChoice<ModuleLayout>[];
  alignmentLabel: string;
  alignmentDescription: string;
  toggles: readonly {
    field: ModuleDiyToggle;
    label: string;
    description: string;
  }[];
};

const layouts = {
  rows: { id: "rows", label: "并排", description: "保持标签与数值在同一行。" },
  stacked: { id: "stacked", label: "分行", description: "把标签与数值分开排列。" },
} satisfies Record<"rows" | "stacked", ModuleDiyChoice<ModuleLayout>>;

const rowLayouts = [layouts.rows, layouts.stacked] as const;

const strategies: Record<string, ModuleDiyStrategy> = {
  cost: {
    layoutLabel: "摘要布局",
    layouts: rowLayouts,
    alignmentLabel: "金额与摘要对齐",
    alignmentDescription: "同时作用于主金额、调用与汇率说明、费用明细。",
    toggles: [
      {
        field: "showCostContext",
        label: "显示调用与汇率摘要",
        description: "控制主金额下方的调用次数和汇率说明。",
      },
      {
        field: "showAverage",
        label: "显示平均调用费用",
        description: "按总费用除以调用次数计算。",
      },
      {
        field: "showUnpriced",
        label: "显示未计价调用",
        description: "仅在存在未计价调用时显示。",
      },
    ],
  },
  tokens: {
    layoutLabel: "Token 明细布局",
    layouts: rowLayouts,
    alignmentLabel: "明细行对齐",
    alignmentDescription: "居中时每项会改为上下排列，避免标签与数值分散在两端。",
    toggles: [
      {
        field: "showReasoning",
        label: "显示推理 Token 说明",
        description: "附在输出 Token 数值下方。",
      },
      {
        field: "showCacheHitRate",
        label: "显示缓存命中率",
        description: "附在缓存读取数值后，根据输入与缓存读取量计算。",
      },
    ],
  },
  cache: {
    layoutLabel: "缓存明细布局",
    layouts: rowLayouts,
    alignmentLabel: "缓存明细对齐",
    alignmentDescription: "居中时标签和数值会在每项内上下排列。",
    toggles: [
      {
        field: "showCacheUnknown",
        label: "显示状态未知的缓存调用",
        description: "隐藏后只保留明确识别的读取和写入 Token。",
      },
    ],
  },
  calls: {
    layoutLabel: "统计卡片布局",
    layouts: rowLayouts,
    alignmentLabel: "统计卡片对齐",
    alignmentDescription: "调整调用、成功和错误计数的文字对齐。",
    toggles: [],
  },
  models: {
    layoutLabel: "分项布局",
    layouts: rowLayouts,
    alignmentLabel: "应用与费用对齐",
    alignmentDescription: "调整应用与模型名称、金额在分项中的排列。",
    toggles: [
      {
        field: "showBreakdownUsage",
        label: "显示调用与 Token 用量",
        description: "控制应用和模型名称下方的用量摘要。",
      },
      {
        field: "showBreakdownAmount",
        label: "显示分项金额",
        description: "同时控制应用、模型和其余项目的费用。",
      },
    ],
  },
  providers: {
    layoutLabel: "分项布局",
    layouts: rowLayouts,
    alignmentLabel: "供应商与费用对齐",
    alignmentDescription: "调整供应商名称、金额和用量摘要的排列。",
    toggles: [
      {
        field: "showBreakdownUsage",
        label: "显示调用与 Token 用量",
        description: "控制供应商名称下方的用量摘要。",
      },
      {
        field: "showBreakdownAmount",
        label: "显示分项金额",
        description: "同时控制供应商和其余项目的费用。",
      },
    ],
  },
  trend: {
    layoutLabel: "图表布局",
    layouts: [],
    alignmentLabel: "标题与趋势说明对齐",
    alignmentDescription: "图表保持全宽；对齐只作用于标题和图表说明。",
    toggles: [
      {
        field: "showTrendCaption",
        label: "显示趋势区间说明",
        description: "隐藏图表下方的区间摘要和操作提示。",
      },
    ],
  },
  heatmap: {
    layoutLabel: "热力图布局",
    layouts: [],
    alignmentLabel: "标题与用量说明对齐",
    alignmentDescription: "日历按票面宽度排版，文字对齐不改变日期位置。",
    toggles: [
      {
        field: "showHeatmapSummary",
        label: "显示活跃天数与峰值",
        description: "显示活跃天数和单日峰值，悬停峰值可查看日期。",
      },
      {
        field: "showHeatmapLegend",
        label: "显示用量图例",
        description: "颜色越接近票面强调色，表示当天用量越高。",
      },
    ],
  },
  note: {
    layoutLabel: "备注布局",
    layouts: [],
    alignmentLabel: "备注正文对齐",
    alignmentDescription: "只调整备注正文，不改变模块标题的位置。",
    toggles: [],
  },
  footer: {
    layoutLabel: "落款布局",
    layouts: rowLayouts,
    alignmentLabel: "落款文字对齐",
    alignmentDescription: "同时调整落款主文案和副文案的位置。",
    toggles: [
      {
        field: "showFooterSecondary",
        label: "显示落款副文案",
        description: "关闭后只保留显示名称中的落款主文案。",
      },
    ],
  },
};

const insightStrategy: ModuleDiyStrategy = {
  layoutLabel: "指标布局",
  layouts: rowLayouts,
  alignmentLabel: "指标行对齐",
  alignmentDescription: "居中时每项改为上下排列，便于阅读较长的说明。",
  toggles: [],
};

const extensionStrategy: ModuleDiyStrategy = {
  layoutLabel: "数据布局",
  layouts: rowLayouts,
  alignmentLabel: "数据行对齐",
  alignmentDescription: "居中时标签和数值会在每项内上下排列。",
  toggles: [],
};

const insightIds = new Set(["quality", "token-mix", "activity", "coverage"]);

export function getModuleDiyStrategy(moduleId: string): ModuleDiyStrategy {
  if (strategies[moduleId]) return strategies[moduleId];
  return insightIds.has(moduleId)
    ? insightStrategy
    : moduleId.startsWith("extension-")
      ? extensionStrategy
      : insightStrategy;
}
