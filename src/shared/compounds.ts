// Words written together, as Swedish, Norwegian and German do: skolbuss is skola + buss. Tells
// which words of the app's list one is made of. Pure functions.
import type { LangCode } from "./languages.ts";
import { wordForms } from "./word-forms.ts";
import { wordListOf, wordsLike, type ListWord } from "./word-list.ts";

const COMPOUNDING: ReadonlySet<string> = new Set(["sv", "nb", "de"]);
/** Shorter parts are too often a coincidence. */
const PART_MIN = 3;
/** Words that only look like it: vara + andra. */
const NOT_MADE = new Set("varandra varandras hverandre hverandres".split(" "));

/** What a word looks like at the front of another: skola: skol-; arbete: arbets-; Schule: Schul-. */
function fronts(code: LangCode, { lemma, partOfSpeech, gender }: ListWord): string[] {
  const w = lemma.toLowerCase();
  if (/[^\p{L}]/u.test(w)) return [];
  if (partOfSpeech === "adjective") return [w];
  if (partOfSpeech === "verb") {
    // sovrum, soverom, Schlafzimmer
    const stem = code === "de" ? w.replace(/e?n$/, "") : code === "nb" ? w.replace(/e$/, "") : w.replace(/a$/, "");
    return code === "nb" ? [w, stem] : [stem];
  }
  if (partOfSpeech !== "noun") return [];
  const out = [w, `${w}s`];
  if (/[ae]$/.test(w)) out.push(w.slice(0, -1), `${w.slice(0, -1)}s`);
  if (code === "nb") out.push(`${w}e`);
  if (code === "sv") out.push(w.replace(/[ae]$/, "o"), w.replace(/[ae]$/, "u")); // kyrkogård, gatubelysning
  if (code === "de") {
    out.push(`${w}es`, `${w}n`, `${w}en`);
    for (const f of wordForms(code, lemma, partOfSpeech, false, gender)) if (f.kind === "plural") out.push(f.form.toLowerCase());
  }
  return out;
}

const indexes = new Map<LangCode, Map<string, ListWord>>();
function frontsOf(code: LangCode): Map<string, ListWord> {
  let index = indexes.get(code);
  if (index) return index;
  indexes.set(code, (index = new Map()));
  // The most common word first; a whole word before one that lost its ending.
  const { words } = wordListOf(code);
  for (const w of words) if (w.partOfSpeech === "noun" && !index.has(w.lemma.toLowerCase())) index.set(w.lemma.toLowerCase(), w);
  for (const w of words) for (const f of fronts(code, w)) if (f.length >= PART_MIN && !index.has(f)) index.set(f, w);
  return index;
}

/** The words a word is made of, two or three; null when it isn't made of words the app has. */
export function partsOf(code: LangCode, word: string): ListWord[] | null {
  const w = word.toLowerCase();
  if (!COMPOUNDING.has(code) || w.length < 2 * PART_MIN || !/^\p{L}+$/u.test(w) || NOT_MADE.has(w) || wordsLike(code, w).length) return null;
  const front = frontsOf(code);
  const last = (s: string) => wordsLike(code, s).find((f) => f.word.partOfSpeech === "noun" || f.word.partOfSpeech === "adjective")?.word;
  const two = (s: string, end: (x: string) => ListWord | undefined): ListWord[] | null => {
    let best: ListWord[] | null = null;
    let least = 0;
    for (let i = PART_MIN; i <= s.length - PART_MIN; i++) {
      const [a, b] = [front.get(s.slice(0, i)), end(s.slice(i))];
      // The split without a very short part is the likely one.
      if (a && b && Math.min(i, s.length - i) > least) [best, least] = [[a, b], Math.min(i, s.length - i)];
    }
    return best;
  };
  const found = two(w, last);
  if (found) return found;
  for (let i = w.length - PART_MIN; i >= 2 * PART_MIN; i--) {
    const end = last(w.slice(i));
    const start = end && two(w.slice(0, i), (x) => front.get(x));
    if (start) return [...start, end];
  }
  return null;
}
