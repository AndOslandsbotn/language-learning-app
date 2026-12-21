import { test } from "node:test";
import assert from "node:assert/strict";
import { AVATARS, avatarSvg, earnedAfter, isAvatarId, ITEMS, itemsFor, nextItem } from "../src/shared/avatar.ts";

test("items are earned at their word count, and only lost 20% below it", () => {
  assert.equal(earnedAfter(0, 9), 0);
  assert.equal(earnedAfter(0, 10), 1);
  assert.equal(earnedAfter(1, 8), 1);
  assert.equal(earnedAfter(1, 7), 0);
  assert.equal(earnedAfter(0, 5000), ITEMS.length);
});

test("the next item is the first one not yet earned", () => {
  assert.deepEqual(itemsFor(2), ["a book", "glasses"]);
  assert.equal(nextItem(2)?.item, "a bow tie");
  assert.equal(nextItem(ITEMS.length), null);
});

test("every animal has a different drawing for every item", () => {
  const all = AVATARS.flatMap((a) => [0, 1, 2, 3, 4, 5].map((n) => avatarSvg(a, n)));
  assert.equal(new Set(all).size, AVATARS.length * (ITEMS.length + 1));
});

test("only known animals are accepted", () => {
  assert.equal(isAvatarId("owl"), true);
  assert.equal(isAvatarId("dragon"), false);
});
