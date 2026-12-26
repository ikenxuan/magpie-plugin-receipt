import type { ModelCatalogEntry, UsageSummary } from "../domain/core.ts";

type UpstreamModel = Pick<
  UsageSummary["modelUsage"][number],
  "model" | "providerId" | "providerName"
>;

function catalogKey(id: string) {
  return id
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[-_\s]+/g, "-");
}

function pick<T>(items: Iterable<T>, random: () => number) {
  const choices = [...items];
  const index = Math.floor(random() * choices.length);
  return choices[Math.max(0, Math.min(index, choices.length - 1))];
}

export function suggestUpstreamId(
  usage: readonly UpstreamModel[],
  catalog: readonly Pick<ModelCatalogEntry, "id">[],
  excluded: ReadonlySet<string>,
  random: () => number = Math.random,
): string | undefined {
  const catalogIds = new Set(catalog.map(({ id }) => catalogKey(id)));
  const excludedIds = new Set([...excluded].map(catalogKey));
  const isExcluded = (id: string) => excluded.has(id) || excludedIds.has(catalogKey(id));
  const providers = new Map<string, Set<string>>();
  let allCatalogued = true;
  for (const row of usage) {
    const id = row.model.trim();
    const providerId = row.providerId.trim();
    const providerName = row.providerName.trim();
    if (!id || id === "未知模型" || (!providerId && !providerName)) continue;
    if (!catalogIds.has(catalogKey(id))) {
      if (!isExcluded(id)) return id;
      allCatalogued = false;
      continue;
    }
    if (isExcluded(id)) continue;
    const key = providerId ? `id:${providerId}` : `name:${providerName}`;
    const models = providers.get(key) ?? new Set<string>();
    models.add(id);
    providers.set(key, models);
  }
  if (!allCatalogued || !providers.size) return undefined;
  return pick(pick(providers.values(), random), random);
}
