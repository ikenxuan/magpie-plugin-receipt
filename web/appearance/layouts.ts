export const LAYOUT_GROUPS = [
  { id: "mobile", name: "手机小票" },
  { id: "document", name: "标准单据" },
  { id: "wide", name: "宽屏报表" },
] as const;

type LayoutDefinition = {
  id: string;
  name: string;
  group: (typeof LAYOUT_GROUPS)[number]["id"];
  description: string;
  width: number;
  flow: "single" | "paired" | "margin" | "compare" | "sidebar" | "board";
  metrics: "rows" | "pairs" | "strip";
  details: "list" | "table" | "split";
};

export const RECEIPT_LAYOUTS = [
  {
    id: "classic",
    name: "经典长票",
    group: "mobile",
    description: "单列明细，虚线分隔",
    width: 720,
    flow: "single",
    metrics: "rows",
    details: "list",
  },
  {
    id: "compact",
    name: "口袋窄票",
    group: "mobile",
    description: "短票头，紧凑行距",
    width: 540,
    flow: "single",
    metrics: "rows",
    details: "list",
  },
  {
    id: "centered",
    name: "居中签单",
    group: "mobile",
    description: "对称票头，指标成对排列",
    width: 600,
    flow: "single",
    metrics: "pairs",
    details: "list",
  },
  {
    id: "thermal",
    name: "撕线票根",
    group: "mobile",
    description: "横排票头，分段存根",
    width: 660,
    flow: "single",
    metrics: "rows",
    details: "list",
  },
  {
    id: "retro",
    name: "双联凭单",
    group: "document",
    description: "摘要并排，条码与落款对开",
    width: 864,
    flow: "paired",
    metrics: "rows",
    details: "list",
  },
  {
    id: "ledger",
    name: "明细账簿",
    group: "document",
    description: "横线分账，用量与金额分列",
    width: 960,
    flow: "single",
    metrics: "pairs",
    details: "table",
  },
  {
    id: "editorial",
    name: "边注账单",
    group: "document",
    description: "左栏标题，右栏明细",
    width: 1024,
    flow: "margin",
    metrics: "rows",
    details: "list",
  },
  {
    id: "minimal",
    name: "分栏清单",
    group: "document",
    description: "横排指标，应用和供应商分栏",
    width: 1120,
    flow: "single",
    metrics: "strip",
    details: "split",
  },
  {
    id: "modern",
    name: "双栏报表",
    group: "wide",
    description: "左右对照，指标横跨两栏",
    width: 1280,
    flow: "compare",
    metrics: "strip",
    details: "list",
  },
  {
    id: "bold",
    name: "侧栏简报",
    group: "wide",
    description: "票头独占侧栏，右侧分区列印",
    width: 1440,
    flow: "sidebar",
    metrics: "pairs",
    details: "split",
  },
  {
    id: "terminal",
    name: "横版对账",
    group: "wide",
    description: "横排摘要，通栏数据表",
    width: 1536,
    flow: "paired",
    metrics: "strip",
    details: "table",
  },
  {
    id: "arcade",
    name: "三栏看板",
    group: "wide",
    description: "三列概览，双列明细",
    width: 1600,
    flow: "board",
    metrics: "rows",
    details: "list",
  },
] as const satisfies readonly LayoutDefinition[];

export type ReceiptLayoutPreset = (typeof RECEIPT_LAYOUTS)[number];
export type ReceiptLayout = ReceiptLayoutPreset["id"];

export function getReceiptLayout(id: unknown): ReceiptLayoutPreset {
  return RECEIPT_LAYOUTS.find((layout) => layout.id === id) ?? RECEIPT_LAYOUTS[0];
}
