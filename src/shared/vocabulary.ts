// The size of the user's vocabulary: now, a week ago, and day by day since the start.
// Nothing extra is saved for this: it is replayed from the records, which have their dates.
import { dayBefore, readBefore, readingOf, type ReadDays } from "./reading.ts";
import { dayOf, track } from "./strength.ts";
import type { KnownBatch, LookupRecord } from "./types.ts";
import { vocabularyParts, type LemmaOf, type VocabularyParts } from "./words.ts";

export interface Vocabulary extends VocabularyParts {
  /** How many more than a week ago; never below 0. */
  more: VocabularyParts;
}
export interface Records {
  lookups: readonly LookupRecord[];
  known: readonly KnownBatch[];
  reads: ReadDays;
}

function counter({ lookups, known, reads }: Records, lemmaOf: LemmaOf): (language: string) => VocabularyParts {
  const reading = readingOf(reads);
  const items = [...track(lookups, reading, known).values()];
  return (language) => vocabularyParts(items, known, language, reading, lemmaOf);
}

/** The records there were at the end of a day. */
const upTo = ({ lookups, known, reads }: Records, day: string): Records => ({
  lookups: lookups.filter((l) => dayOf(l.at) <= day),
  known: known.filter((b) => dayOf(b.at) <= day),
  reads: readBefore(reads, day, 0),
});

/** The size now. */
export const vocabularySize = (records: Records, language: string, lemmaOf: LemmaOf): number => counter(records, lemmaOf)(language).size;

/** Counts one language at a time, now and a week ago. */
export function vocabularyOf(records: Records, today: string, lemmaOf: LemmaOf): (language: string) => Vocabulary {
  const now = counter(records, lemmaOf);
  const then = counter(upTo(records, dayBefore(today, 7)), lemmaOf);
  return (language) => {
    const [a, b] = [now(language), then(language)];
    const more = (key: keyof VocabularyParts) => Math.max(0, a[key] - b[key]);
    return { ...a, more: { read: more("read"), size: more("size"), learned: more("learned") } };
  };
}

/** Most points on the graph. */
const MOST = 40;

/** One language's vocabulary from the day before its first record up to today: each day,
 *  or evenly spread days when there are many. Empty without records. */
export type GrowthPoint = VocabularyParts & { day: string };
export function vocabularyGrowth(all: Records, language: string, today: string, lemmaOf: LemmaOf): GrowthPoint[] {
  const own = <T extends { language: string }>(list: readonly T[]) => list.filter((r) => r.language === language);
  const reads = Object.fromEntries(Object.entries(all.reads).filter(([, d]) => d.language === language));
  const records: Records = { lookups: own(all.lookups), known: own(all.known), reads };
  const days = [...[...records.lookups, ...records.known].map((r) => dayOf(r.at)), ...Object.values(reads).map((d) => d.day)];
  if (!days.length) return [];
  const first = dayBefore(days.reduce((a, b) => (b < a ? b : a)), 1);
  const span = Math.max(1, Math.round((Date.parse(today) - Date.parse(first)) / (24 * 3600 * 1000)));
  const steps = Math.min(span, MOST - 1);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const day = dayBefore(today, Math.round((span * (steps - i)) / steps));
    return { day, ...counter(day === today ? records : upTo(records, day), lemmaOf)(language) };
  });
}
