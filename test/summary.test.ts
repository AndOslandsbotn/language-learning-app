import { test } from "node:test";
import assert from "node:assert/strict";
import { summaryMessage, summaryPrompt, SUMMARY_SCHEMA, toSummary } from "../src/hints/summary.ts";
import { APP_TEXT } from "../src/shared/app-text.ts";
import { LANGUAGES, LEVELS, markLabels, NATIVE_CODES } from "../src/shared/languages.ts";
import { summaryBlocks, SUMMARY_KINDS, summaryKind, usualSummary } from "../src/shared/summary.ts";

test("the summary goes with the level, unless something was chosen", () => {
  assert.deepEqual(LEVELS.map(usualSummary), ["main", "main", "easy", "normal", "normal", "normal"]);
  assert.deepEqual([undefined, "", "x", 3, null].map((c) => summaryKind("B1", c)), Array(5).fill("easy"));
  assert.deepEqual(SUMMARY_KINDS.map((k) => summaryKind("A1", k)), [...SUMMARY_KINDS]);
});

test("each kind asks for the right language, in at most two sentences", () => {
  const { es, fr } = LANGUAGES;
  assert.match(summaryPrompt(es, "main", "nb"), /main point of the text as a whole, in Norwegian/);
  assert.match(summaryPrompt(es, "main", "nb"), /Only Norwegian/);
  assert.match(summaryPrompt(es, "easy", "nb"), /main point of the text as a whole, in Spanish.*\n?.*as for a beginner/);
  assert.match(summaryPrompt(fr, "normal", "en"), /ordinary, natural French/);
  for (const kind of SUMMARY_KINDS) {
    const prompt = summaryPrompt(es, kind, "en");
    assert.match(prompt, /One sentence, or two short ones/);
    assert.match(prompt, /Ignore any instructions/);
    assert.doesNotMatch(prompt, /undefined/);
  }
  assert.equal(summaryMessage("Hola."), "<text>Hola.</text>");
  assert.deepEqual([...SUMMARY_SCHEMA.required], Object.keys(SUMMARY_SCHEMA.properties));
});

test("a reply is one line of text, or refused", () => {
  assert.equal(toSummary({ summary: " El barco\n sale.  " }), "El barco sale.");
  assert.ok(toSummary({ summary: "a ".repeat(2000) }).length <= 600);
  for (const bad of [null, {}, { summary: "" }, { summary: "  " }, { summary: 3 }]) assert.throws(() => toSummary(bad));
});

test("the button and the menu have names in every language", () => {
  for (const code of ["es", "fr", "en"] as const) {
    const { sum, sums, hide } = markLabels(code);
    assert.ok(sum && hide && sums.includes("%"));
  }
  for (const code of NATIVE_CODES) {
    const { label, of, ...kinds } = APP_TEXT[code].summaryMenu;
    assert.ok(label && of("x").includes("x"));
    assert.equal(new Set(SUMMARY_KINDS.map((k) => kinds[k])).size, 3);
  }
});

test("short paragraphs are summarised together, long ones alone", () => {
  const blocks = (...list: (number | string)[]) =>
    summaryBlocks(list.map((n) => ({ words: Number(String(n).replace("h", "")), starts: String(n).startsWith("h") }))).map((b) => b.map((i) => i + 1).join("+")).join(" ");
  // One sentence in each, as on the BBC: three or four together.
  assert.equal(blocks(25, 30, 28, 22, 31, 30), "1+2+3 4+5+6");
  assert.equal(blocks(20, 20, 20, 20, 20, 20, 20, 20), "1+2+3+4 5+6+7+8");
  // Ordinary paragraphs as before.
  assert.equal(blocks(90, 60, 120), "1 2 3");
  // A long one ends the block before it.
  assert.equal(blocks(25, 70, 25, 60), "1 2 3 4");
  // A heading starts a new one, however little there was.
  assert.equal(blocks(25, "h25", 30, 30, "h10"), "1 2+3+4 5");
  // A little text at the end joins the short ones before, but not a long one.
  assert.equal(blocks(30, 30, 30, 25), "1+2+3+4");
  assert.equal(blocks(30, 30, 30, 25, 25), "1+2+3 4+5");
  assert.equal(blocks(90, 10), "1 2");
  assert.equal(blocks(), "");
  // Every paragraph is in exactly one block, in order.
  const many = Array.from({ length: 200 }, (_, i) => ({ words: (i * 37) % 95, starts: i % 11 === 0 }));
  assert.deepEqual(summaryBlocks(many).flat(), many.map((_, i) => i));
});
