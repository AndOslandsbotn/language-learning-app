import { test } from "node:test";
import assert from "node:assert/strict";
import { cardPrompt, glossPrompt } from "../src/hints/card-texts.ts";
import { LEVELS } from "../src/shared/languages.ts";
import { buildSystemPrompt, buildUserMessage, hintSchema, toHintResult } from "../src/hints/prompt.ts";
import { LANGUAGES } from "../src/shared/languages.ts";

const es = LANGUAGES.es;
const fr = LANGUAGES.fr;

const reply = {
  hint1: " Ir de un lugar a otro. ",
  hint2: ["marcharse", " dirigirse ", ""],
  hint3: "we went",
  lemma: "ir",
  partOfSpeech: "verb",
  gender: null,
  verb: { form: "ind_preterite", person: 1, number: "plural" },
};

test("a good reply becomes a trimmed HintResult", () => {
  assert.deepEqual(toHintResult(reply, es), {
    hint1: "Ir de un lugar a otro.",
    hint2: ["marcharse", "dirigirse"],
    hint3: "we went",
    lemma: "ir",
    partOfSpeech: "verb",
    gender: null,
    verb: { form: "ind_preterite", person: 1, number: "plural" },
  });
});

test("forms without person drop person and number", () => {
  const r = toHintResult({ ...reply, verb: { form: "gerund", person: 3, number: "singular" } }, es);
  assert.deepEqual(r.verb, { form: "gerund", person: null, number: null });
});

test("a verb form from another language's table is dropped", () => {
  // cond_present exists in French only; Spanish puts the conditional in the indicative.
  assert.equal(toHintResult({ ...reply, verb: { form: "cond_present", person: 3, number: "plural" } }, es).verb, null);
  assert.equal(
    toHintResult({ ...reply, verb: { form: "cond_present", person: 3, number: "plural" } }, fr).verb?.form,
    "cond_present",
  );
});

test("verb details are dropped for words that are not verbs, and gender kept for nouns only", () => {
  const noun = toHintResult({ ...reply, partOfSpeech: "noun", gender: "feminine" }, es);
  assert.equal(noun.verb, null);
  assert.equal(noun.gender, "feminine");
  assert.equal(toHintResult({ ...reply, gender: "feminine" }, es).gender, null);
});

test("a phrase keeps the details of its verb", () => {
  const r = toHintResult({ ...reply, lemma: "echar de menos", partOfSpeech: "phrase" }, es);
  assert.equal(r.partOfSpeech, "phrase");
  assert.deepEqual(r.verb, { form: "ind_preterite", person: 1, number: "plural" });
});

test("quotes around the dictionary form are removed", () => {
  assert.equal(toHintResult({ ...reply, lemma: '"a lo mejor"' }, es).lemma, "a lo mejor");
  assert.equal(toHintResult({ ...reply, lemma: "«au fur et à mesure»" }, fr).lemma, "au fur et à mesure");
});

test("an unknown part of speech becomes other", () => {
  assert.equal(toHintResult({ ...reply, partOfSpeech: "particle" }, es).partOfSpeech, "other");
});

test("a reply without hints is refused", () => {
  assert.throws(() => toHintResult({ ...reply, hint1: "  " }, es));
  assert.throws(() => toHintResult({ ...reply, hint2: "no list" }, es));
  assert.throws(() => toHintResult(null, es));
});

test("the user message carries every field, and the level defaults to B1", () => {
  const msg = buildUserMessage({
    word: "fuimos",
    sentence: "Ayer fuimos.",
    paragraph: "Ayer fuimos.",
    pageTitle: "Diario de viaje",
    heading: "",
    language: "es",
    level: "",
  });
  assert.match(msg, /<level>B1<\/level>/);
  assert.match(msg, /<selection>fuimos<\/selection>/);
  assert.match(msg, /<sentence>Ayer fuimos\.<\/sentence>/);
  assert.match(msg, /<page_title>Diario de viaje<\/page_title>/);
  assert.doesNotMatch(msg, /<heading>/); // left out when empty
});

test("each language gets its own prompt and verb form codes", () => {
  assert.match(buildSystemPrompt(fr, "B1"), /hint1: a short explanation in French/);
  assert.match(buildSystemPrompt(fr, "B1"), /cond_present: Conditionnel présent/);
  assert.match(buildSystemPrompt(es, "B1"), /ind_preterite: Indicativo pretérito perfecto simple/);
  const schema = hintSchema(es, "A2");
  assert.deepEqual([...schema.required].sort(), ["gender", "hint1", "hint3", "lemma", "partOfSpeech", "verb"]);
  assert.ok(schema.properties.verb.anyOf[0].properties.form.enum.includes("subj_pluperfect"));
});

test("the prompts carry the rules of the reader's own level only", () => {
  // Without the easy line, which is for a beginner at every level: see the next test.
  const hints: typeof cardPrompt = (lang, level) => buildSystemPrompt(lang, level).replace(/\neasy: .*\n/, "");
  for (const prompt of [hints, cardPrompt]) {
    // Hints at A1 are in the main language: A2 is the first level with rules for Spanish.
    const [easy, b2] = [prompt(es, prompt === hints ? "A2" : "A1"), prompt(es, "B2")];
    assert.match(easy, prompt === hints ? /at most 15 words in all/ : /at most 6 words each/);
    assert.doesNotMatch(easy, /upper-intermediate/);
    assert.match(b2, /upper-intermediate/);
    assert.doesNotMatch(b2, /beginner|simple words/);
    assert.equal(prompt(es, ""), prompt(es, "B1"));
    assert.equal(new Set(LEVELS.map((l) => prompt(es, l))).size, LEVELS.length);
  }
});

test("every explanation is asked for as a dictionary definition, at every level", () => {
  const isDefinition = /It is a definition, as in a dictionary/;
  for (const lang of [es, fr, LANGUAGES.en]) {
    for (const level of LEVELS) {
      const p = buildSystemPrompt(lang, level, "nb");
      assert.match(p, isDefinition, `${lang.code} ${level}`);
      assert.doesNotMatch(p, /Do not define|where you see it|tiny everyday situation/);
      assert.match(cardPrompt(lang, level), isDefinition);
    }
    assert.match(glossPrompt(lang, "nb"), isDefinition);
    // The examples keep to the limits of A1.
    for (const [, text] of lang.examples.easy) for (const s of text.split(". ")) assert.ok(s.split(" ").length <= 6, s);
  }
});
