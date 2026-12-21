// Computes the word list from lookup records. Pure functions: easy to test.
import type { Gender, HintDepth, LookupRecord, PartOfSpeech } from "./types.ts";

export type WordStatus = "new" | "learning" | "known";

export interface WordEntry {
  lemma: string;
  language: string;
  partOfSpeech: PartOfSpeech;
  /** From the latest lookup; null for words that are not nouns. */
  gender: Gender | null;
  firstSeen: string;
  lookups: number;
  depths: HintDepth[]; // oldest first
  status: WordStatus;
}

/** First rule, to be tuned: "known" if the last two lookups needed only Hint 1;
 *  "new" if the last lookup needed Hint 3; otherwise "learning". */
export function statusOf(depths: HintDepth[]): WordStatus {
  const n = depths.length;
  if (n >= 2 && depths[n - 1] === 1 && depths[n - 2] === 1) return "known";
  if (depths[n - 1] === 3) return "new";
  return "learning";
}

export function wordList(records: LookupRecord[]): WordEntry[] {
  const byKey = new Map<string, WordEntry>();
  const sorted = [...records].sort((a, b) => a.at.localeCompare(b.at));
  for (const r of sorted) {
    const key = `${r.language}:${r.lemma}:${r.partOfSpeech}`;
    let e = byKey.get(key);
    if (!e) {
      e = {
        lemma: r.lemma,
        language: r.language,
        partOfSpeech: r.partOfSpeech,
        gender: null,
        firstSeen: r.at,
        lookups: 0,
        depths: [],
        status: "new",
      };
      byKey.set(key, e);
    }
    e.lookups++;
    e.gender = r.gender ?? e.gender;
    e.depths.push(r.hintsShown);
  }
  const list = [...byKey.values()];
  for (const e of list) e.status = statusOf(e.depths);
  return list.sort((a, b) => b.lookups - a.lookups || a.lemma.localeCompare(b.lemma));
}
