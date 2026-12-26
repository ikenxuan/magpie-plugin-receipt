import { useEffect, useMemo, useState, type JSX } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  Button,
  Card,
  Chip,
  ComboBox,
  Description,
  EmptyState,
  Input,
  Label,
  ListBox,
  ListLayout,
  Separator,
  TextField,
  Virtualizer,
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

type ModelChoice = ModelCatalogEntry & {
  vendorLabel: string;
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

function inferGroupName(model: ModelCatalogEntry): string {
  return normalizeFamily(model.id)
    || normalizeFamily(model.name)
    || normalizeFamily(model.vendor)
    || model.vendor.trim().toLocaleLowerCase()
    || model.id.split(/[/:]/, 1)[0]?.trim().toLocaleLowerCase()
    || model.name.trim();
}

function createModelChoices(catalog: ModelCatalogEntry[]): ModelChoice[] {
  const entries = new Map<string, ModelChoice>();

  for (const model of catalog) {
    if (!model.id?.trim()) continue;
    const existing = entries.get(model.id);
    const merged = existing
      ? {
          ...existing,
          ...model,
          observed: existing.observed || model.observed,
          description: model.description || existing.description,
          vendor: model.vendor || existing.vendor,
          vendorInfo: model.vendorInfo || existing.vendorInfo,
          tags: [...new Set([...(existing.tags || []), ...(model.tags || [])])],
        }
      : { ...model };
    const vendorLabel = [merged.vendor, merged.vendorInfo?.description]
      .map((value) => value?.trim())
      .filter(Boolean)
      .join(" · ") || "其他供应商";
    entries.set(model.id, {
      ...merged,
      vendorLabel,
      searchText: [merged.id, merged.name, merged.vendor, merged.description, ...merged.tags]
        .join(" ")
        .toLocaleLowerCase(),
    });
  }

  return [...entries.values()].sort((first, second) => {
    const observed = Number(Boolean(second.observed)) - Number(Boolean(first.observed));
    return observed || first.vendor.localeCompare(second.vendor, "zh-CN") || first.id.localeCompare(second.id, "zh-CN");
  });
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

function ModelIdTags({
  ids,
  label,
  onRemove,
}: {
  ids: string[];
  label: string;
  onRemove: (id: string) => void;
}): JSX.Element {
  return (
    <div aria-label={label} className="flex min-w-0 flex-wrap gap-2" role="list">
      {ids.map((id) => (
        <Chip
          className="max-w-full gap-1.5 border border-accent/20 bg-accent-soft px-2 text-accent-soft-foreground"
          key={id}
          role="listitem"
          variant="soft"
        >
          <Chip.Label className="min-w-0 break-all font-mono text-xs" title={id}>
            {id}
          </Chip.Label>
          <Button
            aria-label={`移除模型 ID ${id}`}
            className="-me-1 size-7 min-h-7 shrink-0 rounded-full px-0"
            isIconOnly
            onPress={() => onRemove(id)}
            variant="tertiary"
          >
            <X aria-hidden="true" className="size-3.5" />
          </Button>
        </Chip>
      ))}
    </div>
  );
}

function ModelDirectoryPicker({
  choices,
  selectedIds,
  catalogError,
  onAdd,
}: {
  choices: ModelChoice[];
  selectedIds: string[];
  catalogError: string;
  onAdd: (model: ModelCatalogEntry) => void;
}): JSX.Element {
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const results = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return choices.filter((model) => !selectedIds.includes(model.id) && (!needle || model.searchText.includes(needle)));
  }, [choices, query, selectedIds]);

  return (
    <ComboBox
      allowsEmptyCollection
      aria-label="搜索模型目录"
      className="grid min-w-0 gap-1.5"
      inputValue={query}
      isDisabled={choices.length === 0}
      menuTrigger="focus"
      onInputChange={setQuery}
      onSelectionChange={(key) => {
        const model = choices.find((item) => item.id === String(key));
        if (model) onAdd(model);
        setSelectedKey(null);
        setQuery("");
      }}
      selectedKey={selectedKey}
    >
      <Label className="text-xs font-medium text-foreground">选择模型 ID</Label>
      <ComboBox.InputGroup className="relative min-w-0">
        <Input
          aria-label="搜索模型目录"
          className="h-11 min-h-11 w-full rounded-xl pe-10"
          placeholder={choices.length ? "搜索模型 ID、厂商或说明…" : catalogError || "正在载入模型目录…"}
        />
        <ComboBox.Trigger
          aria-label="显示模型目录"
          className="absolute end-1 top-1/2 size-9 min-h-9 -translate-y-1/2 rounded-lg px-0 text-muted"
        >
          <ChevronDown aria-hidden="true" className="size-4" />
        </ComboBox.Trigger>
      </ComboBox.InputGroup>
      <ComboBox.Popover className="w-[var(--trigger-width)] max-w-[min(94vw,38rem)] overflow-hidden rounded-xl border border-default bg-surface shadow-overlay">
        {results.length ? (
          <Virtualizer layout={ListLayout} layoutOptions={{ rowHeight: 68 }}>
            <ListBox
              aria-label="模型目录结果"
              className="max-h-72 overflow-y-auto p-1"
              items={results}
              renderEmptyState={() => <EmptyState>没有匹配的模型。</EmptyState>}
            >
              {(model) => (
                <ListBox.Item
                  className="min-w-0 rounded-lg py-2"
                  id={model.id}
                  textValue={`${model.vendorLabel} ${model.id} ${model.description}`}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-mono text-xs font-medium text-foreground" title={model.id}>
                      {model.id}
                    </span>
                    <span className="truncate text-xs text-muted">
                      {model.observed ? "当前使用 · " : "模型目录 · "}{model.vendorLabel}
                      {model.description ? ` · ${model.description}` : ""}
                    </span>
                  </div>
                  {model.observed ? (
                    <Chip className="ms-auto shrink-0" color="success" size="sm" variant="soft">
                      <Chip.Label>使用中</Chip.Label>
                    </Chip>
                  ) : null}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              )}
            </ListBox>
          </Virtualizer>
        ) : (
          <EmptyState className="p-4 text-sm text-muted">
            {query ? "没有找到匹配的模型。" : "所选模型 ID 均已添加。"}
          </EmptyState>
        )}
      </ComboBox.Popover>
      <Description className="text-xs leading-5 text-muted">
        目录同时包含当前上游用量和官方模型 ID；点击模型后会添加到下面的标签。
      </Description>
    </ComboBox>
  );
}

function SearchablePricePicker({
  label,
  ariaLabel,
  selection,
  options,
  automaticOption,
  onChange,
}: {
  label: string;
  ariaLabel: string;
  selection: string;
  options: Array<{ id: string; label: string }>;
  automaticOption: { id: string; label: string };
  onChange: (id: string) => void;
}): JSX.Element {
  const [query, setQuery] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const allOptions = useMemo(() => [...new Map([
    [automaticOption.id, automaticOption],
    ...options.map((option) => [option.id, option] as const),
  ]).values()], [automaticOption, options]);
  const visibleOptions = useMemo(() => selection && !allOptions.some((option) => option.id === selection)
    ? [...allOptions, { id: selection, label: `已指定但价格接口中不存在 · ${selection}` }]
    : allOptions, [allOptions, selection]);
  const results = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return visibleOptions.filter((option) => !needle || `${option.id} ${option.label}`.toLocaleLowerCase().includes(needle));
  }, [visibleOptions, query]);
  const selected = visibleOptions.find((option) => option.id === selection)
    || (selection ? { id: selection, label: `已指定价格模型 · ${selection}` } : automaticOption);

  return (
    <ComboBox
      allowsEmptyCollection
      aria-label={ariaLabel}
      className="grid min-w-0 gap-1.5"
      inputValue={isEditing ? query : selected?.label || ""}
      menuTrigger="focus"
      onInputChange={setQuery}
      onSelectionChange={(key) => {
        if (key === null) return;
        const value = String(key);
        onChange(value);
        setQuery("");
        setIsEditing(false);
      }}
      selectedKey={selection}
    >
      <Label className="text-xs font-medium text-foreground">
        {label}
      </Label>
      <ComboBox.InputGroup className="relative min-w-0">
        <Input
          aria-label={ariaLabel}
          className="h-11 min-h-11 w-full rounded-xl pe-10"
          onFocus={() => {
            setQuery("");
            setIsEditing(true);
          }}
          onBlur={() => {
            setQuery("");
            setIsEditing(false);
          }}
          placeholder="搜索官方价格…"
        />
        <ComboBox.Trigger
          aria-label={`搜索${label}`}
          className="absolute end-1 top-1/2 size-9 min-h-9 -translate-y-1/2 rounded-lg px-0 text-muted"
        >
          <Search aria-hidden="true" className="size-4" />
        </ComboBox.Trigger>
      </ComboBox.InputGroup>
      <ComboBox.Popover className="w-[var(--trigger-width)] max-w-[min(94vw,38rem)] overflow-hidden rounded-xl border border-default bg-surface shadow-overlay">
        <Virtualizer layout={ListLayout} layoutOptions={{ rowHeight: 56 }}>
          <ListBox
            aria-label={`${label}搜索结果`}
            className="max-h-64 overflow-y-auto p-1"
            items={results}
            renderEmptyState={() => <EmptyState>没有匹配的官方价格模型。</EmptyState>}
          >
            {(option) => (
              <ListBox.Item className="rounded-lg py-2" id={option.id} textValue={option.label}>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground" title={option.label}>
                  {option.label}
                </span>
                {option.id === selection ? <Check aria-hidden="true" className="size-4 shrink-0 text-accent" /> : null}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            )}
          </ListBox>
        </Virtualizer>
      </ComboBox.Popover>
    </ComboBox>
  );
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
        <p className="m-0 border-t border-separator pt-2 font-medium tabular-nums text-foreground">{estimated}</p>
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
  const summary = priceError
    ? `价格载入失败：${priceError}`
    : `${Object.keys(expressions).length.toLocaleString("zh-CN")} 个官方价格模型 · ${catalogError ? `模型目录载入失败：${catalogError}` : "目录已就绪"}`;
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
    <Card className="min-w-0 border border-separator bg-surface">
      <Card.Content className="grid gap-3">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <Card.Title className="text-sm font-semibold">模型目录与价格</Card.Title>
            <Card.Description className="text-xs leading-5">
              模型清单和 New API 计价表达式会一起用于归并和费用估算。
            </Card.Description>
          </div>
          <Button
            aria-label="重新读取价格和模型目录"
            className="size-11 min-h-11 shrink-0 rounded-xl px-0"
            isDisabled={loading}
            onPress={reload}
            variant="secondary"
          >
            {loading
              ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              : <RefreshCw aria-hidden="true" className="size-4" />}
          </Button>
        </div>
        <TextField
          className="grid min-w-0 gap-1.5"
          isInvalid={Boolean(error)}
          name="model-price-url"
          type="url"
        >
          <Label className="text-xs font-medium text-foreground">价格接口</Label>
          <Input
            aria-describedby="model-price-source-status"
            aria-label="价格接口"
            className="h-11 min-h-11 w-full rounded-xl"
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
          <Description
            aria-live="polite"
            className={`break-words text-xs leading-5 ${error || priceError ? "text-danger" : "text-muted"}`}
            id="model-price-source-status"
            role={error || priceError ? "alert" : "status"}
          >
            {error || summary}
          </Description>
          {priceUrl !== draftUrl.trim() ? (
            <Button
              className="h-10 min-h-10 justify-self-start rounded-xl px-3"
              onPress={reload}
              variant="tertiary"
            >
              应用价格接口并重新读取
            </Button>
          ) : null}
        </TextField>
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
  const manualPrice = mapping.priceModel && mapping.priceModel !== ORIGINAL_PRICE_MODEL ? mapping.priceModel : "";
  const selection = mapping.priceModel === ORIGINAL_PRICE_MODEL ? ORIGINAL_PRICE_MODEL : manualPrice || AUTO_PRICE_MODEL;
  const automaticPrice = resolvePriceModel(mapping.name, mapping.ids, priceConfig, catalog);
  const automaticLabel = automaticPrice
    ? `自动匹配 · ${priceLabel(findCatalogModel(catalog, automaticPrice), automaticPrice)}`
    : "自动匹配 · 暂无价格";

  return (
    <Card className="min-w-0 border border-separator bg-surface">
      <Card.Content className="grid gap-3">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <Card.Title className="break-words text-sm font-semibold">{mapping.name}</Card.Title>
            <Card.Description className="text-xs text-muted">{mapping.ids.length} 个上游模型 ID</Card.Description>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              aria-label={`编辑 ${mapping.name}`}
              className="size-11 min-h-11 rounded-xl px-0"
              onPress={() => onEdit(mapping)}
              variant="tertiary"
            >
              <Pencil aria-hidden="true" className="size-4" />
            </Button>
            <Button
              aria-label={`删除 ${mapping.name}`}
              className="size-11 min-h-11 rounded-xl px-0 text-danger"
              onPress={() => onDelete(mapping)}
              variant="tertiary"
            >
              <Trash2 aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
        <ModelIdTags
          ids={mapping.ids}
          label={`${mapping.name} 上游模型 ID`}
          onRemove={(id) => {
            const remaining = mapping.ids.filter((item) => item !== id);
            if (remaining.length) onPriceChange({ ...mapping, ids: remaining }, selection);
            else onDelete(mapping);
          }}
        />
        <Separator variant="secondary" />
        <SearchablePricePicker
          ariaLabel={`官方计价模型 ${mapping.name}`}
          automaticOption={{ id: AUTO_PRICE_MODEL, label: automaticLabel }}
          label="计价方式"
          onChange={(value) => onPriceChange(mapping, value)}
          options={[{ id: ORIGINAL_PRICE_MODEL, label: "保留上游原始费用" }, ...priceOptions]}
          selection={selection}
        />
        <UsagePriceSummary
          catalog={catalog}
          ids={mapping.ids}
          mapping={mapping}
          money={money}
          name={mapping.name}
          priceConfig={priceConfig}
          rawSummary={rawSummary}
        />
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
  const [draft, setDraft] = useState<ActiveDraft>({
    name: "",
    ids: [],
    mode: "automatic",
    priceModel: "",
    originalName: "",
  });
  const choices = useMemo(() => createModelChoices(catalog), [catalog]);
  const expressions = useMemo(() => billingExpressions(priceConfig), [priceConfig]);
  const priceOptions = useMemo(() => Object.keys(expressions)
    .sort((first, second) => first.localeCompare(second, "zh-CN"))
    .map((id) => {
      const model = findCatalogModel(catalog, id);
      return { id, label: priceLabel(model, id) };
    }), [catalog, expressions]);
  const automaticPrice = resolvePriceModel(draft.name, draft.ids, priceConfig, catalog);
  const draftPriceModel = draft.mode === "manual"
    ? draft.priceModel
    : draft.mode === "automatic"
      ? automaticPrice
      : "";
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

  const addModel = (model: ModelCatalogEntry): void => {
    setDraft((current) => ({
      ...current,
      name: current.name.trim() ? current.name : inferGroupName(model),
      ids: current.ids.includes(model.id) ? current.ids : [...current.ids, model.id],
    }));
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

      <Card className="min-w-0 border border-separator bg-surface">
        <Card.Content className="flex min-w-0 flex-col gap-4">
          <div className="grid gap-1">
            <Card.Title className="text-sm font-semibold">
              {editingMapping ? `编辑「${editingMapping.name}」` : "新建模型归并"}
            </Card.Title>
            <Card.Description className="text-xs leading-5">
              先选择上游模型 ID，再查看匹配价格并保存归并规则。
            </Card.Description>
          </div>

          <TextField className="grid min-w-0 gap-1.5" name="model-group-name">
            <Label className="text-xs font-medium text-foreground">归并显示名称</Label>
            <Input
              aria-label="归并显示名称"
              className="h-11 min-h-11 w-full rounded-xl"
              maxLength={80}
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              placeholder="例如 deepseek-flash"
              value={draft.name}
            />
          </TextField>

          <ModelDirectoryPicker
            catalogError={catalogError}
            choices={choices}
            onAdd={addModel}
            selectedIds={draft.ids}
          />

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
              <ModelIdTags ids={draft.ids} label="待归并模型 ID" onRemove={removeDraftModel} />
            ) : (
              <p className="m-0 rounded-xl border border-dashed border-separator px-3 py-3 text-xs leading-5 text-muted">
                搜索并添加实际使用的上游 ID。添加多个 ID 后会合并统计。
              </p>
            )}
          </div>

          <div className="grid min-w-0 gap-3">
            <SearchablePricePicker
              ariaLabel="官方计价模型"
              automaticOption={{
                id: AUTO_PRICE_MODEL,
                label: automaticPrice
                  ? `自动匹配 · ${priceLabel(findCatalogModel(catalog, automaticPrice), automaticPrice)}`
                  : "自动匹配 · 暂无价格",
              }}
              label="计价方式"
              onChange={setDraftPrice}
              options={[{ id: ORIGINAL_PRICE_MODEL, label: "保留上游原始费用" }, ...priceOptions]}
              selection={selectionValue(draft.mode, draft.mode === "manual" ? draft.priceModel : automaticPrice)}
            />
            {draft.mode === "original" ? (
              <div className="flex items-start gap-2 rounded-xl border border-default bg-surface-secondary p-3 text-xs leading-5 text-foreground">
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
                <p className="m-0">保留供应商上报费用，名称、Token 和调用次数仍会归并。</p>
              </div>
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
            <div className="grid gap-2 rounded-xl border border-warning/25 bg-warning-soft p-3 text-xs leading-5 text-warning-soft-foreground">
              <p className="m-0 flex items-start gap-2 font-medium">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {conflicts.some((mapping) => conflictingNames.some((item) => item.name === mapping.name))
                  ? `「${draft.name.trim()}」已被其他规则使用。合并后保留当前显示名称和计价方式。`
                  : `这些 ID 已归到 ${conflicts.map((mapping) => `「${mapping.name}」`).join("、")}。`}
              </p>
              <p className="m-0">合并会把当前选择的冲突 ID 移到「{draft.name.trim() || "新规则"}」，原规则移除这些 ID。</p>
            </div>
          ) : null}

          <div className="flex min-w-0 flex-col gap-2 @min-[430px]:flex-row">
            {conflicts.length ? (
              <Button
                className="h-11 min-h-11 w-full flex-1 rounded-xl px-3 text-xs @min-[430px]:w-auto"
                isDisabled={!draft.name.trim() || draft.ids.length === 0}
                onPress={() => saveDraft(true)}
                variant="primary"
              >
                合并冲突并保存
              </Button>
            ) : (
              <Button
                className="h-11 min-h-11 w-full flex-1 rounded-xl @min-[430px]:w-auto"
                isDisabled={!draft.name.trim() || draft.ids.length === 0}
                onPress={() => saveDraft(false)}
                variant="primary"
              >
                {editingMapping ? <Check aria-hidden="true" className="size-4" /> : <Plus aria-hidden="true" className="size-4" />}
                {editingMapping ? "保存规则" : "添加归并规则"}
              </Button>
            )}
            {editingMapping || draft.name || draft.ids.length ? (
              <Button
                className="h-11 min-h-11 w-full rounded-xl px-3 @min-[430px]:w-auto"
                onPress={cancelEditing}
                variant="tertiary"
              >
                取消编辑
              </Button>
            ) : null}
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
          <div className="rounded-2xl border border-dashed border-separator bg-surface p-4">
            <p className="m-0 text-sm font-medium text-foreground">还没有模型归并规则</p>
            <p className="mb-0 mt-1 text-xs leading-5 text-muted">选择几个供应商的同系列 ID，即可统一查看费用。</p>
          </div>
        )}
      </section>
    </section>
  );
}
