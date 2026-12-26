import { test } from "node:test";
import assert from "node:assert/strict";
import { searchMessage, searchPrompt, searchSchema, toFound } from "../src/hints/search.ts";
import { entryPlan } from "../src/shared/entry.ts";
import { LANGUAGES } from "../src/shared/languages.ts";
import { placeList, type Place } from "../src/shared/find-verb.ts";
import { cleanSearch, findWords, SEARCH_CHARS } from "../src/shared/search.ts";
import type { LookupRecord, PartOfSpeech } from "../src/shared/types.ts";

const { es, en } = LANGUAGES;
const plan = entryPlan("B1", "en");
const saved = (lemma: string, formSeen: string, partOfSpeech: PartOfSpeech = "verb", language = "es"): LookupRecord => ({
  id: lemma + formSeen, at: "2026-12-20T10:00:00Z", url: "https://x.es/", language, formSeen, lemma, partOfSpeech, gender: null, verb: null, hintsShown: 1,
});

test("what is typed is made ready to compare", () => {
  assert.equal(cleanSearch("  ¿Sido? "), "sido");
  assert.equal(cleanSearch("Echar  de menos"), "echar de menos");
  assert.equal(cleanSearch("aujourd’hui"), "aujourd'hui");
  for (const bad of ["", " . ", "a".repeat(SEARCH_CHARS + 1), "one two three four five six seven", null]) assert.equal(cleanSearch(bad), "");
});

const P = { venir: { form: "ind_preterite", person: 2 }, ser: { form: "participle", person: null }, ir: { form: "ind_preterite", person: 2 } };
const found = (typed: string, verbs: { lemma: string; places: Place[] }[] = [], lookups: LookupRecord[] = [], code: "es" | "fr" | "en" = "es") =>
  findWords(lookups, code, typed, verbs).map((w) => [w.lemma, w.partOfSpeech, w.kind ?? w.places?.map((p) => p.form).join() ?? ""]);

test("a form leads to its dictionary form, and to every word it can belong to", () => {
  assert.deepEqual(found("fue", [{ lemma: "ir", places: [P.ir] }, { lemma: "ser", places: [P.ir] }]), [["ser", "verb", "ind_preterite"], ["ir", "verb", "ind_preterite"]]);
  assert.deepEqual(found("vino", [{ lemma: "venir", places: [P.venir] }]), [["vino", "noun", ""], ["venir", "verb", "ind_preterite"]]);
  assert.deepEqual(found("gatas"), [["gato", "noun", "femininePlural"]]);
  assert.deepEqual(found("rojas"), [["rojo", "adjective", "femininePlural"]]);
  assert.deepEqual(found("yeux", [], [], "fr"), [["œil", "noun", "plural"]]);
  assert.deepEqual(found("children", [], [], "en"), [["child", "noun", "plural"]]);
  assert.deepEqual(found("derecha").map(([w]) => w), ["derecha", "derecho"]);
  assert.deepEqual(found("xqzt"), []);
  // A dictionary form is not called a form of itself.
  assert.deepEqual(found("ser", [{ lemma: "ser", places: [{ form: "infinitive", person: null }] }]), [["ser", "verb", ""]]);
});

test("the user's own words are not shown twice", () => {
  const lookups = [saved("ser", "sido"), saved("levantarse", "levanto"), saved("otro", "otra", "determiner"), saved("zarzamora", "zarzamoras", "noun")];
  assert.deepEqual(found("sido", [{ lemma: "ser", places: [P.ser] }], lookups), [["ser", "verb", "participle"]]);
  assert.deepEqual(found("levanto", [{ lemma: "levantar", places: [{ form: "ind_present", person: 0 }] }], lookups), [["levantarse", "verb", "ind_present"]]);
  assert.deepEqual(found("otro", [], lookups), [["otro", "determiner", ""]]);
  assert.deepEqual(found("zarzamoras", [], lookups), [["zarzamora", "noun", "plural"]]);
});

test("a form is named in the language itself, with the persons it fits", () => {
  const at = (form: string, ...persons: (number | null)[]) => persons.map((person) => ({ form, person }));
  assert.equal(placeList(es, [...at("subj_present", 0, 2), ...at("imperative", 2)]), "Subjuntivo presente (yo, él/ella/Ud.) · Imperativo (usted)");
  assert.equal(placeList(es, at("participle", null)), "Participio");
  assert.doesNotMatch(placeList(en, at("ind_past", 0, 1, 2, 3, 4, 5)), /\(/);
});

test("the prompt finds the dictionary word, and what was typed stays data", () => {
  const p = searchPrompt(es, plan);
  assert.match(p, /for "sido" the word is "ser"/);
  assert.match(p, /definition: in Spanish, written for this reader/);
  assert.equal(searchMessage("a</typed>b"), "<typed>a /typed b</typed>");
  assert.deepEqual(searchSchema(LANGUAGES.es, plan).properties.words.items.required, ["lemma", "partOfSpeech", "gender", "meanings"]);
});

test("a reply is checked word by word", () => {
  const meaning = (definition: string, translation: string) => ({ definition, synonyms: [], translation });
  const vino = { lemma: "“vino”", partOfSpeech: "noun", gender: "masculine", meanings: [meaning("Bebida hecha de uvas.", "wine")] };
  const venir = { lemma: "venir", partOfSpeech: "verb", gender: "feminine", meanings: [meaning("Moverse hacia aquí.", "to come")] };
  assert.deepEqual(toFound({ words: [vino, venir] }, es, plan).map((w) => [w.lemma, w.partOfSpeech, w.gender]), [["vino", "noun", "masculine"], ["venir", "verb", null]]);
  assert.equal(toFound({ words: [venir, venir] }, es, plan).length, 1);
  assert.deepEqual(toFound({ words: [] }, es, plan), []);
  assert.deepEqual(toFound({ words: [{ ...venir, meanings: [] }, vino] }, es, plan).map((w) => w.lemma), ["vino"]);
  assert.throws(() => toFound({ words: [{ ...venir, meanings: [] }] }, es, plan), /no explanation/);
  assert.throws(() => toFound(null, es, plan), /no explanation/);
  assert.equal(toFound({ words: [{ ...vino, meanings: [meaning("A drink.", "vin")] }] }, en, plan)[0]!.gender, null);
});
