import { test } from "node:test";
import assert from "node:assert/strict";
import { partsOf } from "../src/shared/compounds.ts";
import { fullTable, hasSeenForm, moodOf, rows, tenseName, unpack } from "../src/shared/conjugate.ts";
import { canDrill, countedMoods, isPart, judge, placesSeen, readDrills, roundOf, tensePoints } from "../src/shared/drill.ts";
import { buildVerbIndex, findVerbs, placeList } from "../src/shared/find-verb.ts";
import { knownShare } from "../src/shared/known-share.ts";
import { nounForms } from "../src/shared/forms.ts";
import { grammarLine, LANGUAGES } from "../src/shared/languages.ts";
import { buildIndex, findWords, learnNames, noNames, readWords } from "../src/shared/match.ts";
import { ruleTable } from "../src/shared/rules.ts";
import { verbsOfApp } from "../src/shared/verbs/all.ts";
import { wordForms } from "../src/shared/word-forms.ts";
import { wordListOf, wordsLike } from "../src/shared/word-list.ts";

const de = LANGUAGES.de;
const table = (verb: string) => unpack(verb, ruleTable("de", verb)!);
const lines = (verb: string, code: string) => rows(de, code, fullTable(de, table(verb)), verb).map((r) => r.text);
const third = (verb: string, code: string) => lines(verb, code)[2] ?? "";
const index = buildVerbIndex(de, verbsOfApp("de"));
const lemmas = (word: string, sentence = "") => findVerbs(de, word, index, sentence).map((v) => v.lemma).sort().join(" ");

test("German: regular verbs", () => {
  assert.deepEqual(lines("machen", "ind_present"), ["ich mache", "du machst", "er/sie/es macht", "wir machen", "ihr macht", "sie/Sie machen"]);
  assert.deepEqual(lines("arbeiten", "ind_present").slice(1, 3), ["du arbeitest", "er/sie/es arbeitet"]);
  assert.equal(third("öffnen", "ind_preterite"), "er/sie/es öffnete");
  assert.equal(third("lernen", "ind_present"), "er/sie/es lernt");
  assert.equal(lines("reisen", "ind_present")[1], "du reist");
  assert.equal(lines("handeln", "ind_present")[0], "ich handle");
  assert.equal(third("studieren", "ind_present_perfect"), "er/sie/es hat studiert");
  assert.equal(third("besuchen", "ind_present_perfect"), "er/sie/es hat besucht");
});

test("German: strong verbs, and those made from them", () => {
  assert.deepEqual(lines("fahren", "ind_present").slice(0, 3), ["ich fahre", "du fährst", "er/sie/es fährt"]);
  assert.deepEqual(lines("finden", "ind_preterite"), ["ich fand", "du fandest", "er/sie/es fand", "wir fanden", "ihr fandet", "sie/Sie fanden"]);
  assert.equal(third("verstehen", "ind_present_perfect"), "er/sie/es hat verstanden");
  assert.equal(third("gehen", "ind_present_perfect"), "er/sie/es ist gegangen");
  assert.equal(third("geben", "subj_past"), "er/sie/es gäbe");
  assert.equal(third("geben", "subj_present"), "er/sie/es gebe");
  assert.equal(third("sein", "subj_present"), "er/sie/es sei");
  assert.equal(third("können", "subj_past"), "er/sie/es könnte");
  assert.deepEqual(lines("nehmen", "imperative"), ["nimm (du)", "nehmt (ihr)", "nehmen Sie"]);
  assert.deepEqual(lines("fahren", "imperative"), ["fahr (du)", "fahrt (ihr)", "fahren Sie"]);
});

test("German: loose prefixes, sich, and the compound tenses", () => {
  assert.equal(third("anrufen", "ind_present"), "er/sie/es ruft an");
  assert.equal(third("anrufen", "ind_pluperfect"), "er/sie/es hatte angerufen");
  assert.equal(third("anrufen", "ind_future"), "er/sie/es wird anrufen");
  assert.equal(third("anrufen", "ind_future_perfect"), "er/sie/es wird angerufen haben");
  assert.equal(third("anrufen", "conditional"), "er/sie/es würde anrufen");
  assert.equal(third("ankommen", "subj_past_perfect"), "er/sie/es wäre angekommen");
  assert.equal(third("anerkennen", "ind_present_perfect"), "er/sie/es hat anerkannt");
  assert.equal(third("unterschreiben", "ind_present"), "er/sie/es unterschreibt");
  assert.equal(lines("sich erinnern", "ind_present_perfect")[0], "ich habe mich erinnert");
  assert.equal(lines("sich vorstellen", "ind_present")[0], "ich stelle mir vor");
  assert.equal(lines("sich anziehen", "ind_present")[1], "du ziehst dich an");
  assert.equal(lines("sich setzen", "imperative")[0], "setz dich (du)");
  assert.deepEqual(lines("regnen", "ind_future"), ["er/sie/es wird regnen"]);
  assert.equal(tenseName(de, moodOf(de, "subj_past"), "subj_past"), "Konjunktiv II");
});

test("German: the dictionary form of a form met in a text", () => {
  assert.equal(lemmas("ging"), "gehen");
  assert.equal(lemmas("angerufen"), "anrufen");
  assert.equal(lemmas("anzurufen"), "anrufen");
  assert.equal(lemmas("anruft"), "anrufen");
  assert.equal(lemmas("ruft an"), "anrufen");
  assert.equal(lemmas("ruft"), "rufen");
  assert.equal(lemmas("ruft", "Sie ruft ihre Mutter und ihren Vater an."), "anrufen");
  assert.equal(lemmas("ruft", "Sie ruft an der Tür nach ihm."), "rufen");
  assert.equal(lemmas("fängt", "Es fängt an zu regnen."), "anfangen");
  assert.equal(lemmas("stellte", "Er stellte fest, dass es regnete."), "feststellen");
  assert.equal(lemmas("Haus"), "");
});

test("German: a subjunctive that looks like the indicative is not named", () => {
  const list = (word: string) => placeList(de, findVerbs(de, word, index)[0]!.places);
  assert.equal(list("machte"), "Präteritum (ich, er/sie/es)");
  assert.equal(list("gehe"), "Präsens (ich) · Konjunktiv I (er/sie/es)");
  assert.equal(list("ginge"), "Konjunktiv II (ich, er/sie/es)");
});

test("German: which tense a verb is in", () => {
  const seen = (lemma: string, word: string, sentence: string) => {
    const v = findVerbs(de, word, index, sentence).find((x) => x.lemma === lemma)!;
    return [...new Set(placesSeen(de, table(lemma), v.places, word, sentence).map((p) => p.form))].join();
  };
  assert.equal(seen("anrufen", "angerufen", "Er hat gestern seine Mutter angerufen."), "ind_present_perfect");
  assert.equal(seen("anrufen", "angerufen", "Sie sagt, dass er angerufen hatte."), "ind_pluperfect");
  assert.equal(seen("gehen", "gegangen", "Sie ist nach Hause gegangen."), "ind_present_perfect");
  assert.equal(seen("gehen", "gegangen", "Sie wäre gern nach Hause gegangen."), "subj_past_perfect");
  assert.equal(seen("bauen", "gebaut", "Das Haus wurde 1990 gebaut."), "");
  assert.equal(seen("schließen", "geschlossen", "Die Tür ist geschlossen."), "");
  assert.equal(seen("kommen", "kommen", "Er wird morgen kommen."), "ind_future");
  assert.equal(seen("kommen", "kommen", "Er würde gern kommen."), "conditional");
  assert.equal(seen("kommen", "kommen", "Er kann morgen kommen."), "");
  assert.equal(seen("kommen", "kommen", "Sie kommen morgen."), "ind_present");
  assert.equal(seen("besuchen", "besucht", "Er hat das Museum besucht."), "ind_present_perfect");
  assert.equal(seen("besuchen", "besucht", "Er besucht das Museum."), "ind_present");
  assert.equal(seen("besuchen", "besucht", "Besucht das Museum!"), "ind_present,imperative");
  assert.equal(seen("anrufen", "ruft", "Er ruft morgen an."), "ind_present");
});

test("German: the verb quiz", () => {
  assert.ok(canDrill("de", "anrufen"));
  assert.ok(!canDrill("de", "können"));
  for (const verb of ["anrufen", "gehen", "sich erinnern", "machen", "vergessen", "bekommen"]) for (const m of countedMoods(de)) for (const tense of m.forms) {
    const { forms, participle } = roundOf(de, table(verb), tense, {});
    for (const d of [forms, participle]) if (d) {
      assert.ok(isPart(de, d.part), `${tense} ${d.part}`);
      assert.ok(d.pool.length > 1, `${verb} ${tense}: ${d.pool}`);
      for (const s of d.slots) assert.ok(s.answers[0] && d.pool.includes(s.answers[0]), `${verb} ${tense}: ${s.answers}`);
      assert.deepEqual(readDrills({ parts: { [d.part]: { days: ["2026-01-01"] } } })!.parts[d.part], { days: ["2026-01-01"] });
    }
  }
  const perfect = roundOf(de, table("gehen"), "ind_present_perfect", {}).participle!;
  assert.deepEqual(perfect.slots, [{ label: "er/sie/es", answers: ["ist gegangen"] }]);
  assert.deepEqual([...perfect.pool].sort(), ["hat gegangen", "ist gegangen", "ist gehen"]);
  const future = roundOf(de, table("sich erinnern"), "ind_future", {});
  assert.deepEqual(future.participle!.slots, [{ label: "er/sie/es wird sich", answers: ["erinnern"] }]);
  assert.equal(future.forms!.lemma, "werden");
  const done = { written: "2026-01-01", days: [] };
  const drills = { "de:werden": { parts: { ind_present: done } }, "de:gehen": { parts: { infinitive: done } } };
  assert.equal(tensePoints(drills, de, "gehen", "ind_future"), 10);
  assert.equal(judge({ label: "er/sie/es", answers: ["fährt"] }, "fahrt", "de"), "wrong");
  assert.equal(judge({ label: "er/sie/es", answers: ["fährt"] }, "faehrt", "de"), "almost");
});

test("German: the grammar line, and the form a hint was given for", () => {
  const verb = { form: "ind_present", person: 3, number: "singular" } as const;
  assert.equal(grammarLine(de, { lemma: "anrufen", partOfSpeech: "verb", gender: null, verb }), "Verb · anrufen — Präsens, 3. Person Singular (er, sie, es)");
  assert.ok(hasSeenForm(de, table("anrufen"), verb, "ruft"));
  assert.ok(hasSeenForm(de, table("anrufen"), verb, "anruft"));
  assert.ok(!hasSeenForm(de, table("anrufen"), verb, "rief"));
});

test("German: nouns and adjectives with their endings", () => {
  const of = (w: string, pos: "noun" | "adjective", g: "masculine" | "feminine" | "neuter" | null = null, woman = false) => wordForms("de", w, pos, woman, g).map((f) => f.form);
  assert.deepEqual(of("Haus", "noun", "neuter").slice(0, 2), ["Häuser", "Häusern"]);
  assert.ok(of("Krankenhaus", "noun", "neuter").includes("Krankenhäuser"));
  assert.ok(of("Unfall", "noun", "masculine").includes("Unfälle"));
  assert.ok(of("Preis", "noun", "masculine").includes("Preise"));
  assert.ok(of("Student", "noun", "masculine").includes("Studenten"));
  assert.ok(of("Freund", "noun", "masculine", true).includes("Freundinnen"));
  assert.ok(!of("Kohl", "noun", "masculine").includes("Kohle"));
  assert.ok(of("groß", "adjective").includes("größten"));
  assert.ok(of("teuer", "adjective").includes("teure"));
  assert.ok(of("hoch", "adjective").includes("hohe"));
  assert.ok(nounForms("de", "Haus", "noun", "neuter").includes("häuser"));
  assert.equal(wordsLike("de", "häusern")[0]!.word.lemma, "Haus");
});

test("German: words made of other words", () => {
  const parts = (w: string) => partsOf("de", w)?.map((p) => p.lemma).join(" + ") ?? null;
  assert.equal(parts("Schulbus"), "Schule + Bus");
  assert.equal(parts("Arbeitszeit"), "Arbeit + Zeit");
  assert.equal(parts("Kinderbuch"), "Kind + Buch");
  assert.equal(parts("Haus"), null);
  assert.deepEqual(knownShare([["schulbus", 1]], new Set(["schule", "bus"]), "de"), { known: 1, total: 1 });
});

test("German: a noun is not a name, but the words after Herr and next to each other are", () => {
  const text = "Der Kanzler sprach mit Frau Weber über die Zukunft. Danach traf Angela Merkel den Autor Schmitz in Berlin. Ende März wird ein Glas Wasser teurer. Merkels Rede war kurz.";
  const names = noNames();
  learnNames(text, names);
  const forms = [...readWords([{ text, before: "" }], names, new Map(), "de").keys()];
  for (const w of ["kanzler", "zukunft", "autor", "märz", "glas", "wasser", "rede", "danach"]) assert.ok(forms.includes(w), w);
  for (const w of ["weber", "angela", "merkel", "merkels", "schmitz", "berlin"]) assert.ok(!forms.includes(w), w);
  const marked = findWords("Die Zukunft gehört Frau Weber.", buildIndex([], "de", new Date()), names).map((m) => m.form);
  assert.deepEqual(marked, ["die", "zukunft", "gehört", "frau"]);
});

test("German: the word list has about 3,000 words, and every verb has a table", () => {
  const { words } = wordListOf("de");
  assert.ok(words.length > 2800, String(words.length));
  assert.deepEqual(words.filter((w) => w.partOfSpeech === "verb" && !ruleTable("de", w.lemma)).map((w) => w.lemma).sort(), ["würde"]);
});
