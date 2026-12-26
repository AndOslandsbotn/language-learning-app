// Everything that differs per language: the full names of verb forms, parts of
// speech and genders, the text of the popup and the home page, and the notes the
// prompt needs. Claude answers with short codes from these tables; the app looks
// up the names, so they are always written the same way.
import type { CardKind } from "./quiz.ts";
import type { FlagReason, Gender, HintResult, PartOfSpeech, VerbDetails } from "./types.ts";
import type { WordGroup, WordStatus } from "./words.ts";
import { de } from "./langs/de.ts";
import { it } from "./langs/it.ts";
import { nb } from "./langs/nb.ts";
import { sv } from "./langs/sv.ts";

/** In the order the pages show them. The newer ones are in src/shared/langs/. */
export const LANGUAGE_CODES = ["es", "fr", "en", "it", "sv", "nb", "de"] as const;
/** Learned from the start on a new install; the others are switched on in the settings. */
export const FIRST_LANGUAGES: readonly LangCode[] = ["es", "fr", "en"];
export type LangCode = (typeof LANGUAGE_CODES)[number];

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

/** The user's main language: translations and the shared pages are in it. */
export const NATIVE_CODES = ["en", "nb", "es", "fr"] as const;
export type NativeCode = (typeof NATIVE_CODES)[number];

/** Its name in itself, and as written in the prompts. */
export const NATIVES: Record<NativeCode, { name: string; inPrompt: string; glossExample: [word: string, text: string] }> = {
  en: { name: "English", inPrompt: "English", glossExample: ["bread", "Food made from flour, baked in an oven and often cut into slices."] },
  nb: { name: "Norsk", inPrompt: "Norwegian (bokmål)", glossExample: ["brød", "Mat laget av mel, stekt i ovnen og ofte skåret i skiver."] },
  es: { name: "Español", inPrompt: "Spanish", glossExample: ["pan", "Alimento hecho con harina, que se hornea y a menudo se corta en rebanadas."] },
  fr: { name: "Français", inPrompt: "French", glossExample: ["pain", "Aliment fait avec de la farine, cuit au four et souvent coupé en tranches."] },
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
  /** Built from another form with a prefix (French gérondif: en + participe présent).
   *  Without a prefix: the English subjunctive, see EN_SUBJUNCTIVE in conjugate.ts. */
  madeFrom?: { code: string; prefix: string };
}

/** A tab of the conjugation table: a mood and its tenses, in display order. */
export interface Mood {
  name: string;
  forms: readonly string[];
}

/** Text of the popup and of the language's page on the home page. Read it with uiOf. */
export interface UiText {
  hint: string;
  synonyms: string;
  /** The label of the third hint, by the language it is in. */
  translation: Record<NativeCode, string>;
  /** The label of an explanation in the main language, by that language. */
  gloss: Record<NativeCode, string>;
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
  many: { these: (n: number) => string; saved: (n: number) => string; undo: string; close: string };
  /** Reading aloud: what the buttons on a page and on the cards are called. */
  listen: { word: string; paragraph: string; selection: string; stop: string };
  /** The button for the summary of a paragraph; `many` for the last ones, how many in place of %. */
  summary: { show: string; many: string; hide: string };
  /** The line at the top of an article (src/shared/article.ts). */
  article: { known: (n: number, of: number, percent: number) => string; percent: (percent: number) => string; check: string; level: (level: string) => string };
  /** The conjugation quiz (src/drill-view.ts) and its scores. */
  drill: {
    /** The Q button. */
    quiz: string;
    title: string;
    whichVerb: string;
    whichTense: (word: string) => string;
    whichPerson: (word: string) => string;
    place: string;
    whichOne: string;
    writeForms: string;
    /** To writing, and back to choosing. */
    write: string;
    choose: string;
    check: string;
    next: string;
    again: string;
    done: string;
    practise: string;
    right: string;
    also: (names: string) => string;
    itIs: (name: string) => string;
    all: string;
    some: (n: number, of: number) => string;
    almost: string;
    tenseKnown: (tense: string) => string;
    /** Practised already today: more points only on another day, or by writing. */
    tomorrow: string;
    known: (n: number, of: number) => string;
    pick: string;
    /** Above the grid, and what its two colors mean. */
    note: string;
    half: string;
    full: string;
    verb: string;
    showAll: (n: number) => string;
    showFewer: string;
    /** The choice of all moods, beside one of them. */
    allMoods: string;
  };
  /** The check mark on a paragraph, and checking all that are left in an article. */
  check: {
    one: string;
    rest: (n: number) => string;
    saved: (n: number) => string;
    /** Shown with fireworks when the daily goal is reached: words today, days in a row. */
    goal: { title: string; line: (words: number, days: number) => string };
  };
  /** The choice of level on the language's page. */
  /** The parts of a language's page. */
  parts: { read: string; practice: string; progress: string };
  level: { label: string; names: Record<(typeof LEVELS)[number], string>; note: string };
  /** Flashcards; `right` is the number known. */
  cards: {
    title: string;
    make: (n: number) => string;
    none: string;
    question: Record<CardKind, string>;
    dontKnow: string;
    /** While the texts of a round are being written. */
    loading: string;
    right: string;
    wrong: string;
    /** On a card with a known word not met for a while, and after a wrong answer to it. */
    old: string;
    oldAgain: string;
    /** Marks the explanation shown as bad, and the thanks for it. */
    bad: string;
    badDone: string;
    next: string;
    done: (n: number, right: number) => string;
  };
  thisWeek: string;
  weekSummary: (lookups: number, firstHintOnly: number) => string;
  learnedThisWeek: (n: number) => string;
  /** The vocabulary on the language's own page. */
  vocabulary: {
    title: string;
    words: (n: number) => string;
    /** How many are left to a milestone, both as written. */
    toGo: (left: string, milestone: string) => string;
    /** The three areas of the graph, each a part of the one before (vocabularyParts). */
    read: string;
    known: string;
    learned: string;
    total: string;
    lastWeek: string;
    /** The graph from the first day on. */
    growth: string;
    about: string;
    note: readonly string[];
  };
  /** Titles of the two word lists, and of the groups in them. */
  learningWords: string;
  knownWords: string;
  groups: Record<WordGroup, string>;
  noLookups: string;
  noneLearning: string;
  /** The filter above the words being learned: its name, the button for no filter, and the
   *  line that says which words are shown (`step`: "0–2", "< 0"; null for all). */
  filter: { points: string; all: string; shown: (n: number, step: string | null) => string };
  /** For a verb whose conjugation has to come from Claude, which costs money. */
  getConjugation: { note: string; button: string };
  columns: { word: string; lookups: string; status: string };
  status: Record<WordStatus, string>;
}

export interface Language {
  code: LangCode;
  /** The language's name in itself, shown on its page and button. */
  name: string;
  /** In the bar and chart of words read. Neighbours stay apart for colour-blind readers too. */
  colour: string;
  /** The language's name in English, used in the prompt. */
  englishName: string;
  /** Examples for the prompts: easy explanations of words, and for one word a sentence
   *  with a gap that points to it and one that does not. */
  examples: { easy: [word: string, text: string][]; gap: { word: string; good: string; bad: string } };
  verbForms: readonly VerbForm[];
  moods: readonly Mood[];
  /** Infinitive, participles and the like, shown above the tabs. */
  nonFinite: Mood;
  /** Short subject pronouns for the conjugation table, 1st singular to 3rd plural. */
  pronouns: readonly string[];
  /** Shown after imperative forms ("di (tú)"); empty where none is used. */
  imperativePronouns: readonly string[];
  partOfSpeech: Record<PartOfSpeech, string>;
  /** The genders of its nouns; none in English. */
  genders: readonly Gender[];
  /** Noun with gender, e.g. "sustantivo femenino". Languages of the pages have those of all others. */
  noun: Partial<Record<Gender, string>>;
  person: (person: 1 | 2 | 3, number: "singular" | "plural") => string;
  ui: UiText;
  /** Rules and examples for this language, added to the prompt. */
  promptNotes: string;
}

const es: Language = {
  code: "es",
  name: "Español",
  colour: "#d97706",
  englishName: "Spanish",
  examples: {
    easy: [["barco", "Una cosa muy grande. Lleva personas por el mar."], ["fruta", "Comida dulce. Viene de los árboles."], ["correr", "Ir muy rápido con las piernas."]],
    gap: { word: "playa", good: "Nadamos en el mar y tomamos el sol en la ___.", bad: "Vamos a la ___." },
  },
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
  genders: ["masculine", "feminine", "both"],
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
    neuter: "sustantivo neutro",
    common: "sustantivo de género común",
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
    gloss: { en: "Explicación en inglés", es: "Explicación en español", fr: "Explicación en francés", nb: "Explicación en noruego" },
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
      saved: (n) => (n === 1 ? "1 palabra marcada como conocida" : `${n} palabras marcadas como conocidas`),
      undo: "Deshacer",
      close: "Cerrar",
    },
    drill: {
      quiz: "Practicar la conjugación",
      title: "Conjugación",
      whichVerb: "¿Qué verbo quieres practicar?",
      whichTense: (w) => `«${w}»: ¿qué tiempo es?`,
      whichPerson: (w) => `«${w}»: ¿qué persona es?`,
      place: "Pon las formas en su lugar",
      whichOne: "¿Cuál es la correcta?",
      writeForms: "Escribe las formas",
      write: "Mejor escribir",
      choose: "Mejor elegir",
      check: "Comprobar",
      next: "Siguiente",
      again: "Otra vez",
      done: "Listo",
      practise: "Practicar",
      right: "Correcto.",
      also: (x) => `También puede ser: ${x}.`,
      itIs: (x) => `Es: ${x}.`,
      all: "¡Todo correcto!",
      some: (n, of) => `${n} de ${of} correctas.`,
      almost: "Casi: fíjate en los acentos.",
      tenseKnown: (x) => `Ya conoces este tiempo: ${x}.`,
      tomorrow: "Hoy ya has sumado puntos aquí. Practica otro día, o escribe las formas, para llegar a 10.",
      known: (n, of) => `${n} de ${of} tiempos conocidos`,
      pick: "Elige un tiempo para practicarlo.",
      note: "Pulsa Q en un verbo mientras lees, o elige aquí uno para practicarlo.",
      half: "a medias",
      full: "conocido",
      verb: "Verbo",
      showAll: (n) => `Ver los ${n} verbos`,
      showFewer: "Ver menos",
      allMoods: "Todo",
    },
    listen: { word: "Escuchar", paragraph: "Escuchar el párrafo", selection: "Escuchar la selección", stop: "Parar" },
    article: { known: (n, of, p) => `Palabras conocidas: ${n} de ${of} (${p} %)`, percent: (p) => `${p} %`, check: "Comprobar el nivel", level: (l) => `Nivel ${l} (Claude)` },
    summary: { show: "Resumen del párrafo", many: "Resumen de los últimos % párrafos", hide: "Cerrar el resumen" },
    check: {
      one: "Párrafo leído y entendido",
      rest: (n) => (n === 1 ? "Marcar el párrafo que queda" : `Marcar los ${n} párrafos que quedan`),
      saved: (n) => (n === 1 ? "1 párrafo marcado" : `${n} párrafos marcados`),
      goal: {
        title: "¡Meta de lectura de hoy cumplida!",
        line: (n, days) => `${n} palabras leídas${days > 1 ? ` · ${days} días seguidos` : ""}`,
      },
    },
    parts: { read: "Leer", practice: "Practicar", progress: "Progreso" },
    level: {
      label: "Tu nivel",
      names: { A1: "principiante", A2: "elemental", B1: "intermedio", B2: "intermedio alto", C1: "avanzado", C2: "casi nativo" },
      note: "Las pistas nuevas se escriben para este nivel.",
    },
    cards: {
      title: "Tarjetas",
      make: (n) => (n ? `Crear tarjetas (${n})` : "Crear tarjetas"),
      none: "Estas palabras todavía no tienen pistas guardadas. Vuelve a consultarlas en una página.",
      question: {
        synonyms: "¿Qué palabra significa lo mismo?",
        gap: "¿Qué palabra falta?",
        word: "¿Qué palabra es?",
        explanation: "¿Qué significa?",
      },
      dontKnow: "No lo sé",
      loading: "Preparando las tarjetas…",
      right: "Correcto",
      wrong: "No es esa",
      old: "¿Todavía te acuerdas de esta palabra?",
      oldAgain: "Esta palabra vuelve a las que estás aprendiendo.",
      bad: "Pista mala",
      badDone: "Gracias, no volverá a salir.",
      next: "Siguiente",
      done: (n, k) => `Has repasado ${n} ${n === 1 ? "tarjeta" : "tarjetas"}, ${k} ${k === 1 ? "correcta" : "correctas"}.`,
    },
    thisWeek: "Esta semana",
    weekSummary: (n, k) =>
      `${n} ${n === 1 ? "consulta" : "consultas"}; ${k} solo ${k === 1 ? "necesitó" : "necesitaron"} la primera pista.`,
    learnedThisWeek: (n) => `${n} ${n === 1 ? "palabra aprendida" : "palabras aprendidas"}.`,
    vocabulary: {
      title: "Vocabulario",
      words: (n) => (n === 1 ? "palabra" : "palabras"),
      toGo: (n, m) => `${n} más para llegar a ${m}`,
      read: "Palabras leídas",
      known: "Palabras conocidas",
      learned: "Aprendidas con WordRaven",
      total: "Total",
      lastWeek: "7 días",
      growth: "Evolución",
      about: "Sobre el vocabulario",
      note: [
        "Palabras leídas: todas las palabras distintas de los párrafos que marcaste, y las que marcaste como conocidas o consultaste.",
        "Palabras conocidas: las que tienen 10 puntos. Es tu vocabulario. Llegan a 10 si las marcas como conocidas, o después de dos artículos sin pedir una pista. Si vuelves a necesitar una pista, la palabra sale hasta que tenga 10 puntos otra vez.",
        "Aprendidas con WordRaven: palabras conocidas que antes necesitaron una pista.",
        "Solo cuentan las palabras que WordRaven ha visto. Seguramente conoces más.",
      ],
    },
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
    filter: {
      points: "Puntos",
      all: "Todas",
      shown: (n, step) =>
        step === null
          ? n === 1 ? "Se muestra 1 palabra." : `Se muestran las ${n} palabras.`
          : `${n} ${n === 1 ? "palabra" : "palabras"} con ${step.replace("<", "menos de")} puntos.`,
    },
    getConjugation: {
      note: "La conjugación de este verbo no está incluida. Pedírsela a Claude cuesta menos de 0,01 $, una sola vez.",
      button: "Pedir la conjugación",
    },
    columns: {
      word: "Palabra",
      lookups: "Consultas",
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
  colour: "#2563b8",
  englishName: "French",
  examples: {
    easy: [["bateau", "Une très grande chose. Elle va sur la mer."], ["fruit", "Une chose sucrée. Elle vient des arbres."], ["courir", "Aller très vite avec les jambes."]],
    gap: { word: "plage", good: "On nage dans la mer et on joue sur la ___.", bad: "On va à la ___." },
  },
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
  genders: ["masculine", "feminine", "both"],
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
    neuter: "nom neutre",
    common: "nom de genre commun",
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
    gloss: { en: "Explication en anglais", es: "Explication en espagnol", fr: "Explication en français", nb: "Explication en norvégien" },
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
      saved: (n) => (n === 1 ? "1 mot marqué comme connu" : `${n} mots marqués comme connus`),
      undo: "Annuler",
      close: "Fermer",
    },
    drill: {
      quiz: "S'entraîner à la conjugaison",
      title: "Conjugaison",
      whichVerb: "Quel verbe voulez-vous travailler ?",
      whichTense: (w) => `« ${w} » : quel temps est-ce ?`,
      whichPerson: (w) => `« ${w} » : quelle personne est-ce ?`,
      place: "Mettez les formes à leur place",
      whichOne: "Laquelle est correcte ?",
      writeForms: "Écrivez les formes",
      write: "Plutôt écrire",
      choose: "Plutôt choisir",
      check: "Vérifier",
      next: "Suivant",
      again: "Encore une fois",
      done: "Terminé",
      practise: "S'entraîner",
      right: "Correct.",
      also: (x) => `Aussi possible : ${x}.`,
      itIs: (x) => `C'est : ${x}.`,
      all: "Tout est correct !",
      some: (n, of) => `${n} sur ${of} correctes.`,
      almost: "Presque : attention aux accents.",
      tenseKnown: (x) => `Ce temps est connu : ${x}.`,
      tomorrow: "Les points d'aujourd'hui sont déjà comptés. Recommencez un autre jour, ou écrivez les formes, pour arriver à 10.",
      known: (n, of) => `${n} temps connus sur ${of}`,
      pick: "Choisissez un temps pour vous entraîner.",
      note: "Appuyez sur Q à côté d'un verbe en lisant, ou choisissez-en un ici pour vous entraîner.",
      half: "à moitié",
      full: "connu",
      verb: "Verbe",
      showAll: (n) => `Voir les ${n} verbes`,
      showFewer: "Voir moins",
      allMoods: "Tout",
    },
    listen: { word: "Écouter", paragraph: "Écouter le paragraphe", selection: "Écouter la sélection", stop: "Arrêter" },
    article: { known: (n, of, p) => `Mots connus : ${n} sur ${of} (${p} %)`, percent: (p) => `${p} %`, check: "Évaluer le niveau", level: (l) => `Niveau ${l} (Claude)` },
    summary: { show: "Résumé du paragraphe", many: "Résumé des % derniers paragraphes", hide: "Fermer le résumé" },
    check: {
      one: "Paragraphe lu et compris",
      rest: (n) => (n === 1 ? "Cocher le paragraphe qui reste" : `Cocher les ${n} paragraphes qui restent`),
      saved: (n) => (n === 1 ? "1 paragraphe coché" : `${n} paragraphes cochés`),
      goal: {
        title: "Objectif de lecture du jour atteint !",
        line: (n, days) => `${n} mots lus${days > 1 ? ` · ${days} jours de suite` : ""}`,
      },
    },
    parts: { read: "Lire", practice: "S'exercer", progress: "Progrès" },
    level: {
      label: "Votre niveau",
      names: { A1: "débutant", A2: "élémentaire", B1: "intermédiaire", B2: "intermédiaire avancé", C1: "avancé", C2: "quasi natif" },
      note: "Les nouveaux indices sont rédigés pour ce niveau.",
    },
    cards: {
      title: "Cartes",
      make: (n) => (n ? `Créer des cartes (${n})` : "Créer des cartes"),
      none: "Ces mots n'ont pas encore d'indices enregistrés. Recherchez-les de nouveau sur une page.",
      question: {
        synonyms: "Quel mot veut dire la même chose ?",
        gap: "Quel mot manque ?",
        word: "Quel est ce mot ?",
        explanation: "Qu'est-ce que ça veut dire ?",
      },
      dontKnow: "Je ne sais pas",
      loading: "Préparation des cartes…",
      right: "Exact",
      wrong: "Ce n'est pas ça",
      old: "Vous souvenez-vous encore de ce mot ?",
      oldAgain: "Ce mot revient parmi ceux que vous apprenez.",
      bad: "Mauvais indice",
      badDone: "Merci, il n'apparaîtra plus.",
      next: "Suivante",
      done: (n, k) => `Vous avez révisé ${n} ${n === 1 ? "carte" : "cartes"}, dont ${k} ${k > 1 ? "justes" : "juste"}.`,
    },
    thisWeek: "Cette semaine",
    weekSummary: (n, k) =>
      `${n} ${n === 1 ? "recherche" : "recherches"} ; ${k} ${k === 1 ? "n'a demandé" : "n'ont demandé"} que le premier indice.`,
    learnedThisWeek: (n) => `${n} ${n === 1 ? "mot appris" : "mots appris"}.`,
    vocabulary: {
      title: "Vocabulaire",
      words: (n) => (n < 2 ? "mot" : "mots"),
      toGo: (n, m) => `Encore ${n} pour arriver à ${m}`,
      read: "Mots lus",
      known: "Mots connus",
      learned: "Appris avec WordRaven",
      total: "Total",
      lastWeek: "7 jours",
      growth: "Évolution",
      about: "À propos du vocabulaire",
      note: [
        "Mots lus : tous les mots différents des paragraphes que vous avez cochés, et ceux que vous avez marqués comme connus ou recherchés.",
        "Mots connus : ceux qui ont 10 points. C'est votre vocabulaire. Un mot arrive à 10 si vous le marquez comme connu, ou après deux articles sans demander d'indice. Si vous avez de nouveau besoin d'un indice, il sort jusqu'à ce qu'il ait encore 10 points.",
        "Appris avec WordRaven : les mots connus qui ont demandé un indice auparavant.",
        "Seuls les mots que WordRaven a vus sont comptés. Vous en connaissez sans doute davantage.",
      ],
    },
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
    filter: {
      points: "Points",
      all: "Tous",
      shown: (n, step) =>
        step === null
          ? n === 1 ? "1 mot affiché." : `Les ${n} mots sont affichés.`
          : `${n} ${n === 1 ? "mot" : "mots"} avec ${step.replace("<", "moins de")} points.`,
    },
    getConjugation: {
      note: "La conjugaison de ce verbe n'est pas incluse. La demander à Claude coûte moins de 0,01 $, une seule fois.",
      button: "Demander la conjugaison",
    },
    columns: {
      word: "Mot",
      lookups: "Recherches",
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
  colour: "#8a3a6e",
  englishName: "English",
  examples: {
    easy: [["ship", "A big boat for the sea."], ["fruit", "Sweet food. It comes from trees."], ["run", "To go fast with your legs."]],
    gap: { word: "beach", good: "We swim in the sea and sit on the ___.", bad: "We go to the ___." },
  },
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
    { code: "subj_present", name: "Present subjunctive", finite: true, madeFrom: { code: "infinitive", prefix: "" } },
    { code: "subj_past", name: "Past subjunctive", finite: true, madeFrom: { code: "ind_past", prefix: "" } },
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
    { name: "Subjunctive", forms: ["subj_present", "subj_past"] },
    { name: "Imperative", forms: ["imperative"] },
  ],
  nonFinite: { name: "Forms without person", forms: ["infinitive", "ing_form", "past_participle"] },
  pronouns: ["I", "you", "he/she/it", "we", "you", "they"],
  imperativePronouns: ["", "", "", "", "", ""],
  genders: [],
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
  noun: {},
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
    gloss: { en: "Explanation in English", es: "Explanation in Spanish", fr: "Explanation in French", nb: "Explanation in Norwegian" },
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
      saved: (n) => (n === 1 ? "1 word marked as known" : `${n} words marked as known`),
      undo: "Undo",
      close: "Close",
    },
    drill: {
      quiz: "Practise the conjugation",
      title: "Conjugation",
      whichVerb: "Which verb do you want to practise?",
      whichTense: (w) => `"${w}": which tense is it?`,
      whichPerson: (w) => `"${w}": which person is it?`,
      place: "Put the forms in place",
      whichOne: "Which one is right?",
      writeForms: "Write the forms",
      write: "Write instead",
      choose: "Choose instead",
      check: "Check",
      next: "Next",
      again: "Again",
      done: "Done",
      practise: "Practise",
      right: "Right.",
      also: (x) => `It can also be: ${x}.`,
      itIs: (x) => `It is: ${x}.`,
      all: "All right!",
      some: (n, of) => `${n} of ${of} right.`,
      almost: "Almost: check the accents.",
      tenseKnown: (x) => `You know this tense: ${x}.`,
      tomorrow: "Today's points are already counted here. Practise on another day, or write the forms, to reach 10.",
      known: (n, of) => `${n} of ${of} tenses known`,
      pick: "Choose a tense to practise it.",
      note: "Press Q on a verb while you read, or choose one here to practise it.",
      half: "halfway",
      full: "known",
      verb: "Verb",
      showAll: (n) => `Show all ${n} verbs`,
      showFewer: "Show fewer",
      allMoods: "All",
    },
    listen: { word: "Listen", paragraph: "Listen to the paragraph", selection: "Listen to the selection", stop: "Stop" },
    article: { known: (n, of, p) => `Known words: ${n} of ${of} (${p}%)`, percent: (p) => `${p}%`, check: "Check level", level: (l) => `Level ${l} (Claude)` },
    summary: { show: "Summary of the paragraph", many: "Summary of the last % paragraphs", hide: "Close the summary" },
    check: {
      one: "Paragraph read and understood",
      rest: (n) => (n === 1 ? "Check the paragraph that is left" : `Check the ${n} paragraphs that are left`),
      saved: (n) => (n === 1 ? "1 paragraph checked" : `${n} paragraphs checked`),
      goal: {
        title: "Today's reading goal reached!",
        line: (n, days) => `${n} words read${days > 1 ? ` · ${days} days in a row` : ""}`,
      },
    },
    parts: { read: "Reading", practice: "Practice", progress: "Progress" },
    level: {
      label: "Your level",
      names: { A1: "beginner", A2: "elementary", B1: "intermediate", B2: "upper intermediate", C1: "advanced", C2: "near-native" },
      note: "New hints are written for this level.",
    },
    cards: {
      title: "Flashcards",
      make: (n) => (n ? `Make flashcards (${n})` : "Make flashcards"),
      none: "These words have no saved hints yet. Look them up again on a page.",
      question: {
        synonyms: "Which word means the same?",
        gap: "Which word is missing?",
        word: "Which word is it?",
        explanation: "What does it mean?",
      },
      dontKnow: "I don't know",
      loading: "Preparing the cards…",
      right: "Correct",
      wrong: "Not that one",
      old: "Do you still remember this one?",
      oldAgain: "This one goes back to the words you are learning.",
      bad: "Bad hint",
      badDone: "Thanks, it won't come up again.",
      next: "Next",
      done: (n, k) => `You went through ${n} ${n === 1 ? "card" : "cards"}, ${k} correct.`,
    },
    thisWeek: "This week",
    weekSummary: (n, k) => `${n} ${n === 1 ? "lookup" : "lookups"}; ${k} needed only the first hint.`,
    learnedThisWeek: (n) => `${n} ${n === 1 ? "word" : "words"} learned.`,
    vocabulary: {
      title: "Vocabulary size",
      words: (n) => (n === 1 ? "word" : "words"),
      toGo: (n, m) => `${n} to go to ${m}`,
      read: "Words read",
      known: "Words known",
      learned: "Learned with WordRaven",
      total: "Total",
      lastWeek: "7 days",
      growth: "Growth over time",
      about: "About vocabulary size",
      note: [
        "Words read: all the different words in the paragraphs you checked, and words you marked as known or looked up.",
        "Words known: those with 10 points. This is your vocabulary size. A word gets there when you mark it as known, or after two articles without asking for a hint. If you need a hint again, it drops out until it has 10 points once more.",
        "Learned with WordRaven: known words that you once needed a hint for.",
        "Only words WordRaven has seen are counted. You probably know more.",
      ],
    },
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
    filter: {
      points: "Points",
      all: "All",
      shown: (n, step) =>
        step === null
          ? n === 1 ? "Showing 1 word." : `Showing all ${n} words.`
          : `${n} ${n === 1 ? "word" : "words"} with ${step.replace("<", "less than")} points.`,
    },
    getConjugation: {
      note: "The conjugation of this verb is not included. Asking Claude for it costs less than $0.01, only once.",
      button: "Get the conjugation",
    },
    columns: { word: "Word", lookups: "Lookups", status: "Status" },
    status: { new: "new", learning: "learning", known: "known" },
  },
  promptNotes: `English rules:
- Verbs: the lemma is the base form without "to" (went -> go). Contractions: the lemma is the verb without "not" or the pronoun (didn't -> do, they've -> have, won't -> will).
- Nouns: singular; gender is always null. Adjectives: the lemma is the plain form (bigger, biggest -> big).
- Modal verbs: could -> can, might -> may, would -> will, all ind_past when used on their own; should, must and ought are their own lemma, ind_present.
- Tenses: be + -ing is continuous, have + participle is perfect, will + verb is future, would + verb is conditional. An auxiliary (have, be, do, will, would) that belongs to such a tense keeps its own lemma, but gets the code of the whole tense; do and did as auxiliaries are ind_present and ind_past.
- Subjunctive: "were" for something unreal or wished for, with any person, is subj_past (if I were you, I wish they were here, as if it were easy); "were" for something that really happened is ind_past, and so is "was". Other verbs in such a sentence stay ind_past (if I had time). The base form after a demand, proposal or need is subj_present, with its subject's person (they insist that he go, it is vital that she be told).
- In a passive ("was built"), give the tense of "be" (here ind_past). "going to" + verb: "going" is present_continuous.
- An -ing form or participle used as a noun or adjective is a noun or adjective.
- One selected word stays one word, also in a phrasal verb or idiom: "gave" in "gave up smoking" -> lemma give, verb, while the hints explain "give up". Several selected words that form an expression: "gave up" -> lemma give up, phrase.
- Examples of fixed expressions: give up, look forward to, in spite of, at least, make up one's mind.`,
};

export const LANGUAGES: Record<LangCode, Language> = { es, fr, en, it, sv, nb, de };

/** The kinds of words, in the language of the texts. After the noun comes its gender. */
type WordNames = Pick<Language, "partOfSpeech" | "noun">;
const WORD_NAMES: Record<NativeCode, WordNames> = {
  es,
  fr,
  // Its own nouns have no gender, those of the other languages do.
  en: { ...en, noun: { masculine: "noun, masculine", feminine: "noun, feminine", both: "noun, masculine and feminine", neuter: "noun, neuter", common: "noun, common gender" } },
  nb,
};
const UI: Record<TextCode, UiText> = { es: es.ui, fr: fr.ui, en: en.ui, it: it.ui, sv: sv.ui, nb: nb.ui, de: de.ui };

/** Below B1, the texts around the words are in the user's main language: a beginner can't
 *  read them in the language they learn. The hints stay in that language. */
const BEGINNER: readonly string[] = ["A1", "A2"];

interface Reader {
  native: NativeCode;
  languages: Partial<Record<LangCode, { level: string }>>;
}
let reader: Reader | null = null;
/** Keeps the texts in step with the settings: getSettings calls it at every read. */
export const setReader = (settings: Reader): void => void (reader = settings);

/** The language of WordRaven's texts about a language being learned. */
export type TextCode = NativeCode | LangCode;
export const textCode = (code: LangCode): TextCode =>
  reader && BEGINNER.includes(reader.languages[code]?.level ?? "") ? reader.native : code;
/** The same for the few texts that only exist in the main languages (app-text.ts). */
export const appCode = (code: LangCode): NativeCode => {
  const text = textCode(code);
  return isNativeCode(text) ? text : (reader?.native ?? "en");
};
export const uiOf = (code: LangCode): UiText => UI[textCode(code)];
const namesOf = (lang: Language): WordNames => {
  const text = textCode(lang.code);
  return text === lang.code ? lang : WORD_NAMES[text as NativeCode];
};
/** "masculine", in the language of the texts. */
export const genderName = (lang: Language, gender: Gender): string => namesOf(lang).noun[gender]?.replace(/^\S+ /, "") ?? "";

export function isLangCode(code: string | null | undefined): code is LangCode {
  return (LANGUAGE_CODES as readonly string[]).includes(code ?? "");
}

export function verbForm(lang: Language, code: string): VerbForm | undefined {
  return lang.verbForms.find((f) => f.code === code);
}

/** The grammar line shown under the word, e.g.
 *  "verbo · decir — Imperativo, 2.ª persona del singular (tú)". */
export function grammarLine(lang: Language, r: Pick<HintResult, "lemma" | "partOfSpeech" | "gender" | "verb">): string {
  const type = typeName(lang, r.partOfSpeech, r.gender);
  let line = r.partOfSpeech === "other" ? r.lemma : `${type} · ${r.lemma}`; // a name, say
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
  const names = namesOf(lang);
  return (pos === "noun" && gender && names.noun[gender]) || names.partOfSpeech[pos];
}

export interface Detection {
  isReliable: boolean;
  languages: { language: string; percentage: number }[];
}

/** "es-ES" -> "es". Norwegian is "no" or "nb"; the rare nynorsk is read as the same language. */
export const baseCode = (code: string): string => code.toLowerCase().split(/[-_]/)[0]!.replace(/^(no|nn)$/, "nb");

/** Picks the language of a text from the browser's detector and the page's own
 *  lang attribute. A reliable detection wins; otherwise the page's language;
 *  otherwise the detector's best guess. Returns a base code like "es" or "en". */
export function chooseLanguage(detected: Detection | null, pageLang: string | null): string | null {
  const base = baseCode;
  const top = [...(detected?.languages ?? [])].sort((a, b) => b.percentage - a.percentage)[0];
  const guess = top && base(top.language) !== "und" ? base(top.language) : null;
  // Short Norwegian texts are often taken for Danish.
  if (guess === "da" && pageLang && base(pageLang) === "nb") return "nb";
  if (detected?.isReliable && guess) return guess;
  if (pageLang && base(pageLang)) return base(pageLang);
  return guess;
}

/** What the buttons at the end of a paragraph are called (src/check-mark.ts). */
/** A story is too short for summaries. */
export function markLabels(code: LangCode | null, story = false): { check: string; say: string; stop: string; sum: string; sums: string; hide: string } {
  if (!code) return { check: "", say: "", stop: "", sum: "", sums: "", hide: "" };
  const { check, listen, summary } = uiOf(code);
  return { check: check.one, say: listen.paragraph, stop: listen.stop, sum: story ? "" : summary.show, sums: summary.many, hide: summary.hide };
}
