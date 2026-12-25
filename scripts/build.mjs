import { compile, optimize } from "@tailwindcss/node";
import { build } from "esbuild";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export const heroUIStylesSource = `@import "tailwindcss" source(none);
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
`;

export const buildOptions = {
  absWorkingDir: fileURLToPath(new URL("../", import.meta.url)),
  entryPoints: ["page/app.mjs"],
  outfile: "page/app.js",
  bundle: true,
  format: "iife",
  target: ["chrome105", "safari16"],
  charset: "utf8",
  legalComments: "none",
  jsx: "automatic",
  jsxDev: false,
  minify: true,
  loader: { ".mjs": "jsx" },
  banner: { js: "// Generated with npm run build. Edit page/*.mjs, then rebuild." },
};

export async function generateHeroUICSS() {
  const compiled = await compile(heroUIStylesSource, {
    base: buildOptions.absWorkingDir,
    from: "page/heroui.css",
    onDependency: () => {},
  });
  const result = optimize(compiled.build([]), { minify: true });
  if (!result.code.includes(".button{") || !result.code.includes(".card{") || !result.code.includes(".chip{")) {
    throw new Error("HeroUI component CSS is incomplete.");
  }
  return result.code;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build(buildOptions);
  const css = await generateHeroUICSS();
  await writeFile(new URL("../page/heroui.css", import.meta.url), `${css}\n`);
  console.log("Built page/app.js and page/heroui.css");
}
