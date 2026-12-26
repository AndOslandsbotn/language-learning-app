import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIndex, learnNames, noNames } from "../src/shared/match.ts";
import { marksIn, markedWord, MAX_PIECE, readArticleEnd, readPageText, readParagraphs, type Piece } from "../src/shared/page-marks.ts";
import { colourOf } from "../src/shared/page-marks.ts";
import { COLOURS, markStyles } from "../src/shared/mark-colours.ts";
import { readFileSync } from "node:fs";
import type { Item } from "../src/shared/strength.ts";

const item = (lemma: string, points: number, forms = [lemma], partOfSpeech: Item["partOfSpeech"] = "noun"): Item => ({
  key: `es:${lemma}`, word: `es:${lemma}`, language: "es", lemma, partOfSpeech, forms, points,
  known: false, knownSince: null, check: null, day: "2026-01-01", result: 2, translation: "secret",
});
const index = buildIndex([item("barco", -2), item("puerto", 7), item("echar de menos", 4, ["echa de menos"], "phrase")], "es", new Date(), ["el", "del"], new Map([["brilla", 4], ["luna", 10]]));
const piece = (text: string, reads = true): Piece => ({ id: 7, text, before: "", reads });
const text = "El barco del puerto echa de menos Lisboa.";
const names = noNames();
learnNames(text, names);

test("marks are numbers only: start, end and colour", () => {
  const marks = marksIn(piece(text), index, names, { own: true, new: true });
  assert.deepEqual(marks, [3, 8, 0, 13, 19, 3, 20, 33, 2]);
  assert.ok(marks.every((n) => typeof n === "number"));
});

test("each kind of mark has its own switch", () => {
  const sun = piece("El barco brilla.");
  assert.deepEqual(marksIn(sun, index, names, { own: true, new: false }), [3, 8, 0]);
  assert.deepEqual(marksIn(sun, index, names, { own: false, new: true }), [9, 15, 5]);
  assert.deepEqual(marksIn({ ...sun, reads: false }, index, names, { own: false, new: true }), []);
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

test("what a page says about its paragraphs is checked", () => {
  for (const bad of ["", "{}", '{"page":"p"}', '{"page":"p","paragraph":-1,"on":true}', '{"page":"p","paragraph":1,"on":1}', '{"page":"<x>","paragraphs":[]}']) {
    assert.equal(readParagraphs(bad), null, bad);
  }
  assert.deepEqual(readParagraphs('{"page":"p","paragraph":3,"on":false}'), { page: "p", paragraph: 3, on: false });
  assert.deepEqual(readParagraphs('{"page":"p","paragraph":3,"say":"Hola."}'), { page: "p", paragraph: 3, say: "Hola." });
  assert.equal(readParagraphs('{"page":"p","paragraph":3,"say":5}'), null);
  assert.deepEqual(readParagraphs('{"page":"p","paragraph":3,"sum":"Hola."}'), { page: "p", paragraph: 3, sum: "Hola." });
  assert.equal(readParagraphs('{"page":"p","paragraph":3,"sum":true}'), null);
  assert.deepEqual(readParagraphs('{"page":"p","paragraphs":[[0,[1,"2",3]],["x",[1]],[2]]}'), { page: "p", paragraphs: new Map([[0, [1, 3]]]) });
});

test("marks fade with the points: four steps for words looked up, three for the others", () => {
  const steps = (list: number[]) => list.map((n) => COLOURS[colourOf({ item: item("x", n), form: "x" }, index)]);
  assert.deepEqual(steps([-3, -1, 0, 2, 3, 5, 6, 9]), ["word-0", "word-0", "word-1", "word-1", "word-2", "word-2", "word-3", "word-3"]);
  const read = (n: number) => COLOURS[colourOf({ item: null, form: "x" }, { read: new Map([["x", n]]) })];
  assert.deepEqual([0, 2, 3, 5, 6, 9].map(read), ["new-0", "new-0", "new-1", "new-1", "new-2", "new-2"]);
  // Known from reading: no mark.
  assert.deepEqual(marksIn(piece("La luna."), index, noNames(), { own: true, new: true }), [0, 2, 4]);
});

test("the extension's stylesheet has the same colours as the app", () => {
  assert.ok(readFileSync("static/content.css", "utf8").includes(markStyles("llr")));
});
