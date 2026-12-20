import { test } from "node:test";
import assert from "node:assert/strict";
import { sentenceAround } from "../src/shared/text.ts";

test("finds the sentence around an offset", () => {
  const p = "Ayer fuimos al mercado. ¿Qué compraste? Nada, no había fruta.";
  assert.equal(sentenceAround(p, p.indexOf("fuimos"), "es"), "Ayer fuimos al mercado.");
  assert.equal(sentenceAround(p, p.indexOf("compraste"), "es"), "¿Qué compraste?");
  assert.equal(sentenceAround(p, p.indexOf("fruta"), "es"), "Nada, no había fruta.");
});
