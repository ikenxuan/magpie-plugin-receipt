import type { ReceiptLayout } from "../appearance/layouts.ts";
import type { ThemeMode } from "../appearance/themes.ts";
import {
  DEFAULT_FONT_ID,
  DEFAULT_FONT_REGIONS,
  type CustomFont,
  type FontRegionId,
} from "./fonts.ts";
import type { ModelMapping } from "./model-catalog.ts";
import { resolveModules, type ReceiptModule } from "./modules.ts";
import { DEFAULT_RECEIPT_TITLE } from "./period.ts";

export type ReceiptOptions = {
  brand: string;
  receiptTitle: string;
  note: string;
  modules: ReceiptModule[];
  paper: string;
  ink: string;
  accent: string;
  thermalTexture: boolean;
  currency: string;
  decimals: number;
  barcodeHeight: number;
  customFont: string;
  customFontId: string;
  fontId: string;
  fontRegions: Record<FontRegionId, string>;
  customFonts: CustomFont[];
  themeId?: string;
  themeMode?: ThemeMode;
  layout?: ReceiptLayout;
  servicePort: number;
  tokenFormat?: string;
  tokenUnit?: string;
  modelMappings?: ModelMapping[];
};

export const DEFAULT_OPTIONS: ReceiptOptions = {
  brand: "MAGPIE GATEWAY",
  receiptTitle: DEFAULT_RECEIPT_TITLE,
  note: "感谢使用 Magpie",
  modules: resolveModules(undefined).modules,
  paper: "#f8f4ec",
  ink: "#282821",
  accent: "#ad593f",
  thermalTexture: true,
  currency: "auto",
  decimals: 4,
  barcodeHeight: 96,
  customFont: "",
  customFontId: "",
  fontId: DEFAULT_FONT_ID,
  fontRegions: DEFAULT_FONT_REGIONS,
  customFonts: [],
  themeId: "classic",
  themeMode: "light",
  layout: "classic",
  servicePort: 46137,
};
