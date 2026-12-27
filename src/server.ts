import { randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { watch } from "node:fs";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApiHandler } from "./server/api.ts";
import type { MetadataPayload, MetadataType } from "./server/metadata.ts";
import { fail, serviceError, sendJson } from "./server/http.ts";
import { servePage } from "./server/page.ts";
import type { Gateway } from "./server/usage.ts";

export type { MetadataPayload, MetadataType };

export type ReceiptServerOptions = {
  directory: string;
  pageDirectory?: string;
  port?: number;
  downloads?: string;
  gateway?: Gateway;
  metadataFetcher?: (type: MetadataType) => Promise<MetadataPayload>;
};

type UsageClient = ServerResponse<IncomingMessage>;

export type ReceiptServer = {
  port: number;
  close: () => Promise<void>;
};

const sourceDirectoryName = path.basename(path.dirname(fileURLToPath(import.meta.url)));
const sourcePageDirectory = fileURLToPath(
  new URL(sourceDirectoryName === "src" ? "../web/" : "./page/", import.meta.url),
);

export async function startReceiptServer({
  directory,
  pageDirectory = sourcePageDirectory,
  port = 46137,
  downloads = path.join(homedir(), "Downloads"),
  gateway,
  metadataFetcher,
}: ReceiptServerOptions): Promise<ReceiptServer> {
  port = Number(port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw fail("无效的本地服务端口。");
  const dataDirectory = path.join(directory, "magpie-plugin-receipt");
  await mkdir(dataDirectory, { recursive: true });
  const session = randomBytes(32).toString("hex");
  const clients = new Set<UsageClient>();
  let updateTimer: ReturnType<typeof setTimeout> | undefined;
  let watcher: ReturnType<typeof watch> | undefined;
  let localPort = port;
  const apiHandler = createApiHandler({ dataDirectory, downloads, gateway, metadataFetcher });

  const server = createServer(async (request, response) => {
    const localOrigin = `http://127.0.0.1:${localPort}`;
    const url = new URL(request.url || "/", localOrigin);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Cache-Control", "no-store");

    try {
      if (request.headers.host !== new URL(localOrigin).host) throw fail("无效的服务地址。", 403);
      if (
        request.headers.origin &&
        request.headers.origin !== "null" &&
        request.headers.origin !== localOrigin
      ) {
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
        const supplied = Array.isArray(suppliedHeader)
          ? suppliedHeader[0] || ""
          : suppliedHeader || url.searchParams.get("session") || "";
        const suppliedBytes = Buffer.from(supplied);
        const sessionBytes = Buffer.from(session);
        if (
          suppliedBytes.length !== sessionBytes.length ||
          !timingSafeEqual(suppliedBytes, sessionBytes)
        ) {
          throw fail("页面会话已失效，请重新打开费用小票。", 403);
        }
        if (url.pathname === "/api/events" && request.method === "GET") {
          response.writeHead(200, {
            "Content-Type": "text/event-stream",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no",
          });
          response.write("event: ready\ndata: {}\n\n");
          clients.add(response);
          response.on("close", () => clients.delete(response));
          return;
        }
        await apiHandler({ request, response, url });
        return;
      }

      await servePage({
        request,
        response,
        url,
        localOrigin,
        session,
        pageDirectory,
        dataDirectory,
      });
    } catch (caught) {
      const error = serviceError(caught);
      if (!response.headersSent)
        sendJson(
          response,
          { error: error.code === "ENOENT" ? "文件不存在。" : error.message },
          error.status || (error.code === "ENOENT" ? 404 : 500),
        );
      else response.end();
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.once("listening", resolve);
    server.listen({ port, host: "127.0.0.1" });
  });
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Local service address is not available.");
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
  } catch {
    /* The page also refreshes periodically when file watching is unavailable. */
  }

  return {
    port: localPort,
    async close() {
      clearInterval(heartbeat);
      if (updateTimer) clearTimeout(updateTimer);
      watcher?.close();
      for (const client of clients) client.end();
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}
