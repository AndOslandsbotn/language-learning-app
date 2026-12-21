import { test } from "node:test";
import assert from "node:assert/strict";
import { buildUserMessage, HINT_SCHEMA, toHintResult } from "../src/hints/prompt.ts";

const reply = {
  hint1: " Ir de un lugar a otro. ",
  hint2: ["marcharse", " dirigirse ", ""],
  hint3: "we went",
  lemma: "ir",
  partOfSpeech: "verb",
  verb: { mood: "indicative", tense: "Preterite", person: 1, number: "plural" },
};

test("a good reply becomes a trimmed HintResult", () => {
  assert.deepEqual(toHintResult(reply), {
    hint1: "Ir de un lugar a otro.",
    hint2: ["marcharse", "dirigirse"],
    hint3: "we went",
    lemma: "ir",
    partOfSpeech: "verb",
    verb: { mood: "indicative", tense: "preterite", person: 1, number: "plural" },
  });
});

test("non-finite verb forms drop tense, person and number", () => {
  const r = toHintResult({ ...reply, verb: { mood: "gerund", tense: "present", person: 3, number: "singular" } });
  assert.deepEqual(r.verb, { mood: "gerund", tense: null, person: null, number: null });
});

test("verb details are dropped for words that are not verbs", () => {
  const r = toHintResult({ ...reply, partOfSpeech: "noun" });
  assert.equal(r.verb, null);
});

test("a phrase keeps the details of its verb", () => {
  const r = toHintResult({ ...reply, lemma: "echar de menos", partOfSpeech: "phrase" });
  assert.equal(r.partOfSpeech, "phrase");
  assert.deepEqual(r.verb, { mood: "indicative", tense: "preterite", person: 1, number: "plural" });
});

test("quotes around the dictionary form are removed", () => {
  assert.equal(toHintResult({ ...reply, lemma: '"a lo mejor"' }).lemma, "a lo mejor");
  assert.equal(toHintResult({ ...reply, lemma: "«echar de menos»" }).lemma, "echar de menos");
});

test("an unknown part of speech becomes other", () => {
  assert.equal(toHintResult({ ...reply, partOfSpeech: "particle" }).partOfSpeech, "other");
});

test("a reply without hints is refused", () => {
  assert.throws(() => toHintResult({ ...reply, hint1: "  " }));
  assert.throws(() => toHintResult({ ...reply, hint2: "no list" }));
  assert.throws(() => toHintResult(null));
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

test("the schema requires every HintResult field", () => {
  assert.deepEqual([...HINT_SCHEMA.required].sort(), ["hint1", "hint2", "hint3", "lemma", "partOfSpeech", "verb"]);
});
