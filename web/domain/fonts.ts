import { asRecord, type UnknownRecord } from "./records.ts";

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
export type FontRegionId =
  | "brand"
  | "title"
  | "period"
  | "total"
  | "section"
  | "body"
  | "values"
  | "barcode";
export type FontRegion = {
  id: FontRegionId;
  label: string;
  description: string;
  defaultFont: string;
};
export type CustomFont = { id: string; name: string; assetId: string; format: string };

export const DEFAULT_FONT_ID = "instrument-sans";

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
    files: [{ path: "ibmplexmono/IBMPlexMono-Regular.ttf", weight: "400", style: "normal" }],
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
    files: [{ path: "spacemono/SpaceMono-Regular.ttf", weight: "400", style: "normal" }],
  },
  {
    id: "inconsolata",
    name: "Inconsolata",
    category: "print",
    family: "Inconsolata",
    description: "紧凑半宽等宽 · 适合长模型编号",
    files: [{ path: "inconsolata/Inconsolata-Latin.woff2", weight: "400", style: "normal" }],
  },
  {
    id: "share-tech-mono",
    name: "Share Tech Mono",
    category: "print",
    family: "Share Tech Mono",
    description: "窄字面等宽 · 适合金额和时间",
    files: [{ path: "sharetechmono/ShareTechMono-Latin.woff2", weight: "400", style: "normal" }],
  },
  {
    id: "jetbrains-mono",
    name: "JetBrains Mono",
    category: "print",
    family: "JetBrains Mono",
    description: "高字面等宽 · 字母与数字易辨",
    files: [{ path: "jetbrainsmono/JetBrainsMono-Latin.woff2", weight: "400", style: "normal" }],
  },
  {
    id: "sometype-mono",
    name: "Sometype Mono",
    category: "print",
    family: "Sometype Mono",
    description: "平直等宽 · 适合账本式明细",
    files: [{ path: "sometypemono/SometypeMono-Latin.woff2", weight: "400", style: "normal" }],
  },
  {
    id: "fusion-pixel",
    name: "缝合像素 10px",
    category: "pixel",
    family: "Fusion Pixel",
    description: "中文全宽、西文半宽 · 适合整张小票",
    files: [
      { path: "fusionpixel/FusionPixel10-Mono-ZH-Hans.woff2", weight: "400", style: "normal" },
    ],
  },
  {
    id: "dot-gothic-16",
    name: "DotGothic 16",
    category: "pixel",
    family: "DotGothic16",
    description: "半宽点阵 · 细笔画接近热敏字迹",
    files: [{ path: "dotgothic16/DotGothic16-Latin.woff2", weight: "400", style: "normal" }],
  },
  {
    id: "workbench",
    name: "Workbench",
    category: "pixel",
    family: "Workbench",
    description: "半宽终端字格 · 适合像素数字和短标签",
    files: [{ path: "workbench/Workbench-Latin.woff2", weight: "400", style: "normal" }],
  },
  {
    id: "press-start-2p",
    name: "Press Start 2P",
    category: "pixel",
    family: "Press Start 2P",
    description: "8-bit 街机标题",
    files: [{ path: "pressstart2p/PressStart2P-Regular.ttf", weight: "400", style: "normal" }],
  },
  {
    id: "silkscreen",
    name: "Silkscreen",
    category: "pixel",
    family: "Silkscreen",
    description: "轻量像素标题",
    files: [{ path: "silkscreen/Silkscreen-Regular.ttf", weight: "400", style: "normal" }],
  },
  {
    id: "vt323",
    name: "VT323",
    category: "pixel",
    family: "VT323",
    description: "终端屏幕像素字",
    files: [{ path: "vt323/VT323-Regular.ttf", weight: "400", style: "normal" }],
  },
];

export const FONT_REGIONS: FontRegion[] = [
  { id: "brand", label: "店面名称", description: "票头品牌与店铺名", defaultFont: "ibm-plex-mono" },
  { id: "title", label: "小票标题", description: "账单主标题", defaultFont: "instrument-sans" },
  {
    id: "period",
    label: "周期与时间",
    description: "统计日期与账单周期",
    defaultFont: "ibm-plex-mono",
  },
  {
    id: "total",
    label: "费用总额",
    description: "最醒目的金额数字",
    defaultFont: "instrument-sans",
  },
  {
    id: "section",
    label: "模块标题",
    description: "各数据模块的名称",
    defaultFont: "instrument-sans",
  },
  {
    id: "body",
    label: "明细正文",
    description: "指标名称、说明与备注",
    defaultFont: "instrument-sans",
  },
  {
    id: "values",
    label: "明细数值",
    description: "金额、数量、模型 ID 与辅助标签",
    defaultFont: "ibm-plex-mono",
  },
  {
    id: "barcode",
    label: "条码与落款",
    description: "条码编号与底部落款",
    defaultFont: "ibm-plex-mono",
  },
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
    const assetId =
      typeof data.assetId === "string"
        ? data.assetId
        : typeof data.id === "string" && data.id.startsWith("custom-")
          ? data.id.slice("custom-".length)
          : "";
    add(assetId, data.name, `自定义字体 ${entries.length + 1}`);
  }

  const legacyCandidates = [legacy.assetId, legacy.customFontId, legacy.fontId];
  for (const candidate of legacyCandidates) {
    if (typeof candidate === "string") {
      add(candidate, legacy.name ?? legacy.customFont, "自定义字体");
    }
  }
  return entries;
}

export function normalizeFontRegions(
  saved: unknown,
  availableFontIds: string[] = [],
): Record<FontRegionId, string> {
  const source = asRecord(saved);
  const allowed = new Set([...BUILTIN_FONT_IDS, ...availableFontIds, "inherit"]);
  const result = Object.fromEntries(
    FONT_REGIONS.map((region) => {
      const value = source[region.id];
      return [
        region.id,
        typeof value === "string" && allowed.has(value) ? value : region.defaultFont,
      ];
    }),
  );
  return result as Record<FontRegionId, string>;
}

export function resolveFontId(value: unknown, customFonts: CustomFont[] = []): string {
  const allowed = new Set([...BUILTIN_FONT_IDS, ...customFonts.map(({ id }) => id)]);
  return typeof value === "string" && allowed.has(value) ? value : DEFAULT_FONT_ID;
}
