import { useId } from "react";
import { resolveBrand, type BrandKind } from "../models/brands.ts";
import { STAMP_GRID } from "./stamps.ts";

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
  const brand = resolveBrand(kind, name, hint);
  const Icon = brand.Icon;
  const paint = `url(#${patternId})`;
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
        data-print-texture="thermal"
      >
        <defs>
          <pattern
            id={patternId}
            width={0.25}
            height={0.25}
            patternUnits="objectBoundingBox"
            viewBox="0 0 8 8"
            preserveAspectRatio="none"
          >
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="M0 0H8V3.75H0ZM0 4H8V7.75H0ZM1 1h.65v.65H1ZM5.25 2.25h.55v.6h-.55ZM3 5h.6v.65H3ZM6.5 6.25h.5v.55h-.5Z"
            />
          </pattern>
        </defs>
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
