export { getReceiptPalette, getReceiptTheme, RECEIPT_THEMES } from "../appearance/themes.ts";
export type { ReceiptTheme, ThemeMode } from "../appearance/themes.ts";
export { getReceiptLayout, RECEIPT_LAYOUTS } from "../appearance/layouts.ts";
export type { ReceiptLayout } from "../appearance/layouts.ts";
export { createBarcode } from "./barcode.ts";
export { evaluateBillingExpression } from "./billing.ts";
export type { BillingUsage, BillingValue } from "./billing.ts";
export {
  BUILTIN_FONT_IDS,
  DEFAULT_FONT_REGIONS,
  FONT_CATEGORIES,
  FONT_REGIONS,
  FONTS,
  MAX_CUSTOM_FONTS,
  customFontFamily,
  customFontIdFor,
  fontMimeForAsset,
  normalizeCustomFonts,
  normalizeFontRegions,
  resolveFontId,
} from "./fonts.ts";
export type {
  BuiltinFont,
  CustomFont,
  FontCategory,
  FontCategoryId,
  FontFile,
  FontRegion,
  FontRegionId,
} from "./fonts.ts";
export {
  ORIGINAL_PRICE_MODEL,
  findCatalogModel,
  normalizeModelCatalog,
  resolvePriceModel,
} from "./model-catalog.ts";
export type {
  ModelCatalogEntry,
  ModelMapping,
  ModelRuleDisplay,
  PriceConfig,
  PriceConfigData,
} from "./model-catalog.ts";
export {
  MODULES,
  moveModule,
  normalizeExtensions,
  reorderModules,
  resolveModules,
  setModuleEnabled,
} from "./modules.ts";
export type {
  ExtensionContext,
  ExtensionDataSource,
  ExtensionModuleDefinition,
  ModuleFormat,
  ReceiptModule,
} from "./modules.ts";
export { DEFAULT_OPTIONS } from "./options.ts";
export type { ReceiptOptions } from "./options.ts";
export {
  QUICK_PERIODS,
  getPeriodRange,
  normalizeDateRange,
  resolveReceiptTitle,
  shiftDate,
} from "./period.ts";
export type { QuickPeriod, UsageSelection } from "./period.ts";
export { applyModelPricing, estimateModelCost } from "./pricing.ts";
export { summarizeUsage } from "./usage.ts";
export type {
  AgentSummary,
  DaySummary,
  ModelSummary,
  ProviderSummary,
  UsageSummary,
} from "./usage.ts";
