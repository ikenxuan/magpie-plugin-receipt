import { readFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { CONTENT_TYPES, fail } from "./http.ts";

export function bridgeAddress(value: string | null): URL | null {
  try {
    if (!value) return null;
    const url = new URL(value);
    if (!/^\/_magpie\/plugin\/[a-f0-9]{32}\/_magpie\/bridge\.js$/.test(url.pathname)) return null;
    const desktopOrigin =
      url.protocol === "wails:" && ["localhost", "wails.localhost"].includes(url.hostname);
    const browserOrigin = ["http:", "https:"].includes(url.protocol);
    if (!desktopOrigin && !browserOrigin) return null;
    url.search = "";
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

export async function servePage({
  request,
  response,
  url,
  localOrigin,
  session,
  pageDirectory,
  dataDirectory,
}: {
  request: IncomingMessage;
  response: ServerResponse;
  url: URL;
  localOrigin: string;
  session: string;
  pageDirectory: string;
  dataDirectory: string;
}): Promise<void> {
  if (request.method !== "GET" && request.method !== "HEAD") throw fail("不支持此请求方式。", 405);
  if (url.pathname === "/") {
    const bridge = bridgeAddress(url.searchParams.get("bridge"));
    if (!bridge) throw fail("请在 Magpie 侧边栏中打开费用小票。");
    const bridgeURL = bridge.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const html = (await readFile(path.join(pageDirectory, "app.html"), "utf8"))
      .replace("_magpie/bridge.js", bridgeURL)
      .replace("__RECEIPT_SESSION__", session);
    response.setHeader(
      "Content-Security-Policy",
      [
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
      ].join("; "),
    );
    response.writeHead(200, { "Content-Type": CONTENT_TYPES[".html"] });
    response.end(html);
    return;
  }

  const asset = /^\/assets\/fonts\/([a-f0-9]{64}\.(?:woff2?|ttf|otf))$/.exec(url.pathname)?.[1];
  const relative = decodeURIComponent(url.pathname).replace(/^\/+/, "");
  const root = asset ? dataDirectory : pageDirectory;
  const file = path.resolve(root, asset ? path.join("fonts", asset) : relative);
  if (!file.startsWith(`${path.resolve(root)}${path.sep}`)) throw fail("文件路径不可用。", 403);
  const type = CONTENT_TYPES[path.extname(file)];
  if (!type || file.endsWith(".html")) throw fail("文件不存在。", 404);
  const contents = await readFile(file);
  if (asset) response.setHeader("Access-Control-Allow-Origin", "*");
  const cacheControl = /\.(?:js|css)$/.test(file) ? "no-store" : "public, max-age=3600";
  response.writeHead(200, { "Content-Type": type, "Cache-Control": cacheControl });
  if (request.method === "HEAD") response.end();
  else response.end(contents);
}
