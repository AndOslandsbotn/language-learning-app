// The Claude provider: one Messages API call per lookup, with structured
// outputs so the reply always has the HintResult shape.
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import type { Usage } from "../shared/budget.ts";
import { HintError, type HintProvider } from "./provider.ts";
import { buildSystemPrompt, buildUserMessage, hintSchema, toHintResult } from "./prompt.ts";
import { isLangCode, LANGUAGES, type Language, type NativeCode } from "../shared/languages.ts";
import { conjugationPrompt, conjugationSchema } from "./conjugation.ts";
import { CARD_SCHEMA, cardMessage, cardPrompt, GLOSS_SCHEMA, glossPrompt, toCardTexts, toGlosses, type CardRequest } from "./card-texts.ts";
import { SUMMARY_SCHEMA, summaryMessage, summaryPrompt, toSummary } from "./summary.ts";
import type { SummaryKind } from "../shared/summary.ts";
import type { ArticleLevel } from "../shared/article.ts";
import { levelMessage, levelPrompt, LEVEL_SCHEMA, toLevel } from "./level.ts";
import { checkTable, type VerbTable } from "../shared/conjugate.ts";
import type { CardTexts, DictEntry, FoundWord } from "../shared/types.ts";
import { entryMessage, entryPrompt, entrySchema, toEntry, type EntryWord } from "./entry.ts";
import type { EntryPlan } from "../shared/entry.ts";
import { searchMessage, searchPrompt, searchSchema, toFound } from "./search.ts";

/** Room for the JSON reply (about 200-400 tokens) plus any thinking. */
const MAX_OUTPUT_TOKENS = 2048;
/** System prompt plus the schema the API adds, rounded up. Measured with
 *  scripts/try-hints.ts: about 2,900 input tokens for a one-sentence lookup, and about
 *  250 more (estimated) with the easy line. */
const FIXED_PROMPT_TOKENS = 3750;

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
          output_config: { effort, format: jsonSchemaOutputFormat(hintSchema(lang, req.level, req.hints)) },
          system: buildSystemPrompt(lang, req.level, req.native, req.hints),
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
        return { result: toHintResult(response.parsed_output, lang, req.word, req.level, req.hints), usage };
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

/** Texts for flashcards: short and easy, so the small model will do. */
export const CARD_MODEL = "claude-haiku-5-5";
/** Room for the texts of 20 words as JSON (about 2,500 tokens) plus thinking. */
export const CARD_MAX_OUTPUT_TOKENS = 8192;
/** Instructions plus the schema the API adds, rounded up. */
export const CARD_PROMPT_TOKENS = 1700;

/** Asks Claude for the card texts of these words, by lookup id. `level` is the level to write for;
 *  with `native` they are explanations in that main language, for a reader at A1. */
export async function cardTextsWithClaude(
  apiKey: string,
  lang: Language,
  requests: readonly CardRequest[],
  level: string,
  native?: NativeCode,
): Promise<{ texts: Map<string, CardTexts>; usage: Usage }> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 60_000 });
  let response;
  try {
    response = await client.messages.parse({
      model: CARD_MODEL,
      max_tokens: CARD_MAX_OUTPUT_TOKENS,
      output_config: { effort: "low", format: jsonSchemaOutputFormat<typeof CARD_SCHEMA | typeof GLOSS_SCHEMA>(native ? GLOSS_SCHEMA : CARD_SCHEMA) },
      system: native ? glossPrompt(lang, native) : cardPrompt(lang, level),
      messages: [{ role: "user", content: cardMessage(requests, lang, native) }],
    });
  } catch (err) {
    throw toHintError(err);
  }
  const usage = usageOf(response.usage);
  if (response.stop_reason === "refusal") throw new HintError("failed", "Claude declined to write card texts.", usage);
  if (response.stop_reason === "max_tokens") throw new HintError("failed", "The reply was cut off.", usage);
  try {
    return { texts: (native ? toGlosses : toCardTexts)(response.parsed_output, requests), usage };
  } catch (err) {
    throw new HintError("failed", err instanceof Error ? err.message : String(err), usage);
  }
}

/** Room for two sentences plus thinking. */
export const SUMMARY_MAX_OUTPUT_TOKENS = 2048;
/** Instructions plus the schema the API adds, rounded up. */
export const SUMMARY_PROMPT_TOKENS = 900;

/** Asks Claude for the main point of one paragraph. */
export async function summariseWithClaude(
  apiKey: string,
  model: ClaudeModel,
  lang: Language,
  text: string,
  kind: SummaryKind,
  native: NativeCode,
): Promise<{ summary: string; usage: Usage }> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 20_000 });
  let response;
  try {
    response = await client.messages.parse({
      model,
      max_tokens: SUMMARY_MAX_OUTPUT_TOKENS,
      output_config: { effort: "low", format: jsonSchemaOutputFormat(SUMMARY_SCHEMA) },
      system: summaryPrompt(lang, kind, native),
      messages: [{ role: "user", content: summaryMessage(text) }],
    });
  } catch (err) {
    throw toHintError(err);
  }
  const usage = usageOf(response.usage);
  if (response.stop_reason === "refusal") throw new HintError("failed", "Claude declined to summarise this text.", usage);
  if (response.stop_reason === "max_tokens") throw new HintError("failed", "The reply was cut off. Try again.", usage);
  try {
    return { summary: toSummary(response.parsed_output), usage };
  } catch (err) {
    throw new HintError("failed", err instanceof Error ? err.message : String(err), usage);
  }
}

/** Room for two meanings plus thinking. */
export const ENTRY_MAX_OUTPUT_TOKENS = 2048;
/** Instructions plus the schema the API adds, rounded up. */
export const ENTRY_PROMPT_TOKENS = 1400;

/** Instructions of the search plus its schema, rounded up. */
export const SEARCH_PROMPT_TOKENS = 1900;

/** Asks Claude for the dictionary entry of one word. */
export async function entryWithClaude(apiKey: string, lang: Language, plan: EntryPlan, word: EntryWord): Promise<{ entry: DictEntry; usage: Usage }> {
  const { value, usage } = await askHaiku(apiKey, entryPrompt(lang, plan), entryMessage(word), jsonSchemaOutputFormat(entrySchema(plan)), (raw) => toEntry(raw, lang, plan, word));
  return { entry: value, usage };
}

/** Asks Claude which word was typed in the search, and for its entry. */
export async function searchWithClaude(apiKey: string, lang: Language, plan: EntryPlan, typed: string): Promise<{ words: FoundWord[]; usage: Usage }> {
  const { value, usage } = await askHaiku(apiKey, searchPrompt(lang, plan), searchMessage(typed), jsonSchemaOutputFormat(searchSchema(lang, plan)), (raw) => toFound(raw, lang, plan));
  return { words: value, usage };
}

/** Instructions of the level check plus its schema, rounded up. */
export const LEVEL_PROMPT_TOKENS = 800;

/** Asks Claude how hard an article is, from its start. */
export async function levelWithClaude(apiKey: string, lang: Language, native: NativeCode, text: string): Promise<{ level: ArticleLevel; usage: Usage }> {
  const { value, usage } = await askHaiku(apiKey, levelPrompt(lang, native), levelMessage(text), jsonSchemaOutputFormat(LEVEL_SCHEMA), (raw) => toLevel(raw, native), "Claude declined to judge this text.");
  return { level: value, usage };
}

async function askHaiku<T>(
  apiKey: string,
  system: string,
  content: string,
  format: ReturnType<typeof jsonSchemaOutputFormat>,
  check: (raw: unknown) => T,
  declined = "Claude declined to explain this word.",
): Promise<{ value: T; usage: Usage }> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 20_000 });
  let response;
  try {
    response = await client.messages.parse({
      model: CARD_MODEL,
      max_tokens: ENTRY_MAX_OUTPUT_TOKENS,
      output_config: { effort: "low", format },
      system,
      messages: [{ role: "user", content }],
    });
  } catch (err) {
    throw toHintError(err);
  }
  const usage = usageOf(response.usage);
  if (response.stop_reason === "refusal") throw new HintError("failed", declined, usage);
  if (response.stop_reason === "max_tokens") throw new HintError("failed", "The reply was cut off. Try again.", usage);
  try {
    return { value: check(response.parsed_output), usage };
  } catch (err) {
    throw new HintError("failed", err instanceof Error ? err.message : String(err), usage);
  }
}
