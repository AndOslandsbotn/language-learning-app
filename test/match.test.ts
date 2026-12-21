import { test } from "node:test";
import assert from "node:assert/strict";
import { nounForms } from "../src/shared/forms.ts";
import { buildIndex, findWords, learnNames, noNames } from "../src/shared/match.ts";
import type { Item } from "../src/shared/strength.ts";
import type { PartOfSpeech } from "../src/shared/types.ts";

const forms = (lang: "es" | "fr", lemma: string, pos: PartOfSpeech = "noun") => nounForms(lang, lemma, pos).sort().join(" ");
const sorted = (s: string) => s.split(" ").sort().join(" ");

test("Spanish nouns: plurals", () => {
  for (const [w, all] of [
    ["casa", "casa casas"],
    ["luz", "luz luces"],
    ["canción", "canción canciones"],
    ["joven", "joven jóvenes"],
    ["examen", "examen exámenes"],
    ["país", "país países"],
    ["autobús", "autobús autobuses"],
    ["mes", "mes meses"],
    ["dios", "dios dioses"],
    ["lunes", "lunes"],
    ["café", "café cafés"],
    ["árbol", "árbol árboles"],
    ["baúl", "baúl baúles"],
    ["régimen", "régimen regímenes"],
  ] as const) assert.equal(forms("es", w), sorted(all), w);
});

test("Spanish nouns: other gender only for people and animals", () => {
  assert.equal(forms("es", "profesor"), sorted("profesor profesora profesores profesoras"));
  assert.equal(forms("es", "niña"), sorted("niño niña niños niñas"));
  assert.equal(forms("es", "alemán"), sorted("alemán alemana alemanes alemanas"));
  assert.equal(forms("es", "libro"), "libro libros");
  assert.equal(forms("es", "valor"), "valor valores");
  assert.equal(forms("es", "flor"), "flor flores");
});

test("Spanish adjectives", () => {
  assert.equal(forms("es", "rojo", "adjective"), sorted("rojo roja rojos rojas"));
  assert.equal(forms("es", "feliz", "adjective"), sorted("feliz felices"));
  assert.equal(forms("es", "mejor", "adjective"), sorted("mejor mejores"));
  assert.equal(forms("es", "bueno", "adjective"), sorted("bueno buena buenos buenas buen"));
  assert.equal(forms("es", "francés", "adjective"), sorted("francés francesa franceses francesas"));
});

test("French nouns", () => {
  assert.equal(forms("fr", "cheval"), sorted("cheval chevaux"));
  assert.equal(forms("fr", "festival"), sorted("festival festivals"));
  assert.equal(forms("fr", "bureau"), sorted("bureau bureaux"));
  assert.equal(forms("fr", "travail"), sorted("travail travaux"));
  assert.equal(forms("fr", "fils"), "fils");
  assert.equal(forms("fr", "acteur"), sorted("acteur actrice acteurs actrices"));
  assert.equal(forms("fr", "ouvrière"), sorted("ouvrier ouvrière ouvriers ouvrières"));
  assert.equal(forms("fr", "mer"), sorted("mer mers"));
  assert.equal(forms("fr", "lumière"), sorted("lumière lumières"));
});

test("French adjectives", () => {
  assert.equal(forms("fr", "beau", "adjective"), sorted("beau bel belle beaux belles"));
  assert.equal(forms("fr", "heureux", "adjective"), sorted("heureux heureuse heureuses"));
  assert.equal(forms("fr", "actif", "adjective"), sorted("actif active actifs actives"));
  assert.equal(forms("fr", "premier", "adjective"), sorted("premier première premiers premières"));
  assert.equal(forms("fr", "ancien", "adjective"), sorted("ancien ancienne anciens anciennes"));
  assert.equal(forms("fr", "rouge", "adjective"), sorted("rouge rouges"));
  assert.equal(forms("fr", "national", "adjective"), sorted("national nationale nationaux nationales"));
});

const now = new Date(2026, 11, 21, 12);
const item = (language: string, lemma: string, partOfSpeech: PartOfSpeech, seen: string[], over: Partial<Item> = {}): Item => ({
  key: `${language}:${lemma}:${partOfSpeech}`,
  word: "",
  chosen: false,
  language,
  lemma,
  partOfSpeech,
  forms: seen,
  strength: 0,
  known: false,
  day: "2026-12-01",
  result: 3,
  knownSince: null,
  translation: null,
  ...over,
});
const marked = (text: string, lang: string, items: Item[]) =>
  findWords(text, buildIndex(items, lang, now)).map((m) => text.slice(m.start, m.end));

test("marks only the verb form seen, but every form of a noun", () => {
  const items = [item("es", "tener", "verb", ["tuvo"]), item("es", "casa", "noun", ["casas"])];
  assert.deepEqual(marked("Tuvo una casa; tendremos dos CASAS y un casamiento.", "es", items), ["Tuvo", "casa", "CASAS"]);
});

test("accents count, and parts of words do not", () => {
  assert.deepEqual(marked("Está en esta estación.", "es", [item("es", "este", "determiner", ["esta"])]), ["esta"]);
});

test("a phrase wins over a word inside it, across spaces and apostrophes", () => {
  const items = [
    item("es", "echar de menos", "phrase", ["echamos de menos"]),
    item("es", "menos", "adverb", ["menos"]),
  ];
  assert.deepEqual(marked("Echamos\n de menos a menos gente.", "es", items), ["Echamos\n de menos", "menos"]);
  assert.deepEqual(marked("Aujourd’hui, l’homme dort.", "fr", [
    item("fr", "aujourd'hui", "adverb", ["aujourd'hui"]),
    item("fr", "homme", "noun", ["homme"]),
  ]), ["Aujourd’hui", "homme"]);
});

test("known words, words answered today and other languages are not marked", () => {
  const items = [
    item("es", "sol", "noun", ["sol"], { known: true }),
    item("es", "mar", "noun", ["mar"], { day: "2026-12-21", result: 0 }),
    item("fr", "pan", "noun", ["pan"]),
    item("es", "luz", "noun", ["luz"]),
  ];
  assert.deepEqual(marked("sol mar pan luces", "es", items), ["luces"]);
});

test("the weakest word wins when two share a form", () => {
  const vino = item("es", "vino", "noun", ["vino"], { strength: 40 });
  const venir = item("es", "venir", "verb", ["vino"], { strength: 5 });
  assert.equal(findWords("vino", buildIndex([venir, vino], "es", now))[0]!.item, venir);
});

const newIn = (text: string, lang: "es" | "fr" = "es", items: Item[] = [], known: string[] = []) => {
  const names = noNames();
  learnNames(text, names);
  return findWords(text, buildIndex(items, lang, now, known), names)
    .filter((m) => !m.item)
    .map((m) => m.form)
    .join(" ");
};

test("new words: everything not known, not being learned and not a name", () => {
  const items = [
    item("es", "casa", "noun", ["casa"]),
    item("es", "sol", "noun", ["sol"], { known: true }),
    item("es", "mar", "noun", ["mar"], { day: "2026-12-21", result: 0 }),
  ];
  assert.equal(newIn("La casa mira al sol y al mar, los soles y las casas brillan.", "es", items, ["la", "al"]), "mira los las brillan");
});

test("new words: names, acronyms, numbers and addresses are left out", () => {
  assert.equal(newIn("Ayer Sánchez viajó a Madrid. Sánchez habló del PP en 2026 en elpais.com y @maria."), "ayer viajó habló del en en");
  // A capital at the start of a sentence says nothing by itself.
  assert.equal(newIn("Barcelona gana. Todos ganan todos."), "barcelona gana todos ganan todos");
});

test("new words in French: no pieces around an apostrophe", () => {
  assert.equal(newIn("Aujourd’hui, l’homme dit qu’il vient.", "fr"), "homme dit il vient");
});

test("a word marked in bulk and looked up later is being learned again", () => {
  assert.deepEqual(findWords("luz", buildIndex([item("es", "luz", "noun", ["luz"])], "es", now, ["luz"]))[0]!.item!.lemma, "luz");
});

test("new words: a name in a link or bold text is still a name", () => {
  const names = noNames();
  learnNames("Sánchez", names, "según ");
  const index = buildIndex([], "es", now);
  assert.deepEqual(findWords("Sánchez", index, names, "según "), []);
  assert.deepEqual(findWords("Sánchez dijo", index, names).map((m) => m.form), ["dijo"]);
  // A large first letter in its own element leaves the rest of the word.
  assert.deepEqual(findWords("sta casa", index, names, "E").map((m) => m.form), ["casa"]);
});
