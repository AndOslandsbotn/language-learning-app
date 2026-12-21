import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSelection, oneLine, sentenceAround } from "../src/shared/text.ts";

test("oneLine joins whitespace and cuts to length", () => {
  assert.equal(oneLine("  Las noticias\n  de hoy ", 200), "Las noticias de hoy");
  assert.equal(oneLine("abcdef", 3), "abc");
});

test("a selection keeps words and phrases and drops surrounding punctuation", () => {
  assert.equal(cleanSelection("  fuimos, "), "fuimos");
  assert.equal(cleanSelection("«Dímelo"), "Dímelo");
  assert.equal(cleanSelection("echamos\n de   menos."), "echamos de menos");
  assert.equal(cleanSelection("¿a lo mejor?"), "a lo mejor");
});

test("a selection that is empty, too long or not text is refused", () => {
  assert.equal(cleanSelection("  ...  "), null);
  assert.equal(cleanSelection("2026"), null);
  assert.equal(cleanSelection("uno dos tres cuatro cinco seis siete ocho nueve"), null);
  assert.equal(cleanSelection("a".repeat(81)), null);
});

test("finds the sentence around an offset", () => {
  const p = "Ayer fuimos al mercado. ¿Qué compraste? Nada, no había fruta.";
  assert.equal(sentenceAround(p, p.indexOf("fuimos"), "es"), "Ayer fuimos al mercado.");
  assert.equal(sentenceAround(p, p.indexOf("compraste"), "es"), "¿Qué compraste?");
  assert.equal(sentenceAround(p, p.indexOf("fruta"), "es"), "Nada, no había fruta.");
});
