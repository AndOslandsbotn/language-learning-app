// Computes the word list from lookup records. Pure functions: easy to test.
import { ITEMS } from "./avatar.ts";
import { knownFromReading } from "./reading.ts";
import { formsOf, track, wordKey, type Item, type Reading } from "./strength.ts";
import type { Gender, KnownBatch, LookupRecord, PartOfSpeech } from "./types.ts";

export type WordStatus = "new" | "learning" | "known";

/** The groups of the word list, in the order shown. */
export const WORD_GROUPS = ["verb", "noun", "adjective", "adverb", "phrase", "other"] as const;
export type WordGroup = (typeof WORD_GROUPS)[number];

export interface WordEntry {
  lemma: string;
  language: string;
  partOfSpeech: PartOfSpeech;
  /** From the latest lookup; null for words that are not nouns. */
  gender: Gender | null;
  firstSeen: string;
  /** Times looked up; "I know it" and flashcards do not count. */
  lookups: number;
  /** What is tracked under this word: one item, or one per verb form. */
  items: Item[];
  /** Average of the items (src/shared/strength.ts). */
  points: number;
  status: WordStatus;
}

/** Below this an unknown word counts as new. */
const NEW_BELOW = 1;

/** A word is known when all its items are, and new when all of them are weak. */
export function statusOf(items: Pick<Item, "points" | "known">[]): WordStatus {
  if (items.length && items.every((i) => i.known)) return "known";
  return items.every((i) => !i.known && i.points < NEW_BELOW) ? "new" : "learning";
}

/** True for a real lookup: not "I know it", and not a flashcard. */
export const isLookup = (r: LookupRecord) => r.hintsShown > 0 && !r.card;

export function wordList(records: LookupRecord[], reading?: Reading, marked?: readonly KnownBatch[]): WordEntry[] {
  const byKey = new Map<string, WordEntry>();
  const sorted = [...records].sort((a, b) => a.at.localeCompare(b.at));
  for (const r of sorted) {
    const key = wordKey(r);
    let e = byKey.get(key);
    if (!e) {
      e = {
        lemma: r.lemma,
        language: r.language,
        partOfSpeech: r.partOfSpeech,
        gender: null,
        firstSeen: r.at,
        lookups: 0,
        items: [],
        points: 0,
        status: "new",
      };
      byKey.set(key, e);
    }
    if (isLookup(r)) e.lookups++;
    e.gender = r.gender ?? e.gender;
  }
  for (const item of track(records, reading, marked).values()) byKey.get(item.word)!.items.push(item);
  const list = [...byKey.values()];
  for (const e of list) {
    e.status = statusOf(e.items);
    e.points = e.items.reduce((sum, i) => sum + i.points, 0) / e.items.length;
  }
  return list.sort((a, b) => b.lookups - a.lookups || a.lemma.localeCompare(b.lemma));
}

/** The words by type, without empty groups. Pronouns, prepositions and other small
 *  words are together under "other". */
export function groupWords(words: readonly WordEntry[]): { group: WordGroup; words: WordEntry[] }[] {
  const groupOf = (w: WordEntry) => WORD_GROUPS.find((g) => g === w.partOfSpeech) ?? "other";
  return WORD_GROUPS.map((group) => ({ group, words: words.filter((w) => groupOf(w) === group) })).filter(
    (g) => g.words.length,
  );
}

/** Three numbers, each a part of the one before. */
export interface VocabularyParts {
  /** The different words read: in a checked paragraph, marked as known, or looked up. */
  read: number;
  /** Those with 10 points: the size of the vocabulary. */
  size: number;
  /** Those of them that needed a hint once: learned with WordRaven. */
  learned: number;
}

/** The dictionary word of a form (lemmaOf in lemmas.ts, which is too big for pages). */
export type LemmaOf = (language: string, form: string) => string;

/** How many words of one language the user has read, knows and learned with WordRaven. `known` are
 *  those marked as known without a lookup, `reading` those of the checked paragraphs. All forms of
 *  a word count as one, and one known form is enough: casa and casas, voy and fui. A form that was
 *  looked up counts by its own points only. */
export function vocabularyParts(items: Iterable<Item>, known: readonly KnownBatch[], language: string, reading: Reading, lemmaOf: LemmaOf): VocabularyParts {
  const lemmas = (forms: Iterable<string>) => [...forms].map((f) => lemmaOf(language, f));
  const marked = known.filter((b) => b.language === language).flatMap((b) => b.forms);
  // The words never looked up, by form. The others go by the word that was looked up: fui was ir.
  const met = new Set([...marked, ...(reading.get(language)?.keys() ?? [])]);
  const unaided = new Set([...marked, ...knownFromReading(reading, language)]);
  const looked = new Set<string>();
  const learned = new Set<string>();
  for (const i of items) {
    if (i.language !== language) continue;
    const lemma = lemmaOf(language, i.lemma);
    looked.add(lemma);
    if (i.known) learned.add(lemma);
    for (const f of formsOf(i)) for (const set of [met, unaided]) set.delete(f);
  }
  const and = (some: Set<string>, forms: Set<string>) => new Set([...some, ...lemmas(forms)]).size;
  return { read: and(looked, met), size: and(learned, unaided), learned: learned.size };
}

/** The next number of words to reach: that of the raven's next item, and every 1,000 after the last. */
export const nextMilestone = (size: number): number => ITEMS.find((i) => i.words > size)?.words ?? (Math.floor(size / 1000) + 1) * 1000;

/** The items that became known since a moment, and still are. */
export const learnedSince = (items: Iterable<Item>, since: string): Item[] =>
  [...items].filter((i) => i.knownSince !== null && i.knownSince >= since);

/** The words that don't stick: looked up at least three times and not known yet. */
export function stickyWords(words: WordEntry[], max = 5): WordEntry[] {
  return words
    .filter((w) => w.lookups >= 3 && w.status !== "known")
    .sort((a, b) => b.lookups - a.lookups || a.lemma.localeCompare(b.lemma))
    .slice(0, max);
}
