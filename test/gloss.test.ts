import { test } from "node:test";
import assert from "node:assert/strict";
import { cardMessage, glossPrompt, toGlosses } from "../src/hints/card-texts.ts";
import { cardTextsWithClaude, claudeProvider } from "../src/hints/claude.ts";
import { buildSystemPrompt, hintSchema, toHintResult } from "../src/hints/prompt.ts";
import { hintsOf, latestWithHints } from "../src/shared/cards.ts";
import { LANGUAGES } from "../src/shared/languages.ts";
import { easiest, glossKey, glossOf, hideAnswer, makeQuiz, needsTexts, savedHints } from "../src/shared/quiz.ts";
import { track } from "../src/shared/strength.ts";
import type { LookupRecord } from "../src/shared/types.ts";

const { es, fr } = LANGUAGES;
const ship = "Something large that carries people or goods across the sea.";
const reply = { hint1: "Va por el mar. Lleva personas.", easy: "x", hint2: ["buque"], hint3: "ship", gloss: ship, lemma: "barco", partOfSpeech: "noun", gender: "masculine", verb: null };
const props = (level: string) => Object.keys(hintSchema(es, level).properties).slice(0, -4);

let n = 0;
const rec = (lemma: string, translation: string, more: Partial<LookupRecord> = {}): LookupRecord => ({
  id: `${lemma}${n}`, at: `2026-12-20T10:00:${String(n++ % 60).padStart(2, "0")}Z`, url: "", language: "es", formSeen: lemma, lemma, partOfSpeech: "noun",
  gender: "masculine", verb: null, hintsShown: 1, translation, native: "en", ...more,
});
const named = (list: ReturnType<typeof hintsOf>) => list.map((h) => `${h.kind} ${h.depth}`);
const kinds = (r: LookupRecord, level = r.level ?? "B1") => named(hintsOf(r, level));

test("each level asks Claude for its own hints", () => {
  assert.deepEqual(["A1", "A2", "B1"].map(props), [["hint3", "gloss"], ["hint1", "hint3"], ["hint1", "easy", "hint2", "hint3"]]);
  for (const level of ["A1", "A2", "B1", "C2"]) assert.deepEqual([...hintSchema(es, level).required].sort(), Object.keys(hintSchema(es, level).properties).sort());
  const [a1, a2, b1] = ["A1", "A2", "B1"].map((l) => buildSystemPrompt(es, l, "nb"));
  const has = (p: string) => ["hint1", "easy", "hint2", "hint3", "gloss"].filter((k) => p.includes(`\n${k}: `));
  assert.deepEqual([a1!, a2!, b1!].map(has), [["hint3", "gloss"], ["hint1", "hint3"], ["hint1", "easy", "hint2", "hint3"]]);
  assert.match(a1!, /You give a translation, plus/);
  assert.match(a1!, /gloss: an explanation in Norwegian \(bokmål\).*"brød".*Only Norwegian/);
  assert.match(a2!, /You give two hints/);
  assert.match(b1!, /You give three hints/);
  assert.doesNotMatch(a1! + a2!, /undefined|\n\n\n/);
});

test("replies at A1 and A2: what the level has", () => {
  const at = (level: string, more = {}) => toHintResult({ ...reply, ...more }, es, "barco", level);
  const parts = (r: ReturnType<typeof at>) => [r.hint1, r.easy, r.gloss, r.hint2, r.hint3];
  assert.deepEqual(parts(at("A1", { hint1: undefined, hint2: undefined })), ["", undefined, ship, [], "ship"]);
  assert.deepEqual(parts(at("A2")), [reply.hint1, undefined, undefined, [], "ship"]);
  assert.deepEqual(parts(at("B1", { easy: "Es grande. Va por el mar." })), [reply.hint1, "Es grande. Va por el mar.", undefined, ["buque"], "ship"]);
  // The explanation at A1 is only for the cards: without it the translation is still good.
  assert.deepEqual(parts(at("A1", { gloss: " " })), ["", undefined, undefined, [], "ship"]);
  assert.throws(() => toHintResult({ ...reply, gloss: " " }, es, "barco", "A1", ["gloss", "translation"]));
  assert.throws(() => at("A2", { hint1: "" }));
});

test("the translation never shows in the explanation before it", () => {
  assert.equal(hideAnswer("A large ship; ships cross the sea.", "ship"), "A large ___; ___ cross the sea.");
  assert.equal(hideAnswer(ship, "ship"), ship);
  assert.equal(hideAnswer("When someone announces news to all.", "he announced"), "When someone ___ news to all.");
  assert.equal(hideAnswer("To use a chance and make the most of it.", "to make the most of"), "To use a chance and ___ the ___ ___ it.");
  assert.equal(hideAnswer("When you own something: you have it.", "to have"), "When you own something: you have it.");
  assert.equal(hideAnswer("Et stort skip på sjøen.", "skip / båt"), "Et stort ___ på sjøen.");
  assert.equal(hideAnswer("Mat laget av melk; osten er gul.", "ost"), "Mat laget av melk; ___ er gul.");
  assert.equal(hideAnswer("A cathedral in a category of its own.", "cat"), "A cathedral in a category of its own.");
  assert.equal(at("A big ship"), "A big ___");
  function at(gloss: string) { return toHintResult({ ...reply, gloss }, es, "barco", "A1").gloss; }
});

test("each hint costs by its place: a translation least at A1, most from B1", () => {
  const a1 = rec("barco", "ship", { gloss: ship, level: "A1" });
  const a2 = rec("barco", "ship", { explanation: "Va por el mar.", level: "A2" });
  const b1 = rec("barco", "ship", { explanation: "Va por el mar.", synonyms: ["buque"], level: "B1" });
  assert.deepEqual([a1, a2, b1].map((r) => named(savedHints(r, [r], r.level!))), [["translation 1"], ["hint 1", "translation 2"], ["hint 1", "synonyms 2", "translation 3"]]);
  assert.equal(latestWithHints([a1])?.id, a1.id);
  const points = (hintsShown: 1 | 2 | 3) => [...track([{ ...a1, hintsShown }]).values()][0]!.points;
  assert.ok(points(1) > points(2) && points(2) >= points(3), String([1, 2, 3].map((d) => points(d as 1))));
});

test("saved words show the hints of the level now chosen, as far as they have them", () => {
  const a1 = rec("barco", "ship", { gloss: ship, level: "A1" });
  const b1 = rec("barco", "ship", { explanation: "Va por el mar.", easy: "Es grande.", synonyms: ["buque"], level: "B1" });
  const shown = (r: LookupRecord, all: LookupRecord[], level: string) => named(savedHints(r, all, level)).join(", ");
  const old = "hint 1, synonyms 2, translation 3";
  assert.deepEqual(["A1", "A2", "B1"].map((l) => shown(b1, [b1], l)), ["translation 1", "hint 1, translation 2", old]);
  assert.deepEqual(["A1", "A2"].map((l) => shown(a1, [a1], l)), ["translation 1", "translation 2"]);
  assert.deepEqual(["A1", "A2", "B1"].map((l) => shown(b1, [a1, b1], l)), ["translation 1", "hint 1, translation 2", old]);
  assert.equal(savedHints(b1, [a1, b1], "B1")[0]!.easy, "Es grande.");
});

const words = [["pan", "bread", "Food made from flour."], ["mesa", "table", "You eat at it."], ["perro", "dog", "An animal that barks."]] as const;
const known = words.map(([w, t, gloss]) => rec(w, t, { gloss, level: "A1" }));

test("cards at A1 show the word and three explanations in the main language, whatever the points", () => {
  const r = rec("barco", "ship", { gloss: ship, level: "A1" });
  for (const points of [-5, 0, 5]) {
    const q = makeQuiz(r, points, [r, ...known], "A1", Math.random, "en")!;
    assert.deepEqual([q.kind, q.native, q.shown, q.options.length], ["explanation", "en", "barco", 3]);
    assert.deepEqual(q.options.filter((o) => o.right).map((o) => o.text), [ship]);
    assert.ok(q.options.every((o) => o.right || known.some((k) => k.gloss === o.text)));
  }
  assert.deepEqual(kinds(easiest(r, [r], "A1", "en")), ["gloss 1", "translation 1"]);
  // Too few others: the word and its own hints. In another main language: not usable.
  assert.equal(makeQuiz(r, 0, [r, known[0]!], "A1", Math.random, "en"), null);
  assert.deepEqual([needsTexts(r, [r], "A1", "en"), needsTexts(r, [r], "A1", "nb")], [false, true]);
  // From A2 up the cards are in the language learned, as before.
  const spanish = [["pan", "Se come."], ["mesa", "Tiene cuatro patas."], ["perro", "Es un animal."]].map(([w, explanation], i) =>
    rec(w!, words[i]![1], { explanation, gloss: "Something.", level: "A2", cardTexts: { A1: { explanation: explanation!, synonyms: [], gap: "" } } }));
  assert.equal(makeQuiz(spanish[0]!, 0, [...spanish, ...known], "A2", Math.random, "en")?.native, undefined);
  assert.deepEqual(kinds(easiest(spanish[0]!, spanish, "A2", "en")), ["hint 1", "translation 2"]);
});

test("explanations written for cards count, unless marked as bad", () => {
  const r = rec("barco", "ship", { explanation: "Va por el mar.", synonyms: ["buque"], level: "B1" });
  assert.equal(needsTexts(r, [r], "A1", "en"), true);
  const text = { explanation: ship, synonyms: [], gap: "" };
  const have = { ...r, cardTexts: { [glossKey("en")]: text } };
  assert.equal(glossOf(have, [have], "en"), ship);
  assert.equal(glossOf(r, [have], "en"), ship, "written after the round began");
  assert.equal(needsTexts({ ...have, badPistas: [ship] }, [{ ...have, badPistas: [ship] }], "A1", "en"), true);
  const requests = [{ lookup: r, known: "Va por el mar.", bad: ["Bad one."] }, { lookup: rec("pan", "bread"), known: "", bad: ["Bad one."] }];
  const out = toGlosses({ words: [{ n: 1, explanation: " A big ship. " }, { n: 2, explanation: "Bad one." }, { n: 3, explanation: "?" }] }, requests);
  assert.deepEqual([...out], [[r.id, { ...text, explanation: "A big ___." }]]);
  assert.match(glossPrompt(fr, "nb"), /beginner in French[\s\S]*explanation in Norwegian/);
  assert.match(cardMessage(requests, es, "nb"), /Write every explanation in Norwegian \(bokmål\)\.$/);
});

test("the calls to Claude: one per lookup and one per round", async () => {
  const real = globalThis.fetch;
  const sent: { system: string; output_config: { format: { schema: unknown } } }[] = [];
  let text = "";
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)));
    const body = { id: "m", type: "message", role: "assistant", model: "claude-haiku-5-5", stop_reason: "end_turn", stop_sequence: null, content: [{ type: "text", text }], usage: { input_tokens: 10, output_tokens: 10 } };
    return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    text = JSON.stringify({ hint3: "ship", gloss: ship, lemma: "barco", partOfSpeech: "noun", gender: "masculine", verb: null });
    const { result } = await claudeProvider("not-a-key", "claude-haiku-5-5").getHints({ word: "barco", sentence: "Un barco.", paragraph: "", pageTitle: "", heading: "", language: "es", level: "A1" });
    assert.deepEqual([result.hint1, result.gloss, result.hint3], ["", ship, "ship"]);
    text = JSON.stringify({ words: [{ n: 1, explanation: ship }] });
    const r = rec("barco", "ship");
    const { texts } = await cardTextsWithClaude("not-a-key", es, [{ lookup: r, known: "", bad: [] }], "A1", "en");
    assert.equal(texts.get(r.id)?.explanation, ship);
    assert.equal(sent.length, 2);
    assert.doesNotMatch(JSON.stringify(sent[1]!.output_config.format.schema), /synonyms/);
  } finally {
    globalThis.fetch = real;
  }
});
