import { asRecord, records, type UnknownRecord } from "./records.ts";

export type ModelCatalogEntry = {
  id: string;
  name: string;
  vendor: string;
  description: string;
  icon: string;
  tags: string[];
  endpoints: unknown[];
  status: number;
  nameRule: number;
  vendorInfo?: { description?: string; [key: string]: unknown };
  observed?: boolean;
};
export type ModelMapping = { name: string; ids: string[]; priceModel?: string };
export type ModelRuleDisplay = ModelMapping & { priceSummary: string };
export const ORIGINAL_PRICE_MODEL = "@original";
export type PriceConfigData = { billing_expr?: Record<string, string> };
export type PriceConfig = PriceConfigData & { data?: PriceConfigData };

export function normalizeModelCatalog(payload: unknown): ModelCatalogEntry[] {
  const source = asRecord(payload);
  const rows = records<UnknownRecord>(source.data || source.models || payload);
  return rows
    .map((item): ModelCatalogEntry | null => {
      const modelId = typeof item.model_name === "string" ? item.model_name.trim() : "";
      if (!modelId) return null;
      return {
        id: modelId,
        name: modelId,
        vendor: typeof item.vendor_name === "string" ? item.vendor_name.trim() : "",
        description: typeof item.description === "string" ? item.description.trim() : "",
        icon: typeof item.icon === "string" ? item.icon.trim() : "",
        tags:
          typeof item.tags === "string"
            ? item.tags
                .split(/[,，]/)
                .map((tag) => tag.trim())
                .filter(Boolean)
            : Array.isArray(item.tags)
              ? item.tags.map((tag: unknown) => String(tag).trim()).filter(Boolean)
              : [],
        endpoints: Array.isArray(item.endpoints) ? item.endpoints : [],
        status: Number(item.status) || 0,
        nameRule: Number(item.name_rule) || 0,
      };
    })
    .filter((item): item is ModelCatalogEntry => item !== null);
}

export function findCatalogModel(catalog: unknown, modelId: string): ModelCatalogEntry | null {
  const source = String(modelId || "").trim();
  const key = source.toLowerCase();
  if (!key) return null;
  const models = records<ModelCatalogEntry>(catalog);
  const exact = models.find((item) => item.id.trim() === source);
  if (exact) return exact;
  const matches = models.filter((item) => item.id.trim().toLowerCase() === key);
  return matches.length === 1 ? matches[0] : null;
}

function normalizedModelKey(value: string): string {
  return String(value || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

export function resolvePriceModel(
  name: string,
  modelIds: string[] = [],
  priceConfig: PriceConfig | null = null,
  modelCatalog: ModelCatalogEntry[] = [],
): string {
  const config = priceConfig?.data || priceConfig || {};
  const expressions =
    config.billing_expr && typeof config.billing_expr === "object" ? config.billing_expr : {};
  const groupName = String(name || "").trim();
  if (groupName && Object.hasOwn(expressions, groupName)) return groupName;
  const group = normalizedModelKey(groupName);
  if (group === "deepseek" && Object.hasOwn(expressions, "deepseek-flash")) return "deepseek-flash";

  const keys = Object.keys(expressions);
  if (!keys.length) return "";
  const models = modelCatalog;
  const folded = new Map<string, string>();
  for (const id of [...keys, ...models.map((item) => item.id)]) {
    const key = normalizedModelKey(id);
    if (!key) continue;
    folded.set(key, folded.has(key) && folded.get(key) !== id ? "" : id);
  }
  const match = folded.get(group);
  if (match && Object.hasOwn(expressions, match)) return match;
  if (group) {
    const available = models.filter(
      (item) =>
        normalizedModelKey(item.vendor) === group &&
        Object.hasOwn(expressions, item.id) &&
        !item.tags?.some((tag) => /已弃用|deprecated/i.test(tag)),
    );
    if (available.length === 1) return available[0].id;
  }

  const candidates = (Array.isArray(modelIds) ? modelIds : [])
    .map((id) => String(id || "").trim())
    .filter(Boolean);
  for (const candidate of candidates) {
    if (Object.hasOwn(expressions, candidate)) return candidate;
  }
  for (const candidate of candidates) {
    const id = folded.get(normalizedModelKey(candidate));
    if (id && Object.hasOwn(expressions, id)) return id;
  }
  return "";
}
