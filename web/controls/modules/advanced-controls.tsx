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
import {
  MODULE_LIMITS,
  moduleDisplayTitle,
  moduleSecondaryText,
  type ModuleAppearance,
  type ModuleConfiguration,
  type ReceiptModule,
} from "../../domain/modules.ts";

const layouts = [
  { id: "inherit", label: "跟随主题", description: "保留当前主题的模块排版" },
  { id: "rows", label: "左右分栏", description: "标题、标签与数值并排显示" },
  { id: "stacked", label: "上下排列", description: "标题与说明、标签与数值分行显示" },
];
const alignments = [
  { id: "inherit", label: "跟随主题", description: "保留主题默认的对齐方式" },
  { id: "left", label: "左对齐", description: "文字与模块内容靠左排列" },
  { id: "center", label: "居中", description: "文字与模块内容居中排列" },
  { id: "right", label: "右对齐", description: "文字与模块内容靠右排列" },
];
const weights = [
  { id: "inherit", label: "跟随主题" },
  { id: "400", label: "常规 · 400" },
  { id: "500", label: "中等 · 500" },
  { id: "600", label: "半粗 · 600" },
  { id: "700", label: "粗体 · 700" },
];

export default function ModuleAdvancedControls({
  module,
  note,
  barcodeHeight,
  onChange,
  onReset,
}: {
  module: ReceiptModule;
  note: string;
  barcodeHeight: number;
  onChange: (patch: ModuleConfiguration) => void;
  onReset: () => void;
}) {
  const appearance = module.appearance ?? {};
  const changeAppearance = (patch: ModuleAppearance) =>
    onChange({ appearance: { ...appearance, ...patch } });
  const title = moduleDisplayTitle(module);
  const showTitleLabel =
    module.id === "footer"
      ? "显示主文案"
      : module.id === "barcode"
        ? "显示条码标题"
        : "显示模块标题";

  return (
    <Accordion>
      <Accordion.Item id={`module-advanced-${module.id}`}>
        <Accordion.Heading>
          <Accordion.Trigger>
            高级 DIY
            <Accordion.Indicator />
          </Accordion.Trigger>
        </Accordion.Heading>
        <Accordion.Panel>
          <Accordion.Body>
            <div className="grid min-w-0 gap-4" aria-label={`${module.label}高级配置`}>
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
              {module.id === "barcode" && (
                <NumberField
                  minValue={MODULE_LIMITS.barcodeHeight.min}
                  maxValue={MODULE_LIMITS.barcodeHeight.max}
                  value={module.barcodeHeight ?? barcodeHeight}
                  onChange={(height) =>
                    onChange({ barcodeHeight: Number.isFinite(height) ? height : undefined })
                  }
                >
                  <Label>条形码高度 · px</Label>
                  <NumberField.Group>
                    <NumberField.DecrementButton />
                    <NumberField.Input />
                    <NumberField.IncrementButton />
                  </NumberField.Group>
                  <Description>只改变条码高度，不改变条码内容。</Description>
                </NumberField>
              )}
              <Switch
                isSelected={appearance.showTitle !== false}
                onChange={(showTitle) => changeAppearance({ showTitle })}
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                  {showTitleLabel}
                </Switch.Content>
              </Switch>
              <div className="grid min-w-0 grid-cols-1 gap-3 @sm:grid-cols-2">
                {[
                  {
                    label: "模块布局",
                    value: appearance.layout ?? "inherit",
                    items: layouts,
                    change: (value: string) =>
                      changeAppearance({
                        layout: layouts.find(({ id }) => id === value)
                          ?.id as ModuleAppearance["layout"],
                      }),
                  },
                  {
                    label: "对齐方式",
                    value: appearance.alignment ?? "inherit",
                    items: alignments,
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
                      <Select.Value />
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
                  </Select>
                ))}
                {[
                  { key: "titleSize", label: "标题字号 · px" },
                  { key: "contentSize", label: "内容字号 · px" },
                  { key: "spacing", label: "模块间距 · px" },
                ].map(({ key, label }) => {
                  const field = key as "titleSize" | "contentSize" | "spacing";
                  return (
                    <NumberField
                      key={field}
                      minValue={MODULE_LIMITS[field].min}
                      maxValue={MODULE_LIMITS[field].max}
                      value={appearance[field] ?? NaN}
                      onChange={(value) =>
                        changeAppearance({ [field]: Number.isFinite(value) ? value : undefined })
                      }
                    >
                      <Label>{label}</Label>
                      <NumberField.Group>
                        <NumberField.DecrementButton />
                        <NumberField.Input placeholder="跟随主题" />
                        <NumberField.IncrementButton />
                      </NumberField.Group>
                      <Description>
                        留空跟随主题，{MODULE_LIMITS[field].min}–{MODULE_LIMITS[field].max} px。
                      </Description>
                    </NumberField>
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
                        <Select.Value />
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
                仅覆盖这个模块；未设置的项目继续跟随主题与字体。字号会按现有层级同比缩放，导出与预览同步。
              </Description>
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="tertiary"
                  aria-label={`重置${title}配置`}
                  onPress={onReset}
                >
                  恢复模块默认
                </Button>
              </div>
            </div>
          </Accordion.Body>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
