// Background script (service worker in Chrome, event page in Firefox).
// Owns the hint provider, the spending guard and storage writes.
import { ext } from "./shared/ext.ts";
import { checkBudget, costUsd, estimateInputTokens, worstCaseUsd } from "./shared/budget.ts";
import {
  addFlag,
  addKnown,
  addPistas,
  addLookup,
  addSpent,
  deleteKnown,
  getCachedHint,
  getLookups,
  getSettings,
  getSavedVerb,
  getSpent,
  migrateStorage,
  saveVerb,
  putCachedHint,
  rejectPista,
  setHintDepth,
  type Settings,
} from "./shared/storage.ts";
import { DECK_MAX, hintKey, translationLang } from "./shared/cards.ts";
import { PISTAS_MAX, pistasAt, pistasOf } from "./shared/quiz.ts";
import { pistaMessage } from "./hints/pistas.ts";
import { keptRequest } from "./shared/flags.ts";
import type { ConjugationReply, LookupReply, Request } from "./shared/messages.ts";
import { HintError, type HintProvider } from "./hints/provider.ts";
import {
  claudeProvider,
  CONJUGATION_MAX_OUTPUT_TOKENS,
  CONJUGATION_MODEL,
  CONJUGATION_PROMPT_TOKENS,
  conjugateWithClaude,
  PISTA_MAX_OUTPUT_TOKENS,
  PISTA_MODEL,
  PISTA_PROMPT_TOKENS,
  pistasWithClaude,
} from "./hints/claude.ts";
import type { HintDepth, HintResult, LookupRequest } from "./shared/types.ts";
import { pageOrigins } from "./shared/sites.ts";
import { isLangCode, LANGUAGES, learningCodes } from "./shared/languages.ts";
import { hasSeenForm, pack, unpack, AVOIR, ETRE, HABER, type PackedTable, type VerbTable } from "./shared/conjugate.ts";
import { ruleTable } from "./shared/rules.ts";
import { deleteAccount, signInWithGoogle, signOut, syncNow, syncSoon, syncStatus } from "./sync/client.ts";
import type { AccountReply, KnewReply, KnowAllReply, PistasReply } from "./shared/messages.ts";
import { itemKey } from "./shared/strength.ts";
import type { LookupRecord, VerbDetails } from "./shared/types.ts";
import { EN_VERBS } from "./shared/verbs/en.ts";
import { ES_VERBS } from "./shared/verbs/es.ts";
import { FR_VERBS } from "./shared/verbs/fr.ts";

/** Picks the provider from the settings; null when no API key is set. */
function provider(settings: Settings): HintProvider | null {
  return settings.apiKey ? claudeProvider(settings.apiKey, settings.model) : null;
}

/** Same word in the same sentence, model, level and main language gives the same hints.
 *  English is left out, as it was before there was a choice. */
const cacheKey = (req: LookupRequest, model: string) =>
  hintKey([model, req.level, req.language, req.word.toLowerCase(), req.sentence, ...(req.native === "en" ? [] : [req.native])].join("\u0000"));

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
    gender: result.gender,
    verb: result.verb,
    hintsShown: 1,
    translation: result.hint3,
    native: req.native,
    explanation: result.hint1,
    level: req.level,
    synonyms: result.hint2,
  });
  return id;
}

/** What a new record of the same word starts from: the word itself, without the hints
 *  or marks of the record it comes from. */
const wordOf = ({ language, formSeen, lemma, partOfSpeech, gender, verb }: LookupRecord) => ({
  language,
  formSeen,
  lemma,
  partOfSpeech,
  gender,
  verb,
});

/** Records that the user knew a highlighted word. Free: no call to Claude. */
async function knew(key: string, form: string, url: string): Promise<KnewReply> {
  const same = (await getLookups()).filter((l) => itemKey(l) === key);
  const last = same.at(-1);
  if (!last) return { ok: false };
  const id = crypto.randomUUID();
  // Same word as the last lookup; the verb details belong to that exact form.
  await addLookup({
    ...wordOf(last),
    id,
    at: new Date().toISOString(),
    url,
    // Outside nouns and adjectives the item is this one form: keep it as looked up.
    formSeen: last.partOfSpeech === "noun" || last.partOfSpeech === "adjective" ? form.slice(0, 80) : last.formSeen,
    hintsShown: 0,
  });
  const told = same.filter((l) => l.translation).at(-1);
  return { ok: true, id, translation: told?.translation ?? null, native: translationLang(told ?? last) };
}

/** The saved hints of a marked word, recorded as a new lookup. Free: no call to Claude. */
async function again(key: string, form: string, url: string): Promise<LookupReply> {
  const none: LookupReply = { ok: false, error: "failed", message: "" };
  const same = (await getLookups()).filter((l) => itemKey(l) === key);
  const last = same.at(-1);
  const settings = await getSettings();
  const level = last && isLangCode(last.language) ? settings.languages[last.language]?.level : undefined;
  if (!last || !level) return none;
  // Written for the user's level and main language, and not marked as bad.
  const usable = (l: LookupRecord) =>
    l.explanation && l.synonyms && l.translation && l.level === level && translationLang(l) === settings.native &&
    pistasOf(l, same, level).includes(l.explanation);
  const from = same.filter(usable).at(-1);
  if (!from) return none;
  const { explanation, synonyms, translation } = from as Required<LookupRecord>;
  const id = crypto.randomUUID();
  const word = wordOf(from);
  await addLookup({
    ...word,
    id,
    at: new Date().toISOString(),
    url,
    formSeen: from.partOfSpeech === "noun" || from.partOfSpeech === "adjective" ? form.slice(0, 80) : from.formSeen,
    hintsShown: 1,
    explanation,
    synonyms,
    translation,
    native: settings.native,
    level,
  });
  const { lemma, partOfSpeech, gender, verb } = word;
  const result = { hint1: explanation, hint2: synonyms, hint3: translation, lemma, partOfSpeech, gender, verb };
  return { ok: true, id, result, placeholder: false, budgetWarning: false };
}

/** Most words in one record: far below the database's 32 KB per record. */
const KNOWN_PER_RECORD = 1000;

/** Records words as known all at once. Free: no call to Claude. */
async function knowAll(language: string, input: string[]): Promise<KnowAllReply> {
  if (!isLangCode(language) || !Array.isArray(input)) return { ok: false };
  const forms = [...new Set(input)].filter((f) => typeof f === "string" && /^[\p{L}\p{M}]{2,60}$/u.test(f)).slice(0, 20_000);
  if (!forms.length) return { ok: false };
  const at = new Date().toISOString();
  const batches = [];
  for (let i = 0; i < forms.length; i += KNOWN_PER_RECORD) {
    batches.push({ id: crypto.randomUUID(), at, language, forms: forms.slice(i, i + KNOWN_PER_RECORD) });
  }
  await addKnown(batches);
  return { ok: true, ids: batches.map((b) => b.id) };
}

/** Records a flashcard: the word was met again, with this many hints needed. */
async function review(lookupId: string, depth: HintDepth, choice: boolean): Promise<KnewReply> {
  const from = (await getLookups()).find((l) => l.id === lookupId);
  if (!from || ![0, 1, 2, 3].includes(depth)) return { ok: false };
  const id = crypto.randomUUID();
  await addLookup({
    ...wordOf(from),
    id,
    at: new Date().toISOString(),
    url: from.url,
    hintsShown: depth,
    card: true,
    ...(choice ? { choice } : {}),
  });
  return { ok: true, id, translation: from.translation ?? null, native: translationLang(from) };
}

/** A round being filled up: a second one meanwhile must not pay for the same words. */
let fetchingPistas = false;

/** One more explanation for each of these words that has fewer than three for the
 *  user's level, in one call to Claude. They are used from the next round on. */
async function morePistas(ids: string[]): Promise<PistasReply> {
  const lookups = await getLookups();
  const wanted = new Set(ids.slice(0, DECK_MAX));
  const language = lookups.find((l) => wanted.has(l.id))?.language;
  if (fetchingPistas || !isLangCode(language)) return { ok: true, added: 0 };
  const settings = await getSettings();
  const level = settings.languages[language]?.level ?? "B1";
  const requests = lookups.flatMap((lookup) => {
    if (!wanted.has(lookup.id) || lookup.language !== language) return [];
    const key = itemKey(lookup);
    const same = lookups.filter((l) => itemKey(l) === key);
    if (pistasAt(lookup, same, level).length >= PISTAS_MAX) return [];
    return [{ lookup, have: pistasOf(lookup, same, level) }];
  });
  if (!requests.length) return { ok: true, added: 0 };
  if (!settings.apiKey) return { ok: false, error: "no_api_key", message: "" };
  const reserve = worstCaseUsd(
    PISTA_MODEL,
    estimateInputTokens(pistaMessage(requests, level).length, PISTA_PROMPT_TOKENS),
    PISTA_MAX_OUTPUT_TOKENS,
  );
  const spent = (await getSpent()) + reservedUsd;
  if (!checkBudget({ spentUsd: spent, limitUsd: settings.limitUsd }, reserve).ok) {
    return { ok: false, error: "limit_reached", spentUsd: spent, limitUsd: settings.limitUsd };
  }
  if (fetchingPistas) return { ok: true, added: 0 };
  fetchingPistas = true;
  reservedUsd += reserve;
  try {
    const { texts, usage } = await pistasWithClaude(settings.apiKey, LANGUAGES[language], requests, level);
    await addSpent(costUsd(PISTA_MODEL, usage));
    await addPistas(texts, level);
    return { ok: true, added: texts.size };
  } catch (err) {
    if (err instanceof HintError) {
      if (err.usage) await addSpent(costUsd(PISTA_MODEL, err.usage));
      return { ok: false, error: err.kind, message: err.message };
    }
    return { ok: false, error: "failed", message: err instanceof Error ? err.message : String(err) };
  } finally {
    fetchingPistas = false;
    reservedUsd -= reserve;
  }
}

/** Takes an explanation off the flashcards, and lists it with the flagged hints. */
async function badPista(id: string, text: string): Promise<void> {
  const r = (await getLookups()).find((l) => l.id === id);
  if (!r) return;
  await rejectPista(id, text);
  const settings = await getSettings();
  await addFlag({
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    lookupId: id,
    url: r.url,
    request: {
      word: r.formSeen,
      sentence: "",
      language: r.language,
      level: isLangCode(r.language) ? settings.languages[r.language]?.level ?? "" : "",
    },
    result: {
      hint1: text,
      hint2: r.synonyms ?? [],
      hint3: r.translation ?? "",
      lemma: r.lemma,
      partOfSpeech: r.partOfSpeech,
      gender: r.gender,
      verb: r.verb,
    },
    model: text === r.explanation ? settings.model : PISTA_MODEL,
    reasons: ["other"],
    note: "On a flashcard",
  });
}

async function lookup(input: LookupRequest, url: string): Promise<LookupReply> {
  const settings = await getSettings();
  const code = learningCodes(settings).find((c) => c === input.language);
  const profile = code && settings.languages[code];
  if (!profile) {
    return { ok: false, error: "failed", message: `"${input.language}" is not one of your languages.` };
  }
  const req: LookupRequest = { ...input, level: profile.level, native: settings.native };
  const p = provider(settings);
  if (!p) return { ok: false, error: "no_api_key", message: "" };

  // A repeated lookup costs nothing: answer from the cache, still record it.
  const key = await cacheKey(req, settings.model);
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

const BUILT_IN_VERBS: Record<string, Record<string, PackedTable>> = {
  es: { ...ES_VERBS, haber: HABER },
  fr: { ...FR_VERBS, avoir: AVOIR, être: ETRE },
  en: EN_VERBS,
};

// Conjugations being fetched, so a double click does not pay twice.
const conjugating = new Map<string, Promise<ConjugationReply>>();

/** A verb's table: built in, saved from an earlier call, built by the rules
 *  for a regular verb (free), or else made by Claude once and saved for good. */
async function conjugation(
  language: string,
  rawLemma: string,
  word: string,
  seen: VerbDetails | null,
  freeOnly = false,
): Promise<ConjugationReply> {
  const lemma = rawLemma.trim().toLowerCase();
  if (!isLangCode(language) || !lemma || lemma.length > 40 || !/^[\p{L}' -]+$/u.test(lemma)) {
    return { ok: false, error: "failed", message: "This does not look like a verb." };
  }
  const builtIn = BUILT_IN_VERBS[language][lemma];
  if (builtIn) return { ok: true, table: unpack(lemma, builtIn), budgetWarning: false };
  const saved = await getSavedVerb(language, lemma);
  if (saved) return { ok: true, table: unpack(lemma, saved), budgetWarning: false };
  // Regular verb: the rules, but only if they give the form actually seen.
  const ruled = ruleTable(language, lemma);
  if (ruled) {
    const table = unpack(lemma, ruled);
    if (hasSeenForm(LANGUAGES[language], table, seen, word)) return { ok: true, table, budgetWarning: false };
  }

  if (freeOnly) return { ok: false, error: "not_free", message: "" };

  const key = `${language}:${lemma}`;
  const running = conjugating.get(key);
  if (running) return running;
  const call = conjugateNew(language, lemma);
  conjugating.set(key, call);
  try {
    return await call;
  } finally {
    conjugating.delete(key);
  }
}

async function conjugateNew(language: keyof typeof LANGUAGES, lemma: string): Promise<ConjugationReply> {
  const settings = await getSettings();
  if (!settings.apiKey) return { ok: false, error: "no_api_key", message: "" };
  const reserve = worstCaseUsd(
    CONJUGATION_MODEL,
    estimateInputTokens(lemma.length, CONJUGATION_PROMPT_TOKENS),
    CONJUGATION_MAX_OUTPUT_TOKENS,
  );
  const spent = (await getSpent()) + reservedUsd;
  if (!checkBudget({ spentUsd: spent, limitUsd: settings.limitUsd }, reserve).ok) {
    return { ok: false, error: "limit_reached", spentUsd: spent, limitUsd: settings.limitUsd };
  }
  reservedUsd += reserve;
  try {
    const { table, usage } = await conjugateWithClaude(settings.apiKey, LANGUAGES[language], lemma);
    await addSpent(costUsd(CONJUGATION_MODEL, usage));
    await saveVerb(language, lemma, pack(table));
    const warn = (await getSpent()) >= settings.limitUsd * 0.8;
    return { ok: true, table: table satisfies VerbTable, budgetWarning: warn };
  } catch (err) {
    if (err instanceof HintError) {
      if (err.usage) await addSpent(costUsd(CONJUGATION_MODEL, err.usage));
      if (err.kind === "account_limit") return { ok: false, error: "account_limit", message: err.message };
      return { ok: false, error: "failed", message: err.message };
    }
    return { ok: false, error: "failed", message: err instanceof Error ? err.message : String(err) };
  } finally {
    reservedUsd -= reserve;
  }
}

/** True if the user has turned the extension on for this page's site. */
/** True for a message from our own home page. */
const fromHome = (url: string | undefined) => url?.startsWith(ext.runtime.getURL("home.html")) ?? false;

async function allowed(url: string): Promise<boolean> {
  try {
    return await ext.permissions.contains({ origins: [`${new URL(url).origin}/*`] });
  } catch {
    return false;
  }
}

const SCRIPT_ID = "reader";

/** Runs the content script on exactly the sites the user has turned on. */
async function syncContentScripts(): Promise<void> {
  const { origins = [] } = await ext.permissions.getAll();
  const matches = pageOrigins(origins);
  const existing = await ext.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  if (!matches.length) {
    if (existing.length) await ext.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
    return;
  }
  const script = { id: SCRIPT_ID, js: ["content.js"], css: ["content.css"], matches, runAt: "document_idle" as const };
  if (existing.length) await ext.scripting.updateContentScripts([script]);
  else await ext.scripting.registerContentScripts([script]);
}

/** A site was just turned on: start the content script in its open tabs,
 *  so the page does not need a reload. */
async function startInOpenTabs(origins: string[]): Promise<void> {
  const tabs = await ext.tabs.query({ url: pageOrigins(origins) });
  for (const tab of tabs) {
    if (tab.id === undefined) continue;
    await ext.scripting.insertCSS({ target: { tabId: tab.id }, files: ["content.css"] }).catch(() => {});
    // The content script ignores a second start in the same page.
    await ext.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] }).catch(() => {});
  }
}

ext.permissions.onAdded.addListener(async ({ origins = [] }) => {
  await syncContentScripts();
  await startInOpenTabs(origins);
});
ext.permissions.onRemoved.addListener(() => void syncContentScripts());
ext.runtime.onInstalled.addListener(() => void migrateStorage().then(syncContentScripts).then(syncNow));
ext.runtime.onStartup.addListener(() => void syncContentScripts().then(syncNow));

// Sync every 15 minutes, and soon after any change to synced data.
ext.alarms.create("sync", { periodInMinutes: 15 });
ext.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "sync") void syncNow();
});
ext.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.dirty && (changes.dirty.newValue as string[] | undefined)?.length) syncSoon();
});

/** Runs an account action and turns its result into a reply. */
function account(action: () => Promise<unknown>, sendResponse: (r: AccountReply) => void): true {
  action()
    .then(() => sendResponse({ ok: true }))
    .catch((err) => sendResponse({ ok: false, message: err instanceof Error ? err.message : String(err) }));
  return true;
}

ext.runtime.onMessage.addListener((msg: Request, sender, sendResponse) => {
  if (msg.type === "lookup") {
    const url = sender.tab?.url ?? msg.url;
    allowed(url)
      .then((ok) =>
        ok
          ? lookup(msg.request, url)
          : ({
              ok: false,
              error: "failed",
              message: "WordRaven is turned off for this site. Turn it on with the toolbar button.",
            } satisfies LookupReply),
      )
      .then(sendResponse);
    return true; // keep the channel open for the async reply
  }
  if (msg.type === "conjugation") {
    const url = sender.tab?.url ?? msg.url;
    // The home page asks too, for the verbs in the word list.
    (fromHome(sender.url) ? Promise.resolve(true) : allowed(url))
      .then((ok) =>
        ok
          ? conjugation(msg.language, msg.lemma, msg.word, msg.seen, msg.freeOnly)
          : ({ ok: false, error: "failed", message: "WordRaven is turned off for this site." } satisfies ConjugationReply),
      )
      .then(sendResponse);
    return true;
  }
  if (msg.type === "flag") {
    void (async () => {
      const settings = await getSettings();
      const language = msg.request.language;
      const level = isLangCode(language) ? settings.languages[language]?.level ?? "" : "";
      await addFlag({
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        lookupId: msg.lookupId,
        url: sender.tab?.url ?? msg.url,
        request: keptRequest({ ...msg.request, level }),
        result: msg.result,
        model: settings.model,
        reasons: msg.reasons,
        note: msg.note.slice(0, 1000),
      });
      sendResponse(true);
    })().catch(() => sendResponse(false));
    return true;
  }
  if (msg.type === "knew") {
    const url = sender.tab?.url ?? msg.url;
    allowed(url)
      .then((ok) => (ok ? knew(msg.item, msg.form, url) : ({ ok: false } satisfies KnewReply)))
      .catch((): KnewReply => ({ ok: false }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "again") {
    const url = sender.tab?.url ?? msg.url;
    allowed(url)
      .then((ok): Promise<LookupReply> | LookupReply => (ok ? again(msg.item, msg.form, url) : { ok: false, error: "failed", message: "" }))
      .catch((err): LookupReply => ({ ok: false, error: "failed", message: String(err) }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "knowAll" || msg.type === "undoKnowAll") {
    allowed(sender.tab?.url ?? msg.url)
      .then(async (ok): Promise<KnowAllReply> => {
        if (!ok) return { ok: false };
        if (msg.type === "knowAll") return knowAll(msg.language, msg.forms);
        await deleteKnown(msg.ids);
        return { ok: true, ids: [] };
      })
      .catch((): KnowAllReply => ({ ok: false }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "review") {
    (fromHome(sender.url) ? review(msg.lookupId, msg.depth, msg.choice) : Promise.resolve<KnewReply>({ ok: false }))
      .catch((): KnewReply => ({ ok: false }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "morePistas") {
    (fromHome(sender.url)
      ? morePistas(msg.lookupIds)
      : Promise.resolve<PistasReply>({ ok: false, error: "failed", message: "Only from the home page." })
    )
      .catch((err): PistasReply => ({ ok: false, error: "failed", message: String(err) }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "badPista") {
    (fromHome(sender.url) ? badPista(msg.lookupId, msg.text) : Promise.resolve())
      .then(() => sendResponse(true))
      .catch(() => sendResponse(false));
    return true;
  }
  if (msg.type === "hintDepth") {
    setHintDepth(msg.id, msg.depth).then(() => sendResponse(null));
    return true;
  }
  // Account and sync: only from the extension's own pages, never from web pages.
  if (["syncStatus", "syncNow", "signInGoogle", "signOut", "deleteAccount"].includes(msg.type)) {
    if (!sender.url?.startsWith(ext.runtime.getURL(""))) return false;
    switch (msg.type) {
      case "syncStatus":
        syncStatus().then(sendResponse);
        return true;
      case "syncNow":
        return account(syncNow, sendResponse);
      case "signInGoogle":
        return account(signInWithGoogle, sendResponse);
      case "signOut":
        return account(signOut, sendResponse);
      case "deleteAccount":
        return account(deleteAccount, sendResponse);
    }
  }
  if (msg.type === "openHome") {
    ext.tabs.create({ url: ext.runtime.getURL("home.html") });
  }
  return false;
});
