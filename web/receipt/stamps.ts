import type { UsageSummary } from "../domain/core.ts";
import { resolveBrand } from "../models/brands.ts";

export const STAMP_GRID = 32;
const DECODE_BATCH_SIZE = 4;

function traceStamp({ width, height, data }: ImageData): string {
  const lastRow = (height - 1) * width;
  const corners = [0, width - 1, lastRow, lastRow + width - 1];
  const distance = (pixel: number, reference: number) =>
    Math.max(
      Math.abs(data[pixel * 4] - data[reference * 4]),
      Math.abs(data[pixel * 4 + 1] - data[reference * 4 + 1]),
      Math.abs(data[pixel * 4 + 2] - data[reference * 4 + 2]),
    );
  const transparent = corners.some((pixel) => data[pixel * 4 + 3] < 128);
  const background = transparent
    ? undefined
    : corners.find((pixel) => corners.filter((other) => distance(pixel, other) < 24).length >= 3);
  if (!transparent && background === undefined) return "";

  const left = Math.floor((STAMP_GRID - width) / 2);
  const top = Math.floor((STAMP_GRID - height) / 2);
  let path = "";
  let area = 0;
  for (let row = 0; row < height; row++) {
    let start = -1;
    for (let column = 0; column <= width; column++) {
      const pixel = row * width + column;
      const ink =
        column < width &&
        data[pixel * 4 + 3] >= 128 &&
        (background === undefined || distance(pixel, background) >= 48);
      if (ink && start < 0) start = column;
      if (!ink && start >= 0) {
        path += `M${start + left} ${row + top}H${column + left}v1H${start + left}Z`;
        area += column - start;
        start = -1;
      }
    }
  }
  return area >= 4 && area < width * height * 0.95 ? path : "";
}

async function imageStamp(source: string): Promise<string> {
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas");
    const scale = STAMP_GRID / Math.max(image.naturalWidth, image.naturalHeight);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) return "";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return traceStamp(context.getImageData(0, 0, canvas.width, canvas.height));
  } catch {
    return "";
  }
}

export async function prepareReceiptStamps(summary: UsageSummary): Promise<UsageSummary> {
  const sources = new Set<string>();
  const collect = (kind: "agent" | "provider", entries: UsageSummary["providers"]) => {
    for (const { iconSrc, name, id } of entries) {
      if (iconSrc && resolveBrand(kind, name, id).key === kind) sources.add(iconSrc);
    }
  };
  collect("agent", summary.agents);
  collect("provider", summary.providers);
  if (!sources.size) return summary;
  const queue = [...sources];
  const stampPaths = new Map<string, string>();
  for (let offset = 0; offset < queue.length; offset += DECODE_BATCH_SIZE) {
    const batch = queue.slice(offset, offset + DECODE_BATCH_SIZE);
    await Promise.all(
      batch.map(async (source) => {
        const path = await imageStamp(source);
        if (path) stampPaths.set(source, path);
      }),
    );
  }
  return { ...summary, stampPaths };
}
