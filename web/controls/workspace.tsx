import { memo, useEffect, useLayoutEffect, useRef, useState, type JSX } from "react";
import { FileTrigger } from "react-aria-components";
import { Button, Card, I18nProvider, Link, Modal, ScrollShadow, Spinner } from "@heroui/react";
import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { MoonStarsIcon } from "@phosphor-icons/react/dist/csr/MoonStars";
import { ReceiptIcon } from "@phosphor-icons/react/dist/csr/Receipt";
import { SunIcon } from "@phosphor-icons/react/dist/csr/Sun";
import {
  RECEIPT_BASE_WIDTH,
  getReceiptTheme,
  type ModelCatalogEntry,
  type ModelMapping,
  type PriceConfig,
  type UsageSummary,
} from "../domain/core.ts";
import { useExportPanel } from "./export.tsx";
import SettingsTabs from "./settings-tabs.tsx";
import PeriodControls, { type PeriodControlsProps } from "./period.tsx";
import ReceiptPreview from "../receipt/receipt.tsx";
import type { ReceiptExporter } from "../receipt/export.ts";
import { message, standalone } from "../platform/runtime.ts";
import { type Options, type Update } from "../platform/settings.ts";

const Receipt = memo(ReceiptPreview);

const RECEIPT_SCALE = RECEIPT_BASE_WIDTH;

export type WorkspaceProps = Omit<PeriodControlsProps, "today"> & {
  options: Options;
  update: Update;
  summary: UsageSummary | null;
  rawSummary: UsageSummary | null;
  catalogs: ModelCatalogEntry[];
  priceConfig: PriceConfig | null;
  priceError: string;
  catalogError: string;
  loadingPrice: boolean;
  saveStatus: string;
  assets: { fontError: string };
  usageStatus: string;
  importStatus: string;
  usageLoading: boolean;
  refreshStatus: string;
  refreshing: boolean;
  refreshAvailable: boolean;
  onRefresh: () => Promise<void>;
  onImport: (file?: File) => void;
  onRestoreSample: () => void;
  onReloadPrice: () => void;
  exporter: ReceiptExporter;
  money: (usd: number) => string;
  onFont: (file: File) => Promise<string>;
};

export default function Workspace({
  options,
  update,
  selection,
  summary,
  rawSummary,
  catalogs,
  priceConfig,
  priceError,
  catalogError,
  loadingPrice,
  refreshAvailable,
  saveStatus,
  assets,
  usageStatus,
  importStatus,
  usageLoading,
  refreshStatus,
  refreshing,
  onPeriod,
  onDate,
  onRange,
  onRefresh,
  onImport,
  onRestoreSample,
  onReloadPrice,
  exporter,
  money,
  onFont,
}: WorkspaceProps): JSX.Element {
  const [section, setSection] = useState("overview");
  const [copyPreview, setCopyPreview] = useState("");
  const exportPanel = useExportPanel(exporter, Boolean(summary), setCopyPreview);
  const dataStatus =
    usageStatus ||
    refreshStatus ||
    importStatus ||
    (usageLoading
      ? "正在读取用量…"
      : summary
        ? standalone
          ? "Web 示例账单 · 当前区间"
          : "网关数据已更新"
        : "等待账单数据");
  useEffect(
    () => () => {
      if (copyPreview) URL.revokeObjectURL(copyPreview);
    },
    [copyPreview],
  );
  const [fontStatus, setFontStatus] = useState("");
  const [applyUploadedFont, setApplyUploadedFont] = useState(true);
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
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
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
  const uploadFont = async (file?: File) => {
    if (!file) return;
    setFontStatus("正在载入字体…");
    try {
      const assetId = await onFont(file);
      const mime =
        file.type ||
        (file.name.endsWith(".woff2")
          ? "font/woff2"
          : file.name.endsWith(".woff")
            ? "font/woff"
            : file.name.endsWith(".otf")
              ? "font/otf"
              : "font/ttf");
      const font = {
        id: `custom-${assetId}`,
        name: file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "自定义字体",
        assetId,
        format: mime,
      };
      update({
        customFonts: [...options.customFonts.filter((item) => item.id !== font.id), font],
        ...(applyUploadedFont ? { fontId: font.id } : {}),
        customFont: font.name,
        customFontId: assetId,
      });
      setFontStatus(`已添加 ${font.name}`);
    } catch (error) {
      setFontStatus(`上传失败：${message(error)}`);
    }
  };
  const onFontChange = (file?: File) => {
    void uploadFont(file);
  };
  return (
    <div className="workspace-shell min-h-dvh w-full bg-background text-foreground">
      <header className="sticky top-0 z-40 flex min-h-16 w-full items-center justify-between gap-3 bg-background/95 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
        <Link href="#receipt-preview" aria-label="转到小票预览">
          <ReceiptIcon aria-hidden="true" className="size-9 shrink-0" weight="fill" />
          <span className="grid min-w-0 gap-0.5">
            <span className="font-mono text-[10px] font-semibold tracking-[.14em] text-muted">
              MAGPIE GATEWAY
            </span>
            <span className="truncate text-lg font-semibold tracking-tight">费用工作台</span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <span
            aria-live="polite"
            className={`hidden items-center gap-2 text-xs sm:flex ${dataStatus.includes("失败") ? "text-danger" : "text-muted"}`}
          >
            <span
              className={`size-2 rounded-full ${dataStatus.includes("失败") ? "bg-danger" : summary ? "bg-success" : "bg-warning"}`}
            />
            {dataStatus.includes("失败") ? "读取异常" : summary ? "数据已载入" : "正在连接"}
          </span>
          <Button
            isIconOnly
            aria-label={dark ? "切换浅色模式" : "切换深色模式"}
            onPress={() => {
              setDark((value) => {
                const next = !value;
                try {
                  localStorage.setItem("receipt-theme", next ? "dark" : "light");
                } catch {}
                return next;
              });
            }}
            variant="tertiary"
          >
            {dark ? (
              <SunIcon aria-hidden="true" size={16} weight="fill" />
            ) : (
              <MoonStarsIcon aria-hidden="true" size={16} weight="fill" />
            )}
          </Button>
          <span aria-busy={refreshing || usageLoading || loadingPrice}>
            <Button
              isIconOnly
              aria-label={
                !refreshAvailable
                  ? "导入数据模式下无法刷新用量"
                  : refreshing || usageLoading || loadingPrice
                    ? "正在刷新用量和模型目录"
                    : "刷新用量和模型目录"
              }
              isDisabled={!refreshAvailable || refreshing || usageLoading || loadingPrice}
              onPress={onRefresh}
              variant="tertiary"
            >
              {refreshing || usageLoading || loadingPrice ? (
                <Spinner size="sm" />
              ) : (
                <ArrowClockwiseIcon aria-hidden="true" size={16} weight="fill" />
              )}
            </Button>
          </span>
        </div>
      </header>
      {standalone && (
        <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 bg-accent-soft px-4 py-2 text-xs text-accent-soft-foreground sm:px-6 lg:px-8">
          <span className="flex items-center gap-2">
            <ReceiptIcon aria-hidden="true" className="size-4 shrink-0" weight="fill" />
            独立 Web · 示例账单可用，设置和上传资源保存在此浏览器。
          </span>
          <Button variant="secondary" onPress={onRestoreSample}>
            恢复示例账单
          </Button>
        </div>
      )}
      <main
        id="workspace"
        className="grid w-full grid-cols-1 items-start gap-5 px-3 py-5 sm:gap-8 sm:px-6 sm:py-7 min-[1200px]:grid-cols-[minmax(400px,35rem)_minmax(0,1fr)] 2xl:px-8"
      >
        <aside
          id="editor"
          className="sidebar grid min-w-0 grid-rows-[minmax(0,1fr)] min-[1200px]:sticky min-[1200px]:top-20 min-[1200px]:max-h-[calc(100dvh-5rem)]"
          aria-label="统计和小票控制面板"
        >
          <ScrollShadow hideScrollBar orientation="vertical" visibility="none">
            <div className="grid min-w-0 content-start gap-4">
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]">
                <Card variant="transparent">
                  <Card.Header>
                    <div className="grid min-w-0 gap-1">
                      <Card.Title>统计区间</Card.Title>
                      <Card.Description id="last-updated">
                        <span className="block min-w-0 break-words" title={dataStatus}>
                          {dataStatus}
                        </span>
                      </Card.Description>
                    </div>
                  </Card.Header>
                  <Card.Content>
                    <div className="grid min-w-0 gap-4">
                      <I18nProvider locale="zh-CN">
                        <PeriodControls
                          selection={selection}
                          today={today}
                          onPeriod={onPeriod}
                          onDate={onDate}
                          onRange={onRange}
                        />
                      </I18nProvider>
                      {standalone && (
                        <div className="grid min-w-0 gap-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="m-0 text-sm font-medium">导入 usage:day JSON</p>
                            <Button variant="tertiary" onPress={onRestoreSample}>
                              使用示例数据
                            </Button>
                          </div>
                          <FileTrigger
                            aria-label="导入 usage:day JSON"
                            acceptedFileTypes={["application/json"]}
                            onSelect={(files) => onImport(files?.[0])}
                          >
                            <Button variant="secondary">选择 JSON 文件</Button>
                          </FileTrigger>
                          <p className="m-0 text-xs leading-relaxed text-muted">
                            选择一份 Magpie usage:day 响应 JSON
                            文件；不会上传，内容仅保存在本地浏览器会话。
                          </p>
                          {!refreshAvailable && (
                            <p className="m-0 text-xs text-muted">
                              当前用量来自导入文件，已停用实时刷新；选择日期或切换区间可返回示例数据。
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </Card.Content>
                </Card>
              </div>

              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]">
                <Card variant="transparent">
                  <SettingsTabs
                    section={section}
                    onSection={setSection}
                    options={options}
                    update={update}
                    onFont={onFontChange}
                    removeFont={(id) =>
                      update({
                        customFonts: options.customFonts.filter((font) => font.id !== id),
                        fontId:
                          options.fontId === id
                            ? getReceiptTheme(options.themeId)?.fontId || "instrument-sans"
                            : options.fontId,
                      })
                    }
                    fontStatus={fontStatus}
                    setApplyUploadedFont={setApplyUploadedFont}
                    applyUploadedFont={applyUploadedFont}
                    fontError={assets.fontError}
                    summary={summary}
                    selection={selection}
                    money={money}
                    exportPanel={exportPanel}
                    modelProps={{
                      catalog: catalogs,
                      priceConfig,
                      loading: loadingPrice,
                      priceError,
                      catalogError,
                      rawSummary,
                      mappings: options.modelMappings,
                      onMappingsChange: saveRule,
                      onReload: onReloadPrice,
                      money,
                    }}
                  />
                </Card>
              </div>
              <p className="m-0 px-1 text-sm text-muted" role="status" aria-live="polite">
                {saveStatus}
              </p>
            </div>
          </ScrollShadow>
        </aside>

        <section
          id="receipt-preview"
          className="receipt-column grid min-w-0 content-start gap-3"
          aria-label="小票预览"
        >
          <div className="flex min-w-0 flex-wrap items-end justify-between gap-2 px-1">
            <div className="grid gap-0.5">
              <span className="font-mono text-[10px] font-semibold tracking-[.14em] text-muted">
                LIVE PREVIEW
              </span>
              <h1 className="m-0 text-xl font-semibold tracking-tight">小票预览</h1>
            </div>
            <span className="text-xs tabular-nums text-muted">720 px · 等比缩放</span>
          </div>
          <div
            id="receipt-frame"
            ref={previewFrame}
            className="receipt-frame relative min-w-0 w-full overflow-hidden rounded-sm bg-surface-secondary shadow-xl"
          >
            <div id="receipt-root">
              <Receipt
                options={options}
                summary={summary}
                selection={selection}
                priceConfigError={priceError}
                loadError={usageStatus.includes("读取失败") ? usageStatus : ""}
              />
            </div>
          </div>
        </section>
      </main>
      <Modal.Backdrop
        isOpen={Boolean(copyPreview)}
        onOpenChange={(open) => {
          if (!open) setCopyPreview("");
        }}
      >
        <Modal.Container scroll="inside">
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>复制小票图片</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p className="text-sm text-muted">
                浏览器未允许自动复制。请右键或长按下方小票，选择「复制图片」。
              </p>
              {copyPreview && (
                <img className="h-auto w-full" src={copyPreview} alt="已渲染的 PNG 小票" />
              )}
            </Modal.Body>
            <Modal.Footer>
              <Button slot="close" variant="secondary">
                关闭
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </div>
  );
}
