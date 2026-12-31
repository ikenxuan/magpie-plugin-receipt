import "../style.css";
import { Tabs } from "@heroui/react";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  DEFAULT_OPTIONS,
  getReceiptLayout,
  getReceiptTheme,
  RECEIPT_THEMES,
  summarizeUsage,
} from "../domain/core.ts";
import { sampleUsage } from "../platform/runtime.ts";
import { registerFonts } from "../platform/settings.ts";
import { useReceiptFrame } from "../receipt/components.tsx";
import Receipt from "../receipt/receipt.tsx";

const query = new URLSearchParams(location.search);
const layout = getReceiptLayout(query.get("layout") ?? "thermal");
const theme = getReceiptTheme(query.get("theme") ?? "classic") ?? RECEIPT_THEMES[0];
const cases = new Map([
  ["demo", "Demo data"],
  ["worst", "Worst case"],
  ["empty", "Empty"],
  ["one", "One"],
  ["large", "1,000 rows"],
]);
const capturedAt = Date.parse("2027-01-01T00:00:01Z");
const range = { from: "2026-12-31", date: "2027-01-01", tz: "UTC" };

function fixture(key: string) {
  const size = key === "large" ? 1000 : key === "empty" ? 0 : 1;
  const models = Array.from({ length: size }, (_, index) => ({
    model: `deepseek-v4.1-flash-${index + 1}`,
    providerName: "DeepSeek",
    calls: 1,
    cost: 0.03,
    input: 1284,
  }));
  const usage = key === "demo" ? sampleUsage(range) : { agents: [{ name: "Codex", models }] };
  const worst = key === "worst";
  return {
    options: {
      ...DEFAULT_OPTIONS,
      ...theme[worst ? "dark" : "light"],
      fontId: theme.fontId,
      layout: layout.id,
      brand: worst
        ? "Northwind International Labs · 华东区研发中心"
        : key === "empty"
          ? ""
          : DEFAULT_OPTIONS.brand,
      receiptTitle: worst ? "PlatformInfrastructureBillingSummary2026" : key === "one" ? "账" : "",
    },
    summary: summarizeUsage(
      {
        ...range,
        zone: range.tz,
        ...usage,
        ...(worst && { calls: 1_000_000, unpriced: 1284, cost: 12_345_678.9 }),
      },
      capturedAt,
    ),
  };
}

function ReceiptCases() {
  const [key, setKey] = useState(query.get("data") ?? "demo");
  const frame = useReceiptFrame(layout.width);
  return (
    <main className="overflow-hidden pb-24">
      <div ref={frame} className="mx-auto overflow-hidden" style={{ maxWidth: layout.width }}>
        <div id="receipt-root" className="origin-top-left">
          <Receipt {...fixture(key)} selection={{ period: "24h" }} />
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-3 mx-auto w-fit max-w-full overflow-x-auto">
        <Tabs
          selectedKey={key}
          onSelectionChange={(next) => {
            query.set("data", String(next));
            history.replaceState(null, "", `?${query}`);
            setKey(String(next));
          }}
        >
          <Tabs.ListContainer>
            <Tabs.List aria-label="票面测试数据">
              {[...cases].map(([id, label]) => (
                <Tabs.Tab id={id} key={id}>
                  {label}
                  <Tabs.Indicator />
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>
      </div>
    </main>
  );
}

if (import.meta.env.DEV) {
  registerFonts();
  createRoot(document.getElementById("root")!).render(<ReceiptCases />);
}
