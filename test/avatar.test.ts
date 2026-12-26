import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_TEXT } from "../src/shared/app-text.ts";
import { avatarSvg, avatarWidth, earnedAfter, itemSvg, ITEMS, nextItem } from "../src/shared/avatar.ts";
import { itemParty } from "../src/shared/item-party.ts";

const all = [...Array(ITEMS.length + 1).keys()];

test("items are earned at their word count, and only lost 20% below it", () => {
  assert.equal(earnedAfter(0, 24), 0);
  assert.equal(earnedAfter(0, 25), 1);
  assert.equal(earnedAfter(1, 20), 1);
  assert.equal(earnedAfter(1, 19), 0);
  assert.equal(earnedAfter(0, 3000), ITEMS.length);
});

test("the next item is the first one not yet earned, and each takes more words", () => {
  assert.equal(nextItem(2)?.words, 150);
  assert.equal(nextItem(ITEMS.length), null);
  ITEMS.forEach((item, i) => assert.ok(i === 0 || item.words > ITEMS[i - 1]!.words));
  // New words get rarer, so the steps stay small.
  ITEMS.forEach((item, i) => assert.ok(item.words - (ITEMS[i - 1]?.words ?? 0) <= 300));
});

test("every item changes the drawing, has a picture of its own and a name in every language", () => {
  assert.equal(new Set(all.map((n) => avatarSvg(n))).size, ITEMS.length + 1);
  assert.equal(new Set(ITEMS.map((_, i) => itemSvg(i))).size, ITEMS.length);
  for (const t of Object.values(APP_TEXT)) assert.equal(new Set(t.items).size, ITEMS.length);
  all.forEach((n) => assert.ok(n === 0 || avatarWidth(n) >= avatarWidth(n - 1)));
  const box = (n: number) => /viewBox="([^"]*)"/.exec(avatarSvg(n, "", true))![1];
  assert.equal(new Set(all.map(box)).size, 1);
});

test("drawings have only the tags and attributes that the celebration can make", () => {
  for (const n of all) {
    const rest = avatarSvg(n).replace(/<\/?(svg|g|path|circle)\b((?: [\w-]+="[^"<>]*")*)\/?>/g, "");
    assert.equal(rest, "");
  }
});

test("the celebration names the newest item and shows the raven with it", () => {
  const [title, line, picture] = itemParty("nb", { language: "es", earned: 5, size: 400 });
  assert.equal(title, "Ravnen din fikk rulleskøyter!");
  assert.equal(line, "Español: 400 ord");
  assert.equal(picture, avatarSvg(5));
});
