import { build } from "esbuild";
import { fileURLToPath } from "node:url";

export const buildOptions = {
  absWorkingDir: fileURLToPath(new URL("../", import.meta.url)),
  entryPoints: ["page/app.mjs"],
  outfile: "page/app.js",
  bundle: true,
  format: "iife",
  target: ["chrome105", "safari16"],
  charset: "utf8",
  legalComments: "none",
  banner: { js: "// Generated with npm run build. Edit page/*.mjs, then rebuild." },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build(buildOptions);
  console.log("Built page/app.js");
}
