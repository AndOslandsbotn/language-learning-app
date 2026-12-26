import { test } from "node:test";
import assert from "node:assert/strict";
import { partsOf } from "../src/shared/compounds.ts";
import { fullTable, hasSeenForm, rows, unpack } from "../src/shared/conjugate.ts";
import { canDrill, countedMoods, isPart, judge, placesSeen, roundOf, tensePoints } from "../src/shared/drill.ts";
import { buildVerbIndex, findVerbs } from "../src/shared/find-verb.ts";
import { knownShare } from "../src/shared/known-share.ts";
import { chooseLanguage, grammarLine, LANGUAGES, learningCodes } from "../src/shared/languages.ts";
import { ruleTable } from "../src/shared/rules.ts";
import { voiceFor } from "../src/shared/speech.ts";
import { verbsOfApp } from "../src/shared/verbs/all.ts";
import { wordForms } from "../src/shared/word-forms.ts";
import { wordListOf } from "../src/shared/word-list.ts";

const nb = LANGUAGES.nb;
const table = (verb: string) => unpack(verb, ruleTable("nb", verb)!);
const line = (verb: string, code: string) => rows(nb, code, fullTable(nb, table(verb)), verb).map((r) => r.text).join("|");
const index = buildVerbIndex(nb, verbsOfApp("nb"));
const lemmas = (word: string) => findVerbs(nb, word, index).map((v) => v.lemma).sort().join(" ");

test("Norwegian: the groups of regular verbs", () => {
  const four = (v: string) => ["ind_present", "ind_past", "ind_present_perfect", "imperative"].map((c) => line(v, c)).join(", ");
  assert.equal(four("kaste"), "kaster, kastet / kasta, har kastet / kasta, kast");
  assert.equal(four("kjøpe"), "kjøper, kjøpte, har kjøpt, kjøp");
  assert.equal(four("møte"), "møter, møtte, har møtt, møt");
  assert.equal(four("sende"), "sender, sendte, har sendt, send");
  assert.equal(four("glemme"), "glemmer, glemte, har glemt, glem");
  assert.equal(four("leve"), "lever, levde, har levd, lev");
  assert.equal(four("bygge"), "bygger, bygde, har bygd, bygg");
  assert.equal(four("bo"), "bor, bodde, har bodd, bo");
  assert.equal(four("studere"), "studerer, studerte, har studert, studer");
});

test("Norwegian: irregular verbs, and those made from them", () => {
  assert.equal(line("være", "ind_present"), "er");
  assert.equal(line("være", "imperative"), "vær");
  assert.equal(line("beskrive", "ind_past"), "beskrev");
  assert.equal(line("forstå", "ind_past"), "forsto / forstod");
  assert.equal(line("spørre", "ind_present"), "spør");
  assert.equal(line("måtte", "ind_present"), "må");
  assert.equal(line("måtte", "imperative"), "");
});

test("Norwegian: compound tenses, the passive, seg and verbs in -s", () => {
  assert.equal(line("skrive", "ind_pluperfect"), "hadde skrevet");
  assert.equal(line("skrive", "conditional_perfect"), "skulle ha skrevet");
  assert.equal(line("skrive", "pass_present"), "skrives");
  assert.equal(line("skrive", "pass_past"), "ble skrevet");
  assert.equal(line("skrive", "pass_present_perfect"), "har blitt skrevet");
  assert.equal(line("bo", "pass_past") + line("komme", "pass_present_bli"), "");
  assert.equal(line("skynde seg", "ind_present"), "skynder seg");
  assert.equal(line("skynde seg", "imperative"), "skynd deg");
  assert.equal(line("synes", "ind_past"), "syntes");
});

test("Norwegian: the dictionary form of a form met in a text", () => {
  assert.equal(lemmas("gikk"), "gå");
  assert.equal(lemmas("kasta"), "kaste");
  assert.equal(lemmas("skyndet"), "skynde seg");
  assert.equal(lemmas("forsvant"), "forsvinne");
  assert.equal(lemmas("bordet"), "");
});

test("Norwegian: which tense a verb is in", () => {
  const seen = (word: string, sentence: string) => {
    const [v] = findVerbs(nb, word, index);
    return placesSeen(nb, table(v!.lemma), v!.places, word, sentence).map((p) => p.form).join();
  };
  assert.equal(seen("skrevet", "Hun har aldri skrevet en bok."), "ind_present_perfect");
  assert.equal(seen("skrevet", "Hun skulle ha skrevet en bok."), "conditional_perfect");
  assert.equal(seen("skrevet", "Hun ville ha skrevet en bok."), "conditional_perfect");
  assert.equal(seen("skrevet", "Boken ble skrevet i fjor."), "pass_past");
  assert.equal(seen("skrevet", "Boken har blitt skrevet om igjen."), "pass_present_perfect");
  assert.equal(seen("skrive", "Hun vil skrive et brev."), "future");
  assert.equal(seen("skrive", "Det er gøy å skrive."), "");
  assert.equal(seen("skrives", "Boken skrives nå."), "pass_present");
  assert.equal(seen("skrives", "Boken må skrives nå."), "");
});

test("Norwegian: the verb quiz has one form per tense", () => {
  assert.ok(canDrill("nb", "skrive"));
  assert.ok(!canDrill("nb", "måtte"));
  for (const verb of ["skrive", "kaste"]) for (const m of countedMoods(nb)) for (const tense of m.forms) {
    const { forms, participle } = roundOf(nb, table(verb), tense, {});
    for (const d of [forms, participle]) if (d) {
      assert.ok(isPart(nb, d.part), `${tense} ${d.part}`);
      assert.equal(d.slots.length, 1);
      assert.ok(d.pool.length > 2, `${tense}: ${d.pool}`);
      assert.ok(d.pool.includes(d.slots[0]!.answers[0]!));
    }
  }
  const { forms } = roundOf(nb, table("skrive"), "future", {});
  assert.deepEqual(forms!.slots, [{ label: "jeg", answers: ["skal", "vil"] }]);
  assert.ok(!forms!.pool.includes("vil"));
  const done = { written: "2026-01-01", days: [] };
  const drills = { "nb:bli": { parts: { pass_past: done } }, "nb:skrive": { parts: { past_participle: done } } };
  assert.equal(tensePoints(drills, nb, "skrive", "pass_past"), 10);
  assert.equal(judge({ label: "jeg", answers: ["kjøpte"] }, "kjopte"), "almost");
  assert.equal(judge({ label: "jeg", answers: ["kastet", "kasta"] }, "jeg kasta"), "right");
});

test("Norwegian: the grammar line has no person", () => {
  assert.equal(grammarLine(nb, { lemma: "gå", partOfSpeech: "verb", gender: null, verb: { form: "ind_past", person: null, number: null } }), "verb · gå — Preteritum");
  assert.ok(hasSeenForm(nb, table("kaste"), { form: "ind_past", person: null, number: null }, "kasta"));
  assert.ok(!hasSeenForm(nb, table("gå"), { form: "ind_past", person: null, number: null }, "gådde"));
});

test("Norwegian: nouns and adjectives with their endings", () => {
  const of = (w: string, pos: "noun" | "adjective", g: "masculine" | "feminine" | "neuter" | null = null) => wordForms("nb", w, pos, false, g).map((f) => f.form);
  assert.deepEqual(of("jente", "noun", "feminine").slice(0, 3), ["jenten", "jenter", "jentene"]);
  assert.ok(of("jente", "noun", "feminine").includes("jenta"));
  assert.ok(!of("time", "noun", "masculine").includes("tima"));
  assert.deepEqual(of("hus", "noun", "neuter").slice(0, 2), ["huset", "husene"]);
  assert.ok(!of("håp", "noun", "neuter").includes("håper"));
  assert.ok(of("bok", "noun", "feminine").includes("bøkene"));
  assert.ok(of("lærer", "noun", "masculine").includes("lærerne"));
  assert.ok(of("nøkkel", "noun", "masculine").includes("nøklene"));
  assert.ok(of("nummer", "noun", "neuter").includes("numre"));
  assert.ok(of("fordel", "noun", "masculine").includes("fordeler"));
  assert.deepEqual(of("stor", "adjective"), ["stort", "store", "større", "størst", "største"]);
  assert.deepEqual(of("morsom", "adjective").slice(0, 3), ["morsomt", "morsomme", "morsommere"]);
  assert.ok(of("vakker", "adjective").includes("vakre"));
  assert.ok(!of("viktig", "adjective").includes("viktigt"));
});

test("Norwegian: words made of other words", () => {
  const parts = (w: string) => partsOf("nb", w)?.map((p) => p.lemma).join(" + ") ?? null;
  assert.equal(parts("skolebuss"), "skole + buss");
  assert.equal(parts("skolebussene"), "skole + buss");
  assert.equal(parts("arbeidsrom"), "arbeid + rom");
  assert.equal(parts("hus"), null);
  assert.deepEqual(knownShare([["skolebuss", 2]], new Set(["skole", "buss"]), "nb"), { known: 2, total: 2 });
});

test("Norwegian: found as no, nb and nn, also when taken for Danish; not learned as the main language", () => {
  assert.equal(chooseLanguage(null, "no-NO"), "nb");
  assert.equal(chooseLanguage({ isReliable: true, languages: [{ language: "da", percentage: 90 }] }, "nb-NO"), "nb");
  assert.equal(chooseLanguage({ isReliable: true, languages: [{ language: "da", percentage: 90 }] }, "da"), "da");
  assert.deepEqual(learningCodes({ languages: { nb: {}, es: {} }, native: "nb" }), ["es"]);
  assert.deepEqual(learningCodes({ languages: { nb: {}, es: {} }, native: "en" }), ["es", "nb"]);
  const voice = { lang: "no_NO", name: "Norsk", localService: true };
  assert.equal(voiceFor([{ lang: "sv-SE", name: "Svenska", localService: true }, voice], "nb"), voice);
});

test("Norwegian: the word list has about 3,000 words, and every verb has a table", () => {
  const { words } = wordListOf("nb");
  assert.ok(words.length > 2800, String(words.length));
  assert.deepEqual(words.filter((w) => w.partOfSpeech === "verb" && !ruleTable("nb", w.lemma)).map((w) => w.lemma).sort(), []);
});
