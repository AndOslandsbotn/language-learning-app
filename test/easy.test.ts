import { test } from "node:test";
import assert from "node:assert/strict";
import { claudeProvider } from "../src/hints/claude.ts";
import { hintPlan } from "../src/shared/hint-plan.ts";

const wantsEasy = (level: string) => hintPlan(level).easyLine;
import { buildSystemPrompt, hintSchema, toHintResult } from "../src/hints/prompt.ts";
import { LANGUAGES, LEVELS } from "../src/shared/languages.ts";
import { easiest, savedHints } from "../src/shared/quiz.ts";
import type { LookupRecord } from "../src/shared/types.ts";

const { es, fr, en } = LANGUAGES;
const reply = {
  hint1: "Usar algo bien para sacar un beneficio.",
  easy: " Tienes una cosa buena. La usas bien. ",
  hint2: ["utilizar"],
  hint3: "to make the most of",
  lemma: "aprovechar",
  partOfSpeech: "verb",
  gender: null,
  verb: { form: "infinitive", person: null, number: null },
};
const record = (id: string, more: Partial<LookupRecord>) =>
  ({ id, at: `2026-12-2${id}T10:00:00Z`, url: "", language: "es", formSeen: "aprovechar", lemma: "aprovechar", partOfSpeech: "verb", gender: null, verb: null,
    hintsShown: 1, translation: "to use", synonyms: ["usar"], level: "B1", ...more }) as LookupRecord;

test("from B1 up the prompt and the reply have an easy line, in the language learned", () => {
  assert.deepEqual(LEVELS.filter(wantsEasy), ["B1", "B2", "C1", "C2"]);
  for (const level of LEVELS) {
    const p = buildSystemPrompt(es, level);
    assert.equal(/\neasy: /.test(p), wantsEasy(level));
    assert.equal((hintSchema(es, level).required as readonly string[]).includes("easy"), wantsEasy(level));
    assert.equal("easy" in hintSchema(es, level).properties, wantsEasy(level));
  }
  const p = buildSystemPrompt(fr, "B1");
  assert.match(p, /easy: one more explanation in French .*at most 6 words each.*Elle va sur la mer.*Only French\./);
  assert.match(p, /hint1: a short explanation in French, written for this reader: An intermediate reader/);
  assert.ok(p.indexOf("\nhint1:") < p.indexOf("\neasy:") && p.indexOf("\neasy:") < p.indexOf("\nhint2:"));
});

test("a bad easy line is left out, and the other hints are kept", () => {
  const easy = (line: unknown, word = "aprovecharon") => toHintResult({ ...reply, easy: line }, es, word).easy;
  assert.equal(easy(reply.easy), "Tienes una cosa buena. La usas bien.");
  for (const bad of ["", undefined, 5, reply.hint1, "Aprovechas una cosa buena.", "You have a good thing and you use it."]) {
    assert.equal(easy(bad), undefined);
    assert.equal("easy" in toHintResult({ ...reply, easy: bad }, es, "aprovechar"), false);
  }
  assert.equal(toHintResult({ ...reply, easy: "You have a good thing. You use it.", lemma: "seize" }, en, "seize").easy, "You have a good thing. You use it.");
});

test("one call to Claude brings both explanations", async () => {
  const real = globalThis.fetch;
  const sent: { system: string; output_config: { format: { schema: { required: string[] } } } }[] = [];
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)));
    const body = { id: "m", type: "message", role: "assistant", model: "claude-haiku-5-5", stop_reason: "end_turn", stop_sequence: null,
      content: [{ type: "text", text: JSON.stringify(reply) }], usage: { input_tokens: 10, output_tokens: 10 } };
    return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    const p = claudeProvider("not-a-key", "claude-haiku-5-5");
    const ask = (level: string) =>
      p.getHints({ word: "aprovechar", sentence: "Hay que aprovechar.", paragraph: "", pageTitle: "", heading: "", language: "es", level });
    const { result } = await ask("B1");
    assert.deepEqual([result.easy, result.hint1], ["Tienes una cosa buena. La usas bien.", reply.hint1]);
    await ask("A1");
    assert.deepEqual(sent.map((s) => s.output_config.format.schema.required.includes("easy")), [true, false]);
    assert.equal(sent.length, 2);
  } finally {
    globalThis.fetch = real;
  }
});

test("saved words show the easy line with its own explanation, flashcards don't", () => {
  const b1 = record("1", { explanation: "Usar algo bien.", easy: "Es bueno. Lo usas." });
  const [hint, synonyms] = savedHints(b1, [b1], "B1");
  assert.deepEqual([hint!.easy, hint!.text, synonyms!.easy], ["Es bueno. Lo usas.", "Usar algo bien.", undefined]);
  // Another level's explanation is chosen: its own line comes with it, never the other's.
  const a1 = record("2", { explanation: "Usas una cosa.", level: "A1" });
  assert.equal(savedHints(b1, [b1, a1], "A1")[0]!.easy, undefined);
  assert.equal(savedHints(a1, [b1, a1], "B1")[0]!.easy, "Es bueno. Lo usas.");
  assert.equal(easiest(b1, [b1], "B1").easy, undefined);
});
