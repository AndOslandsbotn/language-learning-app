import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkBudget,
  costUsd,
  DEFAULT_LIMIT_USD,
  priceFor,
  worstCaseUsd,
} from "../src/shared/budget.ts";

test("cost of a typical Haiku lookup matches the handover estimate", () => {
  const c = costUsd("claude-haiku-5-5", { inputTokens: 1500, outputTokens: 200 });
  assert.ok(Math.abs(c - 0.00025) < 1e-9, `got ${c}`);
});

test("cost of a typical Sonnet lookup", () => {
  const c = costUsd("claude-sonnet-5-5", { inputTokens: 1500, outputTokens: 200 });
  assert.ok(Math.abs(c - 0.005) < 1e-9, `got ${c}`);
});

test("cache reads and writes are priced", () => {
  const c = costUsd("claude-sonnet-5-5", {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadInputTokens: 1_000_000,
    cacheCreationInputTokens: 1_000_000,
  });
  assert.ok(Math.abs(c - (0.2 + 2.5)) < 1e-9, `got ${c}`);
});

test("unknown model throws instead of costing zero", () => {
  assert.throws(() => priceFor("claude-unknown"));
});

test("a call that would cross the limit is refused", () => {
  const d = checkBudget({ spentUsd: 9.999, limitUsd: DEFAULT_LIMIT_USD }, 0.005);
  assert.equal(d.ok, false);
});

test("a call that exactly reaches the limit is allowed", () => {
  const d = checkBudget({ spentUsd: 9.995, limitUsd: 10 }, 0.005);
  assert.equal(d.ok, true);
});

test("warning from 80% of the limit", () => {
  const below = checkBudget({ spentUsd: 7, limitUsd: 10 }, 0.01);
  const above = checkBudget({ spentUsd: 8, limitUsd: 10 }, 0.01);
  assert.deepEqual(below, { ok: true, warn: false });
  assert.deepEqual(above, { ok: true, warn: true });
});

test("worst case uses full max_tokens of output", () => {
  const w = worstCaseUsd("claude-haiku-5-5", 2000, 1000);
  assert.ok(Math.abs(w - (0.0002 + 0.0005)) < 1e-9, `got ${w}`);
});
