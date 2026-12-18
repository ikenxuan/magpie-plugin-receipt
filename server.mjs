import { createServer } from "node:http";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { watch } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pageDirectory = fileURLToPath(new URL("./page/", import.meta.url));
const ASSET_LIMIT = 24 * 1024 * 1024;
const TYPES = {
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

function fail(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

async function readBody(request, limit = ASSET_LIMIT) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > limit) throw fail("文件超过大小限制。", 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function checkSignature(bytes, extension) {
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
  if (!formats[extension]) throw fail("文件内容与所选格式不匹配。");
}

async function writeUnique(directory, name, extension, bytes) {
  await mkdir(directory, { recursive: true });
  for (let suffix = 0; ; suffix += 1) {
    const destination = path.join(directory, `${name}${suffix ? `-${suffix + 1}` : ""}.${extension}`);
    try {
      await writeFile(destination, bytes, { flag: "wx" });
      return destination;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
}

function bridgeAddress(value) {
  try {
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

export async function startReceiptServer({ directory, port = 46137, downloads = path.join(homedir(), "Downloads") }) {
  port = Number(port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw fail("无效的本地服务端口。");
  const dataDirectory = path.join(directory, "magpie-plugin-receipt");
  await mkdir(dataDirectory, { recursive: true });
  const session = randomBytes(32).toString("hex");
  const clients = new Set();
  let updateTimer;
  let watcher;

  const server = createServer(async (request, response) => {
    const localOrigin = `http://127.0.0.1:${server.address().port}`;
    const url = new URL(request.url, localOrigin);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Cache-Control", "no-store");
    const json = (value, status = 200) => {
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
        const supplied = String(request.headers["x-receipt-session"] || url.searchParams.get("session") || "");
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
          if (!["png", "jpeg", "webp", "svg"].includes(extension)) throw fail("不支持此导出格式。");
          const bytes = await readBody(request, 128 * 1024 * 1024);
          checkSignature(bytes, extension);
          const name = String(url.searchParams.get("name") || "magpie-receipt").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 100);
          const destination = await writeUnique(downloads, name, extension, bytes);
          json({ path: destination });
          return;
        }
        throw fail("接口不存在。", 404);
      }

      if (!["GET", "HEAD"].includes(request.method)) throw fail("不支持此请求方式。", 405);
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
          `connect-src 'self' ${localOrigin}`,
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
      response.writeHead(200, { "Content-Type": type, "Cache-Control": "public, max-age=3600" });
      response.end(request.method === "HEAD" ? undefined : contents);
    } catch (error) {
      if (!response.headersSent) json({ error: error.code === "ENOENT" ? "文件不存在。" : error.message }, error.status || (error.code === "ENOENT" ? 404 : 500));
      else response.end();
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  const heartbeat = setInterval(() => {
    for (const client of clients) client.write(": heartbeat\n\n");
  }, 20_000);
  try {
    watcher = watch(directory, (_event, filename) => {
      if (!filename || String(filename) !== "usage.jsonl" || updateTimer) return;
      updateTimer = setTimeout(() => {
        updateTimer = null;
        for (const client of clients) client.write("event: usage\ndata: {}\n\n");
      }, 250);
    });
    watcher.unref();
    watcher.on("error", () => {});
  } catch { /* The page also refreshes periodically when file watching is unavailable. */ }

  return {
    port: server.address().port,
    async close() {
      clearInterval(heartbeat);
      clearTimeout(updateTimer);
      watcher?.close();
      for (const client of clients) client.end();
      server.closeAllConnections();
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    },
  };
}
