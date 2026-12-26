// The paragraphs the user has checked as read and understood, and the words in them.
// Pure functions; storage is in storage.ts, the check marks on the page in check-mark.ts.
//
// Two kinds of records, neither with any text or address in it:
// - the words of a day: which words were in checked paragraphs, and in how many articles.
//   One device's day and language is one record, so devices add up and never overwrite
//   each other;
// - an article: a fingerprint of its address, and of the paragraphs checked in it, so
//   that opening it again shows them and counts nothing twice.
import type { Reading } from "./strength.ts";
import { MAX_POINTS } from "./strength.ts";

export interface ReadDay {
  /** "device-language-day-part" */
  id: string;
  language: string;
  /** YYYY-MM-DD, the user's own calendar day. */
  day: string;
  /** The words with the number of articles they were read in: "casa|perro:2" (1 when missing). */
  words: string;
  /** Missing on days from before version 0.29, which counted paragraphs, at most two per
   *  article: articlesIn makes articles of them. */
  articles?: true;
  /** All words in the paragraphs checked, each time they are there. Missing on days before
   *  there was a goal: the numbers of its words stand in for it. */
  count?: number;
  /** The daily goal when it was last counted, so a new goal doesn't change earlier days. */
  goal?: number;
}

export interface ReadArticle {
  /** Fingerprint of the address (articleId). */
  id: string;
  /** When its first paragraph was checked. */
  at: string;
  language: string;
  /** Fingerprints of the paragraphs checked. */
  paragraphs: string[];
  /** The words marked as known one by one, and so counted as read: wordKey of each. */
  marked?: string[];
  /** When the user said that they had finished it: only for the stories in the app. */
  finished?: string;
}

export type ReadDays = Record<string, ReadDay>;

/** The points a word gets from one article, in however many of its paragraphs it is. Two
 *  articles make a word known; one that needed a hint starts below 0, so it takes three. */
export const POINTS_PER_ARTICLE = 5;
/** Most words in one record: far below the database's 32 KB per record. */
export const WORDS_PER_RECORD = 1500;

/** A word or phrase as counted. */
export const isForm = (f: unknown): f is string => typeof f === "string" && f.length <= 60 && /^[\p{L}\p{M}][\p{L}\p{M}' -]*[\p{L}\p{M}]$/u.test(f);
export const isPrint = (p: unknown): p is string => typeof p === "string" && /^[0-9a-f]{8}$/.test(p);
export const isWordKey = (k: unknown): k is string => typeof k === "string" && /^[0-9a-f]{16}$/.test(k);

/** Stands for the paragraph of a word that is in none: in a headline, or on a front page. */
export const NO_PARAGRAPH = "00000000";
/** Most words of one article counted one by one: keeps its record below the database's
 *  32 KB. The others count when their paragraph is checked. */
export const MARKED_PER_ARTICLE = 1000;
/** A word marked in a paragraph: both fingerprints. The word counts once there. */
export const wordKey = (paragraph: string, word: string): string => paragraph + printOf(word);

/** A paragraph's fingerprint: of its letters only, so spaces and punctuation that differ
 *  between the phone's and the desktop's page don't matter. */
export function printOf(text: string): string {
  let hash = 0x811c9dc5;
  for (const [c] of text.normalize("NFC").toLowerCase().matchAll(/\p{L}/gu)) {
    hash = Math.imul(hash ^ c.codePointAt(0)!, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** Parts of an address that say which article it is; all others are for tracking and the like. */
const ARTICLE_PARAMS = ["id", "p", "article", "articleid", "story", "storyid", "newsid"];

/** An article's address without what differs between visits; null for no web page. */
export function plainUrl(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol)) return null;
  const params = [...u.searchParams].filter(([k]) => ARTICLE_PARAMS.includes(k.toLowerCase())).map(([k, v]) => `${k.toLowerCase()}=${v}`);
  return `${u.hostname.replace(/^(www|m)\./, "")}${u.pathname.replace(/\/+$/, "")}${params.length ? `?${params.sort().join("&")}` : ""}`;
}

/** The fingerprint an article is kept under. */
export async function articleId(url: string): Promise<string | null> {
  const plain = plainUrl(url);
  if (plain === null) return null;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(plain));
  return [...new Uint8Array(hash).slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface Paragraph {
  print: string;
  /** Its words, each once (readForms in match.ts). */
  words: string[];
  /** All its words, names and repeated words too (wordCount). */
  count: number;
}

/** How many words were read when these paragraphs are checked, or fewer than nothing when a
 *  check is taken back. Words of theirs that were counted one by one stay counted, once. */
export function wordsAdded(
  paragraphs: readonly Paragraph[],
  before: ReadonlySet<string>,
  after: ReadonlySet<string>,
  marked: Iterable<string>,
): number {
  const counted = new Map<string, number>();
  for (const key of marked) counted.set(key.slice(0, 8), (counted.get(key.slice(0, 8)) ?? 0) + 1);
  const rest = new Map(paragraphs.map((p) => [p.print, Math.max(0, p.count - (counted.get(p.print) ?? 0))]));
  const sum = (some: ReadonlySet<string>, others: ReadonlySet<string>) =>
    [...some].reduce((n, p) => n + (others.has(p) ? 0 : (rest.get(p) ?? 0)), 0);
  return sum(after, before) - sum(before, after);
}

/** The words read in an article with these paragraphs checked, each as 1 article. `group`
 *  gives forms of one noun the same name, so only one of them counts; null leaves a word
 *  out: it was looked up in this article. */
export function wordsRead(
  paragraphs: readonly Paragraph[],
  checked: ReadonlySet<string>,
  group: (form: string) => string | null = (f) => f,
): Map<string, number> {
  const read = new Map<string, number>();
  const given = new Set<string>();
  for (const { print, words } of paragraphs) {
    if (!checked.has(print)) continue;
    for (const form of words) {
      const name = group(form);
      if (name === null || given.has(name)) continue;
      given.add(name);
      read.set(form, 1);
    }
  }
  return read;
}

/** What to add to (or take from) each word when what was read of an article changes. */
export function change(before: ReadonlyMap<string, number>, after: ReadonlyMap<string, number>): Map<string, number> {
  const delta = new Map<string, number>();
  for (const form of new Set([...before.keys(), ...after.keys()])) {
    const n = (after.get(form) ?? 0) - (before.get(form) ?? 0);
    if (n) delta.set(form, n);
  }
  return delta;
}

export function parseWords(words: string): Map<string, number> {
  const map = new Map<string, number>();
  for (const part of words ? words.split("|") : []) {
    const at = part.indexOf(":");
    const form = at < 0 ? part : part.slice(0, at);
    const n = at < 0 ? 1 : Number(part.slice(at + 1));
    if (form && Number.isSafeInteger(n) && n > 0) map.set(form, n);
  }
  return map;
}
/** In alphabetical order: the order in the text is not kept. */
export const formatWords = (words: ReadonlyMap<string, number>): string =>
  [...words].sort(([a], [b]) => (a < b ? -1 : 1)).map(([form, n]) => (n === 1 ? form : `${form}:${n}`)).join("|");

/** The words of a day with the number of articles they were read in. On older days, two
 *  paragraphs may have been in one article: the lower number is taken. */
function articlesIn(d: ReadDay): Map<string, number> {
  const words = parseWords(d.words);
  if (!d.articles) for (const [form, n] of words) words.set(form, Math.ceil(n / 2));
  return words;
}

/** Adds words read to today's record of this device. Those taken back come off its latest
 *  days, back to `since`: the day the article was first checked. Returns the new records
 *  and the ids of those changed. */
export function addWords(
  days: Readonly<ReadDays>,
  { device, language, today, since }: { device: string; language: string; today: string; since: string },
  delta: ReadonlyMap<string, number>,
): { days: ReadDays; changed: string[] } {
  const prefix = `${device}-${language}-`;
  // The latest first, so an undo takes back what was added last.
  const mine = Object.values(days)
    .filter((d) => d.id.startsWith(prefix) && d.day >= since)
    .sort((a, b) => b.day.localeCompare(a.day) || a.id.localeCompare(b.id))
    .map((d) => ({ ...d, map: articlesIn(d), changed: false }));
  for (const [form, n] of delta) {
    if (n > 0) {
      const now = mine.filter((d) => d.day === today);
      let to = now.find((d) => d.map.has(form)) ?? now.find((d) => d.map.size < WORDS_PER_RECORD);
      if (!to) mine.unshift((to = { id: `${prefix}${today}-${now.length}`, language, day: today, words: "", map: new Map(), changed: true }));
      to.map.set(form, (to.map.get(form) ?? 0) + n);
      to.changed = true;
      continue;
    }
    let left = -n;
    for (const d of mine) {
      const have = d.map.get(form) ?? 0;
      const off = Math.min(have, left);
      if (!off) continue;
      if (have > off) d.map.set(form, have - off);
      else d.map.delete(form);
      d.changed = true;
      left -= off;
    }
  }
  const next = { ...days };
  const changed = mine.filter((d) => d.changed);
  for (const { map, changed: _, ...d } of changed) {
    // An older day without a count went by the numbers of its words: keep that.
    const count = d.words && !d.articles ? { count: countOf(d) } : {};
    next[d.id] = { ...d, ...count, words: formatWords(map), articles: true };
  }
  return { days: next, changed: changed.map((d) => d.id) };
}

const countOf = (d: ReadDay) => d.count ?? [...parseWords(d.words).values()].reduce((a, b) => a + b, 0);

/** Adds words read to today's record of this device, or takes them off its latest days,
 *  back to `since`. */
export function addCount(
  days: Readonly<ReadDays>,
  { device, language, today, since }: { device: string; language: string; today: string; since: string },
  n: number,
  goal: number,
): { days: ReadDays; changed: string[] } {
  const prefix = `${device}-${language}-`;
  const next = { ...days };
  const changed: string[] = [];
  const put = (d: ReadDay) => {
    next[d.id] = d;
    changed.push(d.id);
  };
  const mine = Object.values(days)
    .filter((d) => d.id.startsWith(prefix) && d.day >= since)
    .sort((a, b) => b.day.localeCompare(a.day) || a.id.localeCompare(b.id));
  if (n > 0) {
    const d = mine.find((x) => x.day === today) ?? { id: `${prefix}${today}-0`, language, day: today, words: "" };
    put({ ...d, count: countOf(d) + n, goal });
  }
  let left = -n;
  for (const d of mine) {
    const off = Math.min(countOf(d), left);
    if (off <= 0) continue;
    put({ ...d, count: countOf(d) - off });
    left -= off;
  }
  return { days: next, changed };
}

/** Words read and the goal of each day there is a record of. All languages and devices
 *  together, and `by` language; `goal` is today's. */
function perDay(days: Readonly<ReadDays>, goal: number, today: string) {
  const byDay = new Map<string, { count: number; goal: number; by: Record<string, number> }>();
  for (const d of Object.values(days)) {
    const have = byDay.get(d.day);
    const own = d.day === today ? goal : (d.goal ?? goal);
    const count = countOf(d);
    byDay.set(d.day, {
      count: (have?.count ?? 0) + count,
      goal: Math.min(have?.goal ?? own, own),
      by: { ...have?.by, [d.language]: (have?.by[d.language] ?? 0) + count },
    });
  }
  return byDay;
}

export const dayBefore = (day: string, n = 1) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 24 * 3600 * 1000).toISOString().slice(0, 10);

/** Words read today, and the days in a row the goal was reached: up to today, or up to
 *  yesterday while today's goal is still open. */
export function goalProgress(days: Readonly<ReadDays>, goal: number, today: string): { count: number; streak: number } {
  const byDay = perDay(days, goal, today);
  const reached = (day: string) => {
    const d = byDay.get(day);
    return d !== undefined && d.count >= d.goal;
  };
  let streak = 0;
  for (let day = reached(today) ? today : dayBefore(today); reached(day); day = dayBefore(day)) streak++;
  return { count: byDay.get(today)?.count ?? 0, streak };
}

export interface WordsRead {
  today: number;
  /** The last seven days, with today. */
  week: number;
  total: number;
}

/** Words read in each language there is a record of. */
export function readPerLanguage(days: Readonly<ReadDays>, today: string): Map<string, WordsRead> {
  const since = dayBefore(today, 6);
  const all = new Map<string, WordsRead>();
  for (const d of Object.values(days)) {
    const n = countOf(d);
    const { today: now, week, total } = all.get(d.language) ?? { today: 0, week: 0, total: 0 };
    all.set(d.language, { today: now + (d.day === today ? n : 0), week: week + (d.day >= since ? n : 0), total: total + n });
  }
  return all;
}

/** The records up to `n` days before today: what there was then. */
export const readBefore = (days: Readonly<ReadDays>, today: string, n: number): ReadDays =>
  Object.fromEntries(Object.entries(days).filter(([, d]) => d.day <= dayBefore(today, n)));

export interface DayRead {
  day: string;
  count: number;
  /** The words of each language. */
  by: Record<string, number>;
  /** The goal of that day was reached. */
  reached: boolean;
}

/** Words read on each of the latest days, today last, days without reading too: 30 of them,
 *  or fewer, but never under 14, while there is less to show. */
export function latestDays(days: Readonly<ReadDays>, goal: number, today: string): DayRead[] {
  const byDay = perDay(days, goal, today);
  const list = Array.from({ length: 30 }, (_, i) => dayBefore(today, 29 - i)).map((day) => {
    const { count, goal: own, by } = byDay.get(day) ?? { count: 0, goal, by: {} };
    return { day, count, by, reached: count >= own };
  });
  const first = list.findIndex((d) => d.count > 0);
  return list.slice(first < 0 ? 16 : Math.min(first, 16));
}

/** Two to four round numbers for an axis that reaches at least `max`. */
export function ticksTo(max: number): number[] {
  const top = Math.max(max, 10);
  const unit = 10 ** Math.floor(Math.log10(top));
  const step = [0.2, 0.5, 1, 2, 5].map((n) => n * unit).find((n) => top / n <= 4)!;
  return Array.from({ length: Math.ceil(top / step) }, (_, i) => Math.round(step * (i + 1)));
}

/** All points from reading, of every device, ready for track() in strength.ts. */
export function readingOf(days: Readonly<ReadDays>): Reading {
  const all = new Map<string, Map<string, [string, number][]>>();
  for (const d of Object.values(days)) {
    let forms = all.get(d.language);
    if (!forms) all.set(d.language, (forms = new Map()));
    for (const [form, articles] of articlesIn(d)) {
      const n = articles * POINTS_PER_ARTICLE;
      const list = forms.get(form);
      if (list) list.push([d.day, n]);
      else forms.set(form, [[d.day, n]]);
    }
  }
  return all;
}

/** The points of a language's words from reading alone. Words that were looked up go by
 *  their own points instead. */
export function readPoints(reading: Reading, language: string): Map<string, number> {
  const points = new Map<string, number>();
  for (const [form, days] of reading.get(language) ?? []) points.set(form, days.reduce((sum, [, n]) => sum + n, 0));
  return points;
}

/** The words of a language with enough points to be known from reading alone. Take out
 *  those that were looked up. */
export const knownFromReading = (reading: Reading, language: string): string[] =>
  [...readPoints(reading, language)].flatMap(([form, n]) => (n >= MAX_POINTS ? form : []));
