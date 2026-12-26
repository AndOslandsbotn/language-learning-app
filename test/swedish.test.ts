import { test } from "node:test";
import assert from "node:assert/strict";
import { partsOf } from "../src/shared/compounds.ts";
import { fullTable, hasSeenForm, rows, unpack } from "../src/shared/conjugate.ts";
import { canDrill, countedMoods, isPart, judge, placesSeen, roundOf, tensePoints } from "../src/shared/drill.ts";
import { buildVerbIndex, findVerbs } from "../src/shared/find-verb.ts";
import { knownShare } from "../src/shared/known-share.ts";
import { grammarLine, LANGUAGES } from "../src/shared/languages.ts";
import { inEnglish } from "../src/shared/quiz.ts";
import { ruleTable } from "../src/shared/rules.ts";
import { verbsOfApp } from "../src/shared/verbs/all.ts";
import { wordForms } from "../src/shared/word-forms.ts";
import { wordListOf } from "../src/shared/word-list.ts";

const sv = LANGUAGES.sv;
const table = (verb: string) => unpack(verb, ruleTable("sv", verb)!);
const line = (verb: string, code: string) => rows(sv, code, fullTable(sv, table(verb)), verb).map((r) => r.text).join("|");
const index = buildVerbIndex(sv, verbsOfApp("sv"));
const lemmas = (word: string) => findVerbs(sv, word, index).map((v) => v.lemma).sort().join(" ");

test("Swedish: the groups of regular verbs", () => {
  const three = (v: string) => ["ind_present", "ind_past", "ind_present_perfect"].map((c) => line(v, c)).join(", ");
  assert.equal(three("tala"), "talar, talade, har talat");
  assert.equal(three("ringa"), "ringer, ringde, har ringt");
  assert.equal(three("köpa"), "köper, köpte, har köpt");
  assert.equal(three("bo"), "bor, bodde, har bott");
  assert.equal(three("köra"), "kör, körde, har kört");
  assert.equal(three("glömma"), "glömmer, glömde, har glömt");
  assert.equal(three("leda"), "leder, ledde, har lett");
  assert.equal(three("använda"), "använder, använde, har använt");
  assert.equal(three("avsluta"), "avslutar, avslutade, har avslutat");
});

test("Swedish: irregular verbs, and those made from them", () => {
  assert.equal(line("vara", "ind_present"), "är");
  assert.equal(line("beskriva", "ind_past"), "beskrev");
  assert.equal(line("beskriva", "past_participle"), "beskriven / beskrivet / beskrivna");
  assert.equal(line("förstå", "ind_past"), "förstod");
  assert.equal(line("lägga", "ind_past"), "la / lade");
  assert.equal(line("måste", "ind_present"), "måste");
  assert.equal(line("måste", "future"), "");
});

test("Swedish: compound tenses, the passive, sig and verbs in -s", () => {
  assert.equal(line("skriva", "ind_pluperfect"), "hade skrivit");
  assert.equal(line("skriva", "conditional_perfect"), "skulle ha skrivit");
  assert.equal(line("skriva", "pass_present"), "skrivs");
  assert.equal(line("skriva", "pass_present_perfect"), "har skrivits");
  assert.equal(line("läsa", "pass_present"), "läses");
  assert.equal(line("bo", "pass_present") && line("komma", "pass_present"), "");
  assert.equal(line("bry sig", "ind_present"), "bryr sig");
  assert.equal(line("bry sig", "ind_present_perfect"), "har brytt sig");
  assert.equal(line("hoppas", "ind_past"), "hoppades");
});

test("Swedish: the dictionary form of a form met in a text", () => {
  assert.equal(lemmas("gick"), "gå");
  assert.equal(lemmas("skrivits"), "skriva");
  assert.equal(lemmas("brydde"), "bry sig");
  assert.equal(lemmas("köpta"), "köpa");
  assert.equal(lemmas("hus"), "");
});

test("Swedish: which tense a verb is in", () => {
  const seen = (word: string, sentence: string) => {
    const [v] = findVerbs(sv, word, index);
    return placesSeen(sv, table(v!.lemma), v!.places, word, sentence).map((p) => p.form).join();
  };
  assert.equal(seen("skrivit", "Hon har aldrig skrivit en bok."), "ind_present_perfect");
  assert.equal(seen("skrivit", "Hon skulle ha skrivit en bok."), "conditional_perfect");
  assert.equal(seen("skriva", "Nu ska jag skriva ett brev."), "future");
  assert.equal(seen("skriva", "Det är roligt att skriva."), "");
  assert.equal(seen("skrivs", "Boken skrivs nu."), "pass_present");
  assert.equal(seen("skrev", "Hon skrev en bok."), "ind_past");
});

test("Swedish: the verb quiz has one form per tense", () => {
  assert.ok(canDrill("sv", "skriva"));
  assert.ok(!canDrill("sv", "måste"));
  for (const m of countedMoods(sv)) for (const tense of m.forms) {
    const { forms, participle } = roundOf(sv, table("skriva"), tense, {});
    for (const d of [forms, participle]) if (d) {
      assert.ok(isPart(sv, d.part), `${tense} ${d.part}`);
      assert.equal(d.slots.length, 1);
      assert.ok(d.pool.length > 2, `${tense}: ${d.pool}`);
      assert.ok(d.pool.includes(d.slots[0]!.answers[0]!));
    }
  }
  const { forms, participle } = roundOf(sv, table("skriva"), "ind_present_perfect", {});
  assert.deepEqual(forms!.slots, [{ label: "jag", answers: ["har"] }]);
  assert.deepEqual(participle!.slots, [{ label: "jag har", answers: ["skrivit"] }]);
  const done = { written: "2026-01-01", days: [] };
  const drills = { "sv:ha": { parts: { ind_present_perfect: done } }, "sv:skriva": { parts: { supine: done } } };
  assert.equal(tensePoints(drills, sv, "skriva", "ind_present_perfect"), 10);
  assert.equal(judge({ label: "jag", answers: ["är"] }, "jag ar"), "almost");
});

test("Swedish: the grammar line has no person", () => {
  assert.equal(grammarLine(sv, { lemma: "gå", partOfSpeech: "verb", gender: null, verb: { form: "ind_past", person: null, number: null } }), "verb · gå — Preteritum");
  assert.ok(hasSeenForm(sv, table("gå"), { form: "ind_past", person: null, number: null }, "gick"));
  assert.ok(!hasSeenForm(sv, table("gå"), { form: "ind_past", person: null, number: null }, "gådde"));
});

test("Swedish: nouns and adjectives with their endings", () => {
  const of = (w: string, pos: "noun" | "adjective", g: "common" | "neuter" | null = null) => wordForms("sv", w, pos, false, g).map((f) => f.form);
  assert.deepEqual(of("flicka", "noun", "common").slice(0, 3), ["flickan", "flickor", "flickorna"]);
  assert.deepEqual(of("hus", "noun", "neuter").slice(0, 2), ["huset", "husen"]);
  assert.ok(of("flicka", "noun", "common").includes("flickornas"));
  assert.ok(of("nyckel", "noun", "common").includes("nycklarna"));
  assert.ok(of("fönster", "noun", "neuter").includes("fönstret"));
  assert.ok(of("sten", "noun", "common").includes("stenar"));
  assert.ok(of("bok", "noun", "common").includes("böckerna"));
  assert.deepEqual(of("stor", "adjective"), ["stort", "stora", "större", "störst", "största"]);
  assert.ok(of("vacker", "adjective").includes("vackra"));
  assert.ok(of("röd", "adjective").includes("rött"));
});

test("Swedish: words made of other words", () => {
  const parts = (w: string) => partsOf("sv", w)?.map((p) => p.lemma).join(" + ") ?? null;
  assert.equal(parts("skolbuss"), "skola + buss");
  assert.equal(parts("skolbussen"), "skola + buss");
  assert.equal(parts("arbetsrum"), "arbete + rum");
  assert.equal(parts("hus"), null);
  assert.equal(parts("xyzbuss"), null);
  assert.deepEqual(knownShare([["skolbuss", 2], ["buss", 1]], new Set(["skola", "buss"]), "sv"), { known: 3, total: 3 });
  assert.deepEqual(knownShare([["skolbuss", 2], ["buss", 1]], new Set(["buss"]), "sv"), { known: 1, total: 3 });
  assert.equal(partsOf("es", "casaperro"), null);
});

test("Swedish is not taken for English", () => {
  assert.ok(!inEnglish("Is for barn har mycket socker.", "nb"));
  assert.ok(inEnglish("The food that you eat in the morning.", "sv"));
});

test("Swedish: the word list has about 3,000 words, and every verb has a table", () => {
  const { words } = wordListOf("sv");
  assert.ok(words.length > 2900, String(words.length));
  assert.deepEqual(words.filter((w) => w.partOfSpeech === "verb" && !ruleTable("sv", w.lemma)).map((w) => w.lemma).sort(), ["närvara", "skulle"]);
});
