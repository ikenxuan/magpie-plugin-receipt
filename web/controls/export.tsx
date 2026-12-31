import { useEffect, useState } from "react";
import { Button, Label, ListBox, Select, Spinner } from "@heroui/react";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/csr/ClipboardText";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/csr/DownloadSimple";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { ImageIcon } from "@phosphor-icons/react/dist/csr/Image";
import { copyReceipt } from "../platform/clipboard.ts";
import { copyImageToBridge, message, standalone } from "../platform/runtime.ts";
import {
  formatExportSize,
  type ExportDetails,
  type ExportFormat,
  type ReceiptExporter,
} from "../receipt/export.ts";

const FORMATS = [
  { id: "png", label: "PNG" },
  { id: "jpeg", label: "JPEG" },
  { id: "webp", label: "WebP" },
  { id: "svg", label: "SVG" },
] as const;
const SCALES = [1, 2, 3, 4];

type MeasurementProps = {
  active: boolean;
  baseWidth: number;
  exporter: ReceiptExporter;
  format: ExportFormat;
  scale: number;
};

function ExportMeasurement({ active, baseWidth, exporter, format, scale }: MeasurementProps) {
  const key = `${format}:${scale}`;
  const [stored, setStored] = useState<{
    key: string;
    exporter: ReceiptExporter;
    result: { details: ExportDetails } | { error: string };
  }>();
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let idle: number | undefined;
    const measure = async () => {
      try {
        const details = await exporter.getDetails(format, scale);
        if (!cancelled) setStored({ key, exporter, result: { details } });
      } catch (error) {
        if (!cancelled) setStored({ key, exporter, result: { error: message(error) } });
      }
    };
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === "function")
        idle = window.requestIdleCallback(measure, { timeout: 750 });
      else void measure();
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
  }, [active, exporter, key]);

  const result = stored?.key === key && stored.exporter === exporter ? stored.result : undefined;
  const details = result && "details" in result ? result.details : undefined;
  const error = result && "error" in result ? result.error : "";
  const [size, unit] = details ? formatExportSize(details.bytes).split(" ") : [];
  const width = details?.width ?? baseWidth * scale;
  return (
    <output
      data-export-details
      data-state={!result ? "loading" : details ? "ready" : "error"}
      data-width={width}
      data-height={details?.height}
      data-bytes={details?.bytes}
      aria-label={error || undefined}
      aria-live="polite"
      aria-busy={!result}
      title={error || undefined}
      className="grid min-w-0 gap-3 pt-2"
    >
      <dl className="m-0 grid min-w-0 grid-cols-[3fr_2fr] gap-2 text-center tabular-nums @xs:grid-cols-2">
        <div className="grid min-w-0 gap-1">
          <dt className="flex items-center justify-center gap-1 text-xs text-muted">
            <ImageIcon aria-hidden="true" size={14} weight="fill" />
            分辨率
          </dt>
          <dd className="m-0 text-sm leading-7 whitespace-nowrap @xs:text-lg">
            <strong className="font-semibold">
              {width} × {details?.height ?? "—"}
            </strong>{" "}
            <span className="text-xs text-muted">px</span>
          </dd>
        </div>
        <div className="grid min-w-0 gap-1">
          <dt className="flex items-center justify-center gap-1 text-xs text-muted">
            <FileIcon aria-hidden="true" size={14} weight="fill" />
            文件大小
          </dt>
          <dd className="m-0 text-sm leading-7 whitespace-nowrap @xs:text-lg">
            {details ? (
              <>
                <strong className="font-semibold">{size}</strong>{" "}
                <span className="text-xs text-muted">{unit}</span>
              </>
            ) : error ? (
              <span className="text-sm text-danger" title={error}>
                不可用
              </span>
            ) : (
              <span className="flex h-7 items-center justify-center gap-1 text-xs text-muted">
                <Spinner color="current" size="sm" />
                计算中
              </span>
            )}
          </dd>
        </div>
      </dl>
    </output>
  );
}

export function useExportPanel(
  exporter: ReceiptExporter,
  baseWidth: number,
  available: boolean,
  setCopyPreview: (url: string) => void,
) {
  const [format, setFormat] = useState<ExportFormat>("png");
  const [scale, setScale] = useState(2);
  const [busy, setBusy] = useState(false);
  const label = FORMATS.find((item) => item.id === format)!.label;
  const [storedStatus, setStoredStatus] = useState<{
    exporter: ReceiptExporter;
    format: ExportFormat;
    scale: number;
    value: string;
  }>();
  const status =
    storedStatus?.exporter === exporter &&
    storedStatus.format === format &&
    storedStatus.scale === scale
      ? storedStatus.value
      : "";
  const updateStatus = (value: string) => setStoredStatus({ exporter, format, scale, value });

  const onExport = async () => {
    setBusy(true);
    updateStatus("正在渲染小票…");
    try {
      await exporter.exportImage(format, scale);
      updateStatus(`${label} 已生成。`);
    } catch (error) {
      updateStatus(`导出失败：${message(error)}`);
    } finally {
      setBusy(false);
    }
  };
  const onCopy = async () => {
    setBusy(true);
    updateStatus("正在复制小票…");
    try {
      const preview = await copyReceipt(exporter.renderPng(scale), copyImageToBridge);
      if (preview) {
        setCopyPreview(URL.createObjectURL(preview));
        updateStatus("浏览器未允许自动复制，请在图片上右键或长按复制。");
      } else {
        updateStatus("图片已复制，可以直接粘贴。");
      }
    } catch (error) {
      updateStatus(`复制失败：${message(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return (active: boolean) => (
    <div className="settings-panel @container grid min-w-0 content-start gap-4 lg:gap-5 lg:p-5">
      <div className="grid gap-1">
        <h2 className="m-0 text-base font-semibold">复制与导出</h2>
        <p className="m-0 text-xs text-muted">
          {format === "svg"
            ? `SVG 保留 ${baseWidth} px 原始宽度，清晰度仅用于复制 PNG。`
            : `以 ${baseWidth} px 原始宽度为基准，复制图片始终使用 PNG。`}
        </p>
      </div>
      <div className="grid min-w-0 grid-cols-[2fr_3fr] gap-3 @sm:grid-cols-2">
        <Select
          fullWidth
          isDisabled={busy}
          value={format}
          onChange={(key) => {
            const selected = FORMATS.find((item) => item.id === key);
            if (selected) setFormat(selected.id);
          }}
        >
          <Label>图片格式</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {FORMATS.map((item) => (
                <ListBox.Item key={item.id} id={item.id} textValue={item.label}>
                  {item.label}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
        <Select
          fullWidth
          isDisabled={busy}
          value={String(scale)}
          onChange={(key) => {
            if (key !== null) setScale(Number(key));
          }}
        >
          <Label>{format === "svg" ? "复制 PNG 清晰度" : "清晰度"}</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {SCALES.map((factor) => {
                const resolution = `${factor}× · ${factor * baseWidth} px`;
                return (
                  <ListBox.Item key={factor} id={String(factor)} textValue={resolution}>
                    {resolution}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                );
              })}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
      <div className="grid min-w-0 gap-2">
        <div className="grid min-w-0 grid-cols-2 gap-2">
          <Button
            fullWidth
            isDisabled={!available || busy}
            aria-label={`${label} 导出小票`}
            variant="primary"
            onPress={onExport}
          >
            <DownloadSimpleIcon aria-hidden="true" size={16} weight="fill" />
            导出小票
          </Button>
          <Button
            fullWidth
            isDisabled={!available || busy}
            aria-label="复制渲染图片"
            variant="secondary"
            onPress={onCopy}
          >
            <ClipboardTextIcon aria-hidden="true" size={16} weight="fill" />
            复制图片
          </Button>
        </div>
        {available && (
          <ExportMeasurement
            active={active}
            baseWidth={baseWidth}
            exporter={exporter}
            format={format}
            scale={format === "svg" ? 1 : scale}
          />
        )}
        {status && (
          <p className="m-0 text-sm text-muted" role="status">
            {status}
          </p>
        )}
      </div>
      {standalone && (
        <p className="m-0 rounded-xl bg-surface-secondary px-3 py-2 text-xs text-muted">
          独立 Web 将文件下载至浏览器默认下载目录。
        </p>
      )}
    </div>
  );
}
