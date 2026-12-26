import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_OPTIONS, FONTS, customFontFamily, fontMimeForAsset, normalizeCustomFonts,
  normalizeExtensions, normalizeFontRegions, resolveFontId, resolveModules,
  type ModelMapping, type ReceiptOptions,
} from "./core.ts";
import { dataSources, receiptModules } from "./extensions.ts";
import { asDataURL, endpoints, readAsset, storeAsset, type connect } from "./runtime.ts";

export type Options = Required<ReceiptOptions>;
export type Update = (patch: Partial<Options>) => void;
export type Bridge = Awaited<ReturnType<typeof connect>>;
export const extensions = normalizeExtensions(dataSources, receiptModules);
export const message = (error: unknown) => error instanceof Error ? error.message : String(error);

function readMappings(saved: unknown): ModelMapping[] {
  if (!Array.isArray(saved)) return [];
  const mappings: ModelMapping[] = [];
  for (const mapping of saved) {
    if (typeof mapping?.name !== "string" || !mapping.name.trim() || !Array.isArray(mapping.ids)) continue;
    const ids = [...new Set<string>(mapping.ids.filter((id: unknown) => typeof id === "string")
      .flatMap((id: string) => id.split(/[\r\n,，]+/)).map((id: string) => id.trim()).filter(Boolean))];
    const priceModel = typeof mapping.priceModel === "string" ? mapping.priceModel.trim() : "";
    if (ids.length) mappings.push({ name: mapping.name.trim().slice(0, 80), ids, ...(priceModel ? { priceModel } : {}) });
  }
  return mappings.slice(0, 200);
}

export async function loadSettings(bridge: Bridge) {
  const saved = await bridge.options.get();
  const source = saved && typeof saved === "object" && !Array.isArray(saved) ? saved as Record<string, unknown> : {};
  const text = (value: unknown, fallback: string, limit = 40) => typeof value === "string" ? value.slice(0, limit) : fallback;
  const choice = (value: unknown, choices: string[]) => typeof value === "string" && choices.includes(value) ? value : choices[0];
  const color = (value: unknown, fallback: string) => typeof value === "string" && /^#[a-f0-9]{6}$/i.test(value) ? value : fallback;
  const backgroundId = text(source.backgroundId || source.customBackground, "", 80);
  let customFonts = normalizeCustomFonts(source.customFonts, { assetId: source.customFontId, name: source.customFont, fontId: source.fontId });
  let fontId = resolveFontId(source.fontId, customFonts);
  let migrated = false;
  let warning = "";
  if (typeof source.fontData === "string" && source.fontData && source.fontData.length <= 874_000 && typeof source.fontFormat === "string") {
    try {
      const extension = ["woff2", "woff", "ttf", "otf"].find((item) => fontMimeForAsset(`legacy.${item}`) === source.fontFormat);
      if (!extension) throw new Error("字体格式无效");
      const bytes = Uint8Array.from(atob(source.fontData), (character) => character.charCodeAt(0));
      const assetId = await storeAsset("fonts", new File([bytes], `legacy.${extension}`));
      customFonts = normalizeCustomFonts([...customFonts, { assetId, name: source.customFont || "旧版字体" }]);
      const font = customFonts.find((item) => item.assetId === assetId);
      if (font && source.fontId === "custom") fontId = font.id;
      migrated = !!font;
    } catch (error) { warning = `旧版字体迁移失败：${message(error)}`; }
  }
  const options: Options = {
    ...DEFAULT_OPTIONS, ...source,
    brand: text(source.brand, DEFAULT_OPTIONS.brand), receiptTitle: text(source.receiptTitle, ""), note: text(source.note, DEFAULT_OPTIONS.note, 100),
    modules: resolveModules(source.modules, extensions.modules).modules,
    currency: choice(source.currency, ["auto", "USD", "CNY"]),
    decimals: [2, 3, 4, 6].includes(Number(source.decimals)) ? Number(source.decimals) : 4,
    tokenFormat: choice(source.tokenFormat, ["grouped", "compact", "full"]),
    tokenUnit: choice(source.tokenUnit, ["auto", "tokens", "thousands", "millions", "billions"]),
    background: choice(source.background, ["paper", "solid", "transparent", "image"]),
    backgroundId: /^[a-f0-9]{64}\.(?:png|jpeg|webp)$/.test(backgroundId) ? backgroundId : "",
    backgroundFit: choice(source.backgroundFit, ["cover", "contain", "repeat"]),
    paper: color(source.paper, DEFAULT_OPTIONS.paper), ink: color(source.ink, DEFAULT_OPTIONS.ink), accent: color(source.accent, DEFAULT_OPTIONS.accent),
    barcodeHeight: Math.min(240, Math.max(64, Number(source.barcodeHeight) || DEFAULT_OPTIONS.barcodeHeight)),
    fontId, customFonts, fontRegions: normalizeFontRegions(source.fontRegions, customFonts.map((font) => font.id)),
    customFontId: customFonts[0]?.assetId || "", customFont: customFonts[0]?.name || "",
    priceConfigUrl: typeof source.priceConfigUrl === "string" && /^https:\/\//i.test(source.priceConfigUrl) ? source.priceConfigUrl : endpoints.prices,
    modelMappings: readMappings(source.modelMappings),
  };
  if (migrated) Object.assign(options, { fontData: "", fontFormat: "" });
  return { options, migrated, warning };
}

export function useSettings(bridge: Bridge, initial: Awaited<ReturnType<typeof loadSettings>>) {
  const [options, setOptions] = useState(initial.options);
  const [saveStatus, setSaveStatus] = useState("");
  const saved = useRef<Options | null>(initial.migrated ? null : initial.options);
  const pending = useRef(Promise.resolve());
  const lastWrite = useRef(0);
  useEffect(() => {
    if (options === saved.current) return;
    let active = true;
    let retry = 2000;
    setSaveStatus("正在保存设置…");
    const write = () => {
      pending.current = pending.current.then(async () => {
        if (!active) return;
        lastWrite.current = Date.now();
        try {
          await bridge.options.set(options);
          saved.current = options;
          if (active) setSaveStatus("设置已保存");
        } catch (error) {
          if (!active) return;
          setSaveStatus(`保存失败，将自动重试：${message(error)}`);
          timer = window.setTimeout(write, retry);
          retry = Math.min(30_000, retry * 2);
        }
      });
    };
    let timer = window.setTimeout(write, Math.max(300, lastWrite.current + 1100 - Date.now()));
    return () => { active = false; clearTimeout(timer); };
  }, [bridge, options]);
  const update: Update = (patch) => setOptions((previous) => ({ ...previous, ...patch }));
  return { options, update, saveStatus };
}

export const builtinFaces = FONTS.flatMap((font) => font.files.map((file) => ({ ...file, family: font.family })));
export function registerFonts() {
  for (const { family, path, style, weight } of builtinFaces) {
    document.fonts.add(new FontFace(family, `url("${new URL(`fonts/${path}`, location.href).href}")`, { style, weight, display: "swap" }));
  }
}

export function useAssets({ customFonts, backgroundId }: Options) {
  const [background, setBackground] = useState("");
  const [backgroundError, setBackgroundError] = useState("");
  const [fontError, setFontError] = useState("");
  useEffect(() => {
    let active = true;
    setBackground("");
    setBackgroundError("");
    if (backgroundId) readAsset("backgrounds", backgroundId).then(asDataURL).then((value) => {
      if (active) setBackground(value);
    }).catch((error) => { if (active) setBackgroundError(message(error)); });
    return () => { active = false; };
  }, [backgroundId]);
  useEffect(() => {
    let active = true;
    const faces: FontFace[] = [];
    setFontError("");
    for (const font of customFonts) {
      readAsset("fonts", font.assetId).then((blob) => blob.arrayBuffer()).then(async (bytes) => {
        const face = await new FontFace(customFontFamily(font.assetId), bytes).load();
        if (active) { faces.push(face); document.fonts.add(face); }
      }).catch((error) => { if (active) setFontError(`${font.name}：${message(error)}`); });
    }
    return () => { active = false; faces.forEach((face) => document.fonts.delete(face)); };
  }, [customFonts]);
  return { background, fontError, backgroundError };
}
