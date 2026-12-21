// Everything that differs per language: the full names of verb forms, parts of
// speech and genders, the text of the popup and the home page, and the notes the
// prompt needs. Claude answers with short codes from these tables; the app looks
// up the names, so they are always written the same way.
import type { FlagReason, Gender, HintResult, PartOfSpeech, VerbDetails } from "./types.ts";
import type { WordGroup, WordStatus } from "./words.ts";

export const LANGUAGE_CODES = ["es", "fr", "en"] as const;
export type LangCode = (typeof LANGUAGE_CODES)[number];

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

/** The user's main language: translations and the shared pages are in it. */
export const NATIVE_CODES = ["en", "nb", "es", "fr"] as const;
export type NativeCode = (typeof NATIVE_CODES)[number];

/** Its name in itself, and as written in the prompts. */
export const NATIVES: Record<NativeCode, { name: string; inPrompt: string }> = {
  en: { name: "English", inPrompt: "English" },
  nb: { name: "Norsk", inPrompt: "Norwegian (bokmål)" },
  es: { name: "Español", inPrompt: "Spanish" },
  fr: { name: "Français", inPrompt: "French" },
};

export function isNativeCode(code: unknown): code is NativeCode {
  return (NATIVE_CODES as readonly unknown[]).includes(code);
}

/** The main language that fits a browser's language ("nn-NO" -> nb), else English. */
export function nativeFrom(browser: string | undefined): NativeCode {
  const base = (browser ?? "").toLowerCase().split(/[-_]/)[0]!;
  if (["no", "nn", "nb"].includes(base)) return "nb";
  return isNativeCode(base) ? base : "en";
}

/** The languages the user is learning: those turned on, never their main language. */
export function learningCodes(settings: { languages: Partial<Record<LangCode, unknown>>; native: NativeCode }): LangCode[] {
  return LANGUAGE_CODES.filter((c) => settings.languages[c] && c !== settings.native);
}

export interface VerbForm {
  code: string;
  /** Full name in the language itself, e.g. "Indicativo pretérito perfecto simple". */
  name: string;
  /** False for forms without person: infinitive, gerund, participle. */
  finite: boolean;
  /** For a compound tense: the tense of the auxiliary (haber, avoir or être),
   *  which goes with the past participle; in English, the auxiliary itself. The app
   *  builds these. */
  compoundOf?: string;
  /** Built from another form with a prefix (French gérondif: en + participe présent). */
  madeFrom?: { code: string; prefix: string };
}

/** A tab of the conjugation table: a mood and its tenses, in display order. */
export interface Mood {
  name: string;
  forms: readonly string[];
}

/** Text of the popup and of the language's page on the home page. */
export interface UiText {
  hint: string;
  synonyms: string;
  /** The label of the third hint, by the language it is in. */
  translation: Record<NativeCode, string>;
  more: string;
  /** Steps back: fewer hints, or less of the conjugation. */
  less: string;
  /** Verb button: first the tense seen, then all tenses. */
  conjugation: string;
  allTenses: string;
  loading: string;
  /** The form for flagging a bad hint. */
  flag: {
    button: string;
    reasons: Record<FlagReason, string>;
    note: string;
    save: string;
    cancel: string;
    saved: string;
  };
  /** The buttons on a highlighted word, and the check after "I know it". */
  marked: { know: string; hints: string; oops: string };
  /** Marking many words as known at once. */
  many: { these: (n: number) => string; rest: (n: number) => string; saved: (n: number) => string; undo: string; close: string };
  /** The choice of level on the language's page. */
  level: { label: string; names: Record<(typeof LEVELS)[number], string>; note: string };
  /** Flashcards; `right` is the number known. */
  cards: {
    title: string;
    make: (n: number) => string;
    none: string;
    question: string;
    dontKnow: string;
    right: string;
    wrong: string;
    /** Marks the explanation shown as bad, and the thanks for it. */
    bad: string;
    badDone: string;
    next: string;
    done: (n: number, right: number) => string;
  };
  thisWeek: string;
  weekSummary: (lookups: number, firstHintOnly: number) => string;
  learnedThisWeek: (n: number) => string;
  vocabulary: (n: number) => string;
  /** Titles of the two word lists, and of the groups in them. */
  learningWords: string;
  knownWords: string;
  groups: Record<WordGroup, string>;
  noLookups: string;
  noneLearning: string;
  /** For a verb whose conjugation has to come from Claude, which costs money. */
  getConjugation: { note: string; button: string };
  columns: { word: string; lookups: string; hintsNeeded: string; status: string };
  status: Record<WordStatus, string>;
}

export interface Language {
  code: LangCode;
  /** The language's name in itself, shown on its page and button. */
  name: string;
  /** The language's name in English, used in the prompt. */
  englishName: string;
  verbForms: readonly VerbForm[];
  moods: readonly Mood[];
  /** Infinitive, participles and the like, shown above the tabs. */
  nonFinite: Mood;
  /** Short subject pronouns for the conjugation table, 1st singular to 3rd plural. */
  pronouns: readonly string[];
  /** Shown after imperative forms ("di (tú)"); empty where none is used. */
  imperativePronouns: readonly string[];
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
    { code: "ind_present_perfect", name: "Indicativo pretérito perfecto compuesto", finite: true, compoundOf: "ind_present" },
    { code: "ind_pluperfect", name: "Indicativo pretérito pluscuamperfecto", finite: true, compoundOf: "ind_imperfect" },
    { code: "ind_past_anterior", name: "Indicativo pretérito anterior", finite: true, compoundOf: "ind_preterite" },
    { code: "ind_future_perfect", name: "Indicativo futuro compuesto", finite: true, compoundOf: "ind_future" },
    { code: "ind_conditional_perfect", name: "Indicativo condicional compuesto", finite: true, compoundOf: "ind_conditional" },
    { code: "subj_present", name: "Subjuntivo presente", finite: true },
    { code: "subj_imperfect", name: "Subjuntivo pretérito imperfecto", finite: true },
    { code: "subj_present_perfect", name: "Subjuntivo pretérito perfecto compuesto", finite: true, compoundOf: "subj_present" },
    { code: "subj_pluperfect", name: "Subjuntivo pretérito pluscuamperfecto", finite: true, compoundOf: "subj_imperfect" },
    { code: "subj_future", name: "Subjuntivo futuro simple", finite: true },
    { code: "subj_future_perfect", name: "Subjuntivo futuro compuesto", finite: true, compoundOf: "subj_future" },
    { code: "imperative", name: "Imperativo", finite: true },
    { code: "infinitive", name: "Infinitivo", finite: false },
    { code: "gerund", name: "Gerundio", finite: false },
    { code: "participle", name: "Participio", finite: false },
  ],
  moods: [
    {
      name: "Indicativo",
      // Simple tense, then its compound tense: shown side by side.
      forms: [
        "ind_present", "ind_present_perfect", "ind_imperfect", "ind_pluperfect", "ind_preterite",
        "ind_past_anterior", "ind_future", "ind_future_perfect", "ind_conditional", "ind_conditional_perfect",
      ],
    },
    {
      name: "Subjuntivo",
      forms: ["subj_present", "subj_present_perfect", "subj_imperfect", "subj_pluperfect", "subj_future", "subj_future_perfect"],
    },
    { name: "Imperativo", forms: ["imperative"] },
  ],
  nonFinite: { name: "Formas no personales", forms: ["infinitive", "gerund", "participle"] },
  pronouns: ["yo", "tú", "él/ella/Ud.", "nosotros", "vosotros", "ellos/ellas/Uds."],
  imperativePronouns: ["", "(tú)", "(usted)", "(nosotros)", "(vosotros)", "(ustedes)"],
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
    translation: { en: "Inglés", es: "Español", fr: "Francés", nb: "Noruego" },
    more: "Más",
    less: "Menos",
    conjugation: "Conjugación",
    allTenses: "Todos los tiempos",
    loading: "Cargando la conjugación…",
    flag: {
      button: "Informar de un problema con estas pistas",
      reasons: {
        gives_away: "Revela la respuesta",
        wrong_meaning: "Significado equivocado",
        wrong_grammar: "Gramática equivocada",
        other: "Otro",
      },
      note: "Nota (opcional)",
      save: "Guardar",
      cancel: "Cancelar",
      saved: "Guardado. ¡Gracias!",
    },
    marked: { know: "La conozco", hints: "Ver pistas", oops: "Ups, no la sabía" },
    many: {
      these: (n) => (n === 1 ? "Conozco esta palabra" : `Conozco estas ${n} palabras`),
      rest: (n) => (n === 1 ? "Conozco la palabra que queda" : `Conozco todas las demás (${n})`),
      saved: (n) => (n === 1 ? "1 palabra marcada como conocida" : `${n} palabras marcadas como conocidas`),
      undo: "Deshacer",
      close: "Cerrar",
    },
    level: {
      label: "Tu nivel",
      names: { A1: "principiante", A2: "elemental", B1: "intermedio", B2: "intermedio alto", C1: "avanzado", C2: "casi nativo" },
      note: "Las pistas nuevas se escriben para este nivel.",
    },
    cards: {
      title: "Tarjetas",
      make: (n) => (n ? `Crear tarjetas (${n})` : "Crear tarjetas"),
      none: "Estas palabras todavía no tienen pistas guardadas. Vuelve a consultarlas en una página.",
      question: "¿Qué significa?",
      dontKnow: "No lo sé",
      right: "Correcto",
      wrong: "No es esa",
      bad: "Pista mala",
      badDone: "Gracias, no volverá a salir.",
      next: "Siguiente",
      done: (n, k) => `Has repasado ${n} ${n === 1 ? "tarjeta" : "tarjetas"}, ${k} ${k === 1 ? "correcta" : "correctas"}.`,
    },
    thisWeek: "Esta semana",
    weekSummary: (n, k) =>
      `${n} ${n === 1 ? "consulta" : "consultas"}; ${k} solo ${k === 1 ? "necesitó" : "necesitaron"} la primera pista.`,
    learnedThisWeek: (n) => `${n} ${n === 1 ? "palabra aprendida" : "palabras aprendidas"}.`,
    vocabulary: (n) => `Conoces ${n} ${n === 1 ? "palabra" : "palabras"} en total.`,
    learningWords: "Palabras en aprendizaje",
    knownWords: "Palabras aprendidas",
    groups: {
      verb: "Verbos",
      noun: "Sustantivos",
      adjective: "Adjetivos",
      adverb: "Adverbios",
      phrase: "Expresiones",
      other: "Otras palabras",
    },
    noLookups: "Todavía no hay consultas.",
    noneLearning: "No hay palabras en aprendizaje.",
    getConjugation: {
      note: "La conjugación de este verbo no está incluida. Pedírsela a Claude cuesta menos de 0,01 $, una sola vez.",
      button: "Pedir la conjugación",
    },
    columns: {
      word: "Palabra",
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
    { code: "ind_present_perfect", name: "Indicatif passé composé", finite: true, compoundOf: "ind_present" },
    { code: "ind_pluperfect", name: "Indicatif plus-que-parfait", finite: true, compoundOf: "ind_imperfect" },
    { code: "ind_past_anterior", name: "Indicatif passé antérieur", finite: true, compoundOf: "ind_preterite" },
    { code: "ind_future_perfect", name: "Indicatif futur antérieur", finite: true, compoundOf: "ind_future" },
    { code: "cond_present", name: "Conditionnel présent", finite: true },
    { code: "cond_past", name: "Conditionnel passé", finite: true, compoundOf: "cond_present" },
    { code: "subj_present", name: "Subjonctif présent", finite: true },
    { code: "subj_imperfect", name: "Subjonctif imparfait", finite: true },
    { code: "subj_past", name: "Subjonctif passé", finite: true, compoundOf: "subj_present" },
    { code: "subj_pluperfect", name: "Subjonctif plus-que-parfait", finite: true, compoundOf: "subj_imperfect" },
    { code: "imperative", name: "Impératif présent", finite: true },
    { code: "imperative_past", name: "Impératif passé", finite: true, compoundOf: "imperative" },
    { code: "infinitive", name: "Infinitif présent", finite: false },
    { code: "infinitive_past", name: "Infinitif passé", finite: false, compoundOf: "infinitive" },
    { code: "present_participle", name: "Participe présent", finite: false },
    { code: "past_participle", name: "Participe passé", finite: false },
    { code: "gerund", name: "Gérondif", finite: false, madeFrom: { code: "present_participle", prefix: "en " } },
  ],
  moods: [
    {
      name: "Indicatif",
      forms: [
        "ind_present", "ind_present_perfect", "ind_imperfect", "ind_pluperfect", "ind_preterite",
        "ind_past_anterior", "ind_future", "ind_future_perfect",
      ],
    },
    { name: "Subjonctif", forms: ["subj_present", "subj_past", "subj_imperfect", "subj_pluperfect"] },
    { name: "Conditionnel", forms: ["cond_present", "cond_past"] },
    { name: "Impératif", forms: ["imperative", "imperative_past"] },
  ],
  nonFinite: {
    name: "Modes impersonnels",
    forms: ["infinitive", "infinitive_past", "present_participle", "past_participle", "gerund"],
  },
  pronouns: ["je", "tu", "il/elle", "nous", "vous", "ils/elles"],
  imperativePronouns: ["", "", "", "", "", ""],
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
    translation: { en: "Anglais", es: "Espagnol", fr: "Français", nb: "Norvégien" },
    more: "Plus",
    less: "Moins",
    conjugation: "Conjugaison",
    allTenses: "Tous les temps",
    loading: "Chargement de la conjugaison…",
    flag: {
      button: "Signaler un problème avec ces indices",
      reasons: {
        gives_away: "Donne la réponse",
        wrong_meaning: "Mauvais sens",
        wrong_grammar: "Grammaire fausse",
        other: "Autre",
      },
      note: "Note (facultatif)",
      save: "Enregistrer",
      cancel: "Annuler",
      saved: "Enregistré. Merci !",
    },
    marked: { know: "Je le connais", hints: "Voir les indices", oops: "Oups, je ne le savais pas" },
    many: {
      these: (n) => (n === 1 ? "Je connais ce mot" : `Je connais ces ${n} mots`),
      rest: (n) => (n === 1 ? "Je connais le mot qui reste" : `Je connais tous les autres (${n})`),
      saved: (n) => (n === 1 ? "1 mot marqué comme connu" : `${n} mots marqués comme connus`),
      undo: "Annuler",
      close: "Fermer",
    },
    level: {
      label: "Votre niveau",
      names: { A1: "débutant", A2: "élémentaire", B1: "intermédiaire", B2: "intermédiaire avancé", C1: "avancé", C2: "quasi natif" },
      note: "Les nouveaux indices sont rédigés pour ce niveau.",
    },
    cards: {
      title: "Cartes",
      make: (n) => (n ? `Créer des cartes (${n})` : "Créer des cartes"),
      none: "Ces mots n'ont pas encore d'indices enregistrés. Recherchez-les de nouveau sur une page.",
      question: "Qu'est-ce que ça veut dire ?",
      dontKnow: "Je ne sais pas",
      right: "Exact",
      wrong: "Ce n'est pas ça",
      bad: "Mauvais indice",
      badDone: "Merci, il n'apparaîtra plus.",
      next: "Suivante",
      done: (n, k) => `Vous avez révisé ${n} ${n === 1 ? "carte" : "cartes"}, dont ${k} ${k > 1 ? "justes" : "juste"}.`,
    },
    thisWeek: "Cette semaine",
    weekSummary: (n, k) =>
      `${n} ${n === 1 ? "recherche" : "recherches"} ; ${k} ${k === 1 ? "n'a demandé" : "n'ont demandé"} que le premier indice.`,
    learnedThisWeek: (n) => `${n} ${n === 1 ? "mot appris" : "mots appris"}.`,
    vocabulary: (n) => `Vous connaissez ${n} ${n === 1 ? "mot" : "mots"} au total.`,
    learningWords: "Mots en cours d'apprentissage",
    knownWords: "Mots appris",
    groups: {
      verb: "Verbes",
      noun: "Noms",
      adjective: "Adjectifs",
      adverb: "Adverbes",
      phrase: "Expressions",
      other: "Autres mots",
    },
    noLookups: "Aucune recherche pour l'instant.",
    noneLearning: "Aucun mot en cours d'apprentissage.",
    getConjugation: {
      note: "La conjugaison de ce verbe n'est pas incluse. La demander à Claude coûte moins de 0,01 $, une seule fois.",
      button: "Demander la conjugaison",
    },
    columns: {
      word: "Mot",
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

const en: Language = {
  code: "en",
  name: "English",
  englishName: "English",
  verbForms: [
    { code: "ind_present", name: "Present simple", finite: true },
    { code: "present_continuous", name: "Present continuous", finite: true, compoundOf: "be" },
    { code: "present_perfect", name: "Present perfect", finite: true, compoundOf: "have" },
    { code: "present_perfect_continuous", name: "Present perfect continuous", finite: true, compoundOf: "have" },
    { code: "ind_past", name: "Past simple", finite: true },
    { code: "past_continuous", name: "Past continuous", finite: true, compoundOf: "be" },
    { code: "past_perfect", name: "Past perfect", finite: true, compoundOf: "have" },
    { code: "past_perfect_continuous", name: "Past perfect continuous", finite: true, compoundOf: "have" },
    { code: "future", name: "Future simple", finite: true, compoundOf: "will" },
    { code: "future_continuous", name: "Future continuous", finite: true, compoundOf: "will" },
    { code: "future_perfect", name: "Future perfect", finite: true, compoundOf: "will" },
    { code: "future_perfect_continuous", name: "Future perfect continuous", finite: true, compoundOf: "will" },
    { code: "conditional", name: "Conditional simple", finite: true, compoundOf: "would" },
    { code: "conditional_continuous", name: "Conditional continuous", finite: true, compoundOf: "would" },
    { code: "conditional_perfect", name: "Conditional perfect", finite: true, compoundOf: "would" },
    { code: "conditional_perfect_continuous", name: "Conditional perfect continuous", finite: true, compoundOf: "would" },
    { code: "imperative", name: "Imperative", finite: true },
    { code: "infinitive", name: "Infinitive", finite: false },
    { code: "ing_form", name: "-ing form", finite: false },
    { code: "past_participle", name: "Past participle", finite: false },
  ],
  moods: [
    { name: "Present", forms: ["ind_present", "present_continuous", "present_perfect", "present_perfect_continuous"] },
    { name: "Past", forms: ["ind_past", "past_continuous", "past_perfect", "past_perfect_continuous"] },
    { name: "Future", forms: ["future", "future_continuous", "future_perfect", "future_perfect_continuous"] },
    {
      name: "Conditional",
      forms: ["conditional", "conditional_continuous", "conditional_perfect", "conditional_perfect_continuous"],
    },
    { name: "Imperative", forms: ["imperative"] },
  ],
  nonFinite: { name: "Forms without person", forms: ["infinitive", "ing_form", "past_participle"] },
  pronouns: ["I", "you", "he/she/it", "we", "you", "they"],
  imperativePronouns: ["", "", "", "", "", ""],
  partOfSpeech: {
    noun: "noun",
    verb: "verb",
    adjective: "adjective",
    adverb: "adverb",
    pronoun: "pronoun",
    preposition: "preposition",
    conjunction: "conjunction",
    determiner: "determiner",
    interjection: "interjection",
    phrase: "expression",
    other: "other",
  },
  // English nouns have no gender; the reply check drops one.
  noun: { masculine: "noun", feminine: "noun", both: "noun" },
  person: (p, n) => {
    const who = {
      singular: { 1: "I", 2: "you", 3: "he, she, it" },
      plural: { 1: "we", 2: "you", 3: "they" },
    }[n][p];
    return `${{ 1: "1st", 2: "2nd", 3: "3rd" }[p]} person ${n} (${who})`;
  },
  ui: {
    hint: "Hint",
    synonyms: "Synonyms",
    translation: { en: "English", es: "Spanish", fr: "French", nb: "Norwegian" },
    more: "More",
    less: "Less",
    conjugation: "Conjugation",
    allTenses: "All tenses",
    loading: "Loading the conjugation…",
    flag: {
      button: "Report a problem with these hints",
      reasons: {
        gives_away: "Gives the answer away",
        wrong_meaning: "Wrong meaning",
        wrong_grammar: "Wrong grammar",
        other: "Other",
      },
      note: "Note (optional)",
      save: "Save",
      cancel: "Cancel",
      saved: "Saved. Thank you!",
    },
    marked: { know: "I know it", hints: "Show hints", oops: "Oops, I didn't know it" },
    many: {
      these: (n) => (n === 1 ? "I know this word" : `I know these ${n} words`),
      rest: (n) => (n === 1 ? "I know the word that is left" : `I know all the rest (${n})`),
      saved: (n) => (n === 1 ? "1 word marked as known" : `${n} words marked as known`),
      undo: "Undo",
      close: "Close",
    },
    level: {
      label: "Your level",
      names: { A1: "beginner", A2: "elementary", B1: "intermediate", B2: "upper intermediate", C1: "advanced", C2: "near-native" },
      note: "New hints are written for this level.",
    },
    cards: {
      title: "Flashcards",
      make: (n) => (n ? `Make flashcards (${n})` : "Make flashcards"),
      none: "These words have no saved hints yet. Look them up again on a page.",
      question: "What does it mean?",
      dontKnow: "I don't know",
      right: "Correct",
      wrong: "Not that one",
      bad: "Bad hint",
      badDone: "Thanks, it won't come up again.",
      next: "Next",
      done: (n, k) => `You went through ${n} ${n === 1 ? "card" : "cards"}, ${k} correct.`,
    },
    thisWeek: "This week",
    weekSummary: (n, k) => `${n} ${n === 1 ? "lookup" : "lookups"}; ${k} needed only the first hint.`,
    learnedThisWeek: (n) => `${n} ${n === 1 ? "word" : "words"} learned.`,
    vocabulary: (n) => `You know ${n} ${n === 1 ? "word" : "words"} in all.`,
    learningWords: "Words you are learning",
    knownWords: "Words you have learned",
    groups: {
      verb: "Verbs",
      noun: "Nouns",
      adjective: "Adjectives",
      adverb: "Adverbs",
      phrase: "Expressions",
      other: "Other words",
    },
    noLookups: "No lookups yet.",
    noneLearning: "You are not learning any words right now.",
    getConjugation: {
      note: "The conjugation of this verb is not included. Asking Claude for it costs less than $0.01, only once.",
      button: "Get the conjugation",
    },
    columns: { word: "Word", lookups: "Lookups", hintsNeeded: "Hints needed", status: "Status" },
    status: { new: "new", learning: "learning", known: "known" },
  },
  promptNotes: `English rules:
- Verbs: the lemma is the base form without "to" (went -> go). Contractions: the lemma is the verb without "not" or the pronoun (didn't -> do, they've -> have, won't -> will).
- Nouns: singular; gender is always null. Adjectives: the lemma is the plain form (bigger, biggest -> big).
- Modal verbs: could -> can, might -> may, would -> will, all ind_past when used on their own; should, must and ought are their own lemma, ind_present.
- Tenses: be + -ing is continuous, have + participle is perfect, will + verb is future, would + verb is conditional. An auxiliary (have, be, do, will, would) that belongs to such a tense keeps its own lemma, but gets the code of the whole tense; do and did as auxiliaries are ind_present and ind_past.
- In a passive ("was built"), give the tense of "be" (here ind_past). "going to" + verb: "going" is present_continuous.
- An -ing form or participle used as a noun or adjective is a noun or adjective.
- One selected word stays one word, also in a phrasal verb or idiom: "gave" in "gave up smoking" -> lemma give, verb, while the hints explain "give up". Several selected words that form an expression: "gave up" -> lemma give up, phrase.
- Examples of fixed expressions: give up, look forward to, in spite of, at least, make up one's mind.`,
};

export const LANGUAGES: Record<LangCode, Language> = { es, fr, en };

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

