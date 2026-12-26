import { billingIdentifiers, evaluateBillingExpression } from "./billing.ts";
import {
  ORIGINAL_PRICE_MODEL,
  resolvePriceModel,
  type ModelCatalogEntry,
  type ModelMapping,
  type PriceConfig,
} from "./model-catalog.ts";
import type { ReceiptOptions } from "./options.ts";
import { records } from "./records.ts";
import {
  groupUsage,
  replaceModelCost,
  type ModelAdjustment,
  type ModelSummary,
  type ModelUsage,
  type UsageSummary,
} from "./usage.ts";

function indexModelMappings(
  mappings: ModelMapping[] | undefined,
  priceConfig: PriceConfig | null,
  modelCatalog: ModelCatalogEntry[],
): Map<string, { name: string; priceModel: string }> {
  const index = new Map<string, { name: string; priceModel: string }>();
  for (const mapping of records<ModelMapping>(mappings)) {
    const aliases = mapping.ids.map((id) => id.trim()).filter(Boolean);
    const name = mapping.name.trim();
    const selectedPrice = String(mapping.priceModel || "").trim();
    const priceModel =
      selectedPrice === ORIGINAL_PRICE_MODEL
        ? ""
        : selectedPrice || resolvePriceModel(name, aliases, priceConfig, modelCatalog);
    for (const id of aliases) {
      if (!index.has(id)) index.set(id, { name: name || id, priceModel });
    }
  }
  return index;
}

export function estimateModelCost(
  expression: string,
  models: ModelSummary[],
  now = new Date(),
): number | null {
  if (!expression || !models.length) return null;
  try {
    const identifiers = billingIdentifiers(expression);
    if (
      ["param", "header", "hour", "minute", "weekday", "day", "month"].some((name) =>
        identifiers.has(name),
      )
    )
      return null;
    const fixed = identifiers.has("fixed");
    const images = identifiers.has("image_count");
    let total = 0;
    for (const model of models) {
      if (images && model.imageCount === undefined) return null;
      if (fixed && !images && !model.calls) return null;
      if (identifiers.has("len") && model.calls !== 1) return null;
      if (
        ((identifiers.has("p") || identifiers.has("len")) && model.input === undefined) ||
        (identifiers.has("c") && model.output === undefined) ||
        (identifiers.has("cr") && model.cacheRead === undefined) ||
        (identifiers.has("cc") && model.cacheWrite === undefined) ||
        (identifiers.has("cc1h") && model.cacheWrite1h === undefined) ||
        (identifiers.has("cc12h") && model.cacheWrite12h === undefined) ||
        (identifiers.has("ai") && model.audioInput === undefined) ||
        (identifiers.has("ao") && model.audioOutput === undefined) ||
        (identifiers.has("img") && model.imageInput === undefined) ||
        (identifiers.has("img_cr") && model.imageCacheRead === undefined) ||
        (identifiers.has("img_o") && model.imageOutput === undefined)
      )
        return null;
      const cost = evaluateBillingExpression(expression, model, now);
      total += fixed && !images ? cost * model.calls : cost;
    }
    return Number.isFinite(total) ? total : null;
  } catch {
    return null;
  }
}

export function applyModelPricing(
  summary: UsageSummary,
  options: Partial<ReceiptOptions> = {},
  priceConfig: PriceConfig | null = null,
  now = new Date(),
  modelCatalog: ModelCatalogEntry[] = [],
): UsageSummary {
  const config = priceConfig?.data || priceConfig || {};
  const expressions =
    config.billing_expr && typeof config.billing_expr === "object" ? config.billing_expr : {};
  const mappings = indexModelMappings(options.modelMappings, priceConfig, modelCatalog);
  const catalogIcons = new Map(modelCatalog.map((item) => [item.id, item.icon || item.vendor]));
  const groups = new Map<string, { entries: ModelUsage[]; priceModel: string }>();
  const adjustments = new Map<ModelUsage, ModelAdjustment>();
  for (const entry of summary.modelUsage) {
    const source = entry.model;
    const resolved = mappings.get(source) ?? { name: source, priceModel: source };
    const group = groups.get(resolved.name) ?? { entries: [], priceModel: resolved.priceModel };
    group.entries.push(entry);
    if (group.priceModel !== resolved.priceModel) group.priceModel = "";
    groups.set(resolved.name, group);
  }
  let priced = false;
  for (const [name, { entries, priceModel }] of groups) {
    const expression =
      !summary.modelDetailsIncomplete && priceModel && Object.hasOwn(expressions, priceModel)
        ? expressions[priceModel]
        : "";
    const costs = expression
      ? entries.map((entry) => estimateModelCost(expression, [entry], now))
      : [];
    const canPrice = costs.length > 0 && costs.every((amount) => amount !== null);
    priced ||= canPrice;
    entries.forEach((entry, index) => {
      const iconHint =
        catalogIcons.get(priceModel) || catalogIcons.get(entry.model) || priceModel || entry.model;
      adjustments.set(entry, { name, iconHint, cost: canPrice ? costs[index] : undefined });
    });
  }
  const grouped = groupUsage(summary.agents, summary.modelUsage, adjustments);
  return {
    ...summary,
    ...grouped,
    cost: priced ? replaceModelCost(summary.cost, summary.models, grouped.models) : summary.cost,
  };
}
