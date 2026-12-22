import { test } from "node:test";
import assert from "node:assert/strict";
import { avatarSvg, earnedAfter, ITEMS, nextItem } from "../src/shared/avatar.ts";

test("items are earned at their word count, and only lost 20% below it", () => {
  assert.equal(earnedAfter(0, 9), 0);
  assert.equal(earnedAfter(0, 10), 1);
  assert.equal(earnedAfter(1, 8), 1);
  assert.equal(earnedAfter(1, 7), 0);
  assert.equal(earnedAfter(0, 5000), ITEMS.length);
});

test("the next item is the first one not yet earned", () => {
  assert.equal(nextItem(2)?.words, 150);
  assert.equal(nextItem(ITEMS.length), null);
});

test("every item changes the drawing", () => {
  assert.equal(new Set([0, 1, 2, 3, 4, 5].map((n) => avatarSvg(n))).size, ITEMS.length + 1);
});
