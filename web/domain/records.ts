export type UnknownRecord = Record<string, unknown>;

export function positive(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : 0;
}

export function asRecord(value: unknown): UnknownRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : {};
}

export function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function records<T extends object = UnknownRecord>(value: unknown): T[] {
  return Array.isArray(value)
    ? value.filter(
        (item): item is T => item !== null && typeof item === "object" && !Array.isArray(item),
      )
    : [];
}
