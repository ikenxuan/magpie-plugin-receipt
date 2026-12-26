import type { ComponentType } from "react";
import { Bot, Box } from "lucide-react";
import {
  SiAlmalinux, SiAlpinelinux, SiAndroid, SiApple, SiArchlinux, SiBun, SiCentos, SiDebian,
  SiDeepin, SiDeno, SiFedora, SiFreebsd, SiGentoo, SiKalilinux, SiLinux, SiLinuxmint,
  SiManjaro, SiNixos, SiNodedotjs, SiOpensuse, SiPopos, SiRedhat, SiRockylinux, SiUbuntu,
} from "react-icons/si";
import Windows from "@lobehub/icons/es/Microsoft/components/Mono.js";
import DeepSeek from "@lobehub/icons/es/DeepSeek/components/Mono.js";
import Claude from "@lobehub/icons/es/Claude/components/Mono.js";
import ClaudeCode from "@lobehub/icons/es/ClaudeCode/components/Mono.js";
import Codex from "@lobehub/icons/es/Codex/components/Mono.js";
import OpenAI from "@lobehub/icons/es/OpenAI/components/Mono.js";
import Gemini from "@lobehub/icons/es/Gemini/components/Mono.js";
import GeminiCLI from "@lobehub/icons/es/GeminiCLI/components/Mono.js";
import Cursor from "@lobehub/icons/es/Cursor/components/Mono.js";
import Kimi from "@lobehub/icons/es/Kimi/components/Mono.js";
import OpenCode from "@lobehub/icons/es/OpenCode/components/Mono.js";
import OpenClaw from "@lobehub/icons/es/OpenClaw/components/Mono.js";
import HermesAgent from "@lobehub/icons/es/HermesAgent/components/Mono.js";
import Qwen from "@lobehub/icons/es/Qwen/components/Mono.js";
import Minimax from "@lobehub/icons/es/Minimax/components/Mono.js";
import Zhipu from "@lobehub/icons/es/Zhipu/components/Mono.js";
import ChatGLM from "@lobehub/icons/es/ChatGLM/components/Mono.js";
import Grok from "@lobehub/icons/es/Grok/components/Mono.js";
import Meta from "@lobehub/icons/es/Meta/components/Mono.js";
import Mistral from "@lobehub/icons/es/Mistral/components/Mono.js";
import Doubao from "@lobehub/icons/es/Doubao/components/Mono.js";
import Cline from "@lobehub/icons/es/Cline/components/Mono.js";
import KiloCode from "@lobehub/icons/es/KiloCode/components/Mono.js";
import RooCode from "@lobehub/icons/es/RooCode/components/Mono.js";
import Windsurf from "@lobehub/icons/es/Windsurf/components/Mono.js";
import Trae from "@lobehub/icons/es/Trae/components/Mono.js";
import Goose from "@lobehub/icons/es/Goose/components/Mono.js";
import Amp from "@lobehub/icons/es/Amp/components/Mono.js";
import Zencoder from "@lobehub/icons/es/Zencoder/components/Mono.js";
import CodeBuddy from "@lobehub/icons/es/CodeBuddy/components/Mono.js";
import CodeGeeX from "@lobehub/icons/es/CodeGeeX/components/Mono.js";
import Copilot from "@lobehub/icons/es/Copilot/components/Mono.js";

export type BrandKind = "model" | "agent" | "provider";
export type BrandIcon = ComponentType<{ size?: number }>;
export type BrandResolution = { key: string; Icon: BrandIcon };

const icons = {
  DeepSeek,
  Claude,
  ClaudeCode,
  Codex,
  OpenAI,
  Gemini,
  GeminiCLI,
  Cursor,
  Kimi,
  OpenCode,
  OpenClaw,
  HermesAgent,
  Qwen,
  Minimax,
  Zhipu,
  ChatGLM,
  Grok,
  Llama: Meta,
  Mistral,
  Doubao,
  Cline,
  KiloCode,
  RooCode,
  Windsurf,
  Trae,
  Goose,
  Amp,
  Zencoder,
  CodeBuddy,
  CodeGeeX,
  Copilot,
} satisfies Record<string, BrandIcon>;

const fallbackIcons: Record<BrandKind, BrandIcon> = {
  model: Box,
  agent: Bot,
  provider: Box,
};

const platforms: Array<[RegExp, BrandResolution]> = [
  [/^(?:(?:microsoft )?windows(?: nt| server)?|win(?:32|64|10|11))$/, { key: "Windows", Icon: Windows }],
  [/^(?:mac ?os(?: x)?|os x|darwin|ios|ipados)$/, { key: "Apple", Icon: SiApple }],
  [/^android$/, { key: "Android", Icon: SiAndroid }],
  [/^freebsd$/, { key: "FreeBSD", Icon: SiFreebsd }],
  [/^(?:gnu )?linux$/, { key: "Linux", Icon: SiLinux }],
  [/^ubuntu$/, { key: "Ubuntu", Icon: SiUbuntu }],
  [/^debian(?: gnu linux)?$/, { key: "Debian", Icon: SiDebian }],
  [/^arch(?: ?linux)?$/, { key: "ArchLinux", Icon: SiArchlinux }],
  [/^fedora(?: linux)?$/, { key: "Fedora", Icon: SiFedora }],
  [/^centos(?: stream| linux)?$/, { key: "CentOS", Icon: SiCentos }],
  [/^(?:red ?hat(?: enterprise linux)?|rhel)$/, { key: "RedHat", Icon: SiRedhat }],
  [/^open ?suse(?: leap| tumbleweed)?$/, { key: "openSUSE", Icon: SiOpensuse }],
  [/^linux ?mint$/, { key: "LinuxMint", Icon: SiLinuxmint }],
  [/^manjaro(?: linux)?$/, { key: "Manjaro", Icon: SiManjaro }],
  [/^alpine(?: ?linux)?$/, { key: "AlpineLinux", Icon: SiAlpinelinux }],
  [/^kali(?: ?linux)?$/, { key: "KaliLinux", Icon: SiKalilinux }],
  [/^gentoo(?: linux)?$/, { key: "Gentoo", Icon: SiGentoo }],
  [/^nix ?os$/, { key: "NixOS", Icon: SiNixos }],
  [/^pop! ?os$/, { key: "Pop!_OS", Icon: SiPopos }],
  [/^rocky ?linux$/, { key: "RockyLinux", Icon: SiRockylinux }],
  [/^alma ?linux$/, { key: "AlmaLinux", Icon: SiAlmalinux }],
  [/^deepin$/, { key: "Deepin", Icon: SiDeepin }],
  [/^bun(?: ?js| shell| runtime| exe)?$/, { key: "Bun", Icon: SiBun }],
  [/^node(?: ?js| exe)?$/, { key: "Node.js", Icon: SiNodedotjs }],
  [/^deno(?: ?js| exe)?$/, { key: "Deno", Icon: SiDeno }],
];

function platformBrand(value: string): BrandResolution | undefined {
  const label = value.slice(value.lastIndexOf("的") + 1).trim().replaceAll("-", " ");
  const name = normalize(label);
  const unversioned = normalize(label.replace(/[_ /@]?v?\d+(?:\.\d+)*(?:\s+(?:lts|pro|home|enterprise))?$/i, ""));
  return platforms.find(([pattern]) => pattern.test(name) || pattern.test(unversioned))?.[1];
}

const agentPatterns: Array<{ key: keyof typeof icons; aliases: string[] }> = [
  { key: "ClaudeCode", aliases: ["claudecode", "claude-code", "claude code"] },
  { key: "GeminiCLI", aliases: ["geminicli", "gemini-cli", "gemini cli"] },
  { key: "HermesAgent", aliases: ["hermesagent", "hermes-agent", "hermes agent"] },
  { key: "KiloCode", aliases: ["kilocode", "kilo-code", "kilo code"] },
  { key: "RooCode", aliases: ["roocode", "roo-code", "roo code"] },
  { key: "CodeBuddy", aliases: ["codebuddy", "code-buddy", "code buddy"] },
  { key: "CodeGeeX", aliases: ["codegeex", "code-geex", "code geex"] },
  { key: "Zencoder", aliases: ["zencoder", "zen-coder", "zen coder"] },
  { key: "OpenClaw", aliases: ["openclaw", "open-claw"] },
  { key: "OpenCode", aliases: ["opencode", "open-code"] },
  { key: "Cline", aliases: ["cline"] },
  { key: "Windsurf", aliases: ["windsurf", "codeium"] },
  { key: "Trae", aliases: ["trae"] },
  { key: "Goose", aliases: ["goose"] },
  { key: "Amp", aliases: ["amp"] },
  { key: "Copilot", aliases: ["copilot", "github copilot"] },
  { key: "Codex", aliases: ["codex", "openai codex"] },
  { key: "Cursor", aliases: ["cursor"] },
  { key: "Kimi", aliases: ["kimi", "kimi cli", "kimi-cli"] },
  { key: "Claude", aliases: ["claude", "anthropic"] },
  { key: "Gemini", aliases: ["gemini", "google gemini"] },
  { key: "OpenAI", aliases: ["openai"] },
];

const modelPatterns: Array<{ key: keyof typeof icons; aliases: string[] }> = [
  { key: "DeepSeek", aliases: ["deepseek"] },
  { key: "Claude", aliases: ["claude"] },
  { key: "Codex", aliases: ["codex"] },
  { key: "OpenAI", aliases: ["openai", "gpt", "o1", "o3", "o4"] },
  { key: "Gemini", aliases: ["gemini"] },
  { key: "Cursor", aliases: ["cursor"] },
  { key: "Kimi", aliases: ["kimi"] },
  { key: "OpenCode", aliases: ["opencode"] },
  { key: "OpenClaw", aliases: ["openclaw"] },
  { key: "Qwen", aliases: ["qwen"] },
  { key: "Minimax", aliases: ["minimax", "abab"] },
  { key: "Zhipu", aliases: ["zhipu"] },
  { key: "ChatGLM", aliases: ["chatglm", "glm"] },
  { key: "Grok", aliases: ["grok"] },
  { key: "Llama", aliases: ["llama", "meta-llama"] },
  { key: "Mistral", aliases: ["mistral", "mixtral"] },
  { key: "Doubao", aliases: ["doubao"] },
];

const providerPatterns: Array<{ key: keyof typeof icons; aliases: string[] }> = [
  { key: "DeepSeek", aliases: ["deepseek"] },
  { key: "Claude", aliases: ["anthropic", "claude"] },
  { key: "OpenAI", aliases: ["openai"] },
  { key: "Gemini", aliases: ["google", "gemini"] },
  { key: "Cursor", aliases: ["cursor"] },
  { key: "Kimi", aliases: ["kimi", "moonshot"] },
  { key: "OpenCode", aliases: ["opencode"] },
  { key: "OpenClaw", aliases: ["openclaw"] },
  { key: "Qwen", aliases: ["qwen"] },
  { key: "Minimax", aliases: ["minimax"] },
  { key: "Zhipu", aliases: ["zhipu"] },
  { key: "ChatGLM", aliases: ["chatglm", "glm"] },
  { key: "Grok", aliases: ["xai", "grok"] },
  { key: "Llama", aliases: ["meta", "llama"] },
  { key: "Mistral", aliases: ["mistral"] },
  { key: "Doubao", aliases: ["doubao", "volcengine"] },
];

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/[\u2010-\u2015_./:@|]+/g, " ").replace(/\s+/g, " ");
}

function candidates(value: string): string[] {
  const normalized = normalize(value);
  const parts = value.trim().split(/[\/:@|]+/).map(normalize).filter(Boolean);
  const finalPart = parts.at(-1);
  return [...new Set([...(finalPart ? [finalPart] : []), ...(parts.length === 1 ? [normalized] : [])])];
}

function matches(candidate: string, alias: string): boolean {
  const normalizedCandidate = normalize(candidate);
  const normalizedAlias = normalize(alias);
  if (normalizedCandidate === normalizedAlias) return true;
  const suffix = normalizedCandidate.slice(normalizedAlias.length);
  return normalizedCandidate.startsWith(normalizedAlias) && (suffix.startsWith("-") || suffix.startsWith(" ") || /^\d/.test(suffix));
}

function findBrand(kind: BrandKind, values: string[]): keyof typeof icons | undefined {
  const patterns = kind === "agent" ? agentPatterns : kind === "provider" ? providerPatterns : modelPatterns;
  for (const value of values) {
    for (const pattern of patterns) {
      if (pattern.aliases.some((alias) => matches(value, alias))) return pattern.key;
    }
  }
  return undefined;
}

export function resolveBrand(kind: BrandKind, name: string, hint?: string): BrandResolution {
  for (const value of [name, hint]) {
    if (!value) continue;
    const key = findBrand(kind, candidates(value));
    if (key) return { key, Icon: icons[key] };
    if (kind !== "model") {
      const platform = platformBrand(value);
      if (platform) return platform;
    }
  }
  return { key: kind, Icon: fallbackIcons[kind] };
}

const agentNameAliases: Record<string, string> = {
  claude: "Claude",
  "claude-code": "Claude Code",
  claudecode: "Claude Code",
  codex: "Codex",
  "gemini-cli": "Gemini CLI",
  geminicli: "Gemini CLI",
  cursor: "Cursor",
  "kimi-cli": "Kimi CLI",
  kimicli: "Kimi CLI",
  openclaw: "OpenClaw",
  opencode: "OpenCode",
  "hermes-agent": "Hermes Agent",
  hermesagent: "Hermes Agent",
  "t3-code": "T3 Code",
  t3code: "T3 Code",
};

const initialismWords = new Set(["api", "cli", "ide", "ai", "sdk", "llm"]);

export function formatAgentName(name: string, id?: string): string {
  const original = name.trim() || id?.trim() || "Agent";
  const aliasKey = normalize(original).replace(/ /g, "-");
  const alias = Object.hasOwn(agentNameAliases, aliasKey) ? agentNameAliases[aliasKey] : undefined;
  if (alias) return alias;
  return original
    .split(/([\s_-]+)/)
    .map((part) => {
      const lower = part.toLocaleLowerCase();
      if (initialismWords.has(lower)) return lower.toLocaleUpperCase();
      if (!part || /^[\s_-]+$/.test(part)) return part;
      return `${part.charAt(0).toLocaleUpperCase()}${part.slice(1)}`;
    })
    .join("");
}
