import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright-core";
import { sampleSvgPathFill } from "./fixtures/svg-path.ts";

test("SVG silhouette probes preserve fill rules independently of paint and layout", async (context) => {
  const browser = await chromium.launch(
    process.env.RECEIPT_BROWSER
      ? { executablePath: process.env.RECEIPT_BROWSER }
      : { channel: "chrome" },
  );
  context.after(() => browser.close());
  const page = await browser.newPage();
  await page.setContent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
      <defs>
        <pattern id="thermal" width="8" height="8" patternUnits="userSpaceOnUse">
          <path fill="currentColor" d="M0 0H8V3.75H0ZM0 4H8V7.75H0Z" />
        </pattern>
      </defs>
      <path id="glyph" d="M2 2H30V30H2ZM8 8H24V24H8Z" />
    </svg>
  `);
  const glyph = page.locator("#glyph");
  for (const hidden of [false, true]) {
    await page.locator("svg").evaluate((element, value) => {
      element.style.display = value ? "none" : "block";
    }, hidden);
    for (const paint of ["currentColor", "url(#thermal)", "none"]) {
      for (const fillRule of ["nonzero", "evenodd"]) {
        await glyph.evaluate(
          (element, attributes) => {
            element.setAttribute("fill", attributes.paint);
            element.setAttribute("fill-rule", attributes.fillRule);
          },
          { paint, fillRule },
        );
        const samples = await glyph.evaluate(sampleSvgPathFill, {
          border: [3.5, 3.5],
          center: [16.5, 16.5],
          exterior: [0.5, 0.5],
        });
        assert.deepEqual(
          samples,
          { border: true, center: fillRule === "nonzero", exterior: false },
          `hidden=${hidden}, fill=${paint}, fill-rule=${fillRule}`,
        );
      }
    }
  }
});
