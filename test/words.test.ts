import { test } from "node:test";
import assert from "node:assert/strict";
import { statusOf, wordList } from "../src/shared/words.ts";
import type { LookupRecord } from "../src/shared/types.ts";

function rec(lemma: string, at: string, hintsShown: 1 | 2 | 3, formSeen = lemma): LookupRecord {
  return {
    id: at,
    at,
    url: "https://example.com",
    language: "es",
    formSeen,
    lemma,
    partOfSpeech: "verb",
    gender: null,
    verb: null,
    sentence: "",
    hintsShown,
  };
}

test("status rule", () => {
  assert.equal(statusOf([3]), "new");
  assert.equal(statusOf([1]), "learning");
  assert.equal(statusOf([2]), "learning");
  assert.equal(statusOf([3, 1, 1]), "known");
  assert.equal(statusOf([1, 1, 3]), "new");
});

test("lookups group under the dictionary form, in time order", () => {
  const list = wordList([
    rec("ir", "2026-12-21T09:00:00Z", 1, "fuimos"),
    rec("ir", "2026-12-21T08:00:00Z", 3, "fui"),
    rec("decir", "2026-12-21T08:30:00Z", 2, "dijeron"),
  ]);
  assert.equal(list.length, 2);
  assert.equal(list[0].lemma, "ir");
  assert.deepEqual(list[0].depths, [3, 1]);
  assert.equal(list[0].firstSeen, "2026-12-21T08:00:00Z");
  assert.equal(list[0].status, "learning");
});
