import {
  Button,
  Checkbox,
  ColorArea,
  ColorField,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  ColorSwatchPicker,
  Description,
  Label,
  ListBox,
  Radio,
  RadioGroup,
  Select,
  Switch,
  parseColor,
} from "@heroui/react";
import type { JSX } from "react";
import { FileTrigger } from "react-aria-components";
import { TrashIcon } from "@phosphor-icons/react/dist/csr/Trash";
import FontControls from "./font-controls.tsx";
import { FONT_REGIONS, FONTS, RECEIPT_THEMES, getReceiptTheme } from "../domain/core.ts";
import type { Options, Update } from "../platform/settings.ts";

const layoutLabels: Record<string, string> = {
  classic: "标准分隔",
  ledger: "账本横线",
  editorial: "编辑留白",
  terminal: "终端排版",
  compact: "紧凑明细",
  centered: "居中票头",
  bold: "加重标题",
  minimal: "极简分隔",
  thermal: "点阵票面",
  retro: "打字机风格",
  modern: "现代清单",
  arcade: "像素点缀",
};

export function presetThemeUpdate(themeId: string, mode: "light" | "dark"): Partial<Options> {
  const theme = getReceiptTheme(themeId);
  if (!theme) return { themeId, themeMode: mode };
  const palette = theme[mode];
  return {
    themeId,
    themeMode: mode,
    layout: theme.layout,
    paper: palette.paper,
    ink: palette.ink,
    accent: palette.accent,
    fontId: theme.fontId,
    fontRegions: Object.fromEntries(
      FONT_REGIONS.map(({ id }) => [id, "inherit"]),
    ) as Options["fontRegions"],
  };
}

export default function AppearanceControls({
  options,
  update,
  onFont,
  removeFont,
  fontStatus,
  setApplyUploadedFont,
  applyUploadedFont,
  fontError,
}: {
  options: Options;
  update: Update;
  onFont: (file?: File) => void;
  removeFont: (id: string) => void;
  fontStatus: string;
  setApplyUploadedFont: (value: boolean) => void;
  applyUploadedFont: boolean;
  fontError: string;
}): JSX.Element {
  const presets = [
    "#fffdf7",
    "#f3f4f6",
    "#e5e7eb",
    "#111827",
    "#374151",
    "#6b7280",
    "#b91c1c",
    "#dc2626",
    "#ea580c",
    "#d97706",
    "#15803d",
    "#0f766e",
    "#0369a1",
    "#2563eb",
    "#6d28d9",
    "#be185d",
  ];
  const theme = getReceiptTheme(options.themeId);
  const selectedTheme = theme?.id || "custom";
  const changeMode = (mode: "light" | "dark") => {
    const preset =
      theme ?? RECEIPT_THEMES.find(({ layout }) => layout === options.layout) ?? RECEIPT_THEMES[0];
    update({ themeId: preset.id, themeMode: mode, ...preset[mode] });
  };

  return (
    <div className="grid min-w-0 content-start gap-5">
      <section aria-label="票面主题" className="grid min-w-0 gap-3">
        <div className="grid gap-1">
          <h2 className="m-0 text-base font-medium">票面主题</h2>
          <p className="m-0 text-xs text-muted">
            {RECEIPT_THEMES.length} 套布局。选择主题会应用配套字体，切换明暗只更换配色。
          </p>
        </div>
        <Select
          fullWidth
          value={selectedTheme}
          onChange={(key) => {
            if (key !== null && String(key) !== "custom")
              update(presetThemeUpdate(String(key), options.themeMode));
          }}
        >
          <Label>主题与布局</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {RECEIPT_THEMES.map((preset) => (
                <ListBox.Item key={preset.id} id={preset.id} textValue={preset.name}>
                  <Label>{preset.name}</Label>
                  <Description>
                    {preset.description} · {layoutLabels[preset.layout]} ·{" "}
                    {FONTS.find(({ id }) => id === preset.fontId)?.name}
                  </Description>
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
              {selectedTheme === "custom" && (
                <ListBox.Item id="custom" textValue="自定义配色">
                  <Label>自定义配色</Label>
                  <Description>使用下方颜色控件调整的票面</Description>
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              )}
            </ListBox>
          </Select.Popover>
        </Select>
        <RadioGroup
          aria-label="票面明暗模式"
          name="receipt-theme-mode"
          value={options.themeMode}
          onChange={(value) => changeMode(value as "light" | "dark")}
        >
          <Label>明暗模式</Label>
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
            <Radio value="light">
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                浅色模式
              </Radio.Content>
              <Description>高明度纸面与深色文字</Description>
            </Radio>
            <Radio value="dark">
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                深色模式
              </Radio.Content>
              <Description>低明度底色与亮色文字</Description>
            </Radio>
          </div>
        </RadioGroup>
        <Switch
          isSelected={options.thermalTexture}
          onChange={(thermalTexture) => update({ thermalTexture })}
        >
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            热敏打印纹理
          </Switch.Content>
          <Description>给文字、图标、图表和条码添加细微的断墨效果，纸面保持不变。</Description>
        </Switch>
      </section>
      <section aria-label="票面配色" className="grid min-w-0 gap-3">
        <h2 className="m-0 text-base font-medium">票面配色</h2>
        <div className="flex flex-wrap gap-4">
          {[
            {
              label: "纸张",
              value: options.paper,
              change: (paper: string) => update({ paper, themeId: "custom" }),
            },
            {
              label: "文字",
              value: options.ink,
              change: (ink: string) => update({ ink, themeId: "custom" }),
            },
            {
              label: "强调色",
              value: options.accent,
              change: (accent: string) => update({ accent, themeId: "custom" }),
            },
          ].map(({ label, value, change }) => (
            <div className="flex flex-col gap-4" key={label}>
              <ColorPicker
                value={parseColor(value)}
                onChange={(next) => change(next.toString("hex").toLowerCase())}
              >
                <ColorPicker.Trigger>
                  <ColorSwatch size="lg" />
                  <Label>{label}</Label>
                </ColorPicker.Trigger>
                <ColorPicker.Popover className="max-w-62 gap-2">
                  <ColorSwatchPicker
                    aria-label={`${label}预设颜色`}
                    className="justify-center pt-2"
                    size="xs"
                  >
                    {presets.map((preset) => (
                      <ColorSwatchPicker.Item
                        key={preset}
                        aria-label={`选择颜色 ${preset}`}
                        color={preset}
                      >
                        <ColorSwatchPicker.Swatch />
                      </ColorSwatchPicker.Item>
                    ))}
                  </ColorSwatchPicker>
                  <ColorArea
                    aria-label={`${label}颜色区域`}
                    className="max-w-full"
                    colorSpace="hsb"
                    xChannel="saturation"
                    yChannel="brightness"
                  >
                    <ColorArea.Thumb />
                  </ColorArea>
                  <ColorSlider
                    aria-label={`${label}色相`}
                    channel="hue"
                    className="gap-1 px-1"
                    colorSpace="hsb"
                  >
                    <Label>色相</Label>
                    <ColorSlider.Output className="text-muted" />
                    <ColorSlider.Track>
                      <ColorSlider.Thumb />
                    </ColorSlider.Track>
                  </ColorSlider>
                  <ColorField aria-label={`${label}十六进制颜色`}>
                    <ColorField.Group variant="secondary">
                      <ColorField.Prefix>
                        <ColorSwatch size="xs" />
                      </ColorField.Prefix>
                      <ColorField.Input />
                    </ColorField.Group>
                  </ColorField>
                </ColorPicker.Popover>
              </ColorPicker>
            </div>
          ))}
        </div>
      </section>
      <FontControls options={options} update={update} />
      <section aria-label="字体管理" className="grid min-w-0 gap-3">
        <h2 className="m-0 text-base font-medium">字体管理</h2>
        <div className="grid min-w-0 gap-4">
          <div className="grid min-w-0 gap-3">
            <div className="grid gap-2">
              <p className="m-0 text-sm font-medium">上传字体 · WOFF / WOFF2 / TTF / OTF</p>
              <FileTrigger
                aria-label="上传自定义字体"
                acceptedFileTypes={["font/woff", "font/woff2", "font/ttf", "font/otf"]}
                onSelect={(files) => onFont(files?.[0])}
              >
                <Button variant="secondary">选择字体文件</Button>
              </FileTrigger>
            </div>
            <Checkbox isSelected={applyUploadedFont} onChange={setApplyUploadedFont}>
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                上传后设为默认字体
              </Checkbox.Content>
            </Checkbox>
          </div>
          <ul className="m-0 grid gap-2 p-0" aria-label="自定义字体">
            {options.customFonts.map((font) => (
              <li
                key={font.id}
                className="flex min-w-0 items-center justify-between gap-2 bg-surface-secondary p-3"
              >
                <span className="min-w-0 break-words text-sm">{font.name}</span>
                <Button
                  aria-label={`删除字体 ${font.name}`}
                  isIconOnly
                  variant="tertiary"
                  onPress={() => removeFont(font.id)}
                >
                  <TrashIcon aria-hidden="true" size={16} weight="fill" />
                </Button>
              </li>
            ))}
          </ul>
          <p className="m-0 text-xs text-muted" role="status">
            {fontStatus || fontError}
          </p>
        </div>
      </section>
    </div>
  );
}
