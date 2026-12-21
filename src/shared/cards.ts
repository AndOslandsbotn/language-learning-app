// The hints saved with each lookup, shown again on the home page and as
// flashcards. Pure functions; the dialog is in src/home/cards.ts.
import { dayOf, itemKey, wordKey, type Item } from "./strength.ts";
import { isNativeCode, type NativeCode } from "./languages.ts";
import type { HintDepth, HintResult, LookupRecord } from "./types.ts";
import type { WordEntry } from "./words.ts";

/** One hint of a saved lookup, in the order of the popup. */
export interface SavedHint {
  kind: "hint" | "synonyms" | "translation";
  /** What seeing it counts as, on a flashcard. */
  depth: HintDepth;
  text: string;
  /** The language of a translation. */
  native?: NativeCode;
}

/** The language a lookup was translated into: English before there was a choice. */
export const translationLang = (r: LookupRecord): NativeCode => (isNativeCode(r.native) ? r.native : "en");

export function hintsOf(r: LookupRecord): SavedHint[] {
  const all: SavedHint[] = [
    { kind: "hint", depth: 1, text: r.explanation ?? "" },
    { kind: "synonyms", depth: 2, text: (r.synonyms ?? []).join(", ") },
    { kind: "translation", depth: 3, text: r.translation ?? "", native: translationLang(r) },
  ];
  return all.filter((h) => h.text);
}

/** The latest of these lookups with an explanation, or else with a translation. */
export function latestWithHints(records: readonly LookupRecord[]): LookupRecord | null {
  const latest = (list: LookupRecord[]) => list.reduce<LookupRecord | null>((a, b) => (a && a.at > b.at ? a : b), null);
  return latest(records.filter((r) => r.explanation)) ?? latest(records.filter((r) => r.translation));
}

/** The saved lookup to show for a word of the word list. */
export const savedFor = (word: WordEntry, records: readonly LookupRecord[]): LookupRecord | null =>
  latestWithHints(records.filter((r) => wordKey(r) === wordKey(word)));

/** Most cards in one round. */
export const DECK_MAX = 20;

/** A flashcard per item of these words that is not known yet: a verb gives one card
 *  for each form being learned. Items without saved hints have nothing to show. A long
 *  list gives its weakest items, first those not yet met today: a second result on the
 *  same day hardly counts. */
export function makeDeck(
  words: readonly WordEntry[],
  records: readonly LookupRecord[],
  now: Date,
  random: () => number = Math.random,
): LookupRecord[] {
  const today = dayOf(now);
  const items: Item[] = words
    .flatMap((w) => w.items)
    .filter((i) => !i.known)
    .sort((a, b) => Number(a.day === today) - Number(b.day === today) || a.strength - b.strength);
  const deck = items
    .map((i) => latestWithHints(records.filter((r) => itemKey(r) === i.key)))
    .filter((r) => r !== null)
    .slice(0, DECK_MAX);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

/** The key of a reply in the hint cache: a fingerprint, so that the sentence it is
 *  made from is not stored. */
export async function hintKey(text: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A lookup as stored before data version 6, with the sentence it was made in. */
export type OldLookup = LookupRecord & { sentence?: string };

/** A lookup without the sentence. */
export function withoutSentence({ sentence: _, ...rest }: OldLookup): LookupRecord {
  return rest;
}

/** Copies hints from the reply cache into lookups made before they were saved with
 *  the lookup. Returns the lookups that changed. The keys of that older cache were
 *  [model, level, language, word, sentence]. */
export function fillHints(records: readonly OldLookup[], cache: Record<string, HintResult>): OldLookup[] {
  const byWord = new Map(Object.entries(cache).map(([k, v]) => [k.split("\u0000").slice(2).join("\u0000"), v]));
  return records.flatMap((r) => {
    const hit = byWord.get([r.language, r.formSeen.toLowerCase(), r.sentence].join("\u0000"));
    if (!hit || r.explanation || r.hintsShown === 0 || hit.lemma !== r.lemma) return [];
    return [{ ...r, explanation: hit.hint1, synonyms: hit.hint2, translation: r.translation ?? hit.hint3 }];
  });
}
