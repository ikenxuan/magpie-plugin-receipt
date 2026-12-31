import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { RECEIPT_LAYOUTS } from "../web/appearance/layouts.ts";
import { closeSettings, openSettings } from "./settings.ts";

test("annual heatmaps share module settings and export weekly grids on mobile", async (context) => {
  const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
  context.after(() => server.close());
  const address = server.httpServer.address();
  assert.ok(address && typeof address !== "string" && address.address === "127.0.0.1");
  const origin = `http://127.0.0.1:${address.port}`;
  const browser = await chromium.launch(
    process.env.RECEIPT_BROWSER
      ? { executablePath: process.env.RECEIPT_BROWSER }
      : { channel: "chrome" },
  );
  context.after(() => browser.close());
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId: "UTC",
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  await phone.clock.install({ time: new Date("2026-06-17T12:00:00Z") });
  const errors: string[] = [];
  phone.on("pageerror", (error) => errors.push(error.message));
  await phone.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    if (url.origin !== "https://basellm.github.io") return route.abort();
    return route.fulfill({
      json: {
        success: true,
        data: url.pathname.includes("ratio_config") ? { billing_expr: {} } : [],
      },
    });
  });

  const heatmap = phone.locator('[data-receipt-module="heatmap"]');
  const years = heatmap.locator("svg[data-heatmap-year]");
  const windows = () =>
    years.evaluateAll((items) =>
      items.map((item) => [item.getAttribute("data-from"), item.getAttribute("data-to")]),
    );
  const latest = ["2025-06-18", "2026-06-17"];
  const live = phone.locator('#connection-indicator[data-state="live"]');
  const selectPeriod = async (period: "all" | "week" | "month") => {
    await phone.locator(`[data-period="${period}"]`).tap();
    await phone.locator(`[data-period="${period}"][data-selected="true"]`).waitFor();
    await live.waitFor({ state: "attached" });
    await phone.locator('[data-receipt-module="models"]').waitFor();
  };
  const waitForSaved = (enabled: boolean) =>
    phone.waitForFunction((expected) => {
      const { modules = [] } = JSON.parse(localStorage.getItem("receipt-options") || "{}");
      return modules.find((item: { id: string }) => item.id === "heatmap")?.enabled === expected;
    }, enabled);

  await phone.goto(origin);
  await live.waitFor({ state: "attached" });
  assert.equal(await heatmap.count(), 0);
  await selectPeriod("all");
  await heatmap.locator('[data-heatmap-year="2023"]').waitFor();
  await heatmap.locator('path[data-heatmap-level="4"]').first().waitFor();
  assert.deepEqual(await windows(), [
    ["2022-06-18", "2023-06-17"],
    ["2023-06-18", "2024-06-17"],
    ["2024-06-18", "2025-06-17"],
    latest,
  ]);
  const cells = await years
    .first()
    .locator("path[data-heatmap-level]")
    .evaluateAll((paths) =>
      paths.flatMap((path) =>
        Array.from((path.getAttribute("d") ?? "").matchAll(/M([\d.]+)[ ,]([\d.]+)/g), (match) => ({
          column: Number(match[1]),
          row: Number(match[2]),
          empty: path.getAttribute("data-heatmap-level") === "0",
        })),
      ),
    );
  assert.equal(cells.length, 365);
  assert.equal(new Set(cells.map(({ column, row }) => `${column}:${row}`)).size, 365);
  assert.equal(new Set(cells.map(({ row }) => row)).size, 7);
  assert.equal(new Set(cells.map(({ column }) => column)).size, 53);
  cells.sort((left, right) => left.column - right.column || left.row - right.row);
  const firstActive = cells.findIndex(({ empty }) => !empty);
  assert.equal(firstActive, 197, "no usage before 2023-01-01");
  assert.ok(
    cells.slice(firstActive).every(({ empty }) => !empty),
    "newer weeks are on the right",
  );
  assert.equal(
    cells[firstActive].row,
    Math.min(...cells.map(({ row }) => row)),
    "Sunday starts a week",
  );
  assert.doesNotMatch(await heatmap.innerText(), /\d+月|DAILY TOKENS|每日 Token 用量|单日峰值/);
  assert.match(
    (await heatmap.locator("figure").getAttribute("aria-label")) ?? "",
    /每日 Token 用量，单日峰值/,
  );
  assert.equal(await heatmap.locator("figcaption").count(), 1);
  const order = await phone
    .locator("[data-receipt-module]")
    .evaluateAll((items) => items.map((item) => item.getAttribute("data-receipt-module")));
  assert.deepEqual(order.slice(order.indexOf("tokens"), order.indexOf("models") + 1), [
    "tokens",
    "heatmap",
    "models",
  ]);
  await waitForSaved(true);
  const directory = process.env.RECEIPT_SCREENSHOTS;
  if (directory) {
    await mkdir(directory, { recursive: true });
    await phone.screenshot({ path: path.join(directory, "mobile-all-history.png") });
    await heatmap.evaluate((section) => section.scrollIntoView({ block: "center" }));
    await heatmap.screenshot({ path: path.join(directory, "mobile-heatmap.png") });
  }

  await openSettings(phone, "modules");
  await phone.getByRole("button", { name: "从票面移除用量热力图" }).tap();
  await heatmap.waitFor({ state: "detached" });
  await closeSettings(phone);
  await selectPeriod("week");
  await selectPeriod("month");
  assert.equal(await heatmap.count(), 0);
  await selectPeriod("all");
  assert.equal(await heatmap.count(), 0);
  await waitForSaved(false);
  await phone.reload();
  await live.waitFor({ state: "attached" });
  await selectPeriod("month");
  assert.equal(await heatmap.count(), 0);
  await openSettings(phone, "modules");
  const library = phone.getByRole("region", { name: "模块库" });
  await library.getByRole("button", { name: "添加用量热力图" }).tap();
  await closeSettings(phone);
  await heatmap.locator("figcaption").filter({ hasText: "活跃 365 天" }).waitFor();
  assert.deepEqual(await windows(), [latest]);
  await waitForSaved(true);
  if (directory) {
    await heatmap.evaluate((section) => section.scrollIntoView({ block: "center" }));
    await heatmap.screenshot({ path: path.join(directory, "mobile-month-heatmap.png") });
  }
  await selectPeriod("week");
  assert.equal(await heatmap.count(), 0);
  await selectPeriod("all");
  assert.equal(await years.count(), 4);
  const labels = await years.locator("text").allTextContents();
  assert.ok(labels.includes("2025.06") && labels.includes("2026.06"));
  const paths = await heatmap
    .locator("path[data-heatmap-level]")
    .evaluateAll((items) =>
      items.map((item) => ({ shape: item.getAttribute("d"), color: getComputedStyle(item).fill })),
    );
  assert.ok(new Set(paths.map(({ color }) => color)).size > 1);

  await openSettings(phone, "export");
  await phone.getByRole("button", { name: /图片格式/ }).click();
  await phone.getByRole("option", { name: "SVG" }).click();
  const download = phone.waitForEvent("download");
  await phone.getByRole("button", { name: "SVG 导出小票" }).click();
  const source = await readFile(await (await download).path(), "utf8");
  const exported = await phone.evaluate((markup) => {
    const svg = new DOMParser().parseFromString(markup, "image/svg+xml");
    const selector = '[data-receipt-module="heatmap"] path[data-heatmap-level]';
    return {
      labels: [...svg.querySelectorAll("[data-heatmap-year] text")].map((item) => item.textContent),
      paths: [...svg.querySelectorAll<SVGPathElement>(selector)].map((item) => ({
        shape: item.getAttribute("d"),
        color: item.style.fill,
      })),
    };
  }, source);
  assert.deepEqual(exported.labels, labels);
  assert.deepEqual(exported.paths, paths);
  await closeSettings(phone);

  await phone.setViewportSize({ width: 1680, height: 1024 });
  await openSettings(phone, "appearance");
  await phone
    .getByRole("region", { name: "票面主题" })
    .getByText("深色模式", { exact: true })
    .click();
  const darkColors = await heatmap
    .locator("path[data-heatmap-level]")
    .evaluateAll((items) => items.map((item) => getComputedStyle(item).fill));
  assert.notDeepEqual(
    darkColors,
    paths.map(({ color }) => color),
  );
  assert.equal(new Set(darkColors).size, 5);

  const layoutPicker = phone
    .getByRole("region", { name: "票面布局" })
    .locator('[data-slot="select-trigger"]');
  for (const layout of RECEIPT_LAYOUTS) {
    await layoutPicker.click();
    await phone.getByRole("option").filter({ hasText: layout.name }).click();
    await phone.locator(`#receipt[data-receipt-layout="${layout.id}"]`).waitFor();
    const geometry = await heatmap.evaluate((section) => {
      const bounds = section.getBoundingClientRect();
      const grids = [...section.querySelectorAll("[data-heatmap-year]")];
      const calendars = grids.map((grid) => grid.getBoundingClientRect());
      return {
        labelIssues: grids.flatMap((grid, index) => {
          const chart = calendars[index];
          const texts = [...grid.querySelectorAll("text")];
          const labels = texts.map((text) => text.getBoundingClientRect());
          return labels.flatMap((label, position) => {
            const name = texts[position].textContent;
            const inset = [
              label.left - chart.left,
              chart.right - label.right,
              label.top - chart.top,
              chart.bottom - label.bottom,
            ];
            if (Math.min(...inset) < -1) return [`${name} outside chart: ${inset.join(", ")}`];
            const overlap = labels.findIndex(
              (other, otherIndex) =>
                otherIndex > position &&
                other.left < label.right &&
                other.right > label.left &&
                other.top < label.bottom &&
                other.bottom > label.top,
            );
            return overlap >= 0 ? [`${name} overlaps ${texts[overlap].textContent}`] : [];
          });
        }),
        fits:
          section.scrollWidth <= section.clientWidth + 1 &&
          calendars.every(
            (rect) =>
              rect.width > 0 &&
              rect.height > 0 &&
              rect.left >= bounds.left - 1 &&
              rect.right <= bounds.right + 1,
          ),
        columns: calendars.filter((rect) => rect.top === calendars[0].top).length,
      };
    });
    assert.ok(geometry.fits, `${layout.name} should keep the daily grid within the receipt`);
    assert.deepEqual(geometry.labelIssues, [], `${layout.name} heatmap labels`);
    assert.equal(
      geometry.columns,
      layout.group === "mobile" ? 1 : layout.width >= 1120 ? 2 : 1,
      layout.name,
    );
    if (directory && ["compact", "editorial", "arcade"].includes(layout.id)) {
      await heatmap.evaluate((section) => section.scrollIntoView({ block: "center" }));
      await heatmap.screenshot({ path: path.join(directory, `heatmap-dark-${layout.id}.png`) });
    }
  }
  assert.deepEqual(errors, []);
});
