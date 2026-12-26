// Messages between the content script / home page and the background script.
import type { HintKind } from "./hint-plan.ts";
import type { GoalReached } from "./storage.ts";
import type { LangCode, NativeCode } from "./languages.ts";
import { translated, type AppText } from "./app-text.ts";
import type { DictEntry, FlagReason, FoundWord, Source, HintDepth, HintResult, LookupRequest, VerbDetails } from "./types.ts";
import type { VerbTable } from "./conjugate.ts";
import type { Drills } from "./drill.ts";
import type { NewItem } from "./avatar.ts";
import type { GrowthPoint, Vocabulary } from "./vocabulary.ts";
import type { FoundVerb } from "./find-verb.ts";
import type { Paragraph } from "./reading.ts";
import type { ArticleLevel, KnownShare } from "./article.ts";

export type Request =
  | { type: "lookup"; request: LookupRequest; url: string }
  /** Marks words as known without looking them up; `forms` as written, `at` the fingerprint
   *  of the paragraph each is in (or NO_PARAGRAPH). They count as read. */
  | { type: "knowAll"; language: string; forms: string[]; at: string[]; url: string }
  /** `ids` and `counted` from the reply. */
  | { type: "undoKnowAll"; language: string; ids: string[]; counted: string[]; url: string }
  /** Checks paragraphs as read and understood (or takes that back with `on` false).
   *  `paragraphs` are all of the article's, with their words; `prints` the ones meant. */
  | { type: "check"; language: string; paragraphs: Paragraph[]; prints: string[]; on: boolean; url: string }
  /** The user has finished a story, or takes that back. */
  | { type: "finish"; language: string; on: boolean; url: string }
  /** The main point of a paragraph or a few short ones, in the language set for the user's level. */
  | { type: "summary"; language: string; text: string; url: string }
  /** How many of an article's words the user knows, and its level if it was checked before.
   *  `words` with how often each is there. Never calls Claude. With `peek` the article is
   *  not open: `url` is that of a headline, and the share is kept for its mark. */
  | { type: "article"; language: string; words: [string, number][]; url: string; peek?: boolean }
  /** A page of a site that is turned on, for a headline that leads to another part of the
   *  site: a page's script cannot read that itself. */
  | { type: "page"; url: string }
  /** The marks of the headlines with these addresses, for those the user has looked at. */
  | { type: "headlines"; urls: string[]; url: string }
  /** The level of an article, by Claude, from the start of its text. */
  | { type: "level"; language: string; text: string; url: string }
  | { type: "hintDepth"; id: string; depth: HintDepth }
  /** "I know it" on a highlighted word; `item` is its key (src/shared/strength.ts), `at` as
   *  in knowAll. */
  | { type: "knew"; item: string; form: string; at: string; url: string }
  /** Shows the hints saved with the last lookup of a marked word again, free. Recorded as a
   *  lookup, since the user needed them. Not ok when there are none for the user's level. */
  | { type: "again"; item: string; form: string; url: string }
  /** The result of a flashcard, from the home page: the hints needed for the word of
   *  this lookup. Answered with a KnewReply. */
  | { type: "review"; lookupId: string; depth: HintDepth; choice: boolean }
  /** Asks Claude for the card texts of those of these lookups that have none for the user's
   *  level. One call for all; none when nothing is needed. From the home page only. */
  | { type: "cardTexts"; lookupIds: string[] }
  /** The dictionary entry of the word of this lookup, for a word list: saved, or written by
   *  Claude the first time. */
  | { type: "entry"; lookupId?: string; /** For a word that was never looked up. */ word?: Pick<FoundWord, "lemma" | "partOfSpeech" | "gender"> & { language: string } }
  /** A word typed in the search, on the home page or while reading: its dictionary entry, from the user's own words
   *  or by Claude. No lookup and no points. */
  | { type: "search"; language: string; text: string; /** Ask Claude, also when the app knows a word like this. */ ask?: boolean }
  /** Flags a text on a flashcard as bad. */
  | { type: "badPista"; lookupId: string; text: string }
  | {
      type: "conjugation";
      language: string;
      lemma: string;
      /** The word selected and its verb details, to check a rule-built table. */
      word: string;
      seen: VerbDetails | null;
      url: string;
      /** Never call Claude: answer "not_free" when that would be needed. */
      freeOnly?: boolean;
    }
  /** Which verbs this word can be a form of, with their tables. Never calls Claude, and
   *  is not recorded: looking at a conjugation is not a lookup. The sentence is for German, whose
   *  verbs can be in two parts. */
  | { type: "verbs"; language: string; word: string; sentence?: string; url: string }
  /** A part of a verb practised without a mistake: a tense, or the participle (`isPart` in
   *  drill.ts). `etre`: a French verb that takes être. */
  | { type: "drill"; language: string; lemma: string; part: string; written: boolean; etre: boolean; url: string }
  | {
      type: "flag";
      lookupId: string | null;
      request: LookupRequest;
      result: HintResult;
      reasons: FlagReason[];
      note: string;
      url: string;
    }
  | { type: "openHome" }
  /** The size of each vocabulary, with the days of one language's graph (`growth`). */
  | { type: "vocabulary"; growth?: LangCode }
  | { type: "syncStatus" }
  | { type: "syncNow" }
  | { type: "signInGoogle" }
  | { type: "signOut" }
  | { type: "deleteAccount" };

/** Ids of the records made (more than one for a very long text) and the words now counted as
 *  read, to undo them. `reached` as in CheckReply. */
export type KnowAllReply = { ok: true; ids: string[]; counted: string[]; reached?: GoalReached; item?: NewItem } | { ok: false };

/** Fingerprints of the paragraphs checked in the article now, `reached` when that reached the
 *  daily goal, and `item` when the raven got something new for it. */
export type CheckReply = { ok: true; checked: string[]; reached?: GoalReached; item?: NewItem } | { ok: false };

/** The new record's id and the translation saved with an earlier lookup, if any, with its
 *  language. `reached` as in CheckReply. */
export type KnewReply = { ok: true; id: string; translation: string | null; native: NativeCode; reached?: GoalReached; item?: NewItem } | { ok: false };

/** Per language being learned; `earned`: the items of its raven. */
export interface VocabularyReply {
  sizes: Partial<Record<LangCode, Vocabulary & { earned: number }>>;
  growth: GrowthPoint[];
}

/** Reply to the account and sync messages. */
export type AccountReply = { ok: true } | { ok: false; message: string };

export type LookupReply =
  | { ok: true; id: string | null; result: HintResult; /** The reader's level, by which hints count, and the hints to show. */ level: string; kinds: HintKind[]; placeholder: boolean; budgetWarning: boolean; source: Source }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "failed"; message: string };

export type ConjugationReply =
  | { ok: true; table: VerbTable; budgetWarning: boolean; source: Source }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "not_free" | "failed"; message: string };

/** Empty when the word is not a form of a verb the app has a table for. */
/** All that was practised, with this in it. */
export type DrillReply = { ok: true; drills: Drills } | { ok: false };

export type VerbsReply = { verbs: FoundVerb[] };

/** `lang`: the language the summary is in. */
export type SummaryReply =
  | { ok: true; text: string; lang: string }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "failed"; message: string };

export type ArticleReply = { ok: true; share: KnownShare; level: ArticleLevel | null } | { ok: false };
/** Null when the site refused, or sent something that is no web page. */
export type PageReply = { html: string | null };
/** By address; only those the user has looked at (`share`), or whose level was
 *  checked, on this device or another. */
export type HeadlinesReply = { seen: Record<string, { share: KnownShare | null; level: ArticleLevel | null }> };
export type LevelReply = { ok: true; level: ArticleLevel } | Exclude<SummaryReply, { ok: true }>;

export type CardTextsReply =
  | { ok: true; added: number }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "failed"; message: string };

export type SearchReply = { ok: true; words: FoundWord[]; /** "list": found without Claude. */ source: Source; /** They are the parts of what was typed, a compound. */ parts?: true } | Exclude<EntryReply, { ok: true }>;

export type EntryReply =
  | { ok: true; entry: DictEntry; source: Source }
  /** `listed`: the translation in the app's own list, for when Claude can't be asked. */
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number; listed?: DictEntry | null }
  | { ok: false; error: "account_limit" | "no_api_key" | "failed"; message: string; listed?: DictEntry | null };

/** What to tell the user when a call failed. */
export function errorText(t: AppText, reply: Exclude<LookupReply | ConjugationReply | CardTextsReply | SummaryReply | EntryReply, { ok: true }>): string {
  const usd = (n: number) => `$${n.toFixed(2)}`;
  switch (reply.error) {
    case "limit_reached":
      return t.limitReached(usd(reply.spentUsd), usd(reply.limitUsd));
    case "account_limit":
      return t.accountLimit;
    case "no_api_key":
      return t.noKey;
    default:
      return t.failed(translated(t, reply.message));
  }
}

/** The same for a summary or a level, which are no hints. */
export const summaryError = (t: AppText, reply: Exclude<SummaryReply, { ok: true }>): string =>
  reply.error === "failed" ? translated(t, reply.message) : errorText(t, reply);
