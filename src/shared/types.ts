// Data shapes shared by every part of the extension.
// One LookupRecord is stored per lookup; word lists, verb overviews and stats
// are computed from these records, never stored separately.
import type { NativeCode } from "./languages.ts";

export type PartOfSpeech =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "pronoun"
  | "preposition"
  | "conjunction"
  | "determiner"
  | "interjection"
  /** A fixed expression or idiom of several words (echar de menos, a lo mejor). */
  | "phrase"
  | "other";

/** Conjugation details of the form actually seen (for a phrase, of its verb).
 *  Recorded from the start: it cannot be reconstructed later. */
export interface VerbDetails {
  /** Code of the verb form in the language's table (src/shared/languages.ts),
   *  e.g. "ind_preterite"; the full name in that language comes from the table. */
  form: string;
  /** Null for forms without person: infinitive, gerund, participle. */
  person: 1 | 2 | 3 | null;
  number: "singular" | "plural" | null;
}

/** Grammatical gender of a noun; "both" for nouns used with either (el/la periodista). */
export type Gender = "masculine" | "feminine" | "both";

/** What the hint engine returns for one lookup (one Claude call). */
export interface HintResult {
  /** Explanation in the text's own language. No other language, no form of the word. */
  hint1: string;
  /** Synonyms in the text's own language. */
  hint2: string[];
  /** Translation that fits this sentence, in the user's main language. */
  hint3: string;
  lemma: string;
  partOfSpeech: PartOfSpeech;
  /** For nouns only, otherwise null. */
  gender: Gender | null;
  verb: VerbDetails | null;
}

/** The context sent with a lookup. */
export interface LookupRequest {
  /** The selected text: one word or a short phrase. */
  word: string;
  sentence: string;
  paragraph: string;
  /** The page's title, and the nearest heading before the selection ("" if none). */
  pageTitle: string;
  heading: string;
  /** The language the text is in, detected in the page: "es", "fr" or "en". */
  language: string;
  level: string; // self-chosen CEFR level for that language, e.g. "B1"
  native?: NativeCode; // the language to translate into; filled in by the background
}

/** Hints needed: 1 to 3 for a lookup, 0 when the user marked a highlighted word as
 *  known without looking it up. */
export type HintDepth = 0 | 1 | 2 | 3;

/** One meeting with a word: a lookup, or a highlighted word marked as known. */
export interface LookupRecord {
  id: string;
  at: string; // ISO 8601 timestamp
  url: string;
  language: string;
  formSeen: string;
  lemma: string;
  partOfSpeech: PartOfSpeech;
  gender: Gender | null;
  verb: VerbDetails | null;
  /** Deepest hint shown; updated as the user presses "More". */
  hintsShown: HintDepth;
  /** Translation (Hint 3), to check against when the user says they know the
   *  word. Missing on lookups made before December 2026. */
  translation?: string;
  /** Hints 1 and 2, to show again on the home page and on flashcards. */
  explanation?: string;
  synonyms?: string[];
  /** True for a flashcard: counts for the strength, but is not a lookup. */
  card?: boolean;
  /** True for a flashcard answered by choosing among explanations. */
  choice?: boolean;
  /** The language of `translation`; English when missing. */
  native?: NativeCode;
  /** The reader's level that `explanation` was written for; unknown in older records. */
  level?: string;
  /** More explanations of the same meaning, written by Claude for the flashcards. */
  morePistas?: string[];
  /** The level each of those was written for. */
  pistaLevels?: Record<string, string>;
  /** Explanations the user marked as bad: not shown on flashcards again. */
  badPistas?: string[];
}

/** Words the user marked as known all at once, without looking them up: one record
 *  per click, so it can be undone. The forms are as written, in lower case; there is
 *  no dictionary form, because finding it would take a call to Claude. */
export interface KnownBatch {
  id: string;
  at: string; // ISO 8601 timestamp
  language: string;
  forms: string[];
}

/** What the user says is wrong with a lookup's hints. */
export type FlagReason = "gives_away" | "wrong_meaning" | "wrong_grammar" | "other";

/** The part of a lookup's request that a flag keeps. */
export type FlagRequest = Pick<LookupRequest, "word" | "sentence" | "language" | "level">;

/** A lookup the user flagged as bad: kept with its sentence, so it can be
 *  turned into a test case (test/hints/cases.json). Stored only in the browser. */
export interface FlagRecord {
  id: string;
  at: string; // ISO 8601 timestamp
  lookupId: string | null;
  url: string;
  /** Without the paragraph, page title and heading: those are never stored. */
  request: FlagRequest;
  result: HintResult;
  /** The model set when the flag was made (the hints may be from the cache). */
  model: string;
  reasons: FlagReason[];
  note: string;
}
