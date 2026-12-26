// The common words that come with the app, with their translations: free, and without internet.
// Written by Claude for this app (src/shared/dictionary/). Pure functions.
import type { LangCode, NativeCode } from "./languages.ts";
import type { DictEntry, Gender, PartOfSpeech } from "./types.ts";
import { ADJECTIVES, ADVERBS, CONJUNCTIONS, DETERMINERS, PHRASES, PREPOSITIONS, PRONOUNS } from "./dictionary/others.ts";
import { NOUNS } from "./dictionary/nouns.ts";
import { VERBS } from "./dictionary/verbs.ts";
import { plainVerb } from "./conjugate.ts";
import { wordForms, type FormKind } from "./word-forms.ts";

export interface ListWord {
  lemma: string;
  partOfSpeech: PartOfSpeech;
  gender: Gender | null;
  /** A noun with a form for women, too: amigo, amiga. */
  feminine: boolean;
  /** One per line of the list, the main one first: its cells in all languages. */
  meanings: Record<Column, string>[];
  /** Its place in the list: the most common words come first. */
  rank: number;
}

/** The order of the cells in a line. */
const CELLS = ["es", "fr", "en", "nb", "it", "sv", "de"] as const;
type Column = (typeof CELLS)[number];
const TABLES: readonly [PartOfSpeech, string][] = [
  ["verb", VERBS], ["noun", NOUNS], ["adjective", ADJECTIVES], ["adverb", ADVERBS], ["preposition", PREPOSITIONS],
  ["conjunction", CONJUNCTIONS], ["pronoun", PRONOUNS], ["determiner", DETERMINERS], ["phrase", PHRASES],
];
const MARK = / ([mfnbxcp])$/;
const GENDER: Record<string, Gender | null> = { m: "masculine", f: "feminine", n: "neuter", c: "common", b: "both", x: "masculine", p: null };
/** Languages whose nouns all have a letter after them: without one it is an explanation. */
const MARKED: ReadonlySet<Column> = new Set(["nb", "sv", "de"]);
/** Meanings kept for a word. */
const MEANINGS_MAX = 3;

/** Lowercase, and without the difference between ' and ’. */
const same = (s: string) => s.toLowerCase().replaceAll("’", "'");

export interface WordList {
  words: ListWord[];
  /** The words with this dictionary form or this other form. */
  forms: Map<string, { word: ListWord; kind: FormKind | null }[]>;
}

const lists = new Map<LangCode, WordList>();
export function wordListOf(code: LangCode): WordList {
  let list = lists.get(code);
  if (!list) lists.set(code, (list = build(code)));
  return list;
}

function build(code: LangCode): WordList {
  const byKey = new Map<string, ListWord>();
  for (const [table, text] of TABLES) {
    for (const line of text.trim().split("\n")) {
      const cells = line.split("|");
      const plain = cells.map((c) => c.split(", ").map((w) => (table === "noun" ? w.replace(MARK, "") : w)).join(", "));
      const meaning = Object.fromEntries(CELLS.map((c, i) => [c, plain[i] ?? ""])) as Record<Column, string>;
      for (const cell of cells[CELLS.indexOf(code)]!.split(", ")) {
        const mark = table === "noun" ? MARK.exec(cell)?.[1] : undefined;
        const lemma = cell.replace(table === "noun" ? MARK : /$^/, "");
        if (!lemma || (table === "noun" && !mark && MARKED.has(code))) continue;
        const partOfSpeech = table === "verb" && isPhrase(code, lemma) ? "phrase" : table;
        const gender = mark ? GENDER[mark] ?? null : null;
        const key = `${lemma}:${partOfSpeech}:${gender}`;
        let word = byKey.get(key);
        if (!word) byKey.set(key, (word = { lemma, partOfSpeech, gender, feminine: false, meanings: [], rank: byKey.size }));
        word.feminine ||= mark === "x";
        word.meanings.push(meaning);
      }
    }
  }
  const words = [...byKey.values()];
  const forms: WordList["forms"] = new Map();
  const add = (form: string, word: ListWord, kind: FormKind | null) => {
    const list = forms.get(same(form));
    if (!list) forms.set(same(form), [{ word, kind }]);
    else if (!list.some((f) => f.word === word)) list.push({ word, kind });
  };
  for (const w of words) add(w.lemma, w, null);
  for (const w of words) for (const f of wordForms(code, w.lemma, w.partOfSpeech, w.feminine, w.gender)) add(f.form, w, f.kind);
  return { words, forms };
}

/** "tener que" is a phrase; "se souvenir" is a verb. */
const isPhrase = (code: LangCode, lemma: string) => plainVerb(code, lemma).includes(" ");

export const wordsLike = (code: LangCode, typed: string) => wordListOf(code).forms.get(same(typed)) ?? [];

/** The list's word for a dictionary form, for translating it. */
export const listed = (code: LangCode, lemma: string, pos: PartOfSpeech, gender: Gender | null = null): ListWord | null => {
  const own = wordsLike(code, lemma).filter((f) => !f.kind && group(f.word.partOfSpeech) === group(pos)).map((f) => f.word);
  return own.find((w) => w.gender === gender && w.partOfSpeech === pos) ?? own[0] ?? null;
};

/** Small words are sorted differently by different people: "otro" is an adjective or a determiner. */
export const group = (pos: PartOfSpeech): string => (pos === "noun" || pos === "verb" || pos === "phrase" ? pos : "other");

const MODAL = /^(can|could|may|might|must|shall|should|will|would|ought)\b/;
/** "to go out, leave", as a dictionary writes English verbs. */
const infinitive = (text: string) => (text && !MODAL.test(text) ? `to ${text}` : text);

/** The translations of a word as an entry; null when the list has none in this main language. */
export function listEntry(word: ListWord | null, native: NativeCode): DictEntry | null {
  const texts: string[] = [];
  for (const m of word?.meanings ?? []) {
    const text = native === "en" && word!.partOfSpeech === "verb" ? infinitive(m.en) : m[native];
    const have = new Set(texts.flatMap((t) => t.replace(/^to /, "").split(", ")));
    if (text && !text.replace(/^to /, "").split(", ").every((w) => have.has(w))) texts.push(text);
  }
  return texts.length ? { meanings: texts.slice(0, MEANINGS_MAX).map((translation) => ({ translation })) } : null;
}
