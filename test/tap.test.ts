import { test } from "node:test";
import assert from "node:assert/strict";
import { readTap } from "../src/shared/tap.ts";
import { sentenceAround } from "../src/shared/text.ts";

test("a tapped word is read with its context", () => {
  const tap = readTap(JSON.stringify({ word: "barco,", sentence: "El  barco salió.", paragraph: "El barco salió.", pageTitle: "Uno", heading: "Dos", pageLang: "es-ES", page: "p1", at: 3 }));
  assert.deepEqual(tap, {
    request: { word: "barco", sentence: "El barco salió.", paragraph: "El barco salió.", pageTitle: "Uno", heading: "Dos" },
    pageLang: "es-ES",
    page: "p1",
    paragraph: 3,
  });
});

test("what a page sends is checked and cut", () => {
  for (const bad of ["", "null", "[]", "5", "{}", '{"word":5}', '{"word":"..."}', JSON.stringify({ word: "a".repeat(500) })]) {
    assert.equal(readTap(bad), null, bad.slice(0, 20));
  }
  const tap = readTap(JSON.stringify({ word: "sol", paragraph: "x".repeat(9000), pageTitle: {}, heading: "y".repeat(900) }))!;
  assert.equal(tap.request.paragraph.length, 2000);
  assert.equal(tap.request.heading.length, 200);
  assert.equal(tap.request.pageTitle, "");
  assert.equal(tap.request.sentence, "sol");
  assert.equal(tap.paragraph, null);
});

test("a page's lang attribute need not be a language code", () => {
  for (const lang of ["es_ES", "español!", "", "x"]) {
    assert.equal(sentenceAround("Uno sale. Dos entra.", 12, lang), "Dos entra.", lang);
  }
});
