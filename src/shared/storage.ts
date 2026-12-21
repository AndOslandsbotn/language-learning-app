import { ext } from "./ext.ts";
import { DEFAULT_LIMIT_USD } from "./budget.ts";
import type { FlagRecord, HintDepth, HintResult, LookupRecord } from "./types.ts";
import type { LangCode } from "./languages.ts";
import type { PackedTable } from "./conjugate.ts";

export interface LanguageProfile {
  /** Self-chosen CEFR level for this language, e.g. "B1". */
  level: string;
}

export interface Settings {
  /** Anthropic API key. Stored only in this browser's extension storage. */
  apiKey: string;
  model: "claude-haiku-5-5" | "claude-sonnet-5-5";
  /** The languages the user is learning; lookups in other languages are refused. */
  languages: Partial<Record<LangCode, LanguageProfile>>;
  limitUsd: number;
}

export const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  model: "claude-haiku-5-5",
  languages: { es: { level: "B1" }, fr: { level: "B1" } },
  limitUsd: DEFAULT_LIMIT_USD,
};

/** Version of the stored data. 2: lookups per language, verb forms as codes,
 *  a level per language. */
const DATA_VERSION = 2;

/** Brings stored data up to DATA_VERSION. Version 1 lookups and cached hints are
 *  dropped (they used the old verb format and were all marked Spanish); the
 *  API key, model, spending limit and spending are kept. */
export async function migrateStorage(): Promise<void> {
  const { dataVersion, settings } = (await ext.storage.local.get(["dataVersion", "settings"])) as {
    dataVersion?: number;
    settings?: Record<string, unknown>;
  };
  if ((dataVersion ?? 1) >= DATA_VERSION) return;
  const next: Partial<Settings> = {};
  if (settings) {
    if (typeof settings.apiKey === "string") next.apiKey = settings.apiKey;
    if (settings.model === "claude-haiku-5-5" || settings.model === "claude-sonnet-5-5") next.model = settings.model;
    if (typeof settings.limitUsd === "number") next.limitUsd = settings.limitUsd;
    const level = typeof settings.level === "string" ? settings.level : "B1";
    next.languages = { es: { level }, fr: { level: "B1" } };
  }
  await ext.storage.local.remove(["lookups", "hintCache"]);
  await ext.storage.local.set({ settings: { ...DEFAULT_SETTINGS, ...next }, dataVersion: DATA_VERSION });
}

interface Stored {
  settings: Settings;
  lookups: LookupRecord[];
  spentUsd: number;
  hintCache: Record<string, HintResult>;
  /** Conjugation tables made by Claude, by "language:lemma". Kept for good. */
  verbTables: Record<string, PackedTable>;
  /** Hints the user flagged as bad, oldest first. */
  flags: FlagRecord[];
}

export async function getSettings(): Promise<Settings> {
  const { settings } = (await ext.storage.local.get("settings")) as Partial<Stored>;
  const merged = { ...DEFAULT_SETTINGS, ...settings };
  if (!merged.languages || typeof merged.languages !== "object") merged.languages = DEFAULT_SETTINGS.languages;
  return merged;
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await ext.storage.local.set({ settings: next });
  return next;
}

export async function getLookups(): Promise<LookupRecord[]> {
  const { lookups } = (await ext.storage.local.get("lookups")) as Partial<Stored>;
  return lookups ?? [];
}

export async function addLookup(record: LookupRecord): Promise<void> {
  const lookups = await getLookups();
  lookups.push(record);
  await ext.storage.local.set({ lookups });
}

export async function setHintDepth(id: string, depth: HintDepth): Promise<void> {
  const lookups = await getLookups();
  const rec = lookups.find((l) => l.id === id);
  if (!rec || depth <= rec.hintsShown) return;
  rec.hintsShown = depth;
  await ext.storage.local.set({ lookups });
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
  const { spentUsd } = (await ext.storage.local.get("spentUsd")) as Partial<Stored>;
  return spentUsd ?? 0;
}

export async function addSpent(usd: number): Promise<number> {
  const next = (await getSpent()) + usd;
  await ext.storage.local.set({ spentUsd: next });
  return next;
}

export async function getSavedVerb(language: string, lemma: string): Promise<PackedTable | null> {
  const { verbTables } = (await ext.storage.local.get("verbTables")) as Partial<Stored>;
  return verbTables?.[`${language}:${lemma}`] ?? null;
}

export async function saveVerb(language: string, lemma: string, table: PackedTable): Promise<void> {
  const { verbTables = {} } = (await ext.storage.local.get("verbTables")) as Partial<Stored>;
  verbTables[`${language}:${lemma}`] = table;
  await ext.storage.local.set({ verbTables });
}

export async function getFlags(): Promise<FlagRecord[]> {
  const { flags } = (await ext.storage.local.get("flags")) as Partial<Stored>;
  return flags ?? [];
}

export async function addFlag(flag: FlagRecord): Promise<void> {
  const flags = await getFlags();
  flags.push(flag);
  await ext.storage.local.set({ flags });
}

/** Deletes the flags with these ids; none given deletes them all. */
export async function deleteFlags(ids?: string[]): Promise<void> {
  const flags = ids ? (await getFlags()).filter((f) => !ids.includes(f.id)) : [];
  await ext.storage.local.set({ flags });
}
