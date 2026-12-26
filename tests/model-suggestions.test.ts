import assert from "node:assert/strict";
import test from "node:test";
import { suggestUpstreamId } from "../web/models/suggestions.ts";

const upstream = (model: string, providerId = "gateway", providerName = "") => ({
  model,
  providerId,
  providerName,
});
const catalog = [{ id: "deepseek-flash" }, { id: "claude-4.1" }, { id: "catalog-only" }];

test("the rule placeholder prefers a real, uncatalogued upstream ID over normalized matches", () => {
  const rows = [
    upstream("DeepSeek_FLASH"),
    upstream(" Claude-4.1 "),
    upstream("relay/deepseek-flash"),
  ];
  assert.equal(
    suggestUpstreamId(rows, catalog, new Set(), () =>
      assert.fail("mixed usage should not sample catalogued IDs"),
    ),
    "relay/deepseek-flash",
  );
  assert.equal(
    suggestUpstreamId([upstream("deepseek-flash"), upstream("claude-41")], catalog, new Set()),
    "claude-41",
  );
});

test("fully catalogued usage samples a provider first, then one distinct upstream ID", () => {
  const rows = [
    upstream("DEEPSEEK-FLASH"),
    upstream("DEEPSEEK-FLASH"),
    upstream("claude-4.1"),
    upstream("DeepSeek_Flash", "", "备用网关"),
  ];
  const rolls = [0.49, 0.51];
  assert.equal(
    suggestUpstreamId(rows, catalog, new Set(), () => rolls.shift()!),
    "claude-4.1",
  );
  assert.equal(rolls.length, 0);
  assert.equal(
    suggestUpstreamId(rows, catalog, new Set(), () => 0.5),
    "DeepSeek_Flash",
  );
});

test("no provider or model data means no example, even with a populated catalog", () => {
  assert.equal(suggestUpstreamId([], catalog, new Set()), undefined);
  assert.equal(
    suggestUpstreamId(
      [upstream(""), upstream("未知模型"), upstream("no-provider", " ", " ")],
      catalog,
      new Set(),
    ),
    undefined,
  );
  assert.equal(
    suggestUpstreamId([upstream("unknown-id", "", "供应商")], [], new Set()),
    "unknown-id",
  );
});

test("saved IDs stay excluded without making a partially catalogued provider look fully catalogued", () => {
  const saved = new Set(["relay/custom", "deepseek-flash"]);
  const rows = [upstream("deepseek-flash"), upstream("claude-4.1", "other")];
  assert.equal(suggestUpstreamId(rows, catalog, saved), "claude-4.1");
  assert.equal(suggestUpstreamId([upstream("deepseek-flash")], catalog, saved), undefined);
  assert.equal(suggestUpstreamId([...rows, upstream("relay/custom")], catalog, saved), undefined);
  assert.equal(
    suggestUpstreamId([...rows, upstream("relay/custom"), upstream("relay/other")], catalog, saved),
    "relay/other",
  );
  assert.equal(
    suggestUpstreamId([upstream("RELAY_CUSTOM")], [], new Set(["relay-custom"])),
    undefined,
  );
});

test("sampling boundaries preserve the original first and last upstream IDs", () => {
  const rows = [
    upstream("DEEPSEEK-FLASH"),
    upstream("deepseek-flash", "other"),
    upstream("CLAUDE-4.1", "other"),
  ];
  assert.equal(
    suggestUpstreamId(rows, catalog, new Set(), () => 0),
    "DEEPSEEK-FLASH",
  );
  assert.equal(
    suggestUpstreamId(rows, catalog, new Set(), () => 1 - Number.EPSILON),
    "CLAUDE-4.1",
  );
  assert.equal(
    suggestUpstreamId(rows, catalog, new Set(), () => 1),
    "CLAUDE-4.1",
  );
});
