// Background script (service worker in Chrome, event page in Firefox).
// Owns the hint provider, the spending guard and storage writes.
import { canDrill, isPart } from "./shared/drill.ts";
import { ext } from "./shared/ext.ts";
import { hintsFrom, isStory, storyAt, tappedWord } from "./shared/story.ts";
import { storyWords } from "./stories.ts";
import { checkBudget, costUsd, estimateInputTokens, worstCaseUsd, type Usage } from "./shared/budget.ts";
import {
  addFlag,
  addKnown,
  addLookup,
  addSpent,
  checkParagraphs,
  countMarked,
  deleteKnown,
  getCachedHint,
  getLookups,
  getSettings,
  saveDrill,
  getSavedVerb,
  getSavedVerbs,
  getSpent,
  getLevel,
  ravenWith,
  getReads,
  getKnown,
  saveLevel,
  getPeeks,
  savePeek,
  getSummary,
  migrateStorage,
  saveVerb,
  putCachedHint,
  rejectPista,
  saveCardTexts,
  saveEntry,
  saveFinished,
  getSearch,
  saveSearch,
  saveSummary,
  setHintDepth,
  type GoalReached,
  type Settings,
} from "./shared/storage.ts";
import { DECK_MAX, hintKey, hintsOf, translationLang } from "./shared/cards.ts";
import { askedFor, cleanHints, hintPlan, type HintKind } from "./shared/hint-plan.ts";
import { cardLevel, glossKey, glossOf, needsTexts, pistasOf } from "./shared/quiz.ts";
import { cardMessage } from "./hints/card-texts.ts";
import { listed, listEntry } from "./shared/word-list.ts";
import { cleanSearch, findWords, formTyped } from "./shared/search.ts";
import { entryKey, entryOf, entryPlan } from "./shared/entry.ts";
import { SUMMARY_MAX_CHARS, summaryKind } from "./shared/summary.ts";
import { SAMPLE_CHARS } from "./shared/article.ts";
import type { NewItem } from "./shared/avatar.ts";
import { partsOf } from "./shared/compounds.ts";
import { knownForms, knownShare } from "./shared/known-share.ts";
import { oneLine } from "./shared/text.ts";
import { keptRequest } from "./shared/flags.ts";
import type { ConjugationReply, DrillReply, LookupReply, Request, ArticleReply, HeadlinesReply, PageReply, LevelReply, SummaryReply, VerbsReply, VocabularyReply } from "./shared/messages.ts";
import { HintError, type HintProvider } from "./hints/provider.ts";
import {
  claudeProvider,
  CONJUGATION_MAX_OUTPUT_TOKENS,
  CONJUGATION_MODEL,
  CONJUGATION_PROMPT_TOKENS,
  conjugateWithClaude,
  CARD_MAX_OUTPUT_TOKENS,
  CARD_MODEL,
  CARD_PROMPT_TOKENS,
  cardTextsWithClaude,
  ENTRY_MAX_OUTPUT_TOKENS,
  ENTRY_PROMPT_TOKENS,
  entryWithClaude,
  SEARCH_PROMPT_TOKENS,
  searchWithClaude,
  summariseWithClaude,
  LEVEL_PROMPT_TOKENS,
  levelWithClaude,
  SUMMARY_MAX_OUTPUT_TOKENS,
  SUMMARY_PROMPT_TOKENS,
} from "./hints/claude.ts";
import type { FoundWord, HintDepth, HintResult, LookupRequest } from "./shared/types.ts";
import { pageOrigins } from "./shared/sites.ts";
import { isLangCode, LANGUAGES, learningCodes, type LangCode } from "./shared/languages.ts";
import { hasSeenForm, pack, unpack, type PackedTable, type VerbTable } from "./shared/conjugate.ts";
import { ruleTable } from "./shared/rules.ts";
import { deleteAccount, signInWithGoogle, signOut, syncNow, syncSoon, syncStatus } from "./sync/client.ts";
import type { AccountReply, CheckReply, EntryReply, SearchReply, KnewReply, KnowAllReply, CardTextsReply } from "./shared/messages.ts";
import { dayOf, formsOf, itemKey, sharesForms, track, wordKey as lemmaKey } from "./shared/strength.ts";
import { readingOf, readPoints, articleId, isForm, isPrint, isWordKey, NO_PARAGRAPH, plainUrl, wordKey, type Paragraph } from "./shared/reading.ts";
import type { LookupRecord, VerbDetails } from "./shared/types.ts";
import { BUILT_IN_VERBS, ruled } from "./shared/verbs/all.ts";
import { buildVerbIndex, findVerbs } from "./shared/find-verb.ts";
import { lemmaOf, verbIndexOf } from "./shared/lemmas.ts";
import { vocabularyGrowth, vocabularyOf, vocabularySize, type Records } from "./shared/vocabulary.ts";

/** Picks the provider from the settings; null when no API key is set. */
function provider(settings: Settings): HintProvider | null {
  return settings.apiKey ? claudeProvider(settings.apiKey, settings.model) : null;
}

/** Same word in the same sentence, model, level and main language, and the same texts asked for
 *  (in whatever order they are shown), gives the same reply. English is left out, as it was
 *  before there was a choice; "easy" and "gloss" are for the usual hints of a level, and are
 *  there because hints from before those were not the same. */
const cacheKey = (req: LookupRequest, model: string) => {
  const [plan, usual] = [hintPlan(req.level, req.hints), hintPlan(req.level)];
  const kind = askedFor(plan) !== askedFor(usual) ? `asked ${askedFor(plan)}` : usual.easyLine ? "easy" : "gloss";
  return hintKey([model, `${req.level} ${kind} dictionary`, req.language, req.word.toLowerCase(), req.sentence, ...(req.native === "en" ? [] : [req.native])].join("\u0000"));
};

// Worst-case cost of calls still in flight, so parallel lookups cannot
// together slip past the limit.
let reservedUsd = 0;

/** What seeing the first of these hints counts as: the popup opens with it. */
const firstDepth = (hints: Partial<LookupRecord>, level: string, kinds: HintKind[]) => hintsOf(hints, level, kinds)[0]?.depth ?? 1;

async function save(req: LookupRequest, url: string, result: HintResult): Promise<string> {
  const id = crypto.randomUUID();
  const plan = hintPlan(req.level, req.hints);
  const hints = {
    ...(result.hint1 ? { explanation: result.hint1 } : {}),
    ...(result.easy ? { easy: result.easy } : {}),
    ...(result.gloss ? { gloss: result.gloss } : {}),
    ...(plan.synonyms ? { synonyms: result.hint2 } : {}),
    translation: result.hint3,
  };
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
    hintsShown: firstDepth(hints, req.level, plan.kinds),
    ...hints,
    native: req.native,
    level: plan.level,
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

/** Counts words marked as known one by one as read today; `at` are their paragraphs. */
async function countRead(language: string, words: { form: string; at: string }[], url: string): Promise<{ counted: string[]; reached?: GoalReached }> {
  const id = await articleId(url);
  if (!id) return { counted: [] };
  return countMarked({ id, language }, words.map((w) => wordKey(isPrint(w.at) ? w.at : NO_PARAGRAPH, w.form)), true, (await getSettings()).goal);
}

/** Records that the user knew a highlighted word. Free: no call to Claude. */
async function knew(key: string, form: string, at: string, url: string): Promise<KnewReply> {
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
  const { reached } = await countRead(last.language, [{ form, at }], url);
  const told = same.filter((l) => l.translation).at(-1);
  return { ok: true, id, translation: told?.translation ?? null, native: translationLang(told ?? last), ...(reached ? { reached } : {}) };
}

/** The saved hints of a marked word, recorded as a new lookup. Free: no call to Claude. */
async function again(key: string, form: string, url: string): Promise<LookupReply> {
  const none: LookupReply = { ok: false, error: "failed", message: "" };
  const same = (await getLookups()).filter((l) => itemKey(l) === key);
  const last = same.at(-1);
  const settings = await getSettings();
  const profile = last && isLangCode(last.language) ? settings.languages[last.language] : undefined;
  const level = profile?.level;
  if (!last || !level) return none;
  const plan = hintPlan(level, profile.hints);
  // With the hints that go with this level or were chosen, in the user's main language, and not marked as bad.
  const good = (l: LookupRecord) => l.explanation && l.level === plan.level && pistasOf(l, same, plan.level).includes(l.explanation);
  const usable = (l: LookupRecord) =>
    l.translation && translationLang(l) === settings.native &&
    (!plan.explanation || good(l)) && (!plan.synonyms || l.synonyms) && (!plan.kinds.includes("gloss") || glossOf(l, [l], settings.native));
  const all = same.filter(usable);
  const from = (plan.easyLine ? all.filter((l) => l.easy).at(-1) : undefined) ?? all.at(-1);
  if (!from) return none;
  // Only the hints asked for.
  const gloss = plan.gloss ? glossOf(from, same, settings.native) : "";
  const hints = {
    ...(from.explanation && plan.explanation ? { explanation: from.explanation } : {}),
    ...(from.easy && plan.easyLine ? { easy: from.easy } : {}),
    ...(gloss ? { gloss } : {}),
    ...(from.synonyms && plan.synonyms ? { synonyms: from.synonyms } : {}),
    translation: from.translation!,
  };
  const id = crypto.randomUUID();
  const word = wordOf(from);
  await addLookup({
    ...word,
    id,
    at: new Date().toISOString(),
    url,
    formSeen: from.partOfSpeech === "noun" || from.partOfSpeech === "adjective" ? form.slice(0, 80) : from.formSeen,
    hintsShown: firstDepth(hints, level, plan.kinds),
    ...hints,
    native: settings.native,
    level: plan.level,
  });
  const { lemma, partOfSpeech, gender, verb } = word;
  const result: HintResult = {
    hint1: hints.explanation ?? "",
    ...(hints.easy ? { easy: hints.easy } : {}),
    ...(hints.gloss ? { gloss: hints.gloss } : {}),
    hint2: hints.synonyms ?? [],
    hint3: hints.translation,
    lemma,
    partOfSpeech,
    gender,
    verb,
  };
  return { ok: true, id, result, level, kinds: plan.kinds, placeholder: false, budgetWarning: false, source: "saved" };
}

/** Most words in one record: far below the database's 32 KB per record. */
const KNOWN_PER_RECORD = 1000;

/** Records words as known all at once. Free: no call to Claude. */
async function knowAll(language: string, input: string[], places: string[], url: string): Promise<KnowAllReply> {
  if (!isLangCode(language) || !Array.isArray(input) || !Array.isArray(places)) return { ok: false };
  const forms = [...new Set(input)].filter((f) => typeof f === "string" && /^[\p{L}\p{M}]{2,60}$/u.test(f)).slice(0, 20_000);
  if (!forms.length) return { ok: false };
  const at = new Date().toISOString();
  const batches = [];
  for (let i = 0; i < forms.length; i += KNOWN_PER_RECORD) {
    batches.push({ id: crypto.randomUUID(), at, language, forms: forms.slice(i, i + KNOWN_PER_RECORD) });
  }
  await addKnown(batches);
  const place = new Map(input.map((form, i) => [form, places[i] ?? NO_PARAGRAPH]));
  const read = await countRead(language, forms.map((form) => ({ form, at: place.get(form)! })), url);
  return { ok: true, ids: batches.map((b) => b.id), ...read };
}

/** Takes back what knowAll did. */
async function undoKnowAll(language: string, ids: string[], counted: string[], url: string): Promise<KnowAllReply> {
  await deleteKnown(ids);
  const id = await articleId(url);
  const keys = Array.isArray(counted) ? counted.filter(isWordKey) : [];
  if (id && keys.length && isLangCode(language)) await countMarked({ id, language }, keys, false, (await getSettings()).goal);
  return { ok: true, ids: [], counted: [] };
}

/** Checks paragraphs of an article: their words get points. Free: no call to Claude. */
async function check(language: string, input: Paragraph[], prints: string[], on: boolean, url: string): Promise<CheckReply> {
  const id = await articleId(url);
  const settings = await getSettings();
  if (!id || !learningCodes(settings).some((c) => c === language) || !Array.isArray(input) || !Array.isArray(prints)) return { ok: false };
  const paragraphs = input
    .slice(0, 2000)
    .filter((p) => isPrint(p.print) && Array.isArray(p.words))
    .map((p) => ({
      print: p.print,
      words: p.words.slice(0, 5000).filter(isForm),
      count: Number.isSafeInteger(p.count) ? Math.min(Math.max(p.count, 0), 5000) : 0,
    }));
  // One name for the forms of a noun or adjective, and none for a word looked up here.
  const lookups = (await getLookups()).filter((l) => l.language === language);
  const here = plainUrl(url);
  const needed = new Set(lookups.filter((l) => l.hintsShown > 0 && !l.card && plainUrl(l.url) === here).map(itemKey));
  const names = new Map<string, string | null>();
  for (const item of track(lookups).values()) {
    if (!needed.has(item.key) && !sharesForms(item.partOfSpeech)) continue;
    for (const form of formsOf(item)) {
      if (needed.has(item.key)) names.set(form, null);
      else if (!names.has(form)) names.set(form, item.key);
    }
  }
  const group = (form: string) => names.get(form) ?? (names.has(form) ? null : form);
  return { ok: true, ...(await checkParagraphs({ id, language, paragraphs }, prints.filter(isPrint), on, group, settings.goal)) };
}

/** Records a flashcard: the word was met again, with this many hints needed. */
const recordsNow = async (): Promise<Records> => ({ lookups: await getLookups(), known: await getKnown(), reads: await getReads() });
const sizeNow = async (language: LangCode) => vocabularySize(await recordsNow(), language, lemmaOf);

/** The vocabulary and the raven of every language being learned, and the graph of one of them. */
async function vocabulary(graph?: string): Promise<VocabularyReply> {
  const records = await recordsNow();
  const today = dayOf(new Date());
  const of = vocabularyOf(records, today, lemmaOf);
  const sizes: VocabularyReply["sizes"] = {};
  for (const code of learningCodes(await getSettings())) {
    const now = of(code);
    sizes[code] = { ...now, earned: (await ravenWith(code, now.size)).has };
  }
  return { sizes, growth: isLangCode(graph) ? vocabularyGrowth(records, graph, today, lemmaOf) : [] };
}

/** Runs something that can teach the user a word, and tells when this language's raven got a new item
 *  for it. Looked at just before, so what came with sync has no celebration here. */
async function earning<T extends { ok: boolean }>(language: string, work: () => Promise<T>): Promise<T & { item?: NewItem }> {
  if (!isLangCode(language)) return work();
  await ravenWith(language, await sizeNow(language));
  const reply = await work();
  if (!reply.ok) return reply;
  const size = await sizeNow(language);
  const { has: earned, news } = await ravenWith(language, size, true);
  return news ? { ...reply, item: { language, earned, size } } : reply;
}

const languageOf = async (lookupId: string) => (await getLookups()).find((l) => l.id === lookupId)?.language ?? "";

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
let fetchingTexts = false;

/** Card texts for those of these words that have none for the user's level, in one call to
 *  Claude. The cards still to come in the round use them already. */
async function cardTexts(ids: string[]): Promise<CardTextsReply> {
  const lookups = await getLookups();
  const wanted = new Set(ids.slice(0, DECK_MAX));
  const language = lookups.find((l) => wanted.has(l.id))?.language;
  if (fetchingTexts || !isLangCode(language)) return { ok: true, added: 0 };
  const settings = await getSettings();
  const mine = settings.languages[language]?.level ?? "B1";
  // At A1 the cards have explanations in the main language.
  const native = mine === "A1" ? settings.native : undefined;
  const level = cardLevel(mine);
  const requests = lookups.flatMap((lookup) => {
    if (!wanted.has(lookup.id) || lookup.language !== language) return [];
    const key = itemKey(lookup);
    const same = lookups.filter((l) => itemKey(l) === key);
    if (!needsTexts(lookup, same, mine, settings.native)) return [];
    return [{ lookup, known: pistasOf(lookup, same, mine)[0] ?? "", bad: same.flatMap((l) => l.badPistas ?? []) }];
  });
  if (!requests.length) return { ok: true, added: 0 };
  if (!settings.apiKey) return { ok: false, error: "no_api_key", message: "" };
  const reserve = worstCaseUsd(
    CARD_MODEL,
    estimateInputTokens(cardMessage(requests, LANGUAGES[language], native).length, CARD_PROMPT_TOKENS),
    CARD_MAX_OUTPUT_TOKENS,
  );
  const spent = (await getSpent()) + reservedUsd;
  if (!checkBudget({ spentUsd: spent, limitUsd: settings.limitUsd }, reserve).ok) {
    return { ok: false, error: "limit_reached", spentUsd: spent, limitUsd: settings.limitUsd };
  }
  if (fetchingTexts) return { ok: true, added: 0 };
  fetchingTexts = true;
  reservedUsd += reserve;
  try {
    const { texts, usage } = await cardTextsWithClaude(settings.apiKey, LANGUAGES[language], requests, level, native);
    await addSpent(costUsd(CARD_MODEL, usage));
    await saveCardTexts(texts, native ? glossKey(native) : level);
    return { ok: true, added: texts.size };
  } catch (err) {
    if (err instanceof HintError) {
      if (err.usage) await addSpent(costUsd(CARD_MODEL, err.usage));
      return { ok: false, error: err.kind, message: err.message };
    }
    return { ok: false, error: "failed", message: err instanceof Error ? err.message : String(err) };
  } finally {
    fetchingTexts = false;
    reservedUsd -= reserve;
  }
}

/** Entries being written, so opening a word twice does not pay twice. */
const writing = new Map<string, Promise<EntryReply>>();

/** The dictionary entry of a word: the saved one, the translation in the app's own list when that is
 *  all the reader's hints need, or one written now and kept. */
async function entry({ lookupId, word: given }: Extract<Request, { type: "entry" }>): Promise<EntryReply> {
  const [lookups, settings] = [await getLookups(), await getSettings()];
  const own = lookups.find((l) => l.id === lookupId);
  const word = own ?? given;
  const code = word && isLangCode(word.language) ? word.language : null;
  if (!word || !code || word.lemma.length > 80) return { ok: false, error: "failed", message: "The reply had no explanation." };
  const { level, hints } = settings.languages[code] ?? { level: "B1" };
  const plan = entryPlan(level, settings.native, hints);
  const key = entryKey(plan);
  // A word that was never looked up is kept with the searches.
  const searchKey = `${code} ${key}: ${word.lemma}:${word.partOfSpeech}`;
  const saved = entryOf(lookups.filter((l) => lemmaKey(l) === lemmaKey(word)), key) ?? (own ? null : (await getSearch(searchKey))?.[0]?.entry);
  if (saved) return { ok: true, entry: saved, source: "saved" };
  const inList = listEntry(listed(code, word.lemma, word.partOfSpeech, word.gender), settings.native);
  if (inList && !plan.level && !plan.gloss && !plan.synonyms) return { ok: true, entry: inList, source: "list" };
  const name = `${lemmaKey(word)} ${key}`;
  const running = writing.get(name);
  if (running) return running;
  const call = async (): Promise<EntryReply> => {
    const { reply, value } = await paid(settings, ENTRY_PROMPT_TOKENS, word.lemma.length + (own?.translation?.length ?? 0), async (apiKey) => {
      const { entry, usage } = await entryWithClaude(apiKey, LANGUAGES[code], plan, word);
      return { value: entry, usage };
    });
    if (!value) return { ...reply, listed: inList };
    if (own) await saveEntry(own.id, key, value);
    else await saveSearch(searchKey, [{ lemma: word.lemma, partOfSpeech: word.partOfSpeech, gender: word.gender, entry: value }]);
    return { ok: true, entry: value, source: "new" };
  };
  const made = call().finally(() => writing.delete(name));
  writing.set(name, made);
  return made;
}

/** Searches being answered, so pressing twice does not pay twice. */
const searching = new Map<string, Promise<SearchReply>>();

/** The word typed in the search on the home page. Free for the user's own words, for those in the
 *  app's list and all their forms, whose entries come with `entry`, and for what was searched
 *  before. `ask`: Claude, also when the app knows a word like this. */
async function search(language: string, input: string, askClaude = false): Promise<SearchReply> {
  const settings = await getSettings();
  const code = learningCodes(settings).find((c) => c === language);
  const typed = cleanSearch(input);
  if (!code) return { ok: false, error: "failed", message: `"${language}" is not one of your languages.` };
  if (!typed) return { ok: true, words: [], source: "list" };
  const { verbs } = await verbsFor(code, typed);
  const known = askClaude ? [] : findWords(await getLookups(), code, typed, verbs);
  if (known.length) return { ok: true, words: known, source: "list" };
  const parts = askClaude ? null : partsOf(code, typed);
  if (parts) return { ok: true, words: parts.map(({ lemma, partOfSpeech, gender }) => ({ lemma, partOfSpeech, gender })), source: "list", parts: true };
  const withForm = (words: FoundWord[]) => words.map((w) => ({ ...w, ...formTyped(code, typed, w, verbs) }));
  const { level, hints } = settings.languages[code]!;
  const plan = entryPlan(level, settings.native, hints);
  const key = `${code} ${entryKey(plan)}: ${typed}`;
  const before = await getSearch(key);
  if (before) return { ok: true, words: withForm(before), source: "saved" };
  const running = searching.get(key);
  if (running) return running;
  const call = async (): Promise<SearchReply> => {
    const { reply, value } = await paid(settings, SEARCH_PROMPT_TOKENS, typed.length, async (apiKey) => {
      const { words, usage } = await searchWithClaude(apiKey, LANGUAGES[code], plan, typed);
      return { value: words, usage };
    });
    if (!value) return reply;
    // Kept only when there is a word: a mistake would stay.
    if (value.length) await saveSearch(key, value);
    return { ok: true, words: withForm(value), source: "new" };
  };
  const made = call().finally(() => searching.delete(key));
  searching.set(key, made);
  return made;
}

type Refused = Exclude<EntryReply, { ok: true }>;

/** Asks Claude for dictionary texts within the spending limit, and counts what it cost. */
async function paid<T>(
  settings: Settings,
  promptTokens: number,
  chars: number,
  make: (apiKey: string) => Promise<{ value: T; usage: Usage }>,
): Promise<{ value: T; reply?: undefined } | { value?: undefined; reply: Refused }> {
  if (!settings.apiKey) return { reply: { ok: false, error: "no_api_key", message: "" } };
  const reserve = worstCaseUsd(CARD_MODEL, estimateInputTokens(chars, promptTokens), ENTRY_MAX_OUTPUT_TOKENS);
  const spent = (await getSpent()) + reservedUsd;
  if (!checkBudget({ spentUsd: spent, limitUsd: settings.limitUsd }, reserve).ok) {
    return { reply: { ok: false, error: "limit_reached", spentUsd: spent, limitUsd: settings.limitUsd } };
  }
  reservedUsd += reserve;
  try {
    const { value, usage } = await make(settings.apiKey);
    await addSpent(costUsd(CARD_MODEL, usage));
    return { value };
  } catch (err) {
    if (err instanceof HintError) {
      if (err.usage) await addSpent(costUsd(CARD_MODEL, err.usage));
      return { reply: { ok: false, error: err.kind, message: err.message } };
    }
    return { reply: { ok: false, error: "failed", message: err instanceof Error ? err.message : String(err) } };
  } finally {
    reservedUsd -= reserve;
  }
}

/** Takes a text off the flashcards, and lists it with the flagged hints. */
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
    model: text === r.explanation || text === r.gloss || r.synonyms?.join(", ").startsWith(text) ? settings.model : CARD_MODEL,
    reasons: ["other"],
    note: "On a flashcard",
  });
}

/** The hints written for a word in a story: free, and there is no need for an API key. Null for
 *  a phrase that has none, and outside the stories. */
async function storyHints(req: LookupRequest, url: string): Promise<LookupReply | null> {
  const place = storyAt(url);
  const words = place?.language === req.language ? await storyWords(place) : null;
  const tapped = words && tappedWord(words, req.language, req.word, req.paragraph, req.at);
  const word = tapped?.hints;
  const plan = hintPlan(req.level, req.hints);
  const result = word && hintsFrom(word, req.native ?? "en", plan);
  if (!tapped || !word || !result) return null;
  // There is no explanation in the main language: the translation is what comes closest.
  const kinds = [...new Set(plan.kinds.map((k) => (k === "gloss" || (k === "easy" && !result.hint1) || (k === "synonyms" && !result.hint2.length) ? "translation" : k)))];
  // A name is no word to learn; of "l'homme" the word is "homme".
  const id = word.name ? null : await save({ ...req, word: tapped.word }, url, result);
  return { ok: true, id, result, level: req.level, kinds, placeholder: false, budgetWarning: false, source: "story" };
}

async function lookup(input: LookupRequest, url: string): Promise<LookupReply> {
  const settings = await getSettings();
  const code = learningCodes(settings).find((c) => c === input.language);
  const profile = code && settings.languages[code];
  if (!profile) {
    return { ok: false, error: "failed", message: `"${input.language}" is not one of your languages.` };
  }
  const req: LookupRequest = { ...input, level: profile.level, native: settings.native, ...(profile.hints ? { hints: cleanHints(profile.hints, profile.level) } : {}) };
  const { kinds } = hintPlan(req.level, req.hints);
  const own = await storyHints(req, url);
  if (own) return own;
  const p = provider(settings);
  if (!p) return { ok: false, error: "no_api_key", message: "" };

  // A repeated lookup costs nothing: answer from the cache, still record it.
  const key = await cacheKey(req, settings.model);
  const cached = await getCachedHint(key);
  if (cached) {
    const id = await save(req, url, cached);
    return { ok: true, id, result: cached, level: req.level, kinds, placeholder: false, budgetWarning: false, source: "saved" };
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
    if (p.placeholder) return { ok: true, id: null, result, level: req.level, kinds, placeholder: true, budgetWarning: false, source: "new" };
    await putCachedHint(key, result);
    const id = await save(req, url, result);
    return { ok: true, id, result, level: req.level, kinds, placeholder: false, budgetWarning: warn, source: "new" };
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

/** How many of an article's words the user knows, and its level if Claude gave it before. */
async function article(language: string, input: [string, number][], url: string, peek: boolean): Promise<ArticleReply> {
  const code = learningCodes(await getSettings()).find((c) => c === language);
  if (!code || !Array.isArray(input)) return { ok: false };
  const words = input.slice(0, 20_000).filter((w) => Array.isArray(w) && isForm(w[0]) && Number.isSafeInteger(w[1]) && w[1] > 0);
  const reading = readingOf(await getReads());
  const marked = await getKnown();
  const known = marked.filter((b) => b.language === code).flatMap((b) => b.forms);
  const forms = knownForms(track(await getLookups(), reading, marked).values(), code, known, readPoints(reading, code));
  const id = await articleId(url);
  const share = knownShare(words, forms, code);
  if (id && share.total) await savePeek(id, share, peek);
  return { ok: true, share, level: id ? await getLevel(id) : null };
}

/** The headlines among these that the user has looked at, or whose level is known. */
async function headlinesSeen(urls: string[]): Promise<HeadlinesReply> {
  const { peeks, levels } = await getPeeks();
  const seen: HeadlinesReply["seen"] = {};
  if (!Array.isArray(urls) || !(Object.keys(peeks).length || Object.keys(levels).length)) return { seen };
  for (const url of urls.slice(0, 400)) {
    const id = typeof url === "string" ? await articleId(url) : null;
    const [share, level] = id ? [peeks[id] ?? null, levels[id] ?? null] : [null, null];
    if (share || level) seen[url] = { share, level };
  }
  return { seen };
}

/** The most of a page that is read; articles are far smaller. */
const MAX_PAGE_CHARS = 5_000_000;
/** A page of a site that is turned on, as the user gets it: with the login to the site. */
async function page(url: string): Promise<PageReply> {
  const reply = await fetch(url, { credentials: "include", signal: AbortSignal.timeout(20_000) });
  if (!reply.ok || !/html/.test(reply.headers.get("content-type") ?? "")) return { html: null };
  const html = await reply.text();
  return { html: html.length <= MAX_PAGE_CHARS ? html : null };
}

/** Levels being asked for, so pressing twice does not pay twice. */
const judging = new Map<string, Promise<LevelReply>>();

/** How hard an article is. Claude is asked once: its answer is kept under the article's fingerprint. */
async function level(language: string, input: string, url: string): Promise<LevelReply> {
  const settings = await getSettings();
  const code = learningCodes(settings).find((c) => c === language);
  const text = typeof input === "string" ? input.slice(0, SAMPLE_CHARS).trim() : "";
  const id = await articleId(url);
  if (!code || !text || !id) return { ok: false, error: "failed", message: `"${language}" is not one of your languages.` };
  const saved = await getLevel(id);
  if (saved) return { ok: true, level: saved };
  const running = judging.get(id);
  if (running) return running;
  const call = async (): Promise<LevelReply> => {
    const { reply, value } = await paid(settings, LEVEL_PROMPT_TOKENS, text.length, async (apiKey) => {
      const { level, usage } = await levelWithClaude(apiKey, LANGUAGES[code], settings.native, text);
      return { value: level, usage };
    });
    if (!value) return reply;
    await saveLevel(id, value);
    return { ok: true, level: value };
  };
  const made = call().finally(() => judging.delete(id));
  judging.set(id, made);
  return made;
}

/** Summaries being written, so pressing twice does not pay twice. */
const summarising = new Map<string, Promise<SummaryReply>>();

/** The main point of a paragraph. Free when this device has it already. */
async function summary(language: string, input: string): Promise<SummaryReply> {
  const settings = await getSettings();
  const code = learningCodes(settings).find((c) => c === language);
  const profile = code && settings.languages[code];
  const text = typeof input === "string" ? oneLine(input, SUMMARY_MAX_CHARS).trim() : "";
  if (!profile || !text) return { ok: false, error: "failed", message: `"${language}" is not one of your languages.` };
  const kind = summaryKind(profile.level, profile.summary);
  const lang = kind === "main" ? settings.native : code;
  const key = await hintKey(["summary", settings.model, kind, code, lang, text].join("\u0000"));
  const saved = await getSummary(key);
  if (saved) return { ok: true, text: saved, lang };
  const running = summarising.get(key);
  if (running) return running;
  const call = async (): Promise<SummaryReply> => {
    if (!settings.apiKey) return { ok: false, error: "no_api_key", message: "" };
    const { model } = settings;
    const reserve = worstCaseUsd(model, estimateInputTokens(text.length, SUMMARY_PROMPT_TOKENS), SUMMARY_MAX_OUTPUT_TOKENS);
    const spent = (await getSpent()) + reservedUsd;
    if (!checkBudget({ spentUsd: spent, limitUsd: settings.limitUsd }, reserve).ok) {
      return { ok: false, error: "limit_reached", spentUsd: spent, limitUsd: settings.limitUsd };
    }
    reservedUsd += reserve;
    try {
      const { summary, usage } = await summariseWithClaude(settings.apiKey, model, LANGUAGES[code], text, kind, settings.native);
      await addSpent(costUsd(model, usage));
      await saveSummary(key, summary);
      return { ok: true, text: summary, lang };
    } catch (err) {
      if (err instanceof HintError) {
        if (err.usage) await addSpent(costUsd(model, err.usage));
        return { ok: false, error: err.kind, message: err.message };
      }
      return { ok: false, error: "failed", message: err instanceof Error ? err.message : String(err) };
    } finally {
      reservedUsd -= reserve;
    }
  };
  const made = call().finally(() => summarising.delete(key));
  summarising.set(key, made);
  return made;
}

/** The verbs a word can be a form of: those the app knows, and the user's own. Free. */
async function verbsFor(language: string, word: string, sentence?: string): Promise<VerbsReply> {
  if (!isLangCode(language) || typeof word !== "string" || word.length > 40) return { verbs: [] };
  if (!learningCodes(await getSettings()).includes(language)) return { verbs: [] };
  const lang = LANGUAGES[language];
  const index = verbIndexOf(language);
  const saved = await getSavedVerbs(language);
  const lookedUp = (await getLookups()).filter((l) => l.language === language && l.partOfSpeech === "verb").map((l) => l.lemma);
  const own = { ...ruled(language, new Set(lookedUp)), ...saved };
  const where = typeof sentence === "string" ? sentence : "";
  const found = new Map([...findVerbs(lang, word, buildVerbIndex(lang, own), where), ...findVerbs(lang, word, index, where)].map((v) => [v.lemma, v.places]));
  const verbs = [...found].flatMap(([lemma, places]) => {
    const table = BUILT_IN_VERBS[language]?.[lemma] ?? saved[lemma] ?? ruleTable(language, lemma);
    return table ? [{ lemma, places, table: unpack(lemma, table) }] : [];
  });
  return { verbs };
}

/** Saves what was practised in the conjugation quiz. */
async function drilled({ language, lemma, part, written, etre }: Extract<Request, { type: "drill" }>): Promise<DrillReply> {
  if (!isLangCode(language) || !canDrill(language) || !isPart(LANGUAGES[language], part) || !isVerb(lemma)) return { ok: false };
  return { ok: true, drills: await saveDrill(language, lemma, part, written === true, etre === true) };
}

const isVerb = (lemma: string) => lemma.length > 0 && lemma.length <= 40 && /^[\p{L}' -]+$/u.test(lemma);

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
  if (!isLangCode(language) || !isVerb(lemma)) {
    return { ok: false, error: "failed", message: "This does not look like a verb." };
  }
  const builtIn = BUILT_IN_VERBS[language]?.[lemma];
  if (builtIn) return { ok: true, table: unpack(lemma, builtIn), budgetWarning: false, source: "list" };
  const saved = await getSavedVerb(language, lemma);
  if (saved) return { ok: true, table: unpack(lemma, saved), budgetWarning: false, source: "saved" };
  // Regular verb: the rules, but only if they give the form actually seen.
  const ruled = ruleTable(language, lemma);
  if (ruled) {
    const table = unpack(lemma, ruled);
    if (hasSeenForm(LANGUAGES[language], table, seen, word)) return { ok: true, table, budgetWarning: false, source: "list" };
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
    return { ok: true, table: table satisfies VerbTable, budgetWarning: warn, source: "new" };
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

/** True for a message from the page of a story, which is the extension's own. */
const fromStory = (url: string | undefined) => url?.startsWith(ext.runtime.getURL("stories/")) ?? false;
const fromOwn = (url: string | undefined) => fromHome(url) || fromStory(url);
/** The page a message is about: what the browser says, but a story has its own address (addressOf). */
const pageOf = (sender: { url?: string; tab?: { url?: string } }, url: string): string => (fromStory(sender.url) ? url : (sender.tab?.url ?? url));

async function allowed(url: string): Promise<boolean> {
  if (isStory(url)) return true;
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
    const url = pageOf(sender, msg.url);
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
    const url = pageOf(sender, msg.url);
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
  if (msg.type === "verbs") {
    allowed(pageOf(sender, msg.url))
      .then((ok): Promise<VerbsReply> | VerbsReply => (ok ? verbsFor(msg.language, msg.word, msg.sentence) : { verbs: [] }))
      .catch((): VerbsReply => ({ verbs: [] }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "drill") {
    (fromHome(sender.url) ? Promise.resolve(true) : allowed(pageOf(sender, msg.url)))
      .then((ok): Promise<DrillReply> | DrillReply => (ok ? drilled(msg) : { ok: false }))
      .catch((): DrillReply => ({ ok: false }))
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
        url: pageOf(sender, msg.url),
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
    const url = pageOf(sender, msg.url);
    allowed(url)
      .then((ok) => (ok ? earning(msg.item.split(":")[0]!, () => knew(msg.item, msg.form, msg.at, url)) : ({ ok: false } satisfies KnewReply)))
      .catch((): KnewReply => ({ ok: false }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "again") {
    const url = pageOf(sender, msg.url);
    allowed(url)
      .then((ok): Promise<LookupReply> | LookupReply => (ok ? again(msg.item, msg.form, url) : { ok: false, error: "failed", message: "" }))
      .catch((err): LookupReply => ({ ok: false, error: "failed", message: String(err) }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "knowAll" || msg.type === "undoKnowAll") {
    const url = pageOf(sender, msg.url);
    allowed(url)
      .then((ok): Promise<KnowAllReply> | KnowAllReply => {
        if (!ok) return { ok: false };
        if (msg.type === "knowAll") return earning(msg.language, () => knowAll(msg.language, msg.forms, msg.at, url));
        return undoKnowAll(msg.language, msg.ids, msg.counted, url);
      })
      .catch((): KnowAllReply => ({ ok: false }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "check") {
    const url = pageOf(sender, msg.url);
    allowed(url)
      .then((ok): Promise<CheckReply> | CheckReply => (ok ? earning(msg.language, () => check(msg.language, msg.paragraphs, msg.prints, msg.on, url)) : { ok: false }))
      .catch((): CheckReply => ({ ok: false }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "finish") {
    const url = pageOf(sender, msg.url);
    (async () => {
      const id = isStory(url) && isLangCode(msg.language) ? await articleId(url) : null;
      if (id) await saveFinished({ id, language: msg.language }, msg.on === true);
      return id !== null;
    })()
      .catch(() => false)
      .then(sendResponse);
    return true;
  }
  // These may be about an article that is not open, on a site that is turned on too.
  const both = async (url: string) => (await allowed(pageOf(sender, url))) && (await allowed(url));
  if (msg.type === "page") {
    both(msg.url)
      .then((ok): Promise<PageReply> | PageReply => (ok ? page(msg.url) : { html: null }))
      .catch((): PageReply => ({ html: null }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "headlines") {
    allowed(pageOf(sender, msg.url))
      .then((ok): Promise<HeadlinesReply> | HeadlinesReply => (ok ? headlinesSeen(msg.urls) : { seen: {} }))
      .catch((): HeadlinesReply => ({ seen: {} }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "article") {
    both(msg.url)
      .then((ok): Promise<ArticleReply> | ArticleReply => (ok ? article(msg.language, msg.words, msg.url, msg.peek === true) : { ok: false }))
      .catch((): ArticleReply => ({ ok: false }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "level") {
    both(msg.url)
      .then((ok): Promise<LevelReply> | LevelReply =>
        ok ? level(msg.language, msg.text, msg.url) : { ok: false, error: "failed", message: "WordRaven is turned off for this site." },
      )
      .catch((err): LevelReply => ({ ok: false, error: "failed", message: String(err) }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "summary") {
    allowed(pageOf(sender, msg.url))
      .then((ok): Promise<SummaryReply> | SummaryReply =>
        ok ? summary(msg.language, msg.text) : { ok: false, error: "failed", message: "WordRaven is turned off for this site." },
      )
      .catch((err): SummaryReply => ({ ok: false, error: "failed", message: String(err) }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "review") {
    (fromHome(sender.url) ? languageOf(msg.lookupId).then((l) => earning(l, () => review(msg.lookupId, msg.depth, msg.choice))) : Promise.resolve<KnewReply>({ ok: false }))
      .catch((): KnewReply => ({ ok: false }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "vocabulary") {
    if (!fromHome(sender.url)) return false;
    vocabulary(msg.growth)
      .catch((): VocabularyReply => ({ sizes: {}, growth: [] }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "cardTexts") {
    (fromHome(sender.url)
      ? cardTexts(msg.lookupIds)
      : Promise.resolve<CardTextsReply>({ ok: false, error: "failed", message: "Only from the home page." })
    )
      .catch((err): CardTextsReply => ({ ok: false, error: "failed", message: String(err) }))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "search") {
    (fromOwn(sender.url) ? Promise.resolve(true) : allowed(sender.tab?.url ?? ""))
      .then((ok) => (ok ? search(msg.language, msg.text, msg.ask === true) : ({ ok: false, error: "failed", message: "" } satisfies SearchReply)))
      .then(sendResponse);
    return true;
  }
  if (msg.type === "entry") {
    (fromOwn(sender.url) ? Promise.resolve(true) : allowed(sender.tab?.url ?? ""))
      .then((ok) => (ok ? entry(msg) : ({ ok: false, error: "failed", message: "" } satisfies EntryReply)))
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
