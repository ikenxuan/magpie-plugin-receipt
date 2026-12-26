import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { watch } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type MetadataType = "prices" | "models" | "vendors";

export type MetadataPayload = {
  success: true;
  data: Record<string, unknown> | unknown[];
};

type ServiceError = Error & { code?: string; status?: number };

export type ReceiptServerOptions = {
  directory: string;
  pageDirectory?: string;
  port?: number;
  downloads?: string;
  metadataFetcher?: (type: MetadataType) => Promise<MetadataPayload>;
};

type UsageClient = ServerResponse<IncomingMessage>;

export type ReceiptServer = {
  port: number;
  close: () => Promise<void>;
};

const sourceDirectoryName = path.basename(path.dirname(fileURLToPath(import.meta.url)));
const sourcePageDirectory = fileURLToPath(new URL(sourceDirectoryName === "src" ? "../web/" : "./page/", import.meta.url));
const ASSET_LIMIT = 24 * 1024 * 1024;
const METADATA_ENDPOINTS = {
  prices: "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json",
  models: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/models.json",
  vendors: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/vendors.json",
};

const METADATA_TYPES: readonly MetadataType[] = ["prices", "models", "vendors"];
const METADATA_TIMEOUT_MS = 8_000;
const METADATA_RESPONSE_LIMIT = 8 * 1024 * 1024;
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

function fail(message: string, status = 400): ServiceError {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function serviceError(error: unknown): ServiceError {
  return error instanceof Error ? error as ServiceError : new Error(String(error));
}

function validateMetadata(type: MetadataType, payload: unknown): asserts payload is MetadataPayload {
  if (!isRecord(payload) || payload.success !== true) {
    throw fail("上游返回了无效的模型数据。", 502);
  }
  if (type === "prices") {
    if (!isRecord(payload.data) || !isRecord(payload.data.billing_expr)) {
      throw fail("价格表结构无效，缺少 billing_expr。", 502);
    }
    return;
  }
  const key = type === "models" ? "model_name" : "name";
  if (!Array.isArray(payload.data) || payload.data.some((item: unknown) => !isRecord(item) || typeof item[key] !== "string")) {
    throw fail(`${type === "models" ? "模型目录" : "供应商目录"}结构无效。`, 502);
  }
}

async function fetchMetadata(type: MetadataType): Promise<MetadataPayload> {
  const url = METADATA_ENDPOINTS[type];
  const signal = AbortSignal.timeout(METADATA_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, { redirect: "error", signal, headers: { Accept: "application/json" } });
  } catch (caught) {
    const error = serviceError(caught);
    if (error.name === "TimeoutError" || error.name === "AbortError") throw fail("模型数据接口请求超时，请稍后重试。", 504);
    throw fail("无法连接模型数据接口，请检查网络后重试。", 502);
  }
  if (!response.ok) throw fail(`模型数据接口返回 HTTP ${response.status}，请稍后重试。`, 502);
  const contentType = response.headers.get("content-type") || "";
  if (contentType && !/\bjson\b/i.test(contentType)) throw fail("模型数据接口未返回 JSON。", 502);
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > METADATA_RESPONSE_LIMIT) throw fail("模型数据响应超过大小限制。", 502);
  const chunks: Buffer[] = [];
  let responseBytes = 0;
  try {
    if (!response.body) throw fail("模型数据响应为空。", 502);
    const reader = response.body.getReader();
    for (;;) {
      const result = await reader.read();
      if (result.done) break;
      responseBytes += result.value.byteLength;
      if (responseBytes > METADATA_RESPONSE_LIMIT) {
        await reader.cancel();
        throw fail("模型数据响应超过大小限制。", 502);
      }
      chunks.push(Buffer.from(result.value));
    }
  } catch (caught) {
    const error = serviceError(caught);
    if (error.status) throw error;
    if (error?.name === "TimeoutError" || error?.name === "AbortError") throw fail("模型数据接口请求超时，请稍后重试。", 504);
    throw fail("读取模型数据响应失败，请稍后重试。", 502);
  }
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.concat(chunks, responseBytes).toString("utf8"));
  } catch {
    throw fail("模型数据接口返回了无效 JSON。", 502);
  }
  validateMetadata(type, payload);
  return payload;
}

async function readBody(request: import("node:http").IncomingMessage, limit = ASSET_LIMIT): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    length += bytes.length;
    if (length > limit) throw fail("文件超过大小限制。", 413);
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}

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
    throw fail("文件内容与所选格式不匹配。");
  }
}

async function writeUnique(directory: string, name: string, extension: string, bytes: Buffer): Promise<string> {
  await mkdir(directory, { recursive: true });
  for (let suffix = 0; ; suffix += 1) {
    const destination = path.join(directory, `${name}${suffix ? `-${suffix + 1}` : ""}.${extension}`);
    try {
      await writeFile(destination, bytes, { flag: "wx" });
      return destination;
    } catch (caught) {
      const error = serviceError(caught);
      if (error.code !== "EEXIST") throw error;
    }
  }
}

function bridgeAddress(value: string | null): URL | null {
  try {
    if (!value) return null;
    const url = new URL(value);
    if (!/^\/_magpie\/plugin\/[a-f0-9]{32}\/_magpie\/bridge\.js$/.test(url.pathname)) return null;
    const bridgeRoute = /\/_magpie\/plugin\/([a-f0-9]{32})\/_magpie\/bridge\.js$/.exec(url.pathname);
    const bridgeToken = bridgeRoute?.[1];
    const desktopOrigin = url.protocol === "wails:" && ["localhost", "wails.localhost"].includes(url.hostname);
    // Magpie's web reverse proxy strips its service path before forwarding
    // requests, so the bridge URL is the only page token visible in web mode.
    const browserOrigin = ["http:", "https:"].includes(url.protocol) && Boolean(bridgeToken);
    if (!desktopOrigin && !browserOrigin) return null;
    url.search = "";
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

export async function startReceiptServer({ directory, pageDirectory = sourcePageDirectory, port = 46137, downloads = path.join(homedir(), "Downloads"), metadataFetcher = fetchMetadata }: ReceiptServerOptions): Promise<ReceiptServer> {
  port = Number(port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw fail("无效的本地服务端口。");
  const dataDirectory = path.join(directory, "magpie-plugin-receipt");
  await mkdir(dataDirectory, { recursive: true });
  const session = randomBytes(32).toString("hex");
  const clients = new Set<UsageClient>();
  const metadataCache = new Map<MetadataType, { payload: MetadataPayload }>();
  const metadataPending = new Map<MetadataType, Promise<MetadataPayload>>();
  let updateTimer: ReturnType<typeof setTimeout> | undefined;
  let watcher: ReturnType<typeof watch> | undefined;
  let localPort = port;

  const server = createServer(async (request, response) => {
    const localOrigin = `http://127.0.0.1:${localPort}`;
    const url = new URL(request.url || "/", localOrigin);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Cache-Control", "no-store");
    const json = (value: unknown, status = 200): void => {
      response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify(value));
    };

    try {
      if (request.headers.host !== new URL(localOrigin).host) throw fail("无效的服务地址。", 403);
      if (request.headers.origin && request.headers.origin !== "null" && request.headers.origin !== localOrigin) {
        throw fail("请求来源不可用。", 403);
      }
      if (url.pathname !== "/") response.setHeader("Access-Control-Allow-Origin", "*");
      if (request.method === "OPTIONS") {
        response.writeHead(204, {
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, X-Receipt-Session",
        });
        response.end();
        return;
      }

      if (url.pathname.startsWith("/api/")) {
        const suppliedHeader = request.headers["x-receipt-session"];
        const supplied = Array.isArray(suppliedHeader) ? suppliedHeader[0] || "" : suppliedHeader || url.searchParams.get("session") || "";
        const suppliedBytes = Buffer.from(supplied);
        const sessionBytes = Buffer.from(session);
        if (suppliedBytes.length !== sessionBytes.length || !timingSafeEqual(suppliedBytes, sessionBytes)) {
          throw fail("页面会话已失效，请重新打开费用小票。", 403);
        }

        if (url.pathname === "/api/events" && request.method === "GET") {
          response.writeHead(200, { "Content-Type": "text/event-stream", Connection: "keep-alive", "X-Accel-Buffering": "no" });
          response.write("event: ready\ndata: {}\n\n");
          clients.add(response);
          response.on("close", () => clients.delete(response));
          return;
        }
        const metadataTypeValue = /^\/api\/metadata\/(prices|models|vendors)$/.exec(url.pathname)?.[1];
        const metadataType = METADATA_TYPES.find((type) => type === metadataTypeValue);
        if (metadataType && request.method === "GET") {
          const forceRefresh = url.searchParams.get("refresh") === "1";
          const cached = metadataCache.get(metadataType);
          if (cached && !forceRefresh) {
            json(cached.payload);
            return;
          }
          let pending = metadataPending.get(metadataType);
          if (!pending || forceRefresh) {
            pending = metadataFetcher(metadataType).then((payload) => {
              validateMetadata(metadataType, payload);
              metadataCache.set(metadataType, { payload });
              return payload;
            }).finally(() => {
              if (metadataPending.get(metadataType) === pending) metadataPending.delete(metadataType);
            });
            metadataPending.set(metadataType, pending);
          }
          json(await pending);
          return;
        }
        if (["/api/fonts", "/api/backgrounds"].includes(url.pathname) && request.method === "POST") {
          const isFont = url.pathname === "/api/fonts";
          const name = String(url.searchParams.get("name") || "").slice(0, 160);
          const extension = path.extname(name).slice(1).toLowerCase().replace("jpg", "jpeg");
          const allowed = isFont ? ["woff2", "woff", "ttf", "otf"] : ["png", "jpeg", "webp"];
          if (!allowed.includes(extension)) throw fail("不支持此文件格式。");
          const bytes = await readBody(request, isFont ? 16 * 1024 * 1024 : ASSET_LIMIT);
          if (!bytes.length) throw fail("请选择有效文件。", 400);
          checkSignature(bytes, extension);
          const id = `${createHash("sha256").update(bytes).digest("hex")}.${extension}`;
          const folder = isFont ? "fonts" : "backgrounds";
          await mkdir(path.join(dataDirectory, folder), { recursive: true });
          await writeFile(path.join(dataDirectory, folder, id), bytes);
          json({ id, name, type: TYPES[`.${extension}`], size: bytes.length });
          return;
        }
        if (url.pathname === "/api/exports" && request.method === "POST") {
          const extension = url.searchParams.get("format");
          if (!extension || !["png", "jpeg", "webp", "svg"].includes(extension)) throw fail("不支持此导出格式。");
          const bytes = await readBody(request, 128 * 1024 * 1024);
          checkSignature(bytes, extension);
          const name = String(url.searchParams.get("name") || "magpie-receipt").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 100);
          const destination = await writeUnique(downloads, name, extension, bytes);
          json({ path: destination });
          return;
        }
        throw fail("接口不存在。", 404);
      }

      if (request.method !== "GET" && request.method !== "HEAD") throw fail("不支持此请求方式。", 405);
      if (url.pathname === "/") {
        const bridge = bridgeAddress(url.searchParams.get("bridge"));
        if (!bridge) throw fail("请在 Magpie 侧边栏中打开费用小票。");
        const bridgeURL = bridge.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
        const html = (await readFile(path.join(pageDirectory, "app.html"), "utf8"))
          .replace("_magpie/bridge.js", bridgeURL)
          .replace("__RECEIPT_SESSION__", session);
        response.setHeader("Content-Security-Policy", [
          "default-src 'none'",
          `script-src 'self' ${localOrigin} ${bridge.href}`,
          `style-src 'self' ${localOrigin} 'unsafe-inline'`,
          `font-src 'self' ${localOrigin} data:`,
          `img-src 'self' ${localOrigin} data: blob:`,
          "frame-src blob:",
          `connect-src 'self' ${localOrigin} https:`,
          "base-uri 'none'",
          "form-action 'none'",
          "object-src 'none'",
        ].join("; "));
        response.writeHead(200, { "Content-Type": TYPES[".html"] });
        response.end(html);
        return;
      }

      const asset = /^\/assets\/(fonts|backgrounds)\/([a-f0-9]{64}\.(?:woff2?|ttf|otf|png|jpeg|webp))$/.exec(url.pathname);
      const relative = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      const root = asset ? dataDirectory : pageDirectory;
      const file = path.resolve(root, asset ? `${asset[1]}/${asset[2]}` : relative);
      if (!file.startsWith(`${path.resolve(root)}${path.sep}`)) throw fail("文件路径不可用。", 403);
      const type = TYPES[path.extname(file)];
      if (!type || file.endsWith(".html")) throw fail("文件不存在。", 404);
      const contents = await readFile(file);
      if (asset) response.setHeader("Access-Control-Allow-Origin", "*");
      const cacheControl = /\.(?:js|css)$/.test(file) ? "no-store" : "public, max-age=3600";
      response.writeHead(200, { "Content-Type": type, "Cache-Control": cacheControl });
      if (request.method === "HEAD") response.end();
      else response.end(contents);
    } catch (caught) {
      const error = serviceError(caught);
      if (!response.headersSent) json({ error: error.code === "ENOENT" ? "文件不存在。" : error.message }, error.status || (error.code === "ENOENT" ? 404 : 500));
      else response.end();
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.once("listening", resolve);
    server.listen({ port, host: "127.0.0.1" });
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Local service address is not available.");
  localPort = address.port;
  const heartbeat = setInterval(() => {
    for (const client of clients) client.write(": heartbeat\n\n");
  }, 20_000);
  try {
    watcher = watch(directory, (_event, filename) => {
      if (!filename || String(filename) !== "usage.jsonl" || updateTimer) return;
      updateTimer = setTimeout(() => {
        updateTimer = undefined;
        for (const client of clients) client.write("event: usage\ndata: {}\n\n");
      }, 250);
    });
    watcher.unref();
    watcher.on("error", () => {});
  } catch { /* The page also refreshes periodically when file watching is unavailable. */ }

  return {
    port: localPort,
    async close() {
      clearInterval(heartbeat);
      if (updateTimer) clearTimeout(updateTimer);
      watcher?.close();
      for (const client of clients) client.end();
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    },
  };
}
