import React, { useState } from "react";
import { Button, Card, Chip, Description, Input, Label, TextField } from "@heroui/react";

const h = React.createElement;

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
}) {
  const [displayName, setDisplayName] = useState("");
  const [selectedIDs, setSelectedIDs] = useState([]);
  const [selectedID, setSelectedID] = useState("");
  const [chosenPrice, setChosenPrice] = useState("");
  const [isPriceManual, setPriceManual] = useState(false);
  const autoPrice = resolvePrice(displayName, selectedIDs);
  const draftPrice = isPriceManual ? chosenPrice : autoPrice;
  const selectionGroups = new Map();

  for (const model of catalog) {
    const group = `${model.observed ? "当前网关用量 · " : "模型目录 · "}${model.vendor || "其他供应商"}`;
    if (!selectionGroups.has(group)) selectionGroups.set(group, []);
    selectionGroups.get(group).push(model);
  }

  const addSelectedID = (value) => {
    const model = catalog.find((item) => item.id === value);
    if (!model) return;
    setSelectedIDs((previous) => previous.includes(value) ? previous : [...previous, value]);
    if (!displayName.trim()) {
      const family = /^(deepseek|claude|gemini|qwen|llama|mistral|grok)(?:[-_.:/]|$)/i.exec(value)?.[1];
      setDisplayName(model.vendor && model.vendor !== "当前网关用量"
        ? model.vendor.toLowerCase()
        : family?.toLowerCase() || value.split(/[/:]/)[0].toLowerCase());
    }
    setSelectedID("");
  };

  return h("section", { className: "model-config" },
    h(Card, { className: "model-config__source" },
      h(Card.Header, null,
        h(Card.Title, null, "New API 定价源"),
        h(Card.Description, null, "模型目录、供应商资料和官方计价表达式将同步用于分组和价格预览。")),
      h(Card.Content, { className: "model-source-fields" },
        h(TextField, { className: "model-price-url", name: "price-config-url", type: "url" },
          h(Label, null, "价格接口"),
          h(Input, { value: priceUrl, onChange: (event) => onUpdatePriceUrl(event.target.value), placeholder: "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json" }),
          h("p", { className: "model-source-status" }, priceStatus)),
        h(Button, { className: "model-reload", isDisabled: loadingPrice, onPress: onReloadPrice, variant: "secondary" }, loadingPrice ? "正在读取…" : "重新读取价格"))),
    h(Card, { className: "model-config__editor" },
      h(Card.Header, null,
        h(Card.Title, null, "归并不同上游 ID"),
        h(Card.Description, null, "直接从网关近期实际使用的模型及完整模型目录中选择，再合并到同一名称。")),
      h(Card.Content, null,
        h("div", { className: "model-editor-grid" },
          h(TextField, { className: "model-name-field", name: "model-group-name" },
            h(Label, null, "归并显示名称"),
            h(Input, { value: displayName, onChange: (event) => setDisplayName(event.target.value), placeholder: "deepseek" })),
          h("label", { className: "model-native-field" },
            h("span", null, "选择上游模型 ID"),
            h("select", { "aria-label": "选择上游模型 ID", value: selectedID, onChange: (event) => addSelectedID(event.target.value) },
              h("option", { value: "" }, catalog.length ? "按厂商查找并添加…" : modelCatalogError || "正在读取模型目录…"),
              [...selectionGroups].map(([vendor, items]) => h("optgroup", { key: vendor, label: vendor },
                items.map((item) => h("option", { key: `${vendor}:${item.id}`, value: item.id }, `${item.name || item.id} · ${item.id}${item.description ? ` · ${item.description}` : ""}`))))),
            h("small", null, "菜单包含 Magpie 实际上游 ID 和官方目录 ID；选中后会自动成为可移除标签。"))),
        h("div", { className: "model-selected" },
          h("span", { className: "model-field-label" }, "已选模型"),
          selectedIDs.length
            ? h("div", { className: "model-tag-list", "aria-label": "待归并模型 ID" }, selectedIDs.map((id) => h(Chip, { key: id, className: "model-chip", color: "accent", variant: "soft" },
              h(Chip.Label, null, h("span", { title: id }, id)),
              h(Button, { className: "model-chip__remove", isIconOnly: true, variant: "tertiary", "aria-label": `移除 ${id}`, onPress: () => setSelectedIDs((previous) => previous.filter((item) => item !== id)) }, "×"))))
            : h("p", { className: "model-empty" }, "从上方菜单选取后，在这里确认或移除。")),
        h(Card, { className: "model-price-preview" },
          h(Card.Header, null,
            h(Card.Title, null, draftPrice ? `官方计价：${draftPrice}` : "尚未自动匹配价格模型"),
            h(Card.Description, null, describeDraft(draftPrice, displayName, selectedIDs))),
          h(Card.Content, null,
            h("label", { className: "model-native-field" },
              h("span", null, "计价模型（可手动更改）"),
              h("select", { "aria-label": "自动匹配的价格模型", value: draftPrice, onChange: (event) => { setChosenPrice(event.target.value); setPriceManual(true); } },
                h("option", { value: "" }, priceModelOptions.length ? "不使用目录价格（保留原费用）" : "正在读取官方价格…"),
                priceModelOptions.map((option) => h("option", { key: option.id, value: option.id }, option.label))))),
          priceStatus && h("p", { className: "model-price-meta" }, describePrice(draftPrice) || priceStatus)),
        h(Button, { className: "model-add-rule", variant: "primary", isDisabled: !displayName.trim() || selectedIDs.length === 0, onPress: () => {
          onAddMapping({ name: displayName.trim().slice(0, 80), ids: selectedIDs, priceModel: draftPrice });
          setDisplayName("");
          setSelectedIDs([]);
          setChosenPrice("");
          setPriceManual(false);
        } }, "添加归并规则"))),
    h("section", { className: "model-config__saved", "aria-labelledby": "saved-model-heading" },
      h("div", { className: "model-config__saved-heading" },
        h("h3", { id: "saved-model-heading" }, "已保存的归并规则"),
        h("span", { "aria-live": "polite" }, `${mappings.length} 条规则`)),
      mappings.length
        ? h("ul", { className: "model-rule-list" }, mappings.map((mapping, index) => h(Card, { key: mapping.name.toLowerCase(), className: "model-rule-card" },
          h(Card.Header, { className: "model-rule-card__header" },
            h(TextField, { className: "model-name-field", name: `saved-model-${index}` },
              h(Label, null, "归并名称"),
              h(Input, { defaultValue: mapping.name, "aria-label": "归并模型显示名称", onBlur: (event) => {
                const name = event.target.value.trim();
                if (name && name !== mapping.name) onRenameMapping(index, name.slice(0, 80));
              } })),
            h(Button, { className: "model-rule-remove", variant: "danger", onPress: () => onRemoveMapping(index) }, "删除规则")),
          h(Card.Content, { className: "model-rule-card__content" },
            h("div", { className: "model-tag-list", "aria-label": `已归并 ${mapping.name} 的上游模型 ID` }, mapping.ids.map((id) => h(Chip, { key: id, className: "model-chip", color: "accent", variant: "soft" },
              h(Chip.Label, null, h("span", { title: id }, id)),
              h(Button, { className: "model-chip__remove", isIconOnly: true, variant: "tertiary", "aria-label": `移除 ${id}`, onPress: () => onRemoveMappingID(index, id) }, "×")))),
            h("label", { className: "model-native-field" },
              h("span", null, "官方计价模型"),
              h("select", { "aria-label": `计价模型 ${mapping.name}`, value: mapping.priceModel, onChange: (event) => onSelectPrice(index, event.target.value) },
                h("option", { value: "" }, "保留上游原始费用"),
                priceModelOptions.map((option) => h("option", { key: option.id, value: option.id }, option.label)))),
            h("p", { className: "model-price-meta" }, mapping.priceSummary || "价格数据读取完成后在此显示官方费率和当前区间估算。")))))
        : h(Card, { className: "model-empty-card" }, h(Card.Content, null, "还没有已保存的归并规则；选择 ID 后即可创建。"))));
}
