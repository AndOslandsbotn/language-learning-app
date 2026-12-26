// Data shapes shared by every part of the extension.
// One LookupRecord is stored per lookup; word lists, verb overviews and stats
// are computed from these records, never stored separately.
import type { Place } from "./find-verb.ts";
import type { FormKind } from "./word-forms.ts";
import type { HintKind } from "./hint-plan.ts";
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

/** Grammatical gender of a noun; "both" for nouns used with either (el/la periodista), "common"
 *  for the Swedish nouns with en, which are neither masculine nor feminine. */
export type Gender = "masculine" | "feminine" | "both" | "neuter" | "common";

/** What the hint engine returns for one lookup (one Claude call). */
export interface HintResult {
  /** Explanation in the text's own language. No other language, no form of the word.
   *  Empty at A1, where the reader could not read it. */
  hint1: string;
  /** The same in the easiest words, shown above it from B1 up. Missing when it was not usable. */
  easy?: string;
  /** Explanation in the user's main language, at A1: for the flashcards, not shown with the hints. */
  gloss?: string;
  /** Synonyms in the text's own language, from B1 up. */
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
  /** Where in the paragraph the word starts: tells one "de" from another in a story. */
  at?: number;
  /** The page's title, and the nearest heading before the selection ("" if none). */
  pageTitle: string;
  heading: string;
  /** The language the text is in, detected in the page: a LangCode, such as "es". */
  language: string;
  level: string; // self-chosen CEFR level for that language, e.g. "B1"
  native?: NativeCode; // the language to translate into; filled in by the background
  hints?: HintKind[]; // the hints chosen in the settings; filled in by the background, none for those of the level
}

/** Hints needed: 1 to 3 for a lookup, 0 when the user marked a highlighted word as
 *  known without looking it up. */
export type HintDepth = 0 | 1 | 2 | 3;

/** What Claude wrote for a word's flashcards. */
export interface CardTexts {
  explanation: string;
  /** One or two easier words, joined by ", " when shown; none when there are no easy ones. */
  synonyms: string[];
  /** A sentence with ___ (GAP in quiz.ts) for the word; empty when it was not usable. */
  gap: string;
}

/** One meaning in the dictionary entry of a word: what the word list shows step by step. */
export interface Meaning {
  /** The definition in the language learned. */
  text?: string;
  /** The definition in the main language. */
  gloss?: string;
  synonyms?: string[];
  /** Of the dictionary form, in the main language. */
  translation: string;
}
export interface DictEntry {
  meanings: Meaning[];
}

/** Where a text comes from: the list or tables in the app, Claude just now, Claude before, or the
 *  hints that come with a story. */
export type Source = "list" | "new" | "saved" | "story";

/** A word found with the search on the home page. */
export interface FoundWord {
  lemma: string;
  partOfSpeech: PartOfSpeech;
  gender: Gender | null;
  /** Only for a word that Claude found; the others get theirs when they are opened. */
  entry?: DictEntry;
  /** The form that was typed, if not the dictionary form: where in the verb's table, or what kind. */
  places?: Place[];
  kind?: FormKind;
}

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
  /** The easy line shown above the explanation. */
  easy?: string;
  /** The explanation in the main language (`native`), at A1, for the flashcards. */
  gloss?: string;
  synonyms?: string[];
  /** True for a flashcard: it gives or takes points, but is not a lookup. */
  card?: boolean;
  /** True for a flashcard answered by choosing among explanations. */
  choice?: boolean;
  /** The language of `translation`; English when missing. */
  native?: NativeCode;
  /** The reader's level that `explanation` was written for; unknown in older records. */
  level?: string;
  /** Texts for the flashcards, by the level they were written for, or by glossKey (quiz.ts)
   *  for an explanation in a main language. */
  cardTexts?: Record<string, CardTexts>;
  /** Dictionary entries of the word for the word lists, by entryKey (entry.ts). On one of the
   *  word's lookups, so that they sync with it. */
  entries?: Record<string, DictEntry>;
  /** Extra explanations from before there were card texts: used until a word has those. */
  morePistas?: string[];
  /** The level each of those was written for. */
  pistaLevels?: Record<string, string>;
  /** Texts the user marked as bad: not shown on flashcards again. */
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
