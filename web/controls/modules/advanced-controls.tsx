import {
  Accordion,
  Button,
  Description,
  Label,
  ListBox,
  NumberField,
  Select,
  Switch,
  TextArea,
  TextField,
} from "@heroui/react";
import { useState } from "react";
import {
  MODULE_LIMITS,
  moduleDisplayTitle,
  moduleSecondaryText,
  type ModuleAppearance,
  type ModuleConfiguration,
  type ReceiptModule,
} from "../../domain/modules.ts";
import { getModuleDiyStrategy, type ModuleDiyToggle } from "../../domain/module-diy.ts";

const alignments = [
  { id: "inherit", label: "跟随布局", description: "使用当前票面布局的对齐方式。" },
  { id: "left", label: "左对齐", description: "将有效内容靠左排列。" },
  { id: "center", label: "居中", description: "将有效内容放在模块中央。" },
  { id: "right", label: "右对齐", description: "将有效内容靠右排列。" },
];
const weights = [
  { id: "inherit", label: "跟随布局" },
  { id: "400", label: "常规 · 400" },
  { id: "500", label: "中等 · 500" },
  { id: "600", label: "半粗 · 600" },
  { id: "700", label: "粗体 · 700" },
];
const compactLabels: Record<ModuleDiyToggle, string> = {
  showCostContext: "调用与汇率",
  showAverage: "平均费用",
  showUnpriced: "未计价调用",
  showReasoning: "推理说明",
  showCacheHitRate: "缓存命中率",
  showCacheUnknown: "未知缓存",
  showBreakdownUsage: "调用与用量",
  showBreakdownAmount: "分项金额",
  showTrendCaption: "区间说明",
  showHeatmapLegend: "用量图例",
  showHeatmapSummary: "活跃与峰值",
  showFooterSecondary: "落款副文案",
};

export default function ModuleAdvancedControls({
  compact,
  module,
  note,
  onChange,
  onReset,
}: {
  compact: boolean;
  module: ReceiptModule;
  note: string;
  onChange: (patch: ModuleConfiguration) => void;
  onReset: () => void;
}) {
  const [hasOpened, setHasOpened] = useState(false);
  const appearance = module.appearance ?? {};
  const changeAppearance = (patch: ModuleAppearance) =>
    onChange({ appearance: { ...appearance, ...patch } });
  const title = moduleDisplayTitle(module);
  const strategy = getModuleDiyStrategy(module.id);
  const layoutItems = [
    { id: "inherit", label: "跟随布局", description: "根据票面宽度与版式自动排列。" },
    ...strategy.layouts,
  ];
  const titleLabel = module.id === "footer" ? "主文案" : "模块标题";
  const toggles = [
    {
      field: "showTitle" as const,
      label: `显示${titleLabel}`,
      description: "",
    },
    ...strategy.toggles,
  ];

  return (
    <Accordion>
      <Accordion.Item
        id={`module-advanced-${module.id}`}
        onExpandedChange={() => setHasOpened(true)}
      >
        <Accordion.Heading>
          <Accordion.Trigger>
            高级 DIY
            <Accordion.Indicator />
          </Accordion.Trigger>
        </Accordion.Heading>
        <Accordion.Panel>
          {(!compact || hasOpened) && (
            <Accordion.Body>
              <div
                className={compact ? "@container grid min-w-0 gap-3" : "grid min-w-0 gap-4"}
                aria-label={`${module.label}高级配置`}
              >
                {module.id === "note" && (
                  <TextField
                    fullWidth
                    value={module.noteText ?? note}
                    maxLength={MODULE_LIMITS.noteText}
                    onChange={(noteText) => onChange({ noteText })}
                  >
                    <Label>备注文案</Label>
                    <TextArea fullWidth rows={3} />
                    <Description>
                      直接显示在备注模块中，最多 {MODULE_LIMITS.noteText} 字。
                    </Description>
                  </TextField>
                )}
                {module.id === "footer" && (
                  <TextField
                    fullWidth
                    value={moduleSecondaryText(module)}
                    maxLength={MODULE_LIMITS.footerSecondary}
                    onChange={(footerSecondary) => onChange({ footerSecondary })}
                  >
                    <Label>落款副文案</Label>
                    <TextArea fullWidth rows={2} />
                    <Description>卡片的显示名称即落款主文案；副文案留空则隐藏。</Description>
                  </TextField>
                )}
                <div
                  className={compact ? "grid min-w-0 gap-3 @min-[264px]:grid-cols-2" : "contents"}
                >
                  {toggles.map(({ field, label, description }) => {
                    const shortLabel = field === "showTitle" ? titleLabel : compactLabels[field];
                    return (
                      <div className="grid min-w-0 gap-1" key={field}>
                        <Switch
                          aria-label={label}
                          isSelected={appearance[field] !== false}
                          onChange={(show) => changeAppearance({ [field]: show })}
                        >
                          <Switch.Content>
                            <Switch.Control>
                              <Switch.Thumb />
                            </Switch.Control>
                            {compact ? shortLabel : label}
                          </Switch.Content>
                        </Switch>
                        {!compact && description && <Description>{description}</Description>}
                      </div>
                    );
                  })}
                </div>
                <div
                  className={
                    compact
                      ? "grid min-w-0 grid-cols-2 items-end gap-x-2 gap-y-3"
                      : "grid min-w-0 grid-cols-1 gap-3 @sm:grid-cols-2"
                  }
                >
                  <div
                    className={compact && !strategy.layouts.length ? "col-span-full" : "contents"}
                  >
                    {[
                      ...(strategy.layouts.length
                        ? [
                            {
                              label: strategy.layoutLabel,
                              value: appearance.layout ?? "inherit",
                              items: layoutItems,
                              description: "根据模块内容选择并排或分行布局。",
                              change: (value: string) =>
                                changeAppearance({
                                  layout: layoutItems.find(({ id }) => id === value)
                                    ?.id as ModuleAppearance["layout"],
                                }),
                            },
                          ]
                        : []),
                      {
                        label: strategy.alignmentLabel,
                        value: appearance.alignment ?? "inherit",
                        items: alignments,
                        description: strategy.alignmentDescription,
                        change: (value: string) =>
                          changeAppearance({
                            alignment: alignments.find(({ id }) => id === value)
                              ?.id as ModuleAppearance["alignment"],
                          }),
                      },
                    ].map((choice) => (
                      <Select
                        key={choice.label}
                        fullWidth
                        value={choice.value}
                        onChange={(value) => {
                          if (typeof value === "string") choice.change(value);
                        }}
                      >
                        <Label>{choice.label}</Label>
                        <Select.Trigger>
                          {compact ? (
                            <Select.Value>
                              {({ selectedText }) =>
                                choice.value === "inherit" ? "默认" : selectedText
                              }
                            </Select.Value>
                          ) : (
                            <Select.Value />
                          )}
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox>
                            {choice.items.map((item) => (
                              <ListBox.Item key={item.id} id={item.id} textValue={item.label}>
                                <div className="grid min-w-0 gap-0.5">
                                  <Label>{item.label}</Label>
                                  <Description>{item.description}</Description>
                                </div>
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                          </ListBox>
                        </Select.Popover>
                        {!compact && <Description>{choice.description}</Description>}
                      </Select>
                    ))}
                  </div>
                  {[
                    { key: "titleSize", label: "标题字号 · px" },
                    { key: "contentSize", label: "内容字号 · px" },
                    { key: "spacing", label: "模块间距 · px" },
                  ].map(({ key, label }) => {
                    const field = key as "titleSize" | "contentSize" | "spacing";
                    return (
                      <div
                        key={field}
                        className={
                          !compact
                            ? "contents"
                            : field === "spacing"
                              ? "col-span-full min-w-0"
                              : "col-span-full min-w-0 @min-[264px]:col-span-1"
                        }
                      >
                        <NumberField
                          minValue={MODULE_LIMITS[field].min}
                          maxValue={MODULE_LIMITS[field].max}
                          value={appearance[field] ?? NaN}
                          onChange={(value) =>
                            changeAppearance({
                              [field]: Number.isFinite(value) ? value : undefined,
                            })
                          }
                        >
                          <Label>{label}</Label>
                          <NumberField.Group>
                            <NumberField.DecrementButton />
                            <NumberField.Input placeholder={compact ? "—" : "跟随布局"} />
                            <NumberField.IncrementButton />
                          </NumberField.Group>
                          {!compact && (
                            <Description>
                              留空跟随布局，{MODULE_LIMITS[field].min}–{MODULE_LIMITS[field].max}{" "}
                              px。
                            </Description>
                          )}
                        </NumberField>
                      </div>
                    );
                  })}
                  {[
                    { key: "titleWeight", label: "标题字重" },
                    { key: "contentWeight", label: "内容字重" },
                  ].map(({ key, label }) => {
                    const field = key as "titleWeight" | "contentWeight";
                    return (
                      <Select
                        key={field}
                        fullWidth
                        value={String(appearance[field] ?? "inherit")}
                        onChange={(value) => {
                          const weight = Number(value);
                          changeAppearance({
                            [field]:
                              weight === 400 || weight === 500 || weight === 600 || weight === 700
                                ? weight
                                : undefined,
                          });
                        }}
                      >
                        <Label>{label}</Label>
                        <Select.Trigger>
                          <Select.Value>
                            {({ selectedText }) =>
                              compact
                                ? appearance[field]
                                  ? selectedText.split(" · ")[0]
                                  : "默认"
                                : selectedText
                            }
                          </Select.Value>
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox>
                            {weights.map((item) => (
                              <ListBox.Item key={item.id} id={item.id} textValue={item.label}>
                                {item.label}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                          </ListBox>
                        </Select.Popover>
                      </Select>
                    );
                  })}
                </div>
                <Description>
                  {compact
                    ? "字号和间距留空时跟随布局。"
                    : "仅影响当前模块。切换布局后保留自定义设置，未设置的项目跟随新布局。"}
                </Description>
                <div className="flex justify-end">
                  <Button
                    size={compact ? "lg" : "sm"}
                    variant="tertiary"
                    aria-label={`重置${title}配置`}
                    onPress={onReset}
                  >
                    恢复模块默认
                  </Button>
                </div>
              </div>
            </Accordion.Body>
          )}
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
