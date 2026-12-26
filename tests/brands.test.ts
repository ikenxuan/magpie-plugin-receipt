import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CatalogBrandIcon,
  catalogBrandTint,
  catalogVendorName,
  formatAgentName,
  resolveBrand,
  resolveCatalogBrand,
} from "../web/models/brands.ts";

test("resolves model brands from ids and hints", () => {
  assert.equal(resolveBrand("model", "deepseek-flash", "deepseek").key, "DeepSeek");
  assert.equal(resolveBrand("model", "vendor/claude-3-5-sonnet", "").key, "Claude");
  assert.equal(resolveBrand("model", "gpt-4o", "openai/gpt-4o").key, "OpenAI");
  assert.equal(resolveBrand("model", "gpt-4.1", "openai/gpt-4.1").key, "OpenAI");
  assert.equal(resolveBrand("model", "qwen3-coder").key, "Qwen");
  assert.equal(resolveBrand("model", "MiniMax-Text-01").key, "Minimax");
  assert.equal(resolveBrand("model", "zhipu/glm-4.5").key, "ChatGLM");
  assert.equal(resolveBrand("model", "grok-3").key, "Grok");
  assert.equal(resolveBrand("model", "meta-llama/llama-3.3-70b").key, "Llama");
  assert.equal(resolveBrand("model", "mistral-large-latest").key, "Mistral");
  assert.equal(resolveBrand("model", "doubao-seed-1.6").key, "Doubao");
});

test("resolves agent and provider brands", () => {
  assert.equal(resolveBrand("agent", "claude-code").key, "ClaudeCode");
  assert.equal(resolveBrand("agent", "Gemini CLI").key, "GeminiCLI");
  assert.equal(resolveBrand("agent", "Cline").key, "Cline");
  assert.equal(resolveBrand("agent", "Roo Code").key, "RooCode");
  assert.equal(resolveBrand("agent", "KiloCode").key, "KiloCode");
  assert.equal(resolveBrand("agent", "Windsurf").key, "Windsurf");
  assert.equal(resolveBrand("agent", "Trae").key, "Trae");
  assert.equal(resolveBrand("provider", "deepseek", "magpie/deepseek").key, "DeepSeek");
  assert.equal(resolveBrand("provider", "Zhipu AI").key, "Zhipu");
  assert.equal(resolveBrand("provider", "MiniMax").key, "Minimax");
});

test("matches named devices, OS versions and runtime user agents with monochrome marks", () => {
  for (const [label, key] of [
    ["炫炫的Windows", "Windows"],
    ["Windows11", "Windows"],
    ["Windows 11 Pro", "Windows"],
    ["win32", "Windows"],
    ["macOS", "Apple"],
    ["Ubuntu 24.04 LTS", "Ubuntu"],
    ["Debian GNU/Linux 12", "Debian"],
    ["Linux Mint", "LinuxMint"],
    ["Arch Linux", "ArchLinux"],
    ["Fedora 42", "Fedora"],
    ["Linux", "Linux"],
    ["Bun", "Bun"],
    ["bun/1.2.3", "Bun"],
    ["Node.js v24.1.0", "Node.js"],
    ["deno/2.0", "Deno"],
  ]) {
    const brand = resolveBrand("agent", label);
    assert.equal(brand.key, key, label);
    const svg = renderToStaticMarkup(createElement(brand.Icon, { size: 40 }));
    assert.match(svg, /<svg[^>]*fill="currentColor"/);
    assert.match(svg, /<path /);
  }
  assert.equal(resolveBrand("provider", "炫炫的Windows").key, "Windows");
  assert.equal(resolveBrand("agent", "未知应用", "bun").key, "Bun");
  assert.equal(resolveBrand("agent", "Claude Code", "Windows").key, "ClaudeCode");
  assert.equal(resolveBrand("model", "Bun").key, "model");
  for (const name of ["bundle", "bun-company", "windowsill", "node-graph", "linux/custom"]) {
    assert.equal(resolveBrand("agent", name).key, "agent");
  }
});

test("does not infer a brand from an unrelated provider prefix", () => {
  assert.equal(resolveBrand("model", "vendor/custom-model", "vendor").key, "model");
  assert.equal(resolveBrand("provider", "my-company", "unknown").key, "provider");
  assert.equal(resolveBrand("model", "openai/claude-3-5-sonnet").key, "Claude");
  assert.equal(resolveBrand("model", "deepseek/gpt-4o").key, "OpenAI");
  assert.equal(resolveBrand("model", "notdeepseekish-model").key, "model");
  assert.equal(resolveBrand("model", "mygpt-model").key, "model");
});

test("matches catalog aliases conservatively without changing receipt brand matching", () => {
  assert.equal(
    resolveCatalogBrand("model", "opaque-42", { icon: "DeepSeek.Color", vendor: "Unknown" }).key,
    "DeepSeek",
  );
  assert.equal(resolveCatalogBrand("model", "opaque-42", { vendor: "Anthropic" }).key, "Anthropic");
  assert.equal(resolveCatalogBrand("model", "opaque-42", { vendor: "DeepSeek" }).key, "DeepSeek");
  assert.equal(resolveCatalogBrand("model", "opaque-42", { vendor: "OpenAI" }).key, "OpenAI");
  assert.equal(
    resolveCatalogBrand("model", "opaque-42", { vendor: "MiniMax (minimax.io)" }).key,
    "Minimax",
  );
  assert.equal(resolveCatalogBrand("provider", "Alibaba (China)").key, "Alibaba");
  assert.equal(resolveCatalogBrand("provider", "Tencent TokenHub").key, "Tencent");
  assert.equal(resolveCatalogBrand("provider", "Volcengine Ark Coding Plan").key, "Volcengine");
  assert.equal(resolveCatalogBrand("model", "gateway__deepseek__v4_flash").key, "DeepSeek");
  assert.equal(resolveCatalogBrand("model", "vendor/customClaudeV5").key, "Claude");
  assert.equal(resolveCatalogBrand("model", "vendor/customDeepSeekV4").key, "DeepSeek");
  assert.equal(resolveCatalogBrand("model", "deepseek/gpt-4o").key, "OpenAI");
  assert.equal(resolveCatalogBrand("model", "deepseek/custom-model").key, "model");
  assert.equal(resolveCatalogBrand("model", "openai/custom-model").key, "model");
  assert.equal(resolveCatalogBrand("model", "mydeepseekish-model").key, "model");
  assert.equal(resolveCatalogBrand("provider", "startup-company").key, "provider");
  assert.equal(resolveBrand("provider", "Volcengine Ark").key, "Doubao");
  assert.equal(resolveBrand("provider", "Anthropic").key, "Claude");
  assert.equal(resolveBrand("provider", "Google").key, "Gemini");
  assert.equal(resolveBrand("provider", "Alibaba").key, "provider");
  assert.equal(resolveBrand("model", "gateway__deepseek__v4_flash").key, "model");
});

test("uses provider logos for price options and model logos for IDs, even with the same metadata", () => {
  for (const [id, icon, vendor, providerKey, modelKey] of [
    ["claude-sonnet-5", "Claude.Color", "Anthropic", "Anthropic", "Claude"],
    ["gemini-3.1-pro", "Gemini.Color", "Google", "Google", "Gemini"],
    ["qwen3", "Qwen.Color", "Alibaba (China)", "Alibaba", "Qwen"],
    ["kimi-k2", "Kimi.Color", "Moonshot AI", "Moonshot", "Kimi"],
    ["hunyuan-x", "Hunyuan", "Tencent TokenHub", "Tencent", "Hunyuan"],
    ["doubao-seed-1.6", "Doubao", "Volcengine Ark", "Volcengine", "Doubao"],
  ]) {
    const metadata = { icon, vendor, vendorInfo: { icon, name: vendor } };
    const provider = resolveCatalogBrand("provider", id, metadata);
    assert.equal(provider.key, providerKey, vendor);
    assert.match(
      renderToStaticMarkup(createElement(provider.Icon)),
      /<svg[^>]*fill="currentColor"/,
    );
    assert.equal(resolveCatalogBrand("provider", vendor).key, providerKey, vendor);
    assert.equal(resolveCatalogBrand("model", id, metadata).key, modelKey, id);
    assert.equal(resolveCatalogBrand("model", id, { vendor }).key, modelKey, id);
    assert.equal(
      resolveCatalogBrand("model", id, { vendorInfo: { icon: providerKey } }).key,
      modelKey,
      id,
    );
  }
  const crossVendor = {
    icon: "Claude.Color",
    vendor: "Google",
    vendorInfo: { icon: "Google.Color" },
  };
  assert.equal(resolveCatalogBrand("model", "vendor/claude-5", crossVendor).key, "Claude");
  assert.equal(resolveCatalogBrand("provider", "vendor/claude-5", crossVendor).key, "Google");
  assert.equal(
    resolveCatalogBrand("provider", "claude-5", { icon: "Claude.Color", vendor: "Alibaba" }).key,
    "Alibaba",
  );
  assert.equal(
    resolveCatalogBrand("provider", "claude-5", {
      vendorInfo: { name: "Google", icon: "Claude.Color" },
    }).key,
    "Google",
  );
  assert.equal(
    resolveCatalogBrand("model", "qwen3", { icon: "DeepSeek.Color", vendor: "Alibaba" }).key,
    "DeepSeek",
  );
  assert.equal(
    resolveCatalogBrand("model", "proxy__qwen3", { icon: "Unknown", vendor: "Google" }).key,
    "Qwen",
  );
  assert.equal(
    resolveCatalogBrand("model", "opaque", { vendorInfo: { icon: "Anthropic" } }).key,
    "Anthropic",
  );
});

test("matches long unknown model IDs without inferring brands from arbitrary fragments", () => {
  const prefix = "deepseek/" + "tool-mygpt-mydeepseekish-payload-".repeat(100);
  assert.equal(resolveCatalogBrand("model", prefix + "qwen3-coder").key, "Qwen");
  for (let index = 0; index < 1000; index += 1) {
    assert.equal(resolveCatalogBrand("model", `${prefix}${index}`).key, "model");
  }
});

test("uses actual catalog icon hints and canonical vendor labels with monochrome icons", () => {
  for (const [icon, key, vendor] of [
    ["Qwen.Color", "Qwen", "Alibaba"],
    ["AntGroup.Color", "AntGroup", "Bailing"],
    ["Claude.Color", "Claude", "Anthropic"],
    ["Gemini.Color", "Gemini", "Google"],
    ["Meta", "Llama", "Meta"],
    ["Moonshot", "Moonshot", "Moonshot AI"],
    ["Morph", "Morph", "Morph"],
    ["XAI", "XAI", "xAI"],
    ["ZAI", "ZAI", "Z.AI"],
    ["XiaomiMiMo", "XiaomiMiMo", "Xiaomi"],
    ["Hunyuan", "Hunyuan", "Tencent"],
    ["Stepfun", "Stepfun", "StepFun"],
  ]) {
    const brand = resolveCatalogBrand("model", "opaque-model-id", {
      icon,
      vendor: "Unrelated Vendor",
    });
    assert.equal(brand.key, key, icon);
    assert.equal(catalogVendorName(brand), vendor, icon);
    const svg = renderToStaticMarkup(createElement(brand.Icon, { size: 24 }));
    assert.match(svg, /<svg[^>]*fill="currentColor"/);
    assert.doesNotMatch(svg, /(?:fill|stroke)="#[\da-f]+"/i);
  }
  assert.equal(
    resolveCatalogBrand("model", "opaque", { vendorInfo: { icon: "Cohere.Color" } }).key,
    "Cohere",
  );
  assert.equal(
    resolveCatalogBrand("model", "opaque", { icon: " DeepSeek.Color " }).key,
    "DeepSeek",
  );
  assert.equal(
    resolveCatalogBrand("model", "opaque", { vendorInfo: { name: "Sakana AI" } }).key,
    "Sakana",
  );
  assert.equal(resolveCatalogBrand("provider", "Z.AI").key, "ZAI");
  assert.equal(resolveCatalogBrand("provider", "MiniMax Token Plan (minimax.io)").key, "Minimax");
  assert.equal(catalogVendorName(resolveCatalogBrand("model", "qwen3-coder")), "Alibaba");
  assert.equal(catalogVendorName(resolveCatalogBrand("model", "unknown")), "");
  assert.equal(
    catalogVendorName({ key: "constructor", Icon: resolveBrand("model", "unknown").Icon }),
    "",
  );
});

test("uses catalog color marks in the control panel and monochrome marks on receipts", () => {
  const brand = resolveCatalogBrand("model", "deepseek-v4.1-flash");
  const controlIcon = renderToStaticMarkup(createElement(CatalogBrandIcon, { brand, size: 20 }));
  const receiptIcon = renderToStaticMarkup(
    createElement(resolveBrand("model", "deepseek-v4.1-flash").Icon, { size: 20 }),
  );

  assert.match(controlIcon, /fill="#4D6BFE"/i);
  assert.match(receiptIcon, /<svg[^>]*fill="currentColor"/);
  assert.doesNotMatch(receiptIcon, /(?:fill|stroke)="#(?:[\da-f]{3,8})"/i);
  assert.equal(catalogBrandTint(brand), "text-accent");
  assert.match(catalogBrandTint(resolveCatalogBrand("model", "gpt-4o")), /emerald/);
});

test("fallback symbols preserve current color unless receipt printing supplies a fill", () => {
  for (const kind of ["model", "agent", "provider"] as const) {
    const { Icon } = resolveBrand(kind, "unknown-unbranded-item");
    assert.match(renderToStaticMarkup(createElement(Icon)), /<svg[^>]*fill="currentColor"/);
    assert.match(
      renderToStaticMarkup(createElement(Icon, { fill: "url(#receipt-print-test)" })),
      /<svg[^>]*fill="url\(#receipt-print-test\)"/,
    );
  }
});

test("formats common agent names", () => {
  assert.equal(formatAgentName("claude-code"), "Claude Code");
  assert.equal(formatAgentName("gemini-cli"), "Gemini CLI");
  assert.equal(formatAgentName("Kimi CLI"), "Kimi CLI");
  assert.equal(formatAgentName("T3 Code"), "T3 Code");
  assert.equal(formatAgentName("my agent"), "My Agent");
  assert.equal(formatAgentName("constructor"), "Constructor");
  assert.equal(formatAgentName("toString"), "ToString");
});
