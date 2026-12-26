import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { SyntaxKind } from "typescript/ast";
import { API, ScriptKind } from "typescript/sync";

const webDirectory = fileURLToPath(new URL("../web/", import.meta.url));
const forbiddenNativeControls = new Set([
  "button",
  "details",
  "fieldset",
  "form",
  "input",
  "label",
  "legend",
  "optgroup",
  "option",
  "select",
  "summary",
  "textarea",
]);
const forbiddenInputTypes = new Set(["color", "date", "file", "number"]);
const forbiddenInteractiveRoles = new Set([
  "button",
  "checkbox",
  "combobox",
  "listbox",
  "menu",
  "menuitem",
  "option",
  "radio",
  "slider",
  "spinbutton",
  "switch",
  "tab",
  "tabpanel",
  "textbox",
]);
const disallowedUiPackage = /^(?:@radix-ui\/|@mui\/|@chakra-ui\/|@mantine\/|@headlessui\/|@fluentui\/|antd$|react-select$|semantic-ui-react$|react-bootstrap$)/;

function findTsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) return findTsxFiles(entryPath);
    return entry.isFile() && entry.name.endsWith(".tsx") ? [entryPath] : [];
  });
}

function importBindings(sourceFile: any) {
  const namedImports = new Map<string, string>();
  const namespaceImports = new Set<string>();

  for (const statement of sourceFile.statements) {
    if (
      statement.kind !== SyntaxKind.ImportDeclaration ||
      statement.moduleSpecifier?.text !== "@heroui/react"
    ) {
      continue;
    }

    const bindings = statement.importClause?.namedBindings;
    if (bindings?.kind === SyntaxKind.NamedImports) {
      for (const element of bindings.elements) {
        namedImports.set(element.name.text, element.propertyName?.text ?? element.name.text);
      }
    } else if (bindings?.kind === SyntaxKind.NamespaceImport) {
      namespaceImports.add(bindings.name.text);
    }
  }

  return { namedImports, namespaceImports };
}

function componentForTag(tagName: string, namedImports: Map<string, string>, namespaceImports: Set<string>) {
  const segments = tagName.split(".");
  const importedComponent = namedImports.get(segments[0]);
  if (importedComponent) return { componentName: importedComponent, isHeroComponent: true };
  if (namespaceImports.has(segments[0])) {
    return { componentName: segments.at(-1) ?? segments[0], isHeroComponent: true };
  }
  return { componentName: segments.at(-1) ?? segments[0], isHeroComponent: false };
}

function inputType(attribute: any): string | undefined {
  const initializer = attribute.initializer;
  const value = initializer?.kind === SyntaxKind.JsxExpression ? initializer.expression : initializer;
  if (value?.kind === SyntaxKind.StringLiteral || value?.kind === SyntaxKind.NoSubstitutionTemplateLiteral) {
    return value.text;
  }
  return undefined;
}

test("web forms use HeroUI controls without component style overrides", () => {
  const api = new API();
  const violations: string[] = [];

  for (const filePath of findTsxFiles(webDirectory)) {
    const sourceText = readFileSync(filePath, "utf8");
    const lease = api.createSourceFile(filePath, sourceText, { scriptKind: ScriptKind.TSX });
    try {
      const sourceFile: any = lease.sourceFile;
      const { namedImports, namespaceImports } = importBindings(sourceFile);

      for (const statement of sourceFile.statements) {
        if (statement.kind !== SyntaxKind.ImportDeclaration) continue;
        const moduleName = statement.moduleSpecifier?.text;
        const importClause = statement.importClause;
        if (disallowedUiPackage.test(moduleName || "")) {
          const line = sourceFile.getLineAndCharacterOfPosition(statement.getStart()).line + 1;
          violations.push(`${relative(webDirectory, filePath)}:${line} UI import ${moduleName} 不在允许清单中，应使用 HeroUI。`);
        }
        if (moduleName === "react-aria-components") {
          const line = sourceFile.getLineAndCharacterOfPosition(statement.getStart()).line + 1;
          const bindings = importClause?.namedBindings;
          const importedNames = bindings?.kind === SyntaxKind.NamedImports
            ? bindings.elements.map((element: any) => element.propertyName?.text ?? element.name.text)
            : [];
          if (importClause?.name || bindings?.kind === SyntaxKind.NamespaceImport || importedNames.some((name: string) => name !== "FileTrigger")) {
            violations.push(`${relative(webDirectory, filePath)}:${line} react-aria-components 仅允许导入 HeroUI 3.2.9 未导出的 FileTrigger primitive。`);
          }
        }
      }

      const visit = (node: any) => {
        if (
          node.kind === SyntaxKind.JsxOpeningElement ||
          node.kind === SyntaxKind.JsxSelfClosingElement
        ) {
          const tagName = node.tagName.getText();
          const segments = tagName.split(".");
          const nativeTagName = segments.length === 1 ? segments[0] : "";
          const { componentName, isHeroComponent } = componentForTag(
            tagName,
            namedImports,
            namespaceImports,
          );
          const attributes = node.attributes.properties;
          const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
          const location = `${relative(webDirectory, filePath)}:${line}`;

          if (forbiddenNativeControls.has(nativeTagName)) {
            violations.push(`${location} <${tagName}> 使用了原生交互控件，应改用 HeroUI。`);
          }

          const roleAttribute = attributes.find((attribute: any) => attribute.name?.text === "role");
          if (nativeTagName === "div" && roleAttribute && forbiddenInteractiveRoles.has(inputType(roleAttribute) ?? "")) {
            violations.push(`${location} <div role=${inputType(roleAttribute)}> 不得手工实现 HeroUI 交互控件。`);
          }

          if (isHeroComponent) {
            for (const attribute of attributes) {
              const attributeName = attribute.name?.text;
              if (attributeName === "className" || attributeName === "style") {
                violations.push(`${location} <${tagName}> 不得设置 ${attributeName}。`);
              }

              if (
                componentName === "Input" &&
                attributeName === "type" &&
                forbiddenInputTypes.has(inputType(attribute) ?? "")
              ) {
                violations.push(`${location} <${tagName}> 不得用 Input type=${inputType(attribute)} 伪装专用表单控件。`);
              }
            }
          }
        }

        node.forEachChild(visit);
      };

      visit(sourceFile);
    } finally {
      lease.dispose();
    }
  }

  assert.equal(violations.length, 0, violations.join("\n"));
});
