// Multiple-choice flashcards: which explanation ("pista") of a word to show, and
// which explanations of other words to put next to it. Pure functions; the dialog
// is in src/home/cards.ts.
import { latestWithHints } from "./cards.ts";
import { nounForms } from "./forms.ts";
import { isLangCode } from "./languages.ts";
import { itemKey, normalForm, wordKey } from "./strength.ts";
import type { LookupRecord } from "./types.ts";

/** Explanations a word gets in the end; after that they are shown in turn. */
export const PISTAS_MAX = 3;
/** Choices on a card, the right one included, and the fewest worth asking with. */
export const OPTIONS = 5;
export const OPTIONS_MIN = 3;

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const tokens = (s: string) => fold(s).match(/[\p{L}\d]+/gu) ?? [];
/** Small words before a translation, in the languages it can be in. */
const ARTICLES = new Set("to the a an el la los las un una le les l une en et ei a".split(" "));
/** A translation or synonym as compared: "to have" and "Have." are the same. */
const meaning = (s: string) => {
  const all = tokens(s);
  return (all.filter((w) => !ARTICLES.has(w)).join(" ") || all.join(" "));
};

/** The explanations of the word of `r`, oldest place first, at most PISTAS_MAX: its
 *  own, those Claude added later, and those of other lookups with the same meaning.
 *  Those written for the reader's level replace all others as soon as there is one.
 *  `same` are all records of the same item. */
export function pistasOf(r: LookupRecord, same: readonly LookupRecord[], level: string): string[] {
  const own = pistasAt(r, same, level);
  return own.length ? own : pistasAt(r, same, null);
}

/** The explanations written for one level, or all of them for null. */
export function pistasAt(r: LookupRecord, same: readonly LookupRecord[], level: string | null): string[] {
  const bad = new Set(same.flatMap((s) => s.badPistas ?? []));
  const others = same.filter((s) => s.id !== r.id && meaning(s.translation ?? "") === meaning(r.translation ?? ""));
  const all = [r, ...others].flatMap((s) => [
    ...(level === null || s.level === level ? [s.explanation ?? ""] : []),
    ...(s.morePistas ?? []).filter((p) => level === null || s.pistaLevels?.[p] === level),
  ]);
  return [...new Set(all)].filter((p) => p && !bad.has(p)).slice(0, PISTAS_MAX);
}

/** Small words that start like a verb without belonging to it: parar, estar, entrar. */
const SMALL = new Set(("para esta este estas estos entre contra como cuando pour dans avec comme contre cette " +
    "there their them then these those than that this with from into over under when where which while about after other every").split(" "));

/** A lookup with the explanation that suits the reader's level, to show its hints. */
export function atLevel(r: LookupRecord, records: readonly LookupRecord[], level: string): LookupRecord {
  const best = pistasOf(r, records.filter((x) => itemKey(x) === itemKey(r)), level)[0];
  return best ? { ...r, explanation: best } : r;
}

/** True when an explanation contains the word itself, one of its forms or a word of
 *  its family (by the start of the word). */
export function givesAway(text: string, r: LookupRecord): boolean {
  const found = tokens(text);
  const forms = [normalForm(r.language, r.formSeen, r.partOfSpeech), r.lemma];
  if (isLangCode(r.language)) forms.push(...nounForms(r.language, r.lemma, r.partOfSpeech));
  for (const form of forms) {
    const parts = tokens(form);
    if (parts.length && ` ${found.join(" ")} `.includes(` ${parts.join(" ")} `)) return true;
  }
  const lemma = tokens(r.lemma);
  if (lemma.length !== 1 || lemma[0]!.length < 5) return false;
  const base = lemma[0]!.replace(/(?<=[aei]r)se$/, "");
  const stem = base.slice(0, Math.max(4, base.length - 2));
  return found.some((w) => w.startsWith(stem) && !SMALL.has(w));
}

/** True when an explanation of one word could also be right for the other. */
function alike(a: LookupRecord, b: LookupRecord): boolean {
  const names = (r: LookupRecord) => [r.lemma, r.formSeen, ...(r.synonyms ?? [])].map(meaning).filter(Boolean);
  if (a.translation && b.translation && meaning(a.translation) === meaning(b.translation)) return true;
  const mine = new Set(names(a));
  return names(b).some((n) => mine.has(n));
}

export interface Quiz {
  /** Shuffled; exactly one is right. */
  options: { text: string; right: boolean }[];
}

function shuffle<T>(list: T[], random: () => number): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** The question for one card, or null when there are too few other words to choose
 *  from. The word's explanations take turns, one per question asked. */
export function makeQuiz(
  r: LookupRecord,
  records: readonly LookupRecord[],
  level: string,
  random: () => number = Math.random,
): Quiz | null {
  const key = itemKey(r);
  const same = records.filter((x) => itemKey(x) === key);
  const pistas = pistasOf(r, same, level);
  if (!pistas.length) return null;
  const right = pistas[same.filter((x) => x.choice).length % pistas.length]!;

  const others = new Map<string, LookupRecord[]>();
  for (const x of records) {
    if (x.language !== r.language || wordKey(x) === wordKey(r)) continue;
    const list = others.get(wordKey(x));
    if (list) list.push(x);
    else others.set(wordKey(x), [x]);
  }
  const wrong: { text: string; near: boolean }[] = [];
  for (const list of shuffle([...others.values()], random)) {
    const x = latestWithHints(list);
    if (!x || alike(r, x)) continue;
    const texts = pistasOf(x, list.filter((y) => itemKey(y) === itemKey(x)), level).filter((t) => t !== right && !givesAway(t, r));
    const text = texts[Math.floor(random() * texts.length)];
    if (text && !wrong.some((w) => w.text === text)) wrong.push({ text, near: x.partOfSpeech === r.partOfSpeech });
  }
  // Words of the same type first: a verb among nouns would give itself away.
  wrong.sort((a, b) => Number(b.near) - Number(a.near));
  const options = [{ text: right, right: true }, ...wrong.slice(0, OPTIONS - 1).map((w) => ({ text: w.text, right: false }))];
  return options.length >= OPTIONS_MIN ? { options: shuffle(options, random) } : null;
}
