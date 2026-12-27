import type { IncomingMessage, ServerResponse } from "node:http";
import { createMetadataLoader, type MetadataPayload, type MetadataType } from "./metadata.ts";
import { fail, sendJson } from "./http.ts";
import { saveExport, storeFont } from "./assets.ts";
import { readRollingUsage, type Gateway } from "./usage.ts";

export type ApiRequest = { request: IncomingMessage; response: ServerResponse; url: URL };

export function createApiHandler({
  dataDirectory,
  downloads,
  gateway,
  metadataFetcher,
}: {
  dataDirectory: string;
  downloads: string;
  gateway?: Gateway;
  metadataFetcher?: (type: MetadataType) => Promise<MetadataPayload>;
}) {
  const loadMetadata = createMetadataLoader(metadataFetcher);
  return async ({ request, response, url }: ApiRequest): Promise<void> => {
    if (url.pathname === "/api/usage/24h" && request.method === "GET") {
      sendJson(response, await readRollingUsage(gateway));
      return;
    }
    if (url.pathname.startsWith("/api/metadata/") && request.method === "GET") {
      sendJson(response, await loadMetadata(url));
      return;
    }
    if (url.pathname === "/api/fonts" && request.method === "POST") {
      await storeFont(request, response, url, dataDirectory);
      return;
    }
    if (url.pathname === "/api/exports" && request.method === "POST") {
      await saveExport(request, response, url, downloads);
      return;
    }
    throw fail("接口不存在。", 404);
  };
}
