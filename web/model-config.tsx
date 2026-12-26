import { useEffect, useMemo, useState, type JSX } from "react";
import {
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  Alert,
  Autocomplete,
  Button,
  Card,
  Chip,
  Description,
  EmptyState,
  Header,
  Input,
  Label,
  ListBox,
  SearchField,
  Spinner,
  Tag,
  TagGroup,
  TextField,
  useFilter,
} from "@heroui/react";
import {
  ORIGINAL_PRICE_MODEL,
  estimateModelCost,
  evaluateBillingExpression,
  findCatalogModel,
  resolvePriceModel,
  type BillingUsage,
  type ModelCatalogEntry,
  type ModelMapping,
  type PriceConfig,
  type UsageSummary,
} from "./core.js";

export type ModelConfigProps = {
  catalog: ModelCatalogEntry[];
  priceConfig: PriceConfig | null;
  priceUrl: string;
  loading: boolean;
  priceError: string;
  catalogError: string;
  rawSummary: UsageSummary | null;
  summary: UsageSummary | null;
  mappings: ModelMapping[];
  onMappingsChange: (mappings: ModelMapping[]) => void;
  onReload: (url: string) => void;
  money: (usd: number) => string;
};

type ModelChoice = Pick<ModelCatalogEntry, "id" | "name" | "vendor"> & {
  detail: string;
  searchText: string;
};

type PriceMode = "automatic" | "original" | "manual";

type ActiveDraft = {
  name: string;
  ids: string[];
  mode: PriceMode;
  priceModel: string;
  originalName: string;
};

const AUTO_PRICE_MODEL = "@auto";
const BILLING_PREVIEW_USAGE: Array<{ key: string; label: string; usage: BillingUsage }> = [
  { key: "input", label: "输入 1M", usage: { input: 1_000_000 } },
  { key: "output", label: "输出 1M", usage: { output: 1_000_000 } },
  { key: "cacheRead", label: "缓存读取 1M", usage: { cacheRead: 1_000_000 } },
  { key: "cacheWrite", label: "缓存写入 1M", usage: { cacheWrite: 1_000_000 } },
];

function formatUSD(value: number): string {
  const amount = Number.isFinite(value) ? Math.max(0, value) : 0;
  return `USD ${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  }).format(amount)}`;
}

function billingExpressions(priceConfig: PriceConfig | null): Record<string, string> {
  const config = priceConfig?.data || priceConfig || {};
  const expressions = config.billing_expr;
  return expressions && typeof expressions === "object" && !Array.isArray(expressions)
    ? expressions
    : {};
}

function normalizeFamily(value: string): string {
  const normalized = value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const aliases: Array<[string, string]> = [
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
    ["llm", ""],
  ];
  return aliases.find(([alias]) => normalized.includes(alias))?.[1] ?? "";
}

function inferGroupName(model: ModelChoice): string {
  return normalizeFamily(model.id)
    || normalizeFamily(model.name)
    || normalizeFamily(model.vendor)
    || model.vendor.trim().toLocaleLowerCase()
    || model.id.split(/[/:]/, 1)[0]?.trim().toLocaleLowerCase()
    || model.name.trim();
}

function createModelChoices(
  catalog: ModelCatalogEntry[],
  modelUsage: UsageSummary["modelUsage"],
) {
  const providers = new Map<string, Set<string>>();
  for (const usage of modelUsage) {
    const id = usage.model || usage.name;
    if (!id.trim()) continue;
    const vendor = usage.providerName || usage.providerId || "其他供应商";
    const names = providers.get(id) ?? new Set<string>();
    names.add(vendor);
    providers.set(id, names);
  }
  const upstream: ModelChoice[] = [];
  const interfaces: ModelChoice[] = [];
  const official = new Map(catalog.map((model) => [model.id, model]));
  for (const [id, names] of providers) {
    const model = official.get(id);
    const detail = [...names].join("、") + (model ? " · 官方模型接口已收录" : "");
    upstream.push({
      id, name: id, vendor: model?.vendor || "", detail,
      searchText: [id, detail, model?.description, ...(model?.tags ?? [])].filter(Boolean).join(" "),
    });
  }
  for (const [id, model] of official) {
    if (providers.has(id)) continue;
    const detail = [model.vendor, model.description || model.vendorInfo?.description].filter(Boolean).join(" · ");
    interfaces.push({
      id, name: model.name, vendor: model.vendor, detail,
      searchText: [id, detail, model.name, ...model.tags].filter(Boolean).join(" "),
    });
  }
  return { upstream, interfaces, byId: new Map([...upstream, ...interfaces].map((model) => [model.id, model])) };
}

function selectionValue(mode: PriceMode, priceModel: string): string {
  if (mode === "original") return ORIGINAL_PRICE_MODEL;
  if (mode === "manual") return priceModel;
  return AUTO_PRICE_MODEL;
}

function mappingPriceMode(mapping?: ModelMapping): PriceMode {
  if (mapping?.priceModel === ORIGINAL_PRICE_MODEL) return "original";
  return mapping?.priceModel ? "manual" : "automatic";
}

function priceLabel(model: ModelCatalogEntry | null, id: string): string {
  return [model?.vendor, id, model?.description].filter(Boolean).join(" · ") || id;
}

function UsagePriceSummary({
  mapping,
  catalog,
  priceConfig,
  rawSummary,
  money,
  name,
  ids,
}: {
  mapping?: ModelMapping;
  catalog: ModelCatalogEntry[];
  priceConfig: PriceConfig | null;
  rawSummary: UsageSummary | null;
  money: (usd: number) => string;
  name: string;
  ids: string[];
}): JSX.Element {
  const expressions = billingExpressions(priceConfig);
  const priceModel = mapping?.priceModel === ORIGINAL_PRICE_MODEL
    ? ""
    : mapping?.priceModel || resolvePriceModel(name, ids, priceConfig, catalog);
  const expression = priceModel && Object.hasOwn(expressions, priceModel) ? expressions[priceModel] : "";
  const matches = rawSummary?.models.filter((model) => ids.includes(model.model) || ids.includes(model.name)) || [];
  const recordedCost = matches.reduce((total, model) => total + Math.max(0, model.cost || 0), 0);
  const now = new Date();
  const estimatedCost = expression && !rawSummary?.modelDetailsIncomplete
    ? estimateModelCost(expression, matches, now) : null;
  const fixed = /\bfixed\s*\(/.test(expression);
  const byImage = /\bimage_count\b/.test(expression);
  const requestDependent = /\b(?:param|header)\s*\(/.test(expression);
  const rates = fixed
    ? [{ key: "fixed", label: byImage ? "每张图片" : "每次调用", usage: { imageCount: 1 } }]
    : BILLING_PREVIEW_USAGE;
  const estimated = !matches.length
    ? "当前区间暂无命中调用"
    : estimatedCost !== null
      ? `当前区间估算 ${money(estimatedCost)}${/\b(?:hour|weekday|minute|day|month)\(/.test(expression) ? " · 按当前时段价格" : ""}`
      : `当前区间上游已记录费用 ${money(recordedCost)}${expression ? " · 用量不足或表达式不可用，未重新估算" : ""}`;

  const matchedModels = [...ids, ...(priceModel ? [priceModel] : [])].flatMap((id) => {
    const model = findCatalogModel(catalog, id);
    return model ? [model] : [];
  });
  const metadata = [...new Map(matchedModels.map((model) => {
    const details = [model.id === priceModel ? "官方价格模型" : "上游模型", model.vendor, model.vendorInfo?.description, model.description, ...model.tags]
      .filter(Boolean)
      .join(" · ");
    return [model.id, details];
  }))]
    .filter(([, detail]) => Boolean(detail))
    .map(([id, detail]) => `${id} · ${detail}`);

  return (
    <div className="grid gap-3">
      <div aria-label="价格概览" className="grid gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-foreground">{fixed ? "固定单价 · USD" : "参考单价 · USD / 1M tokens"}</span>
          {priceModel ? <Chip color="accent" variant="soft"><Chip.Label>{priceModel}</Chip.Label></Chip> : null}
        </div>
        {expression && !requestDependent ? (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 @min-[540px]:grid-cols-4">
            {rates.map((item) => {
              let rate = 0;
              try {
                rate = evaluateBillingExpression(expression, item.usage, now);
              } catch {
                return (
                  <div className="min-w-0" key={item.key}>
                    <dt className="text-muted">{item.label}</dt>
                    <dd className="m-0 truncate font-mono tabular-nums text-danger">不可计算</dd>
                  </div>
                );
              }
              return (
                <div className="min-w-0" key={item.key}>
                  <dt className="text-muted">{item.label}</dt>
                  <dd className="m-0 truncate font-mono tabular-nums text-foreground">{formatUSD(rate)}</dd>
                </div>
              );
            })}
          </dl>
        ) : (
          <p className="m-0 text-muted">
            {requestDependent
              ? "单价依赖请求参数或请求头，需结合具体调用上下文计算。"
              : mapping?.priceModel === ORIGINAL_PRICE_MODEL
              ? "保留每条上游调用的费用记录。"
              : priceModel ? "该模型没有可用的价格表达式，费用概览会使用上游记录。" : "找不到匹配的官方价格，费用概览会使用上游记录。"}
          </p>
        )}
        <p className="m-0 pt-2 font-medium tabular-nums text-foreground">{estimated}</p>
      </div>
      {metadata.map((detail) => (
        <p className="m-0 line-clamp-2 break-words text-xs leading-5 text-muted" key={detail}>
          {detail}
        </p>
      ))}
    </div>
  );
}

function PriceSourceCard({
  priceConfig,
  priceUrl,
  loading,
  priceError,
  catalogError,
  onReload,
}: Pick<ModelConfigProps, "priceConfig" | "priceUrl" | "loading" | "priceError" | "catalogError" | "onReload">): JSX.Element {
  const [draftUrl, setDraftUrl] = useState(priceUrl);
  const [error, setError] = useState("");
  useEffect(() => setDraftUrl(priceUrl), [priceUrl]);
  const expressions = billingExpressions(priceConfig);
  const summary = `${Object.keys(expressions).length.toLocaleString("zh-CN")} 个官方价格模型 · ${catalogError ? `模型目录载入失败：${catalogError}` : "目录已就绪"}`;
  const reload = (): void => {
    const value = draftUrl.trim() || priceUrl;
    try {
      if (new URL(value).protocol !== "https:") throw new Error();
    } catch {
      setError("请输入有效的 HTTPS 价格接口地址。");
      return;
    }
    setError("");
    setDraftUrl(value);
    onReload(value);
  };
  return (
    <Card variant="transparent">
      <Card.Header>
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <Card.Title>模型目录与价格</Card.Title>
            <Card.Description>
              模型清单和 New API 计价表达式会一起用于归并和费用估算。
            </Card.Description>
          </div>
          <Button
            aria-label="重新读取价格和模型目录"
            isDisabled={loading}
            isIconOnly
            onPress={reload}
            variant="secondary"
          >
            {loading
              ? <Spinner color="current" size="sm" />
              : <RefreshCw aria-hidden="true" />}
          </Button>
        </div>
      </Card.Header>
      <Card.Content>
        <div className="grid min-w-0 gap-3">
          <TextField fullWidth isInvalid={Boolean(error)} name="model-price-url" type="url">
            <Label>价格接口</Label>
            <Input
              aria-describedby="model-price-source-status"
              aria-label="价格接口"
              fullWidth
              onChange={(event) => setDraftUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  reload();
                }
              }}
              onBlur={(event) => setDraftUrl(event.target.value.trim())}
              placeholder="https://…/ratio_config-v1-base.json"
              value={draftUrl}
            />
            {error ? (
              <Alert id="model-price-source-status" status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>价格接口地址无效</Alert.Title>
                  <Alert.Description aria-live="polite">{error}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : priceError ? (
              <Alert id="model-price-source-status" status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>读取价格接口失败</Alert.Title>
                  <Alert.Description aria-live="polite">{priceError}</Alert.Description>
                </Alert.Content>
              </Alert>
            ) : (
              <Description aria-live="polite" id="model-price-source-status" role="status">
                {summary}
              </Description>
            )}
          </TextField>
          {priceUrl !== draftUrl.trim() ? (
            <Button onPress={reload} variant="tertiary">
              应用价格接口并重新读取
            </Button>
          ) : null}
        </div>
      </Card.Content>
    </Card>
  );
}

function SavedRule({
  mapping,
  catalog,
  priceConfig,
  rawSummary,
  money,
  priceOptions,
  onEdit,
  onDelete,
  onPriceChange,
}: {
  mapping: ModelMapping;
  catalog: ModelCatalogEntry[];
  priceConfig: PriceConfig | null;
  rawSummary: UsageSummary | null;
  money: (usd: number) => string;
  priceOptions: Array<{ id: string; label: string }>;
  onEdit: (mapping: ModelMapping) => void;
  onDelete: (mapping: ModelMapping) => void;
  onPriceChange: (mapping: ModelMapping, selection: string) => void;
}): JSX.Element {
  const { contains } = useFilter({ sensitivity: "base" });
  const manualPrice = mapping.priceModel && mapping.priceModel !== ORIGINAL_PRICE_MODEL ? mapping.priceModel : "";
  const selection = mapping.priceModel === ORIGINAL_PRICE_MODEL ? ORIGINAL_PRICE_MODEL : manualPrice || AUTO_PRICE_MODEL;
  const automaticPrice = resolvePriceModel(mapping.name, mapping.ids, priceConfig, catalog);
  const automaticLabel = automaticPrice
    ? `自动匹配 · ${priceLabel(findCatalogModel(catalog, automaticPrice), automaticPrice)}`
    : "自动匹配 · 暂无价格";
  const options = [
    { id: AUTO_PRICE_MODEL, label: automaticLabel },
    { id: ORIGINAL_PRICE_MODEL, label: "保留上游原始费用" },
    ...priceOptions,
  ];
  const visibleOptions = selection && !options.some((option) => option.id === selection)
    ? [...options, { id: selection, label: `已指定但价格接口中不存在 · ${selection}` }]
    : options;
  const selected = visibleOptions.find((option) => option.id === selection) || options[0];

  return (
    <Card variant="transparent">
      <Card.Header>
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <Card.Title><span className="break-words">{mapping.name}</span></Card.Title>
            <Card.Description>{mapping.ids.length} 个上游模型 ID</Card.Description>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              aria-label={`编辑 ${mapping.name}`}
              isIconOnly
              onPress={() => onEdit(mapping)}
              variant="tertiary"
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              aria-label={`删除 ${mapping.name}`}
              isIconOnly
              onPress={() => onDelete(mapping)}
              variant="danger"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Card.Header>
      <Card.Content>
        <div className="grid gap-3">
          <TagGroup
            aria-label={`${mapping.name} 上游模型 ID`}
            onRemove={(keys) => {
              const removed = new Set([...keys].map(String));
              const remaining = mapping.ids.filter((id) => !removed.has(id));
              if (remaining.length) onPriceChange({ ...mapping, ids: remaining }, selection);
              else onDelete(mapping);
            }}
            selectionMode="none"
            size="sm"
            variant="surface"
          >
            <TagGroup.List items={mapping.ids.map((id) => ({ id }))}>
              {(item) => (
                <Tag key={item.id} id={item.id} textValue={item.id}>
                  <span className="block max-w-[min(65cqi,18rem)] truncate" title={item.id}>{item.id}</span>
                  <Tag.RemoveButton aria-label={`移除模型 ID ${item.id}`} />
                </Tag>
              )}
            </TagGroup.List>
          </TagGroup>
          <Autocomplete
            aria-label={`官方计价模型 ${mapping.name}`}
            data-testid="price-model"
            fullWidth
            onChange={(key) => {
              if (key !== null) onPriceChange(mapping, String(key));
            }}
            selectionMode="single"
            value={selection}
            variant="secondary"
          >
            <Label>计价方式</Label>
            <Autocomplete.Trigger>
              <Autocomplete.Value><span className="block min-w-0 max-w-48 truncate" title={selected.label}>{selected.label}</span></Autocomplete.Value>
              <Autocomplete.Indicator />
            </Autocomplete.Trigger>
            <Autocomplete.Popover>
              <Autocomplete.Filter filter={contains}>
                <SearchField autoFocus aria-label="搜索官方计价模型" variant="secondary">
                  <SearchField.Group>
                    <SearchField.SearchIcon />
                    <SearchField.Input placeholder="搜索官方价格模型…" />
                    <SearchField.ClearButton />
                  </SearchField.Group>
                </SearchField>
                <ListBox aria-label="官方计价模型搜索结果" renderEmptyState={() => <EmptyState>没有匹配的官方价格模型。</EmptyState>}>
                  {visibleOptions.map((option) => (
                    <ListBox.Item key={option.id} id={option.id} textValue={option.label}>
                      <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={option.label}>{option.label}</span>
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  ))}
                </ListBox>
              </Autocomplete.Filter>
            </Autocomplete.Popover>
          </Autocomplete>
          <UsagePriceSummary
            catalog={catalog}
            ids={mapping.ids}
            mapping={mapping}
            money={money}
            name={mapping.name}
            priceConfig={priceConfig}
            rawSummary={rawSummary}
          />
        </div>
      </Card.Content>
    </Card>
  );
}

export default function ModelConfig({
  catalog,
  priceConfig,
  priceUrl,
  loading,
  priceError,
  catalogError,
  rawSummary,
  mappings,
  onMappingsChange,
  onReload,
  money,
}: ModelConfigProps): JSX.Element {
  const { contains } = useFilter({ sensitivity: "base" });
  const [draft, setDraft] = useState<ActiveDraft>({
    name: "",
    ids: [],
    mode: "automatic",
    priceModel: "",
    originalName: "",
  });
  const choices = useMemo(() => createModelChoices(catalog, rawSummary?.modelUsage || []), [catalog, rawSummary?.modelUsage]);
  const expressions = useMemo(() => billingExpressions(priceConfig), [priceConfig]);
  const priceOptions = useMemo(() => Object.keys(expressions)
    .sort((first, second) => first.localeCompare(second, "zh-CN"))
    .map((id) => {
      const model = findCatalogModel(catalog, id);
      return { id, label: priceLabel(model, id) };
    }), [catalog, expressions]);
  const savedIds = draft.ids.filter((id) => !choices.byId.has(id)).map((id) => ({
    id, detail: "当前区间和模型接口均无此 ID", searchText: id,
  }));
  const modelGroups = [
    { name: "上游供应商", items: choices.upstream },
    { name: "模型接口", items: choices.interfaces },
    { name: "已保存的 ID", items: savedIds },
  ].filter((group) => group.items.length > 0);
  const automaticPrice = resolvePriceModel(draft.name, draft.ids, priceConfig, catalog);
  const draftPriceModel = draft.mode === "manual"
    ? draft.priceModel
    : draft.mode === "automatic"
      ? automaticPrice
      : "";
  const draftPriceSelection = selectionValue(draft.mode, draft.mode === "manual" ? draft.priceModel : automaticPrice);
  const draftPriceOptions = [
    {
      id: AUTO_PRICE_MODEL,
      label: automaticPrice
        ? `自动匹配 · ${priceLabel(findCatalogModel(catalog, automaticPrice), automaticPrice)}`
        : "自动匹配 · 暂无价格",
    },
    { id: ORIGINAL_PRICE_MODEL, label: "保留上游原始费用" },
    ...priceOptions,
  ];
  const visibleDraftPriceOptions = draftPriceSelection && !draftPriceOptions.some((option) => option.id === draftPriceSelection)
    ? [...draftPriceOptions, { id: draftPriceSelection, label: `已指定但价格接口中不存在 · ${draftPriceSelection}` }]
    : draftPriceOptions;
  const selectedDraftPrice = visibleDraftPriceOptions.find((option) => option.id === draftPriceSelection) || draftPriceOptions[0];
  const editingMapping = mappings.find((mapping) => mapping.name.toLocaleLowerCase() === draft.originalName.toLocaleLowerCase());
  const targetMapping = mappings.find((mapping) => mapping.name.toLocaleLowerCase() === draft.name.trim().toLocaleLowerCase());
  const conflictingMappings = mappings.filter((mapping) => {
    if (mapping === editingMapping) return false;
    if (mapping.name.toLocaleLowerCase() === targetMapping?.name.toLocaleLowerCase()) return false;
    return draft.ids.some((id) => mapping.ids.includes(id));
  });
  const conflictingNames = mappings.filter((mapping) =>
    mapping.name.toLocaleLowerCase() === draft.name.trim().toLocaleLowerCase()
    && mapping.name.toLocaleLowerCase() !== draft.originalName.toLocaleLowerCase());
  const conflicts = [...new Map([...conflictingMappings, ...conflictingNames].map((mapping) => [mapping.name, mapping])).values()];
  const draftEstimateMapping: ModelMapping | undefined = draft.ids.length && draft.name.trim()
    ? { name: draft.name.trim(), ids: draft.ids, priceModel: draft.mode === "original" ? ORIGINAL_PRICE_MODEL : draftPriceModel || undefined }
    : undefined;

  const updateSavedRule = (mapping: ModelMapping, next: ModelMapping): void => {
    onMappingsChange(mappings.map((item) => item === mapping || item.name === mapping.name ? next : item));
  };

  const updateDraftModels = (ids: string[]): void => {
    setDraft((current) => {
      const added = choices.byId.get(ids.find((id) => !current.ids.includes(id)) ?? "");
      return {
        ...current,
        name: current.name.trim() || !added ? current.name : inferGroupName(added),
        ids,
      };
    });
  };

  const removeDraftModel = (id: string): void => {
    setDraft((current) => ({ ...current, ids: current.ids.filter((item) => item !== id) }));
  };

  const setDraftPrice = (value: string): void => {
    if (value === ORIGINAL_PRICE_MODEL) {
      setDraft((current) => ({ ...current, mode: "original", priceModel: "" }));
      return;
    }
    if (value === AUTO_PRICE_MODEL) {
      setDraft((current) => ({ ...current, mode: "automatic", priceModel: "" }));
      return;
    }
    setDraft((current) => ({ ...current, mode: "manual", priceModel: value }));
  };

  const saveDraft = (mergeConflicts: boolean): void => {
    const name = draft.name.trim().slice(0, 80);
    if (!name || draft.ids.length === 0 || (conflicts.length > 0 && !mergeConflicts)) return;
    const source = editingMapping;
    const namedTarget = mappings.find((mapping) => mapping.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    const target = namedTarget && namedTarget !== source ? namedTarget : undefined;
    const ids = [...new Set([...(target?.ids || []), ...draft.ids])];
    const priceModel = draft.mode === "original"
      ? ORIGINAL_PRICE_MODEL
      : draft.mode === "manual"
        ? draft.priceModel
        : undefined;
    const next = { name, ids, ...(priceModel ? { priceModel } : {}) } satisfies ModelMapping;
    const conflictIds = new Set(draft.ids);
    const kept = mappings.flatMap((mapping) => {
      if (mapping === source || mapping === target) return [];
      if (!mergeConflicts || !conflicts.some((conflict) => conflict.name === mapping.name)) return [mapping];
      const remaining = mapping.ids.filter((id) => !conflictIds.has(id));
      return remaining.length ? [{ ...mapping, ids: remaining }] : [];
    });
    onMappingsChange([...kept, next].slice(0, 200));
    setDraft({ name: "", ids: [], mode: "automatic", priceModel: "", originalName: "" });
  };

  const startEditing = (mapping: ModelMapping): void => {
    const mode = mappingPriceMode(mapping);
    setDraft({
      name: mapping.name,
      ids: [...mapping.ids],
      mode,
      priceModel: mode === "manual" ? mapping.priceModel || "" : "",
      originalName: mapping.name,
    });
  };

  const cancelEditing = (): void => {
    setDraft({ name: "", ids: [], mode: "automatic", priceModel: "", originalName: "" });
  };

  const handlePriceChange = (mapping: ModelMapping, value: string): void => {
    const nextPriceModel = value === AUTO_PRICE_MODEL
      ? undefined
      : value === ORIGINAL_PRICE_MODEL ? ORIGINAL_PRICE_MODEL : value;
    const base = { ...mapping };
    delete base.priceModel;
    updateSavedRule(mapping, { ...base, ...(nextPriceModel ? { priceModel: nextPriceModel } : {}) });
  };

  return (
    <section id="model-config-root" data-testid="model-config" aria-label="模型归并与价格配置" className="@container flex min-w-0 flex-col gap-4">
      <PriceSourceCard
        catalogError={catalogError}
        loading={loading}
        onReload={onReload}
        priceConfig={priceConfig}
        priceError={priceError}
        priceUrl={priceUrl}
      />

      <Card variant="transparent">
        <Card.Header>
          <Card.Title>
            <span className="break-words">
              {editingMapping ? `编辑「${editingMapping.name}」` : "新建模型归并"}
            </span>
          </Card.Title>
          <Card.Description>
            先选择上游模型 ID，再查看匹配价格并保存归并规则。
          </Card.Description>
        </Card.Header>

        <Card.Content>
          <div className="grid min-w-0 gap-4">
            <TextField fullWidth name="model-group-name">
              <Label>归并显示名称</Label>
              <Input
                aria-label="归并显示名称"
                fullWidth
                maxLength={80}
                onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                placeholder="例如 deepseek-flash"
                value={draft.name}
              />
            </TextField>

            <Autocomplete
              data-testid="model-ids"
              placeholder={modelGroups.length ? "搜索并选择模型 ID…" : "暂无可选模型"}
              fullWidth
              isDisabled={!modelGroups.length}
              onChange={(keys) => updateDraftModels(keys.map(String))}
              selectionMode="multiple"
              value={draft.ids}
              variant="secondary"
            >
              <Label>选择模型 ID</Label>
              <Autocomplete.Trigger>
                <Autocomplete.Value>
                  {({ defaultChildren, isPlaceholder }) => isPlaceholder ? defaultChildren : `已选 ${draft.ids.length} 个模型 ID`}
                </Autocomplete.Value>
                <Autocomplete.ClearButton aria-label="清空所选模型" />
                <Autocomplete.Indicator />
              </Autocomplete.Trigger>
              <Autocomplete.Popover>
                <Autocomplete.Filter filter={contains}>
                  <SearchField autoFocus aria-label="搜索模型目录" variant="secondary">
                    <SearchField.Group>
                      <SearchField.SearchIcon />
                      <SearchField.Input placeholder="搜索模型 ID、供应商或说明…" />
                      <SearchField.ClearButton />
                    </SearchField.Group>
                  </SearchField>
                  <ListBox aria-label="模型目录结果" renderEmptyState={() => <EmptyState>没有匹配的模型。</EmptyState>}>
                    {modelGroups.map((group) => (
                      <ListBox.Section key={group.name}>
                        <Header>{group.name}</Header>
                        {group.items.map((model) => (
                          <ListBox.Item key={model.id} id={model.id} textValue={model.searchText}>
                            <div className="grid min-w-0 flex-1 grid-cols-1">
                              <Label><span className="block min-w-0 truncate" title={model.id}>{model.id}</span></Label>
                              {model.detail && <Description><span className="block min-w-0 truncate" title={model.detail}>{model.detail}</span></Description>}
                            </div>
                            <ListBox.ItemIndicator />
                          </ListBox.Item>
                        ))}
                      </ListBox.Section>
                    ))}
                  </ListBox>
                </Autocomplete.Filter>
              </Autocomplete.Popover>
              <Description>
                {catalogError ? "模型接口暂不可用，仍可选择已记录的上游 ID。" : "同一 ID 的多个供应商会合并统计。"}
              </Description>
            </Autocomplete>

            <div className="grid min-w-0 gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-foreground">待归并的上游 ID</span>
                {draft.ids.length ? (
                  <Chip color="accent" size="sm" variant="soft">
                    <Chip.Label>{draft.ids.length} 个</Chip.Label>
                  </Chip>
                ) : null}
              </div>
              {draft.ids.length ? (
                <TagGroup
                  aria-label="待归并模型 ID"
                  onRemove={(keys) => keys.forEach((key) => removeDraftModel(String(key)))}
                  selectionMode="none"
                  size="sm"
                  variant="surface"
                >
                  <TagGroup.List items={draft.ids.map((id) => ({ id }))}>
                    {(item) => (
                      <Tag key={item.id} id={item.id} textValue={item.id}>
                        <span className="block max-w-[min(65cqi,18rem)] truncate" title={item.id}>{item.id}</span>
                        <Tag.RemoveButton aria-label={`移除模型 ID ${item.id}`} />
                      </Tag>
                    )}
                  </TagGroup.List>
                </TagGroup>
              ) : (
                <p className="m-0 text-sm text-muted">
                  搜索并添加实际使用的上游 ID。添加多个 ID 后会合并统计。
                </p>
              )}
            </div>

            <div className="grid min-w-0 gap-3">
              <Autocomplete
                aria-label="官方计价模型"
                data-testid="price-model"
                fullWidth
                onChange={(key) => { if (key !== null) setDraftPrice(String(key)); }}
                selectionMode="single"
                value={draftPriceSelection}
                variant="secondary"
              >
                <Label>计价方式</Label>
                <Autocomplete.Trigger>
                  <Autocomplete.Value><span className="block min-w-0 max-w-48 truncate" title={selectedDraftPrice.label}>{selectedDraftPrice.label}</span></Autocomplete.Value>
                  <Autocomplete.Indicator />
                </Autocomplete.Trigger>
                <Autocomplete.Popover>
                  <Autocomplete.Filter filter={contains}>
                    <SearchField autoFocus aria-label="搜索官方计价模型" variant="secondary">
                      <SearchField.Group>
                        <SearchField.SearchIcon />
                        <SearchField.Input placeholder="搜索官方价格模型…" />
                        <SearchField.ClearButton />
                      </SearchField.Group>
                    </SearchField>
                    <ListBox aria-label="官方计价模型搜索结果" renderEmptyState={() => <EmptyState>没有匹配的官方价格模型。</EmptyState>}>
                      {visibleDraftPriceOptions.map((option) => (
                        <ListBox.Item key={option.id} id={option.id} textValue={option.label}>
                          <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={option.label}>{option.label}</span>
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Autocomplete.Filter>
                </Autocomplete.Popover>
              </Autocomplete>
              {draft.mode === "original" ? (
                <Alert status="success">
                  <Alert.Indicator />
                  <Alert.Content>
                    <Alert.Description>保留供应商上报费用，名称、Token 和调用次数仍会归并。</Alert.Description>
                  </Alert.Content>
                </Alert>
              ) : null}
              <UsagePriceSummary
                catalog={catalog}
                ids={draft.ids}
                mapping={draftEstimateMapping}
                money={money}
                name={draft.name}
                priceConfig={priceConfig}
                rawSummary={rawSummary}
              />
            </div>

          {conflicts.length ? (
            <Alert status="warning">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>
                  {conflicts.some((mapping) => conflictingNames.some((item) => item.name === mapping.name))
                    ? `「${draft.name.trim()}」已被其他规则使用。合并后保留当前显示名称和计价方式。`
                    : `这些 ID 已归到 ${conflicts.map((mapping) => `「${mapping.name}」`).join("、")}。`}
                </Alert.Title>
                <Alert.Description>
                  合并会把当前选择的冲突 ID 移到「{draft.name.trim() || "新规则"}」，原规则移除这些 ID。
                </Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}

          <div className="grid min-w-0 grid-cols-1 gap-2 @min-[430px]:grid-cols-2">
            {conflicts.length ? (
              <Button
                fullWidth
                isDisabled={!draft.name.trim() || draft.ids.length === 0}
                onPress={() => saveDraft(true)}
                variant="primary"
              >
                合并冲突并保存
              </Button>
            ) : (
              <Button
                fullWidth
                isDisabled={!draft.name.trim() || draft.ids.length === 0}
                onPress={() => saveDraft(false)}
                variant="primary"
              >
                {editingMapping ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
                {editingMapping ? "保存规则" : "添加归并规则"}
              </Button>
            )}
            {editingMapping || draft.name || draft.ids.length ? (
              <Button
                fullWidth
                onPress={cancelEditing}
                variant="tertiary"
              >
                取消编辑
              </Button>
            ) : null}
          </div>
          </div>
        </Card.Content>
      </Card>

      <section aria-labelledby="saved-model-heading" className="grid min-w-0 gap-3">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <h3 className="m-0 text-sm font-semibold text-foreground" id="saved-model-heading">已保存的模型归并</h3>
          <span aria-live="polite" className="text-xs text-muted">{mappings.length} 条规则</span>
        </div>
        {mappings.length ? (
          <ul aria-label="已保存的模型归并规则" className="m-0 grid min-w-0 list-none gap-3 p-0">
            {mappings.map((mapping) => (
              <li className="min-w-0" key={mapping.name.toLocaleLowerCase()}>
                <SavedRule
                  catalog={catalog}
                  mapping={mapping}
                  money={money}
                  onDelete={(item) => onMappingsChange(mappings.filter((candidate) => candidate.name !== item.name))}
                  onEdit={startEditing}
                  onPriceChange={handlePriceChange}
                  priceConfig={priceConfig}
                  priceOptions={priceOptions}
                  rawSummary={rawSummary}
                />
              </li>
            ))}
          </ul>
        ) : (
          <Card variant="transparent">
            <Card.Header>
              <Card.Title>还没有模型归并规则</Card.Title>
              <Card.Description>选择几个供应商的同系列 ID，即可统一查看费用。</Card.Description>
            </Card.Header>
          </Card>
        )}
      </section>
    </section>
  );
}
