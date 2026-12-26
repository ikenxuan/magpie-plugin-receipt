import {
  Autocomplete,
  Description,
  EmptyState,
  Header,
  Label,
  ListBox,
  SearchField,
  useFilter,
} from "@heroui/react";
import {
  BUILTIN_FONT_IDS,
  FONT_CATEGORIES,
  FONT_REGIONS,
  FONTS,
  customFontFamily,
  type FontCategoryId,
  type FontRegion,
  type FontRegionId,
} from "../domain/core.ts";
import type { Options, Update } from "../platform/settings.ts";

type FontChoice = {
  id: string;
  label: string;
  family: string;
  category: FontCategoryId | "custom" | "inherit";
  description: string;
};

type FontGroup = { id: string; label: string; items: FontChoice[] };

function fontGroups(options: Options, region?: FontRegion): FontGroup[] {
  const builtins: FontChoice[] = FONTS.map((font) => ({
    id: font.id,
    label: font.name,
    family: font.family,
    category: font.category,
    description: font.description,
  }));
  const custom: FontChoice[] = options.customFonts.map((font) => ({
    id: font.id,
    label: font.name,
    family: customFontFamily(font.assetId),
    category: "custom",
    description: "已导入的本地字体",
  }));
  const groups: FontGroup[] = [];

  if (region) {
    groups.push({
      id: "inherit",
      label: "继承默认字体",
      items: [
        {
          id: "inherit",
          label: "跟随默认字体",
          family:
            [...builtins, ...custom].find((font) => font.id === options.fontId)?.family ||
            "sans-serif",
          category: "inherit",
          description: "沿用上方的默认字体",
        },
      ],
    });
  }

  for (const category of FONT_CATEGORIES) {
    const items = builtins.filter((font) => font.category === category.id);
    if (items.length) groups.push({ id: category.id, label: category.label, items });
  }

  if (custom.length) groups.push({ id: "custom", label: "自定义字体", items: custom });
  return groups;
}

function FontPicker({
  dataTestId,
  label,
  searchLabel,
  selectedId,
  groups,
  onSelect,
}: {
  dataTestId?: string;
  label: string;
  searchLabel: string;
  selectedId: string;
  groups: FontGroup[];
  onSelect: (value: string) => void;
}) {
  const { contains } = useFilter({ sensitivity: "base" });
  const items = groups.flatMap((group) => group.items);
  const selected = items.find((font) => font.id === selectedId) ?? items[0];

  return (
    <Autocomplete
      data-testid={dataTestId}
      fullWidth
      selectionMode="single"
      value={selectedId}
      onChange={(key) => {
        if (key !== null && !Array.isArray(key)) onSelect(String(key));
      }}
    >
      <Label>{label}</Label>
      <Autocomplete.Trigger>
        <Autocomplete.Value>
          <span className="block max-w-48 min-w-0 truncate" title={selected?.label}>
            {selected?.label || "选择字体"}
          </span>
        </Autocomplete.Value>
        <Autocomplete.Indicator />
      </Autocomplete.Trigger>
      <Autocomplete.Popover>
        <Autocomplete.Filter filter={contains}>
          <SearchField autoFocus variant="secondary" aria-label={searchLabel}>
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder="搜索字体名称…" />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <ListBox
            aria-label={`${label}结果`}
            renderEmptyState={() => <EmptyState>没有匹配的字体。</EmptyState>}
          >
            {groups.map((group) => (
              <ListBox.Section key={group.id}>
                <Header>{group.label}</Header>
                {group.items.map((font) => (
                  <ListBox.Item key={font.id} id={font.id} textValue={font.label}>
                    <div className="grid min-w-0 flex-1 grid-cols-1">
                      <Label>
                        <span className="block min-w-0 truncate" title={font.label}>
                          {font.label}
                        </span>
                      </Label>
                      <Description aria-hidden="true">
                        <span className="block min-w-0 truncate">
                          <span style={{ fontFamily: `"${font.family}", sans-serif` }}>
                            AaBb · 0123456789 · ¥ 2,048.50
                          </span>
                          <span> · {font.description}</span>
                        </span>
                      </Description>
                    </div>
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox.Section>
            ))}
          </ListBox>
        </Autocomplete.Filter>
      </Autocomplete.Popover>
    </Autocomplete>
  );
}

export default function FontControls({ options, update }: { options: Options; update: Update }) {
  const builtins = fontGroups(options);
  const validIds = new Set([...BUILTIN_FONT_IDS, ...options.customFonts.map((font) => font.id)]);

  return (
    <section aria-label="字体" className="grid min-w-0 gap-3">
      <h2 className="m-0 text-base font-medium">字体</h2>
      <div className="grid min-w-0 grid-cols-1 gap-4">
        <FontPicker
          dataTestId="font-default"
          groups={builtins}
          label="默认字体"
          searchLabel="搜索默认字体"
          selectedId={options.fontId}
          onSelect={(fontId) => {
            if (validIds.has(fontId)) update({ fontId });
          }}
        />
        <p className="m-0 text-xs leading-relaxed text-muted">
          下拉项按字体家族分组，示例直接使用对应字体预览。票面区域可以单独指定字体。
        </p>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
          {FONT_REGIONS.map((region: FontRegion) => (
            <FontPicker
              key={region.id}
              groups={fontGroups(options, region)}
              label={region.label}
              searchLabel={`搜索${region.label}`}
              selectedId={options.fontRegions[region.id]}
              onSelect={(fontId) => {
                if (fontId === "inherit" || validIds.has(fontId)) {
                  update({
                    fontRegions: { ...options.fontRegions, [region.id as FontRegionId]: fontId },
                  });
                }
              }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
