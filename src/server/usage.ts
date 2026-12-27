import { asRecord, positive, records, text, type UnknownRecord } from "../../web/domain/records.ts";
import { fail } from "./http.ts";

export type Gateway = { address?: string; key?: string };

const PERIOD = "last:24h";
const MAX_AGENTS = 12;

function totals(row: UnknownRecord) {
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
    unpriced: positive(row.unpriced),
  };
}

async function readLedger(gateway: Gateway, signal: AbortSignal, agent?: string) {
  const url = new URL(`http://${gateway.address}/v1/magpie/usage/requests`);
  url.searchParams.set("period", PERIOD);
  url.searchParams.set("limit", "1");
  if (agent) url.searchParams.set("agent", agent);
  const response = await fetch(url, {
    signal,
    redirect: "error",
    headers: gateway.key ? { Authorization: `Bearer ${gateway.key}` } : {},
  }).catch(() => {
    throw fail("无法连接本机 Magpie 网关，请确认网关已启动。", 502);
  });
  if (!response.ok) throw fail(`读取近 24 小时用量失败（HTTP ${response.status}）。`, 502);
  const data = asRecord(await response.json().catch(() => null));
  if (data.period !== PERIOD || typeof data.calls !== "number" || data.bucket !== "hour")
    throw fail("当前 Magpie 网关不支持近 24 小时统计，请更新后重试。", 502);
  if (data.unread) throw fail("用量记录读取不完整，请稍后重试。", 502);
  return { ...totals(data), by: asRecord(data.by), series: records(data.series) };
}

export async function readRollingUsage(gateway?: Gateway) {
  if (!gateway?.address || !/^(?:127\.0\.0\.1|localhost|\[::1\]):\d{1,5}$/i.test(gateway.address))
    throw fail("近 24 小时统计需要由 Magpie 提供本机网关地址。", 503);
  const signal = AbortSignal.timeout(12_000);
  const capturedAt = Date.now();
  const { by, series, ...summary } = await readLedger(gateway, signal);
  const providers = new Map(records(by.provider).map((row) => [text(row.id), text(row.name)]));
  const groups = records(by.agent);
  const readAgent = async (group: UnknownRecord) => {
    const id = text(group.id);
    const agent = { id, name: text(group.name), icon: text(group.icon), ...totals(group) };
    let models = records(by.modelAt);
    if (groups.length > 1) {
      if (!id) return { ...agent, models: [] };
      const filtered = await readLedger(gateway, signal, id);
      if (filtered.calls !== agent.calls || Math.abs(filtered.cost - agent.cost) > 1e-8)
        return { ...agent, models: [] };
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
          ...totals(row),
        };
      }),
    };
  };
  const agents = [];
  for (let index = 0; index < Math.min(groups.length, MAX_AGENTS); index += 2) {
    agents.push(...(await Promise.all(groups.slice(index, index + 2).map(readAgent))));
  }
  const hours = series.map((point) => {
    const { calls, cost, input, output, cacheRead, cacheWrite } = totals(point);
    return {
      time: Date.parse(text(point.time)),
      calls,
      cost,
      tokens: input + output + cacheRead + cacheWrite,
    };
  });
  return { ...summary, capturedAt, agents, moreAgents: groups.length - agents.length, hours };
}
