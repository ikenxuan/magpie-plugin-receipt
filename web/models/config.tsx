import { useMemo, useState, type JSX } from "react";
import {
  Accordion, Alert, Button, Card, Chip, Description, EmptyState, Input, Label,
  Spinner, Tag, TagGroup, TextField, Tooltip,
} from "@heroui/react";
import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { TrashIcon } from "@phosphor-icons/react/dist/csr/Trash";
import {
  ORIGINAL_PRICE_MODEL, estimateModelCost, evaluateBillingExpression, findCatalogModel,
  resolvePriceModel, type BillingUsage, type ModelCatalogEntry, type ModelMapping,
  type PriceConfig, type UsageSummary,
} from "../domain/core.ts";
import { CatalogBrandIcon, catalogBrandTint, resolveCatalogBrand } from "./brands.ts";
import { endpoints } from "../platform/runtime.ts";
import { createDirectory, ModelIdPicker, PricePicker, type ModelDirectory } from "./pickers.tsx";

export type ModelConfigProps = {
  catalog: ModelCatalogEntry[];
  priceConfig: PriceConfig | null;
  loading: boolean;
  priceError: string;
  catalogError: string;
  rawSummary: UsageSummary | null;
  mappings: ModelMapping[];
  onMappingsChange: (mappings: ModelMapping[]) => void;
  onReload: () => void;
  money: (usd: number) => string;
};

const sources = [
  { url: endpoints.vendors, title: "供应商目录", detail: "识别供应商名称和图标，用于计价分组。" },
  { url: endpoints.models, title: "模型目录", detail: "更新模型 ID、说明和所属供应商。" },
  { url: endpoints.prices, title: "价格表", detail: "读取 New API 计价表达式，重算区间费用。" },
];

function PriceSourceCard({ catalog, loading, priceError, catalogError, onReload, count }: ModelConfigProps & { count: number }) {
  return <Card variant="transparent">
    <Card.Header>
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <Card.Title>模型目录与价格</Card.Title>
          <Card.Description aria-live="polite" id="model-price-source-status" role="status">
            {loading ? "正在刷新目录与价格…" : `${catalog.length.toLocaleString("zh-CN")} 个模型 · ${count.toLocaleString("zh-CN")} 个官方价格模型`}
          </Card.Description>
        </div>
        <Tooltip delay={0}>
          <Button aria-label="重新读取价格和模型目录" isDisabled={loading} isIconOnly onPress={onReload} variant="secondary">
            {loading ? <Spinner color="current" size="sm" /> : <ArrowClockwiseIcon aria-hidden="true" weight="fill" />}
          </Button>
          <Tooltip.Content showArrow placement="bottom end">
            <Tooltip.Arrow />
            <div className="grid max-w-xs gap-2.5 px-1 py-1.5">
              <p className="text-sm font-semibold">刷新 BaseLLM 的 3 个数据源</p>
              {sources.map(({ url, title, detail }) => <div key={url} className="grid gap-0.5">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-medium">{title}</span>
                  <code className="text-[11px] text-muted">{url.split("/").at(-1)}</code>
                </div>
                <p className="text-xs leading-5 text-muted">{detail}</p>
              </div>)}
            </div>
          </Tooltip.Content>
        </Tooltip>
      </div>
    </Card.Header>
    {priceError || catalogError ? <Card.Content>
      <Alert status="danger">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>部分数据未能更新</Alert.Title>
          {priceError && <Alert.Description>读取价格接口失败：{priceError}</Alert.Description>}
          {catalogError && <Alert.Description>模型目录载入失败：{catalogError}</Alert.Description>}
        </Alert.Content>
      </Alert>
    </Card.Content> : null}
  </Card>;
}

const usd = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
const billingPreview: Array<{ label: string; usage: BillingUsage }> = [
  { label: "输入 1M", usage: { input: 1_000_000 } },
  { label: "输出 1M", usage: { output: 1_000_000 } },
  { label: "缓存读取 1M", usage: { cacheRead: 1_000_000 } },
  { label: "缓存写入 1M", usage: { cacheWrite: 1_000_000 } },
];

function UsagePriceSummary({ catalog, rawSummary, money, ids, priceModel, expression }: Pick<ModelConfigProps, "catalog" | "rawSummary" | "money"> & {
  ids: string[];
  priceModel: string;
  expression: string;
}): JSX.Element {
  const matches = rawSummary?.models.filter((model) => ids.includes(model.model) || ids.includes(model.name)) || [];
  const recordedCost = matches.reduce((total, model) => total + Math.max(0, model.cost || 0), 0);
  const now = new Date();
  const estimatedCost = expression && !rawSummary?.modelDetailsIncomplete
    ? estimateModelCost(expression, matches, now) : null;
  const fixed = /\bfixed\s*\(/.test(expression);
  const byImage = /\bimage_count\b/.test(expression);
  const requestDependent = /\b(?:param|header)\s*\(/.test(expression);
  const rates = fixed
    ? [{ label: byImage ? "每张图片" : "每次调用", usage: { imageCount: 1 } }]
    : billingPreview;
  const estimated = !matches.length
    ? "当前区间暂无命中调用"
    : estimatedCost !== null
      ? `当前区间估算 ${money(estimatedCost)}${/\b(?:hour|weekday|minute|day|month)\(/.test(expression) ? " · 按当前时段价格" : ""}`
      : `当前区间上游已记录费用 ${money(recordedCost)}${expression ? " · 用量不足或表达式不可用，未重新估算" : ""}`;
  const metadata = new Map<string, string>();
  for (const id of [...ids, priceModel]) {
    if (!id || id === ORIGINAL_PRICE_MODEL) continue;
    const model = findCatalogModel(catalog, id);
    if (!model) continue;
    metadata.set(model.id, [model.id, id === priceModel ? "官方价格模型" : "上游模型", model.vendor,
      model.vendorInfo?.description, model.description, ...model.tags].filter(Boolean).join(" · "));
  }

  return <div className="grid min-w-0 gap-3">
    <div aria-label="价格概览" className="grid min-w-0 gap-2 text-xs">
      {priceModel === ORIGINAL_PRICE_MODEL ? <Description>保留供应商上报费用，名称、Token 和调用次数仍会归并。</Description> : <>
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-foreground">{fixed ? "固定单价 · USD" : "参考单价 · USD / 1M tokens"}</span>
          {priceModel && <Chip color="accent" variant="soft"><Chip.Label>
            <span className="block max-w-[min(65cqi,18rem)] truncate" title={priceModel}>{priceModel}</span>
          </Chip.Label></Chip>}
        </div>
        {expression && !requestDependent ? (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 @min-[540px]:grid-cols-4">
            {rates.map((item) => {
              let amount = "不可计算";
              try {
                const rate = evaluateBillingExpression(expression, item.usage, now);
                if (Number.isFinite(rate)) amount = `USD ${usd.format(Math.max(0, rate))}`;
              } catch {}
              return <div className="min-w-0" key={item.label}>
                <dt className="text-muted">{item.label}</dt>
                <dd className={`m-0 truncate font-mono tabular-nums ${amount === "不可计算" ? "text-danger" : "text-foreground"}`} title={amount}>{amount}</dd>
              </div>;
            })}
          </dl>
        ) : <p className="m-0 text-muted">
          {requestDependent ? "单价依赖请求参数或请求头，需结合具体调用上下文计算。"
            : priceModel ? "该模型没有可用的价格表达式，费用概览会使用上游记录。" : "找不到匹配的官方价格，费用概览会使用上游记录。"}
        </p>}
      </>}
      <p className="m-0 font-medium tabular-nums text-foreground">{estimated}</p>
    </div>
    {[...metadata].map(([id, detail]) => (
      <p className="m-0 line-clamp-2 min-w-0 text-xs leading-5 wrap-anywhere text-muted" key={id} title={detail}>{detail}</p>
    ))}
  </div>;
}

type EditorProps = Pick<ModelConfigProps, "catalog" | "priceConfig" | "catalogError" | "rawSummary" | "money" | "mappings" | "onMappingsChange"> & {
  directory: ModelDirectory;
};

const emptyRule: ModelMapping = { name: "", ids: [] };

function RuleEditor({ directory, source, mappings, onMappingsChange, catalogError, priceConfig, catalog, rawSummary, money }: EditorProps & { source?: ModelMapping }) {
  const [draft, setDraft] = useState(source ?? emptyRule);
  const name = draft.name.trim();
  const selected = new Set(draft.ids);
  const target = mappings.find((item) => item !== source && item.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  const conflicts = mappings.filter((item) => item !== source && (item === target || item.ids.some((id) => selected.has(id))));
  const full = !source && !target && mappings.length >= 200 && !conflicts.some((item) => item.ids.every((id) => selected.has(id)));
  const automaticPrice = useMemo(() => name || draft.ids.length ? resolvePriceModel(name, draft.ids, priceConfig, catalog) : "",
    [name, draft.ids, priceConfig, catalog]);
  const priceModel = draft.priceModel || automaticPrice;

  const save = () => {
    if (!name || !draft.ids.length || full) return;
    const ids = target ? [...new Set([...target.ids, ...draft.ids])] : draft.ids;
    const next: ModelMapping = { name, ids, ...(draft.priceModel ? { priceModel: draft.priceModel } : {}) };
    const updated = mappings.flatMap((item) => {
      if (item === (source ?? target)) return [next];
      if (item === target) return [];
      if (!conflicts.includes(item)) return [item];
      const remaining = item.ids.filter((id) => !selected.has(id));
      return remaining.length ? [{ ...item, ids: remaining }] : [];
    });
    if (!source && !target) updated.push(next);
    onMappingsChange(updated);
    setDraft(source ? next : emptyRule);
  };

  return <div className="@container grid min-w-0 grid-cols-1 gap-4" data-testid={source ? "edit-rule" : "new-rule"}>
    <TextField fullWidth maxLength={80} onChange={(value) => setDraft({ ...draft, name: value })} value={draft.name}>
      <Label>归并显示名称</Label>
      <Input aria-label="归并显示名称" fullWidth placeholder="例如 deepseek-flash" />
    </TextField>
    <ModelIdPicker directory={directory} ids={draft.ids} catalogError={catalogError} onChange={(ids, suggestedName) => {
      setDraft({ ...draft, ids, name: name || !suggestedName ? draft.name : suggestedName.slice(0, 80) });
    }} />
    {draft.ids.length > 0 && <TagGroup
      aria-label={source ? `${source.name} 上游模型 ID` : "待归并模型 ID"}
      onRemove={(keys) => setDraft({ ...draft, ids: draft.ids.filter((id) => !keys.has(id)) })}
      selectionMode="none" size="sm" variant="surface"
    >
      <TagGroup.List items={draft.ids.map((id) => ({ id }))}>
        {({ id }) => <Tag id={id} textValue={id}>
          <span className="block max-w-[min(65cqi,18rem)] truncate" title={id}>{id}</span>
          <Tag.RemoveButton aria-label={`移除模型 ID ${id}`} />
        </Tag>}
      </TagGroup.List>
    </TagGroup>}
    <PricePicker directory={directory} automaticPrice={automaticPrice} priceModel={draft.priceModel}
      onChange={(priceModel) => setDraft({ ...draft, priceModel })} />
    {(draft.ids.length > 0 || priceModel) && <UsagePriceSummary
      catalog={catalog} priceModel={priceModel} expression={directory.prices.get(priceModel)?.expression ?? ""}
      ids={draft.ids} rawSummary={rawSummary} money={money}
    />}
    {conflicts.length > 0 && <Alert status="warning">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{target ? `「${target.name}」已被其他规则使用。` : `这些 ID 已归到 ${conflicts.map((item) => `「${item.name}」`).join("、")}。`}</Alert.Title>
        <Alert.Description>合并会移入冲突的 ID，保留同名规则已有的 ID，并使用当前计价方式。原规则没有剩余 ID 时会移除。</Alert.Description>
      </Alert.Content>
    </Alert>}
    {full && <Description>最多可保存 200 条规则，请先移除不需要的规则。</Description>}
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Button isDisabled={!name || !draft.ids.length || full} onPress={save} variant="primary">
        {source ? <CheckIcon aria-hidden="true" weight="fill" /> : <PlusIcon aria-hidden="true" weight="fill" />}
        {conflicts.length ? "合并冲突并保存" : source ? "保存规则" : "添加归并规则"}
      </Button>
      {(source || draft !== emptyRule) && <Button onPress={() => setDraft(source ?? emptyRule)} variant="tertiary">{source ? "取消编辑" : "清空"}</Button>}
      {source && <div className="ms-auto">
        <Button aria-label={`删除 ${source.name}`} isIconOnly onPress={() => onMappingsChange(mappings.filter((item) => item !== source))} variant="danger-soft">
          <TrashIcon aria-hidden="true" weight="fill" />
        </Button>
      </div>}
    </div>
  </div>;
}

function SavedRule({ mapping, ...props }: EditorProps & { mapping: ModelMapping }) {
  const [visited, setVisited] = useState(false);
  const { name, ids, priceModel } = mapping;
  const brand = props.directory.models.get(ids[0])?.brand ?? resolveCatalogBrand("model", name);
  const pricing = priceModel === ORIGINAL_PRICE_MODEL ? "保留上游原始费用" : priceModel || "自动匹配";
  return <Accordion.Item id={name} onExpandedChange={(expanded) => { if (expanded) setVisited(true); }}>
    <Accordion.Heading>
      <Accordion.Trigger>
        <span aria-hidden="true" className={`me-3 shrink-0 ${catalogBrandTint(brand)}`} data-brand={brand.key}>
          <CatalogBrandIcon brand={brand} size={20} />
        </span>
        <span className="grid min-w-0 flex-1 grid-cols-1 gap-0.5 pe-2">
          <span className="truncate" title={name}>{name}</span>
          <span className="truncate text-xs font-normal text-muted" title={pricing}>{ids.length} 个上游 ID · {pricing}</span>
        </span>
        <Accordion.Indicator />
      </Accordion.Trigger>
    </Accordion.Heading>
    <Accordion.Panel>
      <Accordion.Body>
        {visited && <RuleEditor key={JSON.stringify([ids, priceModel])} source={mapping} {...props} />}
      </Accordion.Body>
    </Accordion.Panel>
  </Accordion.Item>;
}

export default function ModelConfig(props: ModelConfigProps): JSX.Element {
  const { catalog, rawSummary, priceConfig, mappings } = props;
  const directory = useMemo(() => createDirectory(catalog, rawSummary?.modelUsage || [], priceConfig),
    [catalog, rawSummary?.modelUsage, priceConfig]);

  return <section id="model-config-root" data-testid="model-config" aria-label="模型归并与价格配置" className="@container flex min-w-0 flex-col gap-3">
    <PriceSourceCard {...props} count={directory.prices.size} />
    <Card variant="transparent">
      <Card.Header>
        <Card.Title>新建模型归并</Card.Title>
        <Card.Description>选择上游模型 ID，核对匹配的价格后再添加。</Card.Description>
      </Card.Header>
      <Card.Content><RuleEditor directory={directory} {...props} /></Card.Content>
    </Card>
    <section aria-labelledby="saved-model-heading" className="grid min-w-0 grid-cols-1 gap-2">
      <div className="flex min-w-0 items-center justify-between gap-3 px-4">
        <h3 className="m-0 text-sm font-semibold text-foreground" id="saved-model-heading">已保存的模型归并</h3>
        <span aria-live="polite" className="text-xs text-muted">{mappings.length} 条规则</span>
      </div>
      {mappings.length ? mappings.map((mapping) => <Accordion key={mapping.name} aria-label={`模型归并 ${mapping.name}`} hideSeparator variant="surface">
        <SavedRule mapping={mapping} directory={directory} {...props} />
      </Accordion>) : <EmptyState>选择同系列的模型 ID，添加后即可在这里展开编辑。</EmptyState>}
    </section>
  </section>;
}
