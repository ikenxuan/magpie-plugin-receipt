import test from "node:test";
import assert from "node:assert/strict";
import { appendFile, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { startReceiptServer } from "../server.mjs";

const bridge = "wails://localhost/_magpie/plugin/0123456789abcdef0123456789abcdef/_magpie/bridge.js";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64");

async function service(t) {
  const directory = await mkdtemp(path.join(tmpdir(), "magpie-receipt-test-"));
  const downloads = path.join(directory, "downloads");
  const server = await startReceiptServer({ directory, downloads, port: 0 });
  const base = `http://127.0.0.1:${server.port}`;
  t.after(async () => {
    await server.close();
    assert.ok(path.resolve(directory).startsWith(`${path.resolve(tmpdir())}${path.sep}`));
    await rm(directory, { recursive: true, force: true });
  });
  const response = await fetch(`${base}/?bridge=${encodeURIComponent(bridge)}`);
  assert.equal(response.status, 200);
  const html = await response.text();
  const session = /name="receipt-session" content="([a-f0-9]{64})"/.exec(html)?.[1];
  assert.ok(session);
  return { base, directory, downloads, session, headers: { "X-Receipt-Session": session } };
}

test("page service serves bundled assets and accepts the Magpie web bridge", async (t) => {
  const { base } = await service(t);
  const webBridge = "https://magpie.example/_magpie/plugin/0123456789abcdef0123456789abcdef/_magpie/bridge.js";
  const web = await fetch(`${base}/?bridge=${encodeURIComponent(webBridge)}`);
  assert.equal(web.status, 200);
  assert.ok((await web.text()).includes(webBridge));
  const script = await fetch(`${base}/app.js`);
  assert.equal(script.status, 200);
  assert.match(script.headers.get("content-type"), /javascript/);
  assert.match(await script.text(), /Generated with npm run build/);
  assert.equal((await fetch(base)).status, 400);
  assert.equal((await fetch(`${base}/api/events`)).status, 403);
  assert.equal((await fetch(`${base}/style.css`, { headers: { Origin: "https://unrelated.example" } })).status, 403);
});

test("uploads validate signatures and retain fonts and backgrounds across service restarts", async (t) => {
  const { base, directory, headers } = await service(t);
  const font = await readFile(new URL("../page/fonts/ibmplexmono/IBMPlexMono-Regular.ttf", import.meta.url));
  for (const [endpoint, filename, bytes] of [["fonts", "custom.ttf", font], ["backgrounds", "paper.png", png]]) {
    const uploaded = await fetch(`${base}/api/${endpoint}?name=${filename}`, { method: "POST", headers, body: bytes });
    assert.equal(uploaded.status, 200);
    const asset = await uploaded.json();
    assert.match(asset.id, /^[a-f0-9]{64}./);
    const stored = await fetch(`${base}/assets/${endpoint}/${asset.id}`);
    assert.deepEqual(Buffer.from(await stored.arrayBuffer()), bytes);
    assert.deepEqual(await readFile(path.join(directory, "magpie-plugin-receipt", endpoint, asset.id)), bytes);
  }
  const invalid = await fetch(`${base}/api/fonts?name=invalid.ttf`, { method: "POST", headers, body: "invalid-font" });
  assert.equal(invalid.status, 400);
});

test("concurrent exports create complete, distinct files", async (t) => {
  const { base, downloads, headers } = await service(t);
  const responses = await Promise.all([1, 2, 3].map(() => fetch(`${base}/api/exports?format=png&name=receipt`, { method: "POST", headers, body: png })));
  for (const response of responses) assert.equal(response.status, 200);
  const files = await readdir(downloads);
  assert.deepEqual(files.sort(), ["receipt-2.png", "receipt-3.png", "receipt.png"]);
  for (const file of files) assert.deepEqual(await readFile(path.join(downloads, file)), png);
});

test("usage event stream observes gateway log appends and ignores plugin asset changes", { timeout: 5000 }, async (t) => {
  const { base, directory, session } = await service(t);
  const controller = new AbortController();
  t.after(() => controller.abort());
  const response = await fetch(`${base}/api/events?session=${session}`, { signal: controller.signal });
  assert.equal(response.status, 200);
  const reader = response.body.getReader();
  const ready = await reader.read();
  assert.match(Buffer.from(ready.value).toString(), /event: ready/);
  await writeFile(path.join(directory, "unrelated.json"), "{}");
  await appendFile(path.join(directory, "usage.jsonl"), '{"calls":1}\n');
  const event = await reader.read();
  assert.match(Buffer.from(event.value).toString(), /event: usage/);
  controller.abort();
});
