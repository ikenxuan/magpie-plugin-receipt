import { useEffect, useLayoutEffect, useRef, useState, type JSX } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import {
  Alert, Autocomplete, Button, Card, Checkbox, ColorArea, ColorField, ColorPicker, ColorSlider,
  ColorSwatch, ColorSwatchPicker, Description, Input, I18nProvider, Label, Link,
  EmptyState, ListBox, Meter, Modal, NumberField, ScrollShadow, SearchField, Select, Spinner, Tabs, TextField, parseColor, useFilter,
} from "@heroui/react";
import { FileTrigger } from "react-aria-components";
import { ArrowDown, ArrowUp, Check, Clipboard, Download, Moon, RefreshCw, ReceiptText, Sun, Trash2 } from "lucide-react";
import {
  FONT_REGIONS, BUILTIN_FONT_IDS, FONTS, RECEIPT_BASE_WIDTH,
  type ModelCatalogEntry, type ModelMapping, type PriceConfig,
  type QuickPeriod, type ReceiptModule, type UsageSelection, type UsageSummary,
} from "./core.ts";
import ModelConfig, { type ModelConfigProps } from "./model-config.tsx";
import PeriodControls from "./period-controls.tsx";
import Receipt, { formatTokens } from "./receipt.tsx";
import { copyReceipt } from "./clipboard.ts";
import { copyImageToBridge, message, standalone } from "./runtime.ts";
import { type Options, type Update } from "./settings.ts";

gsap.registerPlugin(useGSAP);

const SETTINGS = [{ id: "overview", label: "概览" }, { id: "models", label: "模型" }, { id: "content", label: "内容" }, { id: "appearance", label: "外观" }, { id: "modules", label: "模块" }, { id: "export", label: "导出" }];
const CURRENCIES = [{ id: "auto", label: "自动 · Magpie" }, { id: "USD", label: "USD · 美元" }, { id: "CNY", label: "CNY · 人民币" }];
const TOKEN_FORMATS = [{ id: "grouped", label: "分组数字 · 1,234" }, { id: "compact", label: "紧凑单位 · 1.2K" }, { id: "full", label: "完整单位 · 1,234 tokens" }];
const TOKEN_UNITS = [{ id: "auto", label: "自动 · K / M / B" }, { id: "tokens", label: "Token" }, { id: "thousands", label: "千 Token" }, { id: "millions", label: "百万 Token" }, { id: "billions", label: "十亿 Token" }];
const BACKGROUNDS = [{ id: "paper", label: "暖白纸张" }, { id: "solid", label: "纯色背景" }, { id: "image", label: "自定义图片" }, { id: "transparent", label: "透明背景" }];
const EXPORT_FORMATS = [{ id: "png", label: "PNG · 透明背景" }, { id: "jpeg", label: "JPEG · 白色背景" }, { id: "webp", label: "WebP · 小体积" }, { id: "svg", label: "SVG · 矢量" }];
const EXPORT_SCALES = [1, 2, 3, 4].map((scale) => ({ id: String(scale), label: `${scale}× · ${scale * RECEIPT_BASE_WIDTH} px` }));
const RECEIPT_SCALE = RECEIPT_BASE_WIDTH;

function OverviewPanel({ summary, selection, options, money }: {
  summary: UsageSummary | null;
  selection: UsageSelection;
  options: Options;
  money: (usd: number) => string;
}): JSX.Element {
  if (!summary) {
    return <div aria-label="账单概览" className="grid min-w-0 gap-4">
      <div className="grid gap-1"><h2 className="m-0 text-base font-semibold">账单概览</h2><p className="m-0 text-xs text-muted">选定周期的费用、调用与 Token 汇总。</p></div>
      <EmptyState>等待账单数据。连接数据源后，此处会显示选定周期的关键指标。</EmptyState>
    </div>;
  }

  const succeeded = Math.max(0, summary.calls - summary.errors);
  const successRate = summary.calls > 0 ? (succeeded / summary.calls) * 100 : 0;
  const leaders = summary.agents.slice(0, 4);
  const periodLabel = selection.period === "all"
    ? "全部历史"
    : selection.period === "range" && selection.from && selection.to
      ? `${selection.from} — ${selection.to}`
      : selection.period === "day"
        ? (selection.date || summary.date)
        : selection.period === "week" ? "近 7 日" : "近 30 日";
  const metrics = [
    { label: "总费用", value: money(summary.cost), detail: `${summary.calls.toLocaleString("zh-CN")} 次调用` },
    { label: "Token 合计", value: formatTokens(summary.totalTokens, options), detail: `输入 ${formatTokens(summary.input, options)} · 输出 ${formatTokens(summary.output, options)}` },
    { label: "成功调用", value: succeeded.toLocaleString("zh-CN"), detail: summary.calls ? `${successRate.toFixed(1)}% 成功率` : "当前区间暂无调用" },
    { label: "错误调用", value: summary.errors.toLocaleString("zh-CN"), detail: summary.unpriced ? `${summary.unpriced.toLocaleString("zh-CN")} 次未计价` : "未发现缺价调用" },
  ];

  return <section aria-label="账单概览" className="grid min-w-0 gap-5">
    <header className="grid gap-1">
      <h2 className="m-0 text-base font-semibold">账单概览</h2>
      <p className="m-0 truncate text-xs text-muted" title={periodLabel}>{periodLabel} · 数据更新于 {new Date(summary.capturedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</p>
    </header>
    {summary.errors > 0 ? <Alert status="warning"><Alert.Indicator /><Alert.Content><Alert.Title>{summary.errors.toLocaleString("zh-CN")} 次错误调用</Alert.Title><Alert.Description>费用统计按当前上游返回记录计算。</Alert.Description></Alert.Content></Alert> : null}
    <div className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-5">
      {metrics.map((metric) => <div className="grid min-w-0 gap-1" key={metric.label}>
        <span className="text-xs text-muted">{metric.label}</span>
        <strong className="truncate text-lg font-semibold tabular-nums text-foreground" title={metric.value}>{metric.value}</strong>
        <span className="truncate text-xs text-muted" title={metric.detail}>{metric.detail}</span>
      </div>)}
    </div>
    {summary.calls > 0 && <Meter aria-label="调用成功率" color={summary.errors ? "warning" : "success"} maxValue={100} minValue={0} value={successRate}>
      <div className="flex items-center justify-between gap-3"><Label>调用成功率</Label><Meter.Output /></div>
      <Meter.Track><Meter.Fill /></Meter.Track>
    </Meter>}
    <div className="grid min-w-0 gap-3">
      <div className="flex items-center justify-between gap-3"><h3 className="m-0 text-sm font-semibold">应用费用</h3><span className="text-xs text-muted">前 {leaders.length} 项</span></div>
      {leaders.length ? <ul className="m-0 grid min-w-0 gap-3 p-0" aria-label="应用费用排行">
        {leaders.map((agent) => <li className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1" key={agent.id}>
          <span className="truncate text-sm font-medium" title={agent.name}>{agent.name}</span>
          <span className="text-right font-mono text-sm tabular-nums">{money(agent.cost)}</span>
          <div className="col-span-2"><Meter aria-label={`${agent.name} 费用占比`} maxValue={summary.cost > 0 ? summary.cost : 1} minValue={0} value={summary.cost > 0 ? Math.min(summary.cost, agent.cost) : 0}>
            <Meter.Track><Meter.Fill /></Meter.Track>
          </Meter></div>
        </li>)}
      </ul> : <p className="m-0 text-sm text-muted">当前周期暂无应用分项。</p>}
    </div>
    {summary.models.length ? <p className="m-0 truncate text-xs text-muted" title={summary.models.map((model) => model.name || model.model).join("、")}>
      涉及 {summary.models.length} 个模型 · 共 {summary.providers.length} 个供应商
    </p> : null}
  </section>;
}

function SettingsPager({ section, onSection, pages }: {
  section: string; onSection(value: string): void; pages: Record<string, JSX.Element>;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState<{ from: string; offset: number } | null>(null);
  const select = (next: string) => {
    if (next === section) return;
    const current = stage.current?.querySelector<HTMLElement>(`[data-settings-page="${section}"]`);
    const scroller = stage.current?.closest<HTMLElement>('[data-slot="scroll-shadow"]');
    const tabs = stage.current?.parentElement;
    if (tabs && scroller) {
      const hidden = scroller.getBoundingClientRect().top - tabs.getBoundingClientRect().top;
      if (hidden > 0) scroller.scrollTop -= hidden;
    }
    const offset = slide?.from === next && current ? Number(gsap.getProperty(current, "xPercent")) : 0;
    setSlide({ from: section, offset });
    onSection(next);
  };

  useGSAP(() => {
    if (!slide) return;
    const index = (id: string) => SETTINGS.findIndex((item) => item.id === id);
    const distance = index(section) > index(slide.from) ? 100 : -100;
    const media = gsap.matchMedia();
    media.add({ reduce: "(prefers-reduced-motion: reduce)", motion: "(prefers-reduced-motion: no-preference)" }, (context) => {
      if (context.conditions?.reduce) {
        setSlide(null);
        return;
      }
      const previous = stage.current?.querySelector(`[data-settings-page="${slide.from}"]`);
      const next = stage.current?.querySelector(`[data-settings-page="${section}"]`);
      if (!previous || !next) return;
      gsap.timeline({ defaults: { ease: "power2.inOut", duration: 0.36 }, onComplete: () => setSlide(null) })
        .fromTo(previous, { xPercent: slide.offset }, { xPercent: -distance }, 0)
        .fromTo(next, { xPercent: slide.offset + distance }, { xPercent: 0 }, 0);
    });
    return () => media.revert();
  }, { scope: stage, dependencies: [section, slide], revertOnUpdate: true });

  return <Tabs selectedKey={section} onSelectionChange={(key) => select(String(key))}>
    <div className="sticky top-0 z-20 min-w-0 bg-background">
      <Tabs.ListContainer>
        <Tabs.List aria-label="工作台设置分类">
          {SETTINGS.map((item) => <Tabs.Tab key={item.id} id={item.id} data-settings-tab={item.id}>{item.label}<Tabs.Indicator /></Tabs.Tab>)}
        </Tabs.List>
      </Tabs.ListContainer>
    </div>
    <div ref={stage} data-settings-pages className="grid min-w-0 grid-cols-1 items-start overflow-clip">
      {SETTINGS.filter(({ id }) => id === section || id === slide?.from).map(({ id }) => (
        <div key={id} data-settings-page={id} className="col-start-1 row-start-1 min-w-0">
          <Tabs.Panel id={id} shouldForceMount={id !== section}>{pages[id]}</Tabs.Panel>
        </div>
      ))}
    </div>
  </Tabs>;
}

function SettingsTabs({ section, onSection, options, update, onFont, removeFont, fontStatus, setApplyUploadedFont, applyUploadedFont, assets, onBackground, backgroundStatus, setBackgroundStatus, moveModule, toggleModule, renameModule, busy, preparing, summary, selection, money, format, setFormat, scale, setScale, exportStatus, onExport, onCopy, modelProps }: {
  section: string; onSection(value: string): void; options: Options; update: Update;
  onFont(file?: File): void; removeFont(id: string): void; fontStatus: string;
  setApplyUploadedFont(value: boolean): void; applyUploadedFont: boolean;
  assets: WorkspaceProps["assets"]; onBackground(file?: File): void;
  backgroundStatus: string; setBackgroundStatus(value: string): void;
  moveModule(id: string, direction: number): void; toggleModule(id: string): void; renameModule(id: string, title: string): void;
  busy: boolean; preparing: boolean; summary: UsageSummary | null; selection: UsageSelection; money(usd: number): string; format: string; setFormat(value: string): void;
  scale: number; setScale(value: number): void; exportStatus: string; onExport(): void; onCopy(): void;
  modelProps: ModelConfigProps;
}) {
  const { contains } = useFilter({ sensitivity: "base" });
  const presets = ["#fffdf7", "#f3f4f6", "#e5e7eb", "#111827", "#374151", "#6b7280", "#b91c1c", "#dc2626", "#ea580c", "#d97706", "#15803d", "#0f766e", "#0369a1", "#2563eb", "#6d28d9", "#be185d"];
  const fontItems = [...FONTS, ...options.customFonts].map((font) => ({ id: font.id, label: font.name }));
  const pages = {
    overview: <div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5"><OverviewPanel money={money} options={options} selection={selection} summary={summary} /></div>,
    models: <div className="settings-panel grid min-w-0 content-start gap-4 p-4 sm:p-5"><ModelConfig {...modelProps} /></div>,
    content: <div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5">
      <section aria-label="票头文案" className="grid min-w-0 gap-3"><h2 className="m-0 text-base font-medium">票头文案</h2><div className="grid min-w-0 gap-4"><TextField fullWidth><Label>店面名称</Label><Input id="brand-name" fullWidth aria-label="店面名称" value={options.brand} maxLength={40} onChange={(event) => update({ brand: event.currentTarget.value })} /></TextField><TextField fullWidth><Label>小票标题</Label><Input fullWidth aria-label="小票标题" value={options.receiptTitle} maxLength={40} onChange={(event) => update({ receiptTitle: event.currentTarget.value })} /><Description>留空则按日、周、月或全部历史自动命名</Description></TextField><TextField fullWidth><Label>自定义备注</Label><Input fullWidth aria-label="自定义备注" value={options.note} maxLength={100} onChange={(event) => update({ note: event.currentTarget.value })} /></TextField></div></section>
      <section aria-label="金额和 Token" className="grid min-w-0 gap-3"><h2 className="m-0 text-base font-medium">金额和 Token</h2><div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">{[
        { label: "显示货币", value: options.currency, items: CURRENCIES, change: (value: string) => update({ currency: value }) },
        { label: "金额小数位", value: String(options.decimals), items: [2, 3, 4, 6].map((digits) => ({ id: String(digits), label: `${digits} 位小数` })), change: (value: string) => update({ decimals: Number(value) }) },
        { label: "Token 显示格式", value: options.tokenFormat, items: TOKEN_FORMATS, change: (value: string) => update({ tokenFormat: value }) },
        { label: "Token 单位换算", value: options.tokenUnit, items: TOKEN_UNITS, change: (value: string) => update({ tokenUnit: value }) },
      ].map((choice) => <Select key={choice.label} fullWidth selectedKey={choice.value} onSelectionChange={(key) => { if (key !== null) choice.change(String(key)); }}>
        <Label>{choice.label}</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
        <Select.Popover><ListBox>{choice.items.map((item) => <ListBox.Item key={item.id} id={item.id} textValue={item.label}><span className="block min-w-0 truncate" title={item.label}>{item.label}</span><ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></Select.Popover>
      </Select>)}</div></section>
      <section aria-label="字体" className="grid min-w-0 gap-3"><h2 className="m-0 text-base font-medium">字体</h2><div className="grid min-w-0 grid-cols-1 gap-4">
        <Autocomplete data-testid="font-default" fullWidth selectionMode="single" value={options.fontId} onChange={(key) => { if (key !== null && !Array.isArray(key)) { const value = String(key); if (BUILTIN_FONT_IDS.includes(value) || options.customFonts.some((font) => font.id === value)) update({ fontId: value }); } }}>
          <Label>默认字体</Label>
          <Autocomplete.Trigger><Autocomplete.Value>{({ defaultChildren, isPlaceholder, state }) => isPlaceholder ? defaultChildren : <span className="block max-w-48 min-w-0 truncate" title={String(state.selectedItems[0]?.textValue || "")}>{state.selectedItems[0]?.textValue}</span>}</Autocomplete.Value><Autocomplete.Indicator /></Autocomplete.Trigger>
          <Autocomplete.Popover><Autocomplete.Filter filter={contains}>
            <SearchField autoFocus variant="secondary" aria-label="搜索默认字体"><SearchField.Group><SearchField.SearchIcon /><SearchField.Input placeholder="搜索字体名称…" /><SearchField.ClearButton /></SearchField.Group></SearchField>
            <ListBox aria-label="默认字体结果" renderEmptyState={() => <EmptyState>没有匹配的字体。</EmptyState>}>
              {fontItems.map((font) => <ListBox.Item key={font.id} id={font.id} textValue={font.label}><span className="min-w-0 truncate" title={font.label}>{font.label}</span><ListBox.ItemIndicator /></ListBox.Item>)}
            </ListBox>
          </Autocomplete.Filter></Autocomplete.Popover>
        </Autocomplete>
        <p className="m-0 text-xs leading-relaxed text-muted">票面区域可以单独跟随默认字体或指定字体。</p>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]">{FONT_REGIONS.map((region) => {
          const items = [{ id: "inherit", label: "跟随默认字体" }, ...fontItems];
          return <Autocomplete key={region.id} fullWidth selectionMode="single" value={options.fontRegions[region.id]} onChange={(key) => { if (key !== null && !Array.isArray(key)) update({ fontRegions: { ...options.fontRegions, [region.id]: String(key) } }); }}>
            <Label>{region.label}</Label>
            <Autocomplete.Trigger><Autocomplete.Value>{({ defaultChildren, isPlaceholder, state }) => isPlaceholder ? defaultChildren : <span className="block max-w-48 min-w-0 truncate" title={String(state.selectedItems[0]?.textValue || "")}>{state.selectedItems[0]?.textValue}</span>}</Autocomplete.Value><Autocomplete.Indicator /></Autocomplete.Trigger>
            <Autocomplete.Popover><Autocomplete.Filter filter={contains}>
              <SearchField autoFocus variant="secondary" aria-label={`搜索${region.label}`}><SearchField.Group><SearchField.SearchIcon /><SearchField.Input placeholder="搜索字体名称…" /><SearchField.ClearButton /></SearchField.Group></SearchField>
              <ListBox aria-label={`${region.label}字体结果`} renderEmptyState={() => <EmptyState>没有匹配的字体。</EmptyState>}>
                {items.map((font) => <ListBox.Item key={font.id} id={font.id} textValue={font.label}><span className="min-w-0 truncate" title={font.label}>{font.label}</span><ListBox.ItemIndicator /></ListBox.Item>)}
              </ListBox>
            </Autocomplete.Filter></Autocomplete.Popover>
          </Autocomplete>;
        })}</div>
      </div></section>
      <section aria-label="自定义字体" className="grid min-w-0 gap-3"><h2 className="m-0 text-base font-medium">自定义字体</h2><div className="grid min-w-0 gap-4"><div className="grid min-w-0 gap-3"><div className="grid gap-2"><p className="m-0 text-sm font-medium">上传字体 · WOFF / WOFF2 / TTF / OTF</p><FileTrigger aria-label="上传自定义字体" acceptedFileTypes={["font/woff", "font/woff2", "font/ttf", "font/otf"]} onSelect={(files) => onFont(files?.[0])}><Button variant="secondary">选择字体文件</Button></FileTrigger></div><Checkbox isSelected={applyUploadedFont} onChange={setApplyUploadedFont}><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>上传后设为默认字体</Checkbox.Content></Checkbox></div><ul className="m-0 grid gap-2 p-0" aria-label="自定义字体">{options.customFonts.map((font) => <li key={font.id} className="flex min-w-0 items-center justify-between gap-2 bg-surface-secondary p-3"><span className="min-w-0 break-words text-sm">{font.name}</span><Button aria-label={`删除字体 ${font.name}`} isIconOnly variant="tertiary" onPress={() => removeFont(font.id)}><Trash2 aria-hidden="true" className="size-4" /></Button></li>)}</ul><p className="m-0 text-xs text-muted" role="status">{fontStatus}</p></div></section>
    </div>,
    appearance: <div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5">
      <section aria-label="配色" className="grid min-w-0 gap-3"><h2 className="m-0 text-base font-medium">配色</h2><div className="flex flex-wrap gap-4">{[
        { label: "纸张", value: options.paper, change: (value: string) => update({ paper: value }) },
        { label: "文字", value: options.ink, change: (value: string) => update({ ink: value }) },
        { label: "强调色", value: options.accent, change: (value: string) => update({ accent: value }) },
      ].map(({ label, value, change }) => <div className="flex flex-col gap-4" key={label}>
        <ColorPicker value={parseColor(value)} onChange={(next) => change(next.toString("hex").toLowerCase())}>
          <ColorPicker.Trigger><ColorSwatch size="lg" /><Label>{label}</Label></ColorPicker.Trigger>
          <ColorPicker.Popover className="max-w-62 gap-2">
            <ColorSwatchPicker aria-label={`${label}预设颜色`} className="justify-center pt-2" size="xs">{presets.map((preset) => <ColorSwatchPicker.Item key={preset} aria-label={`选择颜色 ${preset}`} color={preset}><ColorSwatchPicker.Swatch /></ColorSwatchPicker.Item>)}</ColorSwatchPicker>
            <ColorArea aria-label={`${label}颜色区域`} className="max-w-full" colorSpace="hsb" xChannel="saturation" yChannel="brightness"><ColorArea.Thumb /></ColorArea>
            <ColorSlider aria-label={`${label}色相`} channel="hue" className="gap-1 px-1" colorSpace="hsb"><Label>色相</Label><ColorSlider.Output className="text-muted" /><ColorSlider.Track><ColorSlider.Thumb /></ColorSlider.Track></ColorSlider>
            <ColorField aria-label={`${label}十六进制颜色`}><ColorField.Group variant="secondary"><ColorField.Prefix><ColorSwatch size="xs" /></ColorField.Prefix><ColorField.Input /></ColorField.Group></ColorField>
          </ColorPicker.Popover>
        </ColorPicker>
      </div>)}</div></section>
      <section aria-label="纸张背景" className="grid min-w-0 gap-3"><h2 className="m-0 text-base font-medium">纸张背景</h2><div className="grid min-w-0 gap-4">
        {[{ label: "背景方式", value: options.background, items: BACKGROUNDS, change: (background: string) => update({ background: background === "image" && !options.backgroundId ? "paper" : background }) }, { label: "图片铺排", value: options.backgroundFit, items: [{ id: "cover", label: "铺满票面" }, { id: "contain", label: "完整显示" }, { id: "repeat", label: "平铺纹理" }], change: (backgroundFit: string) => update({ backgroundFit }) }].map((choice) => <Select key={choice.label} fullWidth selectedKey={choice.value} onSelectionChange={(key) => { if (key !== null) choice.change(String(key)); }}>
          <Label>{choice.label}</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger><Select.Popover><ListBox>{choice.items.map((item) => <ListBox.Item key={item.id} id={item.id} textValue={item.label}><span className="block min-w-0 truncate" title={item.label}>{item.label}</span><ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></Select.Popover>
        </Select>)}
        <div className="grid gap-2"><p className="m-0 text-sm font-medium">上传纸张图片 · PNG / JPEG / WebP</p><FileTrigger aria-label="上传纸张背景图片" acceptedFileTypes={["image/png", "image/jpeg", "image/webp"]} onSelect={(files) => onBackground(files?.[0])}><Button variant="secondary">选择背景图片</Button></FileTrigger></div>
        <Button variant="tertiary" onPress={() => { update({ background: "paper", backgroundId: "" }); setBackgroundStatus("已移除自定义背景。"); }}>移除背景图片</Button><p className="m-0 text-xs text-muted" role="status">{backgroundStatus || assets.backgroundError}</p>
      </div></section>
    </div>,
    modules: <div className="settings-panel grid min-w-0 content-start gap-4 p-4 sm:p-5">
      <section aria-label="已启用模块" className="grid min-w-0 gap-3"><h2 className="m-0 text-base font-medium">已启用模块</h2><div className="grid min-w-0 gap-3"><p className="m-0 text-xs text-muted">使用上下按钮调整票面顺序，也可以用键盘移动。</p><ol className="m-0 grid list-none gap-2 p-0" aria-label="票面图层顺序">{options.modules.filter((module) => module.enabled).map((module, index, enabled) => <li key={module.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2 bg-surface-secondary p-3">
        <div className="grid min-w-0 gap-2"><TextField fullWidth><Label>{module.label}显示名称</Label><Input fullWidth aria-label={`${module.label}显示名称`} maxLength={48} value={module.title || module.label} onChange={(event) => renameModule(module.id, event.currentTarget.value)} /></TextField><p className="m-0 text-xs text-muted">{module.description}</p></div>
        <div className="grid grid-cols-2 gap-1"><Button isIconOnly aria-label={`上移${module.title}`} isDisabled={index === 0} onPress={() => moveModule(module.id, -1)} variant="tertiary"><ArrowUp aria-hidden="true" className="size-4" /></Button><Button isIconOnly aria-label={`下移${module.title}`} isDisabled={index === enabled.length - 1} onPress={() => moveModule(module.id, 1)} variant="tertiary"><ArrowDown aria-hidden="true" className="size-4" /></Button><div className="col-span-2"><Button onPress={() => toggleModule(module.id)} variant="tertiary">从票面移除</Button></div></div>
      </li>)}</ol></div></section>
      <section aria-label="模块库" className="grid min-w-0 gap-3"><h2 className="m-0 text-base font-medium">模块库</h2><ul className="m-0 grid list-none gap-2 p-0">{options.modules.filter((module) => !module.enabled).map((module) => <li key={module.id} className="flex min-w-0 items-center justify-between gap-2 bg-surface-secondary p-3"><div className="min-w-0"><p className="m-0 text-sm font-medium">{module.title || module.label}</p><p className="text-xs text-muted">{module.description}</p></div><Button variant="secondary" onPress={() => toggleModule(module.id)}>添加</Button></li>)}</ul></section>
      {options.modules.some((module) => module.enabled && module.id === "barcode") && <NumberField minValue={64} maxValue={240} value={options.barcodeHeight} onChange={(barcodeHeight) => update({ barcodeHeight: Math.max(64, Math.min(240, barcodeHeight || 128)) })}><Label>条形码高度 · px</Label><NumberField.Group><NumberField.DecrementButton /><NumberField.Input /><NumberField.IncrementButton /></NumberField.Group></NumberField>}
    </div>,
    export: <div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5">
      <div className="grid gap-1"><h2 className="m-0 text-base font-semibold">复制与导出</h2><p className="m-0 text-xs text-muted">使用未缩放的 720 px 排版渲染；复制为 PNG，可直接粘贴渲染结果。</p></div>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">{[{ label: "图片格式", value: format, items: EXPORT_FORMATS, change: setFormat }, { label: "清晰度", value: String(scale), items: EXPORT_SCALES, change: (value: string) => setScale(Number(value)) }].map((choice) => <Select key={choice.label} fullWidth selectedKey={choice.value} onSelectionChange={(key) => { if (key !== null) choice.change(String(key)); }}><Label>{choice.label}</Label><Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger><Select.Popover><ListBox>{choice.items.map((item) => <ListBox.Item key={item.id} id={item.id} textValue={item.label}><span className="block min-w-0 truncate" title={item.label}>{item.label}</span><ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></Select.Popover></Select>)}</div>
      <Button isDisabled={!summary || busy} variant="primary" onPress={onExport}><Download aria-hidden="true" className="size-4" />{busy ? "正在渲染…" : `${format.toUpperCase()} 导出小票`}</Button>
      <Button isDisabled={!summary || busy || preparing} variant="secondary" onPress={onCopy}><Clipboard aria-hidden="true" className="size-4" />{preparing ? "正在准备图片…" : "复制渲染图片"}</Button>
      <p className="m-0 text-sm text-muted" role="status" aria-live="polite">{exportStatus}</p>
      {standalone && <p className="m-0 rounded-xl bg-surface-secondary px-3 py-2 text-xs text-muted">独立 Web 将文件下载至浏览器默认下载目录。</p>}
    </div>,
  };
  return <SettingsPager section={section} onSection={onSection} pages={pages} />;
}

export type WorkspaceProps = {
  options: Options;
  update: Update;
  selection: UsageSelection;
  summary: UsageSummary | null;
  rawSummary: UsageSummary | null;
  catalogs: ModelCatalogEntry[];
  priceConfig: PriceConfig | null;
  priceError: string;
  catalogError: string;
  loadingPrice: boolean;
  saveStatus: string;
  assets: { background: string; fontError: string; backgroundError: string };
  usageStatus: string;
  importStatus: string;
  usageLoading: boolean;
  refreshStatus: string;
  refreshing: boolean;
  refreshAvailable: boolean;
  onPeriod(period: QuickPeriod): void;
  onDate(value: string): void;
  onRange(from: string, to: string): void;
  onRefresh(): Promise<void>;
  onImport(file?: File): void;
  onRestoreSample(): void;
  onReloadPrice(): void;
  onExport(format: string, scale: number): void;
  onCopy(scale: number): Promise<Blob>;
  money(usd: number): string;
  onFont(file?: File): Promise<string>;
  onBackground(file?: File): Promise<string>;
};

export default function Workspace({ options, update, selection, summary, rawSummary, catalogs, priceConfig, priceError, catalogError, loadingPrice, refreshAvailable, saveStatus, assets, usageStatus, importStatus, usageLoading, refreshStatus, refreshing, onPeriod, onDate, onRange, onRefresh, onImport, onRestoreSample, onReloadPrice, onExport, onCopy, money, onFont, onBackground }: WorkspaceProps): JSX.Element {
  const [section, setSection] = useState("overview");
  const [status, setStatus] = useState("");
  const [format, setFormat] = useState("png");
  const [scale, setScale] = useState(2);
  const [busy, setBusy] = useState(false);
  const [preparedPng, setPreparedPng] = useState<Blob | null>(null);
  const [preparing, setPreparing] = useState(false);
  useLayoutEffect(() => {
    setPreparedPng(null);
    const prepare = section === "export" && Boolean(summary) && !window.isSecureContext;
    setPreparing(prepare);
    if (!prepare) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const png = await onCopy(scale);
        if (active) setPreparedPng(png);
      } catch (error) {
        if (active) setStatus(`图片准备失败：${message(error)}`);
      } finally {
        if (active) setPreparing(false);
      }
    }, 100);
    return () => { active = false; window.clearTimeout(timer); };
  }, [section, summary, selection, options, assets.background, priceError, scale]);
  const [copyPreview, setCopyPreview] = useState("");
  const dataStatus = usageStatus || refreshStatus || importStatus || (usageLoading ? "正在读取用量…" : summary ? standalone ? "Web 示例账单 · 当前区间" : "网关数据已更新" : "等待账单数据");
  useEffect(() => () => { if (copyPreview) URL.revokeObjectURL(copyPreview); }, [copyPreview]);
  const [fontStatus, setFontStatus] = useState("");
  const [applyUploadedFont, setApplyUploadedFont] = useState(true);
  const [backgroundStatus, setBackgroundStatus] = useState("");
  const previewFrame = useRef<HTMLDivElement>(null);
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem("receipt-theme");
      return saved === null ? matchMedia("(prefers-color-scheme: dark)").matches : saved === "dark";
    } catch {
      return matchMedia("(prefers-color-scheme: dark)").matches;
    }
  });
  const today = summary?.today || new Intl.DateTimeFormat("sv-SE").format(new Date());
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  useLayoutEffect(() => {
    const frame = previewFrame.current;
    const root = frame?.querySelector<HTMLElement>("#receipt-root");
    const receipt = frame?.querySelector<HTMLElement>("#receipt");
    if (!frame || !root || !receipt) return;
    const resize = () => {
      const scale = Math.min(1, frame.clientWidth / RECEIPT_SCALE);
      root.style.width = `${RECEIPT_SCALE}px`;
      root.style.transformOrigin = "top left";
      root.style.transform = `scale(${scale})`;
      const height = `${Math.ceil(receipt.scrollHeight * scale)}px`;
      if (frame.style.height !== height) frame.style.height = height;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    observer.observe(receipt);
    document.fonts.addEventListener("loadingdone", resize);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", resize);
    };
  }, [options, summary]);
  const saveRule = (modelMappings: ModelMapping[]) => update({ modelMappings });
  const changeModule = (id: string, operation: (modules: ReceiptModule[]) => ReceiptModule[]) => update({ modules: operation(options.modules).map((item) => item.id === id ? { ...item, title: item.title || item.label } : item) });
  const moveModule = (id: string, direction: number) => changeModule(id, (modules) => {
    const enabled = modules.filter((module) => module.enabled);
    const at = enabled.findIndex((module) => module.id === id);
    const next = at + direction;
    if (at < 0 || next < 0 || next >= enabled.length) return modules;
    [enabled[at], enabled[next]] = [enabled[next], enabled[at]];
    const disabled = modules.filter((module) => !module.enabled);
    return [...enabled, ...disabled];
  });
  const toggleModule = (id: string) => changeModule(id, (modules) => modules.map((module) => module.id === id ? { ...module, enabled: !module.enabled } : module));
  const renameModule = (id: string, title: string) => update({ modules: options.modules.map((module) => module.id === id ? { ...module, title: title.slice(0, 48) || module.label } : module) });
  const uploadFont = async (file?: File) => { if (!file) return; setFontStatus("正在载入字体…"); try { const assetId = await onFont(file); const mime = file.type || (file.name.endsWith(".woff2") ? "font/woff2" : file.name.endsWith(".woff") ? "font/woff" : file.name.endsWith(".otf") ? "font/otf" : "font/ttf"); const font = { id: `custom-${assetId}`, name: file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "自定义字体", assetId, format: mime }; update({ customFonts: [...options.customFonts.filter((item) => item.id !== font.id), font], ...(applyUploadedFont ? { fontId: font.id } : {}), customFont: font.name, customFontId: assetId }); setFontStatus(`已添加 ${font.name}`); } catch (error) { setFontStatus(`上传失败：${message(error)}`); } };
  const onFontChange = (file?: File) => { void uploadFont(file); };
  const onBackgroundChange = async (file?: File) => { if (!file) return; setBackgroundStatus("正在上传背景…"); try { const backgroundId = await onBackground(file); update({ background: "image", backgroundId }); setBackgroundStatus(`已载入 ${file.name}`); } catch (error) { setBackgroundStatus(`上传失败：${message(error)}`); } };
  const onExportClick = async () => { setBusy(true); setStatus("正在渲染小票…"); try { await onExport(format, scale); setStatus(`${format.toUpperCase()} 已生成。`); } catch (error) { setStatus(`导出失败：${message(error)}`); } finally { setBusy(false); } };
  const onCopyClick = async () => {
    setBusy(true);
    setStatus("正在复制小票…");
    try {
      const preview = await copyReceipt(preparedPng ? Promise.resolve(preparedPng) : onCopy(scale), copyImageToBridge);
      if (preview) {
        setCopyPreview(URL.createObjectURL(preview));
        setStatus("浏览器未允许自动复制，请在图片上右键或长按复制。");
      } else {
        setStatus("图片已复制，可以直接粘贴。");
      }
    } catch (error) {
      setStatus(`复制失败：${message(error)}`);
    } finally {
      setBusy(false);
    }
  };
  return <div className="workspace-shell min-h-dvh w-full bg-background text-foreground">
    <header className="sticky top-0 z-40 flex min-h-16 w-full items-center justify-between gap-3 bg-background/95 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <Link href="#receipt-preview" aria-label="转到小票预览"><img className="size-9 shrink-0 rounded-xl" src="./icon.svg" alt="" width="36" height="36" /><span className="grid min-w-0 gap-0.5"><span className="font-mono text-[10px] font-semibold tracking-[.14em] text-muted">MAGPIE GATEWAY</span><span className="truncate text-lg font-semibold tracking-tight">费用工作台</span></span></Link>
      <div className="flex shrink-0 items-center gap-2"><span aria-live="polite" className={`hidden items-center gap-2 text-xs sm:flex ${dataStatus.includes("失败") ? "text-danger" : "text-muted"}`}><span className={`size-2 rounded-full ${dataStatus.includes("失败") ? "bg-danger" : summary ? "bg-success" : "bg-warning"}`} />{dataStatus.includes("失败") ? "读取异常" : summary ? "数据已载入" : "正在连接"}</span><Button isIconOnly aria-label={dark ? "切换浅色模式" : "切换深色模式"} onPress={() => { setDark((value) => { const next = !value; try { localStorage.setItem("receipt-theme", next ? "dark" : "light"); } catch {} return next; }); }} variant="tertiary">{dark ? <Sun aria-hidden="true" className="size-4" /> : <Moon aria-hidden="true" className="size-4" />}</Button><span aria-busy={refreshing || usageLoading || loadingPrice}><Button isIconOnly aria-label={!refreshAvailable ? "导入数据模式下无法刷新用量" : refreshing || usageLoading || loadingPrice ? "正在刷新用量和模型目录" : "刷新用量和模型目录"} isDisabled={!refreshAvailable || refreshing || usageLoading || loadingPrice} onPress={onRefresh} variant="tertiary">{refreshing || usageLoading || loadingPrice ? <Spinner size="sm" /> : <RefreshCw aria-hidden="true" className="size-4" />}</Button></span></div>
    </header>
    {standalone && <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 bg-accent-soft px-4 py-2 text-xs text-accent-soft-foreground sm:px-6 lg:px-8"><span className="flex items-center gap-2"><ReceiptText aria-hidden="true" className="size-4 shrink-0" />独立 Web · 示例账单可用，设置和上传资源保存在此浏览器。</span><Button variant="secondary" onPress={onRestoreSample}>恢复示例账单</Button></div>}
    <main id="workspace" className="grid w-full grid-cols-1 items-start gap-5 px-3 py-5 sm:gap-8 sm:px-6 sm:py-7 min-[1200px]:grid-cols-[minmax(400px,35rem)_minmax(0,1fr)] 2xl:px-8">
      <aside id="editor" className="sidebar grid min-w-0 grid-rows-[minmax(0,1fr)] min-[1200px]:sticky min-[1200px]:top-20 min-[1200px]:max-h-[calc(100dvh-5rem)]" aria-label="统计和小票控制面板">
        <ScrollShadow hideScrollBar orientation="vertical" visibility="none">
        <div className="grid min-w-0 content-start gap-4">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]"><Card variant="transparent">
          <Card.Header><div className="grid min-w-0 gap-1"><Card.Title>统计区间</Card.Title><Card.Description id="last-updated"><span className="block min-w-0 break-words" title={dataStatus}>{dataStatus}</span></Card.Description></div></Card.Header>
          <Card.Content><div className="grid min-w-0 gap-4"><I18nProvider locale="zh-CN"><PeriodControls selection={selection} today={today} onPeriod={onPeriod} onDate={onDate} onRange={onRange} /></I18nProvider>
            {standalone && <div className="grid min-w-0 gap-2"><div className="flex flex-wrap items-center justify-between gap-2"><p className="m-0 text-sm font-medium">导入 usage:day JSON</p><Button variant="tertiary" onPress={onRestoreSample}>使用示例数据</Button></div><FileTrigger aria-label="导入 usage:day JSON" acceptedFileTypes={["application/json"]} onSelect={(files) => onImport(files?.[0])}><Button variant="secondary">选择 JSON 文件</Button></FileTrigger><p className="m-0 text-xs leading-relaxed text-muted">选择一份 Magpie usage:day 响应 JSON 文件；不会上传，内容仅保存在本地浏览器会话。</p>{!refreshAvailable && <p className="m-0 text-xs text-muted">当前用量来自导入文件，已停用实时刷新；选择日期或切换区间可返回示例数据。</p>}</div>}
          </div></Card.Content>
        </Card></div>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]"><Card variant="transparent"><SettingsTabs section={section} onSection={setSection} options={options} update={update} onFont={onFontChange} removeFont={(id) => update({ customFonts: options.customFonts.filter((font) => font.id !== id), fontId: options.fontId === id ? "instrument-sans" : options.fontId })} fontStatus={fontStatus} setApplyUploadedFont={setApplyUploadedFont} applyUploadedFont={applyUploadedFont} assets={assets} onBackground={onBackgroundChange} backgroundStatus={backgroundStatus} setBackgroundStatus={setBackgroundStatus} moveModule={moveModule} toggleModule={toggleModule} renameModule={renameModule} busy={busy} preparing={preparing} summary={summary} selection={selection} money={money} format={format} setFormat={setFormat} scale={scale} setScale={setScale} exportStatus={status} onExport={onExportClick} onCopy={onCopyClick} modelProps={{ catalog: catalogs, priceConfig, loading: loadingPrice, priceError, catalogError, rawSummary, mappings: options.modelMappings, onMappingsChange: saveRule, onReload: onReloadPrice, money }} /></Card></div>
        <p className="m-0 px-1 text-sm text-muted" role="status" aria-live="polite">{saveStatus}</p>
        </div>
        </ScrollShadow>
      </aside>

      <section id="receipt-preview" className="receipt-column grid min-w-0 content-start gap-3" aria-label="小票预览"><div className="flex min-w-0 flex-wrap items-end justify-between gap-2 px-1"><div className="grid gap-0.5"><span className="font-mono text-[10px] font-semibold tracking-[.14em] text-muted">LIVE PREVIEW</span><h1 className="m-0 text-xl font-semibold tracking-tight">小票预览</h1></div><span className="text-xs tabular-nums text-muted">720 px · 等比缩放</span></div><div id="receipt-frame" ref={previewFrame} className="receipt-frame relative min-w-0 w-full overflow-hidden rounded-sm bg-surface-secondary shadow-xl" data-background={options.background}><div id="receipt-root"><Receipt options={options} summary={summary} selection={selection} extensionData={{}} extensionErrors={{}} backgroundImage={assets.background} priceConfigError={priceError} loadError={usageStatus.includes("读取失败") ? usageStatus : ""} /></div></div></section>
    </main>
    <Modal.Backdrop isOpen={Boolean(copyPreview)} onOpenChange={(open) => { if (!open) setCopyPreview(""); }}>
      <Modal.Container scroll="inside">
        <Modal.Dialog>
          <Modal.CloseTrigger />
          <Modal.Header><Modal.Heading>复制小票图片</Modal.Heading></Modal.Header>
          <Modal.Body>
            <p className="text-sm text-muted">浏览器未允许自动复制。请右键或长按下方小票，选择「复制图片」。</p>
            {copyPreview && <img className="h-auto w-full" src={copyPreview} alt="已渲染的 PNG 小票" />}
          </Modal.Body>
          <Modal.Footer><Button slot="close" variant="secondary">关闭</Button></Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  </div>;
}
