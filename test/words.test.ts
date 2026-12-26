import { test } from "node:test";
import assert from "node:assert/strict";
import { lemmaOf } from "../src/shared/lemmas.ts";
import { groupWords, learnedSince, statusOf, stickyWords, nextMilestone, vocabularyParts, wordList } from "../src/shared/words.ts";
import { track, type Reading } from "../src/shared/strength.ts";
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
    hintsShown,
  };
}

test("status rule: known and new only when every tracked form is", () => {
  const known = { points: 10, known: true };
  const weak = { points: -2, known: false };
  const half = { points: 4, known: false };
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
  assert.equal(list[0].firstSeen, "2026-12-21T08:00:00Z");
  assert.equal(list[0].status, "new"); // no points yet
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

/** Words read in two articles, so known from that. */
const read = (...forms: string[]): Reading => new Map([["es", new Map(forms.map((f) => [f, [["2026-12-01", 10]]]))]]);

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
  assert.deepEqual(vocabularyParts(items, [batch("es", ["fui", "vio", "casa", "sol"]), batch("fr", ["maison"])], "es", read(), lemmaOf), { read: 4, size: 3, learned: 1 });
  assert.deepEqual(learnedSince(items, "2026-12-02T00:00:00.000Z").map((i) => i.forms[0]), ["fui"]);
  assert.equal(learnedSince(items, "2026-12-04T00:00:00.000Z").length, 0);
});

test("words are grouped by type, small words together, without empty groups", () => {
  const at = "2026-12-01T12:00:00.000Z";
  const of = (lemma: string, partOfSpeech: LookupRecord["partOfSpeech"]) => ({ ...rec(lemma, at, 3), partOfSpeech });
  const groups = groupWords(wordList([of("para", "preposition"), of("casa", "noun"), of("ir", "verb"), of("ella", "pronoun")]));
  assert.deepEqual(groups.map((g) => [g.group, ...g.words.map((w) => w.lemma)]), [["verb", "ir"], ["noun", "casa"], ["other", "ella", "para"]]);
});

test("vocabulary: words known from reading count, but not another form of a noun being learned", () => {
  const items = [...track([{ ...rec("barco", "2026-12-01T12:00:00.000Z", 3, "barco"), partOfSpeech: "noun" }]).values()];
  assert.deepEqual(vocabularyParts(items, [], "es", read("barcos", "puerto"), lemmaOf), { read: 2, size: 1, learned: 0 });
});

test("vocabulary: all forms of a word are one word, and a form still being learned does not hide another", () => {
  assert.deepEqual(vocabularyParts([], [], "es", read("casa", "casas", "bonito", "bonitas", "hablo", "hablas"), lemmaOf), { read: 3, size: 3, learned: 0 });
  const ir = [...track([rec("ir", "2026-12-01T12:00:00.000Z", 3, "fui")]).values()];
  assert.deepEqual(vocabularyParts(ir, [], "es", read("fui", "voy", "vamos"), lemmaOf), { read: 1, size: 1, learned: 0 });
  const known = [...track([rec("ir", "2026-12-01T12:00:00.000Z", 3, "fui"), rec("ir", "2026-12-03T12:00:00.000Z", 0, "fui"), rec("ir", "2026-12-01T13:00:00.000Z", 3, "va"), rec("ir", "2026-12-03T13:00:00.000Z", 0, "va")]).values()];
  assert.deepEqual(vocabularyParts(known, [], "es", read("voy"), lemmaOf), { read: 1, size: 1, learned: 1 });
});

test("vocabulary: known words are among those read, and learned ones among those known", () => {
  // Read once: not known. Looked up only: read, since a word one needs a hint for was read.
  const once: Reading = new Map([["es", new Map([["sol", [["2026-12-01", 5]]], ["soles", [["2026-12-01", 5]]], ["mar", [["2026-12-01", 5]]]])], ["fr", new Map([["mer", [["2026-12-01", 5]]]])]]);
  const items = [...track([rec("ver", "2026-12-03T12:00:00.000Z", 1, "vio")]).values()];
  const marked = [{ id: "a", at: "2026-12-01T00:00:00.000Z", language: "es", forms: ["luz", "mar"] }];
  assert.deepEqual(vocabularyParts(items, marked, "es", once, lemmaOf), { read: 4, size: 2, learned: 0 });
  assert.deepEqual(vocabularyParts(items, marked, "fr", once, lemmaOf), { read: 1, size: 0, learned: 0 });
});

test("the dictionary word of a form, in every language", () => {
  for (const [code, form, lemma] of [["es", "casas", "casa"], ["es", "fue", "ser"], ["es", "levantarse", "levantar"], ["fr", "maisons", "maison"], ["fr", "suis", "être"], ["en", "went", "go"], ["en", "houses", "house"],
    ["it", "ragazze", "ragazza"], ["sv", "husen", "hus"], ["nb", "bøker", "bok"], ["de", "Häusern", "haus"], ["es", "zzyzx", "zzyzx"], ["xx", "casas", "casas"]] as const) {
    assert.equal(lemmaOf(code, form), lemma, `${code} ${form}`);
  }
});

test("the next milestone is always ahead", () => {
  assert.deepEqual([0, 24, 25, 640, 2999, 3000, 3999, 4000].map(nextMilestone), [25, 25, 75, 800, 3000, 4000, 4000, 5000]);
});
