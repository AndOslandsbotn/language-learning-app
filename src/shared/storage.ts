import { ext } from "./ext.ts";
import { DEFAULT_LIMIT_USD } from "./budget.ts";
import type { HintDepth, HintResult, LookupRecord } from "./types.ts";

export interface Settings {
  /** Anthropic API key. Stored only in this browser's extension storage. */
  apiKey: string;
  model: "claude-haiku-5-5" | "claude-sonnet-5-5";
  level: string;
  limitUsd: number;
}

export const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  model: "claude-haiku-5-5",
  level: "B1",
  limitUsd: DEFAULT_LIMIT_USD,
};

interface Stored {
  settings: Settings;
  lookups: LookupRecord[];
  spentUsd: number;
  hintCache: Record<string, HintResult>;
}

export async function getSettings(): Promise<Settings> {
  const { settings } = (await ext.storage.local.get("settings")) as Partial<Stored>;
  return { ...DEFAULT_SETTINGS, ...settings };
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
