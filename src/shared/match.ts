// Finds the user's words in a page's text. Pure functions; drawing the marks is
// in src/highlight.ts.
import { isLangCode } from "./languages.ts";
import { formsOf, knewToday, MAX_POINTS, type Item } from "./strength.ts";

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
  /** Points from reading, of words never looked up too. */
  read: ReadonlyMap<string, number>;
  /** Forms of more than one word, by their first word, longest first. */
  several: Map<string, { pattern: RegExp; length: number; item: Item }[]>;
  language: string;
}

const WORD = /[\p{L}\p{M}]+/gu;
const plain = (s: string) => s.normalize("NFC").toLowerCase();

/** Finds a form of more than one word, across any spaces and either apostrophe. */
function patternOf(form: string): RegExp {
  const source = form
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+")
    .replace(/'/g, "['’]");
  return new RegExp(`${source}(?![\\p{L}\\p{M}])`, "iuy");
}

/** The words to mark in text of one language: not the ones already known, nor
 *  those the user marked as known today. `known` are the words marked in bulk, `read`
 *  the points from reading; a word looked up later counts as being learned again. */
export function buildIndex(
  items: Iterable<Item>,
  language: string,
  now: Date,
  known: Iterable<string> = [],
  read: ReadonlyMap<string, number> = new Map(),
): WordIndex {
  const index: WordIndex = { quiet: new Set(known), single: new Map(), several: new Map(), read, language };
  for (const [form, points] of read) if (points >= MAX_POINTS) index.quiet.add(form);
  if (!isLangCode(language)) return index;
  // Weakest last, so that it wins when two words share a form (vino: wine, came).
  const mine = [...items]
    .filter((i) => i.language === language)
    .sort((a, b) => b.points - a.points);
  for (const item of mine) {
    const forms = formsOf(item);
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
      const list = index.several.get(parts[0]!) ?? [];
      list.push({ pattern: patternOf(form), length: form.length, item });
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
  /** For German, where every noun has a capital: names by the words around them, and words
   *  that had an article before them. */
  people: Set<string>;
  nouns: Set<string>;
}
export const noNames = (): Names => ({ capital: new Set(), lower: new Set(), people: new Set(), nouns: new Set() });

const startsCapital = (word: string) => /^\p{Lu}/u.test(word);
/** True where a capital says nothing: the start of a text or a sentence. `before` is
 *  the end of the text just before this piece (a link or bold text starts a new one). */
const atStart = (text: string, start: number, before: string) =>
  /(^|[.!?…:;¿¡«"“”‘(\[—–-])\s*$/u.test((before + text.slice(0, start)).slice(-6));

/** A name follows: Herr Müller. */
const TITLE = new Set("herr herrn frau dr prof professor professorin kanzler kanzlerin bundeskanzler bundeskanzlerin präsident präsidentin minister ministerin papst könig königin trainer trainerin familie".split(" "));
/** Common names, and places that are the same in every text. */
const GERMAN_NAMES = new Set((
  "alexander alexandra andrea andreas angela anna anne annalena barbara benjamin bernd bettina birgit boris brigitte carsten charlotte christian christina christine christoph clara claudia cornelia daniel david dennis dieter dirk " +
  "donald elena elisabeth emma eva fabian felix florian frank franz friedrich fritz gabriele georg gerhard günter hannah hannes hans harald heike heinrich heinz helga helmut holger horst ingrid jan jana jens joachim joe johann johanna johannes " +
  "jonas jörg josef julia julian jürgen karin karl karsten katharina kathrin katrin klaus kristina lars laura lea lena leon leonie lisa ludwig luisa lukas manfred manuel manuela marco marcel maria marie marina mario marion markus martin martina " +
  "matthias max maximilian melanie michael michaela mia monika moritz nadine nicole niklas nina norbert olaf oliver oskar otto patrick paul paula peter petra philipp ralf renate robert robin sabine sabrina sandra sara sarah sebastian silke silvia simon simone " +
  "sofia sophia sophie stefan stefanie stephan susanne sven svenja tanja theodor theresa thomas thorsten tim tobias tom torsten udo ulrich ulrike ursula ute uwe vanessa vera viktor viktoria walter werner wilhelm willy wladimir wolfgang " +
  "berlin hamburg münchen köln frankfurt stuttgart düsseldorf leipzig dresden dortmund bremen hannover nürnberg bonn mannheim wien zürich bern genf basel salzburg graz brüssel paris london moskau kiew kyjiw washington new york peking rom madrid " +
  "bayern sachsen hessen brandenburg thüringen niedersachsen bundestag spd cdu csu afd fdp zdf ard dpa"
).split(" "));
/** Between these and a second noun there is no name: ein Glas Wasser, Ende März, wenn Sie Zeit haben. */
const NO_NAME_AFTER = new Set((
  "sie ihnen ihr ihre ihren ihrem ihrer ihres der die das den dem des ein eine einen einem einer " +
  "ende anfang mitte glas tasse flasche kilo gramm liter meter kilometer stück paar prozent million millionen milliarde milliarden euro dollar cent uhr jahre grad art menge reihe gruppe hälfte montag dienstag mittwoch donnerstag freitag samstag sonntag"
).split(" "));
const ARTICLE = new Set("der die das den dem des ein eine einen einem einer eines im am zum zur ins ans vom beim kein keine keinen keinem keiner mein meine sein seine seinen seinem seiner ihr ihre ihren ihrem ihrer unser unsere diese dieser dieses diesen diesem jede jeder jedes viele alle mehr".split(" "));

/** What the word before says about a German word with a capital. */
function learnGerman(word: string, last: { text: string; start: boolean } | null, names: Names): void {
  if (!last) return;
  const [form, before] = [plain(word), plain(last.text)];
  if (TITLE.has(before) || GERMAN_NAMES.has(before) || names.people.has(before)) names.people.add(form);
  else if (ARTICLE.has(before)) names.nouns.add(form);
  else if (startsCapital(last.text) && !last.start && !NO_NAME_AFTER.has(before)) names.people.add(form);
}

/** In German a capital says only that it is a noun. Merkel, Merkels. */
function isGermanName(raw: string, names: Names): boolean {
  if (!startsCapital(raw)) return false;
  if (raw === raw.toUpperCase()) return true;
  return [plain(raw), plain(raw).replace(/s$/, "")].some((f) => GERMAN_NAMES.has(f) || (names.people.has(f) && !names.nouns.has(f) && !names.lower.has(f)));
}

/** Adds a piece of text to what is known about names. */
export function learnNames(text: string, names: Names, before = ""): void {
  let last: { text: string; start: boolean; end: number } | null = null;
  for (const m of text.matchAll(WORD)) {
    const start = startsCapital(m[0]) && atStart(text, m.index, before);
    if (!startsCapital(m[0])) names.lower.add(plain(m[0]));
    else {
      if (!start) names.capital.add(plain(m[0]));
      // "Dr. Müller", "Angela Merkel": next to each other.
      learnGerman(m[0], last && (/^(dr|prof)$/i.test(last.text) ? /^\.? $/ : /^ $/).test(text.slice(last.end, m.index)) ? last : null, names);
    }
    last = { text: m[0], start, end: m.index + m[0].length };
  }
}

/** Pieces of French words cut by an apostrophe. */
const FRAGMENTS = new Set("qu jusqu lorsqu puisqu quelqu presqu aujourd hui".split(" "));
/** Italian ones: dell'anno, but "un" and "all" are words too. */
const BEFORE_APOSTROPHE = new Set("un gl dell all nell sull dall coll quest quell bell sant mezz tutt dov cos com anch neanch nient nessun qualcun ciascun quand senz grand po mo".split(" "));

/** True for a word worth marking as new: not a name, a letter, or part of an
 *  address, a tag or a number. */
function isWord(text: string, start: number, raw: string, names: Names, lead: string, language: string): boolean {
  if (raw.length < 2) return false;
  const form = plain(raw);
  if (FRAGMENTS.has(form)) return false;
  if (start === 0 && /[\p{L}\p{M}]$/u.test(lead)) return false; // the rest of a word
  const before = text.slice(Math.max(0, start - 2), start);
  const after = text.slice(start + raw.length, start + raw.length + 2);
  if (BEFORE_APOSTROPHE.has(form) && /^['’]/.test(after)) return false;
  // English contractions cut at the apostrophe: didn't, they've.
  if ((/n$/.test(form) && /^['’]t(?!\p{L})/u.test(text.slice(start + raw.length, start + raw.length + 3))) ||
    (["ll", "ve", "re"].includes(form) && /['’]$/.test(before))) return false;
  if (/[\d@#/_]$|[\p{L}\d]\.$/u.test(before) || /^[\d@/_]|^\.[\p{L}\d]/u.test(after)) return false;
  if (language === "de") return !isGermanName(raw, names);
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
    if (!item && !(names && !index.quiet.has(form) && isWord(text, start, m[0], names, before, index.language))) continue;
    found.push({ start, end, item, form });
    from = end;
  }
  return found;
}

/** The phrases and words with an apostrophe that were looked up, by their first word. */
export type Phrases = ReadonlyMap<string, readonly { form: string; pattern: RegExp }[]>;

/** Those of one language, known or not: so a paragraph has the same words before and
 *  after a phrase in it becomes known. */
export function phrasesOf(items: Iterable<Item>, language: string): Phrases {
  const phrases = new Map<string, { form: string; pattern: RegExp }[]>();
  for (const item of items) {
    if (item.language !== language) continue;
    for (const form of item.forms) {
      const parts = form.match(WORD);
      if (!parts || (parts.length === 1 && parts[0] === form)) continue;
      const list = phrases.get(parts[0]!) ?? [];
      if (list.some((p) => p.form === form)) continue;
      list.push({ form, pattern: patternOf(form) });
      list.sort((a, b) => b.form.length - a.form.length);
      phrases.set(parts[0]!, list);
    }
  }
  return phrases;
}

/** The words of a text and how often each is there: no names, numbers or single letters. A
 *  phrase that was looked up counts instead of the words in it. */
export function readWords(pieces: Iterable<{ text: string; before: string }>, names: Names, phrases: Phrases, language: string): Map<string, number> {
  const forms = new Map<string, number>();
  const add = (form: string) => void forms.set(form, (forms.get(form) ?? 0) + 1);
  for (const { text, before } of pieces) {
    let from = 0;
    for (const m of text.matchAll(WORD)) {
      const start = m.index;
      if (start < from) continue; // inside a phrase already found
      const form = plain(m[0]);
      const phrase = phrases.get(form)?.find((p) => {
        p.pattern.lastIndex = start;
        return p.pattern.test(text);
      });
      if (phrase) {
        add(phrase.form);
        from = phrase.pattern.lastIndex;
      } else if (isWord(text, start, m[0], names, before, language)) {
        add(form);
      }
    }
  }
  return forms;
}

/** The words of a paragraph that count when it is checked, each once. */
export const readForms = (pieces: Iterable<{ text: string; before: string }>, names: Names, phrases: Phrases, language: string): string[] =>
  [...readWords(pieces, names, phrases, language).keys()];
