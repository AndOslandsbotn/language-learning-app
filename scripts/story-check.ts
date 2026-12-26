// Checks a graded story: its data, its length, the tenses in it, and that every word has a hint.
// Pure functions; `npm run check-stories` runs them on all stories.
import { isPronominal, plainVerb } from "../src/shared/conjugate.ts";
import { LANGUAGES, type LangCode } from "../src/shared/languages.ts";
import { buildVerbIndex, findVerbs, type VerbIndex } from "../src/shared/find-verb.ts";
import { verbsOfApp } from "../src/shared/verbs/all.ts";
import { wordsLike } from "../src/shared/word-list.ts";
import { asKey, CATEGORIES, GRAMMAR_GROUPS, placesOf, tappedWord, type StoryLevel } from "../src/shared/story.ts";
import { wordCount } from "../src/shared/text.ts";
import { readLine, sizeOfSvg, textWords, translationsFor, withArticle, wordsOf, type Shelf, type Story, type StoryFile, type TextFile } from "./story-files.ts";

export interface Limits {
  words: [number, number];
  average: [number, number];
  longest: number;
  targets: [number, number];
}
/** Andreas's starting estimates, not official limits. Never change one just to make a text pass.
 *  A0 is a suggestion of ours: he had no numbers for it. Its target words are the things in the picture. */
export const LIMITS: Record<StoryLevel, Limits> = {
  A0: { words: [15, 40], average: [3, 6], longest: 8, targets: [8, 12] },
  A1: { words: [80, 150], average: [5, 8], longest: 12, targets: [5, 8] },
  A2: { words: [150, 300], average: [8, 12], longest: 18, targets: [5, 8] },
  B1: { words: [300, 500], average: [12, 16], longest: 25, targets: [8, 12] },
  B2: { words: [500, 800], average: [15, 20], longest: 35, targets: [10, 15] },
};
const FOCUS_MIN = 8;
/** In so few sentences there cannot be more. */
const FOCUS_MIN_A0 = 5;
/** Of each side, when the focus is a contrast. */
const CONTRAST_MIN = 5;
const KNOWN_MIN = 0.95;
const ORDER: readonly string[] = ["A0", "A1", "A2", "B1", "B2", "C1", "C2"];

/** The grammar of each level: verb forms (as in languages.ts), or two words that make one. */
interface Rules {
  /** What each level adds to the one before. */
  adds: Record<StoryLevel, string[]>;
  /** Fixed phrases that are fine at every level, whatever their form. */
  phrases: RegExp;
  /** The verb forms that a grammar focus is about, if it is about that; two for a contrast. */
  focus: Record<string, string[]>;
}
export const RULES: Partial<Record<LangCode, Rules>> = {
  es: {
    adds: {
      A0: ["ind_present"],
      A1: ["infinitive", "ir_a_infinitive"],
      A2: ["ind_present_perfect", "ind_preterite", "ind_imperfect", "estar_gerund", "gerund", "imperative"],
      B1: ["ind_future", "ind_conditional", "ind_pluperfect", "subj_present"],
      B2: ["subj_imperfect", "subj_pluperfect", "subj_present_perfect", "ind_conditional_perfect", "ind_future_perfect"],
    },
    phrases: /^(quisiera|gustaría|vamos)$/i,
    focus: {
      presente: ["ind_present"],
      "ir-a-infinitivo": ["ir_a_infinitive"],
      "preterito-perfecto": ["ind_present_perfect"],
      "preterito-indefinido": ["ind_preterite"],
      "indefinido-imperfecto": ["ind_preterite", "ind_imperfect"],
      pluscuamperfecto: ["ind_pluperfect"],
      "condicional-pasado": ["subj_pluperfect", "ind_conditional_perfect"],
      futuro: ["ind_future"],
      condicional: ["ind_conditional"],
      subjuntivo: ["subj_present"],
      "si-condicional": ["subj_imperfect", "ind_conditional"],
    },
  },
  // The passé simple and the subjonctif imparfait are for no level: they belong to literature.
  fr: {
    adds: {
      A0: ["ind_present"],
      A1: ["infinitive", "near_future"],
      A2: ["ind_present_perfect", "ind_imperfect", "ind_future", "imperative"],
      B1: ["cond_present", "ind_pluperfect", "subj_present", "gerund"],
      B2: ["cond_past", "subj_past", "ind_future_perfect", "infinitive_past", "present_participle"],
    },
    phrases: /^(voudrais|aimerais|voudriez|excusez)$/i,
    focus: {
      present: ["ind_present"],
      "futur-proche": ["near_future"],
      "passe-compose": ["ind_present_perfect"],
      "imparfait-passe-compose": ["ind_imperfect", "ind_present_perfect"],
      "plus-que-parfait": ["ind_pluperfect"],
      "futur-simple": ["ind_future"],
      conditionnel: ["cond_present"],
      "si-imparfait": ["ind_imperfect", "cond_present"],
      "conditionnel-passe": ["ind_pluperfect", "cond_past"],
      subjonctif: ["subj_present"],
      "si-futur": ["ind_future"],
      "subjonctif-conjonctions": ["subj_present"],
    },
  },
};
export const allowedAt = (rules: Rules, level: StoryLevel): Set<string> =>
  new Set((Object.keys(rules.adds) as StoryLevel[]).filter((l) => ORDER.indexOf(l) <= ORDER.indexOf(level)).flatMap((l) => rules.adds[l]));

// ---- Sentences ----

/** The sentences of a paragraph. What follows a "?" or "!" in lower case belongs to it still:
 *  «—¿Te gusta? —pregunta el abuelo.» is one. French has spaces inside « » and after a dash. */
export function sentencesOf(paragraph: string): string[] {
  const out: string[] = [];
  let from = 0;
  for (const m of paragraph.matchAll(/[.!?…]+(?:\s?»|[”"')])*\.?\s+(?=[—–«“"'(¿¡\s]*(\p{L}))/gu)) {
    if (!/\p{Lu}/u.test(m[1]!)) continue;
    out.push(paragraph.slice(from, m.index + m[0].length).trim());
    from = m.index + m[0].length;
  }
  out.push(paragraph.slice(from).trim());
  return out.filter((s) => /\p{L}/u.test(s));
}

// ---- Verb forms ----

const indexes = new Map<LangCode, VerbIndex>();
function indexFor(language: LangCode): VerbIndex {
  let index = indexes.get(language);
  if (!index) {
    indexes.set(language, (index = buildVerbIndex(LANGUAGES[language], verbsOfApp(language))));
    // "there is": a form of haber without a person, so in no table.
    if (language === "es") index.set("hay", new Map([["haber", [{ form: "ind_present", person: 2 }]]]));
  }
  return index;
}

export interface FoundForm {
  text: string;
  start: number;
  /** The forms it can be; more than one when that is unclear. */
  forms: string[];
  /** It may be no verb at all: "una visita". */
  maybeNot: boolean;
}

/** The dictionary's word for a place in the text, when somebody has said what it is. */
export type Told = (word: string, at: number) => { partOfSpeech: string; lemma: string; form: string | null } | null;

/** Small words that are also a form of a verb (para, como, entre) are taken for the small word. */
const SMALL = new Set(["preposition", "conjunction", "determiner", "pronoun"]);

/** The verb forms in a Spanish sentence, with those of two words as one: "ha comido", "va a
 *  comer", "está comiendo". `told` settles what a form alone leaves open. */
export function spanishForms(sentence: string, told: Told = () => null): FoundForm[] {
  const lang = LANGUAGES.es;
  const index = indexFor("es");
  const tokens = [...sentence.matchAll(/\p{L}+/gu)].map((m) => ({ text: m[0], start: m.index }));
  const readings = tokens.map(({ text, start }, i) => {
    const say = told(text, start);
    if (say && say.partOfSpeech !== "verb" && !(say.partOfSpeech === "phrase" && say.form)) return { verbs: [], maybeNot: false };
    const like = say ? [] : wordsLike("es", text).filter((f) => f.word.partOfSpeech !== "verb").map((f) => f.word.partOfSpeech);
    if (like.some((p) => SMALL.has(p))) return { verbs: [], maybeNot: false };
    let verbs = findVerbs(lang, text, index).map(({ lemma, places }) => ({ lemma, forms: new Set(places.map((p) => p.form)) }));
    if (say?.partOfSpeech === "verb") verbs = verbs.filter((v) => v.lemma === say.lemma);
    // "busca" is also the imperative: only at the start of a sentence does that count.
    const first = i === 0 || /[¡¿—«,:]\s*$/.test(sentence.slice(0, start));
    for (const v of verbs) {
      v.forms.delete("subj_future");
      if (v.forms.size > 1 && !first) v.forms.delete("imperative");
      if (say?.partOfSpeech === "verb" && say.form && v.forms.has(say.form)) v.forms = new Set([say.form]);
    }
    return { verbs, maybeNot: like.length > 0 };
  });
  const has = (i: number, lemma: string | null, form?: string) =>
    readings[i]?.verbs.some((v) => (lemma === null || v.lemma === lemma) && (form === undefined || v.forms.has(form))) ?? false;
  const formsOf = (i: number, lemma: string) => [...(readings[i]!.verbs.find((v) => v.lemma === lemma)?.forms ?? [])];
  const out: FoundForm[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const { text, start } = tokens[i]!;
    const until = (j: number) => sentence.slice(start, tokens[j]!.start + tokens[j]!.text.length);
    if (has(i, "haber") && has(i + 1, null, "participle")) {
      const forms = formsOf(i, "haber").flatMap((f) => (f === "infinitive" ? f : lang.verbForms.find((v) => v.compoundOf === f)?.code ?? []));
      out.push({ text: until(i + 1), start, forms, maybeNot: false });
      i++;
      continue;
    }
    if (has(i, "ir", "ind_present") && tokens[i + 1]?.text.toLowerCase() === "a" && has(i + 2, null, "infinitive")) {
      out.push({ text: until(i + 2), start, forms: ["ir_a_infinitive"], maybeNot: false });
      i += 2;
      continue;
    }
    if (has(i, "estar") && has(i + 1, null, "gerund")) {
      out.push({ text: until(i + 1), start, forms: ["estar_gerund"], maybeNot: false });
      out.push({ text, start, forms: formsOf(i, "estar"), maybeNot: false });
      i++;
      continue;
    }
    // A participle without haber describes something: "está cansado", "terminada".
    const forms = [...new Set(readings[i]!.verbs.flatMap((v) => [...v.forms]))].filter((f) => f !== "participle");
    if (forms.length) out.push({ text, start, forms, maybeNot: readings[i]!.maybeNot });
  }
  return out;
}

/** Between the two words of a French compound tense: n'a pas encore fini, a-t-il mangé. */
const FR_BETWEEN = new Set((
  "pas plus jamais rien encore déjà toujours souvent bien mal beaucoup trop assez peu presque vite vraiment enfin aussi tout tous même soudain " +
  "simplement seulement complètement immédiatement finalement longtemps peut être t je tu il elle on nous vous ils elles donc ensuite d abord"
).split(" "));
/** Before an infinitive: va le prendre, va s'arrêter, ne va pas y aller. */
const FR_PRONOUNS = new Set("me te se le la les lui leur nous vous y en m t s l".split(" "));
const FR_SELF = new Set("me te se nous vous m t s".split(" "));

/** The verb forms in a French sentence, with those of two words as one: "a mangé", "est partie",
 *  "s'est levé", "va manger". Être with the participle of a verb that takes avoir describes
 *  something, or is a passive: "la porte est fermée". */
export function frenchForms(sentence: string, told: Told = () => null): FoundForm[] {
  const lang = LANGUAGES.fr;
  const index = indexFor("fr");
  const tables = verbsOfApp("fr");
  const tokens = [...sentence.matchAll(/\p{L}+/gu)].map((m) => ({ text: m[0], start: m.index, low: m[0].toLowerCase() }));
  const readings = tokens.map(({ text, start }, i) => {
    const say = told(text, start);
    const none = { verbs: [] as { lemma: string; forms: Set<string>; self: boolean }[], maybeNot: false };
    if (say && say.partOfSpeech !== "verb" && !(say.partOfSpeech === "phrase" && say.form)) return none;
    const like = say ? [] : wordsLike("fr", text).filter((f) => f.word.partOfSpeech !== "verb").map((f) => f.word.partOfSpeech);
    if (like.some((p) => SMALL.has(p))) return none;
    let verbs = findVerbs(lang, text, index).map(({ lemma, places }) => ({ lemma, forms: new Set(places.map((p) => p.form)), self: isPronominal(lang, say?.lemma ?? lemma) }));
    if (say?.partOfSpeech === "verb") verbs = verbs.filter((v) => plainVerb("fr", v.lemma) === plainVerb("fr", say.lemma));
    const first = i === 0 || /[«—–,:!?.]\s*$/.test(sentence.slice(0, start));
    for (const v of verbs) {
      if (say?.partOfSpeech === "verb" && say.form && v.forms.has(say.form)) v.forms = new Set([say.form]);
      if (say) continue;
      // Nobody has said it: the rare form is the unlikely one, and a subjunctive has its que.
      const all = v.forms.size;
      for (const f of ["ind_preterite", "subj_imperfect"]) if (v.forms.size > 1) v.forms.delete(f);
      if (all > 1 && !first) v.forms.delete("imperative");
      if (v.forms.has("ind_present") && !/\b(?:qu|que)\P{L}/iu.test(sentence.slice(0, start))) v.forms.delete("subj_present");
    }
    return { verbs, maybeNot: like.length > 0 };
  });
  const verbAt = (i: number, form: string, lemma?: string) => readings[i]?.verbs.find((v) => v.forms.has(form) && (lemma === undefined || v.lemma === lemma));
  /** The next word that is not one of these, and no verb either. */
  const after = (i: number, between: Set<string>) => {
    let j = i + 1;
    while (j < tokens.length && j < i + 6 && between.has(tokens[j]!.low) && !verbAt(j, "past_participle")) j++;
    return j;
  };
  const out: FoundForm[] = [];
  const taken = new Set<number>();
  for (let i = 0; i < tokens.length; i++) {
    if (taken.has(i)) continue;
    const { text, start } = tokens[i]!;
    const until = (j: number) => sentence.slice(start, tokens[j]!.start + tokens[j]!.text.length);
    const aux = readings[i]!.verbs.find((v) => v.lemma === "avoir" || v.lemma === "être");
    if (aux) {
      const j = after(i, FR_BETWEEN);
      const pp = verbAt(j, "past_participle");
      // "est construit": a participle, though "il construit" is a present.
      if (pp && !told(tokens[j]!.text, tokens[j]!.start)) pp.forms = new Set(["past_participle"]);
      const own = pp && tables[plainVerb("fr", pp.lemma)];
      const self = pp?.self || FR_SELF.has(tokens[i - 1]?.low ?? "");
      // Only punctuation inside a word may be between them: "Il a, dit-elle" is no tense.
      const near = pp && !/[,.;:!?«»—–]/.test(until(j));
      if (near && (aux.lemma === "avoir" || self || own?.auxiliary === "être")) {
        const forms = [...aux.forms].flatMap((f) => lang.verbForms.find((v) => v.compoundOf === f)?.code ?? (f === "present_participle" ? f : []));
        if (forms.length) {
          out.push({ text: until(j), start, forms, maybeNot: false });
          taken.add(j);
          // "a été construit": described, too.
          const next = after(j, FR_BETWEEN);
          if (pp.lemma === "être" && verbAt(next, "past_participle")) taken.add(next);
          continue;
        }
      }
    }
    if (verbAt(i, "ind_present", "aller")) {
      let j = after(i, FR_BETWEEN);
      while (FR_PRONOUNS.has(tokens[j]?.low ?? "")) j++;
      if (verbAt(j, "infinitive") && !/[,.;:!?«»—–]/.test(until(j))) {
        out.push({ text: until(j), start, forms: ["near_future"], maybeNot: false });
        taken.add(j);
        continue;
      }
    }
    if (verbAt(i, "present_participle") && tokens[i - 1]?.low === "en") {
      out.push({ text, start, forms: ["gerund"], maybeNot: false });
      continue;
    }
    const forms = [...new Set(readings[i]!.verbs.flatMap((v) => [...v.forms]))].filter((f) => f !== "past_participle");
    if (forms.length) out.push({ text, start, forms, maybeNot: readings[i]!.maybeNot });
  }
  return out;
}
const FORMS_IN: Partial<Record<LangCode, typeof spanishForms>> = { es: spanishForms, fr: frenchForms };

/** The articles that a thing can have, by its gender. */
const ARTICLES: Partial<Record<LangCode, (word: string, gender: string | undefined) => string[]>> = {
  es: (_, gender) => [gender === "masculine" ? "el" : gender === "feminine" ? "la" : ""],
  // Of an h nobody can see whether it is aspirated: l’homme, le homard.
  fr: (word, gender) => {
    const full = gender === "masculine" ? ["le"] : gender === "feminine" ? ["la"] : [];
    return /^[aeiouyàâäéèêëîïôöûüœæ]/i.test(word) ? ["l’"] : /^h/i.test(word) ? ["l’", ...full] : full;
  },
};

// ---- The checks ----

export interface Report {
  name: string;
  fails: string[];
  warnings: string[];
  /** Numbers to look at. */
  notes: string[];
}

const filled = (x: unknown): x is string => typeof x === "string" && x.trim() !== "";
const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every(filled);
const link = (x: unknown) => filled(x) && /^https:\/\//.test(x) && URL.canParse(x);
/** The narrowest that a picture is on a phone, and what a finger needs, in pixels. */
const PHONE = 324;
const FINGER = 44;

/** What is wrong with the picture of a text at A0. */
export function checkScene(shelf: Pick<Shelf, "language" | "lexicon">, scene: NonNullable<TextFile["scene"]>, lines: Readonly<Record<string, string>>, svg: string | null): string[] {
  const fails: string[] = [];
  if (!scene.image.own || !filled(scene.image.alt)) fails.push("the picture to tap must be our own, with an alt text");
  const size = svg === null ? null : sizeOfSvg(svg);
  if (!svg || !size) return [...fails, `the picture ${scene.image.file} is not there, or has no viewBox`];
  const [width, height] = size;
  for (const { objectId, article, word, box: [x, y, w, h] } of scene.words) {
    if (!svg.includes(`id="${objectId}"`)) fails.push(`"${objectId}" is not in ${scene.image.file}`);
    if (x < 0 || y < 0 || x + w > width || y + h > height) fails.push(`"${objectId}" is partly outside the picture`);
    if ((Math.min(w, h) * PHONE) / width < FINGER) fails.push(`"${objectId}" is too small to tap on a phone`);
    const key = lines[word] && readLine(lines[word], shelf.language)?.key;
    const gender = key ? shelf.lexicon[key]?.gender : undefined;
    if (!key) fails.push(`no hint for "${word}" in the picture`);
    else if (!(ARTICLES[shelf.language]?.(word, gender).includes(article) ?? true)) fails.push(`"${withArticle(article, word)}": wrong article`);
  }
  return fails;
}

/** A photo may weigh a little more than planned, but not much. */
const PHOTO_BYTES = 150_000;

export function checkStory({ file, dir }: Pick<Story, "file" | "dir">, language: LangCode, sizeOf: (path: string) => number | null): Report {
  const fails: string[] = [];
  const warnings: string[] = [];
  const f: Partial<StoryFile> = file;
  if (!dir.endsWith(`/${f.id}`)) fails.push(`the id "${f.id}" is not the name of its folder`);
  if (f.language !== language) fails.push(`the language is "${f.language}", in the folder of "${language}"`);
  if (!f.variety?.startsWith(`${language}-`)) fails.push("no variety, such as es-ES");
  if (!CATEGORIES.some((c) => c === f.category)) fails.push(`no such category: "${f.category}"`);
  if (typeof f.factual !== "boolean") fails.push("factual is not true or false");
  if (!filled(f.title)) fails.push("no title");
  if (!f.levels?.length) fails.push("no levels");
  if (!f.images?.length) fails.push("no picture");
  for (const image of f.images ?? []) {
    for (const k of ["file", "alt"] as const) if (!filled(image[k])) fails.push(`the picture has no ${k}`);
    for (const k of image.own ? [] : (["author", "licence"] as const)) if (!filled(image[k])) fails.push(`the picture has no ${k}`);
    for (const k of image.own ? [] : (["sourceUrl", "licenceUrl"] as const)) if (!link(image[k])) fails.push(`the picture has no ${k}`);
    // NC forbids commercial use, ND forbids making it smaller.
    if (/\b(NC|ND)\b/i.test(image.licence ?? "")) fails.push(`the licence of the picture does not allow this: ${image.licence}`);
    const size = filled(image.file) ? sizeOf(image.file) : null;
    if (size === null) fails.push(`the picture ${image.file} is not there`);
    else if (size > PHOTO_BYTES) warnings.push(`the picture ${image.file} is ${Math.round(size / 1000)} KB`);
  }
  return { name: `${f.id}`, fails, warnings, notes: [] };
}

export function checkText(shelf: Pick<Shelf, "language" | "lexicon" | "grammar">, file: Pick<StoryFile, "id" | "factual">, level: StoryLevel, text: TextFile, lines: Readonly<Record<string, string>>, svg: string | null = null): Report {
  const fails: string[] = [];
  const warnings: string[] = [];
  const notes: string[] = [];
  const report = { name: `${file.id} ${level}`, fails, warnings, notes };
  const { language, lexicon } = shelf;
  const t: Partial<TextFile> = text;

  // Is all there?
  if (t.storyId !== file.id) fails.push(`storyId is "${t.storyId}"`);
  if (t.level !== level) fails.push(`the level is "${t.level}"`);
  if (!filled(t.title)) fails.push("no title");
  if (!strings(t.paragraphs) || !t.paragraphs.length) fails.push("no paragraphs");
  if (!strings(t.targetWords)) fails.push("no target words");
  if (!Array.isArray(t.alsoAppears)) fails.push("no alsoAppears");
  if (!Array.isArray(t.focusSpans)) fails.push("no focusSpans");
  if (!["draft", "checked", "approved"].includes(t.status ?? "")) fails.push(`no such status: "${t.status}"`);
  const focus = t.grammarFocus;
  for (const k of ["id", "name", "purpose", "example"] as const) if (!filled(focus?.[k])) fails.push(`the grammar focus has no ${k}`);
  if (!Array.isArray(t.sources) || !t.sources.every(link)) fails.push("a source is not a link");
  else if (file.factual && !t.sources.length) fails.push("no sources, but the story is about real things");
  if ((level === "A0") !== Boolean(t.scene)) fails.push("a text at A0 has a picture to tap, and no other has");
  if (fails.length) return report;
  if (text.scene) fails.push(...checkScene(shelf, text.scene, lines, svg));
  /** The names of the things have hints too. */
  const written = [...text.paragraphs, ...(text.scene?.words ?? []).map((w) => withArticle(w.article, w.word))];

  const grammar = shelf.grammar[text.grammarFocus.id];
  if (!grammar) fails.push(`the grammar "${text.grammarFocus.id}" is not explained in grammar.json`);
  else {
    if (!GRAMMAR_GROUPS.includes(grammar.group)) fails.push(`"${text.grammarFocus.id}" has no group in grammar.json: ${GRAMMAR_GROUPS.join(", ")}`);
    if (grammar.name !== text.grammarFocus.name) fails.push(`the grammar focus is called "${grammar.name}" in grammar.json`);
    if (grammar.purpose.en !== text.grammarFocus.purpose) fails.push("the purpose of the grammar focus is not the one in grammar.json");
    for (const n of [...translationsFor(language), language]) {
      for (const k of ["purpose", "explanation"] as const) if (!filled((grammar[k] as Record<string, string>)[n])) fails.push(`grammar.json has no ${k} in ${n}`);
    }
  }

  // Length.
  const limits = LIMITS[level];
  const sentences = text.paragraphs.flatMap(sentencesOf);
  const lengths = sentences.map(wordCount);
  const words = textWords(text);
  const average = words / sentences.length;
  const longest = Math.max(...lengths);
  notes.push(`${words} words in ${sentences.length} sentences: ${average.toFixed(1)} on average, at most ${longest}`);
  if (words < limits.words[0] || words > limits.words[1]) fails.push(`${words} words; ${limits.words.join(" to ")} at this level`);
  if (longest > limits.longest) fails.push(`a sentence of ${longest} words, at most ${limits.longest}: "${sentences[lengths.indexOf(longest)]}"`);
  if (average < limits.average[0] || average > limits.average[1]) warnings.push(`${average.toFixed(1)} words per sentence; ${limits.average.join(" to ")} at this level`);

  // The hints: every word has one, and none is about nothing.
  const hints = wordsOf(shelf, lines);
  const used = new Set<string>();
  for (const [key, line] of Object.entries(lines)) {
    const got = readLine(line, language);
    if (!got) fails.push(`the hint of "${key}" cannot be read: ${line}`);
    else if (got.key && !lexicon[got.key]) fails.push(`"${got.key}" is not in words.json`);
    const [form, phrase] = asKey(key).split(" @ ");
    const there = written.some((p) => placesOf(phrase ?? form!, asKey(p)).length > 0) && (!phrase || placesOf(form!, phrase).length > 0);
    if (!there) fails.push(`the hint of "${key}" is not about anything in the text`);
  }
  const all = written.flatMap((p, paragraph) => [...p.matchAll(/\p{L}+/gu)].map((m) => ({ text: m[0], start: m.index, paragraph, hint: tappedWord(hints, language, m[0], p, m.index)?.hints ?? null })));
  for (const w of all) if (w.hint) used.add(`${w.hint.lemma} (${w.hint.partOfSpeech})`);
  const bare = [...new Set(all.filter((w) => !w.hint).map((w) => w.text))];
  if (bare.length) fails.push(`no hint for: ${bare.join(", ")}`);
  // In the app a tap takes what an apostrophe or a hyphen joins.
  for (const p of written) {
    for (const m of p.matchAll(/\p{L}+(?:['’-]\p{L}+)+/gu)) if (!tappedWord(hints, language, m[0], p, m.index)) fails.push(`no hint for "${m[0]}" as one word`);
  }

  // Words above the level: not names, and not the words the text is there to teach.
  const targets = new Set(text.targetWords);
  const lemmas = new Set([...used].map((u) => u.replace(/ \(.*/, "")));
  const lost = text.targetWords.filter((w) => !lemmas.has(w));
  if (lost.length) fails.push(`target words that are not in the text: ${lost.join(", ")}`);
  if (text.targetWords.length < limits.targets[0] || text.targetWords.length > limits.targets[1]) warnings.push(`${text.targetWords.length} target words; ${limits.targets.join(" to ")} at this level`);
  const levelOf = (w: (typeof all)[number]) => {
    const key = Object.entries(lines).find(([k]) => hints[asKey(k)] === w.hint)?.[1];
    return lexicon[(key && readLine(key, language)?.key) ?? ""]?.level ?? "C2";
  };
  const counted = all.filter((w) => w.hint && !w.hint.name && !targets.has(w.hint.lemma));
  const above = counted.filter((w) => ORDER.indexOf(levelOf(w)) > Math.max(ORDER.indexOf(level), ORDER.indexOf("A1")));
  const share = 1 - above.length / counted.length;
  const hard = [...new Set(above.map((w) => w.text.toLowerCase()))].join(", ");
  const known = `${Math.round(share * 100)}% of the words are ${level === "A0" ? "A1" : level} or easier${hard ? ` (above: ${hard})` : ""}`;
  (share < KNOWN_MIN ? warnings : notes).push(known);

  // Grammar.
  const rules = RULES[language];
  const forms = FORMS_IN[language];
  const spans = text.focusSpans;
  for (const s of spans) if (text.paragraphs[s.paragraph]?.slice(s.start, s.end) !== s.text || !s.text) fails.push(`focusSpans: "${s.text}" is not at ${s.paragraph}:${s.start}-${s.end}`);
  if (!sentences.some((s) => s === text.grammarFocus.example)) fails.push(`the example is no sentence of the text: "${text.grammarFocus.example}"`);
  const least = level === "A0" ? FOCUS_MIN_A0 : FOCUS_MIN;
  if (spans.length < least) warnings.push(`${spans.length} focus forms; at least ${least} wanted`);
  else notes.push(`${spans.length} focus forms`);
  if (!rules || !forms) {
    warnings.push(`there are no grammar rules for "${language}" yet`);
    return report;
  }
  for (const w of all) {
    const { hint } = w;
    if (hint?.partOfSpeech !== "verb" || !hint.verb) continue;
    // The pronoun of a verb such as "se lever" has the hint of its verb: "il s'appelle".
    if (language === "fr" && isPronominal(LANGUAGES.fr, hint.lemma) && FR_SELF.has(w.text.toLowerCase()) && all.some((o) => o !== w && o.hint?.lemma === hint.lemma && o.paragraph === w.paragraph)) continue;
    const places = findVerbs(LANGUAGES[language], w.text, indexFor(language)).find((v) => v.lemma === hint.lemma || (language === "fr" && v.lemma === plainVerb("fr", hint.lemma)))?.places ?? [];
    const person = hint.verb.person === null ? null : hint.verb.person - 1 + (hint.verb.number === "plural" ? 3 : 0);
    if (!places.some((p) => p.form === hint.verb!.form && p.person === person)) fails.push(`"${w.text}" is not the ${hint.verb.form} of ${hint.lemma} that its hint says`);
  }
  const allowed = allowedAt(rules, level);
  const wanted = rules.focus[text.grammarFocus.id];
  const counts = new Map(wanted?.map((f) => [f, 0]));
  text.paragraphs.forEach((p, paragraph) => {
    const told: Told = (word, at) => {
      const hint = tappedWord(hints, language, word, p, at)?.hints;
      return hint ? { partOfSpeech: hint.partOfSpeech, lemma: hint.lemma, form: hint.verb?.form ?? null } : null;
    };
    for (const found of forms(p, told)) {
      const where = `"${found.text}" in "${sentencesOf(p).find((s) => s.includes(found.text)) ?? p}"`;
      if (rules.phrases.test(found.text)) continue;
      const bad = found.forms.filter((f) => !allowed.has(f));
      if (bad.length === found.forms.length) fails.push(`${bad.join(" or ")} is not for ${level}: ${where}`);
      else if (found.forms.length > 1) warnings.push(`${found.forms.join(" or ")}? ${where}`);
      if (!wanted) continue;
      const right = wanted.filter((f) => found.forms.includes(f));
      if (right.length === 1) counts.set(right[0]!, counts.get(right[0]!)! + 1);
      const marked = spans.some((s) => s.paragraph === paragraph && s.start < found.start + found.text.length && s.end > found.start);
      if (right.length > 0 !== marked) warnings.push(`${marked ? "marked as focus, but no" : "not marked as focus, but a"} ${wanted.join(" or ")}: ${where}`);
    }
  });
  if (counts.size > 1) for (const [form, n] of counts) if (n < CONTRAST_MIN) warnings.push(`${n} times ${form}; at least ${CONTRAST_MIN} wanted of each`);
  return report;
}
