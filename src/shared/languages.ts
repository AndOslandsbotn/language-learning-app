// Everything that differs per language: the full names of verb forms, parts of
// speech and genders, the text of the popup and the home page, and the notes the
// prompt needs. Claude answers with short codes from these tables; the app looks
// up the names, so they are always written the same way.
import type { Gender, HintResult, PartOfSpeech, VerbDetails } from "./types.ts";
import type { WordStatus } from "./words.ts";

export const LANGUAGE_CODES = ["es", "fr"] as const;
export type LangCode = (typeof LANGUAGE_CODES)[number];

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export interface VerbForm {
  code: string;
  /** Full name in the language itself, e.g. "Indicativo pretérito perfecto simple". */
  name: string;
  /** False for forms without person: infinitive, gerund, participle. */
  finite: boolean;
}

/** Text of the popup and of the language's page on the home page. */
export interface UiText {
  hint: string;
  synonyms: string;
  english: string;
  more: string;
  thisWeek: string;
  weekSummary: (lookups: number, firstHintOnly: number) => string;
  words: string;
  noLookups: string;
  columns: { word: string; type: string; lookups: string; hintsNeeded: string; status: string };
  status: Record<WordStatus, string>;
}

export interface Language {
  code: LangCode;
  /** The language's name in itself, shown on its page and button. */
  name: string;
  /** The language's name in English, used in the prompt. */
  englishName: string;
  verbForms: readonly VerbForm[];
  partOfSpeech: Record<PartOfSpeech, string>;
  /** Noun with gender, e.g. "sustantivo femenino". */
  noun: Record<Gender, string>;
  person: (person: 1 | 2 | 3, number: "singular" | "plural") => string;
  ui: UiText;
  /** Rules and examples for this language, added to the prompt. */
  promptNotes: string;
}

const es: Language = {
  code: "es",
  name: "Español",
  englishName: "Spanish",
  verbForms: [
    { code: "ind_present", name: "Indicativo presente", finite: true },
    { code: "ind_preterite", name: "Indicativo pretérito perfecto simple", finite: true },
    { code: "ind_imperfect", name: "Indicativo pretérito imperfecto", finite: true },
    { code: "ind_future", name: "Indicativo futuro simple", finite: true },
    { code: "ind_conditional", name: "Indicativo condicional simple", finite: true },
    { code: "ind_present_perfect", name: "Indicativo pretérito perfecto compuesto", finite: true },
    { code: "ind_pluperfect", name: "Indicativo pretérito pluscuamperfecto", finite: true },
    { code: "ind_past_anterior", name: "Indicativo pretérito anterior", finite: true },
    { code: "ind_future_perfect", name: "Indicativo futuro compuesto", finite: true },
    { code: "ind_conditional_perfect", name: "Indicativo condicional compuesto", finite: true },
    { code: "subj_present", name: "Subjuntivo presente", finite: true },
    { code: "subj_imperfect", name: "Subjuntivo pretérito imperfecto", finite: true },
    { code: "subj_present_perfect", name: "Subjuntivo pretérito perfecto compuesto", finite: true },
    { code: "subj_pluperfect", name: "Subjuntivo pretérito pluscuamperfecto", finite: true },
    { code: "subj_future", name: "Subjuntivo futuro simple", finite: true },
    { code: "subj_future_perfect", name: "Subjuntivo futuro compuesto", finite: true },
    { code: "imperative", name: "Imperativo", finite: true },
    { code: "infinitive", name: "Infinitivo", finite: false },
    { code: "gerund", name: "Gerundio", finite: false },
    { code: "participle", name: "Participio", finite: false },
  ],
  partOfSpeech: {
    noun: "sustantivo",
    verb: "verbo",
    adjective: "adjetivo",
    adverb: "adverbio",
    pronoun: "pronombre",
    preposition: "preposición",
    conjunction: "conjunción",
    determiner: "determinante",
    interjection: "interjección",
    phrase: "locución",
    other: "otro",
  },
  noun: {
    masculine: "sustantivo masculino",
    feminine: "sustantivo femenino",
    both: "sustantivo masculino y femenino",
  },
  person: (p, n) => {
    const who = {
      singular: { 1: "yo", 2: "tú", 3: "él, ella, usted" },
      plural: { 1: "nosotros", 2: "vosotros", 3: "ellos, ellas, ustedes" },
    }[n][p];
    return `${p}.ª persona del ${n === "singular" ? "singular" : "plural"} (${who})`;
  },
  ui: {
    hint: "Pista",
    synonyms: "Sinónimos",
    english: "Inglés",
    more: "Más",
    thisWeek: "Esta semana",
    weekSummary: (n, k) =>
      `${n} ${n === 1 ? "consulta" : "consultas"}; ${k} solo ${k === 1 ? "necesitó" : "necesitaron"} la primera pista.`,
    words: "Palabras",
    noLookups: "Todavía no hay consultas.",
    columns: {
      word: "Palabra",
      type: "Tipo",
      lookups: "Consultas",
      hintsNeeded: "Pistas necesarias",
      status: "Estado",
    },
    status: { new: "nueva", learning: "aprendiendo", known: "conocida" },
  },
  promptNotes: `Spanish rules:
- Verbs: the lemma is the infinitive without attached pronouns (dímelo -> decir). Keep "-se" only when the sentence uses the verb pronominally with its own meaning (se acordó -> acordarse).
- Compound tenses are built with haber (ha comido, hubiera previsto). A participle after a form of haber, or in a passive with ser (fue cesado), is a verb.
- The condicional belongs to the indicativo: use ind_conditional and ind_conditional_perfect.
- hubiera/hubiese + participle is subj_pluperfect; había + participle is ind_pluperfect; haya + participle is subj_present_perfect.
- One selected word stays one word, also inside an idiom: "echó" in "echó en falta" -> lemma echar, verb; "altura" in "no estuvo a la altura" -> lemma altura, noun (feminine).
- Several selected words that form an expression: "echamos de menos" -> lemma echar de menos, phrase.
- Examples of fixed expressions: echar de menos, echar en falta, a lo mejor, poner de manifiesto, estar a la altura.`,
};

const fr: Language = {
  code: "fr",
  name: "Français",
  englishName: "French",
  verbForms: [
    { code: "ind_present", name: "Indicatif présent", finite: true },
    { code: "ind_imperfect", name: "Indicatif imparfait", finite: true },
    { code: "ind_preterite", name: "Indicatif passé simple", finite: true },
    { code: "ind_future", name: "Indicatif futur simple", finite: true },
    { code: "ind_present_perfect", name: "Indicatif passé composé", finite: true },
    { code: "ind_pluperfect", name: "Indicatif plus-que-parfait", finite: true },
    { code: "ind_past_anterior", name: "Indicatif passé antérieur", finite: true },
    { code: "ind_future_perfect", name: "Indicatif futur antérieur", finite: true },
    { code: "cond_present", name: "Conditionnel présent", finite: true },
    { code: "cond_past", name: "Conditionnel passé", finite: true },
    { code: "subj_present", name: "Subjonctif présent", finite: true },
    { code: "subj_imperfect", name: "Subjonctif imparfait", finite: true },
    { code: "subj_past", name: "Subjonctif passé", finite: true },
    { code: "subj_pluperfect", name: "Subjonctif plus-que-parfait", finite: true },
    { code: "imperative", name: "Impératif présent", finite: true },
    { code: "imperative_past", name: "Impératif passé", finite: true },
    { code: "infinitive", name: "Infinitif présent", finite: false },
    { code: "infinitive_past", name: "Infinitif passé", finite: false },
    { code: "present_participle", name: "Participe présent", finite: false },
    { code: "past_participle", name: "Participe passé", finite: false },
    { code: "gerund", name: "Gérondif", finite: false },
  ],
  partOfSpeech: {
    noun: "nom",
    verb: "verbe",
    adjective: "adjectif",
    adverb: "adverbe",
    pronoun: "pronom",
    preposition: "préposition",
    conjunction: "conjonction",
    determiner: "déterminant",
    interjection: "interjection",
    phrase: "locution",
    other: "autre",
  },
  noun: {
    masculine: "nom masculin",
    feminine: "nom féminin",
    both: "nom masculin et féminin",
  },
  person: (p, n) => {
    const who = {
      singular: { 1: "je", 2: "tu", 3: "il, elle, on" },
      plural: { 1: "nous", 2: "vous", 3: "ils, elles" },
    }[n][p];
    const ord = p === 1 ? "1re" : `${p}e`;
    return `${ord} personne du ${n === "singular" ? "singulier" : "pluriel"} (${who})`;
  },
  ui: {
    hint: "Indice",
    synonyms: "Synonymes",
    english: "Anglais",
    more: "Plus",
    thisWeek: "Cette semaine",
    weekSummary: (n, k) =>
      `${n} ${n === 1 ? "recherche" : "recherches"} ; ${k} ${k === 1 ? "n'a demandé" : "n'ont demandé"} que le premier indice.`,
    words: "Mots",
    noLookups: "Aucune recherche pour l'instant.",
    columns: {
      word: "Mot",
      type: "Type",
      lookups: "Recherches",
      hintsNeeded: "Indices nécessaires",
      status: "Statut",
    },
    status: { new: "nouveau", learning: "en cours", known: "connu" },
  },
  promptNotes: `French rules:
- Verbs: the lemma is the infinitive without object pronouns. Keep "se" or "s'" only when the sentence uses the verb pronominally with its own meaning (ils se sont rendus devant le ministère -> se rendre). Elided words (l', qu', n', d') are never part of the lemma.
- Compound tenses are built with avoir or être (a pris, se sont rendus, aurait pu). A past participle that belongs to a compound tense or a passive in this sentence is a verb.
- The conditionnel is its own mood: use cond_present and cond_past.
- One selected word stays one word, also inside an idiom: "beau" in "a beau promettre" -> lemma beau, adjective; "fin" in "en fin de compte" -> lemma fin, noun (feminine).
- Several selected words that form an expression: "a tenu à" -> lemma tenir à, phrase.
- Examples of fixed expressions: au fur et à mesure, en fin de compte, tenir à, avoir beau, mettre en place.`,
};

export const LANGUAGES: Record<LangCode, Language> = { es, fr };

export function isLangCode(code: string | null | undefined): code is LangCode {
  return (LANGUAGE_CODES as readonly string[]).includes(code ?? "");
}

export function verbForm(lang: Language, code: string): VerbForm | undefined {
  return lang.verbForms.find((f) => f.code === code);
}

/** The grammar line shown under the word, e.g.
 *  "verbo · decir — Imperativo, 2.ª persona del singular (tú)". */
export function grammarLine(lang: Language, r: Pick<HintResult, "lemma" | "partOfSpeech" | "gender" | "verb">): string {
  const type =
    r.partOfSpeech === "noun" && r.gender ? lang.noun[r.gender] : lang.partOfSpeech[r.partOfSpeech];
  let line = `${type} · ${r.lemma}`;
  const v = r.verb && describeVerb(lang, r.verb);
  if (v) line += ` — ${v}`;
  return line;
}

export function describeVerb(lang: Language, v: VerbDetails): string | null {
  const form = verbForm(lang, v.form);
  if (!form) return null;
  if (!form.finite || v.person === null || v.number === null) return form.name;
  return `${form.name}, ${lang.person(v.person, v.number)}`;
}

/** The type column of the word list: part of speech, with gender for nouns. */
export function typeName(lang: Language, pos: PartOfSpeech, gender: Gender | null): string {
  return pos === "noun" && gender ? lang.noun[gender] : lang.partOfSpeech[pos];
}

export interface Detection {
  isReliable: boolean;
  languages: { language: string; percentage: number }[];
}

/** Picks the language of a text from the browser's detector and the page's own
 *  lang attribute. A reliable detection wins; otherwise the page's language;
 *  otherwise the detector's best guess. Returns a base code like "es" or "en". */
export function chooseLanguage(detected: Detection | null, pageLang: string | null): string | null {
  const base = (code: string) => code.toLowerCase().split(/[-_]/)[0];
  const top = [...(detected?.languages ?? [])].sort((a, b) => b.percentage - a.percentage)[0];
  const guess = top && base(top.language) !== "und" ? base(top.language) : null;
  if (detected?.isReliable && guess) return guess;
  if (pageLang && base(pageLang)) return base(pageLang);
  return guess;
}

