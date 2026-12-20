// Background script (service worker in Chrome, event page in Firefox).
// Owns the hint provider, the spending guard and storage writes.
import { ext } from "./shared/ext.ts";
import { checkBudget, costUsd, estimateInputTokens, worstCaseUsd } from "./shared/budget.ts";
import { addLookup, addSpent, getSettings, getSpent, setHintDepth } from "./shared/storage.ts";
import type { LookupReply, Request } from "./shared/messages.ts";
import type { HintProvider } from "./hints/provider.ts";
import { placeholderProvider } from "./hints/placeholder.ts";
import type { LookupRequest } from "./shared/types.ts";

/** Picks the provider. The Claude provider is plugged in here when it exists. */
async function provider(): Promise<HintProvider> {
  return placeholderProvider;
}

// Worst-case cost of calls still in flight, so parallel lookups cannot
// together slip past the limit.
let reservedUsd = 0;

async function lookup(input: LookupRequest, url: string): Promise<LookupReply> {
  const req: LookupRequest = { ...input, level: (await getSettings()).level };
  const p = await provider();
  let reserve = 0;
  if (p.model) {
    const settings = await getSettings();
    const chars = req.word.length + req.sentence.length + req.paragraph.length;
    reserve = worstCaseUsd(p.model, estimateInputTokens(chars, p.fixedPromptTokens), p.maxOutputTokens);
    const spent = (await getSpent()) + reservedUsd;
    const decision = checkBudget({ spentUsd: spent, limitUsd: settings.limitUsd }, reserve);
    if (!decision.ok) return { ok: false, error: "limit_reached", spentUsd: spent, limitUsd: settings.limitUsd };
    reservedUsd += reserve;
  }
  try {
    const { result, usage } = await p.getHints(req);
    if (p.model && usage) await addSpent(costUsd(p.model, usage));
    const settings = await getSettings();
    const warn = p.model ? (await getSpent()) >= settings.limitUsd * 0.8 : false;
    if (p.placeholder) return { ok: true, id: null, result, placeholder: true, budgetWarning: false };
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
    return { ok: true, id, result, placeholder: false, budgetWarning: warn };
  } catch (err) {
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
