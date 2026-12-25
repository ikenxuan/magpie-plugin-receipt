import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { build } from "esbuild";
import { buildOptions, generateHeroUICSS, heroUIStylesSource } from "./build.mjs";

const root = new URL("../", import.meta.url);
const pkg = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
assert.equal(pkg.type, "module");
assert.ok(pkg.keywords.includes("magpie-page"));
assert.ok(pkg.magpie.permissions.includes("usage:day"));
assert.equal(pkg.magpie.page.service.option, "servicePort");
assert.equal(pkg.magpie.page.service.port, 46137);

const required = [
  pkg.main, "server.mjs", pkg.magpie.page.file, pkg.magpie.page.icon,
  "page/bootstrap.js", "page/app.html", "page/app.js", "page/style.css", "page/heroui.css",
  "page/extensions.mjs", "README.md", "LICENSE",
  "page/fonts/instrumentserif/InstrumentSerif-Regular.ttf",
  "page/fonts/instrumentserif/OFL.txt",
  "page/fonts/instrumentsans/InstrumentSans[wdth,wght].ttf",
  "page/fonts/instrumentsans/OFL.txt",
  "page/fonts/ibmplexmono/IBMPlexMono-Regular.ttf",
  "page/fonts/ibmplexmono/OFL.txt",
  "page/fonts/courierprime/CourierPrime-Regular.ttf",
  "page/fonts/courierprime/CourierPrime-Bold.ttf",
  "page/fonts/courierprime/OFL.txt",
  "page/fonts/spacemono/SpaceMono-Regular.ttf",
  "page/fonts/spacemono/OFL.txt",
  "page/fonts/pressstart2p/PressStart2P-Regular.ttf",
  "page/fonts/pressstart2p/OFL.txt",
  "page/fonts/silkscreen/Silkscreen-Regular.ttf",
  "page/fonts/silkscreen/OFL.txt",
  "page/fonts/vt323/VT323-Regular.ttf",
  "page/fonts/vt323/OFL.txt",
];
await Promise.all(required.map(async (file) => {
  assert.ok((await stat(new URL(file, root))).size > 0, `Missing or empty plugin file: ${file}`);
}));
const result = await build({ ...buildOptions, write: false });
const bundled = await readFile(new URL("page/app.js", root), "utf8");
assert.equal(bundled.replaceAll("\r\n", "\n"), result.outputFiles[0].text, "page/app.js is stale. Run npm run build.");
const heroUICSS = await generateHeroUICSS();
const checkedInHeroUICSS = await readFile(new URL("page/heroui.css", root), "utf8");
assert.equal(checkedInHeroUICSS.replaceAll("\r\n", "\n"), `${heroUICSS}\n`, "page/heroui.css is stale. Run npm run build.");
assert.ok(heroUIStylesSource.indexOf('@import "tailwindcss"') < heroUIStylesSource.indexOf('@import "@heroui/styles/'));
const html = await readFile(new URL("page/app.html", root), "utf8");
assert.ok(html.includes('src="app.js"'));
assert.ok(html.includes('href="heroui.css"'));
assert.ok(!html.includes('type="module"'));
const entry = await import(new URL(pkg.main, root));
assert.equal(typeof entry.PageService, "function");
console.log("Plugin manifest, assets, licenses, PageService, HeroUI styles and bundled page are valid.");
