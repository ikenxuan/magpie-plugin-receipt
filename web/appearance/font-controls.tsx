import {
  Accordion,
  Autocomplete,
  Description,
  EmptyState,
  Header,
  Label,
  ListBox,
  SearchField,
  Select,
  useFilter,
} from "@heroui/react";
import { useMemo, useState, type ReactNode } from "react";
import {
  BUILTIN_FONT_IDS,
  FONT_CATEGORIES,
  FONT_REGIONS,
  FONTS,
  customFontFamily,
  receiptFontFamily,
  type BuiltinFont,
  type CustomFont,
  type FontCategoryId,
  type FontRegion,
} from "../domain/fonts.ts";
import type { Options, Update } from "../platform/settings.ts";

type FontChoice = Pick<BuiltinFont, "id" | "name" | "family" | "description"> & {
  category?: FontCategoryId;
};

type FontGroup = { id: string; label: string; items: FontChoice[] };

const presetGroups: FontGroup[] = FONT_CATEGORIES.map(({ id, label }) => ({
  id,
  label,
  items: FONTS.filter((font) => font.category === id),
}));

function fontGroups(fontId: string, customFonts: CustomFont[]) {
  const custom: FontChoice[] = customFonts.map((font) => ({
    id: font.id,
    name: font.name,
    family: customFontFamily(font.assetId),
    description: "已导入的本地字体",
  }));
  const groups = [...presetGroups];
  if (custom.length) groups.push({ id: "custom", label: "自定义字体", items: custom });

  const current =
    FONTS.find((font) => font.id === fontId) ?? custom.find((font) => font.id === fontId);
  const regionGroups: FontGroup[] = [
    {
      id: "inherit",
      label: "继承默认字体",
      items: [
        {
          id: "inherit",
          name: "跟随默认字体",
          family: current?.family ?? "Instrument Sans",
          category: current?.category,
          description: "沿用上方的默认字体",
        },
      ],
    },
    ...groups,
  ];
  return { groups, regionGroups };
}

function FontPicker({
  compact,
  dataTestId,
  label,
  searchLabel,
  selectedId,
  groups,
  onSelect,
}: {
  compact: boolean;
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
      variant={compact ? "secondary" : "primary"}
      selectionMode="single"
      value={selectedId}
      onChange={(key) => {
        if (key !== null && !Array.isArray(key)) onSelect(String(key));
      }}
    >
      <Label>{label}</Label>
      <Autocomplete.Trigger>
        <Autocomplete.Value>
          <span className="block max-w-48 min-w-0 truncate" title={selected?.name}>
            {selected?.name || "选择字体"}
          </span>
        </Autocomplete.Value>
        <Autocomplete.Indicator />
      </Autocomplete.Trigger>
      <Autocomplete.Popover>
        <Autocomplete.Filter filter={contains}>
          <SearchField autoFocus={!compact} variant="secondary" aria-label={searchLabel}>
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder="搜索字体或分组…" />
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
                  <ListBox.Item
                    key={font.id}
                    id={font.id}
                    textValue={`${font.name} ${group.label} ${group.id === "cjk" ? font.family : ""}`}
                  >
                    <div className="grid min-w-0 flex-1 grid-cols-1">
                      <Label>
                        <span className="block min-w-0 truncate" title={font.name}>
                          {font.name}
                        </span>
                      </Label>
                      <Description aria-hidden="true">
                        <span className="block min-w-0 truncate">
                          <span
                            style={{ fontFamily: receiptFontFamily(font.family, font.category) }}
                          >
                            {font.category === "cjk"
                              ? "今日账单 · ¥ 2,048.50"
                              : "AaBb · 0123456789 · ¥ 2,048.50"}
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

export default function FontControls({
  options,
  update,
  compact,
  children,
}: {
  options: Options;
  update: Update;
  compact: boolean;
  children: ReactNode;
}) {
  const [activeRegion, setActiveRegion] = useState(FONT_REGIONS[0]);
  const { groups, regionGroups } = useMemo(
    () => fontGroups(options.fontId, options.customFonts),
    [options.fontId, options.customFonts],
  );
  const validIds = new Set([...BUILTIN_FONT_IDS, ...options.customFonts.map((font) => font.id)]);
  const regionPicker = (region: FontRegion) => (
    <FontPicker
      key={region.id}
      compact={compact}
      groups={regionGroups}
      label={compact ? `${region.label}字体` : region.label}
      searchLabel={`搜索${region.label}`}
      selectedId={options.fontRegions[region.id]}
      onSelect={(fontId) => {
        if (fontId === "inherit" || validIds.has(fontId)) {
          update({ fontRegions: { ...options.fontRegions, [region.id]: fontId } });
        }
      }}
    />
  );

  return (
    <>
      <section aria-label="字体" className="grid min-w-0 grid-cols-1 gap-3">
        {!compact && <h2 className="m-0 text-base font-medium">字体</h2>}
        <FontPicker
          compact={compact}
          dataTestId="font-default"
          groups={groups}
          label="默认字体"
          searchLabel="搜索默认字体"
          selectedId={options.fontId}
          onSelect={(fontId) => {
            if (validIds.has(fontId)) update({ fontId });
          }}
        />
        {compact ? (
          <Accordion variant="surface">
            <Accordion.Item id="font-regions">
              <Accordion.Heading>
                <Accordion.Trigger>
                  分区字体
                  <Accordion.Indicator />
                </Accordion.Trigger>
              </Accordion.Heading>
              <Accordion.Panel>
                <Accordion.Body>
                  <div className="grid min-w-0 grid-cols-1 gap-3">
                    <Select
                      fullWidth
                      variant="secondary"
                      value={activeRegion.id}
                      onChange={(key) => {
                        const region = FONT_REGIONS.find(({ id }) => id === key);
                        if (region) setActiveRegion(region);
                      }}
                    >
                      <Label>票面区域</Label>
                      <Select.Trigger>
                        <Select.Value>{activeRegion.label}</Select.Value>
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {FONT_REGIONS.map(({ id, label, description }) => (
                            <ListBox.Item key={id} id={id} textValue={label}>
                              <div className="flex min-w-0 flex-col">
                                <Label>{label}</Label>
                                <Description>{description}</Description>
                              </div>
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select>
                    {regionPicker(activeRegion)}
                  </div>
                </Accordion.Body>
              </Accordion.Panel>
            </Accordion.Item>
            <Accordion.Item id="font-management">
              <Accordion.Heading>
                <Accordion.Trigger>
                  字体管理
                  <Accordion.Indicator />
                </Accordion.Trigger>
              </Accordion.Heading>
              <Accordion.Panel>
                <Accordion.Body>{children}</Accordion.Body>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        ) : (
          <>
            <p className="m-0 text-xs leading-relaxed text-muted">
              内置 {FONTS.length} 款离线字体。可按名称或分组搜索，也可为各区域单独指定字体。
            </p>
            <div className="grid min-w-0 grid-cols-2 gap-3">{FONT_REGIONS.map(regionPicker)}</div>
          </>
        )}
      </section>
      {!compact && (
        <section aria-label="字体管理" className="grid min-w-0 gap-3">
          <h2 className="m-0 text-base font-medium">字体管理</h2>
          {children}
        </section>
      )}
    </>
  );
}
