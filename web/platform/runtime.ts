import type { DaySummary, ReceiptOptions, UsageSelection, UsageSummary } from "../domain/core.ts";
import { heatmapYearStart } from "../domain/heatmap.ts";
import { DAY_MS, getPeriodRange, HOUR_MS, receiptClock, shiftDate } from "../domain/period.ts";
import { summarizeDays, summarizeRollingUsage, summarizeUsage } from "../domain/usage.ts";

export type UsageRange = { from: string; date: string; tz: string };
export type UsageData = {
  today?: string;
  zone?: string;
  date?: string;
  from?: string;
  [key: string]: unknown;
};
type Bridge = {
  ready: Promise<unknown>;
  visible?: boolean;
  options: { get(): Promise<unknown>; set(options: ReceiptOptions): Promise<void> };
  read(capability: "usage:day", range: UsageRange): Promise<UsageData>;
  onVisibility(listener: (visible: boolean) => void): void;
  image?: {
    copy?(blob: Blob): Promise<unknown>;
    save?(blob: Blob, name: string): Promise<{ path?: string }>;
  };
};

const session = document.querySelector<HTMLMetaElement>('meta[name="receipt-session"]')?.content;
export const standalone = !import.meta.env.MAGPIE_PLUGIN && session === undefined;
const base = new URL(".", location.href);
export const endpoints = {
  vendors: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/vendors.json",
  models: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/models.json",
  prices: "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json",
};
export const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
export const asDataURL = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("资源未成功转换为数据 URL"));
    };
    reader.onerror = () => reject(new Error("无法读取资源"));
    reader.readAsDataURL(blob);
  });

export function dateInZone(zone: string): string {
  return receiptClock(zone).format(Date.now()).slice(0, 10);
}

export function sampleUsage(range: UsageRange): UsageData {
  const today = dateInZone(range.tz);
  const date = range.date || today;
  const from = range.from === "all" ? "2023-01-01" : range.from || date;
  const days: DaySummary[] = [];
  for (let timestamp = Date.parse(from); timestamp <= Date.parse(date); timestamp += DAY_MS) {
    const day = timestamp / DAY_MS;
    const calls = 8 + Math.floor(Math.abs(Math.sin(day * 0.17)) * 52);
    days.push({
      date: new Date(timestamp).toISOString().slice(0, 10),
      calls,
      tokens: calls * 3080,
      cost: calls * (0.007 + Math.abs(Math.sin(day * 0.07)) * 0.021),
    });
  }
  return { today, date, from, zone: range.tz, days, ...sampleTotals(days) };
}

function sampleRollingUsage(zone: string) {
  const capturedAt = Date.now();
  const hours = Array.from({ length: 24 }, (_, index) => {
    const time = capturedAt - DAY_MS + index * HOUR_MS;
    const calls = Math.round(2 + 2 * Math.sin(time / HOUR_MS));
    return { time, calls, tokens: calls * 3080, cost: calls * 0.018 };
  });
  return summarizeRollingUsage({ capturedAt, hours, ...sampleTotals(hours) }, zone);
}

function sampleTotals(points: { calls: number; cost: number }[]) {
  const calls = points.reduce((total, point) => total + point.calls, 0);
  const cost = points.reduce((total, point) => total + point.cost, 0);
  const usage = (count: number) => ({
    calls: count,
    cost: calls ? (cost * count) / calls : 0,
    input: count * 1800,
    output: count * 620,
    cacheRead: count * 470,
    cacheWrite: count * 190,
  });
  const first = Math.round(calls * 0.58);
  const second = Math.round(calls * 0.29);
  const third = calls - first - second;
  return {
    ...usage(calls),
    errors: Math.floor(calls * 0.018),
    agents: [
      {
        name: "Codex",
        ...usage(first + second),
        models: [
          { model: "deepseek-v4.1-flash", providerName: "DeepSeek", ...usage(first) },
          {
            model: "vendor/deepseek-v4.1-flash-free",
            providerName: "OpenRouter",
            ...usage(second),
          },
        ],
      },
      {
        name: "Claude Code",
        ...usage(third),
        models: [{ model: "claude-sonnet-4-5", providerName: "Anthropic", ...usage(third) }],
      },
    ],
  };
}

const webBridge: Bridge = {
  ready: Promise.resolve(),
  options: {
    get: async () => JSON.parse(localStorage.getItem("receipt-options") || "{}"),
    set: async (options) => localStorage.setItem("receipt-options", JSON.stringify(options)),
  },
  read: async (_capability, range) => sampleUsage(range),
  onVisibility: (listener) =>
    document.addEventListener("visibilitychange", () => listener(!document.hidden)),
};

export async function connect(): Promise<Bridge> {
  const bridge = standalone ? webBridge : (window as Window & { magpie?: Bridge }).magpie;
  if (!bridge || (!standalone && !session))
    throw new Error("未连接到 Magpie，请从插件侧边栏重新打开费用小票。");
  await bridge.ready;
  const bridgeBase = document.querySelector<HTMLStyleElement>('style[data-magpie="base"]');
  if (bridgeBase?.sheet) {
    for (let index = bridgeBase.sheet.cssRules.length - 1; index >= 0; index -= 1) {
      const rule = bridgeBase.sheet.cssRules[index];
      const declaration = rule instanceof CSSStyleRule ? rule.style : undefined;
      const selector = declaration ? (rule as CSSStyleRule).selectorText : "";
      const transparentHostSurface =
        /data-magpie-(?:wall|panel)/.test(selector) &&
        declaration?.getPropertyValue("background-color") === "transparent";
      if (!transparentHostSurface) bridgeBase.sheet.deleteRule(index);
    }
  }
  return bridge;
}

export function watchUsage(refresh: () => void) {
  if (standalone) return;
  const url = new URL("api/events", base);
  url.searchParams.set("session", session!);
  const events = new EventSource(url);
  events.addEventListener("usage", refresh);
  return () => events.close();
}

async function request(path: string, body?: Blob) {
  if (standalone) throw new Error("独立页面不能调用插件服务。");
  const response = await fetch(new URL(path, base), {
    method: body ? "POST" : "GET",
    body,
    headers: { "X-Receipt-Session": session! },
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) {
    const info = await response.json().catch(() => ({}));
    throw new Error(info.error || `本地服务请求失败（${response.status}）`);
  }
  return response.json();
}

export function createUsageReader(
  bridge: Bridge,
  selection: UsageSelection,
  zone: string,
  includeHistory: boolean,
) {
  let history: { end: string; days: DaySummary[] } | undefined;

  async function earlierDays(range: { from: string; date: string }, force: boolean) {
    if (!includeHistory || selection.period !== "month") return;
    if (!force && history?.end === range.date) return history.days;
    const from = heatmapYearStart(range.date);
    const date = shiftDate(range.from, -1);
    try {
      const usage = await bridge.read("usage:day", { from, date, tz: zone });
      const days = summarizeDays(usage.days).filter((day) => day.date >= from && day.date <= date);
      history = { end: range.date, days };
      return days;
    } catch {
      return history?.end === range.date ? history.days : [];
    }
  }

  return async (force = false): Promise<UsageSummary> => {
    const today = dateInZone(zone);
    const range = getPeriodRange(selection, today);
    if ("date" in range) {
      const [usage, earlier] = await Promise.all([
        bridge.read("usage:day", { ...range, tz: zone }),
        earlierDays(range, force),
      ]);
      const summary = summarizeUsage({
        ...usage,
        from: usage.from || range.from,
        date: usage.date || range.date || usage.today || today,
      });
      if (earlier) {
        const recent = summary.days.filter(({ date }) => date >= range.from && date <= range.date);
        summary.heatmapDays = [...earlier, ...recent];
      }
      return summary;
    }
    if (standalone) return sampleRollingUsage(zone);
    const [usage, { icons, currency, rate, zone: hostZone }] = await Promise.all([
      request(`api/usage/${range.period}`),
      bridge.read("usage:day", { from: shiftDate(today, -1), date: "", tz: zone }),
    ]);
    return summarizeRollingUsage({ ...usage, icons, currency, rate }, hostZone || zone);
  };
}

export async function getMetadata(type: keyof typeof endpoints, force: boolean): Promise<unknown> {
  if (!standalone) return request(`api/metadata/${type}${force ? "?refresh=1" : ""}`);
  const response = await fetch(endpoints[type], {
    signal: AbortSignal.timeout(10_000),
    cache: force ? "reload" : "default",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json();
  if (payload?.success === false) throw new Error("接口未返回有效数据");
  return payload;
}

type Folder = "fonts";
function assetUrl(id: string) {
  return new URL(`assets/fonts/${encodeURIComponent(id)}`, base).href;
}

export async function storeAsset(folder: Folder, file: File): Promise<string> {
  const extension = file.name.split(".").at(-1)?.toLowerCase() || "";
  const allowedExtensions: readonly string[] = ["woff2", "woff", "ttf", "otf"];
  if (!allowedExtensions.includes(extension)) throw new Error("不支持此文件格式");
  const limit = 16;
  if (!file.size || file.size > limit * 1024 * 1024) throw new Error(`文件为空或超过 ${limit} MiB`);
  if (!standalone)
    return (await request(`api/${folder}?name=${encodeURIComponent(file.name)}`, file)).id;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
  const id = `${Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("")}.${extension}`;
  const cache = await caches.open("receipt-assets");
  await cache.put(assetUrl(id), new Response(file));
  return id;
}

export async function readAsset(_folder: Folder, id: string): Promise<Blob> {
  const url = assetUrl(id);
  const response = standalone
    ? await (await caches.open("receipt-assets")).match(url)
    : await fetch(url);
  if (!response?.ok) throw new Error("无法读取已保存的资源，请重新上传");
  return response.blob();
}

export async function saveImage(blob: Blob, name: string, format: string): Promise<string> {
  if (standalone) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${name}.${format}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return link.download;
  }
  const bridge = await connect();
  const saved =
    format === "png" && blob.size <= 16 * 1024 * 1024 && bridge.image?.save
      ? await bridge.image.save(blob, name)
      : await request(`api/exports?format=${format}&name=${encodeURIComponent(name)}`, blob);
  return saved?.path || "";
}

export async function copyImageToBridge(blob: Blob): Promise<boolean> {
  if (standalone) return false;
  const bridge = await connect();
  if (!bridge.image?.copy) return false;
  await bridge.image.copy(blob);
  return true;
}
