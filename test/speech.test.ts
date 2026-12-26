import { test } from "node:test";
import assert from "node:assert/strict";
import { fullTable, rows, unpack } from "../src/shared/conjugate.ts";
import { LANGUAGES } from "../src/shared/languages.ts";
import { MAX_PART, speechParts, spokenForm, voiceFor } from "../src/shared/speech.ts";
import { ruleTable } from "../src/shared/rules.ts";

const voice = (name: string, lang: string, localService: boolean) => ({ name, lang, localService });

test("the voice: of the right language, on the device first, then the accent", () => {
  const all = [voice("A", "en-US", true), voice("B", "es-ES", false), voice("C", "es-MX", true), voice("D", "es_ES", true), voice("E", "fr-CA", false)];
  assert.equal(voiceFor(all, "es")!.name, "D");
  assert.equal(voiceFor(all.slice(0, 3), "es")!.name, "C");
  assert.equal(voiceFor(all.slice(0, 2), "es")!.name, "B");
  assert.equal(voiceFor(all, "fr")!.name, "E");
  assert.equal(voiceFor(all, "de"), null);
  assert.equal(voiceFor([voice("F", "est-EE", true)], "es"), null);
});

test("a text is spoken by sentence, and no part is too long", () => {
  assert.deepEqual(speechParts(" El mar  está en calma.\n¿Sales hoy? ¡Sí! ", "es"), ["El mar está en calma.", "¿Sales hoy?", "¡Sí!"]);
  assert.deepEqual(speechParts("barco", "es"), ["barco"]);
  assert.deepEqual(speechParts(" … ", "es"), []);
  const long = `${"la barca sale temprano, ".repeat(20)}y vuelve.`;
  const parts = speechParts(long, "es");
  assert.ok(parts.length > 1 && parts.every((p) => p.length <= MAX_PART), String(parts.map((p) => p.length)));
  assert.equal(parts.join(" "), long);
  assert.ok(parts.slice(0, -1).every((p) => p.endsWith(",")));
  assert.equal(speechParts("a".repeat(500), "es").join(""), "a".repeat(500));
});

test("the forms of a tense are said with one pronoun each, and without signs", () => {
  const said = (code: "es" | "fr" | "en", verb: string, tense: string) => {
    const lang = LANGUAGES[code];
    return rows(lang, tense, fullTable(lang, unpack(verb, ruleTable(code, verb)!)), verb).map((r) => spokenForm(r.text));
  };
  assert.deepEqual(said("es", "hablar", "ind_present"), ["yo hablo", "tú hablas", "él habla", "nosotros hablamos", "vosotros habláis", "ellos hablan"]);
  assert.deepEqual(said("fr", "parler", "subj_present").slice(0, 3), ["que je parle", "que tu parles", "qu'il parle"]);
  assert.equal(said("en", "talk", "ind_present")[2], "he talks");
  for (const code of ["es", "fr", "en"] as const) {
    const verb = { es: "hablar", fr: "parler", en: "talk" }[code];
    for (const tense of LANGUAGES[code].moods.flatMap((m) => m.forms)) {
      for (const line of said(code, verb, tense)) assert.match(line, /^[\p{L}' -]+$/u, `${code} ${tense}: ${line}`);
    }
  }
});
