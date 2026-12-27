import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { watch } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
// src/server/http.ts
var CONTENT_TYPES = {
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
	".otf": "font/otf"
};
function fail(message, status = 400) {
	return Object.assign(new Error(message), { status });
}
function serviceError(error) {
	return error instanceof Error ? error : new Error(String(error));
}
function sendJson(response, value, status = 200) {
	response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
	response.end(JSON.stringify(value));
}
async function readBody(request, limit) {
	const chunks = [];
	let length = 0;
	for await (const chunk of request) {
		const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
		length += bytes.length;
		if (length > limit) throw fail("文件超过大小限制。", 413);
		chunks.push(bytes);
	}
	return Buffer.concat(chunks, length);
}
// src/server/metadata.ts
var METADATA_ENDPOINTS = {
	prices: "https://basellm.github.io/llm-metadata/api/newapi/ratio_config-v1-base.json",
	models: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/models.json",
	vendors: "https://basellm.github.io/llm-metadata/api/i18n/zh/newapi/vendors.json"
};
var METADATA_TIMEOUT_MS = 8e3;
var METADATA_RESPONSE_LIMIT = 8388608;
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validateMetadata(type, payload) {
	if (!isRecord(payload) || payload.success !== true) throw fail("上游返回了无效的模型数据。", 502);
	if (type === "prices") {
		if (!isRecord(payload.data) || !isRecord(payload.data.billing_expr)) throw fail("价格表结构无效，缺少 billing_expr。", 502);
		return;
	}
	const key = type === "models" ? "model_name" : "name";
	if (!Array.isArray(payload.data) || payload.data.some((item) => !isRecord(item) || typeof item[key] !== "string")) throw fail(`${type === "models" ? "模型目录" : "供应商目录"}结构无效。`, 502);
}
async function fetchMetadata(type) {
	const signal = AbortSignal.timeout(METADATA_TIMEOUT_MS);
	let response;
	try {
		response = await fetch(METADATA_ENDPOINTS[type], {
			redirect: "error",
			signal,
			headers: { Accept: "application/json" }
		});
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
	const chunks = [];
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
		if (error.name === "TimeoutError" || error.name === "AbortError") throw fail("模型数据接口请求超时，请稍后重试。", 504);
		throw fail("读取模型数据响应失败，请稍后重试。", 502);
	}
	try {
		return JSON.parse(Buffer.concat(chunks, responseBytes).toString("utf8"));
	} catch {
		throw fail("模型数据接口返回了无效 JSON。", 502);
	}
}
function createMetadataLoader(fetcher = fetchMetadata) {
	const cache = /* @__PURE__ */ new Map();
	const pending = /* @__PURE__ */ new Map();
	return async (url) => {
		const type = Object.keys(METADATA_ENDPOINTS).find((key) => url.pathname === `/api/metadata/${key}`);
		if (!type) throw fail("接口不存在。", 404);
		if (url.searchParams.get("refresh") !== "1") {
			const existing = cache.get(type) ?? pending.get(type);
			if (existing) return existing;
		}
		const request = fetcher(type).then((payload) => {
			validateMetadata(type, payload);
			cache.set(type, payload);
			return payload;
		}).finally(() => {
			if (pending.get(type) === request) pending.delete(type);
		});
		pending.set(type, request);
		return request;
	};
}
// src/server/assets.ts
var FONT_LIMIT = 16777216;
var EXPORT_LIMIT = 0x8000000;
var FONT_EXTENSIONS = [
	"woff2",
	"woff",
	"ttf",
	"otf"
];
var EXPORT_FORMATS = [
	"png",
	"jpeg",
	"webp",
	"svg"
];
function checkSignature(bytes, extension) {
	const tag = bytes.subarray(0, 4).toString("latin1");
	const formats = {
		woff2: tag === "wOF2",
		woff: tag === "wOFF",
		ttf: bytes.subarray(0, 4).equals(Buffer.from([
			0,
			1,
			0,
			0
		])),
		otf: tag === "OTTO",
		png: bytes.subarray(0, 8).equals(Buffer.from([
			137,
			80,
			78,
			71,
			13,
			10,
			26,
			10
		])),
		jpeg: bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
		webp: tag === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP",
		svg: /^\s*(?:<\?xml[^>]*>\s*)?<svg(?:\s|>)/i.test(bytes.toString("utf8", 0, 300))
	};
	if (!Object.hasOwn(formats, extension) || formats[extension] !== true) throw fail("文件内容与所选格式不匹配。", 400);
}
async function writeUnique(directory, name, extension, bytes) {
	await mkdir(directory, { recursive: true });
	for (let suffix = 0;; suffix += 1) {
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
async function storeFont(request, response, url, dataDirectory) {
	const name = String(url.searchParams.get("name") || "").slice(0, 160);
	const extension = path.extname(name).slice(1).toLowerCase();
	if (!FONT_EXTENSIONS.includes(extension)) throw fail("不支持此文件格式。");
	const bytes = await readBody(request, FONT_LIMIT);
	if (!bytes.length) throw fail("请选择有效文件。", 400);
	checkSignature(bytes, extension);
	const id = `${createHash("sha256").update(bytes).digest("hex")}.${extension}`;
	await mkdir(path.join(dataDirectory, "fonts"), { recursive: true });
	await writeFile(path.join(dataDirectory, "fonts", id), bytes);
	sendJson(response, {
		id,
		name,
		type: CONTENT_TYPES[`.${extension}`],
		size: bytes.length
	});
}
async function saveExport(request, response, url, downloads) {
	const format = url.searchParams.get("format");
	if (!format || !EXPORT_FORMATS.includes(format)) throw fail("不支持此导出格式。");
	const bytes = await readBody(request, EXPORT_LIMIT);
	checkSignature(bytes, format);
	sendJson(response, { path: await writeUnique(downloads, String(url.searchParams.get("name") || "magpie-receipt").replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 100), format, bytes) });
}
// web/domain/records.ts
function positive(value) {
	const number = Number(value);
	return Number.isFinite(number) ? Math.max(0, number) : 0;
}
function asRecord(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function text(value) {
	return typeof value === "string" ? value : "";
}
function records(value) {
	return Array.isArray(value) ? value.filter((item) => item !== null && typeof item === "object" && !Array.isArray(item)) : [];
}
// src/server/usage.ts
var PERIOD = "last:24h";
var MAX_AGENTS = 12;
function totals(row) {
	return {
		calls: positive(row.calls),
		errors: positive(row.errors),
		input: positive(row.input),
		output: positive(row.output),
		cacheRead: positive(row.cache_read),
		cacheWrite: positive(row.cache_write),
		cacheWrite1h: positive(row.cache_write_1h),
		cacheUnknown: positive(row.cache_unknown),
		reasoning: positive(row.reasoning),
		cost: positive(row.cost),
		unpriced: positive(row.unpriced)
	};
}
async function readLedger(gateway, signal, agent) {
	const url = new URL(`http://${gateway.address}/v1/magpie/usage/requests`);
	url.searchParams.set("period", PERIOD);
	url.searchParams.set("limit", "1");
	if (agent) url.searchParams.set("agent", agent);
	const response = await fetch(url, {
		signal,
		redirect: "error",
		headers: gateway.key ? { Authorization: `Bearer ${gateway.key}` } : {}
	}).catch(() => {
		throw fail("无法连接本机 Magpie 网关，请确认网关已启动。", 502);
	});
	if (!response.ok) throw fail(`读取近 24 小时用量失败（HTTP ${response.status}）。`, 502);
	const data = asRecord(await response.json().catch(() => null));
	if (data.period !== PERIOD || typeof data.calls !== "number" || data.bucket !== "hour") throw fail("当前 Magpie 网关不支持近 24 小时统计，请更新后重试。", 502);
	if (data.unread) throw fail("用量记录读取不完整，请稍后重试。", 502);
	return {
		...totals(data),
		by: asRecord(data.by),
		series: records(data.series)
	};
}
async function readRollingUsage(gateway) {
	if (!gateway?.address || !/^(?:127\.0\.0\.1|localhost|\[::1\]):\d{1,5}$/i.test(gateway.address)) throw fail("近 24 小时统计需要由 Magpie 提供本机网关地址。", 503);
	const signal = AbortSignal.timeout(12e3);
	const capturedAt = Date.now();
	const { by, series, ...summary } = await readLedger(gateway, signal);
	const providers = new Map(records(by.provider).map((row) => [text(row.id), text(row.name)]));
	const groups = records(by.agent);
	const readAgent = async (group) => {
		const id = text(group.id);
		const agent = {
			id,
			name: text(group.name),
			icon: text(group.icon),
			...totals(group)
		};
		let models = records(by.modelAt);
		if (groups.length > 1) {
			if (!id) return {
				...agent,
				models: []
			};
			const filtered = await readLedger(gateway, signal, id);
			if (filtered.calls !== agent.calls || Math.abs(filtered.cost - agent.cost) > 1e-8) return {
				...agent,
				models: []
			};
			models = records(filtered.by.modelAt);
		}
		return {
			...agent,
			models: models.map((row) => {
				const value = text(row.id);
				const separator = value.indexOf("/");
				const provider = separator < 0 ? "" : value.slice(0, separator);
				return {
					provider,
					providerName: providers.get(provider) || provider,
					model: value.slice(separator + 1),
					icon: text(row.icon),
					...totals(row)
				};
			})
		};
	};
	const agents = [];
	for (let index = 0; index < Math.min(groups.length, MAX_AGENTS); index += 2) agents.push(...await Promise.all(groups.slice(index, index + 2).map(readAgent)));
	const hours = series.map((point) => {
		const { calls, cost, input, output, cacheRead, cacheWrite } = totals(point);
		return {
			time: Date.parse(text(point.time)),
			calls,
			cost,
			tokens: input + output + cacheRead + cacheWrite
		};
	});
	return {
		...summary,
		capturedAt,
		agents,
		moreAgents: groups.length - agents.length,
		hours
	};
}
// src/server/api.ts
function createApiHandler({ dataDirectory, downloads, gateway, metadataFetcher }) {
	const loadMetadata = createMetadataLoader(metadataFetcher);
	return async ({ request, response, url }) => {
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
// src/server/page.ts
function bridgeAddress(value) {
	try {
		if (!value) return null;
		const url = new URL(value);
		if (!/^\/_magpie\/plugin\/[a-f0-9]{32}\/_magpie\/bridge\.js$/.test(url.pathname)) return null;
		const desktopOrigin = url.protocol === "wails:" && ["localhost", "wails.localhost"].includes(url.hostname);
		const browserOrigin = ["http:", "https:"].includes(url.protocol);
		if (!desktopOrigin && !browserOrigin) return null;
		url.search = "";
		url.hash = "";
		return url;
	} catch {
		return null;
	}
}
async function servePage({ request, response, url, localOrigin, session, pageDirectory, dataDirectory }) {
	if (request.method !== "GET" && request.method !== "HEAD") throw fail("不支持此请求方式。", 405);
	if (url.pathname === "/") {
		const bridge = bridgeAddress(url.searchParams.get("bridge"));
		if (!bridge) throw fail("请在 Magpie 侧边栏中打开费用小票。");
		const bridgeURL = bridge.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
		const html = (await readFile(path.join(pageDirectory, "app.html"), "utf8")).replace("_magpie/bridge.js", bridgeURL).replace("__RECEIPT_SESSION__", session);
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
			"object-src 'none'"
		].join("; "));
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
	response.writeHead(200, {
		"Content-Type": type,
		"Cache-Control": cacheControl
	});
	if (request.method === "HEAD") response.end();
	else response.end(contents);
}
// src/server.ts
var sourceDirectoryName = path.basename(path.dirname(fileURLToPath(import.meta.url)));
var sourcePageDirectory = fileURLToPath(new URL(sourceDirectoryName === "src" ? "../web/" : "./page/", import.meta.url));
async function startReceiptServer({ directory, pageDirectory = sourcePageDirectory, port = 46137, downloads = path.join(homedir(), "Downloads"), gateway, metadataFetcher }) {
	port = Number(port);
	if (!Number.isInteger(port) || port < 0 || port > 65535) throw fail("无效的本地服务端口。");
	const dataDirectory = path.join(directory, "magpie-plugin-receipt");
	await mkdir(dataDirectory, { recursive: true });
	const session = randomBytes(32).toString("hex");
	const clients = /* @__PURE__ */ new Set();
	let updateTimer;
	let watcher;
	let localPort = port;
	const apiHandler = createApiHandler({
		dataDirectory,
		downloads,
		gateway,
		metadataFetcher
	});
	const server = createServer(async (request, response) => {
		const localOrigin = `http://127.0.0.1:${localPort}`;
		const url = new URL(request.url || "/", localOrigin);
		response.setHeader("X-Content-Type-Options", "nosniff");
		response.setHeader("Referrer-Policy", "no-referrer");
		response.setHeader("Cache-Control", "no-store");
		try {
			if (request.headers.host !== new URL(localOrigin).host) throw fail("无效的服务地址。", 403);
			if (request.headers.origin && request.headers.origin !== "null" && request.headers.origin !== localOrigin) throw fail("请求来源不可用。", 403);
			if (url.pathname !== "/") response.setHeader("Access-Control-Allow-Origin", "*");
			if (request.method === "OPTIONS") {
				response.writeHead(204, {
					"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
					"Access-Control-Allow-Headers": "Content-Type, X-Receipt-Session"
				});
				response.end();
				return;
			}
			if (url.pathname.startsWith("/api/")) {
				const suppliedHeader = request.headers["x-receipt-session"];
				const supplied = Array.isArray(suppliedHeader) ? suppliedHeader[0] || "" : suppliedHeader || url.searchParams.get("session") || "";
				const suppliedBytes = Buffer.from(supplied);
				const sessionBytes = Buffer.from(session);
				if (suppliedBytes.length !== sessionBytes.length || !timingSafeEqual(suppliedBytes, sessionBytes)) throw fail("页面会话已失效，请重新打开费用小票。", 403);
				if (url.pathname === "/api/events" && request.method === "GET") {
					response.writeHead(200, {
						"Content-Type": "text/event-stream",
						Connection: "keep-alive",
						"X-Accel-Buffering": "no"
					});
					response.write("event: ready\ndata: {}\n\n");
					clients.add(response);
					response.on("close", () => clients.delete(response));
					return;
				}
				await apiHandler({
					request,
					response,
					url
				});
				return;
			}
			await servePage({
				request,
				response,
				url,
				localOrigin,
				session,
				pageDirectory,
				dataDirectory
			});
		} catch (caught) {
			const error = serviceError(caught);
			if (!response.headersSent) sendJson(response, { error: error.code === "ENOENT" ? "文件不存在。" : error.message }, error.status || (error.code === "ENOENT" ? 404 : 500));
			else response.end();
		}
	});
	await new Promise((resolve, reject) => {
		server.once("error", reject);
		server.once("listening", resolve);
		server.listen({
			port,
			host: "127.0.0.1"
		});
	});
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("Local service address is not available.");
	localPort = address.port;
	const heartbeat = setInterval(() => {
		for (const client of clients) client.write(": heartbeat\n\n");
	}, 2e4);
	try {
		watcher = watch(directory, (_event, filename) => {
			if (!filename || String(filename) !== "usage.jsonl" || updateTimer) return;
			updateTimer = setTimeout(() => {
				updateTimer = void 0;
				for (const client of clients) client.write("event: usage\ndata: {}\n\n");
			}, 250);
		});
		watcher.unref();
		watcher.on("error", () => {});
	} catch {}
	return {
		port: localPort,
		async close() {
			clearInterval(heartbeat);
			if (updateTimer) clearTimeout(updateTimer);
			watcher?.close();
			for (const client of clients) client.end();
			server.closeAllConnections();
			await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
		}
	};
}
export { startReceiptServer as t };
