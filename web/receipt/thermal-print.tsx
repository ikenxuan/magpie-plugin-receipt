import { createContext, useContext, type CSSProperties, type ReactNode } from "react";

export const THERMAL_PATTERN_PATH =
  "M0 0H8V3.75H0ZM0 4H8V7.75H0ZM1 1h.65v.65H1ZM5.25 2.25h.55v.6h-.55ZM3 5h.6v.65H3ZM6.5 6.25h.5v.55h-.5Z";

const mask = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8"><path fill="white" fill-rule="evenodd" d="${THERMAL_PATTERN_PATH}"/></svg>`,
)}`;
const thermalStyle: CSSProperties = {
  maskImage: `url("${mask}")`,
  maskMode: "alpha",
  maskClip: "no-clip",
  maskSize: "8px 8px",
  maskRepeat: "repeat",
  maskPosition: "0 0",
};
const GlobalPrintContext = createContext(false);

export function useLocalPrintTexture() {
  return !useContext(GlobalPrintContext);
}

export function ReceiptPrintContent({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  return (
    <GlobalPrintContext value>
      <div
        className="receipt-print-content flow-root"
        data-print-texture={enabled ? "thermal" : "none"}
        style={enabled ? thermalStyle : undefined}
      >
        {children}
      </div>
    </GlobalPrintContext>
  );
}
