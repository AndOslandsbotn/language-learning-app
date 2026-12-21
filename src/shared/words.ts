// Computes the word list from lookup records. Pure functions: easy to test.
import { track, wordKey, type Item } from "./strength.ts";
import type { Gender, HintDepth, KnownBatch, LookupRecord, PartOfSpeech } from "./types.ts";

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
  depths: HintDepth[]; // oldest first
  /** What is tracked under this word: one item, or one per verb form. */
  items: Item[];
  /** Average of the items, 0 to 100. */
  strength: number;
  status: WordStatus;
}

/** Below this an unknown word counts as new. */
const NEW_BELOW = 25;

/** A word is known when all its items are, and new when all of them are weak. */
export function statusOf(items: Pick<Item, "strength" | "known">[]): WordStatus {
  if (items.length && items.every((i) => i.known)) return "known";
  return items.every((i) => !i.known && i.strength < NEW_BELOW) ? "new" : "learning";
}

/** True for a real lookup: not "I know it", and not a flashcard. */
export const isLookup = (r: LookupRecord) => r.hintsShown > 0 && !r.card;

export function wordList(records: LookupRecord[]): WordEntry[] {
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
        depths: [],
        items: [],
        strength: 0,
        status: "new",
      };
      byKey.set(key, e);
    }
    if (isLookup(r)) e.lookups++;
    e.gender = r.gender ?? e.gender;
    e.depths.push(r.hintsShown);
  }
  for (const item of track(records).values()) byKey.get(item.word)!.items.push(item);
  const list = [...byKey.values()];
  for (const e of list) {
    e.status = statusOf(e.items);
    e.strength = e.items.reduce((sum, i) => sum + i.strength, 0) / e.items.length;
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

/** How many words the user knows in one language: those learned with Ainos, and
 *  those marked as known in bulk, counted as written. A word marked in bulk and
 *  looked up later counts by its strength only. */
export function vocabularySize(items: Iterable<Item>, known: readonly KnownBatch[], language: string): number {
  const bulk = new Set(known.filter((b) => b.language === language).flatMap((b) => b.forms));
  let count = 0;
  for (const i of items) {
    if (i.language !== language) continue;
    if (i.known) count++;
    for (const f of i.forms) bulk.delete(f);
  }
  return count + bulk.size;
}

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
