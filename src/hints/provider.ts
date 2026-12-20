// The one interface every hint source implements. The background script only
// talks to a HintProvider, so the Claude call can be swapped (another model,
// a local helper, a server later) without touching the rest of the extension.
import type { HintResult, LookupRequest } from "../shared/types.ts";
import type { Usage } from "../shared/budget.ts";

export interface HintResponse {
  result: HintResult;
  /** Token usage of the call, for the spending guard. Null if nothing was billed. */
  usage: Usage | null;
}

export interface HintProvider {
  /** Model id used for pricing; null for providers that cost nothing. */
  readonly model: string | null;
  /** Upper bound on output tokens per call (also sent as max_tokens). */
  readonly maxOutputTokens: number;
  /** Tokens in the fixed part of the prompt, for the worst-case cost estimate. */
  readonly fixedPromptTokens: number;
  /** True for the stand-in provider: its lookups are not saved. */
  readonly placeholder: boolean;
  getHints(req: LookupRequest): Promise<HintResponse>;
}
