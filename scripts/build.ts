import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile, optimize } from "@tailwindcss/node";
import { build } from "tsdown";

const root = fileURLToPath(new URL("../", import.meta.url));
const outputDirectory = path.join(root, "dist");
const pageSourceDirectory = path.join(root, "page");
const pageOutputDirectory = path.join(outputDirectory, "page");

const heroUIStylesSource = `@import "tailwindcss" source(none);
@source "./page/app.html";
@source "./page/app.tsx";
@source "./page/workspace.tsx";
@source "./page/model-config.tsx";
@import "@heroui/styles/base/base.css" layer(base);
@import "@heroui/styles/themes/shared/theme.css" layer(theme);
@import "@heroui/styles/themes/default/variables.css" layer(theme);
@import "@heroui/styles/utilities";
@import "@heroui/styles/variants";
@import "@heroui/styles/components/button.css" layer(components);
@import "@heroui/styles/components/card.css" layer(components);
@import "@heroui/styles/components/chip.css" layer(components);
@import "@heroui/styles/components/textfield.css" layer(components);
@import "@heroui/styles/components/input.css" layer(components);
@import "@heroui/styles/components/label.css" layer(components);
@import "@heroui/styles/components/description.css" layer(components);
@import "@heroui/styles/components/tabs.css" layer(components);
`;

async function copyPageAssets(sourceDirectory: string, destinationDirectory: string): Promise<void> {
  await mkdir(destinationDirectory, { recursive: true });
  const entries = await readdir(sourceDirectory, { withFileTypes: true });
  for (const entry of entries) {
    const source = path.join(sourceDirectory, entry.name);
    const destination = path.join(destinationDirectory, entry.name);
    if (entry.isDirectory()) {
      await copyPageAssets(source, destination);
      continue;
    }
    if (!entry.isFile() || /\.(?:mjs|ts|tsx)$/.test(entry.name) || ["app.js", "bootstrap.js", "heroui.css"].includes(entry.name)) continue;
    await cp(source, destination);
  }
}

async function generateHeroUICSS(): Promise<string> {
  const compiled = await compile(heroUIStylesSource, {
    base: root,
    from: path.join(pageSourceDirectory, "heroui.css"),
    onDependency: () => {},
  });
  const result = optimize(compiled.build([]), { minify: true });
  for (const selector of [".button{", ".card{", ".chip{", ".tabs{"]) {
    if (!result.code.includes(selector)) throw new Error(`HeroUI component CSS is missing ${selector}`);
  }
  return result.code;
}

const browserBase = {
  format: "esm" as const,
  platform: "browser" as const,
  target: ["chrome105", "safari16"],
  root,
  outDir: pageOutputDirectory,
  clean: false,
  hash: false,
  minify: true,
  sourcemap: false,
  dts: false,
  banner: { js: "// Generated with npm run build. Edit page/*.tsx, then rebuild." },
};

async function writePackageManifest(): Promise<void> {
  const source = JSON.parse(await readFile(path.join(root, "package.json"), "utf8")) as Record<string, unknown>;
  const manifest = Object.fromEntries(Object.entries(source).filter(([key]) => (
    !["scripts", "dependencies", "devDependencies", "optionalDependencies"].includes(key)
  )));
  await writeFile(path.join(outputDirectory, "package.json"), `${JSON.stringify({
    ...manifest,
    type: "module",
    main: "index.mjs",
    engines: { node: ">=20" },
    files: ["index.mjs", "server.mjs", "page", "README.md", "LICENSE"],
  }, null, 2)}\n`);
}

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(pageOutputDirectory, { recursive: true });
await copyPageAssets(pageSourceDirectory, pageOutputDirectory);
await Promise.all([
  cp(path.join(root, "README.md"), path.join(outputDirectory, "README.md")),
  cp(path.join(root, "LICENSE"), path.join(outputDirectory, "LICENSE")),
]);
await writePackageManifest();

await build({
  ...browserBase,
  entry: { app: path.join(pageSourceDirectory, "app.tsx") },
  name: "receipt-page",
  outputOptions: {
    entryFileNames: "app.js",
    chunkFileNames: "chunks/[name].js",
    assetFileNames: "assets/[name][extname]",
    codeSplitting: {
      groups: [
        {
          name: "react-vendor",
          test: /node_modules[\\/](?:react|react-dom|scheduler|use-sync-external-store)[\\/]/,
          priority: 2,
        },
        {
          name: "heroui-vendor",
          test: /node_modules[\\/](?:@heroui|react-aria|react-stately|@internationalized|tailwind-variants|clsx)[\\/]/,
          priority: 1,
        },
      ],
    },
  },
});
await build({
  ...browserBase,
  entry: { bootstrap: path.join(pageSourceDirectory, "bootstrap.ts") },
  format: "iife",
  name: "receipt-bootstrap",
  outputOptions: { entryFileNames: "bootstrap.js" },
});
await build({
  entry: {
    index: path.join(root, "index.ts"),
    server: path.join(root, "server.ts"),
  },
  format: "esm",
  platform: "node",
  target: "node20",
  root,
  outDir: outputDirectory,
  clean: false,
  fixedExtension: true,
  hash: false,
  minify: false,
  sourcemap: false,
  dts: false,
  outputOptions: {
    entryFileNames: "[name].mjs",
    chunkFileNames: "chunks/[name].mjs",
  },
});

const heroUICSS = await generateHeroUICSS();
await writeFile(path.join(pageOutputDirectory, "heroui.css"), `${heroUICSS}\n`);
console.log("Built isolated Magpie plugin artifacts in dist/.");
