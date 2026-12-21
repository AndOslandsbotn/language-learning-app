import { ext } from "./ext.ts";
import { DEFAULT_LIMIT_USD } from "./budget.ts";
import { fillHints, hintKey, withoutSentence, type OldLookup } from "./cards.ts";
import { keptRequest } from "./flags.ts";
import type { FlagRecord, HintDepth, HintResult, KnownBatch, LookupRecord } from "./types.ts";
import { isNativeCode, LANGUAGE_CODES, nativeFrom, type LangCode, type NativeCode } from "./languages.ts";
import type { PackedTable } from "./conjugate.ts";
import { applyRows, type LocalData, type SyncRow } from "./sync.ts";
import type { AvatarId } from "./avatar.ts";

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
}

export interface Profile {
  /** The name on the home page; empty means the first name from Google. */
  name: string;
  avatar: AvatarId;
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
  /** Mark the user's words on pages. Per device: not synced. */
  highlight: boolean;
  /** Also mark words that are new to the user. Per device: not synced. */
  newWords: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  model: "claude-haiku-5-5",
  languages: { es: { level: "B1" }, fr: { level: "B1" } },
  native: "en",
  limitUsd: DEFAULT_LIMIT_USD,
  profile: { name: "", avatar: "fox" },
  highlight: true,
  newWords: true,
};

/** Version of the stored data. 2: lookups per language, verb forms as codes,
 *  a level per language. 3: spending kept as separate records, so it can sync.
 *  4: hints 1 and 2 kept with each lookup. 5: no paragraphs in flags.
 *  6: no sentences in lookups or in the keys of the hint cache. */
const DATA_VERSION = 6;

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
  /** Conjugation tables made by Claude, by "language:lemma". Kept for good. */
  verbTables: Record<string, PackedTable>;
  /** Hints the user flagged as bad, oldest first. */
  flags: FlagRecord[];
  /** Words marked as known in bulk, oldest first. */
  known: KnownBatch[];
}

export async function getSettings(): Promise<Settings> {
  const { settings } = (await ext.storage.local.get("settings")) as Partial<Stored>;
  if (!settings) {
    // A new install: the browser's language, and every other language to learn.
    const native = nativeFrom(ext.i18n?.getUILanguage?.());
    const languages = Object.fromEntries(LANGUAGE_CODES.filter((c) => c !== native).map((c) => [c, { level: "B1" }]));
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
    // The API key and the highlight switches stay on this device; the rest syncs.
    if (Object.keys(patch).some((k) => !["apiKey", "highlight", "newWords"].includes(k))) await addDirty(["settings:settings"]);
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

/** Forgets keys once the server has them. A key changed again meanwhile is
 *  marked again by its write, so nothing is lost. */
export function clearDirty(keys: DirtyKey[]): Promise<void> {
  return locked(async () => {
    const done = new Set(keys);
    const { dirty = [] } = (await ext.storage.local.get("dirty")) as Partial<Stored>;
    await ext.storage.local.set({ dirty: dirty.filter((k) => !done.has(k)) });
  });
}

/** The synced part of this device's data. */
export async function getSyncedData(): Promise<LocalData> {
  const got = (await ext.storage.local.get(["lookups", "flags", "known", "verbTables", "spend"])) as Partial<Stored>;
  return {
    lookups: got.lookups ?? [],
    flags: got.flags ?? [],
    known: got.known ?? [],
    verbTables: got.verbTables ?? {},
    spend: got.spend ?? {},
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

/** Adds new explanations, by lookup id, written for this level. */
export function addPistas(texts: ReadonlyMap<string, string>, level: string): Promise<void> {
  return locked(async () => {
    const lookups = await getLookups();
    const changed = lookups.filter((l) => texts.has(l.id));
    for (const l of changed) {
      const text = texts.get(l.id)!;
      l.morePistas = [...new Set([...(l.morePistas ?? []), text])];
      l.pistaLevels = { ...l.pistaLevels, [text]: level };
    }
    if (!changed.length) return;
    await ext.storage.local.set({ lookups });
    await addDirty(changed.map((l) => `lookup:${l.id}`));
  });
}

/** Keeps an explanation off the flashcards from now on. */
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

export function saveVerb(language: string, lemma: string, table: PackedTable): Promise<void> {
  return locked(async () => {
    const { verbTables = {} } = (await ext.storage.local.get("verbTables")) as Partial<Stored>;
    verbTables[`${language}:${lemma}`] = table;
    await ext.storage.local.set({ verbTables });
    await addDirty([`verb:${language}:${lemma}`]);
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
