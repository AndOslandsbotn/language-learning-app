// Messages between the content script / home page and the background script.
import type { HintDepth, HintResult, LookupRequest } from "./types.ts";

export type Request =
  | { type: "lookup"; request: LookupRequest; url: string }
  | { type: "hintDepth"; id: string; depth: HintDepth }
  | { type: "openHome" };

export type LookupReply =
  | { ok: true; id: string | null; result: HintResult; placeholder: boolean; budgetWarning: boolean }
  | { ok: false; error: "limit_reached"; spentUsd: number; limitUsd: number }
  | { ok: false; error: "account_limit" | "no_api_key" | "failed"; message: string };
