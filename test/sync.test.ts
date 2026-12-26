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
  reads: { "d1-es-2026-12-23-0": { id: "d1-es-2026-12-23-0", language: "es", day: "2026-12-23", words: "casa|sol:2" } },
  articles: { a1: { id: "a1", at: "2026-12-23T10:00:00.000Z", language: "es", paragraphs: ["0000000a"] } },
  verbTables: { "es:vencer": { infinitive: "vencer" } as never },
  drills: { "es:tener": { parts: { ind_present: { days: ["2026-12-23"] } } } },
  levels: { ab12: { level: "B1", why: "Vanlige ord", lang: "nb" } },
  spend: { s1: { usd: 0.01, at: "2026-12-21T10:00:00.000Z" } },
  settings: {
    apiKey: "sk-ant-secret",
    model: "claude-haiku-5-5",
    languages: { es: { level: "B1" } },
    native: "nb",
    limitUsd: 10,
    profile: { name: "Ana" },
    goal: 80,
    highlight: true,
    newWords: true, pageSearch: true,
  },
});

test("splitKey keeps colons in the id", () => {
  assert.deepEqual(splitKey("verb:es:vencer"), { kind: "verb", id: "es:vencer" });
  assert.equal(splitKey("nonsense:x"), null);
  assert.equal(splitKey("lookup"), null);
});

test("allKeys lists every record and the settings", () => {
  assert.deepEqual(allKeys(base()), ["lookup:a", "flag:f1", "known:k1", "read:d1-es-2026-12-23-0", "article:a1", "verb:es:vencer", "drill:es:tener", "level:ab12", "spend:s1", "settings:settings"]);
});

test("the API key never leaves the device", () => {
  const row = rowFor(base(), "settings:settings")!;
  assert.equal(JSON.stringify(row).includes("sk-ant"), false);
  assert.deepEqual(row.data, { model: "claude-haiku-5-5", languages: { es: { level: "B1" } }, native: "nb",
    limitUsd: 10, profile: { name: "Ana" }, goal: 80 });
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
    data: { model: "claude-sonnet-5-5", languages: { fr: { level: "A2" } }, limitUsd: -5, goal: 0, apiKey: "sk-ant-other" },
    deleted: false,
  };
  const out = applyRows(base(), [row]).settings;
  assert.equal(out.apiKey, "sk-ant-secret");
  assert.equal(out.model, "claude-sonnet-5-5");
  assert.deepEqual(out.languages, { fr: { level: "A2" } });
  assert.equal(out.limitUsd, 10);
  assert.equal(out.goal, 80);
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

test("the profile syncs; a missing one keeps this device's", () => {
  const row = (profile: unknown): SyncRow => ({ kind: "settings", id: "settings", data: { profile }, deleted: false });
  const after = (profile: unknown) => applyRows(base(), [row(profile)]).settings.profile;
  assert.deepEqual(after({ name: "Bo" }), { name: "Bo" });
  assert.deepEqual(after(undefined), { name: "Ana" });
  // Older versions also sent the animal chosen: not kept.
  assert.deepEqual(after({ name: "Bo", avatar: "owl" }), { name: "Bo" });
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

test("card texts written on two devices, for two levels, are both kept", () => {
  const texts = (explanation: string) => ({ explanation, synonyms: [], gap: "" });
  const mine = { ...lookup("p", "2026-12-20T10:00:00.000Z"), cardTexts: { A1: texts("mine"), A2: texts("both") } };
  const theirs = { ...mine, cardTexts: { A2: texts("theirs"), B1: texts("other") } };
  const row: SyncRow = { kind: "lookup", id: "p", data: theirs as unknown as SyncRow["data"], deleted: false };
  const kept = (pending: string[]) => applyRows({ ...base(), lookups: [mine] }, [row], new Set(pending)).lookups[0]!.cardTexts;
  assert.deepEqual(kept(["lookup:p"]), { A1: texts("mine"), A2: texts("both"), B1: texts("other") });
  assert.deepEqual(kept([]), { A1: texts("mine"), A2: texts("theirs"), B1: texts("other") });
});

test("reading: days of all devices are kept, and paragraphs checked here are never lost", () => {
  const day = { id: "d2-es-2026-12-23-0", language: "es", day: "2026-12-23", words: "mar", articles: true as const, count: 60, goal: 50 };
  const article = (paragraphs: unknown[]) => ({ id: "a1", at: "2026-12-24T10:00:00.000Z", language: "es", paragraphs });
  const rows: SyncRow[] = [
    { kind: "read", id: day.id, data: day, deleted: false },
    { kind: "read", id: "bad", data: { ...day, day: "x" }, deleted: false },
    { kind: "article", id: "a1", data: article(["0000000b", "<b>"]), deleted: false },
  ];
  const got = applyRows(base(), rows);
  assert.deepEqual(Object.keys(got.reads), ["d1-es-2026-12-23-0", day.id]);
  assert.deepEqual(got.articles.a1, { ...article(["0000000b"]), at: "2026-12-23T10:00:00.000Z" });
  assert.deepEqual(applyRows(base(), rows, new Set(["article:a1"])).articles.a1!.paragraphs, ["0000000a", "0000000b"]);
  assert.deepEqual(rowFor(base(), "article:a1")!.data, base().articles.a1);
  assert.deepEqual(rowFor(base(), "read:d1-es-2026-12-23-0")!.data, base().reads["d1-es-2026-12-23-0"]);
});

test("the levels of articles sync, without anything about the article", () => {
  assert.deepEqual(rowFor(base(), "level:ab12"), { kind: "level", id: "ab12", data: { level: "B1", why: "Vanlige ord", lang: "nb" }, deleted: false });
  assert.equal(rowFor(base(), "level:zz"), null);
  const row = (id: string, data: unknown): SyncRow => ({ kind: "level", id, data, deleted: false });
  const got = applyRows(base(), [row("cd34", { level: "C1", why: "Lange setninger", lang: "nb", text: "x" }), row("ef56", { level: "Z9", why: "", lang: "nb" }), row("ab12", { level: "B2", why: "y", lang: "en" })]);
  assert.deepEqual(got.levels, { ab12: { level: "B2", why: "y", lang: "en" }, cd34: { level: "C1", why: "Lange setninger", lang: "nb" } });
  // One checked here and not yet sent stays.
  assert.equal(applyRows(base(), [row("ab12", { level: "B2", why: "y", lang: "en" })], new Set(["level:ab12"])).levels.ab12!.level, "B1");
  const many = applyRows(base(), Array.from({ length: 600 }, (_, i) => row(`n${i}`, { level: "A2", why: "", lang: "en" })));
  assert.deepEqual([Object.keys(many.levels).length, "ab12" in many.levels, "n599" in many.levels], [500, false, true]);
});

test("a finished story syncs, and taking that back does too", () => {
  const at = "2026-12-25T10:00:00.000Z";
  const row = (data: object): SyncRow => ({ kind: "article", id: "a1", data: { ...base().articles.a1!, ...data }, deleted: false, updated_at: at }) as SyncRow;
  const finished = applyRows(base(), [row({ finished: at })], new Set());
  assert.equal(finished.articles.a1!.finished, at);
  assert.equal((rowFor({ ...base(), articles: finished.articles }, "article:a1")!.data as { finished?: string }).finished, at);
  const back = { ...base(), articles: finished.articles };
  assert.equal(applyRows(back, [row({})], new Set()).articles.a1!.finished, undefined);
  // Not sent yet: what was done here counts.
  assert.equal(applyRows(back, [row({})], new Set(["article:a1"])).articles.a1!.finished, at);
  assert.equal(applyRows(base(), [row({ finished: at })], new Set(["article:a1"])).articles.a1!.finished, undefined);
});
