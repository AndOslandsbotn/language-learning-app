// The parts of storage.ts that decide what syncing may overwrite, with a storage in memory.
import assert from "node:assert/strict";
import { test } from "node:test";

const saved: Record<string, unknown> = {};
(globalThis as unknown as { browser: unknown }).browser = {
  storage: {
    local: {
      get: async (keys: string | string[]) =>
        structuredClone(Object.fromEntries([keys].flat().flatMap((k) => (k in saved ? [[k, saved[k]]] : [])))),
      set: async (items: Record<string, unknown>) => void Object.assign(saved, structuredClone(items)),
    },
  },
};
const { checkParagraphs, clearDirty, countMarked, getArticle, getDirty, getReads, getSyncedData, mergeRemote, migrateStorage, saveLevel } = await import("../src/shared/storage.ts");
const { applyRows, rowFor } = await import("../src/shared/sync.ts");
const { NO_PARAGRAPH, wordKey } = await import("../src/shared/reading.ts");

const paragraphs = [
  { print: "aaaaaaaa", words: ["casa"], count: 20 },
  { print: "bbbbbbbb", words: ["perro"], count: 30 },
];
const check = (print: string) => checkParagraphs({ id: "article", language: "es", paragraphs }, [print], true, (f) => f, 50);
const count = async () => Object.values(await getReads()).reduce((sum, d) => sum + (d.count ?? 0), 0);

test("a paragraph checked while a sync is sending keeps its words", async () => {
  await check("aaaaaaaa");
  const keys = await getDirty();
  const sent = await getSyncedData();
  const rows = keys.map((k) => rowFor(sent, k)!);
  await check("bbbbbbbb"); // before the server has answered
  await clearDirty(keys, sent);
  await mergeRemote(rows);
  assert.equal(await count(), 50);
  assert.ok((await getDirty()).some((k) => k.startsWith("read:")), "the new count is still to be sent");

  const later = await getSyncedData();
  await clearDirty(await getDirty(), later);
  assert.deepEqual(await getDirty(), []);
});

const fresh = () => Object.keys(saved).forEach((k) => delete saved[k]);
const article = { id: "article", language: "es" };
const mark = (words: string[], at = "aaaaaaaa", on = true) => countMarked(article, words.map((w) => wordKey(at, w)), on, 50);
const uncheck = (print: string) => checkParagraphs({ ...article, paragraphs }, [print], false, (f) => f, 50);

test("a word marked by itself counts, and its paragraph adds only the rest", async () => {
  fresh();
  await mark(["casa", "perro"]);
  assert.equal(await count(), 2);
  assert.deepEqual((await mark(["Casa"])).counted, [], "the same word in the same paragraph");
  assert.equal(await count(), 2);
  await mark(["casa"], NO_PARAGRAPH);
  assert.equal(await count(), 3);
  await check("aaaaaaaa");
  assert.equal(await count(), 21, "the 20 of the paragraph and the one outside it");
  await uncheck("aaaaaaaa");
  assert.equal(await count(), 3);
});

test("a word marked in a checked paragraph adds nothing, also after an undo", async () => {
  fresh();
  await check("aaaaaaaa");
  const { counted } = await mark(["casa"]);
  assert.equal(await count(), 20);
  await countMarked(article, counted, false, 50);
  assert.equal(await count(), 20);
  await uncheck("aaaaaaaa");
  assert.equal(await count(), 0);
});

test("undoing marked words takes them off, but not those counted before", async () => {
  fresh();
  await mark(["casa"]);
  const { counted } = await mark(["casa", "perro", "gato"]);
  assert.equal(await count(), 3);
  await countMarked(article, counted, false, 50);
  assert.equal(await count(), 1);
});

test("marked words reach the goal once a day", async () => {
  fresh();
  await check("bbbbbbbb");
  assert.equal((await mark(Array.from({ length: 19 }, (_, i) => "a".repeat(i + 2)))).reached, undefined);
  assert.deepEqual((await mark(["perro"])).reached, { count: 50, streak: 1 });
  assert.equal((await mark(["gato"])).reached, undefined);
});

test("marked words sync, so another device doesn't count them again", async () => {
  fresh();
  await mark(["casa"]);
  const here = await getSyncedData();
  const row = rowFor(here, "article:article")!;
  const there = applyRows({ ...here, articles: {}, reads: {} }, [row]);
  assert.deepEqual(there.articles.article, await getArticle("article"));
  const bad = { ...row, data: { ...(row.data as object), marked: ["<b>", 5, "aaaaaaaa"] } };
  assert.equal(applyRows({ ...here, articles: {} }, [bad]).articles.article!.marked, undefined);
});

test("levels from before they synced are sent, and those passed over are fetched", async () => {
  fresh();
  const level = { level: "B1", why: "Vanlige ord", lang: "nb" };
  Object.assign(saved, { dataVersion: 6, levels: { ab12: level }, dirty: ["lookup:x"], syncState: { cursor: "2026-12-25T10:00:00Z", lastSync: "z", lastError: null } });
  await migrateStorage();
  assert.deepEqual([saved.dataVersion, saved.dirty, saved.levels], [7, ["lookup:x", "level:ab12"], { ab12: level }]);
  assert.deepEqual(saved.syncState, { cursor: null, lastSync: "z", lastError: null });
  await saveLevel("cd34", { level: "C1", why: "x", lang: "en" });
  assert.ok((await getDirty()).includes("level:cd34"));
});
