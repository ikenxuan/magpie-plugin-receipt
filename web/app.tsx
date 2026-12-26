import "./style.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Link, Spinner } from "@heroui/react";
import {
  RECEIPT_BASE_WIDTH, applyModelPricing, customFontFamily,
  fontMimeForAsset, getPeriodRange, normalizeModelCatalog, summarizeUsage,
  type ModelCatalogEntry, type PriceConfig, type QuickPeriod, type UsageSelection, type UsageSummary,
} from "./core.ts";
import Receipt from "./receipt.tsx";
import Workspace from "./workspace.tsx";
import {
  asDataURL, connect, dateInZone, endpoints, getMetadata, message, readAsset, sampleUsage, saveImage, standalone,
  storeAsset, watchUsage,
} from "./runtime.ts";
import { builtinFaces, type Bridge, type Options, extensions, loadSettings, registerFonts, useAssets, useSettings } from "./settings.ts";
import type { ReceiptOptions } from "./core.ts";

type ModelData = { vendors: ModelCatalogEntry[]; catalog: ModelCatalogEntry[]; errors: string };
type ExportFormat = "png" | "jpeg" | "webp" | "svg";
const MAX_IMAGE_SIDE = 16_384;
const MAX_IMAGE_PIXELS = 40_000_000;

function Loading({ error }: { error: string }) {
  return <main className="grid min-h-dvh w-full place-content-center justify-items-center gap-3 bg-background px-5 text-center text-foreground"><Spinner color="accent" size="lg" aria-label="正在载入" /><h1 className="m-0 text-lg font-semibold">费用小票</h1><p role="alert" className="m-0 max-w-xl break-words text-sm text-muted">{error}</p><Link href="./">重新打开</Link></main>;
}

function App() {
  const [loaded, setLoaded] = useState<{ bridge: Bridge; initial: Awaited<ReturnType<typeof loadSettings>> } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void connect().then(async (bridge) => {
      const initial = await loadSettings(bridge);
      if (active) setLoaded({ bridge, initial });
    }).catch((caught) => { if (active) setError(`应用初始化失败：${message(caught)}`); });
    return () => { active = false; };
  }, []);
  if (!loaded) return <Loading error={error || (standalone ? "正在准备独立 Web 示例…" : "正在连接 Magpie…")} />;
  return <LoadedApp bridge={loaded.bridge} initial={loaded.initial} />;
}

function safeColor(color: string, fallback: string) {
  return /^#[a-f0-9]{6}$/i.test(color) ? color : fallback;
}

function LoadedApp({ bridge, initial }: { bridge: Bridge; initial: Awaited<ReturnType<typeof loadSettings>> }) {
  const { options, update, saveStatus } = useSettings(bridge, initial);
  const assets = useAssets(options);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const today = dateInZone(zone);
  const [selection, setSelection] = useState<UsageSelection>({ period: "day", date: today });
  const [rawSummary, setRawSummary] = useState<UsageSummary | null>(null);
  const [sampleMode, setSampleMode] = useState(standalone);
  const [importedMode, setImportedMode] = useState(false);
  const [priceConfig, setPriceConfig] = useState<PriceConfig | null>(null);
  const [priceError, setPriceError] = useState("");
  const [priceLoading, setPriceLoading] = useState(false);
  const [priceUrl, setPriceUrl] = useState(options.priceConfigUrl || endpoints.prices);
  const [models, setModels] = useState<ModelData>({ vendors: [], catalog: [], errors: "" });
  const [usageStatus, setUsageStatus] = useState("");
  const [importStatus, setImportStatus] = useState("");
  const [refreshStatus, setRefreshStatus] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  const pending = useRef(false);
  const refreshPending = useRef(false);
  const metadataRequestId = useRef(0);
  const metadataRequest = useRef<{ requestId: number; url: string; promise: Promise<boolean> } | null>(null);

  const currentSummary = useMemo(() => rawSummary
    ? applyModelPricing(rawSummary, options, priceConfig, new Date(), models.catalog)
    : null, [rawSummary, options, priceConfig, models.catalog, tick]);
  useEffect(() => {
    if (!options.priceConfigUrl) return;
    setPriceUrl(options.priceConfigUrl);
  }, [options.priceConfigUrl]);

  const fetchMetadata = useCallback((force = false, url = options.priceConfigUrl || endpoints.prices): Promise<boolean> => {
    const activeRequest = metadataRequest.current;
    if (!force && activeRequest?.url === url) return activeRequest.promise;

    const requestId = ++metadataRequestId.current;
    const promise = (async () => {
      setPriceLoading(true);
      const [prices, vendorResult, modelResult] = await Promise.allSettled([
        getMetadata("prices", force, url),
        getMetadata("vendors", force),
        getMetadata("models", force),
      ]);
      if (requestId !== metadataRequestId.current) return false;

      let priceReady = false;
      let modelsReady = false;
      if (prices.status === "fulfilled") {
        const value = prices.value as PriceConfig;
        const expressions = value?.data?.billing_expr || value?.billing_expr;
        if (expressions && typeof expressions === "object" && !Array.isArray(expressions)) {
          setPriceConfig(value);
          setPriceError("");
          priceReady = true;
        } else setPriceError("接口中缺少 billing_expr 价格表");
      } else setPriceError(message(prices.reason));
      if (vendorResult.status === "fulfilled" && modelResult.status === "fulfilled") {
        const rawVendors = Array.isArray((vendorResult.value as { data?: unknown[] })?.data) ? (vendorResult.value as { data: ModelCatalogEntry[] }).data : [];
        const rawModels = normalizeModelCatalog(modelResult.value);
        const vendorMap = new Map(rawVendors.filter((vendor) => typeof vendor.name === "string").map((vendor) => [vendor.name, vendor]));
        const catalog = rawModels.map((model) => ({ ...model, vendorInfo: vendorMap.get(model.vendor) }))
          .sort((a, b) => a.vendor.localeCompare(b.vendor, "zh-CN") || a.id.localeCompare(b.id, "zh-CN"));
        setModels({ vendors: rawVendors, catalog, errors: "" });
        modelsReady = true;
      } else {
        const failures = [vendorResult, modelResult].filter((result) => result.status === "rejected")
          .map((result) => result.status === "rejected" ? message(result.reason) : "");
        setModels((current) => ({ ...current, errors: failures.join("；") }));
      }
      setPriceLoading(false);
      return priceReady && modelsReady;
    })().finally(() => {
      if (metadataRequest.current?.requestId === requestId) metadataRequest.current = null;
    });
    metadataRequest.current = { requestId, url, promise };
    return promise;
  }, [options.priceConfigUrl]);

  useEffect(() => { void fetchMetadata(); }, [fetchMetadata]);

  const sampleSummary = useCallback((choice: UsageSelection) => {
    const range = getPeriodRange(choice, today);
    return summarizeUsage(sampleUsage({ ...range, tz: zone }));
  }, [today, zone]);

  const refresh = useCallback(async (): Promise<boolean> => {
    if (sampleMode) {
      setRawSummary(sampleSummary(selection));
      setUsageStatus("");
      return true;
    }
    if (importedMode) return false;
    if (pending.current) return false;
    pending.current = true;
    setLoading(true);
    setUsageStatus("");
    try {
      const range = getPeriodRange(selection, dateInZone(zone));
      const response = await bridge.read("usage:day", { ...range, tz: zone });
      setRawSummary(summarizeUsage(response));
      setUsageStatus("");
      return true;
    } catch (caught) {
      setUsageStatus(`读取失败：${message(caught)}`);
      return false;
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }, [bridge, importedMode, sampleMode, sampleSummary, selection, zone]);

  const refreshAll = useCallback(async () => {
    if (importedMode || refreshPending.current) return;
    refreshPending.current = true;
    setRefreshing(true);
    setRefreshStatus("正在刷新用量与模型目录…");
    setImportStatus("");
    try {
      const [usageReady, metadataReady] = await Promise.all([refresh(), fetchMetadata(true)]);
      setTick((value) => value + 1);
      setRefreshStatus(usageReady && metadataReady
        ? "用量、模型目录与价格已刷新。"
        : usageReady ? "用量已刷新；部分模型或价格接口读取失败。" : "模型和价格刷新完成；用量读取失败。");
    } catch (caught) {
      setRefreshStatus(`刷新失败：${message(caught)}`);
    } finally {
      refreshPending.current = false;
      setRefreshing(false);
    }
  }, [fetchMetadata, importedMode, refresh]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (sampleMode || bridge.visible === false) return;
    const stopWatching = watchUsage(() => void refresh());
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => { stopWatching?.(); clearInterval(timer); };
  }, [bridge, refresh, sampleMode]);
  useEffect(() => {
    const stopWatching = bridge.onVisibility((visible) => { if (visible) void refresh(); });
    return typeof stopWatching === "function" ? stopWatching : undefined;
  }, [bridge, refresh]);
  useEffect(() => { registerFonts(); }, []);

  const importUsage = async (file?: File) => {
    if (!file) return;
    setImportStatus("正在读取 JSON…");
    setRefreshStatus("");
    try {
      const value: unknown = JSON.parse(await file.text());
      const data = value && typeof value === "object" && "data" in value && !Array.isArray((value as { data?: unknown }).data)
        ? (value as { data: unknown }).data : value;
      const normalized = summarizeUsage(data);
      if (!normalized.date && !normalized.today && !normalized.calls && !normalized.agents.length) throw new Error("文件不是有效的 usage:day 响应");
      setRawSummary(normalized);
      setSampleMode(false);
      setImportedMode(true);
      setSelection({ period: "range", date: "", from: normalized.from === "all" ? "" : normalized.from, to: normalized.date });
      setImportStatus(`已从 ${file.name} 导入 usage:day 数据 · ${normalized.calls.toLocaleString("zh-CN")} 次调用。`);
    } catch (caught) { setImportStatus(`导入失败：${message(caught)}`); }
  };

  const restoreSample = () => {
    setSampleMode(true);
    setImportedMode(false);
    const choice: UsageSelection = { period: "day", date: dateInZone(zone) };
    setSelection(choice);
    setImportStatus("已恢复示例用量。");
    setRefreshStatus("");
  };
  const period = (periodId: QuickPeriod) => {
    if (standalone) { setSampleMode(true); setImportedMode(false); }
    const date = dateInZone(zone);
    setSelection({ period: periodId, date: periodId === "day" ? date : "" });
    setImportStatus("");
    setRefreshStatus("");
  };
  const date = (value: string) => { if (standalone) { setSampleMode(true); setImportedMode(false); } setSelection({ period: "day", date: value }); setImportStatus(""); setRefreshStatus(""); };
  const range = (from: string, to: string) => { if (standalone) { setSampleMode(true); setImportedMode(false); } setSelection({ period: "range", from, to, date: "" }); setImportStatus(""); setRefreshStatus(""); };
  const reloadPrice = async (url: string) => {
    update({ priceConfigUrl: url });
    setPriceUrl(url);
    await fetchMetadata(true, url);
    setTick((value) => value + 1);
    await refresh();
  };

  const addFont = async (file: File): Promise<string> => storeAsset("fonts", file);
  const addBackground = async (file: File): Promise<string> => storeAsset("backgrounds", file);
  const renderReceiptSVG = async () => {
    const source = document.querySelector<HTMLElement>("#receipt");
    if (!source || !currentSummary) throw new Error("当前没有可导出的账单");
    await document.fonts.ready;
    const fonts = await Promise.all([
      ...builtinFaces.map(async (font) => {
        const response = await fetch(new URL(`fonts/${font.path}`, location.href), { credentials: "omit" });
        if (!response.ok) throw new Error(`无法读取内置字体：${font.path}`);
        return { family: font.family, path: font.path, weight: font.weight, style: font.style, data: await blobToBase64(await response.blob()) };
      }),
      ...options.customFonts.map(async (font) => {
        const blob = await readAsset("fonts", font.assetId);
        return { family: customFontFamily(font.assetId), path: font.assetId, weight: "400", style: "normal", data: await blobToBase64(blob) };
      }),
    ]);
    const embeddedFaces = fonts.map(({ family, path, weight, style, data }) => {
      const mime = fontMimeForAsset(path) || "font/ttf";
      const format = mime === "font/woff2" ? "woff2" : mime === "font/woff" ? "woff" : mime === "font/otf" ? "opentype" : "truetype";
      return `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};src:url(data:${mime};base64,${data}) format("${format}")}`;
    }).join("");
    const clone = source.cloneNode(true) as HTMLElement;
    copyComputedStyles(source, clone);
    clone.lang = source.closest<HTMLElement>("[lang]")?.lang || document.documentElement.lang;
    clone.style.transform = "none";
    clone.style.width = `${RECEIPT_BASE_WIDTH}px`;
    clone.style.height = "auto";
    clone.style.margin = "0";
    clone.style.boxShadow = "none";
    clone.style.overflow = "hidden";
    clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
    const height = Math.max(1, Math.ceil(parseFloat(getComputedStyle(source).height) || source.scrollHeight));
    const paper = options.background === "transparent" ? "transparent" : safeColor(options.paper, "#ffffff");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${RECEIPT_BASE_WIDTH}" height="${height}" viewBox="0 0 ${RECEIPT_BASE_WIDTH} ${height}"><title>Magpie 费用小票</title><foreignObject x="0" y="0" width="${RECEIPT_BASE_WIDTH}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${RECEIPT_BASE_WIDTH}px;height:${height}px;overflow:hidden"><style>${embeddedFaces}</style>${new XMLSerializer().serializeToString(clone)}</div></foreignObject></svg>`;
    return { width: RECEIPT_BASE_WIDTH, height, markup: svg, paper, name: `magpie-receipt-${currentSummary.from || currentSummary.date}-${currentSummary.date}`.replace(/[^a-z0-9_-]+/gi, "-") };
  };

  const renderImage = async (fileFormat: ExportFormat, scale: number) => {
    if (!Number.isInteger(scale) || scale < 1 || scale > 4) throw new Error("请选择 1× 至 4× 清晰度");
    const svg = await renderReceiptSVG();
    const width = svg.width * scale;
    const height = svg.height * scale;
    if (fileFormat !== "svg" && (width > MAX_IMAGE_SIDE || height > MAX_IMAGE_SIDE || width * height > MAX_IMAGE_PIXELS)) throw new Error("图片尺寸超出浏览器绘图范围，请降低倍率或改用 SVG");
    if (fileFormat === "svg") return { blob: new Blob([svg.markup], { type: "image/svg+xml;charset=utf-8" }), name: svg.name };
    const image = new Image();
    const data = await blobToDataURL(new Blob([svg.markup], { type: "image/svg+xml;charset=utf-8" }));
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("无法渲染小票图片")); image.src = data; });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: fileFormat !== "jpeg" });
    if (!context) throw new Error("浏览器无法建立图片绘制环境");
    if (fileFormat === "jpeg") { context.fillStyle = svg.paper === "transparent" ? "#ffffff" : svg.paper; context.fillRect(0, 0, width, height); }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    const mime = fileFormat === "jpeg" ? "image/jpeg" : fileFormat === "webp" ? "image/webp" : "image/png";
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("浏览器无法生成图像")), mime, .94));
    if (blob.type !== mime) throw new Error(`${fileFormat.toUpperCase()} 编码当前不可用`);
    return { blob, name: svg.name };
  };

  const renderPng = async (scale: number): Promise<Blob> => (await renderImage("png", scale)).blob;
  const exportImage = async (format: string, scale: number) => {
    const fileFormat = format as ExportFormat;
    const { blob, name } = await renderImage(fileFormat, scale);
    return saveImage(blob, name, fileFormat);
  };

  return <>
    <div id="connection-indicator" data-state={loading ? "connecting" : currentSummary ? "live" : "error"} hidden aria-live="polite">{loading ? "正在连接" : currentSummary ? "实时更新" : "无法连接"}</div>
    <Workspace
      options={options} update={update} selection={selection} summary={currentSummary} rawSummary={rawSummary}
      catalogs={models.catalog} priceConfig={priceConfig} priceUrl={priceUrl} priceError={priceError} catalogError={models.errors}
      usageStatus={usageStatus} importStatus={importStatus} usageLoading={loading}
      refreshStatus={refreshStatus} refreshing={refreshing} refreshAvailable={!importedMode}
      money={(usd: number) => formatMoneyValue(usd, options, currentSummary)}
      loadingPrice={priceLoading} saveStatus={initial.warning || saveStatus} assets={assets} onPeriod={period} onDate={date}
      onRange={range} onRefresh={refreshAll} onImport={importUsage} onRestoreSample={restoreSample}
      onReloadPrice={reloadPrice} onExport={exportImage} onCopy={renderPng}
      onFont={addFont} onBackground={addBackground} />
    <p className="sr-only" role="status" aria-live="polite">{usageStatus} {importStatus} {refreshStatus}</p>
  </>;
}

function formatMoneyValue(amount: number, options: ReceiptOptions, summary: UsageSummary | null) {
  const cny = options.currency === "CNY" || (options.currency === "auto" && summary?.currency === "CNY");
  const converted = cny && summary?.rate ? amount * summary.rate : amount;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: options.decimals,
    maximumFractionDigits: options.decimals,
  }).format(converted);
  return `${cny && summary?.rate ? "¥" : "$"}${formatted}`;
}

function copyComputedStyles(source: Element, target: Element) {
  const style = getComputedStyle(source);
  const element = target as HTMLElement;
  for (let index = 0; index < style.length; index += 1) {
    const property = style.item(index);
    element.style.setProperty(property, style.getPropertyValue(property));
  }
  if (source instanceof HTMLElement && !source.childElementCount && source.textContent?.trim() && style.whiteSpace === "normal") {
    const range = document.createRange();
    range.selectNodeContents(source);
    const fragments = [...range.getClientRects()];
    if (fragments.length && fragments.every((fragment) => fragment.top < fragments[0].bottom && fragment.bottom > fragments[0].top)) {
      element.style.whiteSpace = "nowrap";
    }
  }
  [...source.children].forEach((child, index) => {
    if (target.children[index]) copyComputedStyles(child, target.children[index]);
  });
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("无法读取导出字体"));
    reader.readAsDataURL(blob);
  });
}
function blobToDataURL(blob: Blob) {
  return asDataURL(blob);
}

const element = document.querySelector<HTMLElement>("#root");
if (element) createRoot(element).render(<App />);
