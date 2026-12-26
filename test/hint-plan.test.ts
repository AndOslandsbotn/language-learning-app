import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSystemPrompt, buildUserMessage, hintSchema, toHintResult } from "../src/hints/prompt.ts";
import { hintsOf } from "../src/shared/cards.ts";
import { askedFor, cleanHints, HINT_KINDS, hintPlan, isUsual, kindsAt, usualHints, type HintKind } from "../src/shared/hint-plan.ts";
import { LANGUAGES, LEVELS } from "../src/shared/languages.ts";
import { savedHints } from "../src/shared/quiz.ts";
import type { LookupRecord } from "../src/shared/types.ts";

const { es } = LANGUAGES;
/** Every way to fill the table: one to three different hints in any order. */
const all: HintKind[][] = HINT_KINDS.flatMap((a) => [[a], ...HINT_KINDS.filter((b) => b !== a).flatMap((b) => [[a, b], ...HINT_KINDS.filter((c) => c !== a && c !== b).map((c) => [a, b, c])])]);

test("without a choice the hints follow the level, the first one never empty", () => {
  assert.deepEqual(["A1", "A2", "B1", "C2"].map((l) => cleanHints(undefined, l)), [
    ["translation"], ["easy", "translation"], ["explanation", "synonyms", "translation"], ["explanation", "synonyms", "translation"],
  ]);
  for (const odd of ["", "all", 3, null, [], ["x"], {}]) assert.deepEqual(cleanHints(odd, "B1"), usualHints("B1"));
  assert.deepEqual(cleanHints(["synonyms", "x", "synonyms", "translation", "gloss", "easy"], "B1"), ["synonyms", "translation", "gloss"]);
  // What 0.36 saved.
  assert.deepEqual(["translation", "easy", "full"].map((o) => cleanHints(o, "B1").join()), ["translation", "easy,translation", "explanation,synonyms,translation"]);
  // A beginner's explanation is an easy one.
  assert.deepEqual(cleanHints(["explanation", "easy", "translation"], "A2"), ["easy", "translation"]);
  assert.deepEqual([kindsAt("A2").includes("explanation"), kindsAt("B1").includes("explanation")], [false, true]);
  assert.ok(isUsual(["easy", "translation"], "A2") && !isUsual(["translation", "easy"], "A2"));
});

const texts = { hint1: "Va por el mar.", easy: "Es grande.", hint2: ["buque"], hint3: "ship", gloss: "It crosses the sea.", lemma: "barco", partOfSpeech: "noun", gender: "masculine", verb: null };

test("every table at every level: the prompt, the reply format, the check and the steps agree", () => {
  assert.equal(all.length, 5 + 20 + 60);
  for (const level of LEVELS) {
    for (const chosen of all) {
      const name = `${level} ${chosen}`;
      const kinds = cleanHints(chosen, level);
      const own = kinds.includes("explanation") || kinds.includes("easy");
      const expected = [own && "hint1", kinds.includes("explanation") && "easy", kinds.includes("synonyms") && "hint2", "hint3", (level === "A1" || kinds.includes("gloss")) && "gloss"].filter(Boolean);
      const prompt = buildSystemPrompt(es, level, "en", chosen);
      const parts = ["hint1", "easy", "hint2", "hint3", "gloss"] as const;
      assert.deepEqual(parts.filter((p) => prompt.includes(`\n${p}: `)), expected, name);
      assert.doesNotMatch(prompt, /undefined|\n\n\n/, name);
      const schema = hintSchema(es, level, chosen);
      assert.deepEqual(parts.filter((p) => p in schema.properties), expected, name);
      assert.deepEqual([...schema.required].sort(), Object.keys(schema.properties).sort(), name);
      const r = toHintResult(Object.fromEntries(Object.entries(texts).filter(([k]) => k in schema.properties)), es, "barco", level, chosen);
      const steps = hintsOf({ explanation: r.hint1, synonyms: r.hint2, translation: r.hint3, ...(r.easy ? { easy: r.easy } : {}), ...(r.gloss ? { gloss: r.gloss } : {}) }, level, kinds);
      const both = kinds.includes("easy") && kinds.includes("explanation");
      const text = { easy: both ? texts.easy : texts.hint1, explanation: texts.hint1, synonyms: "buque", gloss: texts.gloss, translation: "ship" };
      assert.deepEqual(steps.map((s) => s.text), kinds.map((k) => text[k]), name);
      // The easy line stands above the explanation unless it has its own place.
      assert.equal(steps.some((s) => s.easy), kinds.includes("explanation") && !both, name);
    }
  }
});

test("another order asks Claude for the same, other hints do not", () => {
  const asked = (hints?: HintKind[], level = "B1") => askedFor(hintPlan(level, hints));
  assert.equal(asked(["translation", "explanation", "synonyms"]), asked());
  const different = [asked(), asked(["translation"]), asked(["easy", "translation"]), asked(["explanation", "translation"]), asked(["gloss", "translation"])];
  assert.equal(new Set(different).size, different.length);
});

test("an easy explanation is easy at every level", () => {
  assert.deepEqual(LEVELS.map((l) => hintPlan(l, ["easy"]).level), ["A1", "A2", "A2", "A2", "A2", "A2"]);
  assert.match(buildSystemPrompt(es, "C1", "en", ["easy"]), /at most 15 words in all/);
  const req = { word: "barco", sentence: "x", paragraph: "x", pageTitle: "", heading: "", language: "es", level: "C1" };
  assert.match(buildUserMessage({ ...req, hints: ["easy"] }), /<level>A2</);
  assert.match(buildUserMessage(req), /<level>C1</);
});

test("saved hints come in the chosen order, and cost by what they are", () => {
  const r: LookupRecord = {
    id: "1", at: "2026-12-20T10:00:00Z", url: "", language: "es", formSeen: "barco", lemma: "barco", partOfSpeech: "noun", gender: "masculine", verb: null,
    hintsShown: 1, level: "B1", explanation: "Va por el mar.", easy: "Es grande.", synonyms: ["buque"], translation: "ship",
  };
  const steps = (level: string, hints: HintKind[]) => savedHints(r, [r], level, hints).map((h) => `${h.kind} ${h.depth}`).join(", ");
  const three: HintKind[] = ["translation", "synonyms", "explanation"];
  assert.deepEqual(["A1", "A2", "B2"].map((l) => steps(l, three)), ["translation 1, synonyms 1, hint 1", "translation 2, synonyms 2, hint 1", "translation 3, synonyms 2, hint 1"]);
  assert.deepEqual(savedHints(r, [r], "B1", ["easy", "translation"]).map((h) => h.text), ["Es grande.", "ship"]);
  // Nothing of what was chosen is there: what there is.
  assert.equal(savedHints(r, [r], "B1", ["gloss"]).length, 3);
});
