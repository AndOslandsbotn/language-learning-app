import { test } from "node:test";
import assert from "node:assert/strict";
import { keptRequest, toTestCases } from "../src/shared/flags.ts";
import type { FlagRecord } from "../src/shared/types.ts";

const flag: FlagRecord = {
  id: "f1",
  at: "2026-12-21T10:00:00.000Z",
  lookupId: "l1",
  url: "https://elpais.com/x",
  request: {
    word: "tipos",
    sentence: "El banco subió los tipos.",
    language: "es",
    level: "B2",
  },
  result: {
    hint1: "Clases de algo.",
    hint2: ["clases"],
    hint3: "types",
    lemma: "tipo",
    partOfSpeech: "noun",
    gender: "masculine",
    verb: null,
  },
  model: "claude-haiku-5-5",
  reasons: ["wrong_meaning"],
  note: "Here it means interest rates",
};

test("a flag becomes a test case with its sentence and the reply that was flagged", () => {
  const { cases } = toTestCases([flag]);
  assert.equal(cases.length, 1);
  const c = cases[0];
  assert.equal(c.word, "tipos");
  assert.equal(c.language, "es");
  assert.equal(c.why, "wrong meaning: Here it means interest rates");
  assert.equal(c.level, "B2");
  assert.equal(c.lemma, "tipo");
  assert.equal(c.flagged.hint3, "types");
});

test("a flag without a note keeps only the reasons", () => {
  const { cases } = toTestCases([{ ...flag, note: "", reasons: ["gives_away", "wrong_grammar"] }]);
  assert.equal(cases[0].why, "gives the answer away, wrong grammar");
});

test("a flag never keeps the paragraph, page title or heading", () => {
  const sent = { ...flag.request, paragraph: "Ayer, el banco subió los tipos.", pageTitle: "Economía", heading: "Banca" };
  assert.deepEqual(keptRequest(sent), flag.request);
});
