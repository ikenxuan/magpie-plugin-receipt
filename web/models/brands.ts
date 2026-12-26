import type { ComponentType } from "react";
import { createElement } from "react";
import { CubeIcon } from "@phosphor-icons/react/dist/csr/Cube";
import { RobotIcon } from "@phosphor-icons/react/dist/csr/Robot";
import {
  SiAlmalinux,
  SiAlpinelinux,
  SiAndroid,
  SiApple,
  SiArchlinux,
  SiBun,
  SiCentos,
  SiDebian,
  SiDeepin,
  SiDeno,
  SiFedora,
  SiFreebsd,
  SiGentoo,
  SiKalilinux,
  SiLinux,
  SiLinuxmint,
  SiManjaro,
  SiNixos,
  SiNodedotjs,
  SiOpensuse,
  SiPopos,
  SiRedhat,
  SiRockylinux,
  SiUbuntu,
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
import Alibaba from "@lobehub/icons/es/Alibaba/components/Mono.js";
import Anthropic from "@lobehub/icons/es/Anthropic/components/Mono.js";
import AntGroup from "@lobehub/icons/es/AntGroup/components/Mono.js";
import Arcee from "@lobehub/icons/es/Arcee/components/Mono.js";
import Cohere from "@lobehub/icons/es/Cohere/components/Mono.js";
import Google from "@lobehub/icons/es/Google/components/Mono.js";
import Inception from "@lobehub/icons/es/Inception/components/Mono.js";
import LongCat from "@lobehub/icons/es/LongCat/components/Mono.js";
import Nova from "@lobehub/icons/es/Nova/components/Mono.js";
import Perplexity from "@lobehub/icons/es/Perplexity/components/Mono.js";
import Poolside from "@lobehub/icons/es/Poolside/components/Mono.js";
import SenseNova from "@lobehub/icons/es/SenseNova/components/Mono.js";
import Stepfun from "@lobehub/icons/es/Stepfun/components/Mono.js";
import Tencent from "@lobehub/icons/es/Tencent/components/Mono.js";
import Upstage from "@lobehub/icons/es/Upstage/components/Mono.js";
import Volcengine from "@lobehub/icons/es/Volcengine/components/Mono.js";
import Hunyuan from "@lobehub/icons/es/Hunyuan/components/Mono.js";
import Moonshot from "@lobehub/icons/es/Moonshot/components/Mono.js";
import Morph from "@lobehub/icons/es/Morph/components/Mono.js";
import Sakana from "@lobehub/icons/es/Sakana/components/Mono.js";
import XAI from "@lobehub/icons/es/XAI/components/Mono.js";
import XiaomiMiMo from "@lobehub/icons/es/XiaomiMiMo/components/Mono.js";
import ZAI from "@lobehub/icons/es/ZAI/components/Mono.js";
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
import WindowsColor from "@lobehub/icons/es/Microsoft/components/Color.js";
import DeepSeekColor from "@lobehub/icons/es/DeepSeek/components/Color.js";
import ClaudeColor from "@lobehub/icons/es/Claude/components/Color.js";
import ClaudeCodeColor from "@lobehub/icons/es/ClaudeCode/components/Color.js";
import CodexColor from "@lobehub/icons/es/Codex/components/Color.js";
import GeminiColor from "@lobehub/icons/es/Gemini/components/Color.js";
import GeminiCLIColor from "@lobehub/icons/es/GeminiCLI/components/Color.js";
import KimiColor from "@lobehub/icons/es/Kimi/components/Color.js";
import OpenClawColor from "@lobehub/icons/es/OpenClaw/components/Color.js";
import QwenColor from "@lobehub/icons/es/Qwen/components/Color.js";
import MinimaxColor from "@lobehub/icons/es/Minimax/components/Color.js";
import ZhipuColor from "@lobehub/icons/es/Zhipu/components/Color.js";
import ChatGLMColor from "@lobehub/icons/es/ChatGLM/components/Color.js";
import AlibabaColor from "@lobehub/icons/es/Alibaba/components/Color.js";
import AntGroupColor from "@lobehub/icons/es/AntGroup/components/Color.js";
import ArceeColor from "@lobehub/icons/es/Arcee/components/Color.js";
import CohereColor from "@lobehub/icons/es/Cohere/components/Color.js";
import GoogleColor from "@lobehub/icons/es/Google/components/Color.js";
import LongCatColor from "@lobehub/icons/es/LongCat/components/Color.js";
import NovaColor from "@lobehub/icons/es/Nova/components/Color.js";
import PerplexityColor from "@lobehub/icons/es/Perplexity/components/Color.js";
import PoolsideColor from "@lobehub/icons/es/Poolside/components/Color.js";
import SenseNovaColor from "@lobehub/icons/es/SenseNova/components/Color.js";
import TencentColor from "@lobehub/icons/es/Tencent/components/Color.js";
import UpstageColor from "@lobehub/icons/es/Upstage/components/Color.js";
import VolcengineColor from "@lobehub/icons/es/Volcengine/components/Color.js";
import HunyuanColor from "@lobehub/icons/es/Hunyuan/components/Color.js";
import MorphColor from "@lobehub/icons/es/Morph/components/Color.js";
import SakanaColor from "@lobehub/icons/es/Sakana/components/Color.js";
import MetaColor from "@lobehub/icons/es/Meta/components/Color.js";
import MistralColor from "@lobehub/icons/es/Mistral/components/Color.js";
import DoubaoColor from "@lobehub/icons/es/Doubao/components/Color.js";
import TraeColor from "@lobehub/icons/es/Trae/components/Color.js";
import AmpColor from "@lobehub/icons/es/Amp/components/Color.js";
import ZencoderColor from "@lobehub/icons/es/Zencoder/components/Color.js";
import CodeBuddyColor from "@lobehub/icons/es/CodeBuddy/components/Color.js";
import CodeGeeXColor from "@lobehub/icons/es/CodeGeeX/components/Color.js";
import CopilotColor from "@lobehub/icons/es/Copilot/components/Color.js";

export type BrandKind = "model" | "agent" | "provider";
export type BrandIcon = ComponentType<{ size?: number; fill?: string }>;
export type BrandResolution = { key: string; Icon: BrandIcon; ColorIcon?: BrandIcon };

const icons = {
  Windows,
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
  Alibaba,
  Anthropic,
  AntGroup,
  Arcee,
  Cohere,
  Google,
  Inception,
  LongCat,
  Nova,
  Perplexity,
  Poolside,
  SenseNova,
  Stepfun,
  Tencent,
  Upstage,
  Volcengine,
  Hunyuan,
  Moonshot,
  Morph,
  Sakana,
  XAI,
  XiaomiMiMo,
  ZAI,
} satisfies Record<string, BrandIcon>;

const fallbackIcons: Record<BrandKind, BrandIcon> = {
  model: ({ size, fill = "currentColor" }) =>
    createElement(CubeIcon, { size, fill, weight: "fill" }),
  agent: ({ size, fill = "currentColor" }) =>
    createElement(RobotIcon, { size, fill, weight: "fill" }),
  provider: ({ size, fill = "currentColor" }) =>
    createElement(CubeIcon, { size, fill, weight: "fill" }),
};

const colorIcons: Partial<Record<keyof typeof icons, BrandIcon>> = {
  Windows: WindowsColor,
  DeepSeek: DeepSeekColor,
  Claude: ClaudeColor,
  ClaudeCode: ClaudeCodeColor,
  Codex: CodexColor,
  Gemini: GeminiColor,
  GeminiCLI: GeminiCLIColor,
  Kimi: KimiColor,
  OpenClaw: OpenClawColor,
  Qwen: QwenColor,
  Minimax: MinimaxColor,
  Zhipu: ZhipuColor,
  ChatGLM: ChatGLMColor,
  Alibaba: AlibabaColor,
  AntGroup: AntGroupColor,
  Arcee: ArceeColor,
  Cohere: CohereColor,
  Google: GoogleColor,
  LongCat: LongCatColor,
  Nova: NovaColor,
  Perplexity: PerplexityColor,
  Poolside: PoolsideColor,
  SenseNova: SenseNovaColor,
  Tencent: TencentColor,
  Upstage: UpstageColor,
  Volcengine: VolcengineColor,
  Hunyuan: HunyuanColor,
  Morph: MorphColor,
  Sakana: SakanaColor,
  Llama: MetaColor,
  Mistral: MistralColor,
  Doubao: DoubaoColor,
  Trae: TraeColor,
  Amp: AmpColor,
  Zencoder: ZencoderColor,
  CodeBuddy: CodeBuddyColor,
  CodeGeeX: CodeGeeXColor,
  Copilot: CopilotColor,
};

const tintClasses: Partial<Record<keyof typeof icons, string>> = {
  OpenAI: "text-emerald-700 dark:text-emerald-400",
  Cursor: "text-violet-700 dark:text-violet-400",
  OpenCode: "text-orange-700 dark:text-orange-400",
  HermesAgent: "text-amber-700 dark:text-amber-400",
  Grok: "text-zinc-800 dark:text-zinc-200",
  Cline: "text-teal-700 dark:text-teal-400",
  KiloCode: "text-blue-700 dark:text-blue-400",
  RooCode: "text-rose-700 dark:text-rose-400",
  Windsurf: "text-sky-700 dark:text-sky-400",
  Goose: "text-amber-700 dark:text-amber-400",
};

const platforms: Array<[RegExp, BrandResolution]> = [
  [
    /^(?:(?:microsoft )?windows(?: nt| server)?|win(?:32|64|10|11))$/,
    { key: "Windows", Icon: Windows },
  ],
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
  const label = value
    .slice(value.lastIndexOf("的") + 1)
    .trim()
    .replaceAll("-", " ");
  const name = normalize(label);
  const unversioned = normalize(
    label.replace(/[_ /@]?v?\d+(?:\.\d+)*(?:\s+(?:lts|pro|home|enterprise))?$/i, ""),
  );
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
  return value
    .trim()
    .toLocaleLowerCase()
    .replace(/[\u2010-\u2015_./:@|]+/g, " ")
    .replace(/\s+/g, " ");
}

function candidates(value: string): string[] {
  const normalized = normalize(value);
  const parts = value
    .trim()
    .split(/[/:@|]+/)
    .map(normalize)
    .filter(Boolean);
  const finalPart = parts.at(-1);
  return [
    ...new Set([...(finalPart ? [finalPart] : []), ...(parts.length === 1 ? [normalized] : [])]),
  ];
}

function matches(candidate: string, alias: string): boolean {
  const normalizedCandidate = normalize(candidate);
  const normalizedAlias = normalize(alias);
  if (normalizedCandidate === normalizedAlias) return true;
  const suffix = normalizedCandidate.slice(normalizedAlias.length);
  return (
    normalizedCandidate.startsWith(normalizedAlias) &&
    (suffix.startsWith("-") || suffix.startsWith(" ") || /^\d/.test(suffix))
  );
}

function findBrand(kind: BrandKind, values: string[]): keyof typeof icons | undefined {
  const patterns =
    kind === "agent" ? agentPatterns : kind === "provider" ? providerPatterns : modelPatterns;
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

export function CatalogBrandIcon({ brand, size = 20 }: { brand: BrandResolution; size?: number }) {
  return createElement(
    colorIcons[brand.key as keyof typeof icons] ?? brand.ColorIcon ?? brand.Icon,
    { size },
  );
}

export function catalogBrandTint(brand: BrandResolution): string {
  return tintClasses[brand.key as keyof typeof icons] ?? "text-accent";
}

type CatalogKey = keyof typeof icons;

const catalogModelPatterns: Array<{ key: CatalogKey; aliases: string[] }> = [
  ...modelPatterns,
  { key: "DeepSeek", aliases: ["deep seek"] },
  { key: "OpenAI", aliases: ["open ai"] },
  { key: "Minimax", aliases: ["mini max"] },
  { key: "Arcee", aliases: ["arcee"] },
  { key: "Cohere", aliases: ["cohere", "command"] },
  { key: "Inception", aliases: ["inception", "mercury"] },
  { key: "LongCat", aliases: ["longcat", "long cat"] },
  { key: "Nova", aliases: ["nova"] },
  { key: "Perplexity", aliases: ["perplexity", "sonar"] },
  { key: "Poolside", aliases: ["poolside"] },
  { key: "SenseNova", aliases: ["sensenova", "sense nova", "sensechat", "sense chat"] },
  { key: "Stepfun", aliases: ["stepfun", "step fun"] },
  { key: "Hunyuan", aliases: ["hunyuan", "hun yuan"] },
  { key: "Upstage", aliases: ["upstage", "solar"] },
  { key: "Moonshot", aliases: ["moonshot", "moon shot"] },
  { key: "Morph", aliases: ["morph"] },
  { key: "Sakana", aliases: ["sakana"] },
  { key: "XiaomiMiMo", aliases: ["xiaomi", "mimo", "mi mo"] },
  { key: "ZAI", aliases: ["z ai", "zai"] },
];

const catalogIconKeys = new Map<string, CatalogKey>([
  ...Object.keys(icons).map((key) => [key.toLowerCase(), key as CatalogKey] as const),
  ["meta", "Llama"],
]);

const vendorIcons: Partial<Record<CatalogKey, CatalogKey>> = {
  Claude: "Anthropic",
  ClaudeCode: "Anthropic",
  Codex: "OpenAI",
  Gemini: "Google",
  GeminiCLI: "Google",
  Kimi: "Moonshot",
  Qwen: "Alibaba",
  Zhipu: "ZAI",
  ChatGLM: "ZAI",
  Grok: "XAI",
  Hunyuan: "Tencent",
  Doubao: "Volcengine",
};

const catalogVendorNames: Partial<Record<CatalogKey, string>> = {
  DeepSeek: "DeepSeek",
  Anthropic: "Anthropic",
  OpenAI: "OpenAI",
  Google: "Google",
  Cursor: "Cursor",
  Moonshot: "Moonshot AI",
  Alibaba: "Alibaba",
  AntGroup: "Bailing",
  Arcee: "Arcee",
  Cohere: "Cohere",
  Inception: "Inception",
  LongCat: "LongCat",
  Minimax: "MiniMax",
  ZAI: "Z.AI",
  XAI: "xAI",
  Llama: "Meta",
  Mistral: "Mistral",
  Nova: "Nova",
  Perplexity: "Perplexity",
  Poolside: "Poolside",
  Sakana: "Sakana AI",
  SenseNova: "SenseNova",
  Stepfun: "StepFun",
  Tencent: "Tencent",
  Upstage: "Upstage",
  Volcengine: "Volcengine",
  Morph: "Morph",
  XiaomiMiMo: "Xiaomi",
};

function catalogWords(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function catalogMatcher(patterns: typeof catalogModelPatterns) {
  const aliases = new Map<string, CatalogKey>();
  for (const pattern of patterns) {
    for (const alias of pattern.aliases) {
      const words = catalogWords(alias);
      if (!aliases.has(words)) aliases.set(words, pattern.key);
    }
  }
  const boundary = new RegExp(`(?:^| )(${[...aliases.keys()].join("|")})(?= |\\d|$)`);
  return (value: unknown): CatalogKey | undefined => {
    if (typeof value !== "string" || !value) return undefined;
    const finalPart = value.split(/[/:@|]+/).at(-1) || "";
    const direct = boundary.exec(catalogWords(finalPart));
    if (direct) return aliases.get(direct[1]);
    const folded = finalPart.replace(/([a-z])([A-Z])/g, "$1 $2");
    if (folded === finalPart) return undefined;
    const fuzzy = boundary.exec(catalogWords(folded));
    return fuzzy ? aliases.get(fuzzy[1]) : undefined;
  };
}

const matchModel = catalogMatcher(catalogModelPatterns);
const matchVendor = catalogMatcher([
  { key: "Alibaba", aliases: ["alibaba", "aliyun"] },
  { key: "AntGroup", aliases: ["antgroup", "ant group", "bailing"] },
  { key: "Tencent", aliases: ["tencent"] },
  { key: "Volcengine", aliases: ["volcengine", "volc engine"] },
  { key: "XAI", aliases: ["xai", "x ai", "spacexsi", "space xsi"] },
  ...providerPatterns,
  ...catalogModelPatterns,
]);

function iconHint(hint: unknown): CatalogKey | undefined {
  if (typeof hint !== "string" || !hint) return undefined;
  return catalogIconKeys.get(
    hint
      .trim()
      .replace(/\.(?:color|mono|combine|text|avatar)$/i, "")
      .replace(/[^\p{L}\p{N}]/gu, "")
      .toLowerCase(),
  );
}

export function resolveCatalogBrand(
  kind: "model" | "provider",
  id: string,
  model?: { vendor?: string; icon?: string; vendorInfo?: Record<string, unknown> } | null,
): BrandResolution {
  if (kind === "model") {
    const key = iconHint(model?.icon) ?? matchModel(id);
    if (key) return { key, Icon: icons[key], ColorIcon: colorIcons[key] };
  }
  const vendorHint = iconHint(model?.vendorInfo?.icon);
  const vendor =
    (vendorHint && !vendorIcons[vendorHint] ? vendorHint : undefined) ??
    matchVendor(model?.vendorInfo?.name) ??
    matchVendor(model?.vendor) ??
    vendorHint ??
    (kind === "provider" ? (matchVendor(id) ?? iconHint(model?.icon)) : undefined);
  if (!vendor) return { key: kind, Icon: fallbackIcons[kind] };
  const key = vendorIcons[vendor] ?? vendor;
  return { key, Icon: icons[key], ColorIcon: colorIcons[key] };
}

export function catalogVendorName(brand: BrandResolution): string {
  if (!Object.hasOwn(icons, brand.key)) return "";
  const key = brand.key as CatalogKey;
  return catalogVendorNames[vendorIcons[key] ?? key] ?? "";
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
