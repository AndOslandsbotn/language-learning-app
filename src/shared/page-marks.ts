// Marked words in the phone app. The page sends its text to WordRaven, which finds the user's
// words there and answers with positions and colours only: numbers, never words. Pure
// functions; the drawing is in src/app/reader.ts, the state in src/app/marks.ts.
import type { ArticleText } from "./article.ts";
import { NEW } from "./mark-colours.ts";
import { MAX_SPOKEN } from "./speech.ts";
import { stepOf } from "./strength.ts";
import { findWords, type Match, type Names, type WordIndex } from "./match.ts";

/** The colour number of a word (COLOURS in mark-colours.ts): fainter as its points go up. */
export function colourOf({ item, form }: Pick<Match, "item" | "form">, index: Pick<WordIndex, "read">): number {
  const points = item ? item.points : (index.read.get(form) ?? 0);
  const step = stepOf(points);
  return item ? step : NEW + Math.max(1, step) - 1;
}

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

/** What a page says about its paragraphs: which there are, by its own numbers, with the
 *  pieces of text in each; or that the user pressed the check mark on one, or its
 *  loudspeaker: `say` is the text to read aloud, empty to stop; or that a summary of `sum`
 *  is wanted. */
export type Paragraphs = { page: string } & (
  | { paragraphs: Map<number, number[]> }
  | { paragraph: number; on: boolean }
  | { paragraph: number; say: string }
  | { paragraph: number; sum: string }
  /** The button for the article's level was pressed. */
  | { level: true }
  /** On the page of a story: the user has finished it, or takes that back; or wants the list. */
  | { finish: boolean }
  | { stories: true }
  /** The name of a thing in the picture of a story, to read aloud. */
  | { thing: string }
  /** The addresses of the page's headlines. */
  | { headlines: string[] }
  /** A finger is held on the headline with this address; then what its article says, null when
   *  the page's script could not read it. */
  | { peek: string; article?: ArticleText | null }
);

const isAddress = (x: unknown): x is string => typeof x === "string" && x.length <= 2000 && /^https?:\/\//.test(x) && URL.canParse(x);

function readArticle(raw: unknown): ArticleText | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { lang, paragraphs, other } = raw as Record<string, unknown>;
  if (!Array.isArray(paragraphs) || !Array.isArray(other)) return null;
  const pieces = (list: unknown): [string, string][] =>
    Array.isArray(list)
      ? list.flatMap((p): [string, string][] => (Array.isArray(p) && typeof p[0] === "string" && typeof p[1] === "string" ? [[p[0], p[1].slice(-6)]] : []))
      : [];
  return { lang: typeof lang === "string" ? lang.slice(0, 20) : "", paragraphs: paragraphs.map(pieces), other: pieces(other) };
}

export function readParagraphs(json: string): Paragraphs | null {
  const raw = parse(json);
  if (!raw) return null;
  const page = raw.page as string;
  if (isId(raw.paragraph) && typeof raw.on === "boolean") return { page, paragraph: raw.paragraph, on: raw.on };
  if (isId(raw.paragraph) && typeof raw.say === "string") return { page, paragraph: raw.paragraph, say: raw.say.slice(0, MAX_SPOKEN) };
  if (isId(raw.paragraph) && typeof raw.sum === "string") return { page, paragraph: raw.paragraph, sum: raw.sum.slice(0, MAX_SPOKEN) };
  if (raw.level === true) return { page, level: true };
  if (typeof raw.finish === "boolean") return { page, finish: raw.finish };
  if (typeof raw.thing === "string") return { page, thing: raw.thing.slice(0, 100) };
  if (raw.stories === true) return { page, stories: true };
  if (Array.isArray(raw.headlines)) return { page, headlines: raw.headlines.filter(isAddress).slice(0, 400) };
  if (isAddress(raw.peek)) {
    return raw.article === undefined ? { page, peek: raw.peek } : { page, peek: raw.peek, article: readArticle(raw.article) };
  }
  if (!Array.isArray(raw.paragraphs)) return null;
  const paragraphs = new Map<number, number[]>();
  for (const p of raw.paragraphs.slice(0, 2000)) {
    if (Array.isArray(p) && isId(p[0]) && Array.isArray(p[1])) paragraphs.set(p[0], p[1].filter(isId));
  }
  return { page, paragraphs };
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
    .flatMap((m) => [m.start, m.end, colourOf(m, index)]);
}

/** What a tapped word is, when it is marked: a word being learned, or a new one. */
export function markedWord(word: string, index: WordIndex, names: Names, shows: Shows): Match | null {
  const [m] = findWords(word, index, shows.new ? names : null);
  return m && m.start === 0 && m.end === word.length && (shows.own || !m.item) ? m : null;
}
