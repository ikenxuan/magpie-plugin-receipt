import assert from "node:assert/strict";
import test from "node:test";
import { createMetadataLoader } from "../src/server/metadata.ts";

test("metadata requests only read public BaseLLM catalogs without forwarding local data", async (context) => {
  const endpoints = {
    vendors: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/vendors.json",
    models: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/models.json",
    prices: "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json",
  };
  const requests: Request[] = [];
  context.mock.method(globalThis, "fetch", async (...args: Parameters<typeof fetch>) => {
    const request = new Request(...args);
    requests.push(request);
    const data = request.url === endpoints.prices ? { billing_expr: {} } : [];
    return Response.json({ success: true, data });
  });

  const load = createMetadataLoader();
  for (const [type, endpoint] of Object.entries(endpoints)) {
    await load(new URL(`http://127.0.0.1/api/metadata/${type}?refresh=1&session=local-only`));
    const request = requests.shift();
    assert.ok(request);
    assert.equal(request.url, endpoint);
    assert.equal(request.method, "GET");
    assert.equal(request.body, null);
    assert.equal(request.redirect, "error");
    assert.deepEqual(Object.fromEntries(request.headers), { accept: "application/json" });
  }
  assert.equal(requests.length, 0);
});
