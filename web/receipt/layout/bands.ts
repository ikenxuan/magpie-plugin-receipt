import type { ReceiptLayoutPreset } from "../../appearance/layouts.ts";
import type { ReceiptModule } from "../../domain/modules.ts";

type ColumnGroup = { columns: 2 | 3; ids: string[] };

const summary: ColumnGroup = { columns: 2, ids: ["cost", "calls"] };
const insights: ColumnGroup = { columns: 2, ids: ["quality", "activity", "cache", "coverage"] };
const metrics: ColumnGroup = {
  columns: 3,
  ids: [...summary.ids, "tokens", ...insights.ids, "token-mix"],
};
const breakdowns: ColumnGroup = { columns: 2, ids: ["models", "providers"] };
const closing: ColumnGroup = { columns: 2, ids: ["barcode", "footer"] };

function columnGroups(layout: ReceiptLayoutPreset) {
  switch (layout.flow) {
    case "paired":
      return layout.metrics === "rows" ? [summary, insights, closing] : [summary, closing];
    case "compare":
      return [summary, breakdowns, closing];
    case "board":
      return [metrics, breakdowns, closing];
    default:
      return [];
  }
}

export function receiptBands(layout: ReceiptLayoutPreset, modules: readonly ReceiptModule[]) {
  const groups = columnGroups(layout);
  const bands: { columns: 1 | 2 | 3; items: ReceiptModule[] }[] = [];
  for (const module of modules) {
    if (!module.enabled) continue;
    const group = groups.find(({ ids }) => ids.includes(module.id));
    const previous = bands.at(-1);
    if (previous && group?.ids.includes(previous.items[0].id)) {
      previous.items.push(module);
    } else {
      bands.push({ columns: group?.columns ?? 1, items: [module] });
    }
  }
  return bands;
}
