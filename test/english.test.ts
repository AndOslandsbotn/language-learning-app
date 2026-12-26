import { test } from "node:test";
import assert from "node:assert/strict";
import { fullTable, hasSeenForm, moodOf, rows, simpleForms, unpack } from "../src/shared/conjugate.ts";
import { nounForms } from "../src/shared/forms.ts";
import { grammarLine, LANGUAGES } from "../src/shared/languages.ts";
import { buildIndex, findWords, noNames } from "../src/shared/match.ts";
import { givesAway } from "../src/shared/quiz.ts";
import { ruleTable } from "../src/shared/rules.ts";
import { EN_VERBS } from "../src/shared/verbs/en.ts";
import { toHintResult } from "../src/hints/prompt.ts";
import type { LookupRecord, PartOfSpeech } from "../src/shared/types.ts";

const en = LANGUAGES.en;
const table = (verb: string) => unpack(verb, EN_VERBS[verb] ?? ruleTable("en", verb)!);
const third = (verb: string, code: string) => fullTable(en, table(verb))[code]![2];

test("regular verbs follow the spelling rules", () => {
  for (const [verb, s, past, ing] of [
    ["work", "works", "worked", "working"],
    ["stop", "stops", "stopped", "stopping"],
    ["visit", "visits", "visited", "visiting"],
    ["prefer", "prefers", "preferred", "preferring"],
    ["offer", "offers", "offered", "offering"],
    ["try", "tries", "tried", "trying"],
    ["play", "plays", "played", "playing"],
    ["hope", "hopes", "hoped", "hoping"],
    ["agree", "agrees", "agreed", "agreeing"],
    ["die", "dies", "died", "dying"],
    ["watch", "watches", "watched", "watching"],
    ["need", "needs", "needed", "needing"],
    ["fix", "fixes", "fixed", "fixing"],
    ["panic", "panics", "panicked", "panicking"],
    ["travel", "travels", "travelled / traveled", "travelling / traveling"],
    ["use", "uses", "used", "using"],
  ] as const) {
    const t = table(verb);
    assert.deepEqual([t.forms.ind_present![2], t.forms.ind_past![0], t.forms.ing_form![0]], [s, past, ing], verb);
  }
});

test("irregular verbs, and every entry of the list has three forms", () => {
  assert.equal(third("go", "ind_present"), "goes");
  assert.equal(third("go", "past_perfect"), "had gone");
  assert.equal(third("write", "present_continuous"), "is writing");
  assert.equal(third("have", "ind_present"), "has");
  assert.equal(third("be", "future_continuous"), "will be being");
  assert.equal(third("run", "present_perfect_continuous"), "has been running");
  assert.equal(third("lie", "present_continuous"), "is lying");
  for (const [verb, packed] of Object.entries(EN_VERBS)) {
    for (const value of Object.values(packed)) assert.doesNotMatch(value, /undefined/, verb);
  }
});

test("a modal verb has only the tenses it has", () => {
  const full = fullTable(en, table("can"));
  assert.deepEqual(rows(en, "ind_past", full, "can")[0], { person: 0, text: "I could" });
  assert.deepEqual(rows(en, "future", full, "can"), []);
});

test("the subjunctive has one form for every person", () => {
  const lines = (verb: string, code: string) => rows(en, code, fullTable(en, table(verb)), verb).map((r) => r.text);
  assert.deepEqual(lines("be", "subj_past"), [
    "if I were", "if you were", "if he/she/it were", "if we were", "if you were", "if they were",
  ]);
  assert.equal(lines("be", "subj_present")[0], "that I be");
  assert.equal(lines("go", "subj_present")[2], "that he/she/it go");
  assert.equal(lines("go", "subj_past")[2], "if he/she/it went");
  assert.equal(lines("work", "subj_present")[2], "that he/she/it work");
  assert.deepEqual(lines("be", "ind_past").slice(0, 2), ["I was", "you were"]);
});

test("a modal verb has no subjunctive, and Claude is never asked for one", () => {
  const full = fullTable(en, table("can"));
  for (const code of ["subj_present", "subj_past"]) {
    assert.deepEqual(rows(en, code, full, "can"), []);
    assert.equal(simpleForms(en).some((f) => f.code === code), false);
  }
});

test("a subjunctive in the reply is kept, named and found in its own tab", () => {
  const verb = { form: "subj_past", person: 1, number: "singular" };
  const r = toHintResult({ hint1: "x", hint2: ["y"], hint3: "z", lemma: "be", partOfSpeech: "verb", gender: null, verb }, en);
  assert.equal(grammarLine(en, r), "verb · be — Past subjunctive, 1st person singular (I)");
  assert.equal(moodOf(en, r.verb!.form).name, "Subjunctive");
  assert.equal(hasSeenForm(en, table("be"), r.verb, "were"), true);
  assert.equal(hasSeenForm(en, table("be"), r.verb, "was"), false);
});

test("the form seen is recognised, contractions included", () => {
  const seen = (verb: string, form: string, word: string, person: 1 | 3 | null = 3) =>
    hasSeenForm(en, table(verb), { form, person, number: person && "singular" }, word);
  assert.equal(seen("overlook", "past_perfect", "overlooked"), true);
  assert.equal(seen("travel", "ind_past", "traveled"), true);
  assert.equal(seen("do", "ind_past", "didn't"), true);
  assert.equal(seen("work", "ind_past", "wrought"), false);
});

test("English nouns and adjectives in their other forms", () => {
  const forms = (w: string, pos: PartOfSpeech = "noun") => nounForms("en", w, pos).sort().join(" ");
  assert.equal(forms("city"), "cities city");
  assert.equal(forms("policeman"), "policeman policemen");
  assert.equal(forms("human"), "human humans");
  assert.equal(forms("crisis"), "crises crisis");
  assert.equal(forms("box"), "box boxes");
  assert.equal(forms("sheep"), "sheep");
  assert.equal(forms("big", "adjective"), "big bigger biggest");
  assert.equal(forms("happy", "adjective"), "happier happiest happy");
  assert.equal(forms("large", "adjective"), "large larger largest");
  assert.equal(forms("bleak", "adjective"), "bleak bleaker bleakest");
  assert.equal(forms("important", "adjective"), "important");
  assert.equal(forms("strange", "adjective"), "strange strangest");
});

test("pieces of contractions are not new words; the possessive does not hide a noun", () => {
  const found = findWords("They didn’t say we've lost the company's money.", buildIndex([], "en", new Date()), noNames());
  assert.deepEqual(found.map((m) => m.form), ["they", "say", "we", "lost", "the", "company", "money"]);
});

test("the grammar line has no gender, and a gender in the reply is dropped", () => {
  const reply = { hint1: "x", hint2: ["y"], hint3: "z", lemma: "bank", partOfSpeech: "noun", gender: "feminine", verb: null };
  const r = toHintResult(reply, en);
  assert.equal(r.gender, null);
  assert.equal(grammarLine(en, r), "noun · bank");
  assert.equal(
    grammarLine(en, { ...r, lemma: "go", partOfSpeech: "verb", verb: { form: "ind_past", person: 3, number: "singular" } }),
    "verb · go — Past simple, 3rd person singular (he, she, it)",
  );
});

test("small words do not count as giving an English word away", () => {
  const r = { language: "en", lemma: "theory", formSeen: "theory", partOfSpeech: "noun" } as LookupRecord;
  assert.equal(givesAway("An idea that explains how these things work", r), false);
  assert.equal(givesAway("Something theoretical", r), true);
});
