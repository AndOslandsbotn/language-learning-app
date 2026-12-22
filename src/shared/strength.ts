// How well the user knows a word, worked out from the lookup records. Nothing
// here is stored, so the rules can change without losing anything.
//
// - What is tracked: a noun or adjective is one item, whatever its form; a verb
//   form, a phrase or any other word is an item per exact form.
// - Each day an item has one result: the deepest hint needed that day, or "knew it"
//   when the user marked the highlighted word as known without opening a hint.
// - The result pulls the strength (0 to 100) towards a target: half of the way up,
//   but only a quarter of the way down.
// - An item becomes known at KNOWN_AT and stays known until it falls below
//   KNOWN_UNTIL, so it does not flicker between the two.
import { earnedAfter } from "./avatar.ts";
import type { HintDepth, LookupRecord, PartOfSpeech } from "./types.ts";

/** By hints needed: none (knew it), 1, 2, 3. Hints alone never quite reach KNOWN_AT. */
export const TARGET: Record<HintDepth, number> = { 0: 100, 1: 75, 2: 40, 3: 0 };
/** For the right choice on a flashcard: a little less than "knew it", since one in
 *  five guesses is right. From nothing it takes three days of right answers. */
export const CHOSEN = 90;
const UP = 0.5;
const DOWN = 0.25;
export const KNOWN_AT = 75;
export const KNOWN_UNTIL = 50;

/** The strength after one day's result; `chosen` when the word was known only by
 *  choosing it on a flashcard. */
export function step(strength: number, result: HintDepth, chosen = false): number {
  const gap = (chosen && result === 0 ? CHOSEN : TARGET[result]) - strength;
  return strength + gap * (gap > 0 ? UP : DOWN);
}

/** True for words tracked as one item in all their forms (casa, casas). */
export const sharesForms = (pos: PartOfSpeech) => pos === "noun" || pos === "adjective";

/** A form as compared with text: lower case, straight apostrophes, and for a single
 *  French word without its elided article or pronoun (l'homme -> homme). */
export function normalForm(language: string, form: string, pos: PartOfSpeech): string {
  const f = form.normalize("NFC").toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();
  if (language === "en" && pos === "noun") return f.replace(/'s$/, "");
  if (language !== "fr" || pos === "phrase" || f.includes(" ")) return f;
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
  strength: number;
  known: boolean;
  /** When it last became known; null while it is not. */
  knownSince: string | null;
  /** The day of the latest result, and that result. */
  day: string;
  result: HintDepth;
  /** True when all of that day was choosing on flashcards. */
  chosen: boolean;
  /** Translation from the latest lookup that has one. */
  translation: string | null;
}

/** The user's own calendar day of a moment, as YYYY-MM-DD. */
export function dayOf(at: string | Date): string {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Every item with its strength now, from all records. */
export const track = (records: readonly LookupRecord[]): Map<string, Item> => progress(records).items;

export interface Progress {
  items: Map<string, Item>;
  /** Words learned with WordRaven: looked up once, and known now. */
  learned: number;
  /** Avatar items earned (src/shared/avatar.ts), from the whole history. */
  earned: number;
}

/** Replays all records in order. */
export function progress(records: readonly LookupRecord[]): Progress {
  let learned = 0;
  let earned = 0;
  const items = new Map<string, Item>();
  // The strength before the current day, so a deeper hint later that day replaces its result.
  const before = new Map<string, { strength: number; known: boolean }>();
  const sorted = [...records].sort((a, b) => a.at.localeCompare(b.at));
  for (const r of sorted) {
    const key = itemKey(r);
    const day = dayOf(r.at);
    let item = items.get(key);
    if (!item) {
      item = {
        key,
        word: wordKey(r),
        language: r.language,
        lemma: r.lemma,
        partOfSpeech: r.partOfSpeech,
        forms: [],
        strength: 0,
        known: false,
        knownSince: null,
        day: "",
        result: 0,
        chosen: false,
        translation: null,
      };
      items.set(key, item);
    }
    const form = normalForm(r.language, r.formSeen, r.partOfSpeech);
    if (!item.forms.includes(form)) item.forms.push(form);
    if (r.translation) item.translation = r.translation;
    if (item.day !== day) {
      before.set(key, { strength: item.strength, known: item.known });
      item.day = day;
      item.result = r.hintsShown;
      item.chosen = Boolean(r.choice);
    } else {
      item.result = Math.max(item.result, r.hintsShown) as HintDepth;
      item.chosen &&= Boolean(r.choice);
    }
    const start = before.get(key)!;
    item.strength = step(start.strength, item.result, item.chosen);
    const known = item.strength >= (start.known ? KNOWN_UNTIL : KNOWN_AT);
    if (known !== item.known) {
      learned += known ? 1 : -1;
      earned = earnedAfter(earned, learned);
      item.knownSince = known ? r.at : null;
      item.known = known;
    }
  }
  return { items, learned, earned };
}

/** True when the user already said "I know it" today: enough for one day. */
export const knewToday = (item: Item, now: Date) => item.result === 0 && item.day === dayOf(now);
