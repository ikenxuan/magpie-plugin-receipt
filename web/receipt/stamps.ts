import type { UsageSummary } from "../domain/core.ts";
import { resolveBrand } from "../models/brands.ts";
import { STAMP_GRID, traceStamp } from "./stamp-trace.ts";

export { STAMP_GRID } from "./stamp-trace.ts";
const DECODE_BATCH_SIZE = 4;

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
