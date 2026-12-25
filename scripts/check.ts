import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const outputDirectory = path.join(root, "dist");
const outputPageDirectory = path.join(outputDirectory, "page");

async function requireFile(file: string): Promise<void> {
  assert.ok((await stat(path.join(outputDirectory, file))).size > 0, `Missing or empty plugin artifact: ${file}`);
}

async function listFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(target) : [target];
  }));
  return nested.flat();
}

const packageText = await readFile(path.join(outputDirectory, "package.json"), "utf8");
const packageManifest: unknown = JSON.parse(packageText);
assert.equal(typeof packageManifest, "object");
assert.notEqual(packageManifest, null);
assert.equal(Array.isArray(packageManifest), false);
const pkg = packageManifest as Record<string, unknown>;
assert.equal(pkg.type, "module");
assert.equal(pkg.main, "index.mjs");
assert.equal(pkg.dependencies, undefined, "Built plugin must not have runtime dependencies.");
assert.equal(pkg.devDependencies, undefined, "Built plugin must not expose development dependencies.");
assert.equal(pkg.scripts, undefined, "Built plugin must not expose source build scripts.");
assert.ok(Array.isArray(pkg.keywords) && pkg.keywords.includes("magpie-page"));

const magpie = pkg.magpie;
assert.equal(typeof magpie, "object");
assert.notEqual(magpie, null);
const plugin = magpie as Record<string, unknown>;
assert.ok(Array.isArray(plugin.permissions) && plugin.permissions.includes("usage:day"));
assert.equal(typeof plugin.page, "object");
assert.notEqual(plugin.page, null);
const page = plugin.page as Record<string, unknown>;
assert.equal(page.file, "page/index.html");
assert.equal(page.icon, "page/icon.svg");
assert.deepEqual(page.service, { port: 46137, option: "servicePort" });

const requiredFiles = [
  "index.mjs",
  "server.mjs",
  "page/index.html",
  "page/icon.svg",
  "page/bootstrap.js",
  "page/app.html",
  "page/app.js",
  "page/style.css",
  "page/heroui.css",
  "README.md",
  "LICENSE",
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
await Promise.all(requiredFiles.map(requireFile));

const files = await listFiles(outputPageDirectory);
const generatedChunks = files.filter((file) => file.includes(`${path.sep}chunks${path.sep}`) && file.endsWith(".js"));
assert.ok(generatedChunks.length > 0, "The page must be split into shared JavaScript chunks.");
for (const sourceFile of files) {
  assert.ok(!/\.(?:mjs|ts|tsx)$/.test(sourceFile), `TypeScript source leaked into plugin output: ${sourceFile}`);
}

const html = await readFile(path.join(outputPageDirectory, "app.html"), "utf8");
assert.ok(html.includes('<script type="module" src="app.js"></script>'));
assert.ok(html.includes('href="heroui.css"'));
const appBundle = await readFile(path.join(outputPageDirectory, "app.js"), "utf8");
assert.match(appBundle, /Generated with npm run build/);
assert.match(appBundle, /from\s*["']\.\/chunks\//, "App entry must import split chunks.");
for (const chunk of generatedChunks) {
  const code = await readFile(chunk, "utf8");
  assert.ok(code.length > 0, `Generated chunk is empty: ${chunk}`);
}
const heroUICSS = await readFile(path.join(outputPageDirectory, "heroui.css"), "utf8");
for (const selector of [".button{", ".card{", ".chip{", ".tabs{"]) {
  assert.ok(heroUICSS.includes(selector), `HeroUI component styles are missing ${selector}`);
}
const entry = await import(pathToFileURL(path.join(outputDirectory, "index.mjs")).href) as Record<string, unknown>;
assert.equal(typeof entry.PageService, "function");
console.log(`Valid Magpie plugin bundle: ${files.length} page files, ${generatedChunks.length} shared chunks.`);
