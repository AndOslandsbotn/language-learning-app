import { test } from "node:test";
import assert from "node:assert/strict";
import { DECK_MAX, fillHints, hintKey, hintsOf, makeDeck, savedFor, withoutSentence } from "../src/shared/cards.ts";
import { progress } from "../src/shared/strength.ts";
import { wordList } from "../src/shared/words.ts";
import type { HintResult, LookupRecord } from "../src/shared/types.ts";

let n = 0;
const rec = (day: number, over: Partial<LookupRecord>): LookupRecord => ({
  id: `r${n++}`,
  at: `2026-12-${String(day).padStart(2, "0")}T12:00:00.000Z`,
  url: "",
  language: "es",
  formSeen: "casa",
  lemma: "casa",
  partOfSpeech: "noun",
  gender: null,
  verb: null,
  hintsShown: 3,
  ...over,
});
const verb = (day: number, formSeen: string, over: Partial<LookupRecord> = {}) =>
  rec(day, { lemma: "tener", partOfSpeech: "verb", formSeen, explanation: `exp ${formSeen}`, ...over });

test("saved hints come in the popup's order, without empty ones", () => {
  const r = rec(1, { explanation: "Edificio para vivir", synonyms: [], translation: "house" });
  assert.deepEqual(hintsOf(r).map((h) => [h.kind, h.depth]), [["hint", 1], ["translation", 3]]);
});

test("a word shows its latest explanation, or a translation when it has none", () => {
  const records = [rec(1, { explanation: "old" }), rec(2, { explanation: "new" }), rec(3, { translation: "house" })];
  assert.equal(savedFor(wordList(records)[0], records)?.explanation, "new");
  const last = [records[2]];
  assert.equal(savedFor(wordList(last)[0], last)?.translation, "house");
  const none = [rec(1, {})];
  assert.equal(savedFor(wordList(none)[0], none), null);
});

test("a deck has one card per form being learned, and none for known forms", () => {
  const records = [
    verb(1, "tuvo"),
    verb(2, "tuvo", { hintsShown: 0, explanation: undefined }),
    verb(3, "tuvo", { hintsShown: 0, explanation: undefined }),
    verb(1, "tendremos"),
    verb(1, "tienen"),
    rec(1, {}), // no saved hints
  ];
  const deck = makeDeck(wordList(records), records, new Date("2026-12-20T12:00:00.000Z"), () => 0);
  assert.deepEqual(deck.map((r) => r.formSeen).sort(), ["tendremos", "tienen"]);
});

test("a flashcard moves the strength but is not a lookup", () => {
  const records = [rec(1, {}), rec(2, { hintsShown: 0, card: true }), rec(3, { hintsShown: 1, card: true })];
  assert.equal(wordList(records)[0].lookups, 1);
  assert.equal(progress(records).items.values().next().value!.strength, 62.5);
});

test("older lookups get their hints from the reply cache", () => {
  const hit = { hint1: "Edificio", hint2: ["hogar"], hint3: "house", lemma: "casa" } as HintResult;
  const cache = { [["claude-haiku-5-5", "B1", "es", "casa", "La casa es grande."].join("\u0000")]: hit };
  const sentence = "La casa es grande.";
  const old = { ...rec(1, { formSeen: "Casa" }), sentence };
  const other = { ...rec(1, {}), sentence: "Otra casa." };
  const own = { ...rec(1, { explanation: "own" }), sentence };
  const knew = { ...rec(1, { hintsShown: 0 }), sentence };
  const filled = fillHints([old, other, own, knew], cache);
  assert.deepEqual(filled, [{ ...old, explanation: "Edificio", synonyms: ["hogar"], translation: "house" }]);
});

test("no sentence is left in a lookup or in a cache key", async () => {
  const r = rec(1, {});
  assert.deepEqual(withoutSentence({ ...r, sentence: "La casa es grande." }), r);
  assert.match(await hintKey("es\u0000casa\u0000La casa es grande."), /^[0-9a-f]{64}$/);
  assert.notEqual(await hintKey("a"), await hintKey("b"));
});

test("a long list gives one round: words met today last, then the weakest first", () => {
  const word = (i: number, day: number, hintsShown: 1 | 3) =>
    rec(day, { lemma: `w${i}`, formSeen: `w${i}`, explanation: "x", hintsShown });
  const strong = Array.from({ length: 5 }, (_, i) => word(i, 1, 1));
  const weak = Array.from({ length: DECK_MAX - 2 }, (_, i) => word(100 + i, 1, 3));
  const today = Array.from({ length: 5 }, (_, i) => word(200 + i, 20, 3));
  const records = [...strong, ...today, ...weak];
  const deck = makeDeck(wordList(records), records, new Date("2026-12-20T12:00:00.000Z"));
  assert.equal(deck.length, DECK_MAX);
  assert.equal(deck.filter((r) => weak.includes(r)).length, weak.length);
  assert.equal(deck.filter((r) => strong.includes(r)).length, 2);
});
