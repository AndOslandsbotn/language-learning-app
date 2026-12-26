import { test } from "node:test";
import assert from "node:assert/strict";
import { addCount, addWords, articleId, change, formatWords, goalProgress, isForm, knownFromReading, latestDays, parseWords, readBefore, readPerLanguage, plainUrl, wordsRead, printOf, readingOf, ticksTo, WORDS_PER_RECORD, type Paragraph, type ReadDays } from "../src/shared/reading.ts";
import { wordCount } from "../src/shared/text.ts";
import { learnNames, noNames, phrasesOf, readForms } from "../src/shared/match.ts";
import { track } from "../src/shared/strength.ts";
import type { LookupRecord } from "../src/shared/types.ts";

const paragraphs: Paragraph[] = [
  { print: "a", words: ["casa", "sol"], count: 0 },
  { print: "b", words: ["casa", "mar"], count: 0 },
  { print: "c", words: ["casas", "sol"], count: 0 },
];
const points = (checked: string[], group?: (f: string) => string | null) => Object.fromEntries(wordsRead(paragraphs, new Set(checked), group));

test("a word counts once per article, in however many checked paragraphs it is", () => {
  assert.deepEqual(points([]), {});
  assert.deepEqual(points(["b"]), { casa: 1, mar: 1 });
  assert.deepEqual(points(["a", "b", "c"]), { casa: 1, sol: 1, mar: 1, casas: 1 });
  // The forms of one noun count as one word; a word looked up here does not count.
  const group = (f: string) => (f === "sol" ? null : f === "casas" ? "casa" : f);
  assert.deepEqual(points(["a", "b", "c"], group), { casa: 1, mar: 1 });
});

test("checking and undoing leaves the days as they were", () => {
  const at = { device: "d1", language: "es", today: "2026-12-23", since: "2026-12-23" };
  const one = addWords({}, at, change(new Map(), wordsRead(paragraphs, new Set(["a"]))));
  assert.deepEqual(Object.values(one.days).map((d) => d.words), ["casa|sol"]);
  const two = addWords(one.days, at, change(wordsRead(paragraphs, new Set(["a"])), wordsRead(paragraphs, new Set(["a", "b"]))));
  assert.deepEqual(Object.values(two.days).map((d) => d.words), ["casa|mar|sol"]);
  const back = addWords(two.days, at, change(wordsRead(paragraphs, new Set(["a", "b"])), wordsRead(paragraphs, new Set(["a"]))));
  assert.deepEqual(back.days, one.days);
  assert.deepEqual(back.changed, ["d1-es-2026-12-23-0"]);
});

test("an undo takes from the latest day, not from before the article, nor from other devices", () => {
  const day = (device: string, day: string, words: string) => [`${device}-es-${day}-0`, { id: `${device}-es-${day}-0`, language: "es", day, words, articles: true }] as const;
  const days: ReadDays = Object.fromEntries([day("d1", "2026-12-01", "sol"), day("d1", "2026-12-20", "sol"), day("d1", "2026-12-21", "sol:2"), day("d2", "2026-12-21", "sol:5")]);
  const undo = (n: number) => addWords(days, { device: "d1", language: "es", today: "2026-12-23", since: "2026-12-20" }, new Map([["sol", -n]]));
  assert.deepEqual(undo(1).changed, ["d1-es-2026-12-21-0"]);
  const all = undo(9).days;
  assert.deepEqual(Object.values(all).map((d) => d.words), ["sol", "", "", "sol:5"]);
});

test("a day with very many words takes more than one record", () => {
  const delta = new Map(Array.from({ length: WORDS_PER_RECORD + 5 }, (_, i) => [`w${"abcdefghij"[i % 10]}${String.fromCodePoint(0x4e00 + i)}`, 1]));
  const at = { device: "d", language: "fr", today: "2026-12-23", since: "2026-12-23" };
  const { days } = addWords({}, at, delta);
  assert.deepEqual(Object.values(days).map((d) => parseWords(d.words).size).sort((a, b) => b - a), [WORDS_PER_RECORD, 5]);
  // More points for a word stay in the record it is in.
  assert.equal(readingOf(addWords(days, at, delta).days).get("fr")!.size, WORDS_PER_RECORD + 5);
  assert.ok(Object.values(days).every((d) => new TextEncoder().encode(JSON.stringify(d)).length < 32_768));
});

test("words are stored without their order, and read back", () => {
  const words = new Map([["sol", 3], ["a lo mejor", 1], ["casa", 1]]);
  assert.equal(formatWords(words), "a lo mejor|casa|sol:3");
  assert.deepEqual(new Map([...parseWords("a lo mejor|casa|sol:3")]), new Map([...words].sort()));
  assert.deepEqual([...parseWords("casa:x|sol:-1|")], []);
  for (const bad of ["a|b", "a:1", "x", "", 5, "<b>", "y".repeat(61)]) assert.equal(isForm(bad), false, String(bad));
  for (const good of ["aujourd'hui", "a lo mejor", "él", "peut-être"]) assert.equal(isForm(good), true, good);
});

test("days from before articles were counted: two paragraphs may have been one article", () => {
  const old = { id: "d1-es-2026-12-20-0", language: "es", day: "2026-12-20", words: "casa:2|mar:3|sol" };
  const days: ReadDays = { [old.id]: old };
  const got = (d: ReadDays) => Object.fromEntries([...readingOf(d).get("es")!].map(([f, list]) => [f, list.reduce((n, [, p]) => n + p, 0)]));
  assert.deepEqual(got(days), { casa: 5, mar: 10, sol: 5 });
  // Changing such a day keeps what it was worth, and the words read that day.
  const at = { device: "d1", language: "es", today: "2026-12-20", since: "2026-12-20" };
  const next = addWords(days, at, new Map([["casa", 1], ["sol", -1]])).days;
  assert.deepEqual(next[old.id], { ...old, words: "casa:2|mar:2", articles: true, count: 6 });
  assert.deepEqual(got(next), { casa: 10, mar: 10 });
});

test("two articles make a word known, three when it needed a hint", () => {
  const read = (n: number) => readingOf(Object.fromEntries(Array.from({ length: n }, (_, i) => [`d${i}`, { id: `d${i}`, language: "es", day: `2026-12-1${i}`, words: "sol", articles: true as const }])));
  assert.deepEqual([1, 2].map((n) => knownFromReading(read(n), "es")), [[], ["sol"]]);
  for (const hintsShown of [1, 2, 3] as const) {
    const hinted = { id: "h", at: new Date(2026, 11, 1, 12).toISOString(), url: "", language: "es", formSeen: "sol", lemma: "sol", partOfSpeech: "noun", gender: "masculine", verb: null, hintsShown } as LookupRecord;
    assert.deepEqual([2, 3].map((n) => [...track([hinted], read(n)).values()][0]!.known), [false, true]);
  }
});

test("the articles of all devices add up", () => {
  const rec = (id: string, day: string, words: string) => ({ id, language: "es", day, words, articles: true as const });
  const reading = readingOf({ a: rec("a", "2026-12-01", "sol|mar"), b: rec("b", "2026-12-02", "sol|luz"), c: rec("c", "2026-12-02", "luna") });
  assert.deepEqual(knownFromReading(reading, "es"), ["sol"]);
  assert.deepEqual(knownFromReading(reading, "fr"), []);
});

test("an article is the same with other tracking, and only a fingerprint is kept", async () => {
  const url = "https://www.elpais.com/espana/2026-12-23/una-noticia.html";
  assert.equal(plainUrl(`${url}?utm_source=x&fbclid=y#top`), plainUrl(url));
  assert.equal(plainUrl("https://m.example.com/news/?id=5&ref=a"), "example.com/news?id=5");
  assert.notEqual(plainUrl("https://example.com/?id=5"), plainUrl("https://example.com/?id=6"));
  assert.equal(plainUrl("about:blank"), null);
  assert.match((await articleId(url))!, /^[0-9a-f]{32}$/);
  assert.equal(printOf("¡Hola, Mundo!"), printOf("hola  mundo"));
  assert.notEqual(printOf("hola mundo"), printOf("hola munda"));
  assert.match(printOf(""), /^[0-9a-f]{8}$/);
});

test("the words of a paragraph: no names, numbers or letters; phrases looked up count whole", () => {
  const rec = { id: "1", at: "2026-12-01T12:00:00Z", url: "", language: "es", formSeen: "echamos de menos", lemma: "echar de menos",
    partOfSpeech: "phrase", gender: null, verb: null, hintsShown: 3 } as LookupRecord;
  const text = "Ayer echamos  de menos a María y el sol de Madrid. El sol salió a las 8h, dijo la ONU.";
  const names = noNames();
  learnNames(text, names);
  const phrases = phrasesOf(track([rec]).values(), "es");
  assert.deepEqual(readForms([{ text, before: "" }], names, phrases, "es"), ["ayer", "echamos de menos", "el", "sol", "de", "salió", "las", "dijo", "la"]);
  assert.ok(readForms([{ text, before: "" }], names, new Map(), "es").includes("menos"));
});

test("words are counted as read: names and repeated words too, no numbers or signs", () => {
  assert.equal(wordCount("El alcalde, el señor Pérez-Ruiz, pagó 20 000 € — ¿por qué?"), 8);
  assert.equal(wordCount("L'homme n’est pas là."), 4);
  assert.equal(wordCount(" … 12 "), 0);
});

test("words read are added to today, and taken back from the latest days", () => {
  const at = { device: "d1", language: "es", today: "2026-12-23", since: "2026-12-22" };
  const old: ReadDays = { a: { id: "d1-es-2026-12-22-0", language: "es", day: "2026-12-22", words: "mar|sol:2", count: 30, goal: 20 } };
  const days: ReadDays = { "d1-es-2026-12-22-0": old.a! };
  const one = addCount(days, at, 40, 50);
  assert.deepEqual(one.changed, ["d1-es-2026-12-23-0"]);
  // Its words don't lose the count.
  const two = addWords(one.days, at, new Map([["luz", 1]])).days;
  assert.deepEqual(two["d1-es-2026-12-23-0"], { id: "d1-es-2026-12-23-0", language: "es", day: "2026-12-23", words: "luz", articles: true, count: 40, goal: 50 });
  const back = addCount(two, at, -55, 50);
  assert.deepEqual([back.days["d1-es-2026-12-23-0"]!.count, back.days["d1-es-2026-12-22-0"]!.count], [0, 15]);
  // Not from before the article was first checked, and never below nothing.
  assert.equal(addCount(two, { ...at, since: "2026-12-23" }, -99, 50).days["d1-es-2026-12-22-0"]!.count, 30);
  // A day from before there were counts goes by its points.
  const early: ReadDays = { "d1-es-2026-12-23-0": { id: "d1-es-2026-12-23-0", language: "es", day: "2026-12-23", words: "mar|sol:2" } };
  assert.equal(addCount(early, at, 10, 50).days["d1-es-2026-12-23-0"]!.count, 13);
});

test("the streak: days in a row with the goal reached, all languages and devices together", () => {
  const day = (id: string, d: string, count: number, goal?: number) => ({ [id]: { id, language: id.slice(0, 2), day: d, words: "", count, goal } });
  const past = { ...day("es1", "2026-12-31", 30, 50), ...day("fr1", "2026-12-31", 25, 50), ...day("es2", "2027-01-01", 50, 50), ...day("es0", "2026-12-29", 90, 50) };
  const now = (count: number, goal = 50) => goalProgress({ ...past, ...day("es3", "2027-01-02", count, 50) }, goal, "2027-01-02");
  assert.deepEqual(now(49), { count: 49, streak: 2 }); // still open today
  assert.deepEqual(now(50), { count: 50, streak: 3 });
  // A higher goal is for today: the days before had their own.
  assert.deepEqual(now(60, 200), { count: 60, streak: 2 });
  assert.deepEqual(now(200, 200), { count: 200, streak: 3 });
  assert.deepEqual(goalProgress(past, 50, "2027-01-03"), { count: 0, streak: 0 }); // a day missed
  assert.deepEqual(goalProgress({}, 50, "2027-01-03"), { count: 0, streak: 0 });
  // Days are calendar days: not lost where the clocks change.
  const spring = Object.assign({}, ...["2027-03-27", "2027-03-28", "2027-03-29"].map((d, i) => day(`en${i}`, d, 50)));
  assert.equal(goalProgress(spring, 50, "2027-03-29").streak, 3);
});

test("words per day: every day up to today, each by its own goal", () => {
  const day = (id: string, d: string, count: number, goal: number) => ({ [id]: { id, language: "es", day: d, words: "", count, goal } });
  const few = latestDays({ ...day("a", "2027-01-01", 60, 50), ...day("b", "2026-12-30", 60, 80), ...day("c", "2026-12-30", 10, 80) }, 200, "2027-01-02");
  assert.equal(few.length, 14);
  assert.deepEqual(few.slice(-4), [
    { day: "2026-12-30", count: 70, by: { es: 70 }, reached: false },
    { day: "2026-12-31", count: 0, by: {}, reached: false },
    { day: "2027-01-01", count: 60, by: { es: 60 }, reached: true },
    { day: "2027-01-02", count: 0, by: {}, reached: false },
  ]);
  assert.equal(latestDays({}, 50, "2027-01-02").length, 14);
  assert.equal(latestDays(day("a", "2026-12-10", 5, 50), 50, "2027-01-02")[0]!.day, "2026-12-10");
  const all = latestDays({ ...day("a", "2026-12-04", 5, 50), ...day("b", "2026-11-01", 5, 50) }, 50, "2027-01-02");
  assert.deepEqual([all.length, all[0]!.day], [30, "2026-12-04"]);
});

test("words read in each language: today, the last seven days and all", () => {
  const list: [string, string, number | undefined][] = [["es", "2027-01-02", 40], ["es", "2027-01-02", 5], ["fr", "2027-01-02", 12],
    ["es", "2026-12-27", 100], ["es", "2026-12-26", 1000], ["fr", "2026-11-01", undefined]];
  const days: ReadDays = Object.fromEntries(list.map(([language, day, count], i) =>
    [`d${i}`, { id: `d${i}`, language, day, words: "mer|sol:2", ...(count === undefined ? {} : { count }) }]));
  const got = readPerLanguage(days, "2027-01-02");
  assert.deepEqual(got.get("es"), { today: 45, week: 145, total: 1145 });
  assert.deepEqual(got.get("fr"), { today: 12, week: 12, total: 15 }); // no count: by its points
  assert.equal(got.get("en"), undefined);
  assert.deepEqual(latestDays(days, 50, "2027-01-02").at(-1), { day: "2027-01-02", count: 57, by: { es: 45, fr: 12 }, reached: true });
  assert.deepEqual(Object.keys(readBefore(days, "2027-01-02", 7)), ["d4", "d5"]);
});

test("the axis has a few round numbers and reaches the longest day", () => {
  assert.deepEqual(ticksTo(0), [5, 10]);
  assert.deepEqual(ticksTo(76), [20, 40, 60, 80]);
  assert.deepEqual(ticksTo(1200), [500, 1000, 1500]);
  for (const n of [1, 11, 99, 100, 101, 399, 401, 2500, 9999, 123456]) {
    const ticks = ticksTo(n);
    assert.ok(ticks.length >= 2 && ticks.length <= 4 && ticks.at(-1)! >= n && ticks.every(Number.isInteger), `${n}: ${ticks}`);
  }
});
