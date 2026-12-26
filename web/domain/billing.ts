export type BillingValue = number | string | boolean | null;

export type BillingUsage = {
  input?: number;
  promptTokens?: number;
  output?: number;
  completionTokens?: number;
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
  params?: Record<string, BillingValue>;
  parameters?: Record<string, BillingValue>;
  headers?: Record<string, string>;
};

type BillingToken =
  | { type: "number"; value: number }
  | { type: "string" | "identifier" | "operator" | "eof"; value: string };

function positive(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

function billingTokens(source: string): BillingToken[] {
  const tokens: BillingToken[] = [];
  let index = 0;
  while (index < source.length) {
    const rest = source.slice(index);
    const whitespace = rest.match(/^\s+/);
    if (whitespace) {
      index += whitespace[0].length;
      continue;
    }
    const number = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
    if (number) {
      tokens.push({ type: "number", value: Number(number[0]) });
      index += number[0].length;
      continue;
    }
    const string = rest.match(/^"([^"\\]*(?:\\.[^"\\]*)*)"/);
    if (string) {
      tokens.push({ type: "string", value: string[1].replace(/\\(["\\])/g, "$1") });
      index += string[0].length;
      continue;
    }
    const identifier = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (identifier) {
      tokens.push({ type: "identifier", value: identifier[0] });
      index += identifier[0].length;
      continue;
    }
    const operator = ["<=", ">=", "==", "!=", "&&", "||"].find((value) => rest.startsWith(value));
    if (operator) {
      tokens.push({ type: "operator", value: operator });
      index += operator.length;
      continue;
    }
    const character = rest[0];
    if (character && "+-*/%<>()?,:!".includes(character)) {
      tokens.push({ type: "operator", value: character });
      index += 1;
      continue;
    }
    throw new Error(`Unsupported billing expression token near ${rest.slice(0, 16)}`);
  }
  tokens.push({ type: "eof", value: "" });
  return tokens;
}

export function billingIdentifiers(expression: string): Set<string> {
  return new Set(
    billingTokens(expression)
      .filter((token) => token.type === "identifier")
      .map((token) => String(token.value)),
  );
}

function billingValue(value: BillingValue): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error("Invalid numeric billing value");
  return value;
}

function zonedTimeParts(date: Date, zone: string): Record<string, string> {
  const format = (timeZone: string): Record<string, string> =>
    Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        weekday: "short",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        hourCycle: "h23",
      })
        .formatToParts(date)
        .map((part) => [part.type, part.value]),
    );
  try {
    return format(zone.trim() || "UTC");
  } catch {
    return format("UTC");
  }
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function evaluateBillingExpression(
  expression: string,
  usage: BillingUsage = {},
  at: Date = new Date(),
): number {
  if (typeof expression !== "string" || !expression.trim())
    throw new Error("Billing expression is empty");
  const tokens = billingTokens(expression.trim().replace(/^v1:/, ""));
  const identifiers = new Set(
    tokens.filter((token) => token.type === "identifier").map((token) => token.value),
  );
  if (
    identifiers.has("image_count") &&
    usage.imageCount !== undefined &&
    (!Number.isInteger(usage.imageCount) || usage.imageCount < 1 || usage.imageCount > 128)
  ) {
    throw new Error("Invalid image count");
  }
  let cursor = 0;
  const peek = (): BillingToken => tokens[cursor] ?? { type: "eof", value: "" };
  const take = (value?: string): BillingToken => {
    if (value && peek().value !== value) throw new Error(`Expected ${value} in billing expression`);
    return tokens[cursor++] ?? { type: "eof", value: "" };
  };
  const cacheRead = positive(usage.cacheRead);
  const write1h = positive(usage.cacheWrite1h);
  const write12h = positive(usage.cacheWrite12h);
  const shortWrite = Math.max(0, positive(usage.cacheWrite) - write1h - write12h);
  const imageInput = positive(usage.imageInput);
  const imageCache = positive(usage.imageCacheRead);
  const imageSplit =
    identifiers.has("img_cr") && imageCache <= cacheRead && imageCache <= imageInput
      ? imageCache
      : 0;
  const billableWrite =
    shortWrite +
    (identifiers.has("cc1h") ? 0 : write1h * 1.6) +
    (identifiers.has("cc12h") ? 0 : write12h * 2);
  const separateCache = usage.input !== undefined || usage.promptTokens === undefined;
  const input = positive(usage.input ?? usage.promptTokens);
  const len = separateCache ? input + cacheRead + shortWrite + write1h + write12h : input;
  const vars = {
    p: Math.max(
      0,
      len -
        cacheRead -
        shortWrite -
        write1h -
        write12h +
        (identifiers.has("cr") ? 0 : cacheRead - imageSplit) +
        (identifiers.has("cc") ? 0 : billableWrite) -
        (identifiers.has("ai") ? positive(usage.audioInput) : 0) -
        (identifiers.has("img") ? imageInput - imageSplit : 0),
    ),
    c: Math.max(
      0,
      positive(usage.output ?? usage.completionTokens) -
        (identifiers.has("ao") ? positive(usage.audioOutput) : 0) -
        (identifiers.has("img_o") ? positive(usage.imageOutput) : 0),
    ),
    cr: cacheRead - imageSplit,
    cc: billableWrite,
    cc1h: write1h,
    cc12h: write12h,
    ai: positive(usage.audioInput),
    ao: positive(usage.audioOutput),
    len,
    img: imageInput - imageSplit,
    img_cr: imageSplit,
    img_o: positive(usage.imageOutput),
    image_count: usage.imageCount === undefined ? 1 : positive(usage.imageCount),
  };
  const parameters =
    usage.params && typeof usage.params === "object"
      ? usage.params
      : usage.parameters && typeof usage.parameters === "object"
        ? usage.parameters
        : {};
  const date = at instanceof Date && Number.isFinite(at.getTime()) ? at : new Date();
  const zones = new Map<string, Record<string, string>>();
  const call = (name: string, args: BillingValue[]): BillingValue => {
    const arity = ["tier", "has", "max", "min"].includes(name) ? 2 : 1;
    if (args.length !== arity) throw new Error(`Invalid billing arguments: ${name}`);
    switch (name) {
      case "tier":
        return billingValue(args[1]);
      case "fixed":
        return billingValue(args[0]) * 1_000_000;
      case "param": {
        const key = String(args[0] ?? "").trim();
        return Object.hasOwn(parameters, key) ? parameters[key] : null;
      }
      case "header": {
        const key = String(args[0] ?? "")
          .trim()
          .toLocaleLowerCase();
        const value = Object.entries(usage.headers || {}).find(
          ([name]) => name.trim().toLocaleLowerCase() === key,
        )?.[1];
        return value ?? "";
      }
      case "has":
        return (
          args[0] !== null &&
          args[1] !== null &&
          String(args[1]) !== "" &&
          String(args[0]).includes(String(args[1]))
        );
      case "hour":
      case "minute":
      case "weekday":
      case "month":
      case "day": {
        const zone = String(args[0] ?? "UTC");
        const parts = zones.get(zone) ?? zonedTimeParts(date, zone);
        zones.set(zone, parts);
        return name === "weekday" ? WEEKDAY_INDEX[parts.weekday] : Number(parts[name]);
      }
      case "max":
        return Math.max(billingValue(args[0]), billingValue(args[1]));
      case "min":
        return Math.min(billingValue(args[0]), billingValue(args[1]));
      case "abs":
        return Math.abs(billingValue(args[0]));
      case "ceil":
        return Math.ceil(billingValue(args[0]));
      case "floor":
        return Math.floor(billingValue(args[0]));
      default:
        throw new Error(`Unsupported billing function: ${name}`);
    }
  };
  const primary = (): BillingValue => {
    const token = peek();
    if (token.type === "number") {
      take();
      return token.value;
    }
    if (token.type === "string") {
      take();
      return token.value;
    }
    if (token.type === "identifier") {
      take();
      if (peek().value !== "(") {
        if (token.value === "nil" || token.value === "null") return null;
        if (Object.hasOwn(vars, token.value)) return vars[token.value as keyof typeof vars];
        if (token.value === "true") return true;
        if (token.value === "false") return false;
        throw new Error(`Unknown billing variable: ${token.value}`);
      }
      take("(");
      const args: BillingValue[] = [];
      if (peek().value !== ")") {
        do {
          args.push(expressionPart(0));
        } while (peek().value === "," && (take(","), true));
      }
      take(")");
      return call(token.value, args);
    }
    if (token.value === "(") {
      take();
      const value = expressionPart(0);
      take(")");
      return value;
    }
    if (token.value === "+" || token.value === "-" || token.value === "!") {
      take();
      const value = primary();
      if (token.value === "!") return !value;
      return token.value === "-" ? -billingValue(value) : billingValue(value);
    }
    throw new Error("Expected billing expression value");
  };
  const precedence: Record<string, number> = {
    "||": 1,
    "&&": 2,
    "==": 3,
    "!=": 3,
    "<": 4,
    "<=": 4,
    ">": 4,
    ">=": 4,
    "+": 5,
    "-": 5,
    "*": 6,
    "/": 6,
    "%": 6,
  };
  const apply = (operator: string, left: BillingValue, right: BillingValue): BillingValue => {
    switch (operator) {
      case "||":
        return Boolean(left) || Boolean(right);
      case "&&":
        return Boolean(left) && Boolean(right);
      case "==":
        return left === right;
      case "!=":
        return left !== right;
      case "<":
        return Number(left) < Number(right);
      case "<=":
        return Number(left) <= Number(right);
      case ">":
        return Number(left) > Number(right);
      case ">=":
        return Number(left) >= Number(right);
      case "+":
        return billingValue(left) + billingValue(right);
      case "-":
        return billingValue(left) - billingValue(right);
      case "*":
        return billingValue(left) * billingValue(right);
      case "/":
        return billingValue(left) / billingValue(right);
      case "%":
        return billingValue(left) % billingValue(right);
      default:
        throw new Error(`Unsupported billing operator: ${operator}`);
    }
  };
  function expressionPart(minPrecedence: number): BillingValue {
    let left = primary();
    while (true) {
      const operator = peek().value;
      if (operator === "?" && minPrecedence <= 0) {
        take("?");
        const yes = expressionPart(0);
        take(":");
        const no = expressionPart(0);
        left = left ? yes : no;
        continue;
      }
      const current = precedence[String(operator)];
      if (!current || current < minPrecedence) break;
      take();
      const right = expressionPart(current + 1);
      left = apply(String(operator), left, right);
    }
    return left;
  }
  const value = expressionPart(0);
  if (peek().type !== "eof") throw new Error("Unexpected trailing billing expression input");
  const amount = billingValue(value);
  if (amount < 0) throw new Error("Negative billing result");
  return amount / 1_000_000;
}
