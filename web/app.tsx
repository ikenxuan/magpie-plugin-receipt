import "./style.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Link, Spinner } from "@heroui/react";
import {
  applyModelPricing,
  normalizeModelCatalog,
  summarizeUsage,
  type ModelCatalogEntry,
  type PriceConfig,
  type QuickPeriod,
  type ReceiptOptions,
  type UsageSelection,
  type UsageSummary,
} from "./domain/core.ts";
import { initializePeriodModules } from "./domain/modules.ts";
import { createReceiptExporter } from "./receipt/export.ts";
import { prepareReceiptStamps } from "./receipt/stamps.ts";
import Workspace from "./controls/workspace.tsx";
import {
  connect,
  createUsageReader,
  dateInZone,
  getMetadata,
  message,
  standalone,
  storeAsset,
  watchUsage,
} from "./platform/runtime.ts";
import {
  type Bridge,
  loadSettings,
  registerFonts,
  useAssets,
  useSettings,
} from "./platform/settings.ts";

type ModelData = { vendors: ModelCatalogEntry[]; catalog: ModelCatalogEntry[]; errors: string };

function Loading({ error }: { error: string }) {
  return (
    <main className="grid min-h-dvh w-full place-content-center justify-items-center gap-3 bg-background px-5 text-center text-foreground">
      <Spinner color="accent" size="lg" aria-label="正在载入" />
      <h1 className="m-0 text-lg font-semibold">费用小票</h1>
      <p role="alert" className="m-0 max-w-xl break-words text-sm text-muted">
        {error}
      </p>
      <Link href="./">重新打开</Link>
    </main>
  );
}

function App() {
  const [loaded, setLoaded] = useState<{
    bridge: Bridge;
    initial: Awaited<ReturnType<typeof loadSettings>>;
  } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void connect()
      .then(async (bridge) => {
        const initial = await loadSettings(bridge);
        if (active) setLoaded({ bridge, initial });
      })
      .catch((caught) => {
        if (active) setError(`应用初始化失败：${message(caught)}`);
      });
    return () => {
      active = false;
    };
  }, []);
  if (!loaded)
    return (
      <Loading error={error || (standalone ? "正在准备独立 Web 示例…" : "正在连接 Magpie…")} />
    );
  return <LoadedApp bridge={loaded.bridge} initial={loaded.initial} />;
}

function LoadedApp({
  bridge,
  initial,
}: {
  bridge: Bridge;
  initial: Awaited<ReturnType<typeof loadSettings>>;
}) {
  const { options, update, saveStatus } = useSettings(bridge, initial);
  const assets = useAssets(options);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const today = dateInZone(zone);
  const [selection, setSelection] = useState<UsageSelection>({ period: "day", date: today });
  const [rawSummary, setRawSummary] = useState<UsageSummary | null>(null);
  const [importedMode, setImportedMode] = useState(false);
  const [priceConfig, setPriceConfig] = useState<PriceConfig | null>(null);
  const [priceError, setPriceError] = useState("");
  const [priceLoading, setPriceLoading] = useState(false);
  const [models, setModels] = useState<ModelData>({ vendors: [], catalog: [], errors: "" });
  const [usageStatus, setUsageStatus] = useState("");
  const [importStatus, setImportStatus] = useState("");
  const [refreshStatus, setRefreshStatus] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  const includeHistory =
    selection.period === "month" &&
    options.modules.some((item) => item.id === "heatmap" && item.enabled);
  const readUsage = useMemo(
    () => createUsageReader(bridge, selection, zone, includeHistory),
    [bridge, selection, zone, includeHistory],
  );
  const pending = useRef<typeof readUsage | null>(null);
  const refreshPending = useRef(false);
  const metadataRequestId = useRef(0);
  const metadataRequest = useRef<{ requestId: number; promise: Promise<boolean> } | null>(null);

  const currentSummary = useMemo(
    () =>
      rawSummary
        ? applyModelPricing(rawSummary, options, priceConfig, new Date(), models.catalog)
        : null,
    [rawSummary, options, priceConfig, models.catalog, tick],
  );
  const fetchMetadata = useCallback((force = false): Promise<boolean> => {
    const activeRequest = metadataRequest.current;
    if (!force && activeRequest) return activeRequest.promise;

    const requestId = ++metadataRequestId.current;
    const promise = (async () => {
      setPriceLoading(true);
      const [prices, vendorResult, modelResult] = await Promise.allSettled([
        getMetadata("prices", force),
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
        const rawVendors = Array.isArray((vendorResult.value as { data?: unknown[] })?.data)
          ? (vendorResult.value as { data: ModelCatalogEntry[] }).data
          : [];
        const rawModels = normalizeModelCatalog(modelResult.value);
        const vendorMap = new Map(
          rawVendors
            .filter((vendor) => typeof vendor.name === "string")
            .map((vendor) => [vendor.name, vendor]),
        );
        const catalog = rawModels
          .map((model) => ({ ...model, vendorInfo: vendorMap.get(model.vendor) }))
          .sort(
            (a, b) =>
              a.vendor.localeCompare(b.vendor, "zh-CN") || a.id.localeCompare(b.id, "zh-CN"),
          );
        setModels({ vendors: rawVendors, catalog, errors: "" });
        modelsReady = true;
      } else {
        const failures = [vendorResult, modelResult]
          .filter((result) => result.status === "rejected")
          .map((result) => (result.status === "rejected" ? message(result.reason) : ""));
        setModels((current) => ({ ...current, errors: failures.join("；") }));
      }
      setPriceLoading(false);
      return priceReady && modelsReady;
    })().finally(() => {
      if (metadataRequest.current?.requestId === requestId) metadataRequest.current = null;
    });
    metadataRequest.current = { requestId, promise };
    return promise;
  }, []);

  useEffect(() => {
    void fetchMetadata();
  }, [fetchMetadata]);

  const refresh = useCallback(
    async (force = false): Promise<boolean> => {
      if (importedMode || pending.current === readUsage) return false;
      pending.current = readUsage;
      setLoading(true);
      setUsageStatus("");
      try {
        const usage = await readUsage(force);
        const summary = await prepareReceiptStamps(usage);
        if (pending.current !== readUsage) return false;
        setRawSummary(summary);
        setUsageStatus("");
        return true;
      } catch (caught) {
        if (pending.current === readUsage) setUsageStatus(`读取失败：${message(caught)}`);
        return false;
      } finally {
        if (pending.current === readUsage) {
          pending.current = null;
          setLoading(false);
        }
      }
    },
    [importedMode, readUsage],
  );

  const refreshAll = useCallback(async () => {
    if (importedMode || refreshPending.current) return;
    refreshPending.current = true;
    setRefreshing(true);
    setRefreshStatus("正在刷新用量与模型目录…");
    setImportStatus("");
    try {
      const [usageReady, metadataReady] = await Promise.all([refresh(true), fetchMetadata(true)]);
      setTick((value) => value + 1);
      setRefreshStatus(
        usageReady && metadataReady
          ? "用量、模型目录与价格已刷新。"
          : usageReady
            ? "用量已刷新；部分模型或价格接口读取失败。"
            : "模型和价格刷新完成；用量读取失败。",
      );
    } catch (caught) {
      setRefreshStatus(`刷新失败：${message(caught)}`);
    } finally {
      refreshPending.current = false;
      setRefreshing(false);
    }
  }, [fetchMetadata, importedMode, refresh]);

  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (standalone || bridge.visible === false) return;
    const stopWatching = watchUsage(() => void refresh());
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => {
      stopWatching?.();
      clearInterval(timer);
    };
  }, [bridge, refresh]);
  useEffect(() => {
    const stopWatching = bridge.onVisibility((visible) => {
      if (visible) void refresh();
    });
    return typeof stopWatching === "function" ? stopWatching : undefined;
  }, [bridge, refresh]);
  useEffect(() => {
    registerFonts();
  }, []);

  const importUsage = async (file?: File) => {
    if (!file) return;
    setImportStatus("正在读取 JSON…");
    setRefreshStatus("");
    try {
      const value: unknown = JSON.parse(await file.text());
      const data =
        value &&
        typeof value === "object" &&
        "data" in value &&
        !Array.isArray((value as { data?: unknown }).data)
          ? (value as { data: unknown }).data
          : value;
      const normalized = summarizeUsage(data);
      if (!normalized.date && !normalized.today && !normalized.calls && !normalized.agents.length)
        throw new Error("文件不是有效的 usage:day 响应");
      const summary = await prepareReceiptStamps(normalized);
      pending.current = null;
      setLoading(false);
      setRawSummary(summary);
      setImportedMode(true);
      setSelection({
        period: "range",
        date: "",
        from: normalized.from === "all" ? "" : normalized.from,
        to: normalized.date,
      });
      setImportStatus(
        `已从 ${file.name} 导入 usage:day 数据 · ${normalized.calls.toLocaleString("zh-CN")} 次调用。`,
      );
    } catch (caught) {
      setImportStatus(`导入失败：${message(caught)}`);
    }
  };

  const selectPeriod = (choice: UsageSelection) => {
    const modules = initializePeriodModules(options.modules, choice.period);
    if (modules !== options.modules) update({ modules });
    pending.current = null;
    setRawSummary(null);
    setImportedMode(false);
    setSelection(choice);
    setImportStatus("");
    setRefreshStatus("");
  };
  const period = (periodId: QuickPeriod) =>
    selectPeriod({ period: periodId, date: periodId === "day" ? dateInZone(zone) : "" });
  const restoreSample = () => {
    period("day");
    setImportStatus("已恢复示例用量。");
  };
  const reloadPrice = async () => {
    await fetchMetadata(true);
    setTick((value) => value + 1);
  };

  const addFont = async (file: File): Promise<string> => storeAsset("fonts", file);
  const exporter = useMemo(
    () => createReceiptExporter(options, currentSummary),
    [options, currentSummary, selection, priceError, usageStatus, assets.fontError],
  );

  return (
    <>
      <div
        id="connection-indicator"
        data-state={loading ? "connecting" : currentSummary ? "live" : "error"}
        hidden
        aria-live="polite"
      >
        {loading ? "正在连接" : currentSummary ? "实时更新" : "无法连接"}
      </div>
      <Workspace
        options={options}
        update={update}
        selection={selection}
        summary={currentSummary}
        rawSummary={rawSummary}
        catalogs={models.catalog}
        priceConfig={priceConfig}
        priceError={priceError}
        catalogError={models.errors}
        usageStatus={usageStatus}
        importStatus={importStatus}
        usageLoading={loading}
        refreshStatus={refreshStatus}
        refreshing={refreshing}
        refreshAvailable={!importedMode}
        money={(usd: number) => formatMoneyValue(usd, options, currentSummary)}
        loadingPrice={priceLoading}
        saveStatus={initial.warning || saveStatus}
        assets={assets}
        onPeriod={period}
        onDate={(date) => selectPeriod({ period: "day", date })}
        onRange={(from, to) => selectPeriod({ period: "range", from, to, date: "" })}
        onRefresh={refreshAll}
        onImport={importUsage}
        onRestoreSample={restoreSample}
        onReloadPrice={reloadPrice}
        exporter={exporter}
        onFont={addFont}
      />
      <p className="sr-only" role="status" aria-live="polite">
        {usageStatus} {importStatus} {refreshStatus}
      </p>
    </>
  );
}

function formatMoneyValue(amount: number, options: ReceiptOptions, summary: UsageSummary | null) {
  const cny =
    options.currency === "CNY" || (options.currency === "auto" && summary?.currency === "CNY");
  const converted = cny && summary?.rate ? amount * summary.rate : amount;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: options.decimals,
    maximumFractionDigits: options.decimals,
  }).format(converted);
  return `${cny && summary?.rate ? "¥" : "$"}${formatted}`;
}

const element = document.querySelector<HTMLElement>("#root");
if (element) createRoot(element).render(<App />);
