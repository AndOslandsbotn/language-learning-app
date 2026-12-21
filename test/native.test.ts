import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { APP_TEXT, languageName, listOf, translated } from "../src/shared/app-text.ts";
import { ITEMS } from "../src/shared/avatar.ts";
import { hintsOf } from "../src/shared/cards.ts";
import { LANGUAGES, learningCodes, NATIVE_CODES, nativeFrom } from "../src/shared/languages.ts";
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
  assert.equal(hintsOf(r)[0]!.native, "en");
  assert.equal(hintsOf({ ...r, translation: "hus", native: "nb" })[0]!.native, "nb");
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
