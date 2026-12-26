// The hints saved with each lookup, shown again on the home page and as
// flashcards. Pure functions; the dialog is in src/home/cards.ts.
import { dayOf, itemKey, wordKey, type Item } from "./strength.ts";
import { isNativeCode, type NativeCode } from "./languages.ts";
import { hintDepth, type HintKind } from "./hint-plan.ts";
import type { HintDepth, HintResult, LookupRecord } from "./types.ts";
import type { WordEntry } from "./words.ts";

/** One hint of a saved lookup, in the order of the popup. */
export interface SavedHint {
  kind: "hint" | "gloss" | "synonyms" | "translation";
  /** What seeing it counts as, on a flashcard. */
  depth: HintDepth;
  text: string;
  /** For an entry with several meanings: the text of each, "" where it has none. */
  list?: string[];
  /** The easy line above an explanation. */
  easy?: string;
  /** The language of a translation or an explanation in the main language (gloss). */
  native?: NativeCode;
}

/** The language a lookup was translated into: English before there was a choice. */
export const translationLang = (r: Pick<LookupRecord, "native">): NativeCode => (isNativeCode(r.native) ? r.native : "en");

/** The hints of a lookup in the order they are shown, and what each counts as for a reader
 *  at `level`. `kinds` are the hints to show (hintPlan); without it, all there are: for
 *  flashcards, whose explanation in the main language (`gloss`) comes from `easiest`. */
export function hintsOf(
  r: Pick<LookupRecord, "explanation" | "easy" | "gloss" | "synonyms" | "translation" | "native">,
  level: string,
  kinds?: readonly HintKind[],
): SavedHint[] {
  const native = translationLang(r);
  // An easy line stands above the explanation, unless it is a hint itself.
  const apart = kinds?.includes("easy") && kinds.includes("explanation");
  const step = (kind: HintKind): Omit<SavedHint, "depth"> => {
    switch (kind) {
      case "easy":
        return { kind: "hint", text: (apart ? r.easy : r.explanation) ?? "" };
      case "explanation":
        return { kind: "hint", text: r.explanation ?? "", ...(r.easy && !apart ? { easy: r.easy } : {}) };
      case "gloss":
        return { kind, text: r.gloss ?? "", native };
      case "synonyms":
        return { kind, text: (r.synonyms ?? []).join(", ") };
      case "translation":
        return { kind, text: r.translation ?? "", native };
    }
  };
  return (kinds ?? (["explanation", "gloss", "synonyms", "translation"] as const))
    .map(step)
    .filter((h) => h.text)
    .map((h) => ({ ...h, depth: hintDepth(h.kind, level) }));
}

/** The latest of these lookups with an explanation (in either language), or else with a translation. */
export function latestWithHints(records: readonly LookupRecord[]): LookupRecord | null {
  const latest = (list: LookupRecord[]) => list.reduce<LookupRecord | null>((a, b) => (a && a.at > b.at ? a : b), null);
  return latest(records.filter((r) => r.explanation || r.gloss)) ?? latest(records.filter((r) => r.translation));
}

/** The saved lookup to show for a word of the word list. */
export const savedFor = (word: Pick<WordEntry, "language" | "lemma" | "partOfSpeech">, records: readonly LookupRecord[]): LookupRecord | null =>
  latestWithHints(records.filter((r) => wordKey(r) === wordKey(word)));

/** A card of a round: the saved lookup of the word, and the points it has now. */
export interface Card {
  lookup: LookupRecord;
  points: number;
  /** A known word that has not been met for a while (CHECKS in strength.ts). */
  old?: true;
}

/** Most cards in one round, and how many of them can be old words (Andreas chose this). */
export const DECK_MAX = 20;
export const OLD_MAX = 5;

/** A flashcard per item of these words that is not known yet: a verb gives one card
 *  for each form being learned. Items without saved hints have nothing to show. A long
 *  list gives its weakest items, first those not yet met today: a second result on the
 *  same day hardly counts. From the words in `old` come those that are due for a check, the
 *  longest overdue first. */
export function makeDeck(
  words: readonly WordEntry[],
  records: readonly LookupRecord[],
  now: Date,
  random: () => number = Math.random,
  old: readonly WordEntry[] = [],
): Card[] {
  const today = dayOf(now);
  const card = (i: Item): { lookup: LookupRecord; points: number }[] => {
    const lookup = latestWithHints(records.filter((r) => itemKey(r) === i.key));
    return lookup ? [{ lookup, points: i.points }] : [];
  };
  const due = old
    .flatMap((w) => w.items)
    .filter((i) => i.check !== null && i.check <= today)
    .sort((a, b) => a.check!.localeCompare(b.check!))
    .flatMap(card)
    .slice(0, OLD_MAX)
    .map((c): Card => ({ ...c, old: true }));
  const items: Item[] = words
    .flatMap((w) => w.items)
    .filter((i) => !i.known)
    .sort((a, b) => Number(a.day === today) - Number(b.day === today) || a.points - b.points);
  const deck: Card[] = [...items.flatMap(card).slice(0, DECK_MAX - due.length), ...due];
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
    return [{ ...r, explanation: hit.hint1, ...(hit.easy ? { easy: hit.easy } : {}), synonyms: hit.hint2, translation: r.translation ?? hit.hint3 }];
  });
}
