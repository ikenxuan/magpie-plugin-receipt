import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { appendFile, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { MetadataPayload, MetadataType, ReceiptServerOptions } from "../server.ts";

const artifactDirectory = fileURLToPath(new URL("../dist/", import.meta.url));
const builtServer = await import(pathToFileURL(path.join(artifactDirectory, "server.mjs")).href) as typeof import("../server.ts");
const builtPlugin = await import(pathToFileURL(path.join(artifactDirectory, "index.mjs")).href) as typeof import("../index.ts");

const bridge = "wails://localhost/_magpie/plugin/0123456789abcdef0123456789abcdef/_magpie/bridge.js";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64");

async function service(t: TestContext, options: Partial<ReceiptServerOptions> = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), "magpie-receipt-test-"));
  const downloads = path.join(directory, "downloads");
  const server = await builtServer.startReceiptServer({
    directory,
    downloads,
    port: 0,
    pageDirectory: fileURLToPath(new URL("../dist/page/", import.meta.url)),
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
  assert.match(response.headers.get("content-security-policy") || "", /connect-src[^;]*https:/);
  const html = await response.text();
  const session = /name="receipt-session" content="([a-f0-9]{64})"/.exec(html)?.[1];
  if (!session) throw new Error("Page response does not contain a receipt session.");
  return { base, directory, downloads, session, headers: { "X-Receipt-Session": session } };
}

test("page service serves bundled assets and accepts the Magpie web bridge", async (t) => {
  const { base } = await service(t);
  assert.equal(typeof builtPlugin.PageService, "function", "built Magpie package must expose PageService");

  const startupHTML = await readFile(new URL("../dist/page/index.html", import.meta.url), "utf8");
  assert.match(startupHTML, /src="_magpie\/bridge\.js"/);
  assert.match(startupHTML, /src="bootstrap\.js"/);
  const bootstrap = await fetch(`${base}/bootstrap.js`);
  assert.equal(bootstrap.status, 200);
  assert.match(bootstrap.headers.get("content-type") || "", /javascript/);
  assert.match(await bootstrap.text(), /startup-message/);

  const webBridge = "https://magpie.example/_magpie/plugin/0123456789abcdef0123456789abcdef/_magpie/bridge.js";
  const web = await fetch(`${base}/?bridge=${encodeURIComponent(webBridge)}`);
  assert.equal(web.status, 200);
  assert.ok((await web.text()).includes(webBridge));
  const script = await fetch(`${base}/app.js`);
  assert.equal(script.status, 200);
  assert.match(script.headers.get("content-type") || "", /javascript/);
  const appCode = await script.text();
  assert.match(appCode, /Generated with npm run build/);
  assert.equal(script.headers.get("cache-control"), "no-store");
  const chunkPaths = [...appCode.matchAll(/from\s*["'](\.\/chunks\/[^"']+)["']/g)].map((match) => match[1]);
  assert.ok(chunkPaths.length > 0, "built app must reference split JavaScript chunks");
  for (const chunkPath of new Set(chunkPaths)) {
    const chunk = await fetch(new URL(chunkPath, `${base}/app.js`));
    assert.equal(chunk.status, 200, `missing built page chunk ${chunkPath}`);
    assert.match(chunk.headers.get("content-type") || "", /javascript/);
    assert.ok((await chunk.text()).length > 0, `built page chunk ${chunkPath} is empty`);
  }

  const styles = await fetch(`${base}/style.css`);
  assert.equal(styles.status, 200);
  assert.equal(styles.headers.get("cache-control"), "no-store");
  assert.match(await styles.text(), /@import\s*["']\.\/trend\.css["']/);
  const trend = await fetch(`${base}/trend.css`);
  assert.equal(trend.status, 200);
  assert.match(trend.headers.get("content-type") || "", /text\/css/);
  assert.match(await trend.text(), /\.trend-chart/);
  assert.equal((await fetch(base)).status, 400);
  assert.equal((await fetch(`${base}/api/events`)).status, 403);
  assert.equal((await fetch(`${base}/style.css`, { headers: { Origin: "https://unrelated.example" } })).status, 403);
});

test("metadata API validates sessions, caches catalogs and refreshes on demand", async (t: TestContext) => {
  const calls: MetadataType[] = [];
  const payloads: Record<MetadataType, MetadataPayload> = {
    vendors: { success: true, data: [{ name: "DeepSeek", description: "", icon: "DeepSeek.Color", status: 1 }] },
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
    return { success: true, data: type === "prices" ? { billing_expr: { model: "p * 0.1" } } : [{ model_name: "model", name: "vendor" }] };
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
  const { base, headers } = await service(t, { metadataFetcher: async () => ({ success: true, data: [] }) });
  const response = await fetch(`${base}/api/metadata/prices`, { headers });
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /billing_expr/);
});

test("uploads validate signatures and retain fonts and backgrounds across service restarts", async (t: TestContext) => {
  const { base, directory, headers } = await service(t);
  const font = await readFile(new URL("../page/fonts/ibmplexmono/IBMPlexMono-Regular.ttf", import.meta.url));
  const assets: Array<[string, string, Uint8Array]> = [
    ["fonts", "custom.ttf", new Uint8Array(font)],
    ["backgrounds", "paper.png", png],
  ];
  for (const [endpoint, filename, bytes] of assets) {
    const uploaded = await fetch(`${base}/api/${endpoint}?name=${filename}`, { method: "POST", headers, body: Buffer.from(bytes) });
    assert.equal(uploaded.status, 200);
    const asset = await uploaded.json();
    assert.match(asset.id, /^[a-f0-9]{64}./);
    const stored = await fetch(`${base}/assets/${endpoint}/${asset.id}`);
    assert.deepEqual(Buffer.from(await stored.arrayBuffer()), Buffer.from(bytes));
    assert.deepEqual(await readFile(path.join(directory, "magpie-plugin-receipt", endpoint, asset.id)), Buffer.from(bytes));
  }
  const invalid = await fetch(`${base}/api/fonts?name=invalid.ttf`, { method: "POST", headers, body: "invalid-font" });
  assert.equal(invalid.status, 400);
});

test("concurrent exports create complete, distinct files", async (t: TestContext) => {
  const { base, downloads, headers } = await service(t);
  const responses = await Promise.all([1, 2, 3].map(() => fetch(`${base}/api/exports?format=png&name=receipt`, { method: "POST", headers, body: new Uint8Array(png) })));
  for (const response of responses) assert.equal(response.status, 200);
  const files = await readdir(downloads);
  assert.deepEqual(files.sort(), ["receipt-2.png", "receipt-3.png", "receipt.png"]);
  for (const file of files) assert.deepEqual(await readFile(path.join(downloads, file)), png);
});

test("usage event stream observes gateway log appends and ignores plugin asset changes", { timeout: 5000 }, async (t: TestContext) => {
  const { base, directory, session } = await service(t);
  const controller = new AbortController();
  t.after(() => controller.abort());
  const response = await fetch(`${base}/api/events?session=${session}`, { signal: controller.signal });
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
});
