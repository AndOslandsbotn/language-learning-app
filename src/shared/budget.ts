// Spending guard. The hard cap lives on the Anthropic account (prepaid credits
// with auto-reload off, plus a workspace spend limit); this is the second layer,
// so the extension stops by itself before the account limit is reached.
//
// Before every call we reserve the worst case the call could cost (input
// estimate plus the full max_tokens of output) and refuse if that would cross
// the limit. After the call we record what it really cost.

export interface ModelPrice {
  /** US dollars per million input tokens. */
  inputPerMTok: number;
  /** US dollars per million output tokens. */
  outputPerMTok: number;
}

// Anthropic first-party API list prices, checked 2026-12-20.
// Update here if prices change; costs are computed from this table only.
export const PRICES: Record<string, ModelPrice> = {
  "claude-haiku-5-5": { inputPerMTok: 0.1, outputPerMTok: 0.5 },
  "claude-sonnet-5-5": { inputPerMTok: 2, outputPerMTok: 10 },
};

export const DEFAULT_LIMIT_USD = 10;
export const WARN_FRACTION = 0.8;

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  /** Cache reads and writes, if prompt caching is used later. */
  cacheReadInputTokens?: number;
  cacheCreationInputTokens?: number;
}

export function priceFor(model: string): ModelPrice {
  const price = PRICES[model];
  if (!price) throw new Error(`No price known for model "${model}"; add it to PRICES.`);
  return price;
}

export function costUsd(model: string, usage: Usage): number {
  const p = priceFor(model);
  const input =
    usage.inputTokens +
    // Cache writes cost 1.25x input, cache reads 0.1x input.
    (usage.cacheCreationInputTokens ?? 0) * 1.25 +
    (usage.cacheReadInputTokens ?? 0) * 0.1;
  return (input * p.inputPerMTok + usage.outputTokens * p.outputPerMTok) / 1_000_000;
}

/** Rough upper bound on input tokens for a text: about 1 token per 3 characters
 *  for Spanish, rounded up generously, plus the fixed prompt. */
export function estimateInputTokens(chars: number, fixedPromptTokens: number): number {
  return Math.ceil(chars / 2.5) + fixedPromptTokens;
}

export function worstCaseUsd(model: string, inputTokens: number, maxOutputTokens: number): number {
  return costUsd(model, { inputTokens, outputTokens: maxOutputTokens });
}

export interface BudgetState {
  spentUsd: number;
  limitUsd: number;
}

export type BudgetDecision =
  | { ok: true; warn: boolean }
  | { ok: false; reason: "limit_reached"; spentUsd: number; limitUsd: number };

export function checkBudget(state: BudgetState, worstCase: number): BudgetDecision {
  if (state.spentUsd + worstCase > state.limitUsd) {
    return { ok: false, reason: "limit_reached", spentUsd: state.spentUsd, limitUsd: state.limitUsd };
  }
  return { ok: true, warn: state.spentUsd + worstCase >= state.limitUsd * WARN_FRACTION };
}
