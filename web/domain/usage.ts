import { asRecord, positive, records, text, type UnknownRecord } from "./records.ts";
import { DAY_MS, HOUR_MS, parseDate, receiptClock } from "./period.ts";

export type ModelSummary = {
  name: string;
  model: string;
  sourceIds?: string[];
  iconHint?: string;
  providerIcon?: string;
  calls: number;
  cost: number;
  tokens: number;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
  cacheWrite1h?: number;
  cacheWrite12h?: number;
  audioInput?: number;
  audioOutput?: number;
  imageInput?: number;
  imageCacheRead?: number;
  imageOutput?: number;
  imageCount?: number;
};
type UsageTotals = {
  id: string;
  name: string;
  calls: number;
  cost: number;
  tokens: number;
  iconSrc?: string;
};
export type ProviderSummary = UsageTotals;
export type AgentSummary = UsageTotals & { models: ModelSummary[]; moreModels: number };
export type ModelUsage = ModelSummary & {
  agentId: string;
  providerId: string;
  providerName: string;
  providerIcon?: string;
};
export type DaySummary = { date: string; calls: number; tokens: number; cost: number };
export type HourSummary = { start: string; end: string; calls: number; cost: number };
export type UsageSummary = {
  capturedAt: number;
  from: string;
  date: string;
  today: string;
  calls: number;
  errors: number;
  cost: number;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  reasoning: number;
  unpriced: number;
  cacheUnknown: number;
  totalTokens: number;
  currency: "USD" | "CNY";
  rate: number;
  zone: string;
  moreAgents: number;
  modelDetailsIncomplete: boolean;
  modelUsage: ModelUsage[];
  models: ModelSummary[];
  agents: AgentSummary[];
  providers: ProviderSummary[];
  stampPaths?: ReadonlyMap<string, string>;
  days: DaySummary[];
  heatmapDays?: DaySummary[];
  hours?: HourSummary[];
};

const USAGE_FIELDS = [
  "input",
  "output",
  "cacheRead",
  "cacheWrite",
  "cacheWrite1h",
  "cacheWrite12h",
  "audioInput",
  "audioOutput",
  "imageInput",
  "imageCacheRead",
  "imageOutput",
  "imageCount",
] as const;

function addModelUsage(model: ModelSummary, entry: UnknownRecord): void {
  for (const field of USAGE_FIELDS) {
    const raw = entry[field];
    const count =
      typeof raw === "number" || (typeof raw === "string" && raw.trim()) ? Number(raw) : NaN;
    const complete = !Object.hasOwn(model, field) || model[field] !== undefined;
    Object.defineProperty(model, field, {
      value:
        complete && count >= 0 && Number.isFinite(count) ? (model[field] ?? 0) + count : undefined,
      enumerable: false,
      configurable: true,
    });
  }
}

function byCost(
  left: Pick<UsageTotals, "cost" | "name">,
  right: Pick<UsageTotals, "cost" | "name">,
): number {
  return right.cost - left.cost || left.name.localeCompare(right.name);
}

function accumulateModel(
  models: Map<string, ModelSummary>,
  entry: ModelUsage,
  name: string,
  cost: number,
  iconHint?: string,
) {
  const model = models.get(name) ?? { name, model: name, calls: 0, cost: 0, tokens: 0 };
  const sourceIds = [
    ...new Set([...(model.sourceIds ?? []), ...(entry.sourceIds ?? []), entry.model]),
  ];
  if (sourceIds.length > 1 || sourceIds[0] !== name) model.sourceIds = sourceIds;
  else delete model.sourceIds;
  model.calls += entry.calls;
  model.cost += cost;
  model.tokens += entry.tokens;
  if (iconHint) model.iconHint ??= iconHint;
  if (entry.providerIcon) model.providerIcon ??= entry.providerIcon;
  addModelUsage(model, entry);
  models.set(name, model);
}

export type ModelAdjustment = { name: string; cost?: number; iconHint: string };

export function groupUsage(
  agents: AgentSummary[],
  modelUsage: ModelUsage[],
  adjustments?: Map<ModelUsage, ModelAdjustment>,
) {
  const models = new Map<string, ModelSummary>();
  const providers = new Map<string, ProviderSummary>();
  const agentModels = new Map<string, Map<string, ModelSummary>>();
  const pricedAgents = new Set<string>();
  for (const entry of modelUsage) {
    const adjustment = adjustments?.get(entry);
    const { name, iconHint } = adjustment ?? entry;
    const cost = adjustment?.cost ?? entry.cost;
    if (adjustment?.cost !== undefined) pricedAgents.add(entry.agentId);
    accumulateModel(models, entry, name, cost, iconHint);
    const children = agentModels.get(entry.agentId) ?? new Map<string, ModelSummary>();
    accumulateModel(children, entry, name, cost, iconHint);
    agentModels.set(entry.agentId, children);

    if (!entry.providerId && !entry.providerName) continue;
    const id = entry.providerId || entry.providerName;
    const key = entry.providerId ? `id:${id}` : `name:${id}`;
    const provider = providers.get(key) ?? { id, name: id, calls: 0, cost: 0, tokens: 0 };
    if (entry.providerName) provider.name = entry.providerName;
    if (entry.providerIcon) provider.iconSrc ??= entry.providerIcon;
    provider.calls += entry.calls;
    provider.cost += cost;
    provider.tokens += entry.tokens;
    providers.set(key, provider);
  }
  return {
    models: [...models.values()].sort(byCost),
    providers: [...providers.values()].sort(byCost),
    agents: agents
      .map((agent) => {
        const children = [...(agentModels.get(agent.id)?.values() ?? [])].sort(byCost);
        const cost = pricedAgents.has(agent.id)
          ? replaceModelCost(agent.cost, agent.models, children)
          : agent.cost;
        return { ...agent, cost, models: children };
      })
      .sort(byCost),
  };
}

export function replaceModelCost(
  original: number,
  before: ModelSummary[],
  after: ModelSummary[],
): number {
  const sumCost = (models: ModelSummary[]) => models.reduce((sum, model) => sum + model.cost, 0);
  return Math.max(0, original - sumCost(before)) + sumCost(after);
}

function usageTotal(value: unknown, fallback: number): number {
  return (typeof value === "number" || (typeof value === "string" && value.trim())) &&
    Number.isFinite(Number(value))
    ? positive(value)
    : fallback;
}

function identifier(value: unknown): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : text(value).trim();
}

export function summarizeDays(days: unknown): DaySummary[] {
  return records(days).map((point) => ({
    date: text(point.date),
    calls: positive(point.calls),
    tokens: usageTotal(
      point.tokens,
      positive(point.input) +
        positive(point.output) +
        positive(point.cacheRead) +
        positive(point.cacheWrite),
    ),
    cost: positive(point.cost),
  }));
}

export function summarizeUsage(day: unknown = {}, capturedAt = Date.now()): UsageSummary {
  const source = asRecord(day);
  const icons = asRecord(source.icons);
  const iconSource = (key: unknown) => {
    if (typeof key !== "string" || !Object.hasOwn(icons, key)) return undefined;
    const icon = text(asRecord(icons[key]).src);
    return /^data:image\/(?:png|jpe?g|webp|svg\+xml);base64,[a-z\d+/]+={0,2}$/i.test(icon) &&
      icon.length <= 1_000_000
      ? icon
      : undefined;
  };
  const modelUsage: ModelUsage[] = [];
  const agents = new Map<string, AgentSummary>();
  const totals = { calls: 0, cost: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  const fields = Object.keys(totals) as Array<keyof typeof totals>;
  let modelDetailsIncomplete = positive(source.moreAgents) > 0;
  for (const agent of records(source.agents)) {
    const id = identifier(agent.id) || text(agent.name).trim() || "其他应用";
    const name = text(agent.name).trim() || id;
    const parent: AgentSummary = agents.get(id) ?? {
      id,
      name,
      calls: 0,
      cost: 0,
      tokens: 0,
      models: [],
      moreModels: 0,
    };
    parent.iconSrc ??= iconSource(agent.icon);
    parent.moreModels += positive(agent.moreModels);
    const entries = records(agent.models);
    modelDetailsIncomplete ||=
      parent.moreModels > 0 ||
      (!entries.length && (positive(agent.calls) > 0 || positive(agent.cost) > 0));
    const aggregate = (field: keyof typeof totals) => {
      const amount = usageTotal(
        agent[field],
        entries.reduce((sum, entry) => sum + positive(entry[field]), 0),
      );
      totals[field] += amount;
      return amount;
    };
    parent.calls += aggregate("calls");
    parent.cost += aggregate("cost");
    parent.tokens +=
      aggregate("input") + aggregate("output") + aggregate("cacheRead") + aggregate("cacheWrite");
    agents.set(id, parent);

    for (const entry of entries) {
      const model = text(entry.model).trim() || "未知模型";
      const provider = asRecord(entry.provider);
      const usage: ModelUsage = {
        agentId: id,
        name: model,
        model,
        sourceIds: [model],
        providerId:
          identifier(entry.provider) || identifier(entry.providerId) || identifier(provider.id),
        providerName: text(entry.providerName).trim() || text(provider.name).trim(),
        providerIcon: iconSource(entry.icon),
        calls: positive(entry.calls),
        cost: positive(entry.cost),
        tokens:
          positive(entry.input) +
          positive(entry.output) +
          positive(entry.cacheRead) +
          positive(entry.cacheWrite),
      };
      addModelUsage(usage, entry);
      modelUsage.push(usage);
    }
  }
  for (const field of fields) totals[field] = usageTotal(source[field], totals[field]);
  const { input, output, cacheRead, cacheWrite } = totals;

  return {
    capturedAt,
    from: text(source.from) || text(source.date),
    date: text(source.date),
    today: text(source.today) || text(source.date),
    ...totals,
    errors: positive(source.errors),
    reasoning: positive(source.reasoning),
    unpriced: positive(source.unpriced),
    cacheUnknown: positive(source.cacheUnknown),
    totalTokens: input + output + cacheRead + cacheWrite,
    currency: source.currency === "CNY" ? "CNY" : "USD",
    rate: positive(source.rate),
    zone: text(source.zone),
    moreAgents: positive(source.moreAgents),
    modelDetailsIncomplete,
    modelUsage,
    ...groupUsage([...agents.values()], modelUsage),
    days: summarizeDays(source.days),
  };
}

export function dailyTotals(days: DaySummary[]) {
  const totals = new Map<string, DaySummary>();
  for (const { date, calls, cost, tokens } of days) {
    if (!parseDate(date)) continue;
    const current = totals.get(date) ?? { date, calls: 0, cost: 0, tokens: 0 };
    current.calls += positive(calls);
    current.cost += positive(cost);
    current.tokens += positive(tokens);
    totals.set(date, current);
  }
  return [...totals.values()].sort((first, second) => first.date.localeCompare(second.date));
}

export function summarizeRollingUsage(source: UnknownRecord, zone: string): UsageSummary {
  const capturedAt = positive(source.capturedAt);
  if (!capturedAt) throw new Error("近 24 小时用量缺少统计时间。");
  const startTime = capturedAt - DAY_MS;
  const clock = receiptClock(zone);
  const from = clock.format(startTime).slice(0, 10);
  const date = clock.format(capturedAt).slice(0, 10);
  const days = new Map<string, DaySummary>();
  const hours: HourSummary[] = [];
  for (const point of records(source.hours)) {
    const time = positive(point.time);
    if (time + HOUR_MS <= startTime || time > capturedAt) continue;
    const start = clock.format(Math.max(time, startTime));
    const end = clock.format(Math.min(time + HOUR_MS, capturedAt));
    const calls = positive(point.calls);
    const cost = positive(point.cost);
    hours.push({ start, end, calls, cost });
    const day = start.slice(0, 10);
    const daily = days.get(day) ?? { date: day, calls: 0, tokens: 0, cost: 0 };
    daily.calls += calls;
    daily.tokens += positive(point.tokens);
    daily.cost += cost;
    days.set(day, daily);
  }
  return {
    ...summarizeUsage(
      { ...source, zone, from, date, today: date, days: [...days.values()] },
      capturedAt,
    ),
    hours,
  };
}
