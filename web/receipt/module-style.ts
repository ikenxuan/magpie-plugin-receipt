import type { CSSProperties } from "react";
import { normalizeModuleAppearance, type ReceiptModule } from "../domain/modules.ts";

export function moduleRootStyle(module: ReceiptModule): CSSProperties {
  const { spacing } = normalizeModuleAppearance(module.appearance, module.id);
  return spacing !== undefined ? { paddingBlock: spacing } : {};
}

export function moduleTextStyle(module: ReceiptModule): CSSProperties {
  const appearance = normalizeModuleAppearance(module.appearance, module.id);
  return {
    ...(appearance.contentSize !== undefined ? { fontSize: appearance.contentSize } : {}),
    ...(appearance.contentWeight !== undefined ? { fontWeight: appearance.contentWeight } : {}),
    ...(appearance.alignment && appearance.alignment !== "inherit"
      ? { textAlign: appearance.alignment }
      : {}),
  };
}

export function moduleTitleStyle(module: ReceiptModule, meta = false): CSSProperties {
  const appearance = normalizeModuleAppearance(module.appearance, module.id);
  return {
    ...(appearance.titleSize !== undefined
      ? { fontSize: meta ? Math.round((appearance.titleSize * 20) / 28) : appearance.titleSize }
      : {}),
    ...(appearance.titleWeight !== undefined && !meta
      ? { fontWeight: appearance.titleWeight }
      : {}),
    ...(appearance.alignment && appearance.alignment !== "inherit"
      ? { textAlign: appearance.alignment }
      : {}),
    ...(meta && appearance.layout === "stacked" ? { maxWidth: "100%" } : {}),
  };
}

export function moduleLayoutStyle(
  module: ReceiptModule | undefined,
  kind: "line" | "flex" | "heading" | "summary",
): CSSProperties {
  const appearance = normalizeModuleAppearance(module?.appearance, module?.id);
  const layout = appearance.layout;
  const alignment = appearance.alignment;
  const aligned = alignment && alignment !== "inherit";
  const position = alignment === "center" ? "center" : alignment === "right" ? "end" : "start";
  const style: CSSProperties = {};
  const stacked = layout === "stacked" || (kind === "line" && alignment === "center");

  if (kind === "line") {
    style.gridTemplateColumns = stacked ? "minmax(0, 1fr)" : "minmax(0, 1fr) fit-content(62%)";
    style.justifyItems = "stretch";
    if (aligned) style.textAlign = alignment;
  } else if (kind === "summary") {
    if (layout === "stacked") style.gridTemplateColumns = "minmax(0, 1fr)";
    if (aligned) style.textAlign = alignment;
  } else {
    if (layout && layout !== "inherit") {
      style.flexDirection = layout === "stacked" ? "column" : "row";
      style.alignItems = layout === "stacked" ? (aligned ? position : "start") : "baseline";
      if (!aligned) style.justifyContent = "space-between";
    }
    if (aligned) {
      style.justifyContent = position;
      if (layout === "stacked") style.alignItems = position;
      style.textAlign = alignment;
    }
  }
  if (appearance.spacing !== undefined) {
    if (kind === "heading") style.marginBottom = appearance.spacing;
    style.gap = appearance.spacing;
  }
  return style;
}

export function moduleTotalCostStyle(module: ReceiptModule): CSSProperties {
  const alignment = normalizeModuleAppearance(module.appearance, module.id).alignment;
  return {
    width: "100%",
    ...(alignment && alignment !== "inherit"
      ? {
          justifyContent:
            alignment === "center" ? "center" : alignment === "right" ? "flex-end" : "flex-start",
        }
      : {}),
  };
}

export function moduleListStyle(module: ReceiptModule): CSSProperties {
  const spacing = normalizeModuleAppearance(module.appearance, module.id).spacing;
  return spacing !== undefined ? { rowGap: spacing } : {};
}

export function moduleTitleVisible(module: ReceiptModule): boolean {
  return normalizeModuleAppearance(module.appearance, module.id).showTitle !== false;
}
