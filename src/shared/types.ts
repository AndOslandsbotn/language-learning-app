// Data shapes shared by every part of the extension.
// One LookupRecord is stored per lookup; word lists, verb overviews and stats
// are computed from these records, never stored separately.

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
  mood: "indicative" | "subjunctive" | "imperative" | "infinitive" | "gerund" | "participle";
  /** e.g. "present", "preterite", "imperfect", "future", "conditional",
   *  "present perfect"...; null for non-finite forms. */
  tense: string | null;
  person: 1 | 2 | 3 | null;
  number: "singular" | "plural" | null;
}

/** What the hint engine returns for one lookup (one Claude call). */
export interface HintResult {
  /** Explanation in the text's own language. No English, no form of the word. */
  hint1: string;
  /** Synonyms in the text's own language. */
  hint2: string[];
  /** English translation that fits this sentence. */
  hint3: string;
  lemma: string;
  partOfSpeech: PartOfSpeech;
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
  language: string; // BCP 47, e.g. "es"
  level: string; // self-chosen CEFR level, e.g. "B1"
}

export type HintDepth = 1 | 2 | 3;

export interface LookupRecord {
  id: string;
  at: string; // ISO 8601 timestamp
  url: string;
  language: string;
  formSeen: string;
  lemma: string;
  partOfSpeech: PartOfSpeech;
  verb: VerbDetails | null;
  sentence: string;
  /** Deepest hint shown; updated as the user presses "More". */
  hintsShown: HintDepth;
}
