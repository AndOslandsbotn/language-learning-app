import { test } from "node:test";
import assert from "node:assert/strict";
import { chooseLanguage, grammarLine, LANGUAGES, typeName } from "../src/shared/languages.ts";

const es = LANGUAGES.es;
const fr = LANGUAGES.fr;

test("Spanish grammar line uses the full form name and the person", () => {
  assert.equal(
    grammarLine(es, {
      lemma: "decir",
      partOfSpeech: "verb",
      gender: null,
      verb: { form: "imperative", person: 2, number: "singular" },
    }),
    "verbo · decir — Imperativo, 2.ª persona del singular (tú)",
  );
  assert.equal(
    grammarLine(es, {
      lemma: "prever",
      partOfSpeech: "verb",
      gender: null,
      verb: { form: "subj_pluperfect", person: 3, number: "singular" },
    }),
    "verbo · prever — Subjuntivo pretérito pluscuamperfecto, 3.ª persona del singular (él, ella, usted)",
  );
});

test("French grammar line, including forms without person", () => {
  assert.equal(
    grammarLine(fr, {
      lemma: "faire",
      partOfSpeech: "verb",
      gender: null,
      verb: { form: "ind_preterite", person: 3, number: "singular" },
    }),
    "verbe · faire — Indicatif passé simple, 3e personne du singulier (il, elle, on)",
  );
  assert.equal(
    grammarLine(fr, { lemma: "freiner", partOfSpeech: "verb", gender: null, verb: { form: "infinitive", person: null, number: null } }),
    "verbe · freiner — Infinitif présent",
  );
  assert.equal(fr.person(1, "plural"), "1re personne du pluriel (nous)");
});

test("nouns show their gender, phrases show as locución/locution", () => {
  assert.equal(grammarLine(es, { lemma: "carencia", partOfSpeech: "noun", gender: "feminine", verb: null }), "sustantivo femenino · carencia");
  assert.equal(grammarLine(fr, { lemma: "au fur et à mesure", partOfSpeech: "phrase", gender: null, verb: null }), "locution · au fur et à mesure");
  assert.equal(typeName(fr, "noun", "masculine"), "nom masculin");
  assert.equal(typeName(es, "noun", null), "sustantivo");
});

test("every verb form code is unique within its language", () => {
  for (const lang of [es, fr]) {
    const codes = lang.verbForms.map((f) => f.code);
    assert.equal(new Set(codes).size, codes.length, lang.code);
  }
});

test("language choice: a reliable detection wins, else the page's language, else the best guess", () => {
  const det = (language: string, isReliable: boolean) => ({ isReliable, languages: [{ language, percentage: 90 }] });
  assert.equal(chooseLanguage(det("fr", true), "es"), "fr");
  assert.equal(chooseLanguage(det("fr", false), "es-ES"), "es");
  assert.equal(chooseLanguage(det("en", false), null), "en");
  assert.equal(chooseLanguage(det("und", false), null), null);
  assert.equal(chooseLanguage(null, "fr-FR"), "fr");
});
