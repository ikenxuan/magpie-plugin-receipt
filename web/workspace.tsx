import { useEffect, useLayoutEffect, useRef, useState, type JSX, type ReactNode } from "react";
import {
  Button, Card, Checkbox, ColorArea, ColorField, ColorPicker, ColorSlider,
  ColorSwatch, ColorSwatchPicker, Description, Input, I18nProvider, Label, Link,
  ListBox, Modal, NumberField, Select, Spinner, Tabs, TextField, parseColor,
} from "@heroui/react";
import { FileTrigger } from "react-aria-components";
import { ArrowDown, ArrowUp, Check, Clipboard, Download, Moon, RefreshCw, ReceiptText, Sun, Trash2 } from "lucide-react";
import {
  FONT_REGIONS, BUILTIN_FONT_IDS, FONTS, RECEIPT_BASE_WIDTH,
  type ModelCatalogEntry, type ModelMapping, type PriceConfig,
  type QuickPeriod, type ReceiptModule, type ReceiptOptions, type UsageSelection, type UsageSummary,
} from "./core.ts";
import ModelConfig, { type ModelConfigProps } from "./model-config.tsx";
import PeriodControls from "./period-controls.tsx";
import Receipt from "./receipt.tsx";
import { copyReceipt } from "./clipboard.ts";
import { endpoints, message, standalone } from "./runtime.ts";
import { type Options, type Update } from "./settings.ts";

const CURRENCIES = [{ id: "auto", label: "自动 · Magpie" }, { id: "USD", label: "USD · 美元" }, { id: "CNY", label: "CNY · 人民币" }];
const TOKEN_FORMATS = [{ id: "grouped", label: "分组数字 · 1,234" }, { id: "compact", label: "紧凑单位 · 1.2K" }, { id: "full", label: "完整单位 · 1,234 tokens" }];
const TOKEN_UNITS = [{ id: "auto", label: "自动 · K / M / B" }, { id: "tokens", label: "Token" }, { id: "thousands", label: "千 Token" }, { id: "millions", label: "百万 Token" }, { id: "billions", label: "十亿 Token" }];
const BACKGROUNDS = [{ id: "paper", label: "暖白纸张" }, { id: "solid", label: "纯色背景" }, { id: "image", label: "自定义图片" }, { id: "transparent", label: "透明背景" }];
const EXPORT_FORMATS = [{ id: "png", label: "PNG · 透明背景" }, { id: "jpeg", label: "JPEG · 白色背景" }, { id: "webp", label: "WebP · 小体积" }, { id: "svg", label: "SVG · 矢量" }];
const EXPORT_SCALES = [1, 2, 3, 4].map((scale) => ({ id: String(scale), label: `${scale}× · ${scale * RECEIPT_BASE_WIDTH} px` }));
const FIELD = "grid min-w-0 gap-1.5";
const RECEIPT_SCALE = RECEIPT_BASE_WIDTH;
type ChoiceOption = { id: string; label: string };

function Choice({ label, value, items, onChange }: { label: string; value: string; items: ChoiceOption[]; onChange(value: string): void }) {
  return <div className={FIELD}><Select selectedKey={value} onSelectionChange={(key) => { if (key !== null) onChange(String(key)); }}>
    <Label>{label}</Label>
    <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
    <Select.Popover><ListBox>{items.map((item) => <ListBox.Item key={item.id} id={item.id} textValue={item.label}>{item.label}<ListBox.ItemIndicator /></ListBox.Item>)}</ListBox></Select.Popover>
  </Select></div>;
}

function Field({ label, description, children }: { label: string; description?: string; children: ReactNode }) {
  return <div className={FIELD}><TextField><Label>{label}</Label>{children}{description && <Description>{description}</Description>}</TextField></div>;
}

function ColorControl({ label, value, onChange }: { label: string; value: string; onChange(value: string): void }) {
  const color = parseColor(value);
  const presets = ["#fffdf7", "#f3f4f6", "#e5e7eb", "#111827", "#374151", "#6b7280", "#b91c1c", "#dc2626", "#ea580c", "#d97706", "#15803d", "#0f766e", "#0369a1", "#2563eb", "#6d28d9", "#be185d"];
  return <div className="grid min-w-0 gap-2">
    <ColorPicker value={color} onChange={(next) => onChange(next.toString("hex").toLowerCase())}>
      <ColorPicker.Trigger>
        <ColorSwatch size="sm" />
        <Label>{label}</Label>
        <span>{value.toUpperCase()}</span>
      </ColorPicker.Trigger>
      <ColorPicker.Popover>
        <ColorSwatchPicker aria-label={`${label}预设颜色`} size="sm">
          {presets.map((preset) => <ColorSwatchPicker.Item key={preset} aria-label={`选择颜色 ${preset}`} color={preset}><ColorSwatchPicker.Swatch /><ColorSwatchPicker.Indicator /></ColorSwatchPicker.Item>)}
        </ColorSwatchPicker>
        <ColorArea aria-label={`${label}颜色区域`} colorSpace="hsb" xChannel="saturation" yChannel="brightness"><ColorArea.Thumb /></ColorArea>
        <ColorSlider aria-label={`${label}色相`} channel="hue" colorSpace="hsb">
          <Label>色相</Label><ColorSlider.Output />
          <ColorSlider.Track><ColorSlider.Thumb /></ColorSlider.Track>
        </ColorSlider>
        <ColorField aria-label={`${label}十六进制颜色`}>
          <ColorField.Group variant="secondary"><ColorField.Prefix><ColorSwatch size="sm" /></ColorField.Prefix><ColorField.Input /></ColorField.Group>
        </ColorField>
      </ColorPicker.Popover>
    </ColorPicker>
  </div>;
}

function SettingGroup({ label, children }: { label: string; children: ReactNode }) {
  return <section className="grid min-w-0 gap-3" aria-label={label}><div className="flex items-center gap-2"><span className="h-px flex-1 bg-separator" /><h3 className="m-0 shrink-0 text-xs font-semibold tracking-wide text-muted">{label}</h3><span className="h-px flex-1 bg-separator" /></div>{children}</section>;
}

function SettingsTabs({ section, onSection, options, update, onFont, removeFont, fontStatus, setApplyUploadedFont, applyUploadedFont, assets, onBackground, backgroundStatus, setBackgroundStatus, moveModule, toggleModule, renameModule, busy, preparing, summary, format, setFormat, scale, setScale, exportStatus, onExport, onCopy, modelProps }: {
  section: string; onSection(value: string): void; options: Options; update: Update;
  onFont(file?: File): void; removeFont(id: string): void; fontStatus: string;
  setApplyUploadedFont(value: boolean): void; applyUploadedFont: boolean;
  assets: WorkspaceProps["assets"]; onBackground(file?: File): void;
  backgroundStatus: string; setBackgroundStatus(value: string): void;
  moveModule(id: string, direction: number): void; toggleModule(id: string): void; renameModule(id: string, title: string): void;
  busy: boolean; preparing: boolean; summary: UsageSummary | null; format: string; setFormat(value: string): void;
  scale: number; setScale(value: number): void; exportStatus: string; onExport(): void; onCopy(): void;
  modelProps: ModelConfigProps;
}) {
  const settings = [{ id: "overview", label: "概览" }, { id: "models", label: "模型" }, { id: "content", label: "内容" }, { id: "appearance", label: "外观" }, { id: "modules", label: "模块" }, { id: "export", label: "导出" }];
  return <Tabs selectedKey={section} onSelectionChange={(key) => onSection(String(key))}>
    <div className="sticky top-0 z-20 min-w-0 overflow-x-auto">
      <Tabs.ListContainer>
        <Tabs.List aria-label="工作台设置分类">
          {settings.map((item) => <Tabs.Tab key={item.id} id={item.id} data-settings-tab={item.id}>{item.label}<Tabs.Indicator /></Tabs.Tab>)}
        </Tabs.List>
      </Tabs.ListContainer>
    </div>
    <Tabs.Panel id="overview"><div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5"><div className="grid gap-1"><h2 className="m-0 text-base font-semibold">实时账单</h2><p className="m-0 text-xs text-muted">选择周期，预览按费用、用量和趋势重新计算。</p></div></div></Tabs.Panel>
    <Tabs.Panel id="models"><div className="settings-panel grid min-w-0 content-start gap-4 p-4 sm:p-5"><ModelConfig {...modelProps} /></div></Tabs.Panel>
    <Tabs.Panel id="content"><div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5">
      <SettingGroup label="票头文案"><Field label="店面名称"><Input id="brand-name" aria-label="店面名称" value={options.brand} maxLength={40} onChange={(event) => update({ brand: event.currentTarget.value })} /></Field><Field label="小票标题" description="留空则按日、周、月或全部历史自动命名"><Input value={options.receiptTitle} maxLength={40} onChange={(event) => update({ receiptTitle: event.currentTarget.value })} /></Field><Field label="自定义备注"><Input value={options.note} maxLength={100} onChange={(event) => update({ note: event.currentTarget.value })} /></Field></SettingGroup>
      <SettingGroup label="金额和 Token"><div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2"><Choice label="显示货币" value={options.currency} items={CURRENCIES} onChange={(value) => update({ currency: value })} /><Choice label="金额小数位" value={String(options.decimals)} items={[2, 3, 4, 6].map((digits) => ({ id: String(digits), label: `${digits} 位小数` }))} onChange={(value) => update({ decimals: Number(value) })} /><Choice label="Token 显示格式" value={options.tokenFormat} items={TOKEN_FORMATS} onChange={(value) => update({ tokenFormat: value })} /><Choice label="Token 单位换算" value={options.tokenUnit} items={TOKEN_UNITS} onChange={(value) => update({ tokenUnit: value })} /></div></SettingGroup>
      <SettingGroup label="字体"><Choice label="默认字体" value={options.fontId} items={[...FONTS, ...options.customFonts].map((font) => ({ id: font.id, label: font.name }))} onChange={(value) => update({ fontId: BUILTIN_FONT_IDS.includes(value) || options.customFonts.some((font) => font.id === value) ? value : options.fontId })} /><p className="m-0 text-xs leading-relaxed text-muted">票面区域可以单独跟随默认字体或指定字体。</p><div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">{FONT_REGIONS.map((region) => <Choice key={region.id} label={region.label} value={options.fontRegions[region.id]} items={[{ id: "inherit", label: "跟随默认字体" }, ...[...FONTS, ...options.customFonts].map((font) => ({ id: font.id, label: font.name }))]} onChange={(value) => update({ fontRegions: { ...options.fontRegions, [region.id]: value } })} />)}</div></SettingGroup>
      <SettingGroup label="自定义字体"><div className="grid min-w-0 gap-3"><Field label="上传字体 · WOFF / WOFF2 / TTF / OTF"><FileTrigger acceptedFileTypes={["font/woff", "font/woff2", "font/ttf", "font/otf"]} onSelect={(files) => onFont(files?.[0])}><Button variant="secondary">选择字体文件</Button></FileTrigger></Field><Checkbox isSelected={applyUploadedFont} onChange={setApplyUploadedFont}><Checkbox.Content><Checkbox.Control><Checkbox.Indicator /></Checkbox.Control>上传后设为默认字体</Checkbox.Content></Checkbox></div><ul className="m-0 grid gap-2 p-0" aria-label="自定义字体">{options.customFonts.map((font) => <li key={font.id} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-separator bg-surface p-3"><span className="min-w-0 break-words text-sm">{font.name}</span><Button aria-label={`删除字体 ${font.name}`} isIconOnly variant="tertiary" onPress={() => removeFont(font.id)}><Trash2 aria-hidden="true" className="size-4" /></Button></li>)}</ul><p className="m-0 text-xs text-muted" role="status">{fontStatus}</p></SettingGroup>
    </div></Tabs.Panel>
    <Tabs.Panel id="appearance"><div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5">
      <SettingGroup label="配色"><div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3"><ColorControl label="纸张" value={options.paper} onChange={(paper) => update({ paper })} /><ColorControl label="文字" value={options.ink} onChange={(ink) => update({ ink })} /><ColorControl label="强调色" value={options.accent} onChange={(accent) => update({ accent })} /></div></SettingGroup>
      <SettingGroup label="纸张背景"><Choice label="背景方式" value={options.background} items={BACKGROUNDS} onChange={(background) => update({ background: background === "image" && !options.backgroundId ? "paper" : background })} /><Choice label="图片铺排" value={options.backgroundFit} items={[{ id: "cover", label: "铺满票面" }, { id: "contain", label: "完整显示" }, { id: "repeat", label: "平铺纹理" }]} onChange={(backgroundFit) => update({ backgroundFit })} /><Field label="上传纸张图片 · PNG / JPEG / WebP"><FileTrigger acceptedFileTypes={["image/png", "image/jpeg", "image/webp"]} onSelect={(files) => onBackground(files?.[0])}><Button variant="secondary">选择背景图片</Button></FileTrigger></Field><Button variant="tertiary" onPress={() => { update({ background: "paper", backgroundId: "" }); setBackgroundStatus("已移除自定义背景。"); }}>移除背景图片</Button><p className="m-0 text-xs text-muted" role="status">{backgroundStatus || assets.backgroundError}</p></SettingGroup>
    </div></Tabs.Panel>
    <Tabs.Panel id="modules"><div className="settings-panel grid min-w-0 content-start gap-4 p-4 sm:p-5">
      <SettingGroup label="已启用模块"><p className="m-0 text-xs text-muted">使用上下按钮调整票面顺序，也可以用键盘移动。</p><ol className="m-0 grid list-none gap-2 p-0" aria-label="票面图层顺序">{options.modules.filter((module) => module.enabled).map((module, index, enabled) => <ModuleRow key={module.id} module={module} index={index} total={enabled.length} onMove={(direction) => moveModule(module.id, direction)} onToggle={() => toggleModule(module.id)} onTitle={(title) => renameModule(module.id, title)} />)}</ol></SettingGroup>
      <SettingGroup label="模块库"><ul className="m-0 grid list-none gap-2 p-0">{options.modules.filter((module) => !module.enabled).map((module) => <li key={module.id} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-separator bg-surface p-3"><div className="min-w-0"><p className="m-0 text-sm font-medium">{module.title || module.label}</p><p className="m-0 text-xs text-muted">{module.description}</p></div><Button variant="secondary" onPress={() => toggleModule(module.id)}>添加</Button></li>)}</ul></SettingGroup>
      {options.modules.some((module) => module.enabled && module.id === "barcode") && <NumberField minValue={64} maxValue={240} value={options.barcodeHeight} onChange={(barcodeHeight) => update({ barcodeHeight: Math.max(64, Math.min(240, barcodeHeight || 128)) })}><Label>条形码高度 · px</Label><NumberField.Group><NumberField.DecrementButton /><NumberField.Input /><NumberField.IncrementButton /></NumberField.Group></NumberField>}
    </div></Tabs.Panel>
    <Tabs.Panel id="export"><div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5">
      <div className="grid gap-1"><h2 className="m-0 text-base font-semibold">复制与导出</h2><p className="m-0 text-xs text-muted">使用未缩放的 720 px 排版渲染；复制为 PNG，可直接粘贴渲染结果。</p></div>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2"><Choice label="图片格式" value={format} items={EXPORT_FORMATS} onChange={setFormat} /><Choice label="清晰度" value={String(scale)} items={EXPORT_SCALES} onChange={(value) => setScale(Number(value))} /></div>
      <Button isDisabled={!summary || busy} variant="primary" onPress={onExport}><Download aria-hidden="true" className="size-4" />{busy ? "正在渲染…" : `${format.toUpperCase()} 导出小票`}</Button>
      <Button isDisabled={!summary || busy || preparing} variant="secondary" onPress={onCopy}><Clipboard aria-hidden="true" className="size-4" />{preparing ? "正在准备图片…" : "复制渲染图片"}</Button>
      <p className="m-0 text-sm text-muted" role="status" aria-live="polite">{exportStatus}</p>
      {standalone && <p className="m-0 rounded-xl border border-separator bg-surface px-3 py-2 text-xs text-muted">独立 Web 将文件下载至浏览器默认下载目录。</p>}
    </div></Tabs.Panel>
  </Tabs>;
}

function ModuleRow({ module, index, total, onMove, onToggle, onTitle }: { module: ReceiptModule; index: number; total: number; onMove(direction: number): void; onToggle(): void; onTitle(value: string): void }) {
  return <li className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-xl border border-separator bg-surface p-3">
    <div className="grid min-w-0 gap-2"><Input aria-label={`${module.label}显示名称`} maxLength={48} value={module.title || module.label} onChange={(event) => onTitle(event.currentTarget.value)} /><p className="m-0 text-xs text-muted">{module.description}</p></div>
    <div className="grid grid-cols-2 gap-1"><Button isIconOnly aria-label={`上移${module.title}`} isDisabled={index === 0} onPress={() => onMove(-1)} variant="tertiary"><ArrowUp aria-hidden="true" className="size-4" /></Button><Button isIconOnly aria-label={`下移${module.title}`} isDisabled={index === total - 1} onPress={() => onMove(1)} variant="tertiary"><ArrowDown aria-hidden="true" className="size-4" /></Button><div className="col-span-2"><Button onPress={onToggle} variant="tertiary">从票面移除</Button></div></div>
  </li>;
}

export type WorkspaceProps = {
  options: Options;
  update: Update;
  selection: UsageSelection;
  summary: UsageSummary | null;
  rawSummary: UsageSummary | null;
  catalogs: ModelCatalogEntry[];
  priceConfig: PriceConfig | null;
  priceUrl: string;
  priceError: string;
  catalogError: string;
  loadingPrice: boolean;
  saveStatus: string;
  assets: { background: string; fontError: string; backgroundError: string };
  onPeriod(period: QuickPeriod): void;
  onDate(value: string): void;
  onRange(from: string, to: string): void;
  onRefresh(): void;
  onImport(file?: File): void;
  onRestoreSample(): void;
  onReloadPrice(url: string): void;
  onExport(format: string, scale: number): void;
  onCopy(scale: number): Promise<Blob>;
  money(usd: number): string;
  onFont(file?: File): Promise<string>;
  onBackground(file?: File): Promise<string>;
};

export default function Workspace({ options, update, selection, summary, rawSummary, catalogs, priceConfig, priceUrl, priceError, catalogError, loadingPrice, saveStatus, assets, onPeriod, onDate, onRange, onRefresh, onImport, onRestoreSample, onReloadPrice, onExport, onCopy, money, onFont, onBackground }: WorkspaceProps): JSX.Element {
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
      const preview = await copyReceipt(preparedPng ? Promise.resolve(preparedPng) : onCopy(scale));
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
  const models = options.modelMappings;
  const editingOptions = { modelMappings: models };

  return <div className="min-h-dvh w-full bg-background text-foreground">
    <header className="sticky top-0 z-40 flex min-h-16 w-full items-center justify-between gap-3 border-b border-separator bg-background/95 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <Link href="#receipt-preview" aria-label="转到小票预览"><img className="size-9 shrink-0 rounded-xl" src="./icon.svg" alt="" width="36" height="36" /><span className="grid min-w-0 gap-0.5"><span className="font-mono text-[10px] font-semibold tracking-[.14em] text-muted">MAGPIE GATEWAY</span><span className="truncate text-lg font-semibold tracking-tight">费用工作台</span></span></Link>
      <div className="flex shrink-0 items-center gap-2"><span aria-live="polite" className={`hidden items-center gap-2 text-xs sm:flex ${status.includes("失败") ? "text-danger" : "text-muted"}`}><span className={`size-2 rounded-full ${status.includes("失败") ? "bg-danger" : summary ? "bg-success" : "bg-warning"}`} />{status.includes("失败") ? "读取异常" : summary ? "数据已载入" : "正在连接"}</span><Button isIconOnly aria-label={dark ? "切换浅色模式" : "切换深色模式"} onPress={() => { setDark((value) => { const next = !value; try { localStorage.setItem("receipt-theme", next ? "dark" : "light"); } catch {} return next; }); }} variant="tertiary">{dark ? <Sun aria-hidden="true" className="size-4" /> : <Moon aria-hidden="true" className="size-4" />}</Button><Button isIconOnly aria-label="刷新用量" onPress={onRefresh} variant="tertiary"><RefreshCw aria-hidden="true" className="size-4" /></Button></div>
    </header>
    {standalone && <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-accent/15 bg-accent-soft px-4 py-2 text-xs text-accent-soft-foreground sm:px-6 lg:px-8"><span className="flex items-center gap-2"><ReceiptText aria-hidden="true" className="size-4 shrink-0" />独立 Web · 示例账单可用，设置和上传资源保存在此浏览器。</span><Button variant="secondary" onPress={onRestoreSample}>恢复示例账单</Button></div>}
    <main id="workspace" className="grid w-full grid-cols-1 items-start gap-5 px-3 py-5 sm:gap-8 sm:px-6 sm:py-7 min-[1200px]:grid-cols-[minmax(400px,.9fr)_minmax(0,1.1fr)] 2xl:grid-cols-[minmax(440px,.9fr)_minmax(0,1.1fr)] 2xl:px-8">
      <aside id="editor" className="sidebar grid min-w-0 content-start gap-4 min-[1200px]:sticky min-[1200px]:top-20 min-[1200px]:max-h-[calc(100dvh-5.5rem)] min-[1200px]:overflow-x-hidden min-[1200px]:overflow-y-auto min-[1200px]:overscroll-contain min-[1200px]:pr-1" aria-label="统计和小票控制面板">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]"><Card>
          <Card.Header><div className="grid gap-1"><Card.Title>统计区间</Card.Title><Card.Description id="last-updated">{status || "示例账单可交互"}</Card.Description></div></Card.Header>
          <Card.Content><div className="grid min-w-0 gap-4"><I18nProvider locale="zh-CN"><PeriodControls selection={selection} today={today} onPeriod={onPeriod} onDate={onDate} onRange={onRange} /></I18nProvider>
            {standalone && <div className="grid min-w-0 gap-2"><div className="flex flex-wrap items-center justify-between gap-2"><Label>导入 usage:day JSON</Label><Button variant="tertiary" onPress={onRestoreSample}>使用示例数据</Button></div><FileTrigger aria-label="导入 usage:day JSON" acceptedFileTypes={["application/json"]} onSelect={(files) => onImport(files?.[0])}><Button variant="secondary">选择 JSON 文件</Button></FileTrigger><p className="m-0 text-xs leading-relaxed text-muted">选择一份 Magpie usage:day 响应 JSON 文件；不会上传，内容仅保存在本地浏览器会话。</p></div>}
          </div></Card.Content>
        </Card></div>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]"><Card><SettingsTabs section={section} onSection={setSection} options={options} update={update} onFont={onFontChange} removeFont={(id) => update({ customFonts: options.customFonts.filter((font) => font.id !== id), fontId: options.fontId === id ? "instrument-sans" : options.fontId })} fontStatus={fontStatus} setApplyUploadedFont={setApplyUploadedFont} applyUploadedFont={applyUploadedFont} assets={assets} onBackground={onBackgroundChange} backgroundStatus={backgroundStatus} setBackgroundStatus={setBackgroundStatus} moveModule={moveModule} toggleModule={toggleModule} renameModule={renameModule} busy={busy} preparing={preparing} summary={summary} format={format} setFormat={setFormat} scale={scale} setScale={setScale} exportStatus={status} onExport={onExportClick} onCopy={onCopyClick} modelProps={{ catalog: catalogs, priceConfig, priceUrl, loading: loadingPrice, priceError, catalogError, rawSummary, summary, mappings: editingOptions.modelMappings, onMappingsChange: saveRule, onReload: onReloadPrice, money }} /></Card></div>
        <p className="m-0 px-1 text-sm text-muted" role="status" aria-live="polite">{saveStatus}</p>
      </aside>

      <section id="receipt-preview" className="receipt-column grid min-w-0 content-start gap-3" aria-label="小票预览"><div className="flex min-w-0 flex-wrap items-end justify-between gap-2 px-1"><div className="grid gap-0.5"><span className="font-mono text-[10px] font-semibold tracking-[.14em] text-muted">LIVE PREVIEW</span><h1 className="m-0 text-xl font-semibold tracking-tight">小票预览</h1></div><span className="text-xs tabular-nums text-muted">720 px · 等比缩放</span></div><div id="receipt-frame" ref={previewFrame} className="receipt-frame relative min-w-0 w-full overflow-hidden rounded-sm bg-surface-secondary shadow-xl" data-background={options.background}><div id="receipt-root"><Receipt options={options} summary={summary} selection={selection} extensionData={{}} extensionErrors={{}} backgroundImage={assets.background} priceConfigError={priceError} loadError={status.includes("读取失败") ? status : ""} /></div></div></section>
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
