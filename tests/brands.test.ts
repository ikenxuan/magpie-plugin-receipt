import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { formatAgentName, resolveBrand } from "../web/brands.ts";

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
    ["炫炫的Windows", "Windows"], ["Windows11", "Windows"], ["Windows 11 Pro", "Windows"], ["win32", "Windows"],
    ["macOS", "Apple"], ["Ubuntu 24.04 LTS", "Ubuntu"], ["Debian GNU/Linux 12", "Debian"],
    ["Linux Mint", "LinuxMint"], ["Arch Linux", "ArchLinux"], ["Fedora 42", "Fedora"], ["Linux", "Linux"],
    ["Bun", "Bun"], ["bun/1.2.3", "Bun"], ["Node.js v24.1.0", "Node.js"], ["deno/2.0", "Deno"],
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

test("formats common agent names", () => {
  assert.equal(formatAgentName("claude-code"), "Claude Code");
  assert.equal(formatAgentName("gemini-cli"), "Gemini CLI");
  assert.equal(formatAgentName("Kimi CLI"), "Kimi CLI");
  assert.equal(formatAgentName("T3 Code"), "T3 Code");
  assert.equal(formatAgentName("my agent"), "My Agent");
  assert.equal(formatAgentName("constructor"), "Constructor");
  assert.equal(formatAgentName("toString"), "ToString");
});
