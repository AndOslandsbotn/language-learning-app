import { test } from "node:test";
import assert from "node:assert/strict";
import { groupWords, learnedSince, statusOf, stickyWords, vocabularySize, wordList } from "../src/shared/words.ts";
import { track } from "../src/shared/strength.ts";
import type { LookupRecord } from "../src/shared/types.ts";

function rec(lemma: string, at: string, hintsShown: 0 | 1 | 2 | 3, formSeen = lemma): LookupRecord {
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

test("status rule: known and new only when every tracked form is", () => {
  const known = { strength: 80, known: true };
  const weak = { strength: 10, known: false };
  const half = { strength: 40, known: false };
  assert.equal(statusOf([known]), "known");
  assert.equal(statusOf([known, weak]), "learning");
  assert.equal(statusOf([weak, weak]), "new");
  assert.equal(statusOf([half]), "learning");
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
  // A verb is tracked per form.
  assert.deepEqual(list[0].items.map((i) => i.forms), [["fui"], ["fuimos"]]);
});

test("sticky words: looked up three times or more and not known", () => {
  const times = (lemma: string, depths: (0 | 1 | 2 | 3)[]) =>
    depths.map((d, i) => rec(lemma, `2026-12-0${i + 1}T12:00:00.000Z`, d));
  const words = wordList([
    ...times("lograr", [3, 3, 2]),
    ...times("poder", [3, 3, 3, 0, 0]),
    ...times("ver", [3, 3, 0]),
    ...times("caber", [3, 3, 3, 3]),
  ]);
  assert.deepEqual(stickyWords(words).map((w) => w.lemma), ["caber", "lograr"]);
  assert.equal(words.find((w) => w.lemma === "poder")!.status, "known");
  assert.equal(stickyWords(words, 1).length, 1);
});

test("vocabulary: learned words plus those marked in bulk, never counted twice", () => {
  const items = [
    ...track([
      rec("ir", "2026-12-01T12:00:00.000Z", 3, "fui"),
      rec("ir", "2026-12-02T12:00:00.000Z", 0, "fui"),
      rec("ir", "2026-12-03T12:00:00.000Z", 0, "fui"),
      rec("ver", "2026-12-03T12:00:00.000Z", 3, "vio"),
    ]).values(),
  ];
  const batch = (language: string, forms: string[]) => ({ id: language, at: "2026-12-01T00:00:00.000Z", language, forms });
  // "vio" was looked up after all, so it is being learned; "fui" is already counted.
  assert.equal(vocabularySize(items, [batch("es", ["fui", "vio", "casa", "sol"]), batch("fr", ["maison"])], "es"), 3);
  assert.deepEqual(learnedSince(items, "2026-12-02T00:00:00.000Z").map((i) => i.forms[0]), ["fui"]);
  assert.equal(learnedSince(items, "2026-12-04T00:00:00.000Z").length, 0);
});

test("words are grouped by type, small words together, without empty groups", () => {
  const at = "2026-12-01T12:00:00.000Z";
  const of = (lemma: string, partOfSpeech: LookupRecord["partOfSpeech"]) => ({ ...rec(lemma, at, 3), partOfSpeech });
  const groups = groupWords(wordList([of("para", "preposition"), of("casa", "noun"), of("ir", "verb"), of("ella", "pronoun")]));
  assert.deepEqual(groups.map((g) => [g.group, ...g.words.map((w) => w.lemma)]), [["verb", "ir"], ["noun", "casa"], ["other", "ella", "para"]]);
});
