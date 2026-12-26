// The dictionary entry of a word in the word lists: one or two typical meanings of its
// dictionary form, apart from the sentence it was met in (Andreas decided this). Written by
// Claude the first time the word is opened, and kept with one of its lookups. Pure functions.
import type { SavedHint } from "./cards.ts";
import { hintDepth, hintPlan } from "./hint-plan.ts";
import type { NativeCode } from "./languages.ts";
import type { DictEntry, LookupRecord, Meaning } from "./types.ts";

export const MEANINGS_MAX = 2;

/** What an entry must have for the hints that are shown. */
export interface EntryPlan {
  /** The level its definitions are written for; null when no explanation is shown. */
  level: string | null;
  synonyms: boolean;
  /** A definition in the main language. */
  gloss: boolean;
  native: NativeCode;
}

export function entryPlan(level: string, native: NativeCode, chosen?: unknown): EntryPlan {
  const { kinds, explanation, synonyms, level: written } = hintPlan(level, chosen);
  return { level: explanation ? written : null, synonyms, gloss: kinds.includes("gloss"), native };
}

/** Under which name an entry is kept: another level or main language needs another one. */
export const entryKey = ({ level, synonyms, gloss, native }: EntryPlan): string =>
  [level ?? "translation", synonyms && "synonyms", gloss && "gloss", native].filter(Boolean).join(" ");

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** The entry kept with one of these lookups, all of one word. */
export function entryOf(same: readonly LookupRecord[], key: string): DictEntry | null {
  for (const r of same) {
    const meanings = r.entries?.[key]?.meanings;
    if (Array.isArray(meanings) && meanings.length && meanings.every((m) => isText(m?.translation))) return { meanings };
  }
  return null;
}

/** The hints of an entry, in the order chosen in the settings. The definition comes once, also
 *  when both the easy and the ordinary explanation were chosen. */
export function entryHints({ meanings }: DictEntry, level: string, native: NativeCode, chosen?: unknown): SavedHint[] {
  const hint = (kind: SavedHint["kind"], textOf: (m: Meaning) => string | undefined): SavedHint[] => {
    const list = meanings.map((m) => textOf(m) ?? "");
    if (!list.some(Boolean)) return [];
    const alike = new Set(list).size === 1; // both meanings of ser are "to be"
    return [{ kind, depth: hintDepth(kind, level), text: alike ? list[0]! : list.filter(Boolean).join("; "), ...(alike ? {} : { list }), ...(kind === "gloss" || kind === "translation" ? { native } : {}) }];
  };
  const kinds = hintPlan(level, chosen).kinds.map((k) => (k === "easy" ? "explanation" : k));
  return [...new Set(kinds)].flatMap((k) => {
    switch (k) {
      case "explanation":
        return hint("hint", (m) => m.text);
      case "gloss":
        return hint("gloss", (m) => m.gloss);
      case "synonyms":
        return hint("synonyms", (m) => (Array.isArray(m.synonyms) ? m.synonyms.join(", ") : ""));
      default:
        return hint("translation", (m) => m.translation);
    }
  });
}
