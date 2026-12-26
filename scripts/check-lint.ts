import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const binary = path.join(path.dirname(require.resolve("oxlint/package.json")), "bin", "oxlint");
const directory = await mkdtemp(path.join(tmpdir(), "receipt-lint-fixtures-"));
const fixture = path.join(directory, "deprecated.tsx");
const tsconfig = path.join(directory, "tsconfig.json");
const reactTypes = path.dirname(require.resolve("@types/react/package.json"));
const heroTypes = path.join(
  path.dirname(require.resolve("@heroui/react/package.json")),
  "dist",
  "index.d.ts",
);

type Diagnostic = { code?: string; message: string; filename: string };
type LintReport = { diagnostics: Diagnostic[] };

try {
  await writeFile(
    tsconfig,
    JSON.stringify({
      compilerOptions: {
        target: "ES2023",
        lib: ["ES2023", "DOM"],
        module: "ESNext",
        moduleResolution: "Bundler",
        jsx: "react-jsx",
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        types: [],
        paths: {
          "@heroui/react": [heroTypes],
          react: [path.join(reactTypes, "index.d.ts")],
          "react/*": [path.join(reactTypes, "*")],
        },
      },
      files: [fixture],
    }),
  );
  await writeFile(
    fixture,
    [
      'import { Select } from "@heroui/react";',
      'export const outdated = <Select selectedKey="first" onSelectionChange={() => undefined} />;',
      'export const current = <Select value="first" onChange={() => undefined} />;',
      'document.execCommand("copy");',
    ].join("\n"),
  );

  const result = spawnSync(
    process.execPath,
    [
      binary,
      "--config",
      path.join(root, ".oxlintrc.json"),
      "--type-check",
      "--tsconfig",
      tsconfig,
      "--format",
      "json",
      fixture,
    ],
    { cwd: root, encoding: "utf8" },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stderr || result.stdout);
  const report = JSON.parse(result.stdout) as LintReport;
  assert.equal(
    report.diagnostics.filter((diagnostic) => diagnostic.code === "typescript(no-deprecated)")
      .length,
    3,
    JSON.stringify(report.diagnostics, null, 2),
  );
  for (const name of ["selectedKey", "onSelectionChange", "execCommand"]) {
    assert.ok(
      report.diagnostics.some((diagnostic) => diagnostic.message.includes(`\`${name}\``)),
      `Type-aware lint must report the deprecated ${name} API.`,
    );
  }
  console.log("Verified deprecated HeroUI JSX props and browser APIs; modern Select props pass.");
} finally {
  assert.equal(path.dirname(path.resolve(directory)), path.resolve(tmpdir()));
  assert.ok(path.basename(directory).startsWith("receipt-lint-fixtures-"));
  await rm(directory, { recursive: true, force: true });
}
