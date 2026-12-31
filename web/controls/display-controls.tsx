import { Label, ListBox, Select } from "@heroui/react";
import type { Options, Update } from "../platform/settings.ts";

const CURRENCIES = [
  { id: "auto", label: "跟随账单" },
  { id: "USD", label: "USD · 美元" },
  { id: "CNY", label: "CNY · 人民币" },
];
const TOKEN_FORMATS = [
  { id: "grouped", label: "分组数字 · 1,234" },
  { id: "compact", label: "紧凑单位 · 1.2K" },
  { id: "full", label: "完整单位 · 1,234 tokens" },
];
const TOKEN_UNITS = [
  { id: "auto", label: "自动 · K / M / B" },
  { id: "tokens", label: "Token" },
  { id: "thousands", label: "千 Token" },
  { id: "millions", label: "百万 Token" },
  { id: "billions", label: "十亿 Token" },
];
const PRECISIONS = [2, 3, 4, 6].map((digits) => ({
  id: String(digits),
  label: `${digits} 位小数`,
}));

export default function DisplayControls({
  compact,
  options,
  update,
}: {
  compact: boolean;
  options: Options;
  update: Update;
}) {
  const choices = [
    {
      label: "显示货币",
      value: options.currency,
      items: CURRENCIES,
      change: (value: string) => update({ currency: value }),
    },
    {
      label: "金额小数位",
      value: String(options.decimals),
      items: PRECISIONS,
      change: (value: string) => update({ decimals: Number(value) }),
    },
    {
      label: "Token 显示格式",
      value: options.tokenFormat,
      items: TOKEN_FORMATS,
      change: (value: string) => update({ tokenFormat: value }),
    },
    {
      label: "Token 单位换算",
      value: options.tokenUnit,
      items: TOKEN_UNITS,
      change: (value: string) => update({ tokenUnit: value }),
    },
  ];

  return (
    <section aria-label="金额和 Token" className="grid min-w-0 gap-3">
      <div className="grid gap-1">
        <h2 className="m-0 text-base font-medium">金额和 Token</h2>
        {!compact && <p className="m-0 text-xs text-muted">概览数据与小票共用这些显示格式。</p>}
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-3">
        {choices.map((choice) => (
          <Select
            key={choice.label}
            fullWidth
            value={choice.value}
            onChange={(value) => {
              if (value !== null) choice.change(String(value));
            }}
          >
            <Label>{choice.label}</Label>
            <Select.Trigger>
              <Select.Value>
                {({ defaultChildren, selectedText }) =>
                  compact ? selectedText.split(" · ")[0] : defaultChildren
                }
              </Select.Value>
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {choice.items.map((item) => (
                  <ListBox.Item key={item.id} id={item.id} textValue={item.label}>
                    <span className="block min-w-0 truncate" title={item.label}>
                      {item.label}
                    </span>
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        ))}
      </div>
    </section>
  );
}
