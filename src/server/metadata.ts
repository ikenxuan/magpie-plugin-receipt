import { fail, serviceError } from "./http.ts";

const METADATA_ENDPOINTS = {
  prices: "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json",
  models: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/models.json",
  vendors: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/vendors.json",
};
const METADATA_TIMEOUT_MS = 8_000;
const METADATA_RESPONSE_LIMIT = 8 * 1024 * 1024;

export type MetadataType = keyof typeof METADATA_ENDPOINTS;
export type MetadataPayload = {
  success: true;
  data: Record<string, unknown> | unknown[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateMetadata(
  type: MetadataType,
  payload: unknown,
): asserts payload is MetadataPayload {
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
  if (
    !Array.isArray(payload.data) ||
    payload.data.some((item: unknown) => !isRecord(item) || typeof item[key] !== "string")
  ) {
    throw fail(`${type === "models" ? "模型目录" : "供应商目录"}结构无效。`, 502);
  }
}

async function fetchMetadata(type: MetadataType): Promise<unknown> {
  const signal = AbortSignal.timeout(METADATA_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(METADATA_ENDPOINTS[type], {
      redirect: "error",
      signal,
      headers: { Accept: "application/json" },
    });
  } catch (caught) {
    const error = serviceError(caught);
    if (error.name === "TimeoutError" || error.name === "AbortError")
      throw fail("模型数据接口请求超时，请稍后重试。", 504);
    throw fail("无法连接模型数据接口，请检查网络后重试。", 502);
  }
  if (!response.ok) throw fail(`模型数据接口返回 HTTP ${response.status}，请稍后重试。`, 502);
  const contentType = response.headers.get("content-type") || "";
  if (contentType && !/\bjson\b/i.test(contentType)) throw fail("模型数据接口未返回 JSON。", 502);
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > METADATA_RESPONSE_LIMIT)
    throw fail("模型数据响应超过大小限制。", 502);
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
    if (error.name === "TimeoutError" || error.name === "AbortError")
      throw fail("模型数据接口请求超时，请稍后重试。", 504);
    throw fail("读取模型数据响应失败，请稍后重试。", 502);
  }
  try {
    return JSON.parse(Buffer.concat(chunks, responseBytes).toString("utf8"));
  } catch {
    throw fail("模型数据接口返回了无效 JSON。", 502);
  }
}

export function createMetadataLoader(fetcher = fetchMetadata) {
  const cache = new Map<MetadataType, MetadataPayload>();
  const pending = new Map<MetadataType, Promise<MetadataPayload>>();
  return async (url: URL): Promise<MetadataPayload> => {
    const type = (Object.keys(METADATA_ENDPOINTS) as MetadataType[]).find(
      (key) => url.pathname === `/api/metadata/${key}`,
    );
    if (!type) throw fail("接口不存在。", 404);
    if (url.searchParams.get("refresh") !== "1") {
      const existing = cache.get(type) ?? pending.get(type);
      if (existing) return existing;
    }
    const request = fetcher(type)
      .then((payload) => {
        validateMetadata(type, payload);
        cache.set(type, payload);
        return payload;
      })
      .finally(() => {
        if (pending.get(type) === request) pending.delete(type);
      });
    pending.set(type, request);
    return request;
  };
}
