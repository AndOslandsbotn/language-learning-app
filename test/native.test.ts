import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { APP_TEXT, languageName, listOf, translated } from "../src/shared/app-text.ts";
import { ITEMS } from "../src/shared/avatar.ts";
import { hintsOf } from "../src/shared/cards.ts";
import { genderName, grammarLine, LANGUAGES, learningCodes, markLabels, NATIVE_CODES, nativeFrom, setReader, textCode, typeName, uiOf } from "../src/shared/languages.ts";
import { buildSystemPrompt } from "../src/hints/prompt.ts";
import type { LookupRecord } from "../src/shared/types.ts";

test("the main language follows the browser on a new install, else English", () => {
  assert.deepEqual(["nb-NO", "nn", "no", "es-MX", "fr", "de", undefined].map(nativeFrom), ["nb", "nb", "nb", "es", "fr", "en", "en"]);
});

test("the main language is never one of the languages being learned", () => {
  const languages = { es: {}, fr: {}, en: {} };
  assert.deepEqual(learningCodes({ languages, native: "nb" }), ["es", "fr", "en"]);
  assert.deepEqual(learningCodes({ languages, native: "en" }), ["es", "fr"]);
});

test("the prompt translates into the main language and explains in the language learned", () => {
  const p = buildSystemPrompt(LANGUAGES.en, "B1", "nb");
  assert.match(p, /hint3: the Norwegian \(bokmål\) translation/);
  assert.match(p, /hint1: a short explanation in English/);
  assert.doesNotMatch(p, /No English/);
  assert.match(buildSystemPrompt(LANGUAGES.es, "B1"), /hint3: the English translation/);
});

test("a translation keeps the language it was made in", () => {
  const r = { translation: "house" } as LookupRecord;
  assert.equal(hintsOf(r, "B1")[0]!.native, "en");
  assert.equal(hintsOf({ ...r, translation: "hus", native: "nb" }, "B1")[0]!.native, "nb");
});

test("every main language has every text", () => {
  const en = APP_TEXT.en;
  for (const code of NATIVE_CODES) {
    const t = APP_TEXT[code];
    assert.deepEqual(Object.keys(t.page).sort(), Object.keys(en.page).sort(), code);
    assert.ok(Object.values(t.page).every(Boolean), code);
    assert.equal(t.items.length, ITEMS.length, code);
    if (code !== "en") assert.deepEqual(Object.keys(t.messages), Object.keys(APP_TEXT.nb.messages), code);
  }
  assert.equal(translated(APP_TEXT.nb, "Sign-in was cancelled."), "Innloggingen ble avbrutt.");
  assert.equal(translated(APP_TEXT.nb, "Something else"), "Something else");
  assert.equal(listOf("nb", ["en bok", "briller"]), "en bok og briller");
  assert.equal(languageName("nb", "fr"), "fransk");
});

test("the messages translated are messages the code has, and the pages name texts that exist", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts") && !f.endsWith("app-text.ts"));
  const code = files.map((f) => readFileSync(`src/${f}`, "utf8")).join("\n");
  for (const m of Object.keys(APP_TEXT.nb.messages)) assert.ok(code.includes(m), m);
  for (const page of ["home", "popup"]) {
    for (const [, key] of readFileSync(`static/${page}.html`, "utf8").matchAll(/data-t="(\w+)"/g)) {
      assert.ok(key! in APP_TEXT.en.page, `${page}: ${key}`);
    }
  }
});

test("beginners read the texts in their main language, the others in the one they learn", () => {
  const at = (level: string, native: "en" | "nb" | "es" | "fr" = "en") => setReader({ native, languages: { es: { level }, fr: { level: "B1" } } });
  const { es, fr } = LANGUAGES;
  at("B1");
  assert.deepEqual([textCode("es"), uiOf("es").thisWeek, typeName(es, "noun", "feminine")], ["es", "Esta semana", "sustantivo femenino"]);
  for (const level of ["A1", "A2"]) {
    at(level);
    assert.deepEqual([textCode("es"), uiOf("es").thisWeek, markLabels("es").stop], ["en", "This week", "Stop"]);
    assert.deepEqual([typeName(es, "noun", "feminine"), genderName(es, "feminine"), typeName(es, "verb", null)], ["noun, feminine", "feminine", "verb"]);
    // Each language by its own level.
    assert.deepEqual([textCode("fr"), uiOf("fr").thisWeek, genderName(fr, "masculine")], ["fr", "Cette semaine", "masculin"]);
  }
  at("A1", "nb");
  assert.deepEqual([uiOf("es").thisWeek, genderName(es, "both")], ["Denne uken", "hankjønn og hunkjønn"]);
  // The tenses keep their names.
  const verb = { lemma: "decir", partOfSpeech: "verb", gender: null, verb: { form: "ind_present", person: 3, number: "singular" } } as const;
  assert.match(grammarLine(es, verb), /^verb · decir — Indicativo presente/);
  at("A2", "fr");
  assert.equal(uiOf("es").thisWeek, "Cette semaine");
});

test("the texts say the same things in every language", () => {
  const shape = (o: object): unknown => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && typeof v === "object" && !Array.isArray(v) ? shape(v) : Array.isArray(v) ? v.length : typeof v]));
  setReader({ native: "nb", languages: { es: { level: "A1" } } });
  assert.deepEqual(shape(uiOf("es")), shape(LANGUAGES.en.ui));
});
