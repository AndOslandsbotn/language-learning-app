import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIndex, learnNames, noNames } from "../src/shared/match.ts";
import { marksIn, markedWord, MAX_PIECE, newForms, readArticleEnd, readPageText, type Piece } from "../src/shared/page-marks.ts";
import type { Item } from "../src/shared/strength.ts";

const item = (lemma: string, strength: number, forms = [lemma], partOfSpeech: Item["partOfSpeech"] = "noun"): Item => ({
  key: `es:${lemma}`, word: `es:${lemma}`, language: "es", lemma, partOfSpeech, forms, strength,
  known: false, knownSince: null, day: "2026-01-01", result: 2, chosen: false, translation: "secret",
});
const index = buildIndex([item("barco", 10), item("puerto", 70), item("echar de menos", 40, ["echa de menos"], "phrase")], "es", new Date(), ["el", "del"]);
const piece = (text: string, reads = true): Piece => ({ id: 7, text, before: "", reads });
const text = "El barco del puerto echa de menos Lisboa.";
const names = noNames();
learnNames(text, names);

test("marks are numbers only: start, end and colour", () => {
  const marks = marksIn(piece(text), index, names, { own: true, new: true });
  assert.deepEqual(marks, [3, 8, 0, 13, 19, 2, 20, 33, 1]);
  assert.ok(marks.every((n) => typeof n === "number"));
});

test("each kind of mark has its own switch", () => {
  const sun = piece("El barco brilla.");
  assert.deepEqual(marksIn(sun, index, names, { own: true, new: false }), [3, 8, 0]);
  assert.deepEqual(marksIn(sun, index, names, { own: false, new: true }), [9, 15, 3]);
  assert.deepEqual(marksIn({ ...sun, reads: false }, index, names, { own: false, new: true }), []);
});

test("the rest of an article: new words once, without names, menus and words being learned", () => {
  assert.deepEqual(newForms([piece(text), piece("Brilla el sol. El sol brilla."), piece("Suscríbete", false)], index, names), ["brilla", "sol"]);
});

test("a tapped word is recognised only as a whole", () => {
  const shows = { own: true, new: false };
  assert.equal(markedWord("Barco", index, names, shows)?.item?.lemma, "barco");
  assert.equal(markedWord("echa de menos", index, names, shows)?.item?.lemma, "echar de menos");
  assert.equal(markedWord("barco-puerto", index, names, shows), null);
  assert.equal(markedWord("sol", index, names, shows), null);
  assert.equal(markedWord("sol", index, names, { own: true, new: true })?.form, "sol");
});

test("what a page sends is checked", () => {
  for (const bad of ["", "null", "[]", "{}", '{"page":"a b","pieces":[]}', '{"page":"p","pieces":5}', '{"page":"<x>","pieces":[]}']) {
    assert.equal(readPageText(bad), null, bad);
    assert.equal(readArticleEnd(bad), null, bad);
  }
  const got = readPageText(JSON.stringify({ page: "p1", lang: 5, pieces: [[1, "uno", "antes de", 1], ["2", "x"], [3], [4, "y".repeat(MAX_PIECE + 1)], [-1, "z"], [5, "dos"]], gone: [2, "3"] }))!;
  assert.deepEqual(got, { page: "p1", lang: "", sample: "", gone: [2], more: false,
    pieces: [{ id: 1, text: "uno", before: "tes de", reads: true }, { id: 5, text: "dos", before: "", reads: false }] });
  assert.deepEqual(readArticleEnd('{"page":"p1","pieces":[1,"2",3.5,4]}'), { page: "p1", pieces: [1, 4] });
});
