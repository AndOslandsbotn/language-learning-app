import { test } from "node:test";
import assert from "node:assert/strict";
import { auxiliaryOf, fullTable, hasSeenForm, rows, unpack } from "../src/shared/conjugate.ts";
import { canDrill, isPart, judge, placesSeen, roundOf } from "../src/shared/drill.ts";
import { buildVerbIndex, findVerbs } from "../src/shared/find-verb.ts";
import { nounForms } from "../src/shared/forms.ts";
import { LANGUAGES } from "../src/shared/languages.ts";
import { findWords, buildIndex, noNames } from "../src/shared/match.ts";
import { ruleTable } from "../src/shared/rules.ts";
import { normalForm } from "../src/shared/strength.ts";
import { verbsOfApp } from "../src/shared/verbs/all.ts";
import { wordForms } from "../src/shared/word-forms.ts";
import { wordListOf } from "../src/shared/word-list.ts";

const it = LANGUAGES.it;
const table = (verb: string) => unpack(verb, ruleTable("it", verb)!);
const full = (verb: string) => fullTable(it, table(verb));
const index = buildVerbIndex(it, verbsOfApp("it"));
const lemmas = (word: string) => findVerbs(it, word, index).map((v) => v.lemma).sort().join(" ");

test("Italian: regular verbs and their spelling", () => {
  assert.deepEqual(full("parlare").ind_present, ["parlo", "parli", "parla", "parliamo", "parlate", "parlano"]);
  assert.equal(full("cercare").ind_present![1], "cerchi");
  assert.equal(full("mangiare").ind_future![0], "mangerò");
  assert.equal(full("sciare").ind_future![0], "scierò");
  assert.equal(full("studiare").ind_present![1], "studi");
  assert.equal(full("finire").ind_present![5], "finiscono");
  assert.equal(full("dormire").ind_present![0], "dormo");
  assert.equal(full("credere").past_participle![0], "creduto");
});

test("Italian: irregular verbs, also those made from another", () => {
  assert.equal(full("essere").subj_imperfect![3], "fossimo");
  assert.equal(full("fare").ind_preterite![5], "fecero");
  assert.equal(full("soddisfare").past_participle![0], "soddisfatto");
  assert.equal(full("proporre").ind_present![0], "propongo");
  assert.equal(full("volere").gerund![0], "volendo");
  assert.equal(full("produrre").ind_future![2], "produrrà");
  assert.deepEqual(full("potere").imperative, ["", "", "", "", "", ""]);
  assert.equal(ruleTable("it", "andarsene"), null);
});

test("Italian: compound tenses take avere or essere, and agree after essere", () => {
  assert.equal(full("parlare").ind_present_perfect![0], "ho parlato");
  assert.equal(full("andare").ind_present_perfect![0], "sono andato/a");
  assert.equal(full("andare").ind_present_perfect![3], "siamo andati/e");
  assert.equal(full("alzarsi").ind_pluperfect![2], "si era alzato/a");
  assert.equal(full("alzarsi").imperative![1], "alzati");
  assert.equal(auxiliaryOf(it, "lavarsi"), "essere");
  assert.equal(full("vedere").cond_past![5], "avrebbero visto");
});

test("Italian: the table has a pronoun on each line, and che before the congiuntivo", () => {
  const lines = (verb: string, code: string) => rows(it, code, full(verb), verb).map((r) => r.text);
  assert.equal(lines("parlare", "ind_present")[0], "io parlo");
  assert.equal(lines("parlare", "subj_present")[0], "che io parli");
  assert.equal(lines("parlare", "cond_present")[0], "io parlerei");
  assert.equal(lines("andare", "ind_present_perfect")[5], "loro sono andati/e");
});

test("Italian: the dictionary form of a form met in a text", () => {
  assert.equal(lemmas("andarono"), "andare");
  assert.equal(lemmas("vederlo"), "vedere");
  assert.equal(lemmas("dammi"), "dare");
  assert.equal(lemmas("portandoglielo"), "portare");
  assert.equal(lemmas("c'era"), "essere");
  assert.equal(lemmas("scritte"), "scrivere");
  assert.equal(lemmas("casa"), "");
});

test("Italian: a table has the form seen, with or without pronouns", () => {
  for (const [verb, form, code] of [["dire", "dimmi", "imperative"], ["vedere", "vederlo", "infinitive"], ["andare", "andate", "past_participle"], ["andare", "siamo andate", "ind_present_perfect"], ["avere", "l'ho", "ind_present"]] as const) {
    assert.ok(hasSeenForm(it, table(verb), { form: code, person: null, number: null }, form), `${verb} ${form}`);
  }
  assert.ok(!hasSeenForm(it, table("dire"), { form: "ind_present", person: null, number: null }, "parlo"));
});

test("Italian: the verb quiz", () => {
  assert.ok(canDrill("it", "parlare"));
  assert.ok(isPart(it, "ind_present"));
  assert.ok(isPart(it, "past_participle"));
  assert.equal(judge({ label: "io", answers: ["parlerò"] }, "io parlero"), "almost");
  const round = roundOf(it, table("andare"), "ind_present_perfect", {});
  assert.ok(round);
  assert.match(JSON.stringify(round), /è andato/);
  assert.match(JSON.stringify(round), /ha andato/);
  const [found] = findVerbs(it, "mangiato", index);
  const places = placesSeen(it, table("mangiare"), found!.places, "mangiato", "Ieri ho già mangiato la pizza.");
  assert.deepEqual(places.map((p) => p.form), ["ind_present_perfect"]);
});

test("Italian: plurals and feminines", () => {
  const of = (w: string, pos: "noun" | "adjective", women = false, g: "masculine" | "feminine" | null = null) => wordForms("it", w, pos, women, g).map((f) => f.form);
  assert.deepEqual(of("amico", "noun", true, "masculine"), ["amici", "amica", "amiche"]);
  assert.deepEqual(of("problema", "noun", false, "masculine"), ["problemi"]);
  assert.deepEqual(of("spiaggia", "noun", false, "feminine"), ["spiagge"]);
  assert.deepEqual(of("farmacia", "noun", false, "feminine"), ["farmacie"]);
  assert.deepEqual(of("uovo", "noun", false, "masculine"), ["uova"]);
  assert.deepEqual(of("città", "noun", false, "feminine"), []);
  assert.deepEqual(of("vacanze", "noun", false, "feminine"), []);
  assert.deepEqual(of("bianco", "adjective").slice(0, 3), ["bianca", "bianchi", "bianche"]);
  assert.ok(of("bianco", "adjective").includes("bianchissima"));
  assert.ok(of("bello", "adjective").includes("bel"));
  // Without knowing the gender, both plurals are looked for.
  assert.deepEqual(nounForms("it", "collega", "noun"), ["collega", "colleghe", "colleghi"]);
});

test("Italian: an article cut short is not part of the word", () => {
  assert.equal(normalForm("it", "dell'acqua", "noun"), "acqua");
  assert.equal(normalForm("it", "L’uomo", "noun"), "uomo");
  assert.equal(normalForm("it", "un'amica", "noun"), "amica");
  const words = findWords("Nell'anno dell'acqua c'era un uomo.", buildIndex([], "it", new Date()), noNames()).map((m) => m.form);
  assert.deepEqual(words, ["anno", "acqua", "era", "un", "uomo"]);
});

test("Italian: the word list has about 3,000 words, and every verb has a table", () => {
  const words = wordListOf("it").words;
  assert.ok(words.length > 3000);
  const none = words.filter((w) => w.partOfSpeech === "verb" && !ruleTable("it", w.lemma)).map((w) => w.lemma);
  assert.deepEqual(none.sort(), ["adempiere", "andarsene", "competere", "entrarci", "prudere", "starci"].sort());
});
