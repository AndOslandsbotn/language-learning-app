// Finds the user's words in a page's text. Pure functions; drawing the marks is
// in src/highlight.ts.
import { nounForms } from "./forms.ts";
import { isLangCode } from "./languages.ts";
import { knewToday, sharesForms, type Item } from "./strength.ts";

export interface Match {
  start: number;
  end: number;
  /** The word being learned; null for a word that is new to the user. */
  item: Item | null;
  /** The word as compared: lower case. */
  form: string;
}

export interface WordIndex {
  /** Single words not to mark: known ones, and those answered today. */
  quiet: Set<string>;
  single: Map<string, Item>;
  /** Forms of more than one word, by their first word, longest first. */
  several: Map<string, { pattern: RegExp; length: number; item: Item }[]>;
}

const WORD = /[\p{L}\p{M}]+/gu;
const plain = (s: string) => s.normalize("NFC").toLowerCase();

/** The words to mark in text of one language: not the ones already known, nor
 *  those the user marked as known today. `known` are the words marked in bulk; a
 *  word looked up later counts as being learned again. */
export function buildIndex(items: Iterable<Item>, language: string, now: Date, known: Iterable<string> = []): WordIndex {
  const index: WordIndex = { quiet: new Set(known), single: new Map(), several: new Map() };
  if (!isLangCode(language)) return index;
  // Weakest last, so that it wins when two words share a form (vino: wine, came).
  const mine = [...items]
    .filter((i) => i.language === language)
    .sort((a, b) => b.strength - a.strength);
  for (const item of mine) {
    const forms = new Set(item.forms);
    if (sharesForms(item.partOfSpeech)) for (const f of nounForms(language, item.lemma, item.partOfSpeech)) forms.add(f);
    if (item.known || knewToday(item, now)) {
      for (const form of forms) index.quiet.add(form);
      continue;
    }
    for (const form of forms) {
      const parts = form.match(WORD);
      if (!parts) continue;
      if (parts.length === 1 && parts[0] === form) {
        index.single.set(form, item);
        continue;
      }
      const source = form
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\s+/g, "\\s+")
        .replace(/'/g, "['’]");
      const list = index.several.get(parts[0]!) ?? [];
      list.push({ pattern: new RegExp(`${source}(?![\\p{L}\\p{M}])`, "iuy"), length: form.length, item });
      list.sort((a, b) => b.length - a.length);
      index.several.set(parts[0]!, list);
    }
  }
  return index;
}

export const isEmpty = (index: WordIndex) => !index.single.size && !index.several.size;

/** What a page's text says about which words are names: words written with a capital
 *  inside a sentence, and words also written without one. */
export interface Names {
  capital: Set<string>;
  lower: Set<string>;
}
export const noNames = (): Names => ({ capital: new Set(), lower: new Set() });

const startsCapital = (word: string) => /^\p{Lu}/u.test(word);
/** True where a capital says nothing: the start of a text or a sentence. `before` is
 *  the end of the text just before this piece (a link or bold text starts a new one). */
const atStart = (text: string, start: number, before: string) =>
  /(^|[.!?…:;¿¡«"“”‘(\[—–-])\s*$/u.test((before + text.slice(0, start)).slice(-6));

/** Adds a piece of text to what is known about names. */
export function learnNames(text: string, names: Names, before = ""): void {
  for (const m of text.matchAll(WORD)) {
    if (!startsCapital(m[0])) names.lower.add(plain(m[0]));
    else if (!atStart(text, m.index, before)) names.capital.add(plain(m[0]));
  }
}

/** Pieces of French words cut by an apostrophe. */
const FRAGMENTS = new Set("qu jusqu lorsqu puisqu quelqu presqu aujourd hui".split(" "));

/** True for a word worth marking as new: not a name, a letter, or part of an
 *  address, a tag or a number. */
function isWord(text: string, start: number, raw: string, names: Names, lead: string): boolean {
  if (raw.length < 2) return false;
  const form = plain(raw);
  if (FRAGMENTS.has(form)) return false;
  if (start === 0 && /[\p{L}\p{M}]$/u.test(lead)) return false; // the rest of a word
  const before = text.slice(Math.max(0, start - 2), start);
  const after = text.slice(start + raw.length, start + raw.length + 2);
  // English contractions cut at the apostrophe: didn't, they've.
  if ((/n$/.test(form) && /^['’]t(?!\p{L})/u.test(text.slice(start + raw.length, start + raw.length + 3))) ||
    (["ll", "ve", "re"].includes(form) && /['’]$/.test(before))) return false;
  if (/[\d@#/_]$|[\p{L}\d]\.$/u.test(before) || /^[\d@/_]|^\.[\p{L}\d]/u.test(after)) return false;
  if (!startsCapital(raw) || names.lower.has(form)) return true;
  if (raw === raw.toUpperCase()) return false; // PP, ONU
  return atStart(text, start, lead) && !names.capital.has(form);
}

/** The words of a piece of text to mark, in order and never overlapping: those being
 *  learned and, when `names` is given, those that are new to the user. */
export function findWords(text: string, index: WordIndex, names: Names | null = null, before = ""): Match[] {
  const found: Match[] = [];
  let from = 0;
  for (const m of text.matchAll(WORD)) {
    const start = m.index;
    if (start < from) continue; // inside a phrase already found
    const form = plain(m[0]);
    let end = start + m[0].length;
    let item = index.single.get(form) ?? null;
    for (const p of index.several.get(form) ?? []) {
      p.pattern.lastIndex = start;
      const hit = p.pattern.exec(text);
      if (hit) {
        end = start + hit[0].length;
        item = p.item;
        break;
      }
    }
    if (!item && !(names && !index.quiet.has(form) && isWord(text, start, m[0], names, before))) continue;
    found.push({ start, end, item, form });
    from = end;
  }
  return found;
}
