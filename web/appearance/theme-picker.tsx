import { ColorSwatch, Description, Header, Label, ListBox, Select } from "@heroui/react";
import { FONTS } from "../domain/fonts.ts";
import { RECEIPT_THEMES, THEME_GROUPS, type ReceiptTheme, type ThemeMode } from "./themes.ts";

const groups = THEME_GROUPS.map((group) => ({
  ...group,
  presets: RECEIPT_THEMES.filter((theme) => theme.group === group.id).map((theme) => ({
    ...theme,
    fontName: FONTS.find((font) => font.id === theme.fontId)?.name,
  })),
}));

export default function ThemePicker({
  theme,
  mode,
  accent,
  compact = false,
  onChange,
}: {
  theme?: ReceiptTheme;
  mode: ThemeMode;
  accent: string;
  compact?: boolean;
  onChange: (id: string) => void;
}) {
  return (
    <Select
      fullWidth
      variant={compact ? "secondary" : "primary"}
      value={theme?.id ?? "custom"}
      onChange={(key) => {
        if (key !== null && key !== "custom") onChange(String(key));
      }}
    >
      <Label>票面主题</Label>
      <Select.Trigger>
        <Select.Value>
          <span className="flex min-w-0 items-center gap-2">
            <span className={compact ? "hidden min-[360px]:flex" : "flex"}>
              <ColorSwatch aria-hidden="true" color={accent} size="xs" />
            </span>
            <span className="truncate max-[24rem]:text-sm" title={theme?.name ?? "自定义配色"}>
              {theme?.name ?? "自定义配色"}
            </span>
            {!compact && theme && (
              <span className="text-xs text-muted">
                {THEME_GROUPS.find((group) => group.id === theme.group)?.name}
              </span>
            )}
          </span>
        </Select.Value>
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {!theme && (
            <ListBox.Item id="custom" textValue="自定义配色">
              <Label>自定义配色</Label>
              <Description>使用下方颜色控件调整的票面</Description>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
          {groups.map((group) => (
            <ListBox.Section key={group.id}>
              <Header>{group.name}</Header>
              {group.presets.map((preset) => (
                <ListBox.Item key={preset.id} id={preset.id} textValue={preset.name}>
                  <div aria-hidden="true" className="flex shrink-0 -space-x-1">
                    <ColorSwatch color={preset[mode].paper} size="xs" />
                    <ColorSwatch color={preset[mode].ink} size="xs" />
                    <ColorSwatch color={preset[mode].accent} size="xs" />
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <Label>{preset.name}</Label>
                    <Description>
                      {preset.description} · <span className="inline-block">{preset.fontName}</span>
                    </Description>
                  </div>
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox.Section>
          ))}
        </ListBox>
      </Select.Popover>
      {!compact && <Description>主题设置配色和默认字体，切换明暗只更换配色。</Description>}
    </Select>
  );
}
