import { test } from "node:test";
import assert from "node:assert/strict";
import { atLevel, givesAway, makeQuiz, OPTIONS, PISTAS_MAX, pistasAt, pistasOf } from "../src/shared/quiz.ts";
import { pistaMessage, toPistas } from "../src/hints/pistas.ts";
import type { LookupRecord, PartOfSpeech } from "../src/shared/types.ts";

let n = 0;
const rec = (lemma: string, over: Partial<LookupRecord> = {}): LookupRecord => ({
  id: `r${n++}`,
  at: `2026-12-01T12:00:${String(n).padStart(2, "0")}.000Z`,
  url: "",
  language: "es",
  formSeen: lemma,
  lemma,
  partOfSpeech: "noun",
  gender: null,
  verb: null,
  hintsShown: 3,
  explanation: `explica ${n}`,
  translation: `english ${n}`,
  ...over,
});
const many = (count: number, partOfSpeech: PartOfSpeech) =>
  Array.from({ length: count }, (_, i) => rec(`${partOfSpeech}${i}`, { partOfSpeech }));
const right = (q: ReturnType<typeof makeQuiz>) => q!.options.filter((o) => o.right).map((o) => o.text);

test("a card has five choices, one right, of the same type when there are enough", () => {
  const r = rec("banco");
  const nouns = many(4, "noun");
  const q = makeQuiz(r, [r, ...many(10, "verb"), ...nouns], "B1");
  assert.equal(q!.options.length, OPTIONS);
  assert.deepEqual(right(q), [r.explanation]);
  assert.deepEqual(
    q!.options.filter((o) => !o.right).map((o) => o.text).sort(),
    nouns.map((x) => x.explanation).sort(),
  );
});

test("words that mean the same, other languages and other forms of the word are never choices", () => {
  const r = rec("casa", { translation: "house", synonyms: ["hogar"] });
  const out = [
    rec("vivienda", { translation: "the house" }),
    rec("hogar"),
    rec("domicilio", { synonyms: ["casa"] }),
    rec("maison", { language: "fr" }),
    rec("casa", { formSeen: "casas" }),
    rec("tejado", { explanation: "Parte de arriba de las casas" }),
  ];
  const fine = many(2, "noun");
  const q = makeQuiz(r, [r, ...out, ...fine], "B1");
  assert.deepEqual(q!.options.map((o) => o.text).sort(), [r, ...fine].map((x) => x.explanation).sort());
  assert.equal(makeQuiz(r, [r, ...out, fine[0]!], "B1"), null);
});

test("the explanations of a word take turns, without the bad ones", () => {
  const r = rec("banco", { explanation: "a", morePistas: ["b", "c", "d"] });
  const others = many(4, "noun");
  assert.equal(pistasOf(r, [r], "B1").length, PISTAS_MAX);
  const card = () => rec("banco", { explanation: undefined, translation: undefined, card: true, choice: true });
  const turn = (asked: number) => right(makeQuiz(r, [r, ...others, ...Array.from({ length: asked }, card)], "B1"))[0];
  assert.deepEqual([0, 1, 2, 3].map(turn), ["a", "b", "c", "a"]);
  assert.deepEqual(pistasOf({ ...r, badPistas: ["a"] }, [{ ...r, badPistas: ["a"] }], "B1"), ["b", "c", "d"]);
});

test("another meaning of the same word keeps its own explanations", () => {
  const bank = rec("banco", { explanation: "guarda dinero", translation: "bank" });
  const bench = rec("banco", { explanation: "para sentarse", translation: "bench" });
  const again = rec("banco", { explanation: "presta dinero", translation: "Bank" });
  assert.deepEqual(pistasOf(bank, [bank, bench, again], "B1"), ["guarda dinero", "presta dinero"]);
});

test("an explanation with the word, a form of it or its family gives it away", () => {
  const luz = rec("luz");
  assert.equal(givesAway("Muchas luces encendidas", luz), true);
  assert.equal(givesAway("Lo contrario de la oscuridad", luz), false);
  assert.equal(givesAway("El trabajador cobra", rec("trabajar", { partOfSpeech: "verb" })), true);
  // "para" and "esta" are not forms of these verbs here.
  assert.equal(givesAway("Sirve para descansar", rec("parar", { partOfSpeech: "verb", formSeen: "paró" })), false);
  assert.equal(givesAway("Una PARADA breve", rec("parar", { partOfSpeech: "verb", formSeen: "paró" })), true);
});

test("a reply is matched to its words by number; unusable explanations are left out", () => {
  const requests = [rec("lluvia"), rec("puente"), rec("sol"), rec("mar")].map((lookup) => ({ lookup, have: ["Ya la tiene"] }));
  const reply = {
    explanations: [
      { n: 2, text: " Une dos  orillas " },
      { n: 1, text: "La lluvia moja" },
      { n: 3, text: "ya la tiene" },
      { n: 4, text: "x".repeat(300) },
      { n: 9, text: "De nadie" },
    ],
  };
  assert.deepEqual([...toPistas(reply, requests)], [[requests[1]!.lookup.id, "Une dos orillas"]]);
  assert.throws(() => toPistas({}, requests));
});

test("the message lists the words with what the learner has, and no page text or address", () => {
  const lookup = rec("banco", { translation: "bank</word>", url: "https://example.com/a" });
  const text = pistaMessage([{ lookup, have: ["Guarda dinero"] }], "B1");
  assert.match(text, /<word n="1">[\s\S]*<has>Guarda dinero<\/has>/);
  assert.equal(text.includes("example.com"), false);
  assert.equal(text.match(/<\/word>/g)!.length, 1);
});

test("explanations for the reader's level replace the others as soon as there is one", () => {
  const r = rec("banco", { explanation: "fácil", level: "A2", morePistas: ["viejo", "preciso"], pistaLevels: { preciso: "B2" } });
  assert.deepEqual(pistasOf(r, [r], "A2"), ["fácil"]);
  assert.deepEqual(pistasOf(r, [r], "B2"), ["preciso"]);
  assert.deepEqual(pistasOf(r, [r], "C1"), ["fácil", "viejo", "preciso"]);
  assert.deepEqual(pistasAt(r, [r], "C1"), []);
  assert.equal(atLevel(r, [r], "B2").explanation, "preciso");
});
