import type { Page } from "playwright-core";

export async function openSettings(page: Page, section: string) {
  if (await page.evaluate(() => matchMedia("(width < 64rem)").matches)) {
    const drawer = page.locator('[data-slot="drawer-dialog"]');
    if (!(await drawer.isVisible())) {
      await page.locator(`[data-settings-open="${section}"]`).click();
    }
    await page
      .locator('[data-slot="drawer-content"]:not([data-entering]) [data-slot="drawer-dialog"]')
      .waitFor();
  } else {
    await page.locator("aside#editor").waitFor();
  }
  const tab = page.locator(`[data-settings-tab="${section}"]`);
  if ((await tab.getAttribute("aria-selected")) !== "true") await tab.click();
  await page
    .locator(`[data-settings-pages]:not([data-settings-sliding]) [data-settings-page="${section}"]`)
    .waitFor();
}

export async function closeSettings(page: Page) {
  const close = page.getByRole("button", { name: "关闭设置" });
  if (await close.isVisible()) await close.click();
  await page.locator('[data-slot="drawer-dialog"]').waitFor({ state: "detached" });
}
