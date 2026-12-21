// Background script (service worker in Chrome, event page in Firefox).
// Owns the hint provider, the spending guard and storage writes.
import { ext } from "./shared/ext.ts";
import { checkBudget, costUsd, estimateInputTokens, worstCaseUsd } from "./shared/budget.ts";
import {
  addLookup,
  addSpent,
  getCachedHint,
  getSettings,
  getSpent,
  putCachedHint,
  setHintDepth,
  type Settings,
} from "./shared/storage.ts";
import type { LookupReply, Request } from "./shared/messages.ts";
import { HintError, type HintProvider } from "./hints/provider.ts";
import { claudeProvider } from "./hints/claude.ts";
import type { HintResult, LookupRequest } from "./shared/types.ts";

/** Picks the provider from the settings; null when no API key is set. */
function provider(settings: Settings): HintProvider | null {
  return settings.apiKey ? claudeProvider(settings.apiKey, settings.model) : null;
}

/** Same word in the same sentence, model and level gives the same hints. */
const cacheKey = (req: LookupRequest, model: string) =>
  [model, req.level, req.language, req.word.toLowerCase(), req.sentence].join("\u0000");

// Worst-case cost of calls still in flight, so parallel lookups cannot
// together slip past the limit.
let reservedUsd = 0;

async function save(req: LookupRequest, url: string, result: HintResult): Promise<string> {
  const id = crypto.randomUUID();
  await addLookup({
    id,
    at: new Date().toISOString(),
    url,
    language: req.language,
    formSeen: req.word,
    lemma: result.lemma,
    partOfSpeech: result.partOfSpeech,
    verb: result.verb,
    sentence: req.sentence,
    hintsShown: 1,
  });
  return id;
}

async function lookup(input: LookupRequest, url: string): Promise<LookupReply> {
  const settings = await getSettings();
  const req: LookupRequest = { ...input, level: settings.level };
  const p = provider(settings);
  if (!p) return { ok: false, error: "no_api_key", message: "" };

  // A repeated lookup costs nothing: answer from the cache, still record it.
  const key = cacheKey(req, settings.model);
  const cached = await getCachedHint(key);
  if (cached) {
    const id = await save(req, url, cached);
    return { ok: true, id, result: cached, placeholder: false, budgetWarning: false };
  }

  let reserve = 0;
  if (p.model) {
    const chars =
      req.word.length + req.sentence.length + req.paragraph.length + req.pageTitle.length + req.heading.length;
    reserve = worstCaseUsd(p.model, estimateInputTokens(chars, p.fixedPromptTokens), p.maxOutputTokens);
    const spent = (await getSpent()) + reservedUsd;
    const decision = checkBudget({ spentUsd: spent, limitUsd: settings.limitUsd }, reserve);
    if (!decision.ok) return { ok: false, error: "limit_reached", spentUsd: spent, limitUsd: settings.limitUsd };
    reservedUsd += reserve;
  }
  try {
    const { result, usage } = await p.getHints(req);
    if (p.model && usage) await addSpent(costUsd(p.model, usage));
    const warn = p.model ? (await getSpent()) >= settings.limitUsd * 0.8 : false;
    if (p.placeholder) return { ok: true, id: null, result, placeholder: true, budgetWarning: false };
    await putCachedHint(key, result);
    const id = await save(req, url, result);
    return { ok: true, id, result, placeholder: false, budgetWarning: warn };
  } catch (err) {
    // A failed call can still have been billed (a refusal, a cut-off reply).
    if (err instanceof HintError) {
      if (p.model && err.usage) await addSpent(costUsd(p.model, err.usage));
      if (err.kind === "account_limit") return { ok: false, error: "account_limit", message: err.message };
      return { ok: false, error: "failed", message: err.message };
    }
    return { ok: false, error: "failed", message: err instanceof Error ? err.message : String(err) };
  } finally {
    reservedUsd -= reserve;
  }
}

ext.runtime.onMessage.addListener((msg: Request, sender, sendResponse) => {
  if (msg.type === "lookup") {
    lookup(msg.request, sender.tab?.url ?? msg.url).then(sendResponse);
    return true; // keep the channel open for the async reply
  }
  if (msg.type === "hintDepth") {
    setHintDepth(msg.id, msg.depth).then(() => sendResponse(null));
    return true;
  }
  if (msg.type === "openHome") {
    ext.tabs.create({ url: ext.runtime.getURL("home.html") });
  }
  return false;
});

ext.action.onClicked.addListener(() => {
  ext.tabs.create({ url: ext.runtime.getURL("home.html") });
});
