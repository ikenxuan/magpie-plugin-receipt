import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { closeSettings, openSettings } from "./settings.ts";

test("mobile preview and touch settings share a single scrollable editor", async (context) => {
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
    viewport: { width: 320, height: 640 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  const touch = await phone.context().newCDPSession(phone);
  const swipe = async (start: { x: number; y: number }, distance: number) => {
    for (let step = 0; step <= 8; step++) {
      await touch.send("Input.dispatchTouchEvent", {
        type: step === 0 ? "touchStart" : "touchMove",
        touchPoints: [{ x: start.x, y: start.y + (step / 8) * distance }],
      });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const errors: string[] = [];
  phone.on("pageerror", (error) => errors.push(error.stack || error.message));
  await phone.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    if (url.origin !== "https://basellm.github.io") return route.abort();
    return route.fulfill({
      json: { success: true, data: url.pathname.includes("ratio_config") ? {} : [] },
    });
  });
  const capture = async (name: string) => {
    const directory = process.env.RECEIPT_SCREENSHOTS;
    if (!directory) return;
    await mkdir(directory, { recursive: true });
    await phone.screenshot({ path: path.join(directory, `mobile-${name}.png`) });
  };
  await phone.goto(origin);
  const live = phone.locator('#connection-indicator[data-state="live"]');
  await live.waitFor({ state: "attached" });
  const previewFrame = phone.locator("#receipt-frame");
  const navigation = phone.getByRole("navigation", { name: "小票工具" });
  const body = phone.locator('[data-slot="drawer-body"]');
  const expanded = phone.locator(
    '[data-slot="drawer-content"]:not([data-entering]) [data-slot="drawer-dialog"]',
  );
  await previewFrame.waitFor();
  await phone.evaluate(() => document.fonts.ready.then(() => undefined));
  for (const width of [320, 390]) {
    if (width === 390) await phone.setViewportSize({ width, height: 844 });
    assert.equal(await phone.locator("#editor").count(), 0);
    const frame = await previewFrame.boundingBox();
    assert.ok(frame && frame.y <= 180 && frame.width >= width - 24, JSON.stringify(frame));
    const tools = await navigation.getByRole("button").evaluateAll((buttons) =>
      buttons.map((button) => {
        const rect = button.getBoundingClientRect();
        return {
          label: button.textContent,
          fits:
            rect.left >= 0 &&
            rect.right <= innerWidth &&
            rect.width >= 44 &&
            rect.height >= 44 &&
            button.scrollWidth <= button.clientWidth,
        };
      }),
    );
    assert.deepEqual(
      tools.map((item) => item.label),
      ["概览", "模块", "外观", "模型", "导出"],
    );
    assert.ok(
      tools.every((item) => item.fits),
      JSON.stringify(tools),
    );
    await capture(`home-${width}`);
    if (width === 320) {
      await navigation.getByRole("button", { name: "外观" }).tap();
      await expanded.waitFor();
      await capture("appearance-320");
      const tabs = await phone.getByRole("tab").evaluateAll((items) =>
        items.map((item) => {
          const rect = item.getBoundingClientRect();
          const viewport = item.closest('[data-slot="drawer-body"]')!.getBoundingClientRect();
          return rect.left >= viewport.left && rect.right <= viewport.right;
        }),
      );
      assert.deepEqual(tabs, [true, true, true, true, true]);
      const swatches = await phone
        .locator('[data-slot="color-picker-trigger"]')
        .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
      assert.equal(swatches.length, 3);
      assert.equal(new Set(swatches).size, 1, "all three colors should share one row");
      const close = await phone.getByRole("button", { name: "关闭设置" }).boundingBox();
      assert.ok(close && close.width >= 44 && close.height >= 44);
      await phone.getByRole("button", { name: /票面布局/ }).tap();
      const choices = phone.getByRole("listbox");
      await choices.waitFor();
      await choices.evaluate((menu) =>
        Promise.all(
          menu.parentElement!.getAnimations().map((animation) => animation.finished),
        ).then(() => undefined),
      );
      const menu = await choices.boundingBox();
      assert.ok(menu && menu.x >= 0 && menu.x + menu.width <= width + 1, JSON.stringify(menu));
      await capture("layout-320");
      await phone.keyboard.press("Escape");
      await choices.waitFor({ state: "hidden" });
      await closeSettings(phone);
    }
  }
  await phone.locator('[data-period="week"]').tap();
  await phone.locator('[data-period="week"][data-selected="true"]').waitFor();
  await live.waitFor({ state: "attached" });
  await phone.locator("#receipt-title-text").filter({ hasText: "近 7 日账单" }).waitFor();
  await phone.evaluate(() => document.fonts.ready.then(() => undefined));
  await phone.waitForFunction(() => {
    const receipt = document.querySelector("#receipt-root")!.getBoundingClientRect();
    const frame = document.querySelector("#receipt-frame")!.getBoundingClientRect();
    return receipt.height > 0 && Math.abs(receipt.height - frame.height) <= 1;
  });
  await phone.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const frame = await previewFrame.boundingBox();
  const dock = await navigation.boundingBox();
  assert.ok(frame && dock && frame.y + frame.height <= dock.y && dock.y + dock.height === 844);

  const scrollPosition = await phone.evaluate(() => {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.floor(maxScroll / 2));
    return window.scrollY;
  });
  assert.ok(scrollPosition > 0);
  await navigation.getByRole("button", { name: "外观" }).tap();
  await expanded.waitFor();
  await capture("appearance");
  const dialog = phone.getByRole("dialog", { name: "小票设置" });
  assert.equal(await dialog.count(), 1);
  const layout = await dialog.getByRole("region", { name: "票面布局" }).boundingBox();
  const theme = await dialog.getByRole("region", { name: "票面主题" }).boundingBox();
  assert.ok(layout && theme && layout.y === theme.y && layout.x + layout.width <= theme.x);
  await dialog.getByRole("radio", { name: "深色模式", exact: true }).tap();
  await phone.locator('[data-selected="true"][aria-label="深色模式"]').waitFor();
  await dialog.getByRole("button", { name: "分区字体" }).tap();
  await dialog.getByRole("button", { name: /票面区域/ }).tap();
  await phone.getByRole("listbox").waitFor();
  await phone.keyboard.press("Escape");
  await phone.getByRole("listbox").waitFor({ state: "hidden" });
  assert.ok(await dialog.isVisible(), "dismissing a nested picker should leave the drawer open");
  await openSettings(phone, "modules");
  await capture("modules");
  await dialog.getByRole("button", { name: "编辑费用总额" }).tap();
  await dialog.getByRole("button", { name: "高级 DIY" }).tap();
  await body.evaluate((element) => {
    element.addEventListener("scrollend", () => element.setAttribute("data-scroll-ended", ""), {
      once: true,
    });
  });
  await swipe({ x: 180, y: 680 }, -280);
  await phone.locator('[data-slot="drawer-body"][data-scroll-ended]').waitFor();
  assert.ok(await body.evaluate((element) => element.scrollTop > 0));
  assert.equal(await phone.evaluate(() => window.scrollY), scrollPosition);
  await capture("module-fields");
  await phone.setViewportSize({ width: 844, height: 390 });
  await expanded.waitFor();
  assert.equal(await phone.locator("#editor").count(), 1);
  await body.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  const bounds = await body.boundingBox();
  const tab = await dialog.getByRole("tab", { name: "概览" }).boundingBox();
  assert.ok(
    bounds && tab && tab.y >= bounds.y - 1 && tab.y + tab.height <= bounds.y + bounds.height,
  );
  assert.ok(
    await body.evaluate(
      (element) => element.scrollTop > 0 && element.scrollWidth <= element.clientWidth + 1,
    ),
  );
  await capture("landscape");
  await openSettings(phone, "overview");
  assert.equal(await body.evaluate((element) => element.scrollTop), 0);
  await phone.setViewportSize({ width: 390, height: 844 });
  await expanded.waitFor();
  await capture("overview");
  await closeSettings(phone);
  assert.equal(await phone.evaluate(() => window.scrollY), scrollPosition);
  assert.equal(await phone.locator("#editor").count(), 0);
  await navigation.getByRole("button", { name: "外观" }).tap();
  await expanded.waitFor();
  assert.ok(await phone.locator('[data-selected="true"][aria-label="深色模式"]').isVisible());
  await openSettings(phone, "export");
  await phone.locator('[data-export-details][data-state="ready"]').waitFor();
  await capture("export");
  const handle = await dialog.locator('[data-slot="drawer-handle"]').boundingBox();
  assert.ok(handle);
  await swipe({ x: handle.x + handle.width / 2, y: handle.y + 2 }, 240);
  await dialog.waitFor({ state: "detached" });
  assert.equal(await phone.evaluate(() => window.scrollY), scrollPosition);
  assert.deepEqual(errors, []);
});
