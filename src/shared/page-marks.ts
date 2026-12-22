// Marked words in the phone app. The page sends its text to WordRaven, which finds the user's
// words there and answers with positions and colours only: numbers, never words. Pure
// functions; the drawing is in src/app/reader.ts, the state in src/app/marks.ts.
import { findWords, type Match, type Names, type WordIndex } from "./match.ts";
import type { Item } from "./strength.ts";

/** 0 to 2: a word being learned, from weak to strong. 3: a word new to the user. */
export type Colour = 0 | 1 | 2 | 3;
export const colourOf = (item: Item | null): Colour => (!item ? 3 : item.strength < 30 ? 0 : item.strength < 60 ? 1 : 2);

/** A piece of text on the page (a text node), by the number the page gave it. */
export interface Piece {
  id: number;
  text: string;
  /** The end of the text just before it in the same paragraph. */
  before: string;
  /** False in menus and the like, where new words are not marked. */
  reads: boolean;
}

export interface PageText {
  /** The page's own random name, to tell pages apart. */
  page: string;
  /** Its lang attribute. */
  lang: string;
  /** Some running text, to tell the language from. */
  sample: string;
  pieces: Piece[];
  /** Pieces no longer on the page. */
  gone: number[];
  /** More of the same is on its way. */
  more: boolean;
}

/** The longest piece used; longer ones are not text to read. */
export const MAX_PIECE = 20_000;

const isId = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;
export const isPageName = (x: unknown): x is string => typeof x === "string" && /^[a-z0-9]{1,16}$/.test(x);

function parse(json: string): Record<string, unknown> | null {
  try {
    const raw: unknown = JSON.parse(json);
    return typeof raw === "object" && raw !== null && isPageName((raw as { page?: unknown }).page) ? (raw as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The text a page sent. The page itself could send anything, so it is checked. */
export function readPageText(json: string): PageText | null {
  const raw = parse(json);
  if (!raw || !Array.isArray(raw.pieces)) return null;
  const pieces: Piece[] = [];
  for (const p of raw.pieces) {
    if (!Array.isArray(p) || !isId(p[0]) || typeof p[1] !== "string" || p[1].length > MAX_PIECE) continue;
    pieces.push({ id: p[0], text: p[1], before: typeof p[2] === "string" ? p[2].slice(-6) : "", reads: p[3] === 1 });
  }
  return {
    page: raw.page as string,
    lang: typeof raw.lang === "string" ? raw.lang.slice(0, 20) : "",
    sample: typeof raw.sample === "string" ? raw.sample.slice(0, 5000) : "",
    pieces,
    gone: Array.isArray(raw.gone) ? raw.gone.filter(isId) : [],
    more: raw.more === true,
  };
}

/** The pieces of the article whose end is on the screen; none when it no longer is. */
export function readArticleEnd(json: string): { page: string; pieces: number[] } | null {
  const raw = parse(json);
  return raw && Array.isArray(raw.pieces) ? { page: raw.page as string, pieces: raw.pieces.filter(isId) } : null;
}

/** Which marks are turned on. */
export interface Shows {
  own: boolean;
  new: boolean;
}

/** The marks in a piece of text: start, end and colour of each, one after the other. */
export function marksIn(piece: Piece, index: WordIndex, names: Names, shows: Shows): number[] {
  return findWords(piece.text, index, shows.new && piece.reads ? names : null, piece.before)
    .filter((m) => shows.own || !m.item)
    .flatMap((m) => [m.start, m.end, colourOf(m.item)]);
}

/** The words new to the user in these pieces, each once. */
export function newForms(pieces: Iterable<Piece>, index: WordIndex, names: Names): string[] {
  const forms = new Set<string>();
  for (const p of pieces) {
    if (!p.reads) continue;
    for (const m of findWords(p.text, index, names, p.before)) if (!m.item) forms.add(m.form);
  }
  return [...forms];
}

/** What a tapped word is, when it is marked: a word being learned, or a new one. */
export function markedWord(word: string, index: WordIndex, names: Names, shows: Shows): Match | null {
  const [m] = findWords(word, index, shows.new ? names : null);
  return m && m.start === 0 && m.end === word.length && (shows.own || !m.item) ? m : null;
}
