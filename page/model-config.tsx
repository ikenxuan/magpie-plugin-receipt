import { useEffect, useState, type JSX } from "react";
import { Button, Card, Chip, Input, Label, TextField } from "@heroui/react";
import { ORIGINAL_PRICE_MODEL, type ModelCatalogEntry, type ModelMapping, type ModelRuleDisplay } from "./core.ts";

export type CatalogChoice = ModelCatalogEntry;
export type PriceModelOption = { id: string; label: string };

export type ModelConfigProps = {
  catalog: CatalogChoice[];
  mappings: ModelRuleDisplay[];
  priceModelOptions: PriceModelOption[];
  priceStatus: string;
  priceUrl: string;
  loadingPrice: boolean;
  modelCatalogError: string;
  resolvePrice: (name: string, ids: string[]) => string;
  describePrice: (priceModel: string) => string;
  describeDraft: (priceModel: string, name: string, ids: string[]) => string;
  onAddMapping: (mapping: ModelMapping) => void;
  onRemoveMapping: (index: number) => void;
  onRemoveMappingID: (index: number, id: string) => void;
  onRenameMapping: (index: number, name: string) => void;
  onSelectPrice: (index: number, priceModel: string) => void;
  onUpdatePriceUrl: (priceUrl: string) => void;
  onReloadPrice: () => void;
};

const ORIGINAL_PRICE = ORIGINAL_PRICE_MODEL;
type PriceChoice = "auto" | "manual" | "original";

function groupCatalog(catalog: CatalogChoice[]): Map<string, CatalogChoice[]> {
  const groups = new Map<string, CatalogChoice[]>();
  for (const model of catalog) {
    const group = `${model.observed ? "当前网关用量 · " : "模型目录 · "}${model.vendor || "其他供应商"}`;
    const entries = groups.get(group) || [];
    entries.push(model);
    groups.set(group, entries);
  }
  return groups;
}

function priceOptionLabel(option: PriceModelOption): string {
  return option.label.length > 100 ? `${option.label.slice(0, 99)}…` : option.label;
}

function PriceSourceCard({
  priceStatus,
  priceUrl,
  loadingPrice,
  onUpdatePriceUrl,
  onReloadPrice,
}: Pick<ModelConfigProps, "priceStatus" | "priceUrl" | "loadingPrice" | "onUpdatePriceUrl" | "onReloadPrice">): JSX.Element {
  const [draftURL, setDraftURL] = useState(priceUrl);
  const [urlError, setURLError] = useState("");

  useEffect(() => setDraftURL(priceUrl), [priceUrl]);

  const applyURL = (): void => {
    const value = draftURL.trim();
    if (!/^https:\/\//i.test(value)) {
      setURLError("请输入 https:// 开头的价格接口地址。");
      return;
    }
    setURLError("");
    if (value !== priceUrl) onUpdatePriceUrl(value);
  };

  return (
    <Card className="model-config__source">
      <Card.Header>
        <Card.Title>New API 定价源</Card.Title>
        <Card.Description>同步官方模型目录与计价规则，立即用于分组和价格预览。</Card.Description>
      </Card.Header>
      <Card.Content className="model-source-fields">
        <TextField className="model-price-url" name="price-config-url" type="url" isInvalid={Boolean(urlError)}>
          <Label>价格接口</Label>
          <Input
            value={draftURL}
            onChange={(event) => setDraftURL(event.target.value)}
            onBlur={applyURL}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyURL();
                (event.currentTarget as HTMLInputElement).blur();
              }
            }}
            placeholder="https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json"
            aria-describedby="model-price-source-status"
          />
          <p className="model-source-status" id="model-price-source-status" role={urlError ? "alert" : "status"}>
            {urlError || priceStatus}
          </p>
        </TextField>
        <Button className="model-reload" isDisabled={loadingPrice} onPress={onReloadPrice} variant="secondary">
          {loadingPrice ? "正在读取…" : "重新读取价格"}
        </Button>
      </Card.Content>
    </Card>
  );
}

function ModelIDTags({
  ids,
  label,
  onRemove,
}: {
  ids: string[];
  label: string;
  onRemove: (id: string) => void;
}): JSX.Element {
  return (
    <div className="model-tag-list" role="list" aria-label={label}>
      {ids.map((id) => (
        <Chip className="model-chip" color="accent" key={id} role="listitem" variant="soft">
          <Chip.Label><span title={id}>{id}</span></Chip.Label>
          <Button
            aria-label={`移除 ${id}`}
            className="model-chip__remove"
            isIconOnly
            onPress={() => onRemove(id)}
            variant="tertiary"
          >
            ×
          </Button>
        </Chip>
      ))}
    </div>
  );
}

function SavedModelRule({
  mapping,
  index,
  priceModelOptions,
  describePrice,
  onContinue,
  onRemoveMapping,
  onRemoveMappingID,
  onRenameMapping,
  onSelectPrice,
}: {
  mapping: ModelRuleDisplay;
  index: number;
  priceModelOptions: PriceModelOption[];
  describePrice: ModelConfigProps["describePrice"];
  onContinue: (mapping: ModelRuleDisplay) => void;
  onRemoveMapping: ModelConfigProps["onRemoveMapping"];
  onRemoveMappingID: ModelConfigProps["onRemoveMappingID"];
  onRenameMapping: ModelConfigProps["onRenameMapping"];
  onSelectPrice: ModelConfigProps["onSelectPrice"];
}): JSX.Element {
  const priceValue = mapping.priceModel === ORIGINAL_PRICE ? ORIGINAL_PRICE : mapping.priceModel || "";

  return (
    <li>
      <Card className="model-rule-card">
        <Card.Header className="model-rule-card__header">
          <TextField className="model-name-field" name={`saved-model-${index}`}>
            <Label>归并名称</Label>
            <Input
              aria-label="归并模型显示名称"
              defaultValue={mapping.name}
              onBlur={(event) => {
                const name = event.target.value.trim();
                if (name && name !== mapping.name) onRenameMapping(index, name.slice(0, 80));
              }}
            />
          </TextField>
          <Button className="model-rule-remove" onPress={() => onRemoveMapping(index)} variant="danger">
            删除规则
          </Button>
        </Card.Header>
        <Card.Content className="model-rule-card__content">
          <ModelIDTags
            ids={mapping.ids}
            label={`已归并 ${mapping.name} 的上游模型 ID`}
            onRemove={(id) => onRemoveMappingID(index, id)}
          />
          <label className="model-native-field">
            <span>官方计价模型</span>
            <select
              aria-label={`计价模型 ${mapping.name}`}
              onChange={(event) => onSelectPrice(index, event.target.value)}
              value={priceValue}
            >
              <option value="">自动匹配官方价格</option>
              <option value={ORIGINAL_PRICE}>保留上游原始费用</option>
              {priceModelOptions.map((option) => (
                <option key={option.id} value={option.id}>{priceOptionLabel(option)}</option>
              ))}
            </select>
          </label>
          <p className="model-price-meta" aria-live="polite">
            {mapping.priceModel === ORIGINAL_PRICE
              ? "按归并后的上游记录计价。"
              : mapping.priceSummary || describePrice(mapping.priceModel || "") || "模型价格读取后会在这里显示。"}
          </p>
          <Button className="model-rule-edit" onPress={() => onContinue(mapping)} variant="secondary">
            继续添加模型 ID
          </Button>
        </Card.Content>
      </Card>
    </li>
  );
}

export default function ModelConfig({
  catalog,
  mappings,
  priceModelOptions,
  priceStatus,
  priceUrl,
  loadingPrice,
  modelCatalogError,
  resolvePrice,
  describePrice,
  describeDraft,
  onAddMapping,
  onRemoveMapping,
  onRemoveMappingID,
  onRenameMapping,
  onSelectPrice,
  onUpdatePriceUrl,
  onReloadPrice,
}: ModelConfigProps): JSX.Element {
  const [displayName, setDisplayName] = useState("");
  const [selectedIDs, setSelectedIDs] = useState<string[]>([]);
  const [selectedID, setSelectedID] = useState("");
  const [chosenPrice, setChosenPrice] = useState("");
  const [priceChoice, setPriceChoice] = useState<PriceChoice>("auto");
  const [editingMapping, setEditingMapping] = useState("");
  const autoPrice = resolvePrice(displayName, selectedIDs);
  const draftPrice = priceChoice === "original" ? "" : priceChoice === "manual" ? chosenPrice : autoPrice;
  const groups = groupCatalog(catalog);

  const addSelectedID = (value: string): void => {
    const model = catalog.find((item) => item.id === value);
    if (!model) return;
    setSelectedIDs((previous) => previous.includes(value) ? previous : [...previous, value]);
    if (!displayName.trim()) {
      const family = /(?:^|[^a-z0-9])(deepseek|claude|gemini|qwen|llama|mistral|grok|kimi|moonshot|glm|zhipu|doubao|minimax|yi)(?=$|[^a-z0-9])/i.exec(value)?.[1];
      setDisplayName(
        model.vendor && model.vendor !== "当前网关用量"
          ? model.vendor.toLowerCase()
          : family?.toLowerCase() || value.split(/[/:]/)[0].toLowerCase(),
      );
    }
    setSelectedID("");
  };

  const continueMapping = (mapping: ModelRuleDisplay): void => {
    setEditingMapping(mapping.name);
    setDisplayName(mapping.name);
    setSelectedIDs(mapping.ids);
    setChosenPrice(mapping.priceModel === ORIGINAL_PRICE ? "" : mapping.priceModel || "");
    setPriceChoice(mapping.priceModel === ORIGINAL_PRICE ? "original" : mapping.priceModel ? "manual" : "auto");
  };

  const clearDraft = (): void => {
    setEditingMapping("");
    setDisplayName("");
    setSelectedIDs([]);
    setSelectedID("");
    setChosenPrice("");
    setPriceChoice("auto");
  };

  const saveDraft = (): void => {
    const name = displayName.trim().slice(0, 80);
    if (!name || !selectedIDs.length) return;
    const current = mappings.find((mapping) => mapping.name === editingMapping);
    if (current && name !== current.name) {
      const index = mappings.indexOf(current);
      onRenameMapping(index, name);
    }
    const priceModel = priceChoice === "original" ? ORIGINAL_PRICE : priceChoice === "manual" ? chosenPrice : "";
    onAddMapping({ name, ids: selectedIDs, priceModel });
    clearDraft();
  };

  const modelSelectOptions = Array.from(groups.entries()).map(([group, items]) => (
    <optgroup key={group} label={group}>
      {items.map((item) => (
        <option key={item.id} value={item.id}>
          {`${item.name || item.id} · ${item.id}${item.description ? ` · ${item.description}` : ""}`}
        </option>
      ))}
    </optgroup>
  ));

  return (
    <section className="model-config" aria-label="模型归并和价格设置">
      <PriceSourceCard
        loadingPrice={loadingPrice}
        onReloadPrice={onReloadPrice}
        onUpdatePriceUrl={onUpdatePriceUrl}
        priceStatus={priceStatus}
        priceUrl={priceUrl}
      />

      <Card className="model-config__editor">
        <Card.Header>
          <Card.Title>归并不同上游 ID</Card.Title>
          <Card.Description>从用量记录或完整模型目录中选择模型 ID，再合并为统一名称。</Card.Description>
        </Card.Header>
        <Card.Content>
          <div className="model-editor-grid">
            <TextField className="model-name-field" name="model-group-name">
              <Label>归并显示名称</Label>
              <Input
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="deepseek"
                value={displayName}
              />
            </TextField>
            <label className="model-native-field">
              <span>选择上游模型 ID</span>
              <select
                aria-label="选择上游模型 ID"
                onChange={(event) => addSelectedID(event.target.value)}
                value={selectedID}
              >
                <option value="">
                  {catalog.length ? "按厂商查找并添加…" : modelCatalogError || "正在读取模型目录…"}
                </option>
                {modelSelectOptions}
              </select>
              <small>已选择的模型显示为可移除标签；目录包含实际用量与官方模型 ID。</small>
            </label>
          </div>

          <div className="model-selected">
            <span className="model-field-label">已选模型</span>
            {selectedIDs.length ? (
              <ModelIDTags
                ids={selectedIDs}
                label="待归并模型 ID"
                onRemove={(id) => setSelectedIDs((previous) => previous.filter((item) => item !== id))}
              />
            ) : <p className="model-empty">从上方菜单选取后，可以确认或移除。</p>}
          </div>

          <Card className="model-price-preview" variant="secondary">
            <Card.Header>
              <Card.Title>
                {priceChoice === "original"
                  ? "保留上游原始费用"
                  : draftPrice ? `官方计价：${draftPrice}` : "尚未自动匹配价格模型"}
              </Card.Title>
              <Card.Description>
                {priceChoice === "original"
                  ? "归并模型名称和用量继续生效，并保留上游费用数据。"
                  : priceChoice === "auto" && !draftPrice && selectedIDs.length
                    ? "没有找到匹配模型时会显示原始上游费用。"
                    : describeDraft(draftPrice, displayName, selectedIDs)}
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <label className="model-native-field">
                <span>官方计价模型</span>
                <select
                  aria-label="自动匹配的价格模型"
                  onChange={(event) => {
                    const value = event.target.value;
                    setChosenPrice(value === ORIGINAL_PRICE ? "" : value);
                    setPriceChoice(value === ORIGINAL_PRICE ? "original" : value ? "manual" : "auto");
                  }}
                  value={priceChoice === "original" ? ORIGINAL_PRICE : priceChoice === "manual" ? chosenPrice : draftPrice}
                >
                  <option value="">自动匹配官方价格</option>
                  <option value={ORIGINAL_PRICE}>保留上游原始费用</option>
                  {priceModelOptions.map((option) => (
                    <option key={option.id} value={option.id}>{priceOptionLabel(option)}</option>
                  ))}
                </select>
              </label>
            </Card.Content>
          </Card>

          <Button
            className="model-add-rule"
            isDisabled={!displayName.trim() || selectedIDs.length === 0}
            onPress={saveDraft}
            variant="primary"
          >
            {editingMapping ? "保存归并规则" : "添加归并规则"}
          </Button>
          {editingMapping ? (
            <Button className="model-cancel-edit" onPress={clearDraft} variant="tertiary">
              取消继续添加
            </Button>
          ) : null}
        </Card.Content>
      </Card>

      <section aria-labelledby="saved-model-heading" className="model-config__saved">
        <div className="model-config__saved-heading">
          <h3 id="saved-model-heading">已保存的归并规则</h3>
          <span aria-live="polite">{mappings.length} 条规则</span>
        </div>
        {mappings.length ? (
          <ul className="model-rule-list">
            {mappings.map((mapping, index) => (
              <SavedModelRule
                describePrice={describePrice}
                index={index}
                key={mapping.name.toLowerCase()}
                mapping={mapping}
                onContinue={continueMapping}
                onRemoveMapping={onRemoveMapping}
                onRemoveMappingID={onRemoveMappingID}
                onRenameMapping={onRenameMapping}
                onSelectPrice={onSelectPrice}
                priceModelOptions={priceModelOptions}
              />
            ))}
          </ul>
        ) : (
          <Card className="model-empty-card"><Card.Content>还没有归并规则；选择模型 ID 后即可创建。</Card.Content></Card>
        )}
      </section>
    </section>
  );
}
