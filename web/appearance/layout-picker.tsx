import { Description, Header, Label, ListBox, Select } from "@heroui/react";
import type { Update } from "../platform/settings.ts";
import { getReceiptLayout, LAYOUT_GROUPS, RECEIPT_LAYOUTS, type ReceiptLayout } from "./layouts.ts";

const diagrams: Record<ReceiptLayout, string> = {
  classic: "M10 4h10v2H10zM10 10h15v5H10zM10 19h20v2H10zM10 24h20v2H10zM10 30h20v5H10z",
  compact:
    "M12 3h16v3H12zM12 8h10v4H12zM12 15h16v2H12zM12 20h16v2H12zM12 25h16v2H12zM12 30h16v2H12zM12 35h16v2H12z",
  centered:
    "M15 4h10v2H15zM12 9h16v5H12zM10 18h9v6h-9zM21 18h9v6h-9zM10 27h20v2H10zM14 32h12v3H14z",
  thermal:
    "M9 5h8v3H9zM19 4h12v5H19zM9 12h22v2H9zM9 17h15v6H9zM9 27h22v2H9zM9 32h5v3H9zM17 32h6v3h-6zM26 32h5v3h-5z",
  retro:
    "M7 6h26v4H7zM7 13h12v6H7zM21 13h12v6H21zM7 22h26v2H7zM7 27h26v2H7zM7 32h12v3H7zM21 32h12v3H21z",
  ledger:
    "M6 6h13v4H6zM6 14h28v2H6zM6 19h28v2H6zM6 24h28v2H6zM6 29h28v2H6zM19 13h2v20h-2zM26 13h2v20h-2z",
  editorial: "M6 5h28v5H6zM6 14h8v3H6zM17 14h17v7H17zM6 25h8v3H6zM17 25h17v2H17zM17 30h17v2H17z",
  minimal: "M5 6h16v4H5zM5 14h8v5H5zM16 14h8v5h-8zM27 14h8v5h-8zM5 23h13v9H5zM22 23h13v9H22z",
  modern: "M3 7h34v2H3zM3 12h16v6H3zM21 12h16v6H21zM3 21h34v3H3zM3 27h16v6H3zM21 27h16v6H21z",
  bold: "M2 8h10v24H2zM15 8h22v7H15zM15 18h22v3H15zM15 24h10v8H15zM27 24h10v8H27z",
  terminal: "M2 9h13v4H2zM22 10h16v2H22zM2 16h36v5H2zM2 24h36v2H2zM2 29h36v2H2z",
  arcade: "M2 8h36v3H2zM2 14h10v7H2zM15 14h10v7H15zM28 14h10v7H28zM2 24h17v8H2zM21 24h17v8H21z",
};

function LayoutDiagram({ id, size }: { id: ReceiptLayout; size: number }) {
  return (
    <svg aria-hidden="true" className="shrink-0" width={size} height={size} viewBox="0 0 40 40">
      <path fill="currentColor" d={diagrams[id]} />
    </svg>
  );
}

export default function LayoutPicker({
  value,
  update,
  compact = false,
}: {
  value: ReceiptLayout;
  update: Update;
  compact?: boolean;
}) {
  const selected = getReceiptLayout(value);
  return (
    <section aria-label="票面布局" className="min-w-0">
      <Select
        fullWidth
        variant={compact ? "secondary" : "primary"}
        value={selected.id}
        onChange={(key) => {
          if (key !== null) update({ layout: getReceiptLayout(key).id });
        }}
      >
        <Label>票面布局</Label>
        <Select.Trigger>
          <Select.Value>
            <span className="flex min-w-0 items-center gap-2">
              <span className={compact ? "hidden min-[360px]:flex" : "flex"}>
                <LayoutDiagram id={selected.id} size={20} />
              </span>
              <span className="truncate max-[24rem]:text-sm" title={selected.name}>
                {selected.name}
              </span>
              {!compact && (
                <span className="text-xs text-muted tabular-nums">{selected.width} px</span>
              )}
            </span>
          </Select.Value>
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {LAYOUT_GROUPS.map((group) => (
              <ListBox.Section key={group.id}>
                <Header>{group.name}</Header>
                {RECEIPT_LAYOUTS.filter((layout) => layout.group === group.id).map((layout) => (
                  <ListBox.Item key={layout.id} id={layout.id} textValue={layout.name}>
                    <LayoutDiagram id={layout.id} size={36} />
                    <div className="flex min-w-0 flex-col">
                      <Label>
                        {layout.name} · {layout.width} px
                      </Label>
                      <Description>{layout.description}</Description>
                    </div>
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox.Section>
            ))}
          </ListBox>
        </Select.Popover>
        {!compact && <Description>仅调整排版和导出宽度，保留模块顺序与 DIY 设置。</Description>}
      </Select>
    </section>
  );
}
