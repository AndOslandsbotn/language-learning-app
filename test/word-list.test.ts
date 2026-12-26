import { test } from "node:test";
import assert from "node:assert/strict";
import { NOUNS } from "../src/shared/dictionary/nouns.ts";
import * as others from "../src/shared/dictionary/others.ts";
import { VERBS } from "../src/shared/dictionary/verbs.ts";
import { ES_VERBS } from "../src/shared/verbs/es.ts";
import { EN_VERBS } from "../src/shared/verbs/en.ts";
import { FR_VERBS } from "../src/shared/verbs/fr.ts";
import { MORE_VERBS, REGULAR_VERBS } from "../src/shared/verbs/more.ts";
import { wordForms } from "../src/shared/word-forms.ts";
import { listed, listEntry, wordListOf } from "../src/shared/word-list.ts";

const tables = { NOUNS, VERBS, ...others };

test("every line has seven cells, a Norwegian one and one to translate", () => {
  for (const [name, text] of Object.entries(tables)) {
    const lines = text.trim().split("\n");
    assert.equal(new Set(lines).size, lines.length, `${name}: a line twice`);
    for (const line of lines) {
      const cells = line.split("|");
      assert.ok(cells.length === 7 && cells[3] && cells.filter(Boolean).length > 1, line);
      for (const c of cells) assert.ok(c === c.trim() && !/(^|, ),|,$|,\S/.test(c), line);
      // Spanish, French and Italian nouns have a gender. The others may have an explanation instead.
      if (name === "NOUNS") for (const i of [0, 1, 4]) for (const w of cells[i]!.split(", ")) assert.ok(!w || / [mfbxp]$/.test(w), line);
    }
  }
});

test("the list has every verb the app can conjugate, and about 3,000 words a language", () => {
  for (const [code, own] of Object.entries({ es: ES_VERBS, fr: FR_VERBS, en: EN_VERBS }) as ["es" | "fr" | "en", object][]) {
    const missing = [...REGULAR_VERBS[code], ...Object.keys(code === "en" ? {} : MORE_VERBS[code]), ...Object.keys(own)].filter((v) => listed(code, v, "verb")?.partOfSpeech !== "verb");
    assert.deepEqual(missing, []);
    assert.ok(wordListOf(code).words.length > 3000);
  }
});

test("a word has one translation for each of its meanings, the main one first", () => {
  const nb = (code: "es" | "fr" | "en", lemma: string, pos: Parameters<typeof listed>[2]) => listEntry(listed(code, lemma, pos), "nb")?.meanings.map((m) => m.translation);
  assert.deepEqual(nb("es", "ser", "verb"), ["være"]);
  assert.deepEqual(nb("es", "llevar", "verb"), ["bære", "ha på seg", "ta med"]);
  assert.deepEqual(nb("fr", "avocat", "noun"), ["advokat", "avokado"]);
  const en = (lemma: string) => listEntry(listed("es", lemma, "verb"), "en")?.meanings.map((m) => m.translation);
  assert.deepEqual(en("ser"), ["to be"]);
  assert.deepEqual(en("deber"), ["must, should", "to owe"]);
  assert.equal(nb("es", "xqzt", "noun"), undefined);
  // The same small word can be sorted as a determiner or an adjective.
  assert.deepEqual(nb("es", "otro", "determiner"), ["annen"]);
});

test("forms are made by the rules, with their exceptions", () => {
  const forms = (...a: Parameters<typeof wordForms>) => wordForms(...a).map((f) => f.form);
  assert.deepEqual(forms("es", "profesor", "noun", true), ["profesores", "profesora", "profesoras"]);
  assert.deepEqual(forms("es", "luz", "noun"), ["luces"]);
  assert.deepEqual(forms("es", "canción", "noun"), ["canciones"]);
  assert.deepEqual(forms("es", "francés", "adjective"), ["francesa", "franceses", "francesas"]);
  assert.deepEqual(forms("es", "lunes", "noun"), []);
  assert.deepEqual(forms("fr", "beau", "adjective"), ["belle", "beaux", "belles", "bel"]);
  assert.deepEqual(forms("fr", "directeur", "noun", true), ["directeurs", "directrice", "directrices"]);
  assert.deepEqual(forms("fr", "journal", "noun"), ["journaux"]);
  assert.deepEqual(forms("fr", "actif", "adjective"), ["active", "actifs", "actives"]);
  assert.deepEqual(forms("en", "story", "noun"), ["stories"]);
  assert.deepEqual(forms("en", "big", "adjective"), ["bigger", "biggest"]);
  assert.deepEqual(forms("en", "beautiful", "adjective"), []);
});
