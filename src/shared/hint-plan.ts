// Which hints a reader gets, in which order, and what each costs. Pure functions, used by the
// prompt, the background, the popup and the home page.
import type { HintDepth } from "./types.ts";

/** What a hint can be. easy and explanation are in the language learned, gloss is an
 *  explanation in the main language. */
export const HINT_KINDS = ["easy", "explanation", "synonyms", "gloss", "translation"] as const;
export type HintKind = (typeof HINT_KINDS)[number];
export const HINTS_MAX = 3;

const beginner = (level: string) => level === "A1" || level === "A2";

/** The kinds to choose from at a level. For a beginner every explanation is an easy one. */
export const kindsAt = (level: string): HintKind[] => HINT_KINDS.filter((k) => k !== "explanation" || !beginner(level));

/** The hints that go with a level when the user chose none (Andreas decided these). */
export const usualHints = (level: string): HintKind[] =>
  level === "A1" ? ["translation"] : level === "A2" ? ["easy", "translation"] : ["explanation", "synonyms", "translation"];

/** The menu of 0.36 saved a name. */
const OLD_SETS: Record<string, HintKind[]> = { translation: usualHints("A1"), easy: usualHints("A2"), full: usualHints("B1") };

/** Hints as chosen in the settings, made fit for a level: known kinds, each once, without
 *  gaps. The usual ones when nothing is left. */
export function cleanHints(chosen: unknown, level: string): HintKind[] {
  const list: unknown[] = Array.isArray(chosen) ? chosen : typeof chosen === "string" && Object.hasOwn(OLD_SETS, chosen) ? OLD_SETS[chosen]! : [];
  const known = list
    .map((k) => (k === "explanation" && beginner(level) ? "easy" : k))
    .filter((k): k is HintKind => (HINT_KINDS as readonly unknown[]).includes(k));
  const out = [...new Set(known)].slice(0, HINTS_MAX);
  return out.length ? out : usualHints(level);
}

/** True when these are the hints that go with the level: then nothing is saved, and they
 *  change with the level. */
export const isUsual = (hints: readonly HintKind[], level: string): boolean => hints.join() === usualHints(level).join();

export interface HintPlan {
  /** The hints in the order they are shown. */
  kinds: HintKind[];
  /** What to ask Claude for besides the translation, which every lookup has. */
  explanation: boolean;
  synonyms: boolean;
  /** An explanation in the main language: also at A1 when it is no hint, for the flashcards. */
  gloss: boolean;
  /** An easy line: above an explanation, which has more depth from B1 up, or a hint itself. */
  easyLine: boolean;
  /** The level the explanation is written for. */
  level: string;
}

/** The hints at this level; `chosen` are those from the settings, if any. */
export function hintPlan(level: string, chosen?: unknown): HintPlan {
  const kinds = cleanHints(chosen, level);
  const own = kinds.includes("explanation");
  return {
    kinds,
    explanation: own || kinds.includes("easy"),
    synonyms: kinds.includes("synonyms"),
    gloss: level === "A1" || kinds.includes("gloss"),
    easyLine: own,
    level: own || beginner(level) ? level : "A2",
  };
}

/** The same for plans that ask Claude for the same texts, in whatever order they are shown. */
export const askedFor = ({ explanation, synonyms, gloss, easyLine, level }: HintPlan): string =>
  [explanation && level, synonyms && "synonyms", gloss && "gloss", easyLine && "easy"].filter(Boolean).join(" ");

/** What a hint counts as. A translation costs by the level, whatever the user chose: least
 *  at A1, where nobody can do without it, and most from B1 up (Andreas decided this). */
export function hintDepth(kind: "hint" | "gloss" | "synonyms" | "translation", level: string): HintDepth {
  const most = level === "A1" ? 1 : level === "A2" ? 2 : 3;
  return kind === "translation" ? most : kind === "synonyms" ? (Math.min(2, most) as HintDepth) : 1;
}
