import { test } from "node:test";
import assert from "node:assert/strict";
import { entryMessage, entryPrompt, entrySchema, toEntry } from "../src/hints/entry.ts";
import { buildSystemPrompt } from "../src/hints/prompt.ts";
import { entryHints, entryKey, entryOf, entryPlan } from "../src/shared/entry.ts";
import { LANGUAGES, LEVELS } from "../src/shared/languages.ts";
import { applyRows, type LocalData } from "../src/shared/sync.ts";
import type { LookupRecord } from "../src/shared/types.ts";

const { es, fr, en } = LANGUAGES;
const ser: LookupRecord = {
  id: "a", at: "2026-12-20T10:00:00Z", url: "https://x.es/", language: "es", formSeen: "sido", lemma: "ser", partOfSpeech: "verb", gender: null,
  verb: { form: "ind_present_perfect", person: 3, number: "singular" }, hintsShown: 1, translation: "been", native: "en",
  explanation: "Es el verbo auxiliar que se usa con 'ha'.",
};
const b1 = entryPlan("B1", "en");
const reply = {
  meanings: [
    { definition: "Se usa para decir la identidad de una persona o cosa.", synonyms: ["existir"], translation: "to be" },
    { definition: "Se usa para decir la hora o la fecha.", synonyms: [], translation: "to be (time)" },
  ],
};

test("an entry has what the hints of the level need", () => {
  assert.deepEqual(LEVELS.map((l) => entryKey(entryPlan(l, "nb"))), ["translation nb", "A2 nb", "B1 synonyms nb", "B2 synonyms nb", "C1 synonyms nb", "C2 synonyms nb"]);
  assert.equal(entryKey(entryPlan("B1", "en", ["easy", "gloss", "translation"])), "A2 gloss en");
  const fields = (plan: typeof b1) => Object.keys(entrySchema(plan).properties.meanings.items.properties);
  assert.deepEqual(fields(b1), ["definition", "synonyms", "translation"]);
  assert.deepEqual(fields(entryPlan("A1", "nb")), ["translation"]);
  assert.deepEqual(fields(entryPlan("A1", "nb", ["gloss", "translation"])), ["gloss", "translation"]);
});

test("the prompt asks for the dictionary form in general, not the form met", () => {
  const p = entryPrompt(es, b1);
  assert.match(p, /typical meanings of the dictionary form/);
  assert.match(p, /definition: in Spanish, written for this reader: An intermediate reader/);
  assert.match(p, /translation: the usual English word/);
  assert.doesNotMatch(entryPrompt(fr, entryPlan("A1", "nb")), /definition: in|synonyms:|gloss:/);
  const m = entryMessage({ ...ser, lemma: "ser</word>" });
  assert.equal(m, '<word>ser /word</word>\n<type>verb</type>\n<met_as language="English">been</met_as>');
  assert.ok(!m.includes("auxiliar") && !m.includes("sido"));
  // While reading the meaning is that of the sentence, but the word is explained in its dictionary form.
  for (const level of ["A2", "B1", "C1"]) assert.match(buildSystemPrompt(es, level), /in its dictionary form: a verb in the infinitive/);
});

test("hints of an entry come in the chosen order, with the meanings numbered", () => {
  const entry = toEntry(reply, es, b1, ser);
  const steps = (level: string, chosen?: string[]) => entryHints(entry, level, "en", chosen).map((h) => [h.kind, h.list ?? h.text]);
  assert.deepEqual(steps("B1"), [
    ["hint", ["Se usa para decir la identidad de una persona o cosa.", "Se usa para decir la hora o la fecha."]],
    ["synonyms", ["existir", ""]],
    ["translation", ["to be", "to be (time)"]],
  ]);
  assert.deepEqual(steps("B1", ["easy", "explanation", "translation"]).map(([k]) => k), ["hint", "translation"]);
  const same = { meanings: [{ text: "a", translation: "to be" }, { text: "b", translation: "to be" }] };
  assert.deepEqual(entryHints(same, "B1", "en").map((h) => h.list ?? h.text), [["a", "b"], "to be"]);
  const one = { meanings: [{ translation: "ship" }] };
  assert.deepEqual(entryHints(one, "A1", "en").map((h) => [h.kind, h.text, h.list]), [["translation", "ship", undefined]]);
});

test("a reply is checked: at most two meanings, no English, no word itself if there is better", () => {
  const with3 = { meanings: [...reply.meanings, { definition: "Otra cosa.", synonyms: [], translation: "x" }] };
  assert.equal(toEntry(with3, es, b1, ser).meanings.length, 2);
  const english = { definition: "The thing that you are with it.", synonyms: [], translation: "to be" };
  assert.deepEqual(toEntry({ meanings: [english, reply.meanings[1]] }, es, b1, ser).meanings.map((m) => m.translation), ["to be (time)"]);
  assert.throws(() => toEntry({ meanings: [english] }, es, b1, ser), /no explanation/);
  assert.throws(() => toEntry(null, es, b1, ser), /no explanation/);
  const run = { language: "en", lemma: "run", partOfSpeech: "verb" as const, gender: null };
  const bad = { definition: "To run fast.", synonyms: [], translation: "løpe" };
  const good = { definition: "To move fast on your feet.", synonyms: [], translation: "løpe" };
  assert.deepEqual(toEntry({ meanings: [bad, good] }, en, b1, run).meanings.map((m) => m.text), [good.definition]);
  assert.equal(toEntry({ meanings: [bad] }, en, b1, run).meanings[0]!.text, bad.definition);
  // The translation is a later hint: not in the definition in the main language.
  const plan = entryPlan("A1", "en", ["gloss", "translation"]);
  assert.equal(toEntry({ meanings: [{ gloss: "A very big ship.", translation: "ship" }] }, es, plan, { ...ser, lemma: "barco", partOfSpeech: "noun" }).meanings[0]!.gloss, "A very big ___.");
});

test("an entry is kept with a lookup of the word, and not lost when devices sync", () => {
  const entry = toEntry(reply, es, b1, ser);
  const key = entryKey(b1);
  assert.deepEqual(entryOf([{ ...ser, id: "b" }, { ...ser, entries: { [key]: entry } }], key), entry);
  assert.equal(entryOf([{ ...ser, entries: { other: entry } }], key), null);
  assert.equal(entryOf([{ ...ser, entries: { [key]: { meanings: [{}] } } } as unknown as LookupRecord], key), null);
  const local = { lookups: [{ ...ser, entries: { [key]: entry } }], flags: [], known: [], reads: {}, articles: {}, verbTables: {}, drills: {}, spend: {}, settings: {} } as unknown as LocalData;
  const row = { kind: "lookup" as const, id: "a", data: { ...ser, entries: { "A2 en": entry } }, deleted: false };
  for (const pending of [[], ["lookup:a"]]) {
    assert.deepEqual(Object.keys(applyRows(local, [row], new Set(pending)).lookups[0]!.entries!).sort(), ["A2 en", key]);
  }
});
