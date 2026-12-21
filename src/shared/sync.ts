// How this device's data and the server's records are turned into each other.
// Pure functions: the network part is in src/sync/client.ts.
//
// Merge rules:
// - lookups, flags, saved verbs and spending are separate records with their own
//   ids, so devices never overwrite each other: every record from every device is kept;
// - a lookup's hint depth only goes up: the deepest hint shown anywhere wins;
// - words marked as known in bulk are one record per click, so devices add up;
// - a deleted flag, or bulk marking undone, is sent as deleted, so other devices drop it too;
// - settings: the last device to change them wins. The API key never syncs.
import type { PackedTable } from "./conjugate.ts";
import type { Settings, SpendRecord } from "./storage.ts";
import { isAvatarId } from "./avatar.ts";
import { isNativeCode } from "./languages.ts";
import { withoutSentence } from "./cards.ts";
import { keptRequest } from "./flags.ts";
import type { FlagRecord, HintDepth, KnownBatch, LookupRecord } from "./types.ts";

export type SyncKind = "lookup" | "flag" | "verb" | "spend" | "settings" | "known";
export const SYNC_KINDS: readonly SyncKind[] = ["lookup", "flag", "verb", "spend", "settings", "known"];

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
  verbTables: Record<string, PackedTable>;
  spend: Record<string, SpendRecord>;
  settings: Settings;
}

/** The settings that sync: all but the API key. */
type SyncedSettings = Pick<Settings, "model" | "languages" | "native" | "limitUsd" | "profile">;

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
    ...Object.keys(local.verbTables).map((id) => `verb:${id}`),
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
    case "verb": {
      const v = local.verbTables[k.id];
      return v ? { ...k, data: v, deleted: false } : null;
    }
    case "spend": {
      const s = local.spend[k.id];
      return s ? { ...k, data: s, deleted: false } : null;
    }
    case "settings": {
      const { model, languages, native, limitUsd, profile } = local.settings;
      const data: SyncedSettings = { model, languages, native, limitUsd, profile };
      return { ...k, data, deleted: false };
    }
  }
}

/** Longest name shown on the home page. */
export const NAME_MAX = 40;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const depthOf = (v: unknown): HintDepth => (v === 0 || v === 2 || v === 3 ? v : 1);

/** Applies rows from the server to this device's data. Records changed here
 *  and not yet sent (`pending`) keep their local version, except that a
 *  lookup's hint depth still takes the higher of the two. */
export function applyRows(local: LocalData, rows: SyncRow[], pending: ReadonlySet<string> = new Set()): LocalData {
  const lookups = new Map(local.lookups.map((l) => [l.id, l]));
  const flags = new Map(local.flags.map((f) => [f.id, f]));
  const known = new Map(local.known.map((b) => [b.id, b]));
  const verbTables = { ...local.verbTables };
  const spend = { ...local.spend };
  let settings = local.settings;

  for (const row of rows) {
    const key = `${row.kind}:${row.id}`;
    const mine = pending.has(key);
    const d = row.data;
    switch (row.kind) {
      case "lookup": {
        if (row.deleted || !isObj(d) || typeof d.id !== "string") break;
        // Older versions of Ainos sent the sentence too: not kept.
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
        lookups.set(row.id, next);
        break;
      }
      case "flag":
        if (mine) break;
        if (row.deleted) flags.delete(row.id);
        else if (isObj(d) && typeof d.id === "string") {
          const f = d as unknown as FlagRecord;
          // Older versions of Ainos sent the whole paragraph too: not kept.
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
      case "verb":
        if (!row.deleted && isObj(d) && !mine) verbTables[row.id] = d as PackedTable;
        break;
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
            // Older versions of Ainos send no profile: keep this device's.
            ...(isObj(s.profile) && typeof s.profile.name === "string" && isAvatarId(s.profile.avatar)
              ? { profile: { name: s.profile.name.slice(0, NAME_MAX), avatar: s.profile.avatar } }
              : {}),
          };
        }
        break;
    }
  }
  const byTime = <T extends { at: string }>(a: T, b: T) => a.at.localeCompare(b.at);
  return {
    lookups: [...lookups.values()].sort(byTime),
    flags: [...flags.values()].sort(byTime),
    known: [...known.values()].sort(byTime),
    verbTables,
    spend,
    settings,
  };
}

/** The newest change time in a batch of rows: where the next pull starts. */
export function newestTime(rows: SyncRow[], since: string | null): string | null {
  return rows.reduce<string | null>((max, r) => (r.updated_at && (!max || r.updated_at > max) ? r.updated_at : max), since);
}
