import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build as viteBuild } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const outputDirectory = path.join(root, "dist");
const pageSourceDirectory = path.join(root, "web");
const pageOutputDirectory = path.join(outputDirectory, "page");

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(pageOutputDirectory, { recursive: true });

await viteBuild({
  configFile: path.join(root, "vite.config.ts"),
  mode: "production",
  define: { "import.meta.env.MAGPIE_PLUGIN": "true" },
  clearScreen: false,
  build: {
    outDir: pageOutputDirectory,
    emptyOutDir: false,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: path.join(pageSourceDirectory, "app.html"),
      output: { charset: "ascii" },
    },
  },
});

await viteBuild({
  configFile: path.join(root, "vite.config.ts"),
  mode: "production",
  clearScreen: false,
  build: {
    outDir: path.join(root, "dist-web"),
    emptyOutDir: true,
  },
});

await viteBuild({
  configFile: false,
  logLevel: "warn",
  build: {
    outDir: outputDirectory,
    emptyOutDir: false,
    target: "node20",
    minify: false,
    sourcemap: false,
    lib: {
      entry: {
        index: path.join(root, "src/index.ts"),
        server: path.join(root, "src/server.ts"),
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.mjs`,
    },
    rolldownOptions: {
      external: [/^node:/],
      output: { chunkFileNames: "[name]-[hash].mjs" },
    },
  },
});

await viteBuild({
  configFile: false,
  logLevel: "warn",
  build: {
    outDir: pageOutputDirectory,
    emptyOutDir: false,
    lib: {
      entry: path.join(pageSourceDirectory, "bootstrap.ts"),
      name: "receiptBootstrap",
      formats: ["iife"],
      fileName: () => "bootstrap.js",
    },
  },
});

await cp(
  path.join(pageSourceDirectory, "plugin.html"),
  path.join(pageOutputDirectory, "index.html"),
);
await cp(path.join(pageSourceDirectory, "icon.svg"), path.join(pageOutputDirectory, "icon.svg"));
await cp(path.join(pageSourceDirectory, "fonts"), path.join(pageOutputDirectory, "fonts"), {
  recursive: true,
});
await cp(path.join(pageSourceDirectory, "icon.svg"), path.join(root, "dist-web", "icon.svg"));
await cp(path.join(pageSourceDirectory, "fonts"), path.join(root, "dist-web", "fonts"), {
  recursive: true,
});

const manifest = JSON.parse(await readFile(path.join(root, "package.json"), "utf8")) as Record<
  string,
  unknown
>;
const pluginManifest = Object.fromEntries(
  Object.entries(manifest).filter(
    ([key]) =>
      ![
        "scripts",
        "dependencies",
        "devDependencies",
        "optionalDependencies",
        "packageManager",
      ].includes(key),
  ),
);
await writeFile(
  path.join(outputDirectory, "package.json"),
  `${JSON.stringify(
    {
      ...pluginManifest,
      type: "module",
      main: "index.mjs",
      engines: { node: "^20.19.0 || >=22.12.0" },
      files: ["*.mjs", "page", "README.md", "LICENSE"],
    },
    null,
    2,
  )}\n`,
);
await Promise.all([
  cp(path.join(root, "README.md"), path.join(outputDirectory, "README.md")),
  cp(path.join(root, "LICENSE"), path.join(outputDirectory, "LICENSE")),
]);

const html = await readFile(path.join(pageOutputDirectory, "app.html"), "utf8");
const standalone = await readFile(path.join(root, "dist-web", "index.html"), "utf8");
if (!html.includes('type="module"') || !/\.js(?:\?|"|')/.test(html))
  throw new Error("Vite did not emit the complete Magpie Web application entry.");
if (!standalone.includes('type="module"') || !/\.js(?:\?|"|')/.test(standalone))
  throw new Error("Vite did not emit the standalone Web application entry.");
const plugin = (await import(pathToFileURL(path.join(outputDirectory, "index.mjs")).href)) as {
  PageService?: unknown;
};
if (typeof plugin.PageService !== "function")
  throw new Error("Vite did not emit the Magpie PageService entry.");

console.log("Vite 已生成 Magpie 插件 dist/ 和独立应用 dist-web/。");
