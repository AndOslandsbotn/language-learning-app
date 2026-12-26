import { ext } from "./ext.ts";
import { DEFAULT_LIMIT_USD } from "./budget.ts";
import { fillHints, hintKey, withoutSentence, type OldLookup } from "./cards.ts";
import { keptRequest } from "./flags.ts";
import type { CardTexts, DictEntry, FoundWord, FlagRecord, HintDepth, HintResult, KnownBatch, LookupRecord } from "./types.ts";
import type { HintKind } from "./hint-plan.ts";
import type { SummaryKind } from "./summary.ts";
import { LEVELS_MAX, type ArticleLevel, type KnownShare } from "./article.ts";
import { FIRST_LANGUAGES, isNativeCode, nativeFrom, type LangCode, type NativeCode, setReader } from "./languages.ts";
import type { PackedTable } from "./conjugate.ts";
import { addCount, addWords, change, goalProgress, MARKED_PER_ARTICLE, wordsRead, wordsAdded, type Paragraph, type ReadArticle, type ReadDay } from "./reading.ts";
import { drillKey, withResult, type Drills } from "./drill.ts";
import { dayOf } from "./strength.ts";
import { earnedAfter } from "./avatar.ts";
import { applyRows, rowFor, type LocalData, type SyncRow } from "./sync.ts";

// Writes in one context (the background, mostly) run one at a time, so a sync
// merging server data can never drop a lookup saved at the same moment.
let chain: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => {});
  return run;
}

export interface LanguageProfile {
  /** Self-chosen CEFR level for this language, e.g. "B1". */
  level: string;
  /** The hints to give, in order; none for those that go with the level. Read with hintPlan:
   *  0.36 saved a name here. */
  hints?: HintKind[];
  /** How a paragraph is summarised; none for the way that goes with the level. */
  summary?: SummaryKind;
  /** The key of the order (src/shared/orders.ts) that is the raven's title; none for the best one. */
  title?: string;
}

export interface Profile {
  /** The name on the home page; empty means the first name from Google. */
  name: string;
}

export interface Settings {
  /** Anthropic API key. Stored only in this browser's extension storage. */
  apiKey: string;
  model: "claude-haiku-5-5" | "claude-sonnet-5-5";
  /** The languages the user is learning; lookups in other languages are refused. */
  languages: Partial<Record<LangCode, LanguageProfile>>;
  /** The user's main language: translations and the shared pages are in it. */
  native: NativeCode;
  limitUsd: number;
  profile: Profile;
  /** Words to read a day. */
  goal: number;
  /** Mark the user's words on pages. Per device: not synced. */
  highlight: boolean;
  /** Also mark words that are new to the user. Per device: not synced. */
  newWords: boolean;
  /** The search button while reading. Per device: not synced. */
  pageSearch: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  model: "claude-haiku-5-5",
  languages: { es: { level: "B1" }, fr: { level: "B1" } },
  native: "en",
  limitUsd: DEFAULT_LIMIT_USD,
  profile: { name: "" },
  goal: 50,
  highlight: true,
  newWords: true,
  pageSearch: false,
};

/** Version of the stored data. 2: lookups per language, verb forms as codes,
 *  a level per language. 3: spending kept as separate records, so it can sync.
 *  4: hints 1 and 2 kept with each lookup. 5: no paragraphs in flags.
 *  6: no sentences in lookups or in the keys of the hint cache. 7: the levels of articles sync. */
const DATA_VERSION = 7;

/** Brings stored data up to DATA_VERSION. Version 1 lookups and cached hints are
 *  dropped (they used the old verb format and were all marked Spanish); the
 *  API key, model, spending limit and spending are kept. */
export async function migrateStorage(): Promise<void> {
  const { dataVersion, settings } = (await ext.storage.local.get(["dataVersion", "settings"])) as {
    dataVersion?: number;
    settings?: Record<string, unknown>;
  };
  const version = dataVersion ?? 1;
  if (version >= DATA_VERSION) return;
  if (version === 6) {
    // 6 -> 7: send the levels this device has, and fetch everything again: while it had an
    // older version, it passed over those of other devices.
    await locked(async () => {
      const { levels = {}, syncState } = (await ext.storage.local.get(["levels", "syncState"])) as Partial<Stored> & { syncState?: object };
      if (syncState) await ext.storage.local.set({ syncState: { ...syncState, cursor: null } });
      await addDirty(Object.keys(levels).map((id) => `level:${id}`));
      await ext.storage.local.set({ dataVersion: DATA_VERSION });
    });
    return;
  }
  if (version === 2) {
    // 2 -> 3: the spending total becomes one record.
    const { spentUsd } = (await ext.storage.local.get("spentUsd")) as { spentUsd?: number };
    const spend: Record<string, SpendRecord> = {};
    if (spentUsd) spend[crypto.randomUUID()] = { usd: spentUsd, at: new Date().toISOString() };
    await ext.storage.local.set({ spend, dataVersion: 3 });
    await ext.storage.local.remove("spentUsd");
    await markDirty(Object.keys(spend).map((id) => `spend:${id}`));
  }
  if (version >= 2) {
    // 3 -> 4: the hints of earlier lookups are still in the reply cache.
    // 5 -> 6: lookups and the cache lose their sentences.
    // 4 -> 5: flags lose the page text stored with them, here and on the server.
    await locked(async () => {
      const lookups: OldLookup[] = await getLookups();
      const cache = await getHintCache();
      const filled = new Map(fillHints(lookups, cache).map((l) => [l.id, l]));
      const hintCache: Record<string, HintResult> = {};
      for (const [key, hint] of Object.entries(cache)) {
        hintCache[key.includes("\u0000") ? await hintKey(key) : key] = hint;
      }
      const flags = (await getFlags()).map((f) => ({ ...f, request: keptRequest(f.request) }));
      await ext.storage.local.set({
        lookups: lookups.map((l) => withoutSentence(filled.get(l.id) ?? l)),
        hintCache,
        flags,
        dataVersion: DATA_VERSION,
      });
      await addDirty([...lookups.map((l) => `lookup:${l.id}`), ...flags.map((f) => `flag:${f.id}`)]);
    });
    return;
  }
  const next: Partial<Settings> = {};
  if (settings) {
    if (typeof settings.apiKey === "string") next.apiKey = settings.apiKey;
    if (settings.model === "claude-haiku-5-5" || settings.model === "claude-sonnet-5-5") next.model = settings.model;
    if (typeof settings.limitUsd === "number") next.limitUsd = settings.limitUsd;
    const level = typeof settings.level === "string" ? settings.level : "B1";
    next.languages = { es: { level }, fr: { level: "B1" } };
  }
  await ext.storage.local.remove(["lookups", "hintCache", "spentUsd"]);
  // A new install has no settings yet: getSettings then picks the main language.
  await ext.storage.local.set({
    ...(settings ? { settings: { ...DEFAULT_SETTINGS, ...next } } : {}),
    spend: {},
    dataVersion: DATA_VERSION,
  });
}

/** The cost of one Claude call, kept as its own record so that the totals of
 *  several devices add up when they sync. */
export interface SpendRecord {
  usd: number;
  at: string; // ISO 8601 timestamp
}

/** Records changed on this device and not yet sent to the server: "kind:id". */
export type DirtyKey = string;

interface Stored {
  settings: Settings;
  lookups: LookupRecord[];
  spend: Record<string, SpendRecord>;
  dirty: DirtyKey[];
  hintCache: Record<string, HintResult>;
  /** Words found with the search, by language, kind of entry and what was typed. On this device only. */
  searches: Record<string, FoundWord[]>;
  /** Summaries of paragraphs, by a fingerprint. On this device only. */
  summaries: Record<string, string>;
  /** The levels Claude gave, by article (articleId). */
  levels: Record<string, ArticleLevel>;
  /** How many words the user knew in the articles looked at from their headline, by articleId.
   *  On this device only. */
  peeks: Record<string, KnownShare>;
  /** Conjugation tables made by Claude, by "language:lemma". Kept for good. */
  verbTables: Record<string, PackedTable>;
  /** Hints the user flagged as bad, oldest first. */
  flags: FlagRecord[];
  /** Words marked as known in bulk, oldest first. */
  known: KnownBatch[];
  /** The words that got points from checked paragraphs, a record per device, language and
   *  day (src/shared/reading.ts). */
  reads: Record<string, ReadDay>;
  /** The articles with checked paragraphs, by fingerprint. */
  articles: Record<string, ReadArticle>;
  /** What was practised in the conjugation quiz, by "language:lemma" (src/shared/drill.ts). */
  drills: Drills;
  /** This device's own random name, so its counts and those of others add up. Not synced
   *  by itself. */
  device: string;
  /** The last day the user was told that the goal is reached. On this device only. */
  cheered: string;
  /** By language, how many items its raven has, and the most it had a celebration for (or came
   *  with). On this device only. */
  ravens: Partial<Record<string, { has: number; cheered: number }>>;
}

export async function getSettings(): Promise<Settings> {
  const settings = await readSettings();
  setReader(settings); // the texts follow the main language and the levels
  return settings;
}

async function readSettings(): Promise<Settings> {
  const { settings } = (await ext.storage.local.get("settings")) as Partial<Stored>;
  if (!settings) {
    // A new install: the browser's language, and Spanish, French and English to learn. The
    // others are switched on in the settings.
    const native = nativeFrom(ext.i18n?.getUILanguage?.());
    const languages = Object.fromEntries(FIRST_LANGUAGES.filter((c) => c !== native).map((c) => [c, { level: "B1" }]));
    return { ...DEFAULT_SETTINGS, native, languages };
  }
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  if (!isNativeCode(merged.native)) merged.native = "en";
  if (!merged.languages || typeof merged.languages !== "object") merged.languages = DEFAULT_SETTINGS.languages;
  return merged;
}

export function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  return locked(async () => {
    const next = { ...(await getSettings()), ...patch };
    await ext.storage.local.set({ settings: next });
    // The API key and the switches for pages stay on this device; the rest syncs.
    if (Object.keys(patch).some((k) => !["apiKey", "highlight", "newWords", "pageSearch"].includes(k))) await addDirty(["settings:settings"]);
    return next;
  });
}

async function addDirty(keys: DirtyKey[]): Promise<void> {
  if (!keys.length) return;
  const { dirty = [] } = (await ext.storage.local.get("dirty")) as Partial<Stored>;
  const set = new Set(dirty);
  for (const k of keys) set.add(k);
  await ext.storage.local.set({ dirty: [...set] });
}

/** Marks records as changed on this device, for the next sync. */
export function markDirty(keys: DirtyKey[]): Promise<void> {
  return locked(() => addDirty(keys));
}

export async function getDirty(): Promise<DirtyKey[]> {
  const { dirty = [] } = (await ext.storage.local.get("dirty")) as Partial<Stored>;
  return dirty;
}

/** The filter of the word list per language: a step (STEPS in strength.ts), or none for
 *  all words. On this device only. */
export async function getWordFilter(): Promise<Partial<Record<string, number>>> {
  const { wordFilter } = await ext.storage.local.get("wordFilter");
  return (wordFilter as Partial<Record<string, number>>) ?? {};
}
export async function setWordFilter(language: string, step: number | null): Promise<void> {
  const { [language]: _, ...rest } = await getWordFilter();
  await ext.storage.local.set({ wordFilter: step === null ? rest : { ...rest, [language]: step } });
}

/** The part of each language's page that was open last, on this device. */
export async function getLangParts(): Promise<Partial<Record<string, string>>> {
  const { langParts } = await ext.storage.local.get("langParts");
  return (langParts as Partial<Record<string, string>>) ?? {};
}
export async function setLangPart(language: string, part: string): Promise<void> {
  await ext.storage.local.set({ langParts: { ...(await getLangParts()), [language]: part } });
}

/** Forgets keys once the server has them. `sent` is the data they were sent from: a record
 *  changed since then stays marked, or the older one would come back with the next pull. */
export function clearDirty(keys: DirtyKey[], sent?: LocalData): Promise<void> {
  return locked(async () => {
    const now = sent && (await getSyncedData());
    const same = (k: string) => !sent || !now || JSON.stringify(rowFor(sent, k)) === JSON.stringify(rowFor(now, k));
    const done = new Set(keys.filter(same));
    const { dirty = [] } = (await ext.storage.local.get("dirty")) as Partial<Stored>;
    await ext.storage.local.set({ dirty: dirty.filter((k) => !done.has(k)) });
  });
}

/** The synced part of this device's data. */
export async function getSyncedData(): Promise<LocalData> {
  const got = (await ext.storage.local.get(["lookups", "flags", "known", "reads", "articles", "verbTables", "spend", "drills", "levels"])) as Partial<Stored>;
  return {
    lookups: got.lookups ?? [],
    flags: got.flags ?? [],
    known: got.known ?? [],
    reads: got.reads ?? {},
    articles: got.articles ?? {},
    verbTables: got.verbTables ?? {},
    spend: got.spend ?? {},
    drills: got.drills ?? {},
    levels: got.levels ?? {},
    settings: await getSettings(),
  };
}

/** Merges rows from the server into this device's data (see src/shared/sync.ts). */
export function mergeRemote(rows: SyncRow[]): Promise<void> {
  return locked(async () => {
    const { dirty = [] } = (await ext.storage.local.get("dirty")) as Partial<Stored>;
    const merged = applyRows(await getSyncedData(), rows, new Set(dirty));
    await ext.storage.local.set({ ...merged });
  });
}

export async function getLookups(): Promise<LookupRecord[]> {
  const { lookups } = (await ext.storage.local.get("lookups")) as Partial<Stored>;
  return lookups ?? [];
}

export function addLookup(record: LookupRecord): Promise<void> {
  return locked(async () => {
    const lookups = await getLookups();
    lookups.push(record);
    await ext.storage.local.set({ lookups });
    await addDirty([`lookup:${record.id}`]);
  });
}

export function setHintDepth(id: string, depth: HintDepth): Promise<void> {
  return locked(async () => {
    const lookups = await getLookups();
    const rec = lookups.find((l) => l.id === id);
    if (!rec || depth <= rec.hintsShown) return;
    rec.hintsShown = depth;
    await ext.storage.local.set({ lookups });
    await addDirty([`lookup:${id}`]);
  });
}

/** Saves card texts, by lookup id, written for this level. */
export function saveCardTexts(texts: ReadonlyMap<string, CardTexts>, level: string): Promise<void> {
  return locked(async () => {
    const lookups = await getLookups();
    const changed = lookups.filter((l) => texts.has(l.id));
    for (const l of changed) l.cardTexts = { ...l.cardTexts, [level]: texts.get(l.id)! };
    if (!changed.length) return;
    await ext.storage.local.set({ lookups });
    await addDirty(changed.map((l) => `lookup:${l.id}`));
  });
}

/** Keeps the dictionary entry of a word with this lookup. */
export function saveEntry(id: string, key: string, entry: DictEntry): Promise<void> {
  return locked(async () => {
    const lookups = await getLookups();
    const rec = lookups.find((l) => l.id === id);
    if (!rec) return;
    rec.entries = { ...rec.entries, [key]: entry };
    await ext.storage.local.set({ lookups });
    await addDirty([`lookup:${id}`]);
  });
}

/** Keeps a text off the flashcards from now on. */
export function rejectPista(id: string, text: string): Promise<void> {
  return locked(async () => {
    const lookups = await getLookups();
    const rec = lookups.find((l) => l.id === id);
    if (!rec) return;
    rec.badPistas = [...new Set([...(rec.badPistas ?? []), text])];
    await ext.storage.local.set({ lookups });
    await addDirty([`lookup:${id}`]);
  });
}

/** Most hint replies kept for repeated lookups; the oldest go first. */
const HINT_CACHE_MAX = 500;

async function getHintCache(): Promise<Record<string, HintResult>> {
  const { hintCache } = (await ext.storage.local.get("hintCache")) as Partial<Stored>;
  return hintCache ?? {};
}

export async function getCachedHint(key: string): Promise<HintResult | null> {
  return (await getHintCache())[key] ?? null;
}

export async function putCachedHint(key: string, result: HintResult): Promise<void> {
  const cache = await getHintCache();
  delete cache[key]; // re-insert so it counts as newest
  cache[key] = result;
  const keys = Object.keys(cache);
  for (const k of keys.slice(0, Math.max(0, keys.length - HINT_CACHE_MAX))) delete cache[k];
  await ext.storage.local.set({ hintCache: cache });
}

const SUMMARIES_MAX = 300;

/** Searches kept; the oldest go first. */
const SEARCHES_MAX = 300;

export async function getSearch(key: string): Promise<FoundWord[] | null> {
  const { searches } = (await ext.storage.local.get("searches")) as Partial<Stored>;
  return searches?.[key] ?? null;
}

export function saveSearch(key: string, words: FoundWord[]): Promise<void> {
  return locked(async () => {
    const { searches = {} } = (await ext.storage.local.get("searches")) as Partial<Stored>;
    searches[key] = words;
    for (const k of Object.keys(searches).slice(0, -SEARCHES_MAX)) delete searches[k];
    await ext.storage.local.set({ searches });
  });
}

export async function getSummary(key: string): Promise<string | null> {
  const { summaries } = (await ext.storage.local.get("summaries")) as Partial<Stored>;
  return summaries?.[key] ?? null;
}

export function saveSummary(key: string, text: string): Promise<void> {
  return locked(async () => {
    const { summaries = {} } = (await ext.storage.local.get("summaries")) as Partial<Stored>;
    summaries[key] = text;
    for (const k of Object.keys(summaries).slice(0, -SUMMARIES_MAX)) delete summaries[k];
    await ext.storage.local.set({ summaries });
  });
}

/** How many items a language's raven has with this vocabulary. `earning`: the user just earned them;
 *  then `news` says if there is one to celebrate. One that was lost and earned again is no news, nor
 *  is what came with sync or with an update. */
export function ravenWith(language: string, size: number, earning = false): Promise<{ has: number; news: boolean }> {
  return locked(async () => {
    const { ravens = {} } = (await ext.storage.local.get("ravens")) as Partial<Stored>;
    const before = ravens[language] ?? { has: 0, cheered: 0 };
    const has = earnedAfter(before.has, size);
    const news = earning && has > before.cheered;
    const cheered = Math.max(before.cheered, has);
    if (has !== before.has || cheered !== before.cheered) await ext.storage.local.set({ ravens: { ...ravens, [language]: { has, cheered } } });
    return { has, news };
  });
}

export async function getLevel(article: string): Promise<ArticleLevel | null> {
  const { levels } = (await ext.storage.local.get("levels")) as Partial<Stored>;
  return levels?.[article] ?? null;
}

export function saveLevel(article: string, level: ArticleLevel): Promise<void> {
  return locked(async () => {
    const { levels = {} } = (await ext.storage.local.get("levels")) as Partial<Stored>;
    levels[article] = level;
    for (const k of Object.keys(levels).slice(0, -LEVELS_MAX)) delete levels[k];
    await ext.storage.local.set({ levels });
    await addDirty([`level:${article}`]);
  });
}

export async function getPeeks(): Promise<{ peeks: Record<string, KnownShare>; levels: Record<string, ArticleLevel> }> {
  const { peeks = {}, levels = {} } = (await ext.storage.local.get(["peeks", "levels"])) as Partial<Stored>;
  return { peeks, levels };
}

const PEEKS_MAX = 500;
/** Keeps the share for the mark beside the headline. When the article itself is read, only
 *  one that is there is brought up to date (`add` false). */
export function savePeek(article: string, share: KnownShare, add: boolean): Promise<void> {
  return locked(async () => {
    const { peeks = {} } = (await ext.storage.local.get("peeks")) as Partial<Stored>;
    const have = peeks[article];
    if (!have && !add) return;
    if (have?.known === share.known && have.total === share.total) return;
    delete peeks[article]; // to the end: the oldest go first
    peeks[article] = share;
    for (const k of Object.keys(peeks).slice(0, -PEEKS_MAX)) delete peeks[k];
    await ext.storage.local.set({ peeks });
  });
}

export async function getSpent(): Promise<number> {
  const { spend = {} } = (await ext.storage.local.get("spend")) as Partial<Stored>;
  return Object.values(spend).reduce((sum, r) => sum + r.usd, 0);
}

export function addSpent(usd: number): Promise<number> {
  return locked(async () => {
    const { spend = {} } = (await ext.storage.local.get("spend")) as Partial<Stored>;
    const id = crypto.randomUUID();
    spend[id] = { usd, at: new Date().toISOString() };
    await ext.storage.local.set({ spend });
    await addDirty([`spend:${id}`]);
    return Object.values(spend).reduce((sum, r) => sum + r.usd, 0);
  });
}

export async function getSavedVerb(language: string, lemma: string): Promise<PackedTable | null> {
  const { verbTables } = (await ext.storage.local.get("verbTables")) as Partial<Stored>;
  return verbTables?.[`${language}:${lemma}`] ?? null;
}

/** All tables saved for a language, by dictionary form. */
export async function getSavedVerbs(language: string): Promise<Record<string, PackedTable>> {
  const { verbTables = {} } = (await ext.storage.local.get("verbTables")) as Partial<Stored>;
  const mine = Object.entries(verbTables).filter(([key]) => key.startsWith(`${language}:`));
  return Object.fromEntries(mine.map(([key, table]) => [key.slice(language.length + 1), table]));
}

export function saveVerb(language: string, lemma: string, table: PackedTable): Promise<void> {
  return locked(async () => {
    const { verbTables = {} } = (await ext.storage.local.get("verbTables")) as Partial<Stored>;
    verbTables[`${language}:${lemma}`] = table;
    await ext.storage.local.set({ verbTables });
    await addDirty([`verb:${language}:${lemma}`]);
  });
}

export async function getDrills(): Promise<Drills> {
  const { drills } = (await ext.storage.local.get("drills")) as Partial<Stored>;
  return drills ?? {};
}

/** Saves a part of a verb that was practised without a mistake. */
export function saveDrill(language: string, lemma: string, part: string, written: boolean, etre: boolean): Promise<Drills> {
  return locked(async () => {
    const key = drillKey(language, lemma);
    const have = await getDrills();
    const drills = { ...have, [key]: withResult(have[key], part, dayOf(new Date()), written, etre) };
    await ext.storage.local.set({ drills });
    await addDirty([`drill:${key}`]);
    return drills;
  });
}

export async function getKnown(): Promise<KnownBatch[]> {
  const { known } = (await ext.storage.local.get("known")) as Partial<Stored>;
  return known ?? [];
}

export function addKnown(batches: KnownBatch[]): Promise<void> {
  return locked(async () => {
    await ext.storage.local.set({ known: [...(await getKnown()), ...batches] });
    await addDirty(batches.map((b) => `known:${b.id}`));
  });
}

/** Undoes bulk marking. Sent as deleted, so other devices drop it too. */
export function deleteKnown(ids: string[]): Promise<void> {
  return locked(async () => {
    await ext.storage.local.set({ known: (await getKnown()).filter((b) => !ids.includes(b.id)) });
    await addDirty(ids.map((id) => `known:${id}`));
  });
}

export async function getReads(): Promise<Record<string, ReadDay>> {
  const { reads } = (await ext.storage.local.get("reads")) as Partial<Stored>;
  return reads ?? {};
}

export const getArticles = async (): Promise<Record<string, ReadArticle>> =>
  ((await ext.storage.local.get("articles")) as Partial<Stored>).articles ?? {};

export async function getArticle(id: string): Promise<ReadArticle | null> {
  return (await getArticles())[id] ?? null;
}

/** Words read today, and days in a row with the goal reached. */
export type GoalReached = ReturnType<typeof goalProgress>;

/** Saves what was read in an article: `next` changes its record, and gives the words to add
 *  to today's count (or take off) and the points. Returns how far the user is when that
 *  reached the daily `goal`, once a day. */
function saveReading(
  { id, language }: { id: string; language: string },
  goal: number,
  next: (have: ReadArticle) => { article: ReadArticle; words: number; points?: ReadonlyMap<string, number> },
): Promise<GoalReached | undefined> {
  return locked(async () => {
    const got = (await ext.storage.local.get(["reads", "articles", "device", "cheered"])) as Partial<Stored>;
    const { reads = {}, articles = {}, device = crypto.randomUUID().replace(/-/g, "").slice(0, 12) } = got;
    const now = new Date();
    const have = articles[id] ?? { id, at: now.toISOString(), language, paragraphs: [] };
    const { article, words, points = new Map() } = next(have);
    const today = dayOf(now);
    const at = { device, language, today, since: dayOf(have.at) };
    const counted = addCount(reads, at, words, goal);
    const { days, changed } = addWords(counted.days, at, points);
    const progress = goalProgress(days, goal, today);
    const reached = words > 0 && got.cheered !== today && progress.count >= goal && goalProgress(reads, goal, today).count < goal;
    await ext.storage.local.set({
      device,
      reads: days,
      articles: { ...articles, [id]: article },
      ...(reached ? { cheered: today } : {}),
    });
    await addDirty([`article:${id}`, ...new Set([...counted.changed, ...changed].map((d) => `read:${d}` as const))]);
    return reached ? progress : undefined;
  });
}

/** Checks paragraphs of an article (or takes the check back), and gives their words the
 *  points. `paragraphs` are all of the article's; `group` as in wordsRead. Returns the
 *  paragraphs checked now, and `reached` as saveReading does. */
export async function checkParagraphs(
  { paragraphs, ...article }: { id: string; language: string; paragraphs: readonly Paragraph[] },
  prints: readonly string[],
  on: boolean,
  group: (form: string) => string | null,
  goal: number,
): Promise<{ checked: string[]; reached?: GoalReached }> {
  let checked: string[] = [];
  const reached = await saveReading(article, goal, (have) => {
    const before = new Set(have.paragraphs);
    const after = new Set(before);
    for (const p of prints) if (on) after.add(p); else after.delete(p);
    checked = [...after];
    return {
      article: { ...have, paragraphs: checked },
      words: wordsAdded(paragraphs, before, after, have.marked ?? []),
      points: change(wordsRead(paragraphs, before, group), wordsRead(paragraphs, after, group)),
    };
  });
  return { checked, ...(reached ? { reached } : {}) };
}

/** Marks a story as finished, or takes that back. */
export function saveFinished({ id, language }: { id: string; language: string }, on: boolean): Promise<void> {
  return locked(async () => {
    const { articles = {} } = (await ext.storage.local.get("articles")) as Partial<Stored>;
    const now = new Date().toISOString();
    const { finished, ...have } = articles[id] ?? { id, at: now, language, paragraphs: [] };
    await ext.storage.local.set({ articles: { ...articles, [id]: on ? { ...have, finished: finished ?? now } : have } });
    await addDirty([`article:${id}`]);
  });
}

/** Counts words marked as known one by one as read (or takes that back): each once in its
 *  paragraph, and not when that is checked already. `keys` as wordKey makes them. Returns
 *  those that were new, to undo them, and `reached` as saveReading does. */
export async function countMarked(
  article: { id: string; language: string },
  keys: readonly string[],
  on: boolean,
  goal: number,
): Promise<{ counted: string[]; reached?: GoalReached }> {
  let counted: string[] = [];
  const reached = await saveReading(article, goal, (have) => {
    const marked = new Set(have.marked);
    counted = [...new Set(keys)].filter((k) => marked.has(k) !== on);
    if (on) counted = counted.slice(0, Math.max(0, MARKED_PER_ARTICLE - marked.size));
    for (const k of counted) if (on) marked.add(k); else marked.delete(k);
    const words = counted.filter((k) => !have.paragraphs.includes(k.slice(0, 8))).length;
    return { article: { ...have, marked: [...marked] }, words: on ? words : -words };
  });
  return { counted, ...(reached ? { reached } : {}) };
}

export async function getFlags(): Promise<FlagRecord[]> {
  const { flags } = (await ext.storage.local.get("flags")) as Partial<Stored>;
  return flags ?? [];
}

export function addFlag(flag: FlagRecord): Promise<void> {
  return locked(async () => {
    const flags = await getFlags();
    flags.push(flag);
    await ext.storage.local.set({ flags });
    await addDirty([`flag:${flag.id}`]);
  });
}

/** Deletes the flags with these ids; none given deletes them all. */
export function deleteFlags(ids?: string[]): Promise<void> {
  return locked(async () => {
    const all = await getFlags();
    const gone = ids ?? all.map((f) => f.id);
    await ext.storage.local.set({ flags: all.filter((f) => !gone.includes(f.id)) });
    // A flag missing locally is sent as deleted, so other devices drop it too.
    await addDirty(gone.map((id) => `flag:${id}`));
  });
}
