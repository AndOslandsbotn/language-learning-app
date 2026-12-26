// How well the user knows a word, in points from -3 to 10, worked out from the lookup
// records and the paragraphs checked. Nothing here is stored, so the rules can change
// without losing anything.
//
// - What is tracked: a noun or adjective is one item, whatever its form; a verb
//   form, a phrase or any other word is an item per exact form.
// - An article gives 5 points to every word in its checked paragraphs that was not looked
//   up there, once (src/shared/reading.ts keeps to that when it counts).
// - Hints take points: 2, 4 or 6 for the deepest hint needed that day. On such a day
//   reading gives the word nothing.
// - A flashcard gives 5 points, or takes 4 when it was wrong. Once a day too.
// - "I know it" makes an item known at once, also on the day it was looked up. The user
//   decides: hints seen earlier that day do not count against it. So does marking a word that
//   was never looked up.
// - An item is known with MAX_POINTS, and only then: any hint needed later takes it out of
//   the vocabulary until it has them again.
// - A known word comes back on a flashcard when it has not been met for a while (CHECKS). Meeting
//   it in a checked paragraph without needing a hint is as good as a right answer.
import { nounForms } from "./forms.ts";
import { isLangCode } from "./languages.ts";
import type { Gender, HintDepth, KnownBatch, LookupRecord, PartOfSpeech } from "./types.ts";

export const MIN_POINTS = -3;
export const MAX_POINTS = 10;
/** By the deepest hint of the day. */
export const HINT_POINTS: Record<HintDepth, number> = { 0: 0, 1: -2, 2: -4, 3: -6 };
export const CARD_RIGHT = 5;
/** A wrong answer counts like hint 2. */
export const CARD_WRONG = -4;
/** Days since a known word was last met before it is checked: the first time, the second and the
 *  third. After that it is left in peace. */
export const CHECKS = [30, 90, 365] as const;

const within = (points: number) => Math.min(MAX_POINTS, Math.max(MIN_POINTS, points));

/** What happened to a word on one day. */
export interface Day {
  /** The deepest hint needed while reading. */
  hint: HintDepth;
  /** The points of its flashcards; null without one. */
  card: number | null;
  /** The points from checked paragraphs. */
  read: number;
}

/** The points after a day. The order is fixed, so every device gets the same result. */
export function afterDay(points: number, day: Day): number {
  const p = within(within(points + HINT_POINTS[day.hint]) + (day.card ?? 0));
  return day.hint ? p : within(p + day.read);
}

/** The points of one flashcard: the hints needed, 0 for a right answer. */
const cardPoints = (depth: HintDepth) => (depth === 0 ? CARD_RIGHT : Math.max(CARD_WRONG, HINT_POINTS[depth]));

/** True for words tracked as one item in all their forms (casa, casas). */
export const sharesForms = (pos: PartOfSpeech) => pos === "noun" || pos === "adjective";

/** A form as compared with text: lower case, straight apostrophes, and for a single
 *  French or Italian word without its elided article or pronoun (l'homme -> homme). */
export function normalForm(language: string, form: string, pos: PartOfSpeech): string {
  const f = form.normalize("NFC").toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();
  if (language === "en" && pos === "noun") return f.replace(/'s$/, "");
  if (pos === "phrase" || f.includes(" ")) return f;
  if (language === "it") return f.replace(/^(?:[cdlmnstv]|gl|un|(?:d|n|s)[aeu]ll|all|coll|quest|quell|bell|sant|qualcun|nessun|tutt|dov|com)'(?=.)/, "");
  if (language !== "fr") return f;
  return f.replace(/^(?:[cdjlmnst]|qu|jusqu|lorsqu|puisqu)'(?=.)/, "");
}

/** The dictionary word a record belongs to: one row of the word list. */
export const wordKey = (r: Pick<LookupRecord, "language" | "lemma" | "partOfSpeech">) =>
  `${r.language}:${r.lemma}:${r.partOfSpeech}`;

/** The item a record counts towards. */
export const itemKey = (r: Pick<LookupRecord, "language" | "lemma" | "partOfSpeech" | "formSeen">) =>
  sharesForms(r.partOfSpeech)
    ? wordKey(r)
    : `${wordKey(r)}:${normalForm(r.language, r.formSeen, r.partOfSpeech)}`;

export interface Item {
  key: string;
  /** Key of its row in the word list. */
  word: string;
  language: string;
  lemma: string;
  partOfSpeech: PartOfSpeech;
  /** Forms seen, normalised, in the order they were met. */
  forms: string[];
  /** Of a noun, when a lookup had it. */
  gender?: Gender | null;
  /** MIN_POINTS to MAX_POINTS. */
  points: number;
  known: boolean;
  /** When it last became known; null while it is not. */
  knownSince: string | null;
  /** The day from which it comes back on a flashcard; null while it is not known, and after the
   *  last check. Meeting the word moves it. */
  check: string | null;
  /** The day of the latest record (not of reading), and the deepest hint needed then. */
  day: string;
  result: HintDepth;
  /** Translation from the latest lookup that has one. */
  translation: string | null;
}

/** Every form of an item in text: a noun or adjective also in those it was not seen in. */
export function formsOf(item: Pick<Item, "language" | "lemma" | "partOfSpeech" | "forms" | "gender">): Set<string> {
  const forms = new Set(item.forms);
  if (sharesForms(item.partOfSpeech) && isLangCode(item.language)) {
    for (const f of nounForms(item.language, item.lemma, item.partOfSpeech, item.gender)) forms.add(f);
  }
  return forms;
}

/** The user's own calendar day of a moment, as YYYY-MM-DD. */
export function dayOf(at: string | Date): string {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

const daysAfter = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** The points from checked paragraphs: by language and form, the days and their points. */
export type Reading = ReadonlyMap<string, ReadonlyMap<string, readonly (readonly [day: string, points: number])[]>>;
const NOTHING_READ: Reading = new Map();

/** One thing that happened to an item: a record, or what a day's reading gave it. */
type Event = { key: string; day: string } & ({ record: Pick<LookupRecord, "at" | "hintsShown" | "card" | "choice"> } | { read: number });

/** When each word was marked as known without a lookup, by language and form. */
function marksOf(batches: readonly KnownBatch[]): Map<string, string[]> {
  const marks = new Map<string, string[]>();
  for (const { language, forms, at } of batches) {
    for (const form of forms) {
      const key = `${language}:${form}`;
      const list = marks.get(key);
      if (list) list.push(at);
      else marks.set(key, [at]);
    }
  }
  return marks;
}

/** Every item with its points now. Replays everything in order. `marked` are the words marked as
 *  known without a lookup: for one that was looked up after all, that was an "I know it". */
export function track(records: readonly LookupRecord[], reading: Reading = NOTHING_READ, marked: readonly KnownBatch[] = []): Map<string, Item> {
  const items = new Map<string, Item>();
  const events: Event[] = [];
  for (const r of [...records].sort((a, b) => a.at.localeCompare(b.at))) {
    const key = itemKey(r);
    let item = items.get(key);
    if (!item) {
      const { language, lemma, partOfSpeech } = r;
      item = { key, word: wordKey(r), language, lemma, partOfSpeech, forms: [], points: 0, known: false,
        knownSince: null, check: null, day: "", result: 0, translation: null };
      items.set(key, item);
    }
    const form = normalForm(r.language, r.formSeen, r.partOfSpeech);
    if (!item.forms.includes(form)) item.forms.push(form);
    if (r.gender) item.gender = r.gender;
    if (r.translation) item.translation = r.translation;
    events.push({ key, day: dayOf(r.at), record: r });
  }
  const marks = marksOf(marked);
  for (const item of items.values()) {
    if (marks.size) {
      for (const form of formsOf(item)) {
        for (const at of marks.get(`${item.language}:${form}`) ?? []) events.push({ key: item.key, day: dayOf(at), record: { at, hintsShown: 0 } });
      }
    }
    const read = reading.get(item.language);
    if (!read) continue;
    const days = new Map<string, number>();
    for (const form of formsOf(item)) for (const [day, n] of read.get(form) ?? []) days.set(day, (days.get(day) ?? 0) + n);
    for (const [day, n] of days) events.push({ key: item.key, day, read: n });
  }
  // A day's reading comes after its records.
  const order = (e: Event) => ("read" in e ? "~" : e.record.at);
  events.sort((a, b) => a.day.localeCompare(b.day) || (order(a) < order(b) ? -1 : Number(order(a) > order(b))));

  // Each item's current day, and what it had when that day began: with the checks it had passed,
  // and whether one was due. `now` is the checks passed by the end of the day.
  const states = new Map<string, Day & { day: string; points: number; passed: number; due: boolean; now: number }>();
  for (const ev of events) {
    const item = items.get(ev.key)!;
    let s = states.get(ev.key);
    if (!s) states.set(ev.key, (s = { day: "", points: 0, passed: 0, due: false, now: 0, hint: 0, card: null, read: 0 }));
    if (s.day !== ev.day) {
      const due = item.check !== null && item.check <= ev.day;
      Object.assign(s, { day: ev.day, points: item.points, passed: s.now, due, hint: 0, card: null, read: 0 });
    }
    let at: string;
    if ("read" in ev) {
      s.read = ev.read;
      const [y, m, d] = ev.day.split("-").map(Number);
      at = new Date(y!, m! - 1, d!, 12).toISOString();
    } else {
      const { hintsShown: depth, card, choice } = ev.record;
      at = ev.record.at;
      let said = false;
      if (card || choice) s.card = Math.min(s.card ?? CARD_RIGHT, cardPoints(depth));
      else if (depth) s.hint = Math.max(s.hint, depth) as HintDepth;
      else {
        // "I know it". A hint needed later that day takes its points from here.
        said = true;
        Object.assign(s, { points: MAX_POINTS, hint: 0, card: null });
      }
      item.result = said || item.day !== ev.day ? depth : (Math.max(item.result, depth) as HintDepth);
      item.day = ev.day;
    }
    // A known word answered wrong. Like a hint: on such a day reading gives nothing.
    const forgot = s.points >= MAX_POINTS && s.card !== null && s.card < 0;
    item.points = afterDay(s.points, forgot ? { ...s, read: 0 } : s);
    const known = item.points >= MAX_POINTS;
    s.now = known ? s.passed + Number(s.due && !s.hint) : 0;
    const wait = CHECKS[s.now];
    item.check = known && wait ? daysAfter(ev.day, wait) : null;
    if (known === item.known) continue;
    item.known = known;
    item.knownSince = known ? at : null;
  }
  return items;
}

/** True when the user already knew it today, also on a flashcard: enough for one day. */
export const knewToday = (item: Item, now: Date) => item.result === 0 && item.day === dayOf(now);

/** How far a word being learned is, in four steps: the shades of its mark, and the
 *  filter of the word list. Rounded, as the points are shown. */
export const STEPS = ["< 0", "0–2", "3–5", "6–9"] as const;
export function stepOf(points: number): number {
  const n = Math.round(points);
  return n < 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : 3;
}
