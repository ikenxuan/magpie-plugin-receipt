import { useId } from "react";
import { resolveBrand, type BrandKind } from "../models/brands.ts";
import { STAMP_GRID } from "./stamps.ts";
import { THERMAL_PATTERN_PATH, useLocalPrintTexture } from "./thermal-print.tsx";

export function StampIcon({
  kind,
  name,
  hint,
  path,
  size = 36,
}: {
  kind: BrandKind;
  name: string;
  hint?: string;
  path?: string;
  size?: number;
}) {
  const patternId = `receipt-print-${useId().replaceAll(":", "")}`;
  const localTexture = useLocalPrintTexture();
  const brand = resolveBrand(kind, name, hint);
  const Icon = brand.Icon;
  const paint = localTexture ? `url(#${patternId})` : "currentColor";
  return (
    <span
      aria-hidden="true"
      className="receipt-stamp grid shrink-0 place-items-center overflow-hidden text-(--receipt-ink)"
      style={{ width: size, height: size }}
      data-brand={brand.key}
      title={name}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${STAMP_GRID} ${STAMP_GRID}`}
        fill="currentColor"
        data-print-texture={localTexture ? "thermal" : "none"}
      >
        {localTexture && (
          <defs>
            <pattern
              id={patternId}
              width={0.25}
              height={0.25}
              patternUnits="objectBoundingBox"
              viewBox="0 0 8 8"
              preserveAspectRatio="none"
            >
              <path fill="currentColor" fillRule="evenodd" d={THERMAL_PATTERN_PATH} />
            </pattern>
          </defs>
        )}
        <g data-stamp-glyph fill={paint}>
          {brand.key === kind && path ? (
            <path d={path} shapeRendering="crispEdges" />
          ) : (
            <Icon size={STAMP_GRID} fill={paint} />
          )}
        </g>
      </svg>
    </span>
  );
}
