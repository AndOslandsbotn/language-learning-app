// The word search on the home page: which saved words a typed word stands for. Pure functions.
import { wordKey } from "./strength.ts";
import type { LangCode } from "./languages.ts";
import type { FoundWord, LookupRecord } from "./types.ts";
import type { Place } from "./find-verb.ts";
import { plainVerb } from "./conjugate.ts";
import { wordForms } from "./word-forms.ts";
import { group, listed, wordsLike } from "./word-list.ts";

export const SEARCH_CHARS = 60;
/** The most words one search shows: "sobre" is on, an envelope and a form of sobrar. */
export const FOUND_MAX = 3;

/** What was typed, ready to compare; "" when it can't be a word or a short expression. */
export function cleanSearch(text: unknown): string {
  if (typeof text !== "string") return "";
  const s = text.normalize("NFC").replace(/\s+/g, " ").trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase().replaceAll("’", "'");
  return s.length <= SEARCH_CHARS && s.split(" ").length <= 6 ? s : "";
}

const same = (a: string, typed: string) => cleanSearch(a) === typed;

/** Two names for the same word: "levantar" and "levantarse", or "otro" as an adjective and a determiner. */
const sameWord = (code: LangCode, a: Pick<FoundWord, "lemma" | "partOfSpeech">, b: Pick<FoundWord, "lemma" | "partOfSpeech">) =>
  group(a.partOfSpeech) === group(b.partOfSpeech) && plainVerb(code, a.lemma) === plainVerb(code, b.lemma);

/** Which form of a word was typed; nothing for the dictionary form. */
export function formTyped(code: LangCode, typed: string, word: Pick<FoundWord, "lemma" | "partOfSpeech" | "gender">, verbs: readonly { lemma: string; places: Place[] }[]): Pick<FoundWord, "places" | "kind"> {
  if (cleanSearch(word.lemma) === typed) return {};
  if (word.partOfSpeech === "verb") {
    const places = verbs.find((v) => plainVerb(code, v.lemma) === plainVerb(code, word.lemma))?.places;
    return places && !places.some((p) => p.form === "infinitive") ? { places } : {};
  }
  const kind = wordForms(code, word.lemma, word.partOfSpeech, true, word.gender).find((f) => cleanSearch(f.form) === typed)?.kind;
  return kind ? { kind } : {};
}

/** The words that what was typed can stand for, without asking Claude: those with this dictionary
 *  form first, then the user's own words, then other words of the list and verbs with this form,
 *  the most common first. "fue" is a form of ser and of ir. */
export function findWords(lookups: readonly LookupRecord[], code: LangCode, typed: string, verbs: readonly { lemma: string; places: Place[] }[]): FoundWord[] {
  const own = new Map<string, { word: FoundWord; count: number }>();
  for (const r of lookups) {
    if (r.language !== code || !(cleanSearch(r.lemma) === typed || cleanSearch(r.formSeen) === typed)) continue;
    const { lemma, partOfSpeech, gender } = r;
    own.set(wordKey(r), { word: { lemma, partOfSpeech, gender }, count: (own.get(wordKey(r))?.count ?? 0) + 1 });
  }
  const rank = (lemma: string) => listed(code, lemma, "verb")?.rank ?? Infinity;
  const all: FoundWord[] = [
    ...[...own.values()].sort((a, b) => b.count - a.count).map((o) => o.word),
    ...wordsLike(code, typed).map(({ word: { lemma, partOfSpeech, gender } }) => ({ lemma, partOfSpeech, gender })),
    ...[...verbs].sort((a, b) => rank(a.lemma) - rank(b.lemma)).map(({ lemma }) => ({ lemma, partOfSpeech: "verb" as const, gender: null })),
  ];
  const exact = (w: FoundWord) => (cleanSearch(w.lemma) === typed ? 0 : 1);
  const found: FoundWord[] = [];
  for (const w of all.sort((a, b) => exact(a) - exact(b))) {
    // The feminine of a noun can be a word of its own: "derecha" beside "derecho".
    if (!found.some((f) => sameWord(code, f, w) && (w.partOfSpeech !== "noun" || !f.gender || !w.gender || f.gender === w.gender))) found.push(w);
  }
  return found.slice(0, FOUND_MAX).map((w) => ({ ...w, ...formTyped(code, typed, w, verbs) }));
}
