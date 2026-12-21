import { test } from "node:test";
import assert from "node:assert/strict";
import { allKeys, applyRows, newestTime, rowFor, splitKey, type LocalData, type SyncRow } from "../src/shared/sync.ts";
import type { FlagRecord, LookupRecord } from "../src/shared/types.ts";

const lookup = (id: string, at: string, hintsShown: 1 | 2 | 3 = 1): LookupRecord => ({
  id,
  at,
  url: "https://elpais.com/x",
  language: "es",
  formSeen: "tipos",
  lemma: "tipo",
  partOfSpeech: "noun",
  gender: "masculine",
  verb: null,
  hintsShown,
});

const flag = { id: "f1", at: "2026-12-21T10:00:00.000Z" } as FlagRecord;

const base = (): LocalData => ({
  lookups: [lookup("a", "2026-12-21T10:00:00.000Z")],
  flags: [flag],
  known: [{ id: "k1", at: "2026-12-21T10:00:00.000Z", language: "es", forms: ["casa", "sol"] }],
  verbTables: { "es:vencer": { infinitive: "vencer" } as never },
  spend: { s1: { usd: 0.01, at: "2026-12-21T10:00:00.000Z" } },
  settings: {
    apiKey: "sk-ant-secret",
    model: "claude-haiku-5-5",
    languages: { es: { level: "B1" } },
    native: "nb",
    limitUsd: 10,
    profile: { name: "Ana", avatar: "owl" },
    highlight: true,
    newWords: true,
  },
});

test("splitKey keeps colons in the id", () => {
  assert.deepEqual(splitKey("verb:es:vencer"), { kind: "verb", id: "es:vencer" });
  assert.equal(splitKey("nonsense:x"), null);
  assert.equal(splitKey("lookup"), null);
});

test("allKeys lists every record and the settings", () => {
  assert.deepEqual(allKeys(base()), ["lookup:a", "flag:f1", "known:k1", "verb:es:vencer", "spend:s1", "settings:settings"]);
});

test("the API key never leaves the device", () => {
  const row = rowFor(base(), "settings:settings")!;
  assert.equal(JSON.stringify(row).includes("sk-ant"), false);
  assert.deepEqual(row.data, { model: "claude-haiku-5-5", languages: { es: { level: "B1" } }, native: "nb",
    limitUsd: 10, profile: { name: "Ana", avatar: "owl" } });
});

test("a deleted flag is sent as deleted; a missing lookup is not sent", () => {
  const local = { ...base(), flags: [] };
  assert.deepEqual(rowFor(local, "flag:f1"), { kind: "flag", id: "f1", data: null, deleted: true });
  assert.equal(rowFor(local, "lookup:zzz"), null);
});

test("records from another device are added, in time order", () => {
  const rows: SyncRow[] = [
    { kind: "lookup", id: "b", data: lookup("b", "2026-12-20T09:00:00.000Z"), deleted: false },
    { kind: "spend", id: "s2", data: { usd: 0.02, at: "2026-12-20T09:00:00.000Z" }, deleted: false },
  ];
  const out = applyRows(base(), rows);
  assert.deepEqual(out.lookups.map((l) => l.id), ["b", "a"]);
  assert.deepEqual(Object.keys(out.spend).sort(), ["s1", "s2"]);
});

test("hint depth only goes up, even for a lookup changed here and not yet sent", () => {
  const local = { ...base(), lookups: [lookup("a", "2026-12-21T10:00:00.000Z", 2)] };
  const deeper = applyRows(local, [{ kind: "lookup", id: "a", data: lookup("a", local.lookups[0]!.at, 3), deleted: false }]);
  assert.equal(deeper.lookups[0]!.hintsShown, 3);
  const shallower = applyRows(local, [{ kind: "lookup", id: "a", data: lookup("a", local.lookups[0]!.at, 1), deleted: false }], new Set(["lookup:a"]));
  assert.equal(shallower.lookups[0]!.hintsShown, 2);
});

test("a flag deleted on another device is dropped, unless changed here", () => {
  const row: SyncRow = { kind: "flag", id: "f1", data: null, deleted: true };
  assert.equal(applyRows(base(), [row]).flags.length, 0);
  assert.equal(applyRows(base(), [row], new Set(["flag:f1"])).flags.length, 1);
});

test("synced settings keep this device's API key and ignore bad values", () => {
  const row: SyncRow = {
    kind: "settings",
    id: "settings",
    data: { model: "claude-sonnet-5-5", languages: { fr: { level: "A2" } }, limitUsd: -5, apiKey: "sk-ant-other" },
    deleted: false,
  };
  const out = applyRows(base(), [row]).settings;
  assert.equal(out.apiKey, "sk-ant-secret");
  assert.equal(out.model, "claude-sonnet-5-5");
  assert.deepEqual(out.languages, { fr: { level: "A2" } });
  assert.equal(out.limitUsd, 10);
  // Settings changed here and not yet sent win over the server's.
  assert.equal(applyRows(base(), [row], new Set(["settings:settings"])).settings.model, "claude-haiku-5-5");
});

test("bulk-known words add up between devices, and undoing drops them everywhere", () => {
  const data = { id: "k2", at: "2026-12-20T10:00:00.000Z", language: "fr", forms: ["maison", 7] };
  const added = applyRows(base(), [{ kind: "known", id: "k2", data, deleted: false }]);
  assert.deepEqual(added.known.map((b) => b.forms), [["maison"], ["casa", "sol"]]);
  const gone: SyncRow = { kind: "known", id: "k1", data: null, deleted: true };
  assert.equal(applyRows(base(), [gone]).known.length, 0);
  assert.deepEqual(rowFor({ ...base(), known: [] }, "known:k1"), gone);
});

test("the profile syncs; a missing or unknown one keeps this device's", () => {
  const row = (profile: unknown): SyncRow => ({ kind: "settings", id: "settings", data: { profile }, deleted: false });
  const after = (profile: unknown) => applyRows(base(), [row(profile)]).settings.profile;
  assert.deepEqual(after({ name: "Bo", avatar: "crow" }), { name: "Bo", avatar: "crow" });
  assert.deepEqual(after(undefined), { name: "Ana", avatar: "owl" });
  assert.deepEqual(after({ name: "Bo", avatar: "dragon" }), { name: "Ana", avatar: "owl" });
});

test("malformed rows are ignored", () => {
  const rows = [
    { kind: "lookup", id: "x", data: "junk", deleted: false },
    { kind: "spend", id: "y", data: { usd: "1" }, deleted: false },
  ] as SyncRow[];
  assert.deepEqual(applyRows(base(), rows), base());
});

test("newestTime gives where the next pull starts", () => {
  const rows = [
    { kind: "spend", id: "1", data: null, deleted: false, updated_at: "2026-12-21T10:00:00.000Z" },
    { kind: "spend", id: "2", data: null, deleted: false, updated_at: "2026-12-21T11:00:00.000Z" },
  ] as SyncRow[];
  assert.equal(newestTime(rows, null), "2026-12-21T11:00:00.000Z");
  assert.equal(newestTime([], "2026-12-01T00:00:00.000Z"), "2026-12-01T00:00:00.000Z");
});

test("page text in a flag from an older version is dropped", () => {
  const request = { word: "tipos", sentence: "Suben los tipos.", language: "es", level: "B1" };
  const data = { ...flag, id: "f9", request: { ...request, paragraph: "Todo el texto.", pageTitle: "T", heading: "H" } };
  const next = applyRows(base(), [{ kind: "flag", id: "f9", data, deleted: false }]);
  assert.deepEqual(next.flags.find((f) => f.id === "f9")?.request, request);
});

test("a sentence saved by an older version is dropped", () => {
  const old = lookup("old", "2026-12-20T10:00:00.000Z");
  const data = { ...old, sentence: "El banco subió los tipos." };
  const next = applyRows(base(), [{ kind: "lookup", id: "old", data, deleted: false }]);
  assert.deepEqual(next.lookups.find((l) => l.id === "old"), old);
});

test("explanations added on two devices are both kept", () => {
  const mine = { ...lookup("p", "2026-12-20T10:00:00.000Z"), morePistas: ["uno"], pistaLevels: { uno: "A2" } };
  const theirs = { ...mine, morePistas: ["dos"], pistaLevels: { dos: "B2" }, badPistas: ["mal"] };
  const row = { kind: "lookup", id: "p", data: theirs, deleted: false, updated_at: "2026-12-21T10:00:00.000Z" } as unknown as SyncRow;
  const out = applyRows({ ...base(), lookups: [mine] }, [row], new Set(["lookup:p"])).lookups[0]!;
  assert.deepEqual([out.morePistas, out.badPistas], [["uno", "dos"], ["mal"]]);
  assert.deepEqual(out.pistaLevels, { uno: "A2", dos: "B2" });
});
