import { RECEIPT_BASE_WIDTH, customFontFamily, fontMimeForAsset, type ReceiptOptions, type UsageSummary } from "../domain/core.ts";
import { asDataURL, readAsset, saveImage } from "../platform/runtime.ts";
import { builtinFaces } from "../platform/settings.ts";

type ExportFormat = "png" | "jpeg" | "webp" | "svg";
const MAX_IMAGE_SIDE = 16_384;
const MAX_IMAGE_PIXELS = 40_000_000;

function safeColor(color: string, fallback: string) {
  return /^#[a-f0-9]{6}$/i.test(color) ? color : fallback;
}

function copyComputedStyles(source: Element, target: Element) {
  const style = getComputedStyle(source);
  const element = target as HTMLElement;
  for (let index = 0; index < style.length; index += 1) {
    const property = style.item(index);
    element.style.setProperty(property, style.getPropertyValue(property));
  }
  if (source instanceof HTMLElement && !source.childElementCount && source.textContent?.trim() && style.whiteSpace === "normal") {
    const range = document.createRange();
    range.selectNodeContents(source);
    const fragments = [...range.getClientRects()];
    if (fragments.length && fragments.every((fragment) => fragment.top < fragments[0].bottom && fragment.bottom > fragments[0].top)) {
      element.style.whiteSpace = "nowrap";
    }
  }
  [...source.children].forEach((child, index) => {
    if (target.children[index]) copyComputedStyles(child, target.children[index]);
  });
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(new Error("无法读取导出字体"));
    reader.readAsDataURL(blob);
  });
}

async function embedFonts(source: HTMLElement, options: ReceiptOptions) {
  const usedFamilies = new Set(
    [source, ...source.querySelectorAll("*")]
      .flatMap((element) => [...getComputedStyle(element).fontFamily.matchAll(/"([^"]+)"|'([^']+)'|([^,]+)/g)])
      .map((match) => (match[1] || match[2] || match[3] || "").trim())
      .filter(Boolean),
  );
  const fonts = await Promise.all([
    ...builtinFaces.filter((font) => usedFamilies.has(font.family)).map(async (font) => {
      const response = await fetch(new URL(`fonts/${font.path}`, location.href), { credentials: "omit" });
      if (!response.ok) throw new Error(`无法读取内置字体：${font.path}`);
      return { family: font.family, path: font.path, weight: font.weight, style: font.style, data: await blobToBase64(await response.blob()) };
    }),
    ...options.customFonts.filter((font) => usedFamilies.has(customFontFamily(font.assetId))).map(async (font) => {
      const blob = await readAsset("fonts", font.assetId);
      return { family: customFontFamily(font.assetId), path: font.assetId, weight: "400", style: "normal", data: await blobToBase64(blob) };
    }),
  ]);
  return fonts.map(({ family, path, weight, style, data }) => {
    const mime = fontMimeForAsset(path) || "font/ttf";
    const format = mime === "font/woff2" ? "woff2" : mime === "font/woff" ? "woff" : mime === "font/otf" ? "opentype" : "truetype";
    return `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};src:url(data:${mime};base64,${data}) format("${format}")}`;
  }).join("");
}

async function renderReceiptSVG(options: ReceiptOptions, summary: UsageSummary | null) {
  const source = document.querySelector<HTMLElement>("#receipt");
  if (!source || !summary) throw new Error("当前没有可导出的账单");
  await document.fonts.ready;
  const embeddedFaces = await embedFonts(source, options);
  const clone = source.cloneNode(true) as HTMLElement;
  copyComputedStyles(source, clone);
  clone.lang = source.closest<HTMLElement>("[lang]")?.lang || document.documentElement.lang;
  clone.style.transform = "none";
  clone.style.width = `${RECEIPT_BASE_WIDTH}px`;
  clone.style.height = "auto";
  clone.style.margin = "0";
  clone.style.boxShadow = "none";
  clone.style.overflow = "hidden";
  clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
  const height = Math.max(1, Math.ceil(parseFloat(getComputedStyle(source).height) || source.scrollHeight));
  const paper = safeColor(options.paper, "#ffffff");
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${RECEIPT_BASE_WIDTH}" height="${height}" viewBox="0 0 ${RECEIPT_BASE_WIDTH} ${height}"><title>Magpie 费用小票</title><foreignObject x="0" y="0" width="${RECEIPT_BASE_WIDTH}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml" style="width:${RECEIPT_BASE_WIDTH}px;height:${height}px;overflow:hidden"><style>${embeddedFaces}</style>${new XMLSerializer().serializeToString(clone)}</div></foreignObject></svg>`;
  const name = `magpie-receipt-${summary.from || summary.date}-${summary.date}`.replace(/[^a-z0-9_-]+/gi, "-");
  return { width: RECEIPT_BASE_WIDTH, height, markup, paper, name };
}

async function renderImage(options: ReceiptOptions, summary: UsageSummary | null, fileFormat: ExportFormat, scale: number) {
  if (!Number.isInteger(scale) || scale < 1 || scale > 4) throw new Error("请选择 1× 至 4× 清晰度");
  const svg = await renderReceiptSVG(options, summary);
  const width = svg.width * scale;
  const height = svg.height * scale;
  if (fileFormat !== "svg" && (width > MAX_IMAGE_SIDE || height > MAX_IMAGE_SIDE || width * height > MAX_IMAGE_PIXELS)) throw new Error("图片尺寸超出浏览器绘图范围，请降低倍率或改用 SVG");
  const vector = new Blob([svg.markup], { type: "image/svg+xml;charset=utf-8" });
  if (fileFormat === "svg") return { blob: vector, name: svg.name };
  const image = new Image();
  const data = await asDataURL(vector);
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("无法渲染小票图片"));
    image.src = data;
  });
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: fileFormat !== "jpeg" });
  if (!context) throw new Error("浏览器无法建立图片绘制环境");
  if (fileFormat === "jpeg") {
    context.fillStyle = svg.paper;
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);
  const mime = fileFormat === "jpeg" ? "image/jpeg" : fileFormat === "webp" ? "image/webp" : "image/png";
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("浏览器无法生成图像")), mime, .94));
  if (blob.type !== mime) throw new Error(`${fileFormat.toUpperCase()} 编码当前不可用`);
  return { blob, name: svg.name };
}

export function createReceiptExporter(options: ReceiptOptions, summary: UsageSummary | null) {
  return {
    async renderPng(scale: number): Promise<Blob> {
      return (await renderImage(options, summary, "png", scale)).blob;
    },
    async exportImage(format: string, scale: number) {
      const { blob, name } = await renderImage(options, summary, format as ExportFormat, scale);
      return saveImage(blob, name, format);
    },
  };
}
