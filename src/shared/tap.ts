// The word tapped in the app, as the page's script sends it. The page itself could send
// anything, so the text is checked and cut before WordRaven shows or uses it.
import { cleanSelection, MAX_CONTEXT_LINE_CHARS, oneLine } from "./text.ts";
import type { LookupRequest } from "./types.ts";

export interface Tap {
  request: Omit<LookupRequest, "language" | "level">;
  /** The page's own lang attribute. */
  pageLang: string;
  /** The page's name, as in PageText (page-marks.ts). */
  page: string;
  /** The page's number for the article's paragraph it is in, as in Paragraphs. */
  paragraph: number | null;
}

export const MAX_TAP_TEXT = 2000;

export function readTap(json: string): Tap | null {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null) return null;
  const field = (name: string, max: number) => {
    const value = (raw as Record<string, unknown>)[name];
    return typeof value === "string" ? oneLine(value, max) : "";
  };
  const { at, offset } = raw as Record<string, unknown>;
  const word = cleanSelection(field("word", MAX_TAP_TEXT));
  if (!word) return null;
  return {
    request: {
      word,
      sentence: field("sentence", MAX_TAP_TEXT) || word,
      paragraph: field("paragraph", MAX_TAP_TEXT),
      ...(Number.isSafeInteger(offset) && (offset as number) >= 0 ? { at: offset as number } : {}),
      pageTitle: field("pageTitle", MAX_CONTEXT_LINE_CHARS),
      heading: field("heading", MAX_CONTEXT_LINE_CHARS),
    },
    pageLang: field("pageLang", 20),
    page: field("page", 16),
    paragraph: Number.isSafeInteger(at) ? (at as number) : null,
  };
}
