import { test } from "node:test";
import assert from "node:assert/strict";
import { itemKey, knewToday, normalForm, progress, step, track } from "../src/shared/strength.ts";
import type { HintDepth, LookupRecord, PartOfSpeech } from "../src/shared/types.ts";

let n = 0;
const rec = (day: number, hintsShown: HintDepth, over: Partial<LookupRecord> = {}): LookupRecord => ({
  id: String(n++),
  at: new Date(2026, 11, day, 12, n % 60).toISOString(),
  url: "",
  language: "es",
  formSeen: "tuvo",
  lemma: "tener",
  partOfSpeech: "verb",
  gender: null,
  verb: null,
  hintsShown,
  ...over,
});
const only = (records: LookupRecord[]) => {
  const items = [...track(records).values()];
  assert.equal(items.length, 1);
  return items[0]!;
};
/** Strength after one result a day. */
const after = (...depths: HintDepth[]) => only(depths.map((d, i) => rec(i + 1, d)));

test("up is faster than down", () => {
  assert.equal(step(0, 0), 50);
  assert.equal(step(80, 3), 60);
  assert.equal(step(40, 2), 40);
});

test("knowing a word on two days makes it known; hints alone never do", () => {
  assert.equal(after(3, 0).known, false);
  assert.equal(after(3, 0, 0).known, true);
  assert.equal(after(...Array<HintDepth>(20).fill(1)).known, false);
});

test("choosing the right explanation takes three days to make a word known", () => {
  const cards = (...depths: HintDepth[]) => only(depths.map((d, i) => rec(i + 1, d, { card: true, choice: true })));
  assert.equal(cards(0, 0).known, false);
  assert.equal(cards(0, 0, 0).known, true);
  // Three times on one day is still one result.
  assert.equal(only([rec(1, 0, { choice: true }), rec(1, 0, { choice: true }), rec(1, 0, { choice: true })]).strength, 45);
  assert.equal(cards(0, 3).strength, 33.75);
});

test("a known word stays known after one bad day, not after two", () => {
  assert.equal(after(3, 0, 0, 3).strength, 56.25);
  assert.equal(after(3, 0, 0, 3).known, true);
  assert.equal(after(3, 0, 0, 3, 3).known, false);
  // Back above 50 is not enough to be known again.
  const back = after(3, 0, 0, 3, 3, 2, 1);
  assert.ok(back.strength > 50 && !back.known);
});

test("learned words count up and down, and earn avatar items", () => {
  const words = Array.from({ length: 10 }, (_, i) => `w${i}`);
  const all = (day: number, depth: HintDepth, list = words) =>
    list.map((w) => rec(day, depth, { lemma: w, formSeen: w, partOfSpeech: "other" }));
  const learnt = [...all(1, 3), ...all(2, 0), ...all(3, 0)];
  assert.deepEqual([progress(learnt).learned, progress(learnt).earned], [10, 1]);
  const forgot = (list: string[]) => progress([...learnt, ...all(4, 3, list), ...all(5, 3, list)]);
  assert.deepEqual([forgot(words.slice(0, 2)).learned, forgot(words.slice(0, 2)).earned], [8, 1]);
  assert.deepEqual([forgot(words.slice(0, 3)).learned, forgot(words.slice(0, 3)).earned], [7, 0]);
  assert.equal(progress(learnt).items.values().next().value!.knownSince!.slice(0, 10), "2026-12-03");
});

test("one result a day: the deepest hint", () => {
  assert.equal(only([rec(1, 0), rec(1, 0), rec(1, 0)]).strength, 50);
  assert.equal(only([rec(1, 0), rec(1, 3), rec(1, 1)]).strength, 0);
  assert.equal(only([rec(1, 3), rec(1, 0)]).strength, 0);
});

test("a verb is tracked per form, a noun once for all its forms", () => {
  assert.equal(track([rec(1, 3), rec(1, 3, { formSeen: "tendremos" }), rec(2, 0, { formSeen: "Tuvo" })]).size, 2);
  const noun = { lemma: "casa", partOfSpeech: "noun" as PartOfSpeech };
  const casa = only([rec(1, 3, { ...noun, formSeen: "casas" }), rec(2, 0, { ...noun, formSeen: "casa" })]);
  assert.deepEqual(casa.forms, ["casas", "casa"]);
  assert.equal(casa.strength, 50);
});

test("accents matter, capitals and French elision do not", () => {
  const key = (formSeen: string) => itemKey({ language: "es", lemma: "x", partOfSpeech: "other", formSeen });
  assert.equal(key("Esta"), key("esta"));
  assert.notEqual(key("esta"), key("está"));
  assert.equal(normalForm("fr", "L’homme", "noun"), "homme");
  assert.equal(normalForm("fr", "s'appelle", "verb"), "appelle");
  assert.equal(normalForm("fr", "aujourd'hui", "adverb"), "aujourd'hui");
  assert.equal(normalForm("fr", "d'accord", "phrase"), "d'accord");
});

test("the latest translation is kept, and today's answer is recognised", () => {
  const item = only([rec(1, 3, { translation: "had" }), rec(2, 0)]);
  assert.equal(item.translation, "had");
  assert.equal(knewToday(item, new Date(2026, 11, 2, 23)), true);
  assert.equal(knewToday(item, new Date(2026, 11, 3, 1)), false);
});
