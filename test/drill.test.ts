import { test } from "node:test";
import assert from "node:assert/strict";
import { auxiliaryOf, AVOIR, unpack } from "../src/shared/conjugate.ts";
import {
  canDrill, columnName, countedMoods, isPart, judge, knownIn, mergeDrills, namingOf, nextTense, partPoints, placesSeen, readDrills, roundOf, shortName, tensePoints, withResult, type Drills,
} from "../src/shared/drill.ts";
import { buildVerbIndex, findVerbs } from "../src/shared/find-verb.ts";
import { LANGUAGES } from "../src/shared/languages.ts";
import { ruleTable } from "../src/shared/rules.ts";
import { applyRows, rowFor, type LocalData } from "../src/shared/sync.ts";
import { ES_VERBS } from "../src/shared/verbs/es.ts";
import { EN_VERBS } from "../src/shared/verbs/en.ts";
import { FR_VERBS } from "../src/shared/verbs/fr.ts";

const { es, fr } = LANGUAGES;
const table = (lang: "es" | "fr", lemma: string) => unpack(lemma, (lang === "es" ? ES_VERBS : FR_VERBS)[lemma] ?? ruleTable(lang, lemma)!);
const first = () => 0;
const tenses = (lang: typeof es) => countedMoods(lang).flatMap((m) => m.forms);

test("14 Spanish and 12 French tenses count, each with a short name", () => {
  assert.deepEqual(countedMoods(es).map((m) => m.forms.length), [9, 4, 1]);
  assert.deepEqual(countedMoods(fr).map((m) => m.forms.length), [7, 2, 2, 1]);
  for (const lang of [es, fr]) for (const f of tenses(lang)) assert.notEqual(shortName(lang, f), f);
  assert.deepEqual(["ind_present", "participle", "ind_present_perfect", "subj_future", "gerund", "x"].map((p) => isPart(es, p)), [true, true, false, false, false, false]);
});

test("two days without mistakes, or writing it once, make a tense known", () => {
  let v = withResult(undefined, "ind_present", "2026-12-24", false, false);
  v = withResult(v, "ind_present", "2026-12-24", false, false);
  const points = () => partPoints({ "es:tener": v }, "es", "tener", "ind_present");
  assert.equal(points(), 5); // twice on one day is once
  v = withResult(v, "ind_present", "2026-12-26", false, false);
  assert.equal(points(), 10);
  assert.deepEqual(withResult(v, "ind_present", "2026-12-29", false, false), v); // no more days than count
  assert.equal(partPoints({ "es:ir": withResult(undefined, "ind_future", "2026-12-24", true, false) }, "es", "ir", "ind_future"), 10);
});

test("a compound tense is known when the auxiliary and the participle both are", () => {
  const full = { days: [], written: "2026-12-24" };
  const half = { days: ["2026-12-24"] };
  const drills: Drills = {
    "es:haber": { parts: { ind_present: full, ind_imperfect: half } },
    "es:tener": { parts: { participle: full, ind_present: full } },
    "es:hacer": { parts: { participle: half } },
  };
  const at = (lemma: string, tense: string) => tensePoints(drills, es, lemma, tense);
  assert.deepEqual([at("tener", "ind_present_perfect"), at("tener", "ind_pluperfect"), at("tener", "ind_future_perfect")], [10, 5, 0]);
  assert.deepEqual([at("hacer", "ind_present_perfect"), at("ir", "ind_present_perfect")], [5, 0]);
  assert.equal(knownIn(drills, es, "tener", tenses(es)), 2);
  assert.equal(nextTense(drills, es, "tener"), "ind_imperfect");
  // French goes by the verb's own auxiliary.
  const french: Drills = { "fr:être": { parts: { ind_present: full } }, "fr:aller": { parts: { past_participle: full }, etre: true }, "fr:manger": { parts: { past_participle: full } } };
  assert.deepEqual(["aller", "manger"].map((v) => tensePoints(french, fr, v, "ind_present_perfect")), [10, 0]);
  assert.deepEqual([auxiliaryOf(fr, "se lever"), auxiliaryOf(fr, "manger"), auxiliaryOf(es, "ir")], ["être", "avoir", "haber"]);
});

test("the forms of a round: six places, with wrong forms among them", () => {
  const { forms, participle } = roundOf(es, table("es", "tener"), "ind_preterite", {}, first);
  assert.equal(participle, null);
  assert.deepEqual(forms!.slots.map((s) => s.answers[0]), ["tuve", "tuviste", "tuvo", "tuvimos", "tuvisteis", "tuvieron"]);
  assert.deepEqual(forms!.slots.map((s) => s.label).slice(0, 2), ["yo", "tú"]);
  assert.equal(forms!.pool.length, 9);
  assert.deepEqual(roundOf(es, table("es", "tener"), "subj_imperfect", {}).forms!.slots[0]!.answers, ["tuviera", "tuviese"]);
  assert.deepEqual(roundOf(fr, unpack("avoir", AVOIR), "subj_present", {}).forms!.slots.map((s) => s.label), ["que j'", "que tu", "qu'il/elle", "que nous", "que vous", "qu'ils/elles"]);
  assert.deepEqual(roundOf(es, table("es", "decir"), "imperative", {}).forms!.slots[0], { label: "(tú)", answers: ["di"] });
});

test("every tense of every verb the app came with gives a round that can be solved", () => {
  for (const [lang, verbs] of [[es, ES_VERBS], [fr, FR_VERBS]] as const) {
    for (const lemma of Object.keys(verbs)) {
      for (const tense of tenses(lang)) {
        const round = roundOf(lang, table(lang.code as "es", lemma), tense, {});
        for (const d of [round.forms, round.participle]) {
          if (!d) continue;
          const pool = [...d.pool];
          for (const s of d.slots) {
            const i = pool.indexOf(s.answers[0]!);
            assert.ok(i >= 0 && s.label && !s.label.includes("undefined"), `${lemma} ${tense} ${JSON.stringify(s)}`);
            pool.splice(i, 1);
          }
          assert.ok(!pool.some((p) => !p || d.slots.some((s) => s.answers.includes(p))), `${lemma} ${tense} ${pool}`);
          assert.ok(isPart(lang, d.part), d.part);
        }
      }
    }
  }
});

test("a compound tense asks only for what is not known yet", () => {
  const full = { days: [], written: "2026-12-24" };
  const parts = (drills: Drills, lang = es, verb = table("es", "tener")) => {
    const r = roundOf(lang, verb, "ind_present_perfect", drills, first);
    return [r.forms && `${r.forms.lemma} ${r.forms.part}`, r.participle && `${r.participle.lemma} ${r.participle.part}`];
  };
  const both = ["haber ind_present", "tener participle"];
  const haber = { "es:haber": { parts: { ind_present: full } } };
  const tenido = { "es:tener": { parts: { participle: full } } };
  assert.deepEqual([parts({}), parts(haber), parts(tenido), parts({ ...haber, ...tenido })], [both, [null, both[1]], [both[0], null], both]);
  assert.deepEqual(parts({}, fr, table("fr", "aller")), ["être ind_present", "aller past_participle"]);

  const ask = (lang: typeof es, lemma: string) => roundOf(lang, table(lang.code as "es", lemma), "ind_present_perfect", {}, first).participle!;
  const tener = ask(es, "tener");
  assert.deepEqual([tener.slots[0]!.label, tener.slots[0]!.answers, [...tener.pool].sort()], ["él/ella/Ud. ha", ["tenido"], ["tenida", "tenido", "teniendo"]]);
  // French: which auxiliary, unless the verb takes both.
  assert.deepEqual([...ask(fr, "aller").pool].sort(), ["a allé", "est aller", "est allé"]);
  assert.deepEqual([...ask(fr, "sortir").pool].sort(), ["est sorti", "est sortir"]);
});

test("where a word is: its tense and person, or the compound tense it is in", () => {
  const seen = (lang: typeof es, lemma: string, word: string, sentence = word) => {
    const index = buildVerbIndex(lang, lang === es ? ES_VERBS : FR_VERBS);
    const found = findVerbs(lang, word, index).find((v) => v.lemma === lemma)!;
    return placesSeen(lang, table(lang.code as "es", lemma), found.places, word, sentence).map((p) => `${p.form} ${p.person}`);
  };
  assert.deepEqual(seen(es, "tener", "tuvieron"), ["ind_preterite 5"]);
  assert.deepEqual(seen(es, "tener", "tenido", "Ellos han tenido suerte."), ["ind_present_perfect 5"]);
  assert.deepEqual(seen(es, "tener", "tenido", "Si hubiera tenido tiempo"), ["subj_pluperfect 0", "subj_pluperfect 2"]);
  assert.deepEqual(seen(es, "tener", "tenido", "el papel tenido por bueno"), []);
  assert.deepEqual(seen(es, "tener", "tener"), []);
  assert.deepEqual(seen(fr, "faire", "fait", "Il n'a pas encore fait cela."), ["ind_present_perfect 2"]);
  assert.deepEqual(seen(fr, "aller", "allées", "Elles y sont allées."), ["ind_present_perfect 5"]);
});

test("naming a form: every right tense counts, and only real tenses are offered", () => {
  const places = [{ form: "ind_present", person: 3 }, { form: "ind_preterite", person: 3 }];
  const n = namingOf(es, places)!;
  assert.deepEqual([n.tenses.length, n.tenses.filter((t) => t.right).length, n.right], [4, 2, ["ind_present", "ind_preterite"]]);
  assert.equal(namingOf(es, []), null);
});

test("written answers: accents matter, the pronoun and capitals don't", () => {
  const slot = { label: "yo", answers: ["hablé"] };
  assert.deepEqual(["hablé", " Hablé ", "yo hablé", "hable", "hablo", ""].map((w) => judge(slot, w)), ["right", "right", "right", "almost", "wrong", "wrong"]);
  assert.equal(judge({ label: "j'", answers: ["ai"] }, "j’ai"), "right");
  assert.equal(judge({ label: "yo", answers: ["tuviera", "tuviese"] }, "tuviese"), "right");
});

test("devices add up, and a strange record is not used", () => {
  const a = { parts: { ind_present: { days: ["2026-12-24"] } } };
  const b = { parts: { ind_present: { days: ["2026-12-20"], written: "2026-12-25" }, participle: { days: ["2026-12-24"] } }, etre: true as const };
  assert.deepEqual(mergeDrills(a, b), mergeDrills(b, a));
  assert.deepEqual(mergeDrills(a, b).parts.ind_present, { days: ["2026-12-20", "2026-12-24"], written: "2026-12-25" });
  assert.equal(readDrills({ days: 1 }), null);
  assert.deepEqual(readDrills({ parts: { ind_present: { days: ["2026-12-24", 5, "<b>"] }, "<x>": { days: [] } }, etre: "yes" }), a);
  const local = { lookups: [], flags: [], known: [], reads: {}, articles: {}, verbTables: {}, spend: {}, settings: {}, drills: { "es:ir": a } } as unknown as LocalData;
  const row = { kind: "drill" as const, id: "es:ir", data: b, deleted: false };
  // Also when this device has changes of its own that were not sent yet.
  for (const pending of [[], ["drill:es:ir"]]) assert.deepEqual(applyRows(local, [row], new Set(pending)).drills["es:ir"], mergeDrills(a, b));
  assert.deepEqual(rowFor(local, "drill:es:ir"), { kind: "drill", id: "es:ir", data: a, deleted: false });
});

const { en } = LANGUAGES;
const english = (lemma: string) => unpack(lemma, EN_VERBS[lemma] ?? ruleTable("en", lemma)!);

test("English: 19 tenses count, each with a short name; modal verbs have no quiz", () => {
  assert.deepEqual(countedMoods(en).map((m) => m.forms.length), [4, 4, 4, 4, 2, 1]);
  const names = tenses(en).map((f) => shortName(en, f));
  assert.equal(new Set(names).size, 19);
  for (const m of countedMoods(en)) assert.equal(new Set(m.forms.map((f) => columnName(en, f))).size, m.forms.length);
  assert.ok(tenses(en).every((f) => isPart(en, f)) && ["ing_form", "past_participle", "infinitive"].every((f) => isPart(en, f)) && !isPart(en, "gerund"));
  assert.deepEqual([canDrill("en"), canDrill("en", "go"), canDrill("en", "can"), canDrill("es", "ir")], [true, true, false, true]);
});

test("English: persons with the same form share a place", () => {
  const ask = (lemma: string, tense: string) => {
    const r = roundOf(en, english(lemma), tense, {}, first);
    return [r.forms, r.participle].map((d) => d && [`${d.lemma} ${d.part}`, ...d.slots.map((s) => `${s.label}: ${s.answers.join(" / ")}`)]);
  };
  assert.deepEqual(ask("go", "ind_present"), [["go ind_present", "I/you/we/they: go", "he/she/it: goes"], null]);
  assert.deepEqual(ask("be", "ind_present")[0], ["be ind_present", "I: am", "you/we/they: are", "he/she/it: is"]);
  assert.deepEqual(ask("be", "ind_past")[0], ["be ind_past", "I/he/she/it: was", "you/we/they: were"]);
  assert.deepEqual(ask("go", "ind_past")[0], ["go ind_past", "he/she/it: went"]);
  assert.deepEqual(ask("dream", "ind_past")[0], ["dream ind_past", "he/she/it: dreamed / dreamt"]);
  assert.deepEqual([ask("go", "subj_present")[0]![1], ask("be", "subj_past")[0]![1], ask("go", "imperative")[0]![1]], ["that he/she/it: go", "if he/she/it: were", "(you): go"]);
  assert.deepEqual(ask("go", "present_perfect"), [["have present_perfect", "I/you/we/they: have", "he/she/it: has"], ["go past_participle", "he/she/it has: gone"]]);
  assert.deepEqual(ask("go", "future_perfect_continuous"), [["will future_perfect_continuous", "he/she/it: will have been"], ["go ing_form", "he/she/it will have been: going"]]);
});

test("English: every tense of every verb gives a round that can be solved", () => {
  for (const lemma of [...Object.keys(EN_VERBS), "walk", "stop", "try", "travel"].filter((v) => canDrill("en", v))) {
    for (const tense of tenses(en)) {
      const { forms, participle } = roundOf(en, english(lemma), tense, {});
      for (const d of [forms, participle]) {
        if (!d) continue;
        const wrong = d.pool.filter((p) => !d.slots.some((s) => s.answers.includes(p)));
        assert.ok(d.slots.length && d.slots.every((s) => s.label && s.answers[0] && d.pool.includes(s.answers[0])), `${lemma} ${tense}`);
        assert.ok(wrong.length > 0 && !d.pool.some((p) => !p || p.includes(" / ")) && isPart(en, d.part), `${lemma} ${tense} ${d.pool}`);
      }
    }
  }
});

test("English: an auxiliary counts for all verbs, the verb's own form for its tenses", () => {
  const full = { days: [], written: "2026-12-24" };
  const drills: Drills = { "en:have": { parts: { present_perfect: full } }, "en:will": { parts: { future_perfect: full } }, "en:go": { parts: { past_participle: full } } };
  assert.deepEqual(["present_perfect", "future_perfect", "past_perfect"].map((f) => tensePoints(drills, en, "go", f)), [10, 10, 0]);
  assert.equal(tensePoints(drills, en, "see", "present_perfect"), 0);
  const { forms, participle } = roundOf(en, english("see"), "present_perfect", drills);
  assert.deepEqual([forms, participle?.part], [null, "past_participle"]);
});

test("English: the tense is read from the sentence", () => {
  const index = buildVerbIndex(en, EN_VERBS);
  const seen = (word: string, sentence: string, lemma?: string) => {
    const v = findVerbs(en, word, index).find((x) => !lemma || x.lemma === lemma)!;
    const by = new Map<string, number[]>();
    for (const p of placesSeen(en, english(v.lemma), v.places, word, sentence)) by.set(p.form, [...(by.get(p.form) ?? []), p.person!]);
    return [...by].map(([form, who]) => `${form} ${who.join("")}`).join(", ");
  };
  for (const [word, sentence, want] of [
    ["went", "Yesterday she went home.", "ind_past 012345"],
    ["goes", "He goes home.", "ind_present 2"],
    ["go", "They go home.", "ind_present 01345"],
    ["go", "Go home!", "imperative 1"],
    ["go", "I said: please go home.", "imperative 1"],
    ["go", "Many people go home.", "ind_present 01345, imperative 1"],
    ["go", "They insist that he go home.", "subj_present 012345"],
    ["put", "He put it there.", "ind_past 012345"],
    ["go", "She wants to go.", ""],
    ["go", "Did you go?", ""],
    ["go", "We didn't go.", ""],
    ["go", "They can never go.", ""],
    ["go", "We will never go there.", "future 012345"],
    ["go", "I won’t go there.", "future 012345"],
    ["go", "He'd go there.", "conditional 012345"],
    ["gone", "He'd gone there.", "past_perfect 012345"],
    ["gone", "He's already gone.", "present_perfect 2"],
    ["going", "He's going.", "present_continuous 2"],
    ["going", "Are they going?", "present_continuous 1345"],
    ["seen", "Have you ever seen it?", "present_perfect 01345"],
    ["seen", "By then she will have seen it.", "future_perfect 012345"],
    ["going", "How long have you been going there?", "present_perfect_continuous 01345"],
    ["going", "Will you be going there?", "future_continuous 012345"],
    ["built", "The house was built in May.", ""],
    ["built", "They built a house.", "ind_past 012345"],
    ["gone", "They should have gone.", ""],
    ["going", "Going home is nice.", ""],
    ["were", "They were here.", "ind_past 1345"],
    ["were", "If I were you, I would go.", "subj_past 012345"],
    ["were", "I wish the children were here.", "ind_past 1345, subj_past 012345"],
  ] as const) assert.equal(seen(word, sentence), want, `${word}: ${sentence}`);
});
