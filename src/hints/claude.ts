// The Claude provider: one Messages API call per lookup, with structured
// outputs so the reply always has the HintResult shape.
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import type { Usage } from "../shared/budget.ts";
import { HintError, type HintProvider } from "./provider.ts";
import { buildSystemPrompt, buildUserMessage, hintSchema, toHintResult } from "./prompt.ts";
import { isLangCode, LANGUAGES, type Language } from "../shared/languages.ts";
import { conjugationPrompt, conjugationSchema } from "./conjugation.ts";
import { PISTA_SCHEMA, pistaMessage, pistaPrompt, toPistas, type PistaRequest } from "./pistas.ts";
import { checkTable, type VerbTable } from "../shared/conjugate.ts";

/** Room for the JSON reply (about 200-400 tokens) plus any thinking. */
const MAX_OUTPUT_TOKENS = 2048;
/** System prompt plus the schema the API adds, rounded up. Measured with
 *  scripts/try-hints.ts: about 2,900 input tokens for a one-sentence lookup. */
const FIXED_PROMPT_TOKENS = 3250;

export type ClaudeModel = "claude-haiku-5-5" | "claude-sonnet-5-5";

function usageOf(u: Anthropic.Usage): Usage {
  return {
    inputTokens: u.input_tokens,
    outputTokens: u.output_tokens,
    cacheReadInputTokens: u.cache_read_input_tokens ?? 0,
    cacheCreationInputTokens: u.cache_creation_input_tokens ?? 0,
  };
}

/** Turns an SDK error into a HintError with a message the popup can show. */
function toHintError(err: unknown): HintError {
  if (err instanceof HintError) return err;
  if (err instanceof Anthropic.AuthenticationError) {
    return new HintError("failed", "The API key was rejected. Check it on the home page.");
  }
  if (err instanceof Anthropic.PaymentRequiredError) {
    return new HintError("account_limit", err.apiMessage ?? "Billing problem on the Anthropic account.");
  }
  if (err instanceof Anthropic.RateLimitError) {
    if (err.errorCode === "enforced_spend_limit_reached") {
      return new HintError("account_limit", err.apiMessage ?? "The account's spend limit is reached.");
    }
    return new HintError("failed", "Too many requests right now. Wait a moment and try again.");
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return new HintError("failed", "Could not reach Anthropic. Check your internet connection.");
  }
  if (err instanceof Anthropic.APIError) {
    // Includes a 400 for an empty credit balance; its message says so.
    return new HintError("failed", err.apiMessage ?? err.message);
  }
  return new HintError("failed", err instanceof Error ? err.message : String(err));
}

export type Effort = "low" | "medium" | "high";

export function claudeProvider(apiKey: string, model: ClaudeModel, effort: Effort = "low"): HintProvider {
  const client = new Anthropic({
    apiKey,
    // The key is the user's own and lives only in their browser's extension
    // storage; the extension has no server to hide it behind.
    dangerouslyAllowBrowser: true,
    maxRetries: 1,
    timeout: 20_000,
  });

  return {
    model,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    fixedPromptTokens: FIXED_PROMPT_TOKENS,
    placeholder: false,
    async getHints(req) {
      if (!isLangCode(req.language)) throw new HintError("failed", `Language "${req.language}" is not supported.`);
      const lang = LANGUAGES[req.language];
      let response;
      try {
        response = await client.messages.parse({
          model,
          max_tokens: MAX_OUTPUT_TOKENS,
          // Hints are short and must come fast: little thinking is needed.
          output_config: { effort, format: jsonSchemaOutputFormat(hintSchema(lang)) },
          system: buildSystemPrompt(lang, req.level, req.native),
          messages: [{ role: "user", content: buildUserMessage(req) }],
        });
      } catch (err) {
        throw toHintError(err);
      }
      const usage = usageOf(response.usage);
      if (response.stop_reason === "refusal") {
        throw new HintError("failed", "Claude declined to give hints for this text.", usage);
      }
      if (response.stop_reason === "max_tokens") {
        throw new HintError("failed", "The reply was cut off. Try again.", usage);
      }
      try {
        return { result: toHintResult(response.parsed_output, lang), usage };
      } catch (err) {
        throw new HintError("failed", err instanceof Error ? err.message : String(err), usage);
      }
    },
  };
}

/** Conjugation tables come from Sonnet: they are made once per verb and kept,
 *  so accuracy matters more than the small extra cost. */
export const CONJUGATION_MODEL = "claude-sonnet-5-5";
/** Room for about 70 short forms as JSON (about 900 tokens) plus thinking. */
export const CONJUGATION_MAX_OUTPUT_TOKENS = 4096;
/** Instructions plus the schema the API adds, rounded up. */
export const CONJUGATION_PROMPT_TOKENS = 1500;

/** Asks Claude for the simple forms of one verb. The reply is checked; a bad
 *  reply throws a HintError that carries the usage, so it is still counted. */
export async function conjugateWithClaude(
  apiKey: string,
  lang: Language,
  lemma: string,
): Promise<{ table: VerbTable; usage: Usage }> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 60_000 });
  let response;
  try {
    response = await client.messages.parse({
      model: CONJUGATION_MODEL,
      max_tokens: CONJUGATION_MAX_OUTPUT_TOKENS,
      output_config: { effort: "low", format: jsonSchemaOutputFormat(conjugationSchema(lang)) },
      system: conjugationPrompt(lang),
      messages: [{ role: "user", content: `<verb>${lemma}</verb>` }],
    });
  } catch (err) {
    throw toHintError(err);
  }
  const usage = usageOf(response.usage);
  if (response.stop_reason === "refusal") throw new HintError("failed", "Claude declined to conjugate this verb.", usage);
  if (response.stop_reason === "max_tokens") throw new HintError("failed", "The conjugation was cut off. Try again.", usage);
  try {
    return { table: checkTable(lang, lemma, response.parsed_output), usage };
  } catch (err) {
    throw new HintError("failed", err instanceof Error ? err.message : String(err), usage);
  }
}

/** More explanations for flashcards: short texts, so the small model will do. */
export const PISTA_MODEL = "claude-haiku-5-5";
/** Room for 20 explanations as JSON (about 1,200 tokens) plus thinking. */
export const PISTA_MAX_OUTPUT_TOKENS = 4096;
/** Instructions plus the schema the API adds, rounded up. */
export const PISTA_PROMPT_TOKENS = 1100;

/** Asks Claude for one more explanation per word, by lookup id. */
export async function pistasWithClaude(
  apiKey: string,
  lang: Language,
  requests: readonly PistaRequest[],
  level: string,
): Promise<{ texts: Map<string, string>; usage: Usage }> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 60_000 });
  let response;
  try {
    response = await client.messages.parse({
      model: PISTA_MODEL,
      max_tokens: PISTA_MAX_OUTPUT_TOKENS,
      output_config: { effort: "low", format: jsonSchemaOutputFormat(PISTA_SCHEMA) },
      system: pistaPrompt(lang, level),
      messages: [{ role: "user", content: pistaMessage(requests, level) }],
    });
  } catch (err) {
    throw toHintError(err);
  }
  const usage = usageOf(response.usage);
  if (response.stop_reason === "refusal") throw new HintError("failed", "Claude declined to write explanations.", usage);
  if (response.stop_reason === "max_tokens") throw new HintError("failed", "The reply was cut off.", usage);
  try {
    return { texts: toPistas(response.parsed_output, requests), usage };
  } catch (err) {
    throw new HintError("failed", err instanceof Error ? err.message : String(err), usage);
  }
}
