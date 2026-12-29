import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { appendFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { MetadataPayload, MetadataType, ReceiptServerOptions } from "../src/server.ts";
import { startReceiptServer as startSourceReceiptServer } from "../src/server.ts";

const artifactDirectory = fileURLToPath(new URL("../dist/", import.meta.url));
const builtServer = (await import(
  pathToFileURL(path.join(artifactDirectory, "server.mjs")).href
)) as typeof import("../src/server.ts");
const builtPlugin = (await import(
  pathToFileURL(path.join(artifactDirectory, "index.mjs")).href
)) as typeof import("../src/index.ts");

const bridge =
  "wails://localhost/_magpie/plugin/0123456789abcdef0123456789abcdef/_magpie/bridge.js";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==",
  "base64",
);

async function service(
  t: TestContext,
  options: Partial<ReceiptServerOptions> = {},
  startServer: typeof startSourceReceiptServer = startSourceReceiptServer,
) {
  const directory = await mkdtemp(path.join(tmpdir(), "magpie-receipt-test-"));
  const downloads = path.join(directory, "downloads");
  const server = await startServer({
    directory,
    downloads,
    port: 0,
    ...options,
  });
  const base = `http://127.0.0.1:${server.port}`;
  t.after(async () => {
    await server.close();
    assert.ok(path.resolve(directory).startsWith(`${path.resolve(tmpdir())}${path.sep}`));
    await rm(directory, { recursive: true, force: true });
  });
  const response = await fetch(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  assert.equal(response.status, 200);
  const policy = response.headers.get("content-security-policy") || "";
  assert.equal(policy.match(/connect-src[^;]*/)?.[0], `connect-src 'self' ${base}`);
  const html = await response.text();
  assert.ok(html.includes(`src="${bridge}"`));
  const session = /name="receipt-session" content="([a-f0-9]{64})"/.exec(html)?.[1];
  if (!session) throw new Error("Page response does not contain a receipt session.");
  return { base, directory, downloads, session, headers: { "X-Receipt-Session": session } };
}

test("page service serves bundled assets and accepts the Magpie web bridge", async (t) => {
  const { base } = await service(t, {}, builtServer.startReceiptServer);
  assert.equal(
    typeof builtPlugin.PageService,
    "function",
    "built Magpie package must expose PageService",
  );

  const startupHTML = await readFile(new URL("../dist/page/index.html", import.meta.url), "utf8");
  assert.match(startupHTML, /src="_magpie\/bridge\.js"/);
  assert.match(startupHTML, /src="bootstrap\.js"/);
  const bootstrap = await fetch(`${base}/bootstrap.js`);
  assert.equal(bootstrap.status, 200);
  assert.match(bootstrap.headers.get("content-type") || "", /javascript/);
  assert.match(await bootstrap.text(), /startup-message/);

  const webBridge =
    "https://magpie.example/_magpie/plugin/0123456789abcdef0123456789abcdef/_magpie/bridge.js";
  const web = await fetch(`${base}/?bridge=${encodeURIComponent(webBridge)}`);
  assert.equal(web.status, 200);
  const html = await web.text();
  assert.ok(html.includes(`src="${webBridge}"`));
  const resources = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)]
    .map((match) => match[1])
    .filter((resource) => resource !== webBridge);
  const stylesheet = resources.find((resource) => resource.endsWith(".css"));
  assert.ok(stylesheet, "missing compiled stylesheet");
  assert.ok(
    resources.some((resource) => resource.endsWith(".js")),
    "missing compiled page script",
  );
  for (const resource of new Set(resources)) {
    const url = new URL(resource, web.url);
    assert.equal(url.origin, base);
    const response = await fetch(url, { redirect: "error" });
    assert.equal(response.status, 200, `missing page asset ${resource}`);
    assert.match(
      response.headers.get("content-type") || "",
      resource.endsWith(".css") ? /text\/css/ : /javascript/,
    );
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.ok((await response.text()).length > 0, `empty page asset ${resource}`);
  }

  assert.equal((await fetch(base)).status, 400);
  assert.equal((await fetch(`${base}/api/events`)).status, 403);
  assert.equal(
    (
      await fetch(new URL(stylesheet, web.url), {
        headers: { Origin: "https://unrelated.example" },
      })
    ).status,
    403,
  );
});

test("rolling usage returns only the last 24 hours of receipt totals", async (context) => {
  const totals = (calls: number) => ({
    calls,
    errors: 0,
    input: calls * 11,
    output: calls * 4,
    cache_read: calls * 3,
    cache_write: calls * 2,
    cache_unknown: calls,
    reasoning: calls * 2,
    cost: calls * 0.25,
    unpriced: 0,
  });
  const agents = [
    { id: "codex", name: "Codex", icon: "codex", ...totals(2) },
    { id: "claude-code", name: "Claude Code", icon: "claude", ...totals(1) },
  ];
  const provider = { id: "proxy", name: "Gateway", icon: "generic" };
  const time = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  const requests: URL[] = [];
  let period = "last:24h";
  const gateway = createServer((request, response) => {
    const url = new URL(request.url || "/", "http://127.0.0.1");
    requests.push(url);
    if (request.method !== "GET" || request.headers.authorization !== "Bearer test-key") {
      response.writeHead(403).end();
      return;
    }
    const selected = url.searchParams.get("agent");
    const matches = agents.filter((agent) => !selected || agent.id === selected);
    const sum = totals(matches.reduce((count, agent) => count + agent.calls, 0));
    const modelAt = matches.map(({ id, calls }) => ({
      id: `proxy/vendor/${id}`,
      name: `vendor/${id} · Gateway`,
      icon: provider.icon,
      ...totals(calls),
    }));
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(
      JSON.stringify({
        period,
        ...sum,
        bucket: "hour",
        series: [{ time: new Date(time).toISOString(), ...sum }],
        providers: [provider],
        by: { agent: agents, provider: [{ ...provider, ...sum }], modelAt },
        rows: [{ session: "private-session" }],
      }),
    );
  });
  await once(gateway.listen(0, "127.0.0.1"), "listening");
  context.after(() => gateway[Symbol.asyncDispose]());
  const address = gateway.address();
  assert.ok(address && typeof address !== "string");
  const { base, headers } = await service(context, {
    gateway: { address: `127.0.0.1:${address.port}`, key: "test-key" },
  });
  const endpoint = `${base}/api/usage/24h`;
  assert.equal((await fetch(endpoint)).status, 403);
  assert.equal(requests.length, 0);
  const started = Date.now();
  const response = await fetch(endpoint, { headers });
  assert.equal(response.status, 200);
  const usage = await response.json();
  assert.ok(usage.capturedAt >= started && usage.capturedAt <= Date.now());
  assert.equal(usage.calls, 3);
  assert.equal(usage.cacheRead, 9);
  assert.equal(usage.cacheWrite, 6);
  assert.equal(usage.cacheUnknown, 3);
  assert.deepEqual(usage.hours, [{ time, calls: 3, cost: 0.75, tokens: 60 }]);
  assert.equal(usage.agents.length, 2);
  const [first, second] = usage.agents;
  assert.equal(first.id, "codex");
  assert.equal(first.models.length, 1);
  assert.equal(first.models[0].model, "vendor/codex");
  assert.equal(first.models[0].provider, provider.id);
  assert.equal(first.models[0].providerName, provider.name);
  assert.equal(first.models[0].icon, provider.icon);
  assert.equal(first.models[0].cost, 0.5);
  assert.equal(second.models[0].model, "vendor/claude-code");
  assert.doesNotMatch(JSON.stringify(usage), /private-session|"rows"|test-key/);
  for (const url of requests) {
    assert.equal(url.pathname, "/v1/magpie/usage/requests");
    assert.equal(url.searchParams.get("period"), "last:24h");
    assert.equal(url.searchParams.get("limit"), "1");
  }
  assert.deepEqual(requests.map((url) => url.searchParams.get("agent") || "").sort(), [
    "",
    "claude-code",
    "codex",
  ]);
  period = "30d";
  assert.equal((await fetch(endpoint, { headers })).status, 502);
});

test("metadata API validates sessions, caches catalogs and refreshes on demand", async (t: TestContext) => {
  const calls: MetadataType[] = [];
  const payloads: Record<MetadataType, MetadataPayload> = {
    vendors: {
      success: true,
      data: [{ name: "DeepSeek", description: "", icon: "DeepSeek.Color", status: 1 }],
    },
    models: { success: true, data: [{ model_name: "deepseek-flash", vendor_name: "DeepSeek" }] },
    prices: { success: true, data: { billing_expr: { "deepseek-flash": "p * 0.3 + c * 1.2" } } },
  };
  const metadataFetcher = async (type: MetadataType): Promise<MetadataPayload> => {
    calls.push(type);
    return payloads[type];
  };
  const { base, session, headers } = await service(t, { metadataFetcher });
  assert.equal((await fetch(`${base}/api/metadata/vendors`)).status, 403);
  for (const type of Object.keys(payloads) as MetadataType[]) {
    const response = await fetch(`${base}/api/metadata/${type}`, { headers });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), payloads[type]);
  }
  assert.deepEqual(calls, ["vendors", "models", "prices"]);
  await fetch(`${base}/api/metadata/models`, { headers });
  assert.deepEqual(calls, ["vendors", "models", "prices"]);
  const refresh = await fetch(`${base}/api/metadata/models?refresh=1&session=${session}`);
  assert.equal(refresh.status, 200);
  assert.deepEqual(await refresh.json(), payloads.models);
  assert.deepEqual(calls, ["vendors", "models", "prices", "models"]);
});

test("metadata API reports upstream failures and preserves the previous successful cache", async (t: TestContext) => {
  let failNextRequest = false;
  const metadataFetcher = async (type: MetadataType): Promise<MetadataPayload> => {
    if (failNextRequest) throw Object.assign(new Error("模拟离线"), { status: 502 });
    return {
      success: true,
      data:
        type === "prices"
          ? { billing_expr: { model: "p * 0.1" } }
          : [{ model_name: "model", name: "vendor" }],
    };
  };
  const { base, headers } = await service(t, { metadataFetcher });
  const cachedResponse = await fetch(`${base}/api/metadata/prices`, { headers });
  assert.equal(cachedResponse.status, 200);
  const cached = await cachedResponse.json();
  failNextRequest = true;
  const failedRefresh = await fetch(`${base}/api/metadata/prices?refresh=1`, { headers });
  assert.equal(failedRefresh.status, 502);
  assert.match((await failedRefresh.json()).error, /模拟离线/);
  const afterFailure = await fetch(`${base}/api/metadata/prices`, { headers });
  assert.deepEqual(await afterFailure.json(), cached);
});

test("metadata API rejects invalid upstream JSON shape", async (t: TestContext) => {
  const { base, headers } = await service(t, {
    metadataFetcher: async () => ({ success: true, data: [] }),
  });
  const response = await fetch(`${base}/api/metadata/prices`, { headers });
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /billing_expr/);
});

test("font uploads work while removed background APIs preserve existing files", async (t: TestContext) => {
  const { base, directory, headers } = await service(t);
  const font = await readFile(
    new URL("../web/fonts/ibmplexmono/IBMPlexMono-Regular.ttf", import.meta.url),
  );
  const existingBackgroundDirectory = path.join(directory, "magpie-plugin-receipt", "backgrounds");
  await mkdir(existingBackgroundDirectory, { recursive: true });
  const existingBackgroundName = `${"a".repeat(64)}.png`;
  const existingBackgroundPath = path.join(existingBackgroundDirectory, existingBackgroundName);
  await writeFile(existingBackgroundPath, png);

  const uploaded = await fetch(`${base}/api/fonts?name=custom.ttf`, {
    method: "POST",
    headers,
    body: Buffer.from(font),
  });
  assert.equal(uploaded.status, 200);
  const asset = await uploaded.json();
  assert.match(asset.id, /^[a-f0-9]{64}\.ttf$/);
  const stored = await fetch(`${base}/assets/fonts/${asset.id}`);
  assert.deepEqual(Buffer.from(await stored.arrayBuffer()), font);
  assert.deepEqual(
    await readFile(path.join(directory, "magpie-plugin-receipt", "fonts", asset.id)),
    font,
  );

  const removedUpload = await fetch(`${base}/api/backgrounds?name=paper.png`, {
    method: "POST",
    headers,
    body: png,
  });
  assert.equal(removedUpload.status, 404);
  const removedAsset = await fetch(`${base}/assets/backgrounds/${existingBackgroundName}`);
  assert.equal(removedAsset.status, 404);
  assert.deepEqual(
    await readFile(existingBackgroundPath),
    png,
    "legacy background data should remain untouched",
  );
  assert.deepEqual(await readdir(existingBackgroundDirectory), [existingBackgroundName]);

  const invalid = await fetch(`${base}/api/fonts?name=invalid.ttf`, {
    method: "POST",
    headers,
    body: "invalid-font",
  });
  assert.equal(invalid.status, 400);
});

test("image exports retain PNG JPEG WebP and SVG signature checks", async (t: TestContext) => {
  const { base, headers } = await service(t);
  const formats: Array<[string, Uint8Array]> = [
    ["png", png],
    ["jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0xd9])],
    ["webp", new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])],
    ["svg", new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')],
  ];
  for (const [format, bytes] of formats) {
    const response = await fetch(`${base}/api/exports?format=${format}&name=signature`, {
      method: "POST",
      headers,
      body: Buffer.from(bytes),
    });
    assert.equal(response.status, 200, `${format} export should pass its signature check`);
    const result = await response.json();
    assert.deepEqual(await readFile(result.path), Buffer.from(bytes));
  }
  const invalid = await fetch(`${base}/api/exports?format=webp&name=invalid`, {
    method: "POST",
    headers,
    body: png,
  });
  assert.equal(invalid.status, 400, "image bytes must match the selected export format");
});

test("concurrent PNG exports create complete, distinct files", async (t: TestContext) => {
  const { base, downloads, headers } = await service(t);
  const responses = await Promise.all(
    [1, 2, 3].map(() =>
      fetch(`${base}/api/exports?format=png&name=receipt`, {
        method: "POST",
        headers,
        body: new Uint8Array(png),
      }),
    ),
  );
  for (const response of responses) assert.equal(response.status, 200);
  const files = await readdir(downloads);
  assert.deepEqual(files.sort(), ["receipt-2.png", "receipt-3.png", "receipt.png"]);
  for (const file of files) assert.deepEqual(await readFile(path.join(downloads, file)), png);
});

test(
  "usage event stream observes gateway log appends and ignores plugin asset changes",
  { timeout: 5000 },
  async (t: TestContext) => {
    const { base, directory, session } = await service(t);
    const controller = new AbortController();
    t.after(() => controller.abort());
    const response = await fetch(`${base}/api/events?session=${session}`, {
      signal: controller.signal,
    });
    assert.equal(response.status, 200);
    assert.ok(response.body);
    const reader = response.body.getReader();
    const ready = await reader.read();
    assert.ok(ready.value);
    assert.match(Buffer.from(ready.value).toString(), /event: ready/);
    await writeFile(path.join(directory, "unrelated.json"), "{}");
    await appendFile(path.join(directory, "usage.jsonl"), '{"calls":1}\n');
    const event = await reader.read();
    assert.ok(event.value);
    assert.match(Buffer.from(event.value).toString(), /event: usage/);
    controller.abort();
  },
);
