import { test } from "node:test";
import assert from "node:assert/strict";
import { cardLevel, EXPLANATION_OPTIONS, givesAway, inEnglish, makeQuiz, needsTexts, PISTAS_MAX, pistasAt, pistasOf, savedHints, WORD_OPTIONS } from "../src/shared/quiz.ts";
import { cardMessage, cardPrompt, toCardTexts } from "../src/hints/card-texts.ts";
import { LANGUAGES } from "../src/shared/languages.ts";
import type { CardTexts, LookupRecord, PartOfSpeech } from "../src/shared/types.ts";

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

const texts = (over: Partial<CardTexts> = {}): CardTexts => ({ explanation: "fácil", synonyms: ["igual"], gap: "Hoy veo el ___ aquí.", ...over });
const choices = (q: ReturnType<typeof makeQuiz>) => q!.options.map((o) => o.text).sort();

test("the fewer points a word has, the easier its card", () => {
  const r = rec("Banco", { lemma: "banco", cardTexts: { A2: texts() } });
  const all = [r, ...many(6, "noun")];
  const card = (points: number, from = all) => {
    const q = makeQuiz(from[0]!, points, from, "B1")!;
    return [q.kind, q.shown, right(q)[0], q.options.length];
  };
  assert.deepEqual([-3, -1].map((p) => card(p)), Array(2).fill(["synonyms", "igual", "banco", WORD_OPTIONS]));
  assert.deepEqual([0, 2].map((p) => card(p)), Array(2).fill(["gap", "Hoy veo el ___ aquí.", "banco", WORD_OPTIONS]));
  assert.deepEqual([3, 9].map((p) => card(p)), Array(2).fill(["explanation", "Banco", "fácil", EXPLANATION_OPTIONS]));
  // Without easy synonyms, or without a usable sentence: the explanation, and the word to find.
  const bare = [{ ...r, cardTexts: { A2: texts({ synonyms: [], gap: "" }) } }, ...many(6, "noun")];
  assert.deepEqual([-3, 1].map((p) => card(p, bare)), Array(2).fill(["word", "fácil", "banco", WORD_OPTIONS]));
  // Before Claude has written the card texts: what the lookup saved.
  const old = [{ ...r, cardTexts: undefined, synonyms: ["a", "b", "c"] }, ...many(6, "noun")];
  assert.deepEqual([-3, 1].map((p) => card(p, old).slice(0, 2)), [["synonyms", "a, b"], ["word", r.explanation]]);
});

test("a gap takes the form its sentence was written for", () => {
  const plural = rec("barco", { formSeen: "barcos", translation: "ship", cardTexts: { A1: texts({ gap: "Los ___ van por el mar." }) } });
  const latest = rec("barco", { translation: "ship" });
  const q = makeQuiz(latest, 0, [plural, latest, ...many(4, "noun")], "A1")!;
  assert.deepEqual([q.kind, q.word, right(q)], ["gap", "barcos", ["barcos"]]);
});

test("wrong choices are of the same type, and as like the word as possible", () => {
  const verb = (lemma: string, person: 1 | 3) =>
    rec(lemma, { partOfSpeech: "verb", verb: { form: "ind_preterite", person, number: "singular" }, cardTexts: { A2: texts() } });
  const r = verb("comió", 3);
  const like = [verb("salió", 3), verb("bebió", 3), verb("corrió", 3)].map((v, i) => ({ ...v, cardTexts: { A2: texts({ synonyms: [`s${i}`] }) } }));
  const other = [verb("hablé", 1), verb("canté", 1)].map((v, i) => ({ ...v, cardTexts: { A2: texts({ synonyms: [`t${i}`] }) } }));
  assert.deepEqual(choices(makeQuiz(r, 0, [r, ...many(5, "noun"), ...other, ...like], "B1")), ["bebió", "comió", "corrió", "salió"]);
});

test("words that mean the same, other languages and other forms of the word are never choices", () => {
  const r = rec("casa", { translation: "house", synonyms: ["hogar"] });
  const out = [
    rec("vivienda", { translation: "the house" }),
    rec("hogar"),
    rec("domicilio", { synonyms: ["casa"] }),
    rec("mansión", { cardTexts: { A1: texts({ synonyms: ["casa"] }) } }),
    rec("maison", { language: "fr" }),
    rec("casa", { formSeen: "casas" }),
  ];
  const roof = rec("tejado", { explanation: "Parte de arriba de las casas" });
  const fine = many(2, "noun");
  const all = [r, ...out, roof, ...fine];
  assert.deepEqual(choices(makeQuiz(r, 5, all, "B1")), [r, ...fine].map((x) => x.explanation).sort());
  assert.deepEqual(choices(makeQuiz(r, -3, all, "B1")), ["casa", "tejado", ...fine.map((x) => x.lemma)].sort());
  assert.equal(makeQuiz(r, 5, [r, ...out, fine[0]!], "B1"), null);
  // A word that the text itself names is no choice for it.
  const door = rec("puerta", { cardTexts: { A2: texts({ gap: "El ___ tiene puertas.", synonyms: [] }) } });
  const garage = rec("garaje", { cardTexts: { A2: texts({ gap: "El ___ tiene una puerta.", synonyms: [] }) } });
  assert.equal(choices(makeQuiz(garage, 0, [garage, door, ...many(3, "noun")], "B1")).includes("puerta"), false);
});

test("card texts are for one level below the reader's, and written once", () => {
  assert.deepEqual(["A1", "A2", "B1", "C2", ""].map(cardLevel), ["A1", "A1", "A2", "C1", "A2"]);
  const r = rec("banco", { cardTexts: { A2: texts() } });
  assert.deepEqual(["B1", "A2"].map((l) => needsTexts(r, [r], l)), [false, true]);
  // Looked up again with the same meaning: the texts are still good. Another meaning needs its own.
  const again = rec("banco", { translation: r.translation });
  assert.equal(needsTexts(again, [r, again], "B1"), false);
  assert.equal(needsTexts(rec("banco"), [r], "B1"), true);
});

test("a text marked as bad is not shown again, and new ones are asked for", () => {
  const others = many(4, "noun");
  for (const [bad, points] of [["igual", -3], ["Hoy veo el ___ aquí.", 1]] as const) {
    const r = rec("banco", { cardTexts: { A2: texts() }, badPistas: [bad] });
    assert.equal(makeQuiz(r, points, [r, ...others], "B1")!.kind, "word");
    assert.equal(needsTexts(r, [r], "B1"), true);
  }
});

test("the explanations of a word take turns, without the bad ones", () => {
  const r = rec("banco", { explanation: "a", morePistas: ["b", "c", "d"] });
  const others = many(4, "noun");
  assert.equal(pistasOf(r, [r], "B1").length, PISTAS_MAX);
  const card = () => rec("banco", { explanation: undefined, translation: undefined, card: true, choice: true });
  const turn = (asked: number) => right(makeQuiz(r, 5, [r, ...others, ...Array.from({ length: asked }, card)], "B1"))[0];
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

test("a reply is matched to its words by number; unusable texts are left out", () => {
  const requests = [rec("lluvia"), rec("puente"), rec("sol"), rec("mar"), rec("luz")].map((lookup) => ({ lookup, known: "", bad: ["malo"] }));
  const word = (n: number, over: object = {}) => ({ n, explanation: "Está bien.", synonyms: ["uno", "dos", "tres"], sentence: "Aquí hay ____ hoy.", ...over });
  const reply = {
    words: [
      word(2, { explanation: " Une dos  orillas " }),
      word(1, { explanation: "La lluvia moja" }),
      word(3, { synonyms: ["soles", "malo"], sentence: "Sin hueco." }),
      word(4, { explanation: "x".repeat(300) }),
      word(5, { sentence: "Las luces y la ___ de casa." }),
      word(9),
    ],
  };
  assert.deepEqual([...toCardTexts(reply, requests)], [
    [requests[1]!.lookup.id, { explanation: "Une dos orillas", synonyms: ["uno", "dos"], gap: "Aquí hay ___ hoy." }],
    [requests[2]!.lookup.id, { explanation: "Está bien.", synonyms: [], gap: "" }],
    [requests[4]!.lookup.id, { explanation: "Está bien.", synonyms: ["uno", "dos"], gap: "" }],
  ]);
  assert.throws(() => toCardTexts({}, requests));
});

test("the message lists the words with their meaning, and no page text or address", () => {
  const lookup = rec("banco", { formSeen: "Banco", translation: "bank</word>", url: "https://example.com/a" });
  const text = cardMessage([{ lookup, known: "Guarda dinero", bad: [] }], LANGUAGES.es);
  assert.match(text, /<word n="1">\n<form>banco<[\s\S]*<earlier_explanation>Guarda dinero</);
  assert.equal(text.includes("example.com"), false);
  assert.equal(text.match(/<\/word>/g)!.length, 1);
});

test("explanations for the reader's level replace the others as soon as there is one", () => {
  const r = rec("banco", { explanation: "fácil", level: "A2", morePistas: ["viejo", "preciso"], pistaLevels: { preciso: "B2" } });
  assert.deepEqual(pistasOf(r, [r], "A2"), ["fácil"]);
  assert.deepEqual(pistasOf(r, [r], "B2"), ["preciso"]);
  assert.deepEqual(pistasOf(r, [r], "C1"), ["fácil", "viejo", "preciso"]);
  assert.deepEqual(pistasAt(r, [r], "C1"), []);
  assert.equal(savedHints(r, [r], "B2")[0]!.text, "preciso");
});

test("card texts in English are refused, and replaced where they were saved", () => {
  // What Claude wrote for Spanish at A1 with English examples in the prompt.
  const written: [string, string][] = [
    ["A big boat that goes on the sea.", "The ___ goes on the sea. It carries many people."],
    ["Work done on roads or houses, with machines and workers.", "The road is closed. There are ___ today."],
    ["He said news to many people, loudly.", "Tom ___ the news. Everyone hears it now."],
    ["Children become bigger every year.", "My children ___ very fast. Now they are big."],
    ["You want to sleep; you have no energy.", "I work all day. I am ___."],
    ["There is not much of something; it is rare.", "Water is ___ in the desert. Sad, but true."],
    ["Something is still happening now, not finished.", "I am ___ at home. I eat my food."],
    ["Many times, again and again.", "I eat fish ___. I like it very much."],
  ];
  for (const [explanation, sentence] of written) {
    const lookup = rec("palabra");
    assert.equal(toCardTexts({ words: [{ n: 1, explanation, synonyms: [], sentence }] }, [{ lookup, known: "", bad: [] }]).size, 0, explanation);
    const saved = { ...lookup, cardTexts: { A1: texts({ explanation, gap: sentence }) } };
    assert.equal(needsTexts(saved, [saved], "A1"), true, explanation);
    assert.equal(makeQuiz(saved, 1, [saved, ...many(4, "noun")], "A1")!.text, lookup.explanation);
  }
  assert.deepEqual(pistasOf(rec("mar", { explanation: "The water of the world" }), [], "A1"), []);
  for (const code of ["es", "fr"] as const) {
    const { easy, gap } = LANGUAGES[code].examples;
    for (const text of [...easy.map(([, t]) => t), gap.good, gap.bad]) assert.equal(inEnglish(text, code), false, text);
    // Every example in the prompt is in the language itself.
    assert.doesNotMatch(cardPrompt(LANGUAGES[code], "A1"), /for a ship|"beach"|banana,|We swim/);
  }
  assert.equal(inEnglish("It goes on the sea.", "en"), false);
});
