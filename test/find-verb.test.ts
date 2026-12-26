import { test } from "node:test";
import assert from "node:assert/strict";
import { fullTable, unpack } from "../src/shared/conjugate.ts";
import { buildVerbIndex, findVerbs, placeNames, type VerbIndex } from "../src/shared/find-verb.ts";
import { LANGUAGE_CODES, LANGUAGES, type LangCode } from "../src/shared/languages.ts";
import { ruleTable } from "../src/shared/rules.ts";
import { BUILT_IN_VERBS, verbsOfApp } from "../src/shared/verbs/all.ts";
import { MORE_VERBS, REGULAR_VERBS } from "../src/shared/verbs/more.ts";

const indexes = {} as Record<LangCode, VerbIndex>;
for (const code of LANGUAGE_CODES) indexes[code] = buildVerbIndex(LANGUAGES[code], verbsOfApp(code));
const find = (code: LangCode, word: string) => findVerbs(LANGUAGES[code], word, indexes[code]);
const lemmas = (code: LangCode, word: string) => find(code, word).map((v) => v.lemma).sort().join(" ");

test("every listed verb is in one list only, and the rules can conjugate the regular ones", () => {
  for (const code of ["es", "fr", "en"] as const) {
    const more = code === "en" ? {} : MORE_VERBS[code];
    const names = [...Object.keys(BUILT_IN_VERBS[code]!), ...REGULAR_VERBS[code]];
    assert.equal(new Set(names).size, names.length, `${code}: a verb is listed twice`);
    for (const v of REGULAR_VERBS[code]) assert.ok(ruleTable(code, v), `${code} ${v}`);
    for (const [v, t] of Object.entries(more)) {
      assert.equal(t.infinitive, v);
      for (const f of LANGUAGES[code].verbForms) {
        if (!f.compoundOf && !f.madeFrom) assert.equal(t[f.code]?.split("|").length, f.finite ? 6 : 1, `${v} ${f.code}`);
      }
      assert.doesNotMatch(JSON.stringify(t), /undefined/, v);
    }
  }
});

test("irregular verbs made from a pattern or another verb", () => {
  const form = (code: "es" | "fr", verb: string, tense: string, i = 0) =>
    fullTable(LANGUAGES[code], unpack(verb, MORE_VERBS[code][verb]!))[tense]![i];
  assert.equal(form("es", "cerrar", "ind_present"), "cierro");
  assert.equal(form("es", "dormir", "ind_preterite", 2), "durmió");
  assert.equal(form("es", "torcer", "ind_present"), "tuerzo");
  assert.equal(form("es", "resolver", "ind_present_perfect"), "he resuelto");
  assert.equal(form("es", "enviar", "subj_present", 5), "envíen");
  assert.equal(form("es", "reunir", "ind_present", 2), "reúne");
  assert.equal(form("es", "construir", "ind_preterite", 5), "construyeron");
  assert.equal(form("es", "construir", "ind_imperfect", 0), "construía");
  assert.equal(form("es", "obtener", "imperative", 1), "obtén");
  assert.equal(form("es", "proponer", "imperative", 1), "propón");
  assert.equal(form("fr", "prévenir", "ind_present_perfect"), "ai prévenu");
  assert.equal(form("fr", "parvenir", "ind_present_perfect"), "suis parvenu(e)");
  assert.equal(form("fr", "atteindre", "ind_present", 3), "atteignons");
  assert.equal(form("fr", "accueillir", "ind_future"), "accueillerai");
  assert.equal(form("fr", "apercevoir", "past_participle"), "aperçu");
});

test("a form leads to its verb, or to each verb it can belong to", () => {
  assert.equal(lemmas("es", "fuimos"), "ir ser");
  assert.equal(lemmas("es", "Dijeron"), "decir");
  assert.equal(lemmas("es", "dijese"), "decir");
  assert.equal(lemmas("es", "creo"), "crear creer");
  assert.equal(lemmas("es", "construyó"), "construir");
  assert.equal(lemmas("es", "abiertas"), "abrir");
  assert.equal(lemmas("fr", "j’aurai"), "avoir");
  assert.equal(lemmas("fr", "suis"), "suivre être");
  assert.equal(lemmas("fr", "a-t-il"), "avoir");
  assert.equal(lemmas("fr", "prises"), "prendre");
  assert.equal(lemmas("en", "was"), "be");
  assert.equal(lemmas("en", "didn't"), "do");
  assert.equal(lemmas("en", "won’t"), "will");
  assert.equal(lemmas("en", "found"), "find found");
  assert.equal(lemmas("en", "travelled"), "travel");
});

test("Spanish pronouns behind the verb", () => {
  assert.equal(lemmas("es", "diciéndome"), "decir");
  assert.equal(lemmas("es", "hablarles"), "hablar");
  assert.equal(lemmas("es", "comprárselo"), "comprar");
  assert.equal(lemmas("es", "escúchame"), "escuchar");
});

test("a word that is no form of a known verb gives nothing", () => {
  for (const w of ["perro", "mesa", "novela", "gente", "clase", "escuela", "contrabando", "fui a"]) assert.equal(lemmas("es", w), "", w);
  for (const w of ["maison", "chien", "bonjour"]) assert.equal(lemmas("fr", w), "", w);
  for (const w of ["house", "bridge", "beautiful"]) assert.equal(lemmas("en", w), "", w);
});

test("the places in the table, and what they are called", () => {
  const [be] = find("en", "were");
  assert.deepEqual(be!.places.filter((p) => p.form === "ind_past").map((p) => p.person), [1, 3, 4, 5]);
  assert.equal(be!.places.filter((p) => p.form === "subj_past").length, 6);
  assert.equal(placeNames(LANGUAGES.en, be!.places), "Past simple");
  assert.equal(placeNames(LANGUAGES.es, find("es", "digo")[0]!.places), "Indicativo presente, 1.ª persona del singular (yo)");
  assert.equal(placeNames(LANGUAGES.es, find("es", "diciendo")[0]!.places), "Gerundio");
});
