// How this device's data and the server's records are turned into each other.
// Pure functions: the network part is in src/sync/client.ts.
//
// Merge rules:
// - lookups, flags, saved verbs and spending are separate records with their own
//   ids, so devices never overwrite each other: every record from every device is kept;
// - a lookup's hint depth only goes up: the deepest hint shown anywhere wins;
// - words marked as known in bulk are one record per click, so devices add up;
// - the words of a day's reading are written by one device only, so days add up; the
//   paragraphs checked in an article: the last change wins, but a check is never lost
//   to a change made here meanwhile;
// - the level Claude gave an article, by the article's fingerprint: the last one wins;
// - a deleted flag, or bulk marking undone, is sent as deleted, so other devices drop it too;
// - settings: the last device to change them wins. The API key never syncs.
import { LEVELS_MAX, readLevel, type ArticleLevel } from "./article.ts";
import type { PackedTable } from "./conjugate.ts";
import type { Settings, SpendRecord } from "./storage.ts";
import { isNativeCode } from "./languages.ts";
import { withoutSentence } from "./cards.ts";
import { keptRequest } from "./flags.ts";
import { isPrint, isWordKey, MARKED_PER_ARTICLE, type ReadArticle, type ReadDay } from "./reading.ts";
import { mergeDrills, readDrills, type VerbDrills } from "./drill.ts";
import type { FlagRecord, HintDepth, KnownBatch, LookupRecord } from "./types.ts";

export type SyncKind = "lookup" | "flag" | "verb" | "spend" | "settings" | "known" | "read" | "article" | "drill" | "level";
export const SYNC_KINDS: readonly SyncKind[] = ["lookup", "flag", "verb", "spend", "settings", "known", "read", "article", "drill", "level"];

/** A row of the server's records table (supabase/schema.sql). */
export interface SyncRow {
  kind: SyncKind;
  id: string;
  data: unknown;
  deleted: boolean;
  updated_at?: string;
}

/** The synced part of this device's storage. */
export interface LocalData {
  lookups: LookupRecord[];
  flags: FlagRecord[];
  known: KnownBatch[];
  reads: Record<string, ReadDay>;
  articles: Record<string, ReadArticle>;
  verbTables: Record<string, PackedTable>;
  drills: Readonly<Record<string, VerbDrills>>;
  levels: Readonly<Record<string, ArticleLevel>>;
  spend: Record<string, SpendRecord>;
  settings: Settings;
}

/** The settings that sync: all but the API key. */
type SyncedSettings = Pick<Settings, "model" | "languages" | "native" | "limitUsd" | "profile" | "goal">;

export function splitKey(key: string): { kind: SyncKind; id: string } | null {
  const i = key.indexOf(":");
  const kind = key.slice(0, i) as SyncKind;
  return i > 0 && SYNC_KINDS.includes(kind) ? { kind, id: key.slice(i + 1) } : null;
}

/** Every record on this device, as keys: used when a device first signs in. */
export function allKeys(local: LocalData): string[] {
  return [
    ...local.lookups.map((l) => `lookup:${l.id}`),
    ...local.flags.map((f) => `flag:${f.id}`),
    ...local.known.map((b) => `known:${b.id}`),
    ...Object.keys(local.reads).map((id) => `read:${id}`),
    ...Object.keys(local.articles).map((id) => `article:${id}`),
    ...Object.keys(local.verbTables).map((id) => `verb:${id}`),
    ...Object.keys(local.drills).map((id) => `drill:${id}`),
    ...Object.keys(local.levels).map((id) => `level:${id}`),
    ...Object.keys(local.spend).map((id) => `spend:${id}`),
    "settings:settings",
  ];
}

/** The row to send for a changed record. A record no longer on this device is
 *  sent as deleted (only flags and bulk-known words can be deleted). */
export function rowFor(local: LocalData, key: string): SyncRow | null {
  const k = splitKey(key);
  if (!k) return null;
  const gone = { ...k, data: null, deleted: true };
  switch (k.kind) {
    case "lookup": {
      const l = local.lookups.find((x) => x.id === k.id);
      return l ? { ...k, data: l, deleted: false } : null;
    }
    case "flag": {
      const f = local.flags.find((x) => x.id === k.id);
      return f ? { ...k, data: f, deleted: false } : gone;
    }
    case "known": {
      const b = local.known.find((x) => x.id === k.id);
      return b ? { ...k, data: b, deleted: false } : gone;
    }
    case "read": {
      const r = local.reads[k.id];
      return r ? { ...k, data: r, deleted: false } : null;
    }
    case "article": {
      const a = local.articles[k.id];
      return a ? { ...k, data: a, deleted: false } : null;
    }
    case "verb": {
      const v = local.verbTables[k.id];
      return v ? { ...k, data: v, deleted: false } : null;
    }
    case "drill": {
      const v = local.drills[k.id];
      return v ? { ...k, data: v, deleted: false } : null;
    }
    case "level": {
      const l = local.levels[k.id];
      return l ? { ...k, data: l, deleted: false } : null;
    }
    case "spend": {
      const s = local.spend[k.id];
      return s ? { ...k, data: s, deleted: false } : null;
    }
    case "settings": {
      const { model, languages, native, limitUsd, profile, goal } = local.settings;
      const data: SyncedSettings = { model, languages, native, limitUsd, profile, goal };
      return { ...k, data, deleted: false };
    }
  }
}

/** Longest name shown on the home page. */
export const NAME_MAX = 40;

const isCount = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const depthOf = (v: unknown): HintDepth => (v === 0 || v === 2 || v === 3 ? v : 1);

/** Applies rows from the server to this device's data. Records changed here
 *  and not yet sent (`pending`) keep their local version, except that a
 *  lookup's hint depth still takes the higher of the two. */
export function applyRows(local: LocalData, rows: SyncRow[], pending: ReadonlySet<string> = new Set()): LocalData {
  const lookups = new Map(local.lookups.map((l) => [l.id, l]));
  const flags = new Map(local.flags.map((f) => [f.id, f]));
  const known = new Map(local.known.map((b) => [b.id, b]));
  const reads = { ...local.reads };
  const articles = { ...local.articles };
  const verbTables = { ...local.verbTables };
  const drills = { ...local.drills };
  const levels = { ...local.levels };
  const spend = { ...local.spend };
  let settings = local.settings;

  for (const row of rows) {
    const key = `${row.kind}:${row.id}`;
    const mine = pending.has(key);
    const d = row.data;
    switch (row.kind) {
      case "lookup": {
        if (row.deleted || !isObj(d) || typeof d.id !== "string") break;
        // Older versions of WordRaven sent the sentence too: not kept.
        const remote = withoutSentence(d as unknown as LookupRecord);
        const have = lookups.get(row.id);
        const depth = Math.max(have ? depthOf(have.hintsShown) : 0, depthOf(remote.hintsShown)) as HintDepth;
        const next: LookupRecord = { ...(have && mine ? have : remote), hintsShown: depth };
        // Explanations added on another device meanwhile are not lost.
        for (const k of ["morePistas", "badPistas"] as const) {
          const all = [have?.[k], remote[k]].flatMap((v) => (Array.isArray(v) ? v : []));
          if (all.length) next[k] = [...new Set(all)];
        }
        if (have?.pistaLevels || isObj(remote.pistaLevels)) {
          next.pistaLevels = { ...have?.pistaLevels, ...(isObj(remote.pistaLevels) ? remote.pistaLevels : {}) };
        }
        if (have?.cardTexts || isObj(remote.cardTexts)) {
          const theirs = isObj(remote.cardTexts) ? remote.cardTexts : {};
          next.cardTexts = mine ? { ...theirs, ...have?.cardTexts } : { ...have?.cardTexts, ...theirs };
        }
        if (have?.entries || isObj(remote.entries)) {
          const theirs = isObj(remote.entries) ? remote.entries : {};
          next.entries = mine ? { ...theirs, ...have?.entries } : { ...have?.entries, ...theirs };
        }
        lookups.set(row.id, next);
        break;
      }
      case "flag":
        if (mine) break;
        if (row.deleted) flags.delete(row.id);
        else if (isObj(d) && typeof d.id === "string") {
          const f = d as unknown as FlagRecord;
          // Older versions of WordRaven sent the whole paragraph too: not kept.
          if (isObj(f.request)) flags.set(row.id, { ...f, request: keptRequest(f.request) });
        }
        break;
      case "known":
        if (mine) break;
        if (row.deleted) known.delete(row.id);
        else if (isObj(d) && typeof d.at === "string" && typeof d.language === "string" && Array.isArray(d.forms)) {
          const forms = d.forms.filter((f): f is string => typeof f === "string");
          known.set(row.id, { id: row.id, at: d.at, language: d.language, forms });
        }
        break;
      case "read":
        if (!mine && !row.deleted && isObj(d) && typeof d.language === "string" && typeof d.words === "string" && /^\d{4}-\d\d-\d\d$/.test(String(d.day))) {
          reads[row.id] = {
            id: row.id,
            language: d.language,
            day: String(d.day),
            words: d.words,
            ...(isCount(d.count) ? { count: d.count } : {}),
            ...(d.articles === true ? { articles: true as const } : {}),
            ...(isCount(d.goal) ? { goal: d.goal } : {}),
          };
        }
        break;
      case "article":
        if (!row.deleted && isObj(d) && typeof d.at === "string" && typeof d.language === "string" && Array.isArray(d.paragraphs)) {
          const have = articles[row.id];
          const paragraphs = d.paragraphs.filter(isPrint);
          const theirs = Array.isArray(d.marked) ? d.marked.filter(isWordKey) : [];
          const marked = [...new Set([...((mine && have?.marked) || []), ...theirs])].slice(0, MARKED_PER_ARTICLE);
          const finished = (mine && have?.finished) || (typeof d.finished === "string" && !(mine && have) ? d.finished : "");
          articles[row.id] = {
            id: row.id,
            at: have && have.at < d.at ? have.at : d.at,
            language: d.language,
            paragraphs: mine && have ? [...new Set([...have.paragraphs, ...paragraphs])] : paragraphs,
            ...(marked.length ? { marked } : {}),
            ...(finished ? { finished } : {}),
          };
        }
        break;
      case "verb":
        if (!row.deleted && isObj(d) && !mine) verbTables[row.id] = d as PackedTable;
        break;
      case "drill": {
        // Nothing practised is ever taken back: both devices' days count.
        const theirs = row.deleted ? null : readDrills(d);
        if (theirs) drills[row.id] = mergeDrills(drills[row.id], theirs);
        break;
      }
      case "level": {
        const theirs = row.deleted || mine ? null : readLevel(d);
        if (theirs) levels[row.id] = theirs;
        break;
      }
      case "spend":
        if (!row.deleted && isObj(d) && typeof d.usd === "number" && typeof d.at === "string") {
          spend[row.id] = { usd: d.usd, at: d.at };
        }
        break;
      case "settings":
        if (!row.deleted && isObj(d) && !mine) {
          const s = d as Partial<SyncedSettings>;
          settings = {
            ...settings,
            ...(s.model === "claude-haiku-5-5" || s.model === "claude-sonnet-5-5" ? { model: s.model } : {}),
            ...(isObj(s.languages) ? { languages: s.languages } : {}),
            ...(isNativeCode(s.native) ? { native: s.native } : {}),
            ...(typeof s.limitUsd === "number" && s.limitUsd >= 0 ? { limitUsd: s.limitUsd } : {}),
            ...(isCount(s.goal) && s.goal > 0 ? { goal: s.goal } : {}),
            // Older versions of WordRaven send no profile: keep this device's.
            ...(isObj(s.profile) && typeof s.profile.name === "string"
              ? { profile: { name: s.profile.name.slice(0, NAME_MAX) } }
              : {}),
          };
        }
        break;
    }
  }
  for (const id of Object.keys(levels).slice(0, -LEVELS_MAX)) delete levels[id];
  const byTime = <T extends { at: string }>(a: T, b: T) => a.at.localeCompare(b.at);
  return {
    lookups: [...lookups.values()].sort(byTime),
    flags: [...flags.values()].sort(byTime),
    known: [...known.values()].sort(byTime),
    reads,
    articles,
    verbTables,
    drills,
    levels,
    spend,
    settings,
  };
}

/** The newest change time in a batch of rows: where the next pull starts. */
export function newestTime(rows: SyncRow[], since: string | null): string | null {
  return rows.reduce<string | null>((max, r) => (r.updated_at && (!max || r.updated_at > max) ? r.updated_at : max), since);
}
