import { useMemo, useState } from "react";
import {
  Autocomplete,
  Collection,
  Description,
  EmptyState,
  Header,
  Label,
  ListBox,
  ListLayout,
  SearchField,
  Virtualizer,
  useFilter,
} from "@heroui/react";
import { ReceiptIcon } from "@phosphor-icons/react/dist/csr/Receipt";
import { SparkleIcon } from "@phosphor-icons/react/dist/csr/Sparkle";
import {
  CatalogBrandIcon,
  catalogBrandTint,
  catalogVendorName,
  resolveCatalogBrand,
  type BrandIcon,
  type BrandResolution,
} from "./brands.ts";
import {
  ORIGINAL_PRICE_MODEL,
  type ModelCatalogEntry,
  type PriceConfig,
  type UsageSummary,
} from "../domain/core.ts";

type Choice = {
  id: string;
  label: string;
  detail: string;
  brand: BrandResolution;
  searchText: string;
};
type Group = { name: string; items: Choice[] };
type ModelChoice = Choice & { vendor: string };
type PriceChoice = ModelChoice & { expression: string };
export type ModelDirectory = {
  models: Map<string, ModelChoice>;
  modelGroups: Group[];
  prices: Map<string, PriceChoice>;
  priceGroups: Group[];
};

const AUTO_PRICE_MODEL = "@auto";
const byName = new Intl.Collator("zh-CN", { numeric: true });
const layout = { rowHeight: 54, headingHeight: 30 };
const sparkleIcon: BrandIcon = ({ size }) => <SparkleIcon size={size} weight="fill" />;
const receiptIcon: BrandIcon = ({ size }) => <ReceiptIcon size={size} weight="fill" />;

function inferGroupName(model: ModelChoice): string {
  const aliases = [
    ["deepseek", "deepseek"],
    ["claude", "claude"],
    ["anthropic", "claude"],
    ["gemini", "gemini"],
    ["google", "gemini"],
    ["qwen", "qwen"],
    ["llama", "llama"],
    ["meta", "llama"],
    ["mistral", "mistral"],
    ["grok", "grok"],
    ["kimi", "kimi"],
    ["moonshot", "kimi"],
    ["glm", "glm"],
    ["zhipu", "glm"],
    ["doubao", "doubao"],
    ["minimax", "minimax"],
    ["yi", "yi"],
  ];
  for (const value of [model.id, model.vendor]) {
    const normalized = value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const family = aliases.find(([alias]) => normalized.includes(alias));
    if (family) return family[1];
  }
  return (
    model.vendor.toLowerCase() || model.id.split(/[/:]/, 1)[0]?.trim().toLowerCase() || model.id
  );
}

function pricingDetail(expression: string) {
  if (/\bfixed\s*\(/.test(expression))
    return /\bimage_count\b/.test(expression) ? "按图片数量计费" : "按调用次数计费";
  if (/\b(?:param|header)\s*\(/.test(expression)) return "按请求参数计费";
  return "按 Token 用量计费";
}

export function createDirectory(
  catalog: ModelCatalogEntry[],
  usage: UsageSummary["modelUsage"],
  config: PriceConfig | null,
): ModelDirectory {
  const providers = new Map<string, Set<string>>();
  for (const row of usage) {
    const id = row.model || row.name;
    if (!id.trim()) continue;
    const names = providers.get(id) ?? new Set<string>();
    names.add(row.providerName || row.providerId || "其他供应商");
    providers.set(id, names);
  }
  const exact = new Map(catalog.map((model) => [model.id, model]));
  const folded = new Map<string, ModelCatalogEntry | null>();
  for (const model of catalog) {
    const key = model.id.toLowerCase();
    folded.set(key, folded.has(key) ? null : model);
  }
  const lookup = (id: string) => exact.get(id) ?? folded.get(id.toLowerCase());
  const models = new Map<string, ModelChoice>();
  const upstream: Choice[] = [];
  const interfaces: Choice[] = [];
  for (const id of new Set([...providers.keys(), ...exact.keys()])) {
    const model = lookup(id);
    const names = providers.get(id);
    const vendor = model?.vendor || "";
    const detail = names
      ? [...names].join("、") + (model ? " · 官方模型接口已收录" : "")
      : [vendor, model?.description || model?.vendorInfo?.description]
          .filter(Boolean)
          .join(" · ") || "官方模型接口";
    const choice = {
      id,
      label: id,
      vendor,
      detail,
      brand: resolveCatalogBrand("model", id, model),
      searchText: [id, detail, vendor, model?.description, ...(model?.tags ?? [])]
        .filter(Boolean)
        .join(" "),
    };
    models.set(id, choice);
    (names ? upstream : interfaces).push(choice);
  }

  const prices = new Map<string, PriceChoice>();
  const byVendor = new Map<string, Group>();
  const expressions = (config?.data || config)?.billing_expr ?? {};
  for (const id of Object.keys(expressions).sort(byName.compare)) {
    const expression = expressions[id];
    if (typeof expression !== "string") continue;
    const model = lookup(id);
    const modelBrand = models.get(id)?.brand ?? resolveCatalogBrand("model", id, model);
    const vendor = model?.vendor || catalogVendorName(modelBrand) || "其他供应商";
    const provider = resolveCatalogBrand("provider", vendor, model);
    const brand = provider.key === "provider" ? modelBrand : provider;
    const detail = model?.description || model?.tags.join(" · ") || pricingDetail(expression);
    const searchText = [vendor, id, detail, ...(model?.tags ?? [])].join(" ");
    const choice = { id, label: id, detail, vendor, expression, brand, searchText };
    prices.set(id, choice);
    const key = vendor.toLowerCase();
    const group = byVendor.get(key) ?? { name: vendor, items: [] };
    group.items.push(choice);
    byVendor.set(key, group);
  }
  const modelGroups = [
    { name: "上游供应商", items: upstream },
    { name: "模型接口", items: interfaces },
  ].filter((group) => group.items.length);
  const priceGroups = [...byVendor.values()].sort((first, second) =>
    byName.compare(first.name, second.name),
  );
  return { models, modelGroups, prices, priceGroups };
}

function DirectoryOptions({
  groups,
  query,
  onQuery,
  pricing = false,
}: {
  groups: Group[];
  query: string;
  onQuery: (value: string) => void;
  pricing?: boolean;
}) {
  const { contains } = useFilter({ sensitivity: "base" });
  const results = useMemo(() => {
    const term = query.trim();
    if (!term) return groups;
    return groups
      .map(({ name, items }) => ({
        name,
        items: contains(name, term)
          ? items
          : items.filter((item) => contains(item.searchText, term)),
      }))
      .filter((group) => group.items.length);
  }, [contains, groups, query]);

  return (
    <Autocomplete.Filter inputValue={query} onInputChange={onQuery}>
      <SearchField
        autoFocus
        aria-label={pricing ? "搜索官方计价模型" : "搜索模型目录"}
        variant="secondary"
      >
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input placeholder="搜索模型 ID、供应商或说明…" />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      <Virtualizer layout={ListLayout} layoutOptions={layout}>
        <ListBox
          aria-label={pricing ? "官方计价模型搜索结果" : "模型目录结果"}
          items={results}
          renderEmptyState={() => (
            <EmptyState>没有匹配的{pricing ? "官方价格" : ""}模型。</EmptyState>
          )}
        >
          {(group) => (
            <ListBox.Section id={`section:${group.name}`}>
              <Header>
                <span className="block truncate" title={group.name}>
                  {group.name}
                </span>
              </Header>
              <Collection items={group.items}>
                {(item) => (
                  <ListBox.Item id={item.id} textValue={item.label}>
                    <span
                      className={`shrink-0 ${catalogBrandTint(item.brand)}`}
                      aria-hidden="true"
                      data-brand={item.brand.key}
                    >
                      <CatalogBrandIcon brand={item.brand} size={20} />
                    </span>
                    <div className="grid min-w-0 flex-1 grid-cols-1">
                      <Label>
                        <span className="block min-w-0 truncate" title={item.label}>
                          {item.label}
                        </span>
                      </Label>
                      <Description>
                        <span className="block min-w-0 truncate" title={item.detail}>
                          {item.detail}
                        </span>
                      </Description>
                    </div>
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                )}
              </Collection>
            </ListBox.Section>
          )}
        </ListBox>
      </Virtualizer>
    </Autocomplete.Filter>
  );
}

export function ModelIdPicker({
  directory,
  ids,
  savedIds,
  excluded,
  catalogError,
  onChange,
}: {
  directory: ModelDirectory;
  ids: string[];
  savedIds?: string[];
  excluded?: ReadonlySet<string>;
  catalogError: string;
  onChange: (ids: string[], suggestedName?: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const groups = useMemo(() => {
    const choice = (id: string) =>
      directory.models.get(id) ?? {
        id,
        label: id,
        detail: "当前区间和模型接口均无此 ID",
        searchText: id,
        brand: resolveCatalogBrand("model", id),
      };
    const selected = ids.length ? [{ name: "已选模型", items: ids.map(choice) }] : [];
    if (!isOpen && !isFocused) return selected;
    const picked = new Set(ids);
    const available = directory.modelGroups
      .map(({ name, items }) => ({
        name,
        items: items.filter(({ id }) => !picked.has(id) && !excluded?.has(id)),
      }))
      .filter(({ items }) => items.length);
    const missing = savedIds?.filter((id) => !picked.has(id) && !directory.models.has(id));
    if (missing?.length) available.push({ name: "历史 ID", items: missing.map(choice) });
    return [...selected, ...available];
  }, [directory, ids, savedIds, excluded, isFocused, isOpen]);
  const disabled =
    !ids.length &&
    !savedIds?.length &&
    !directory.modelGroups.some(({ items }) => items.some(({ id }) => !excluded?.has(id)));

  return (
    <Autocomplete
      allowsEmptyCollection
      data-testid="model-ids"
      fullWidth
      isDisabled={disabled}
      isOpen={isOpen}
      placeholder={disabled ? "暂无可选模型" : "搜索并选择模型 ID…"}
      selectionMode="multiple"
      value={ids}
      variant="secondary"
      onFocusChange={setIsFocused}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) setQuery("");
      }}
      onChange={(keys) => {
        const next = keys.map(String);
        const added = directory.models.get(next.find((id) => !ids.includes(id)) ?? "");
        onChange(next, added ? inferGroupName(added) : undefined);
      }}
    >
      <Label>选择模型 ID</Label>
      <Autocomplete.Trigger>
        <Autocomplete.Value>
          {({ defaultChildren }) => (ids.length ? `已选 ${ids.length} 个模型 ID` : defaultChildren)}
        </Autocomplete.Value>
        <Autocomplete.ClearButton aria-label="清空所选模型" />
        <Autocomplete.Indicator />
      </Autocomplete.Trigger>
      <Autocomplete.Popover>
        <DirectoryOptions groups={groups} query={query} onQuery={setQuery} />
      </Autocomplete.Popover>
      {catalogError && <Description>模型接口暂不可用，仍可选择已记录的上游 ID。</Description>}
    </Autocomplete>
  );
}

export function PricePicker({
  directory,
  automaticPrice,
  priceModel,
  onChange,
}: {
  directory: ModelDirectory;
  automaticPrice: string;
  priceModel?: string;
  onChange: (value?: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const selection = priceModel || AUTO_PRICE_MODEL;
  const automatic = directory.prices.get(automaticPrice);
  const { fullGroups, selected } = useMemo(() => {
    const modes: Choice[] = [
      {
        id: AUTO_PRICE_MODEL,
        label: "自动匹配",
        detail: automatic?.id ?? "根据归并名称和模型 ID 选择官方价格",
        brand: { key: "automatic", Icon: sparkleIcon },
        searchText: "自动匹配",
      },
      {
        id: ORIGINAL_PRICE_MODEL,
        label: "保留上游原始费用",
        detail: "只合并用量，不按官方价格重新计算",
        brand: { key: "original", Icon: receiptIcon },
        searchText: "保留上游原始费用",
      },
    ];
    const price = directory.prices.get(selection);
    const selected = modes.find((item) => item.id === selection) ??
      price ?? {
        id: selection,
        label: selection,
        detail: "已指定但价格接口中不存在",
        searchText: selection,
        brand: resolveCatalogBrand("model", selection),
      };
    if (!price && !modes.includes(selected)) modes.push(selected);
    return { fullGroups: [{ name: "计价方式", items: modes }, ...directory.priceGroups], selected };
  }, [directory, automatic, selection]);
  const groups = isOpen || isFocused ? fullGroups : [{ name: "当前计价方式", items: [selected] }];
  const price = selection === AUTO_PRICE_MODEL ? automatic : directory.prices.get(selection);
  const displayBrand = price?.brand ?? selected.brand;
  const value = price?.id ?? selected.label;

  return (
    <Autocomplete
      allowsEmptyCollection
      data-testid="price-model"
      fullWidth
      isOpen={isOpen}
      selectionMode="single"
      value={selection}
      variant="secondary"
      onFocusChange={setIsFocused}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) setQuery("");
      }}
      onChange={(key) => {
        if (key !== null) onChange(key === AUTO_PRICE_MODEL ? undefined : String(key));
      }}
    >
      <Label>计价方式</Label>
      <Autocomplete.Trigger>
        <Autocomplete.Value>
          <span className="flex min-w-0 max-w-[calc(100cqi-3.5rem)] items-center gap-2">
            <span
              className={`shrink-0 ${catalogBrandTint(displayBrand)}`}
              aria-hidden="true"
              data-brand={displayBrand.key}
            >
              <CatalogBrandIcon brand={displayBrand} size={16} />
            </span>
            <span className="min-w-0 truncate" title={value}>
              {value}
            </span>
            {selection === AUTO_PRICE_MODEL && automatic && (
              <span className="shrink-0 text-xs text-muted">自动匹配</span>
            )}
          </span>
        </Autocomplete.Value>
        <Autocomplete.Indicator />
      </Autocomplete.Trigger>
      <Autocomplete.Popover>
        <DirectoryOptions groups={groups} query={query} onQuery={setQuery} pricing />
      </Autocomplete.Popover>
      {!price && priceModel && priceModel !== ORIGINAL_PRICE_MODEL && (
        <Description>{selected.detail}</Description>
      )}
    </Autocomplete>
  );
}
