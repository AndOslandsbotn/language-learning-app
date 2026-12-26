// Multiple-choice flashcards: which card a word gets, what it shows and what there is to
// choose from. Pure functions; the dialog is in src/home/cards.ts.
import { hintsOf, latestWithHints, translationLang, type SavedHint } from "./cards.ts";
import { plainVerb } from "./conjugate.ts";
import { nounForms } from "./forms.ts";
import { isLangCode, LEVELS, type NativeCode } from "./languages.ts";
import { hintPlan } from "./hint-plan.ts";
import { itemKey, normalForm, stepOf, wordKey } from "./strength.ts";
import type { CardTexts, Gender, LookupRecord } from "./types.ts";

/** Most explanations shown in turn, of a word that has no card texts yet. */
export const PISTAS_MAX = 3;
/** Choices on a card, the right one included: words, or explanations, which take longer
 *  to read. Then the fewest worth asking with. */
export const WORD_OPTIONS = 4;
export const EXPLANATION_OPTIONS = 3;
export const OPTIONS_MIN = 3;
/** Stands for the word in a sentence. */
export const GAP = "___";

/** The level the card texts are written for: one below the reader's, since the words
 *  around a hard word should be easy (Andreas decided this). */
export function cardLevel(level: string): string {
  const at = (LEVELS as readonly string[]).indexOf(level);
  return LEVELS[Math.max(0, (at < 0 ? LEVELS.indexOf("B1") : at) - 1)]!;
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const tokens = (s: string) => fold(s).match(/[\p{L}\d]+/gu) ?? [];
/** Small words before a translation, in the languages it can be in. */
const ARTICLES = new Set("to the a an el la los las un una le les l une en et ei a".split(" "));
/** A translation or synonym as compared: "to have" and "Have." are the same. */
const meaning = (s: string) => {
  const all = tokens(s);
  return (all.filter((w) => !ARTICLES.has(w)).join(" ") || all.join(" "));
};

/** Words of a translation that say nothing about the word itself: he will announce. */
const FRAME = new Set(("i you he she it we they will would shall had has have was were been be is are am do does did not " +
    "jeg du han hun den det vi dere de skal vil ville har hadde er var ble blir ikke " +
    "yo tu ella nosotros vosotros ellos ellas usted ustedes se me te nos os ha han he hemos habia no " +
    "je j il elle on nous vous ils elles ai as a avons avez ont est sont etait s m t ne pas").split(" "));

/** A text in the main language with the translation in it blanked: it is a hint, and the
 *  translation comes after it. Claude is told to leave it out; this is for when it doesn't. */
export function hideAnswer(text: string, translation: string): string {
  const words = [...text.matchAll(/[\p{L}\p{M}\d]+/gu)].map((m) => ({ at: m.index, end: m.index + m[0].length, word: fold(m[0]) }));
  const hidden = new Set<number>();
  for (const one of translation.split(/[\/,;()]/)) {
    const answer = tokens(one).filter((w) => !ARTICLES.has(w) && !FRAME.has(w));
    if (!answer.length) continue;
    const like = (word: string, w: string) => {
      if (word === w) return true;
      if (w.length >= 6) return word.startsWith(w.slice(0, w.length - (w.length < 8 ? 1 : 2)));
      if (w.length >= 4) return word.startsWith(w) && word.length <= w.length + 2;
      // Very short words only with an ending: ost, osten; eat, eats.
      return w.length === 3 && word.startsWith(w) && /^(e?s|e[nrt]|ene|ing)$/.test(word.slice(3));
    };
    // Small words between don't matter: "make the most of" for "to make most of".
    const text = [...words.keys()].filter((i) => !ARTICLES.has(words[i]!.word));
    for (let i = 0; i + answer.length <= text.length; i++) {
      if (answer.every((w, k) => like(words[text[i + k]!]!.word, w))) answer.forEach((_, k) => hidden.add(text[i + k]!));
    }
  }
  return [...hidden].sort((a, b) => b - a).reduce((s, i) => s.slice(0, words[i]!.at) + GAP + s.slice(words[i]!.end), text);
}

/** Where card texts hold an explanation in a main language, for flashcards at A1. */
export const glossKey = (native: NativeCode): string => `gloss-${native}`;

/** The explanation of the word of `r` in this main language: its own, or one of another
 *  lookup with the same meaning, or one written for the flashcards. */
export function glossOf(r: LookupRecord, same: readonly LookupRecord[], native: NativeCode): string {
  const bad = badOf(same);
  const others = same.filter((s) => s.id !== r.id && meaning(s.translation ?? "") === meaning(r.translation ?? ""));
  // `r` may be older than `same`: a round goes on while its texts are being written.
  const own = same.filter((s) => s.id === r.id);
  const all = [...(own.length ? own : [r]), ...others].flatMap((s) => [translationLang(s) === native ? s.gloss : "", s.cardTexts?.[glossKey(native)]?.explanation]);
  return all.find((g) => g && !bad.has(g)) ?? "";
}

/** The explanations of the word of `r`, oldest place first, at most PISTAS_MAX: its
 *  own, those added later, and those of other lookups with the same meaning.
 *  Those written for the reader's level replace all others as soon as there is one.
 *  `same` are all records of the same item. */
export function pistasOf(r: LookupRecord, same: readonly LookupRecord[], level: string): string[] {
  const own = pistasAt(r, same, level);
  return own.length ? own : pistasAt(r, same, null);
}

const ENGLISH = new Set("the of is are and you with it they my very not now there this that have your we for many".split(" "));
/** Those that are also words of a language near English: "is for barn" is Norwegian. */
const NOT_ONLY_ENGLISH = new Set("is for not are of have".split(" "));

/** True when a text for a learner of another language is in English, as Claude wrote them
 *  for A1 in version 0.19. Two common English words that the other languages don't have. */
export function inEnglish(text: string, language: string): boolean {
  const near = ["sv", "nb", "de"].includes(language);
  return language !== "en" && new Set(tokens(text).filter((w) => ENGLISH.has(w) && !(near && NOT_ONLY_ENGLISH.has(w)))).size > 1;
}

/** The explanations written for one level, or all of them for null. */
export function pistasAt(r: LookupRecord, same: readonly LookupRecord[], level: string | null): string[] {
  const bad = new Set(same.flatMap((s) => s.badPistas ?? []));
  const others = same.filter((s) => s.id !== r.id && meaning(s.translation ?? "") === meaning(r.translation ?? ""));
  const all = [r, ...others].flatMap((s) => [
    ...(level === null || s.level === level ? [s.explanation ?? ""] : []),
    ...(s.morePistas ?? []).filter((p) => level === null || s.pistaLevels?.[p] === level),
  ]);
  return [...new Set(all)].filter((p) => p && !bad.has(p) && !inEnglish(p, r.language)).slice(0, PISTAS_MAX);
}

/** Small words that start like a verb without belonging to it: parar, estar, entrar. */
const SMALL = new Set(("para esta este estas estos entre contra como cuando pour dans avec comme contre cette " +
    "there their them then these those than that this with from into over under when where which while about after other every " +
    "questo questa questi queste quando dove sotto sopra dopo prima fuori dentro altro altra molto tutto " +
    "under efter eller innan mellan över detta dessa denna varje någon något några alltid annan andra " +
    "etter mellom denne dette disse hver noen alltid annen andre " +
    "unter nach eine einen einem einer eines diese dieser dieses jeder jede alles etwas immer wenn aber oder zwischen andere anderen").split(" "));

/** The hints to show of a saved lookup: those of the reader's level or chosen in the settings,
 *  as far as it has them, or else all it has. */
export function savedHints(r: LookupRecord, records: readonly LookupRecord[], level: string, chosen?: unknown): SavedHint[] {
  const plan = hintPlan(level, chosen);
  const same = records.filter((x) => itemKey(x) === itemKey(r));
  const { easy: _, gloss: __, explanation, ...rest } = r;
  // Without an easy explanation of its own, the easy line of a harder one.
  const easyOnly = plan.explanation && !plan.easyLine;
  const best = (easyOnly ? pistasAt(r, same, plan.level)[0] ?? r.easy : undefined) ?? pistasOf(r, same, plan.level)[0] ?? explanation;
  // The easy line belongs to its explanation.
  const easy = same.find((x) => x.explanation === best && x.easy)?.easy;
  const gloss = glossOf(r, same, translationLang(r));
  const have = { ...rest, ...(best ? { explanation: best } : {}), ...(easy ? { easy } : {}), ...(gloss ? { gloss } : {}) };
  const hints = hintsOf(have, level, plan.kinds);
  return hints.length ? hints : hintsOf(have, level);
}

/** True when an explanation contains the word itself, one of its forms or a word of
 *  its family (by the start of the word). */
export function givesAway(text: string, r: Pick<LookupRecord, "language" | "formSeen" | "lemma" | "partOfSpeech"> & { gender?: Gender | null }): boolean {
  const found = tokens(text);
  const forms = [normalForm(r.language, r.formSeen, r.partOfSpeech), r.lemma];
  if (isLangCode(r.language)) forms.push(...nounForms(r.language, r.lemma, r.partOfSpeech, r.gender ?? null));
  for (const form of forms) {
    const parts = tokens(form);
    if (parts.length && ` ${found.join(" ")} `.includes(` ${parts.join(" ")} `)) return true;
  }
  const lemma = tokens(isLangCode(r.language) ? plainVerb(r.language, r.lemma) : r.lemma);
  if (lemma.length !== 1 || lemma[0]!.length < 5) return false;
  const base = lemma[0]!.replace(/(?<=[aei]r)se$/, "");
  const stem = base.slice(0, Math.max(4, base.length - 2));
  return found.some((w) => w.startsWith(stem) && !SMALL.has(w));
}

/** The word as a card writes it: without the capital of a sentence's first word. */
export function wordShown(r: LookupRecord): string {
  const form = normalForm(r.language, r.formSeen, r.partOfSpeech);
  return /^\p{Lu}/u.test(r.lemma) ? form.charAt(0).toUpperCase() + form.slice(1) : form;
}

const badOf = (same: readonly LookupRecord[]) => new Set(same.flatMap((s) => s.badPistas ?? []));
const parts = (t: CardTexts) => [t.explanation, t.synonyms.join(", "), t.gap];

/** The card texts for the meaning of `r`: its own, or those of another lookup of the item. */
function textsOf(r: LookupRecord, same: readonly LookupRecord[], level: string): { texts: CardTexts; form: string } | null {
  const own = same.filter((s) => s.id === r.id);
  const others = same.filter((s) => s.id !== r.id && meaning(s.translation ?? "") === meaning(r.translation ?? ""));
  for (const s of [...own, ...others]) {
    const texts = s.cardTexts?.[cardLevel(level)];
    if (texts && !inEnglish(`${texts.explanation} ${texts.gap}`, r.language)) return { texts, form: wordShown(s) };
  }
  return null;
}

/** True when Claude should write card texts for the word: it has none for this level, or
 *  the user marked one of them as bad. At A1 the text is in the main language, and a
 *  lookup made at A1 has one already. */
export function needsTexts(r: LookupRecord, same: readonly LookupRecord[], level: string, native: NativeCode = "en"): boolean {
  if (level === "A1") return !glossOf(r, same, native);
  const have = textsOf(r, same, level);
  const bad = badOf(same);
  return !have || parts(have.texts).some((p) => bad.has(p));
}

/** What the cards of a word can show, the easiest there is. An empty text is missing. */
interface Faces {
  explanations: string[];
  synonyms: string[];
  gap: string;
  /** The word as it fits the gap. */
  form: string;
  /** True for card texts, false for the hints of the lookup. */
  easy: boolean;
}

function facesOf(r: LookupRecord, same: readonly LookupRecord[], level: string): Faces {
  const bad = badOf(same);
  const have = textsOf(r, same, level);
  const old = pistasOf(r, same, level);
  const usable = (words: string[]) => (bad.has(words.join(", ")) ? [] : words);
  if (!have) {
    const synonyms = usable((r.synonyms ?? []).filter((s) => !givesAway(s, r)).slice(0, 2));
    return { explanations: old, synonyms, gap: "", form: wordShown(r), easy: false };
  }
  const { explanation, synonyms, gap } = have.texts;
  return {
    explanations: bad.has(explanation) ? old : [explanation],
    synonyms: usable(synonyms),
    gap: bad.has(gap) ? "" : gap,
    form: have.form,
    easy: true,
  };
}

/** A lookup with its easiest explanation and synonyms, for a card without choices. */
export function easiest(r: LookupRecord, records: readonly LookupRecord[], level: string, native: NativeCode = "en"): LookupRecord {
  const same = records.filter((x) => itemKey(x) === itemKey(r));
  const f = facesOf(r, same, level);
  const { easy: _, gloss: own, ...rest } = r; // the card's own explanation is easy already
  const gloss = level === "A1" ? glossOf(r, same, native) : f.explanations.length ? "" : own;
  if (gloss) return { ...rest, explanation: "", synonyms: [], gloss };
  return { ...rest, explanation: f.explanations[0] ?? r.explanation, synonyms: f.synonyms.length ? f.synonyms : r.synonyms };
}

/** True when a text about one word could also be right for the other. Each has all its lookups. */
function alike(a: readonly LookupRecord[], b: readonly LookupRecord[]): boolean {
  const translations = (list: readonly LookupRecord[]) => list.flatMap((r) => (r.translation ? meaning(r.translation) : []));
  const names = (list: readonly LookupRecord[]) =>
    list
      .flatMap((r) => [r.lemma, r.formSeen, ...(r.synonyms ?? []), ...Object.values(r.cardTexts ?? {}).flatMap((t) => t.synonyms)])
      .map(meaning)
      .filter(Boolean);
  const shared = (x: string[], y: string[]) => y.some((v) => x.includes(v));
  return shared(translations(a), translations(b)) || shared(names(a), names(b));
}

/** What a card shows and asks for: synonyms, a sentence with a gap or an explanation with
 *  words to choose from; or the word, with explanations to choose from. */
export type CardKind = "synonyms" | "gap" | "word" | "explanation";

export interface Quiz {
  kind: CardKind;
  /** What the card shows. */
  shown: string;
  /** The text about the word, which the user can mark as bad. */
  text: string;
  /** The word asked for. */
  word: string;
  /** The main language, when the explanations are in it. */
  native?: NativeCode;
  /** Shuffled; exactly one is right. */
  options: { text: string; right: boolean }[];
}

export function shuffle<T>(list: T[], random: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** How little a wrong choice stands out next to the right one: by its type first, then by
 *  its gender, number, tense and person. */
function likeness(x: LookupRecord, r: LookupRecord): number {
  if (x.partOfSpeech !== r.partOfSpeech) return 0;
  const plural = (w: LookupRecord) => /[sx]$/.test(wordShown(w));
  const same = r.verb
    ? [x.verb?.form === r.verb.form, x.verb?.person === r.verb.person, x.verb?.number === r.verb.number]
    : [x.gender === r.gender, plural(x) === plural(r)];
  return 4 + same.filter(Boolean).length;
}

/** The question for one card, or null when there are too few other words to choose from.
 *  The fewer points, the easier (Andreas chose these steps): below 0 synonyms, from 0 a
 *  sentence with a gap, and from 3 the word itself with explanations. Without the text
 *  for the first two, the card shows the explanation. At A1 it is always the word, with
 *  explanations in the main language (Andreas decided this): null while the word has one but
 *  too few others do, and the easy cards above while it has none. */
export function makeQuiz(
  r: LookupRecord,
  points: number,
  records: readonly LookupRecord[],
  level: string,
  random: () => number = Math.random,
  native: NativeCode = "en",
): Quiz | null {
  const key = itemKey(r);
  const same = records.filter((x) => itemKey(x) === key);
  const faces = facesOf(r, same, level);
  const gloss = level === "A1" ? glossOf(r, same, native) : "";
  // Several explanations take turns, one per question asked.
  const explanation = faces.explanations[same.filter((x) => x.choice).length % (faces.explanations.length || 1)] ?? "";
  const step = stepOf(points);
  const synonyms = faces.synonyms.join(", ");
  const [kind, text]: [CardKind, string] = gloss ? ["explanation", gloss] :
    step === 0 && synonyms ? ["synonyms", synonyms] : step === 1 && faces.gap ? ["gap", faces.gap] : [step < 2 ? "word" : "explanation", explanation];
  if (!text) return null;
  const word = kind === "gap" ? faces.form : wordShown(r);
  const right = kind === "explanation" ? text : word;

  const others = new Map<string, LookupRecord[]>();
  for (const x of records) {
    if (x.language !== r.language || wordKey(x) === wordKey(r)) continue;
    const list = others.get(wordKey(x));
    if (list) list.push(x);
    else others.set(wordKey(x), [x]);
  }
  const wrong: { text: string; near: number }[] = [];
  for (const list of shuffle([...others.values()], random)) {
    const x = latestWithHints(list);
    if (!x || alike(same, list)) continue;
    let choice: string | undefined;
    let near = likeness(x, r);
    if (gloss) {
      choice = glossOf(x, list.filter((y) => itemKey(y) === itemKey(x)), native);
    } else if (kind === "explanation") {
      const f = facesOf(x, list.filter((y) => itemKey(y) === itemKey(x)), level);
      const texts = f.explanations.filter((t) => !givesAway(t, r));
      choice = texts[Math.floor(random() * texts.length)];
      // Of the same sort: a short, easy text among long ones would stand out.
      near = (near ? 2 : 0) + Number(f.easy === faces.easy);
    } else if (!givesAway(text, x)) {
      choice = wordShown(x);
    }
    if (choice && choice !== right && !wrong.some((w) => w.text === choice)) wrong.push({ text: choice, near });
  }
  wrong.sort((a, b) => b.near - a.near);
  const count = kind === "explanation" ? EXPLANATION_OPTIONS : WORD_OPTIONS;
  const options = [{ text: right, right: true }, ...wrong.slice(0, count - 1).map((w) => ({ text: w.text, right: false }))];
  if (options.length < OPTIONS_MIN) return null;
  return { ...(gloss ? { native } : {}), kind, shown: kind === "explanation" ? r.formSeen : text, text, word, options: shuffle(options, random) };
}
