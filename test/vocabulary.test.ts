import { test } from "node:test";
import assert from "node:assert/strict";
import type { LookupRecord } from "../src/shared/types.ts";
import { vocabularyGrowth, vocabularyOf, type Records } from "../src/shared/vocabulary.ts";

const same = (_: string, form: string) => form;

const noon = (day: string) => new Date(`${day}T12:00:00`).toISOString();
const rec = (id: string, day: string, hintsShown: number, language = "es") =>
  ({ id, at: noon(day), language, formSeen: "perro", lemma: "perro", partOfSpeech: "noun", hintsShown }) as LookupRecord;
const batch = (day: string, language: string, forms: string[]) => ({ id: day + language, at: noon(day), language, forms });
const records: Records = {
  // Looked up on the 3rd, known on the 20th.
  lookups: [rec("a", "2026-12-03", 3), rec("b", "2026-12-20", 0)],
  known: [batch("2026-12-02", "es", ["casa", "sol"]), batch("2026-12-22", "es", ["mar"]), batch("2026-11-01", "fr", ["mer"])],
  reads: { d: { id: "d", language: "es", day: "2026-12-10", words: "luz:2", articles: true } },
};

test("the words read, known and learned now, and what is new in seven days", () => {
  const of = vocabularyOf(records, "2026-12-24", same);
  assert.deepEqual(of("es"), { read: 5, size: 5, learned: 1, more: { read: 1, size: 2, learned: 1 } });
  assert.deepEqual(of("fr"), { read: 1, size: 1, learned: 0, more: { read: 0, size: 0, learned: 0 } });
});

test("the graph starts before the first record and ends at the size now", () => {
  const list = vocabularyGrowth(records, "es", "2026-12-24", same);
  assert.deepEqual([list.length, list[0]], [24, { day: "2026-12-01", read: 0, size: 0, learned: 0 }]);
  const at = (day: string) => list.find((p) => p.day === day)!;
  assert.equal(at("2026-12-02").size, 2);
  assert.deepEqual(at("2026-12-03"), { day: "2026-12-03", read: 3, size: 2, learned: 0 }); // looked up
  assert.deepEqual(at("2026-12-10"), { day: "2026-12-10", read: 4, size: 3, learned: 0 });
  assert.deepEqual(at("2026-12-20"), { day: "2026-12-20", read: 4, size: 4, learned: 1 });
  assert.ok(list.every((p) => p.read >= p.size && p.size >= p.learned));
  assert.equal(list.at(-1)!.size, 5);
  assert.deepEqual(vocabularyGrowth(records, "en", "2026-12-24", same), []);
});

test("a long history has at most forty points, first and last day included", () => {
  const list = vocabularyGrowth(records, "fr", "2028-01-01", same);
  assert.deepEqual([list.length, list[0]!.day, list.at(-1)!.day], [40, "2026-10-31", "2028-01-01"]);
  assert.equal(new Set(list.map((p) => p.day)).size, 40);
});

test("a first day today still gives two points", () => {
  const list = vocabularyGrowth({ ...records, lookups: [], reads: {}, known: [batch("2026-12-24", "es", ["sol"])] }, "es", "2026-12-24", same);
  assert.deepEqual(list.map((p) => p.size), [0, 1]);
});
