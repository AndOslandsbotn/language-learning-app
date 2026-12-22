// Messages between the content script / home page and the background script.
import type { NativeCode } from "./languages.ts";
import { translated, type AppText } from "./app-text.ts";
import type { FlagReason, HintDepth, HintResult, LookupRequest, VerbDetails } from "./types.ts";
import type { VerbTable } from "./conjugate.ts";

export type Request =
  | { type: "lookup"; request: LookupRequest; url: string }
  /** Marks words as known without looking them up; `forms` as written. */
  | { type: "knowAll"; language: string; forms: string[]; url: string }
  | { type: "undoKnowAll"; ids: string[]; url: string }
  | { type: "hintDepth"; id: string; depth: HintDepth }
  /** "I know it" on a highlighted word; `item` is its key (src/shared/strength.ts). */
  | { type: "knew"; item: string; form: string; url: string }
  /** Shows the hints saved with the last lookup of a marked word again, free. Recorded as a
   *  lookup, since the user needed them. Not ok when there are none for the user's level. */
  | { type: "again"; item: string; form: string; url: string }
  /** The result of a flashcard, from the home page: the hints needed for the word of
   *  this lookup. Answered with a KnewReply. */
  | { type: "review"; lookupId: string; depth: HintDepth; choice: boolean }
  /** Asks Claude for one more explanation for each of these lookups that has fewer than
   *  three. One call for all; none when nothing is needed. From the home page only. */
  | { type: "morePistas"; lookupIds: string[] }
  /** Flags an explanation on a flashcard as bad. */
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
  | { type: "syncStatus" }
  | { type: "syncNow" }
  | { type: "signInGoogle" }
  | { type: "signOut" }
  | { type: "deleteAccount" };

/** Ids of the records made (more than one for a very long text), to undo them. */
export type KnowAllReply = { ok: true; ids: string[] } | { ok: false };

/** The new record's id and the translation saved with an earlier lookup, if any, with its
 *  language. */
export type KnewReply = { ok: true; id: string; translation: string | null; native: NativeCode } | { ok: false };

/** Reply to the account and sync messages. */
export type AccountReply = { ok: true } | { ok: false; message: string };

export type LookupReply =
  | { ok: true; id: string | null; result: HintResult; placeholder: boolean; budgetWarning: boolean }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "failed"; message: string };

export type ConjugationReply =
  | { ok: true; table: VerbTable; budgetWarning: boolean }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "not_free" | "failed"; message: string };

export type PistasReply =
  | { ok: true; added: number }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "failed"; message: string };

/** What to tell the user when a call failed. */
export function errorText(t: AppText, reply: Exclude<LookupReply | ConjugationReply | PistasReply, { ok: true }>): string {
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
