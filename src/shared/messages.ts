// Messages between the content script / home page and the background script.
import type { FlagReason, HintDepth, HintResult, LookupRequest, VerbDetails } from "./types.ts";
import type { VerbTable } from "./conjugate.ts";

export type Request =
  | { type: "lookup"; request: LookupRequest; url: string }
  | { type: "hintDepth"; id: string; depth: HintDepth }
  | {
      type: "conjugation";
      language: string;
      lemma: string;
      /** The word selected and its verb details, to check a rule-built table. */
      word: string;
      seen: VerbDetails | null;
      url: string;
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

/** Reply to the account and sync messages. */
export type AccountReply = { ok: true } | { ok: false; message: string };

export type LookupReply =
  | { ok: true; id: string | null; result: HintResult; placeholder: boolean; budgetWarning: boolean }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "failed"; message: string };

export type ConjugationReply =
  | { ok: true; table: VerbTable; budgetWarning: boolean }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "failed"; message: string };
