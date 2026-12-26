import { test } from "node:test";
import assert from "node:assert/strict";
import { afterDay, CHECKS, dayOf, itemKey, knewToday, normalForm, track, type Day, type Item, type Reading, stepOf } from "../src/shared/strength.ts";
import type { HintDepth, KnownBatch, LookupRecord, PartOfSpeech } from "../src/shared/types.ts";

let n = 0;
const rec = (day: number, hintsShown: HintDepth, over: Partial<LookupRecord> = {}): LookupRecord => ({
  id: String(n++),
  at: new Date(2026, 11, day, 12, 0, n).toISOString(),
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
/** The item after one result a day. */
const after = (...depths: HintDepth[]) => only(depths.map((d, i) => rec(i + 1, d)));
const card = (day: number, depth: HintDepth) => rec(day, depth, { card: true, choice: true });
/** Reading: points per day in December for the form "tuvo". */
const read = (days: Record<number, number>, form = "tuvo"): Reading =>
  new Map([["es", new Map([[form, Object.entries(days).map(([d, n]) => [`2026-12-${d.padStart(2, "0")}`, n] as const)]])]]);

test("the points of a day: hints, then cards, then reading, never outside -3 to 10", () => {
  const day = (over: object) => ({ hint: 0, card: null, read: 0, ...over }) as Day;
  assert.deepEqual([1, 2, 3].map((hint) => afterDay(10, day({ hint }))), [8, 6, 4]);
  assert.deepEqual([1, 2, 3].map((hint) => afterDay(0, day({ hint }))), [-2, -3, -3]);
  assert.equal(afterDay(0, day({ read: 2 })), 2);
  assert.equal(afterDay(9, day({ read: 2 })), 10);
  // Looked up that day: reading gives nothing, a card still does.
  assert.equal(afterDay(5, day({ hint: 1, read: 2 })), 3);
  assert.equal(afterDay(0, day({ hint: 3, card: 4 })), 1);
});

test("\"I know it\" makes a word known at once; hints never do", () => {
  assert.equal(after(3, 0).points, 10);
  assert.equal(after(3, 0).known, true);
  // Also on the day it was looked up, whatever hint was needed.
  for (const depth of [1, 2, 3] as const) assert.equal(only([rec(1, depth), rec(1, 0)]).known, true);
  assert.equal(after(...Array<HintDepth>(20).fill(1)).points, -3);
});

test("right flashcards: 5 points a day, so three days from the bottom", () => {
  const days = (n: number) => only([rec(1, 3), ...Array.from({ length: n }, (_, i) => card(i + 2, 0))]);
  assert.deepEqual([1, 2, 3].map((n) => days(n).points), [2, 7, 10]);
  assert.deepEqual([2, 3].map((n) => days(n).known), [false, true]);
  // Three times on one day is still one result, and a wrong one that day wins.
  assert.equal(only([card(1, 0), card(1, 0), card(1, 0)]).points, 5);
  assert.equal(only([card(1, 0), card(2, 0), card(2, 3)]).points, 1);
  // A card without choices counts the same: knowing it does not make it known at once.
  assert.equal(only([rec(1, 0, { card: true })]).points, 5);
});

test("any hint or wrong card takes a known word out, until it has all 10 points again", () => {
  const then = (r: LookupRecord) => only([rec(1, 3), rec(2, 0), r]);
  assert.deepEqual([then(rec(3, 1)), then(rec(3, 2)), then(card(3, 3)), then(rec(3, 3))].map((i) => [i.points, i.known]),
    [[8, false], [6, false], [6, false], [4, false]]);
  // One article brings it back after hint 1 or 2, two after hint 3. "I know it" does at once.
  const after = (depth: 1 | 2 | 3, ...days: number[]) => met([rec(1, 3), rec(2, 0), rec(3, depth)], ...days).known;
  assert.deepEqual([after(1, 4), after(2, 4), after(3, 4), after(3, 4, 5)], [true, true, false, true]);
  assert.equal(after(1, 3), false); // read on the day of the hint
  assert.equal(only([rec(1, 3), rec(2, 0), rec(3, 2), rec(3, 0)]).known, true);
  assert.equal(only([rec(1, 0), rec(2, 3), card(3, 0)]).known, false);
  assert.equal(only([rec(1, 0), rec(2, 3), card(3, 0), card(4, 0)]).known, true);
});

test("reading: points per day, before and after a lookup, for a noun in all its forms", () => {
  const item = (records: LookupRecord[], reading: Reading) => [...track(records, reading).values()][0]!;
  assert.equal(item([rec(1, 3)], read({ 2: 2, 3: 1 })).points, 0);
  assert.equal(item([rec(1, 3)], read({ 1: 2 })).points, -3); // looked up that day
  assert.equal(item([rec(9, 3)], read({ 1: 2, 2: 2, 3: 2, 4: 2 })).points, 2); // 8 points before it
  assert.equal(item([rec(1, 3)], read({ 2: 2 }, "tuve")).points, -3); // another form of a verb
  const casa = rec(1, 3, { lemma: "casa", partOfSpeech: "noun", formSeen: "casa" });
  assert.equal(item([casa], read({ 2: 2 }, "casas")).points, -1);
  const known = item([rec(1, 3)], read({ 2: 5, 3: 5, 4: 5 }));
  assert.deepEqual([known.points, known.known, known.knownSince!.slice(0, 10)], [10, true, "2026-12-04"]);
});

test("several lookups a day count once, with the deepest hint", () => {
  assert.equal(only([rec(1, 0), rec(2, 1), rec(2, 2), rec(2, 1)]).points, 6);
  // Hints needed after "I know it" count from there.
  assert.equal(only([rec(1, 3), rec(1, 0), rec(1, 1)]).points, 8);
  // "Oops" turns the record into one with hint 3: as if it was never said.
  assert.equal(only([rec(1, 3), rec(1, 3)]).known, false);
});

test("a verb is tracked per form, a noun once for all its forms", () => {
  assert.equal(track([rec(1, 3), rec(1, 3, { formSeen: "tendremos" }), rec(2, 0, { formSeen: "Tuvo" })]).size, 2);
  const noun = { lemma: "casa", partOfSpeech: "noun" as PartOfSpeech };
  const casa = only([rec(1, 3, { ...noun, formSeen: "casas" }), rec(2, 0, { ...noun, formSeen: "casa" })]);
  assert.deepEqual(casa.forms, ["casas", "casa"]);
  assert.equal(casa.points, 10);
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

test("steps of a word being learned follow the points as shown", () => {
  assert.deepEqual([-3, -1, -0.4, 0, 2.4, 2.5, 5, 5.5, 9].map(stepOf), [0, 0, 1, 1, 1, 2, 2, 3, 3]);
});

/** A day counted from 1 December 2026, also after that month. */
const on = (day: number) => dayOf(new Date(2026, 11, day, 12));
const readOn = (...days: number[]): Reading => new Map([["es", new Map([["tuvo", days.map((d) => [on(d), 5] as const)]])]]);
const met = (records: LookupRecord[], ...days: number[]) => [...track(records, readOn(...days)).values()][0]!;

test("a known word is checked a month after it was last met, then after three months and a year, and no more", () => {
  assert.deepEqual([...CHECKS], [30, 90, 365]);
  const learned = [rec(1, 3), rec(2, 0)];
  assert.equal(only([rec(1, 3)]).check, null); // not known
  assert.equal(only(learned).check, on(32));
  assert.equal(only([...learned, card(32, 0)]).check, on(32 + 90));
  assert.equal(only([...learned, card(32, 0), card(130, 0)]).check, on(130 + 365));
  const all = only([...learned, card(32, 0), card(130, 0), card(500, 0)]);
  assert.deepEqual([all.check, all.known], [null, true]);
  // Two right answers on a day are one check.
  assert.equal(only([...learned, card(32, 0), card(32, 0)]).check, on(32 + 90));
});

test("meeting a known word in a checked paragraph moves its check, and passes one that was due", () => {
  const learned = [rec(1, 3), rec(2, 0)];
  assert.equal(met(learned, 12).check, on(42));
  assert.equal(met(learned, 12, 30).check, on(60)); // read often: always a month away
  assert.equal(met(learned, 40).check, on(40 + 90));
  // With a hint needed, it is being learned again.
  const hinted = met([...learned, rec(40, 1)], 40);
  assert.deepEqual([hinted.points, hinted.known, hinted.check], [8, false, null]);
});

test("a wrong answer to a known word: it is being learned again, with 6 points", () => {
  const learned = [rec(1, 3), rec(2, 0)];
  const forgot = only([...learned, card(40, 3)]);
  assert.deepEqual([forgot.points, forgot.known, forgot.check, forgot.knownSince], [6, false, null, null]);
  // Reading gives nothing that day, before or after the card.
  assert.deepEqual([met([...learned, card(40, 3)], 40)].map((i) => [i.points, i.known]), [[6, false]]);
  // A right answer after a wrong one that day doesn't help, one on another day does; the checks start again.
  assert.equal(only([...learned, card(40, 3), card(40, 0)]).known, false);
  const again = only([...learned, card(32, 0), card(130, 3), card(131, 0)]);
  assert.deepEqual([again.points, again.known, again.check], [10, true, on(161)]);
});

test("a word marked as known without a lookup starts from 10 points when it needs a hint after all", () => {
  const marked = (day: number, form = "tuvo") => [{ id: "m", at: new Date(2026, 11, day, 9).toISOString(), language: "es", forms: ["sol", form] }];
  const item = (records: LookupRecord[], batches: KnownBatch[], ...days: number[]) => [...track(records, readOn(...days), batches).values()][0]!;
  const now = (i: Item) => [i.points, i.known];
  assert.deepEqual([1, 2, 3].map((h) => now(item([rec(3, h as 1)], marked(1)))), [[8, false], [6, false], [4, false]]);
  assert.deepEqual(now(item([rec(3, 1)], marked(3))), [8, false]); // the same day, before the lookup
  assert.deepEqual(now(item([rec(3, 1)], marked(1), 4)), [10, true]);
  assert.deepEqual(now(item([rec(3, 3)], marked(5))), [10, true]); // marked afterwards
  assert.deepEqual(now(item([rec(3, 1)], marked(1, "tuve"))), [-2, false]); // another form of the verb
  assert.deepEqual(now(item([rec(3, 1)], marked(1).map((b) => ({ ...b, language: "fr" })))), [-2, false]);
});
