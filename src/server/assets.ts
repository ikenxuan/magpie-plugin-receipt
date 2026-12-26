import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { CONTENT_TYPES, fail, readBody, sendJson, serviceError } from "./http.ts";

const FONT_LIMIT = 16 * 1024 * 1024;
const EXPORT_LIMIT = 128 * 1024 * 1024;
const FONT_EXTENSIONS: readonly FontExtension[] = ["woff2", "woff", "ttf", "otf"];
const EXPORT_FORMATS: readonly ImageExtension[] = ["png", "jpeg", "webp", "svg"];

type FontExtension = "woff2" | "woff" | "ttf" | "otf";
type ImageExtension = "png" | "jpeg" | "webp" | "svg";

function checkSignature(bytes: Buffer, extension: string): void {
  const tag = bytes.subarray(0, 4).toString("latin1");
  const formats = {
    woff2: tag === "wOF2",
    woff: tag === "wOFF",
    ttf: bytes.subarray(0, 4).equals(Buffer.from([0, 1, 0, 0])),
    otf: tag === "OTTO",
    png: bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    jpeg: bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
    webp: tag === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP",
    svg: /^\s*(?:<\?xml[^>]*>\s*)?<svg(?:\s|>)/i.test(bytes.toString("utf8", 0, 300)),
  };
  if (!Object.hasOwn(formats, extension) || formats[extension as keyof typeof formats] !== true) {
    throw fail("文件内容与所选格式不匹配。", 400);
  }
}

async function writeUnique(
  directory: string,
  name: string,
  extension: ImageExtension,
  bytes: Buffer,
): Promise<string> {
  await mkdir(directory, { recursive: true });
  for (let suffix = 0; ; suffix += 1) {
    const destination = path.join(
      directory,
      `${name}${suffix ? `-${suffix + 1}` : ""}.${extension}`,
    );
    try {
      await writeFile(destination, bytes, { flag: "wx" });
      return destination;
    } catch (caught) {
      const error = serviceError(caught);
      if (error.code !== "EEXIST") throw error;
    }
  }
}

export async function storeFont(
  request: IncomingMessage,
  response: ServerResponse,
  url: URL,
  dataDirectory: string,
): Promise<void> {
  const name = String(url.searchParams.get("name") || "").slice(0, 160);
  const extension = path.extname(name).slice(1).toLowerCase() as FontExtension;
  if (!FONT_EXTENSIONS.includes(extension)) throw fail("不支持此文件格式。");
  const bytes = await readBody(request, FONT_LIMIT);
  if (!bytes.length) throw fail("请选择有效文件。", 400);
  checkSignature(bytes, extension);
  const id = `${createHash("sha256").update(bytes).digest("hex")}.${extension}`;
  await mkdir(path.join(dataDirectory, "fonts"), { recursive: true });
  await writeFile(path.join(dataDirectory, "fonts", id), bytes);
  sendJson(response, { id, name, type: CONTENT_TYPES[`.${extension}`], size: bytes.length });
}

export async function saveExport(
  request: IncomingMessage,
  response: ServerResponse,
  url: URL,
  downloads: string,
): Promise<void> {
  const format = url.searchParams.get("format") as ImageExtension | null;
  if (!format || !EXPORT_FORMATS.includes(format)) throw fail("不支持此导出格式。");
  const bytes = await readBody(request, EXPORT_LIMIT);
  checkSignature(bytes, format);
  const name = String(url.searchParams.get("name") || "magpie-receipt")
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .slice(0, 100);
  const destination = await writeUnique(downloads, name, format, bytes);
  sendJson(response, { path: destination });
}
