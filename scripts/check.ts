import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FONTS } from "../web/domain/core.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const outputDirectory = path.join(root, "dist");

async function requireFile(file: string): Promise<void> {
  const info = await stat(file);
  assert.ok(info.isFile() && info.size > 0, `Missing or empty artifact: ${file}`);
}

async function checkPage(directory: string, entry: "app.html" | "index.html"): Promise<void> {
  const source = path.join(directory, entry);
  const html = await readFile(source, "utf8");
  assert.match(html, /id="root"/);
  if (entry === "app.html") {
    assert.match(html, /src="_magpie\/bridge\.js"/);
    assert.match(html, /name="receipt-session" content="__RECEIPT_SESSION__"/);
    assert.match(html, /<link\b[^>]*rel="modulepreload"/);
  } else {
    assert.doesNotMatch(html, /_magpie\/bridge\.js|__RECEIPT_SESSION__|bootstrap\.js/);
  }

  const checkAsset = async (referrer: string, reference: string) => {
    assert.doesNotMatch(
      reference,
      /^(?:[a-z]+:|[/\\])/i,
      `Expected a relative asset in ${referrer}: ${reference}`,
    );
    const file = fileURLToPath(new URL(reference, pathToFileURL(referrer)));
    assert.ok(
      file.startsWith(`${directory}${path.sep}`),
      `Asset outside ${directory}: ${reference}`,
    );
    await requireFile(file);
    return file;
  };

  const moduleSource = /<script\b[^>]*type="module"[^>]*src="([^"]+)"/.exec(html)?.[1];
  assert.ok(moduleSource, `${source} has no compiled entry module`);
  assert.match(moduleSource, /-[\w-]+\.js$/);
  const script = await checkAsset(source, moduleSource);
  const code = await readFile(script, "utf8");
  const chunks = new Set(
    [...code.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"']+\.js)["']/g)].map((match) => match[1]),
  );
  assert.ok(chunks.size > 0, `${script} must import split JavaScript chunks`);
  for (const reference of chunks) await checkAsset(script, reference);

  let styles = "";
  for (const [, reference] of html.matchAll(/<link\b[^>]*href="([^"]+)"/g)) {
    if (reference.startsWith("data:")) continue;
    const file = await checkAsset(source, reference);
    if (!file.endsWith(".css")) continue;
    const css = await readFile(file, "utf8");
    for (const [, resource] of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      if (!resource.startsWith("data:") && !resource.startsWith("#"))
        await checkAsset(file, resource);
    }
    styles += css;
  }
  for (const component of ["button", "card", "chip", "tabs", "grid"]) {
    assert.match(
      styles,
      new RegExp(`\\.${component}\\s*[,\\{]`),
      `Missing HeroUI or Tailwind style .${component} in ${source}`,
    );
  }

  await requireFile(path.join(directory, "icon.svg"));
  for (const font of FONTS) {
    for (const file of font.files) {
      const location = path.join(directory, "fonts", file.path);
      await requireFile(location);
      await requireFile(path.join(path.dirname(location), "OFL.txt"));
    }
  }
  for (const file of await readdir(directory, { recursive: true })) {
    assert.doesNotMatch(
      file,
      /\.(?:mjs|ts|tsx)$/,
      `Uncompiled page source in ${directory}: ${file}`,
    );
    if (entry === "app.html" && file.endsWith(".js")) {
      const contents = await readFile(path.join(directory, file), "utf8");
      assert.ok(!/\p{Cf}/u.test(contents), `Unescaped Unicode format character in ${file}`);
      assert.ok(
        !/\bfetch\(\s*[\w$]+\.href\b/.test(contents),
        `Unexpected link fetch in ${file}: use native module preloading`,
      );
    }
  }
  console.log(`Verified ${source} and ${chunks.size} imported chunks.`);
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
assert.equal(
  pkg.devDependencies,
  undefined,
  "Built plugin must not expose development dependencies.",
);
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
  "page/bootstrap.js",
  "README.md",
  "LICENSE",
];
await Promise.all(requiredFiles.map((file) => requireFile(path.join(outputDirectory, file))));
await checkPage(path.join(outputDirectory, "page"), "app.html");
await checkPage(path.join(root, "dist-web"), "index.html");
const entry = (await import(pathToFileURL(path.join(outputDirectory, "index.mjs")).href)) as Record<
  string,
  unknown
>;
assert.equal(typeof entry.PageService, "function");
