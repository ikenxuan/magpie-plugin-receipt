import { useEffect, useMemo, useRef, useState, type JSX } from "react";
import {
  Accordion,
  Alert,
  Button,
  Card,
  Description,
  Disclosure,
  EmptyState,
  Input,
  Label,
  Link,
  Popover,
  Spinner,
  Tag,
  TagGroup,
  TextField,
} from "@heroui/react";
import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { TrashIcon } from "@phosphor-icons/react/dist/csr/Trash";
import {
  ORIGINAL_PRICE_MODEL,
  estimateModelCost,
  evaluateBillingExpression,
  resolvePriceModel,
  type BillingUsage,
  type ModelCatalogEntry,
  type ModelMapping,
  type PriceConfig,
  type UsageSummary,
} from "../domain/core.ts";
import { CatalogBrandIcon, catalogBrandTint, resolveCatalogBrand } from "./brands.ts";
import { endpoints } from "../platform/runtime.ts";
import { createDirectory, ModelIdPicker, PricePicker, type ModelDirectory } from "./pickers.tsx";
import { suggestUpstreamId } from "./suggestions.ts";

export type ModelConfigProps = {
  edits: ReturnType<typeof useModelEdits>;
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

export function useModelEdits() {
  const [drafts, setDrafts] = useState(new Map<string, ModelMapping>());
  return {
    drafts,
    change(key: string, draft?: ModelMapping) {
      setDrafts((current) => {
        const next = new Map(current);
        if (draft) next.set(key, draft);
        else next.delete(key);
        return next;
      });
    },
    reconcile(previous: ModelMapping[], saved: ModelMapping[]) {
      setDrafts((current) => {
        const next = new Map(current);
        for (const mapping of previous) {
          if (!saved.includes(mapping)) next.delete(mapping.name);
        }
        return next;
      });
    },
  };
}

const sources = [
  { url: endpoints.vendors, title: "供应商目录", detail: "识别供应商名称和图标，用于计价分组。" },
  { url: endpoints.models, title: "模型目录", detail: "更新模型 ID、说明和所属供应商。" },
  { url: endpoints.prices, title: "价格表", detail: "读取 New API 计价表达式，重算区间费用。" },
];

function PriceSourceCard({
  catalog,
  loading,
  priceError,
  catalogError,
  onReload,
  count,
}: ModelConfigProps & { count: number }) {
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTrigger = useRef<HTMLButtonElement>(null);
  const sourcesPopover = useRef<HTMLDivElement>(null);
  const clearCloseTimer = () => {
    if (closeTimer.current === null) return;
    clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const keepSourcesOpen = () => {
    clearCloseTimer();
    setSourcesOpen(true);
  };
  const scheduleSourcesClose = () => {
    clearCloseTimer();
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null;
      setSourcesOpen(false);
    }, 350);
  };
  useEffect(() => () => clearCloseTimer(), []);
  useEffect(() => {
    if (!sourcesOpen) return;
    const handlePointerMove = (event: PointerEvent) => {
      const target = event.target;
      const inTrigger = target instanceof Node && refreshTrigger.current?.contains(target);
      const inPopover = target instanceof Node && sourcesPopover.current?.contains(target);
      if (inTrigger || inPopover) {
        clearCloseTimer();
        return;
      }
      scheduleSourcesClose();
    };
    window.addEventListener("pointermove", handlePointerMove);
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, [sourcesOpen]);

  return (
    <Card variant="transparent">
      <Card.Header>
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <Card.Title>模型目录与价格</Card.Title>
            <Card.Description aria-live="polite" id="model-price-source-status" role="status">
              {loading
                ? "正在刷新目录与价格…"
                : `${catalog.length.toLocaleString("zh-CN")} 个模型 · ${count.toLocaleString("zh-CN")} 个官方价格模型`}
            </Card.Description>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Popover
              isOpen={sourcesOpen}
              onOpenChange={(open) => (open ? keepSourcesOpen() : scheduleSourcesClose())}
            >
              <Button
                ref={refreshTrigger}
                aria-label="重新读取价格和模型目录"
                isDisabled={loading}
                isIconOnly
                onPress={onReload}
                onPointerEnter={keepSourcesOpen}
                variant="secondary"
              >
                {loading ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <ArrowClockwiseIcon aria-hidden="true" weight="fill" />
                )}
              </Button>
              <Popover.Content
                ref={sourcesPopover}
                isNonModal
                onPointerEnter={keepSourcesOpen}
                onPointerLeave={scheduleSourcesClose}
                placement="bottom"
              >
                <Popover.Dialog
                  onPointerEnter={keepSourcesOpen}
                  onPointerLeave={scheduleSourcesClose}
                >
                  <Popover.Arrow />
                  <div className="grid gap-2 px-1 py-1.5">
                    <p className="m-0 text-sm font-semibold">刷新目录与官方价格</p>
                    {sources.map(({ url, title, detail }) => (
                      <div key={url} className="grid gap-0.5">
                        <Link href={url} target="_blank" rel="noopener noreferrer">
                          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-sm font-medium">{title}</span>
                            <span className="font-mono text-xs text-muted">
                              {url.slice(url.lastIndexOf("/") + 1)}
                            </span>
                          </span>
                          <Link.Icon />
                        </Link>
                        <p className="m-0 text-xs leading-5 text-muted">{detail}</p>
                      </div>
                    ))}
                  </div>
                </Popover.Dialog>
              </Popover.Content>
            </Popover>
          </div>
        </div>
      </Card.Header>
      {priceError || catalogError ? (
        <Card.Content>
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>部分数据未能更新</Alert.Title>
              {priceError && <Alert.Description>读取价格接口失败：{priceError}</Alert.Description>}
              {catalogError && (
                <Alert.Description>模型目录载入失败：{catalogError}</Alert.Description>
              )}
            </Alert.Content>
          </Alert>
        </Card.Content>
      ) : null}
    </Card>
  );
}

const usd = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });
const billingPreview: Array<{ label: string; usage: BillingUsage }> = [
  { label: "输入", usage: { input: 1_000_000 } },
  { label: "输出", usage: { output: 1_000_000 } },
  { label: "缓存读取", usage: { cacheRead: 1_000_000 } },
  { label: "缓存写入", usage: { cacheWrite: 1_000_000 } },
];

function UsagePriceSummary({
  rawSummary,
  money,
  ids,
  priceModel,
  expression,
}: Pick<ModelConfigProps, "rawSummary" | "money"> & {
  ids: string[];
  priceModel: string;
  expression: string;
}): JSX.Element {
  const matches = rawSummary?.modelUsage.filter((model) => ids.includes(model.model)) || [];
  const recordedCost = matches.reduce((total, model) => total + Math.max(0, model.cost || 0), 0);
  const now = new Date();
  const estimatedCost =
    expression && !rawSummary?.modelDetailsIncomplete
      ? estimateModelCost(expression, matches, now)
      : null;
  const fixed = /\bfixed\s*\(/.test(expression);
  const byImage = /\bimage_count\b/.test(expression);
  const requestDependent = /\b(?:param|header)\s*\(/.test(expression);
  const rates = fixed
    ? [{ label: byImage ? "每张图片" : "每次调用", usage: { imageCount: 1 } }]
    : billingPreview;
  const estimated = !matches.length
    ? "当前区间暂无命中调用"
    : estimatedCost !== null
      ? `当前区间估算 ${money(estimatedCost)}`
      : `上游费用 ${money(recordedCost)}${expression ? " · 无法重新估算" : ""}`;

  return (
    <div aria-label="价格概览" className="grid min-w-0 gap-2 text-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <span className="font-medium tabular-nums text-foreground">{estimated}</span>
        {expression && !requestDependent && (
          <span className="text-muted">{fixed ? "单价 · USD" : "USD / 1M tokens"}</span>
        )}
      </div>
      {priceModel !== ORIGINAL_PRICE_MODEL &&
        (expression && !requestDependent ? (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 @min-[340px]:grid-cols-4">
            {rates.map((item) => {
              let amount = "不可计算";
              try {
                const rate = evaluateBillingExpression(expression, item.usage, now);
                if (Number.isFinite(rate)) amount = usd.format(Math.max(0, rate));
              } catch {}
              return (
                <div className="min-w-0" key={item.label}>
                  <dt className="text-muted">{item.label}</dt>
                  <dd
                    className={`m-0 truncate font-mono tabular-nums ${amount === "不可计算" ? "text-danger" : "text-foreground"}`}
                    title={amount}
                  >
                    {amount}
                  </dd>
                </div>
              );
            })}
          </dl>
        ) : (
          <p className="m-0 text-muted">
            {requestDependent ? "单价依赖请求参数或请求头。" : "未匹配到官方价格，使用上游记录。"}
          </p>
        ))}
    </div>
  );
}

type EditorProps = Pick<
  ModelConfigProps,
  | "edits"
  | "catalog"
  | "priceConfig"
  | "catalogError"
  | "rawSummary"
  | "money"
  | "mappings"
  | "onMappingsChange"
> & {
  directory: ModelDirectory;
};

const emptyRule: ModelMapping = { name: "", ids: [] };

function RuleEditor({
  directory,
  edits,
  source,
  mappings,
  onMappingsChange,
  catalogError,
  priceConfig,
  catalog,
  rawSummary,
  money,
  expanded,
}: EditorProps & { source?: ModelMapping; expanded?: boolean }) {
  const key = source?.name ?? "";
  const draft = edits.drafts.get(key) ?? source ?? emptyRule;
  const setDraft = (value: ModelMapping) =>
    edits.change(key, value === source || value === emptyRule ? undefined : value);
  const [confirming, setConfirming] = useState(false);
  const excluded = useMemo(
    () => (source ? undefined : new Set(mappings.flatMap((item) => item.ids))),
    [source, mappings],
  );
  const example = useMemo(
    () =>
      excluded && rawSummary
        ? suggestUpstreamId(rawSummary.modelUsage, catalog, excluded)
        : undefined,
    [rawSummary, catalog, excluded],
  );
  useEffect(() => {
    if (!excluded || !draft.ids.some((id) => excluded.has(id))) return;
    setDraft({ ...draft, ids: draft.ids.filter((id) => !excluded.has(id)) });
  }, [excluded, draft]);
  useEffect(() => {
    if (!expanded) setConfirming(false);
  }, [expanded]);
  const name = draft.name.trim();
  const selected = new Set(draft.ids);
  const dirty =
    !source ||
    name !== source.name ||
    draft.priceModel !== source.priceModel ||
    selected.size !== source.ids.length ||
    source.ids.some((id) => !selected.has(id));
  const target = mappings.find(
    (item) => item !== source && item.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
  );
  const conflicts = mappings.filter(
    (item) => item !== source && (item === target || item.ids.some((id) => selected.has(id))),
  );
  const full = !source && !target && mappings.length >= 200;
  const canSave = dirty && name.length > 0 && draft.ids.length > 0 && !full;
  const automaticPrice = useMemo(
    () =>
      name || draft.ids.length ? resolvePriceModel(name, draft.ids, priceConfig, catalog) : "",
    [name, draft.ids, priceConfig, catalog],
  );
  const priceModel = draft.priceModel || automaticPrice;

  const save = () => {
    if (!canSave) return;
    const ids = target ? [...new Set([...target.ids, ...draft.ids])] : draft.ids;
    const next: ModelMapping = {
      name,
      ids,
      ...(draft.priceModel ? { priceModel: draft.priceModel } : {}),
    };
    const updated = mappings.flatMap((item) => {
      if (item === (source ?? target)) return [next];
      if (item === target) return [];
      if (!conflicts.includes(item)) return [item];
      const remaining = item.ids.filter((id) => !selected.has(id));
      return remaining.length ? [{ ...item, ids: remaining }] : [];
    });
    if (!source && !target) updated.push(next);
    onMappingsChange(updated);
    if (!source) setDraft(emptyRule);
  };

  return (
    <div
      className="@container grid min-w-0 grid-cols-1 gap-3"
      data-testid={source ? "edit-rule" : "new-rule"}
    >
      <TextField
        fullWidth
        maxLength={80}
        onChange={(value) => setDraft({ ...draft, name: value })}
        value={draft.name}
      >
        <Label>归并显示名称</Label>
        <Input
          aria-label="归并显示名称"
          fullWidth
          placeholder={example ? `例如 ${example}` : "输入归并显示名称"}
        />
      </TextField>
      <ModelIdPicker
        directory={directory}
        ids={draft.ids}
        savedIds={source?.ids}
        excluded={excluded}
        catalogError={catalogError}
        onChange={(ids, suggestedName) => {
          setDraft({
            ...draft,
            ids,
            name: name || !suggestedName ? draft.name : suggestedName.slice(0, 80),
          });
        }}
      />
      {draft.ids.length > 0 && (
        <TagGroup
          aria-label={source ? `${source.name} 上游模型 ID` : "待归并模型 ID"}
          onRemove={(keys) => setDraft({ ...draft, ids: draft.ids.filter((id) => !keys.has(id)) })}
          selectionMode="none"
          size="sm"
          variant="surface"
        >
          <TagGroup.List items={draft.ids.map((id) => ({ id }))}>
            {({ id }) => (
              <Tag id={id} textValue={id}>
                <span className="block max-w-[min(65cqi,18rem)] truncate" title={id}>
                  {id}
                </span>
                <Tag.RemoveButton aria-label={`移除模型 ID ${id}`} />
              </Tag>
            )}
          </TagGroup.List>
        </TagGroup>
      )}
      <PricePicker
        directory={directory}
        automaticPrice={automaticPrice}
        priceModel={draft.priceModel}
        onChange={(priceModel) => setDraft({ ...draft, priceModel })}
      />
      {(draft.ids.length > 0 || priceModel) && (
        <UsagePriceSummary
          priceModel={priceModel}
          expression={directory.prices.get(priceModel)?.expression ?? ""}
          ids={draft.ids}
          rawSummary={rawSummary}
          money={money}
        />
      )}
      {conflicts.length > 0 && (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              {target
                ? `「${target.name}」已被其他规则使用。`
                : `这些 ID 已归到 ${conflicts.map((item) => `「${item.name}」`).join("、")}。`}
            </Alert.Title>
            <Alert.Description>
              合并会移入冲突的 ID，保留同名规则已有的 ID，并使用当前计价方式。原规则没有剩余 ID
              时会移除。
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      {full && <Description>最多可保存 200 条规则，请先移除不需要的规则。</Description>}
      {source && confirming ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span role="status" className="me-auto text-sm font-medium">
            删除这条归并规则？
          </span>
          <Button onPress={() => setConfirming(false)} variant="tertiary">
            取消
          </Button>
          <Button
            onPress={() => onMappingsChange(mappings.filter((item) => item !== source))}
            variant="danger"
          >
            确认删除
          </Button>
        </div>
      ) : (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button isDisabled={!canSave} onPress={save} variant="primary">
            {source ? (
              <CheckIcon aria-hidden="true" weight="fill" />
            ) : (
              <PlusIcon aria-hidden="true" weight="fill" />
            )}
            {conflicts.length ? "合并冲突并保存" : source ? "保存规则" : "添加归并规则"}
          </Button>
          {(source || draft !== emptyRule) && (
            <Button
              isDisabled={!dirty}
              onPress={() => setDraft(source ?? emptyRule)}
              variant="tertiary"
            >
              {source ? "取消编辑" : "清空"}
            </Button>
          )}
          {source && (
            <div className="ms-auto">
              <Button
                aria-label={`删除 ${source.name}`}
                isIconOnly
                onPress={() => setConfirming(true)}
                variant="danger-soft"
              >
                <TrashIcon aria-hidden="true" weight="fill" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SavedRule({ mapping, ...props }: EditorProps & { mapping: ModelMapping }) {
  const [expanded, setExpanded] = useState<boolean | undefined>(() =>
    props.edits.drafts.has(mapping.name) ? true : undefined,
  );
  const { name, ids, priceModel } = mapping;
  const brand = props.directory.models.get(ids[0])?.brand ?? resolveCatalogBrand("model", name);
  return (
    <Accordion.Item id={name} onExpandedChange={setExpanded}>
      <Accordion.Heading>
        <Accordion.Trigger>
          <span
            aria-hidden="true"
            className={`me-3 shrink-0 ${catalogBrandTint(brand)}`}
            data-brand={brand.key}
          >
            <CatalogBrandIcon brand={brand} size={20} />
          </span>
          <span className="min-w-0 flex-1 truncate" title={name}>
            {name}
          </span>
          <span className="mx-2 shrink-0 text-xs font-normal text-muted">{ids.length} 个 ID</span>
          <Accordion.Indicator />
        </Accordion.Trigger>
      </Accordion.Heading>
      <Accordion.Panel>
        <Accordion.Body>
          {expanded !== undefined && (
            <RuleEditor
              key={JSON.stringify([ids, priceModel])}
              expanded={expanded}
              source={mapping}
              {...props}
            />
          )}
        </Accordion.Body>
      </Accordion.Panel>
    </Accordion.Item>
  );
}

export default function ModelConfig({
  compact,
  ...props
}: ModelConfigProps & { compact: boolean }): JSX.Element {
  const { catalog, rawSummary, priceConfig, mappings } = props;
  const directory = useMemo(
    () => createDirectory(catalog, rawSummary?.modelUsage || [], priceConfig),
    [catalog, rawSummary?.modelUsage, priceConfig],
  );

  return (
    <section
      id="model-config-root"
      data-testid="model-config"
      aria-label="模型归并与价格配置"
      className="@container flex min-w-0 flex-col gap-3"
    >
      <PriceSourceCard {...props} count={directory.prices.size} />
      {compact ? (
        <Disclosure defaultExpanded={!mappings.length || props.edits.drafts.has("")}>
          <Disclosure.Heading>
            <Button fullWidth slot="trigger" variant="tertiary">
              <PlusIcon aria-hidden="true" weight="fill" />
              新建模型归并
              <Disclosure.Indicator />
            </Button>
          </Disclosure.Heading>
          <Disclosure.Content>
            <Disclosure.Body>
              <RuleEditor directory={directory} {...props} />
            </Disclosure.Body>
          </Disclosure.Content>
        </Disclosure>
      ) : (
        <Card variant="transparent">
          <Card.Header>
            <Card.Title>新建模型归并</Card.Title>
            <Card.Description>选择上游模型 ID，核对匹配的价格后再添加。</Card.Description>
          </Card.Header>
          <Card.Content>
            <RuleEditor directory={directory} {...props} />
          </Card.Content>
        </Card>
      )}
      <section aria-labelledby="saved-model-heading" className="grid min-w-0 grid-cols-1 gap-2">
        <div className="flex min-w-0 items-center justify-between gap-3 lg:px-4">
          <h3 className="m-0 text-sm font-semibold text-foreground" id="saved-model-heading">
            已保存的模型归并
          </h3>
          <span aria-live="polite" className="text-xs text-muted">
            {mappings.length} 条规则
          </span>
        </div>
        {mappings.length ? (
          mappings.map((mapping) => (
            <Accordion
              key={mapping.name}
              aria-label={`模型归并 ${mapping.name}`}
              defaultExpandedKeys={props.edits.drafts.has(mapping.name) ? [mapping.name] : []}
              hideSeparator
              variant="surface"
            >
              <SavedRule mapping={mapping} directory={directory} {...props} />
            </Accordion>
          ))
        ) : (
          <EmptyState>选择同系列的模型 ID，添加后即可在这里展开编辑。</EmptyState>
        )}
      </section>
    </section>
  );
}
