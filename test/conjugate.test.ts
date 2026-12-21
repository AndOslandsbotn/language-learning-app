import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkTable,
  elide,
  fullTable,
  moodOf,
  personIndex,
  rows,
  seForm,
  simpleForms,
  tenseName,
  unpack,
} from "../src/shared/conjugate.ts";
import { LANGUAGES } from "../src/shared/languages.ts";
import { ES_VERBS } from "../src/shared/verbs/es.ts";
import { FR_VERBS } from "../src/shared/verbs/fr.ts";
import { conjugationSchema } from "../src/hints/conjugation.ts";

const es = LANGUAGES.es;
const fr = LANGUAGES.fr;
const table = (lang: typeof es, verbs: typeof ES_VERBS, verb: string) => fullTable(lang, unpack(verb, verbs[verb]));
const texts = (lang: typeof es, verbs: typeof ES_VERBS, verb: string, code: string) =>
  rows(lang, code, table(lang, verbs, verb), verb).map((r) => r.text);

test("every built-in table has all simple forms, six persons each", () => {
  for (const [lang, verbs] of [[es, ES_VERBS], [fr, FR_VERBS]] as const) {
    assert.ok(Object.keys(verbs).length >= 80, lang.code);
    for (const [verb, packed] of Object.entries(verbs)) {
      for (const f of simpleForms(lang)) {
        const forms = packed[f.code]?.split("|");
        assert.ok(forms, `${verb} ${f.code}`);
        assert.equal(forms.length, f.finite ? 6 : 1, `${verb} ${f.code}`);
      }
      if (verb !== "falloir") assert.ok(packed.ind_present.split("|").every(Boolean), verb);
    }
  }
});

test("Spanish rules: spelling and stem changes", () => {
  const t = (v: string) => table(es, ES_VERBS, v);
  assert.equal(t("buscar").ind_preterite[0], "busqué");
  assert.equal(t("empezar").ind_preterite[0], "empecé");
  assert.equal(t("empezar").subj_present[0], "empiece");
  assert.equal(t("pagar").subj_present[3], "paguemos");
  assert.equal(t("jugar").subj_present[0], "juegue");
  assert.equal(t("dirigir").ind_present[0], "dirijo");
  assert.deepEqual(t("seguir").subj_present, ["siga", "sigas", "siga", "sigamos", "sigáis", "sigan"]);
  assert.equal(t("pedir").ind_preterite[2], "pidió");
  assert.equal(t("pedir").gerund[0], "pidiendo");
  assert.equal(t("morir").ind_preterite[5], "murieron");
  assert.equal(t("morir").participle[0], "muerto");
  assert.equal(t("leer").ind_preterite[2], "leyó");
  assert.equal(t("oír").gerund[0], "oyendo");
  assert.equal(t("producir").ind_preterite[5], "produjeron");
  assert.equal(t("mantener").imperative[1], "mantén");
  assert.equal(t("llevar").subj_future[3], "lleváremos");
  assert.equal(t("parecer").ind_future[4], "pareceréis");
});

test("Spanish compound tenses and the -se subjunctive", () => {
  assert.equal(seForm("dijéramos"), "dijésemos");
  assert.equal(seForm("hablarais"), "hablaseis");
  const t = table(es, ES_VERBS, "decir");
  assert.equal(t.subj_imperfect[0], "dijera / dijese");
  assert.equal(t.subj_pluperfect[2], "hubiera dicho");
  assert.equal(t.ind_present_perfect[3], "hemos dicho");
  assert.deepEqual(texts(es, ES_VERBS, "decir", "imperative"), [
    "di (tú)", "diga (usted)", "digamos (nosotros)", "decid (vosotros)", "digan (ustedes)",
  ]);
  const acordarse = fullTable(es, {
    lemma: "acordarse",
    forms: { ind_present: ["me acuerdo", "te acuerdas", "se acuerda", "nos acordamos", "os acordáis", "se acuerdan"], participle: ["acordado"] },
  });
  assert.equal(acordarse.ind_present_perfect[0], "me he acordado");
});

test("French rules: spelling, stems and auxiliaries", () => {
  const t = (v: string) => table(fr, FR_VERBS, v);
  assert.equal(t("manger").ind_present[3], "mangeons");
  assert.equal(t("manger").ind_preterite[5], "mangèrent");
  assert.equal(t("commencer").ind_imperfect[0], "commençais");
  assert.equal(t("appeler").ind_present[0], "appelle");
  assert.equal(t("acheter").ind_future[0], "achèterai");
  assert.equal(t("envoyer").ind_future[0], "enverrai");
  assert.equal(t("finir").subj_present[0], "finisse");
  assert.equal(t("vivre").past_participle[0], "vécu");
  assert.equal(t("naître").ind_preterite[2], "naquit");
  assert.deepEqual(t("valoir").subj_present, ["vaille", "vailles", "vaille", "valions", "valiez", "vaillent"]);
  assert.equal(t("ouvrir").imperative[1], "ouvre");
  assert.equal(t("aller").ind_present_perfect[0], "suis allé(e)");
  assert.equal(t("aller").ind_present_perfect[4], "êtes allé(e)(s)");
  assert.equal(t("faire").ind_present_perfect[5], "ont fait");
  assert.equal(t("prendre").gerund[0], "en prenant");
});

test("French pronouns: elision, que, and pronominal verbs", () => {
  assert.equal(elide("je", "ai dit"), "j'ai dit");
  assert.equal(elide("que", "il/elle dise"), "qu'il/elle dise");
  assert.equal(elide("je", "hais", true), "je hais");
  assert.deepEqual(texts(fr, FR_VERBS, "faire", "ind_present_perfect").slice(0, 1), ["j'ai fait"]);
  assert.deepEqual(texts(fr, FR_VERBS, "faire", "subj_present").slice(0, 3), ["que je fasse", "que tu fasses", "qu'il/elle fasse"]);
  assert.deepEqual(texts(fr, FR_VERBS, "faire", "imperative"), ["fais", "faisons", "faites"]);
  assert.deepEqual(texts(fr, FR_VERBS, "se rendre", "ind_present_perfect").slice(1, 3), [
    "tu t'es rendu(e)", "il/elle s'est rendu(e)",
  ]);
  assert.deepEqual(texts(fr, FR_VERBS, "se rendre", "infinitive_past"), ["s'être rendu(e)"]);
  assert.deepEqual(texts(fr, FR_VERBS, "falloir", "ind_present"), ["il/elle faut"]);
});

test("helpers for the popup: person, mood tab and tense name", () => {
  assert.equal(personIndex({ form: "imperative", person: 2, number: "singular" }), 1);
  assert.equal(personIndex({ form: "ind_present", person: 3, number: "plural" }), 5);
  assert.equal(personIndex({ form: "infinitive", person: null, number: null }), null);
  assert.equal(moodOf(es, "subj_pluperfect").name, "Subjuntivo");
  assert.equal(moodOf(fr, "cond_past").name, "Conditionnel");
  assert.equal(tenseName(es, moodOf(es, "ind_imperfect"), "ind_imperfect"), "Pretérito imperfecto");
  assert.equal(tenseName(fr, moodOf(fr, "cond_present"), "cond_present"), "Présent");
  assert.equal(tenseName(es, moodOf(es, "imperative"), "imperative"), "Imperativo");
});

test("a conjugation reply is checked before it is saved", () => {
  const good = Object.fromEntries(
    simpleForms(es).map((f) => [f.code, f.finite ? ["a", "b", "c", "d", "e", "f"] : "x"]),
  );
  assert.equal(checkTable(es, "x", good).forms.ind_present.length, 6);
  assert.throws(() => checkTable(es, "x", { ...good, ind_present: ["a"] }));
  assert.throws(() => checkTable(es, "x", null));
  assert.equal(checkTable(fr, "x", { ...Object.fromEntries(simpleForms(fr).map((f) => [f.code, f.finite ? ["a", "", "", "", "", ""] : "x"])), auxiliary: "être" }).auxiliary, "être");
  assert.deepEqual([...conjugationSchema(fr).required].includes("auxiliary"), true);
});
