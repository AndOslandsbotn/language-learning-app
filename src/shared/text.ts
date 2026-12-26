// Text helpers that do not touch the DOM (so they can be unit-tested in Node).

/** Longest selection looked up: a word or a short phrase, not a paragraph. */
export const MAX_SELECTION_WORDS = 8;
export const MAX_SELECTION_CHARS = 80;

/** Cleans selected text: trims surrounding punctuation and joins whitespace.
 *  Returns null when there is nothing to look up or the selection is too long. */
export function cleanSelection(raw: string): string | null {
  const text = raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[¿¡"'«“‘(\[—–-]+|[.,;:!?"'»”’)\]—–-]+$/g, "")
    .trim();
  if (!text || text.length > MAX_SELECTION_CHARS) return null;
  if (text.split(" ").length > MAX_SELECTION_WORDS) return null;
  if (!/\p{L}/u.test(text)) return null; // numbers or symbols only
  return text;
}

/** Longest page title or heading sent as context. */
export const MAX_CONTEXT_LINE_CHARS = 200;

/** Text on one line, with whitespace joined, cut to at most `max` characters. */
export function oneLine(text: string, max: number): string {
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}

/** The sentence of `text` that contains character `offset`. */
export function sentenceAround(text: string, offset: number, lang: string): string {
  let seg: Intl.Segmenter;
  try {
    seg = new Intl.Segmenter(lang.replace(/_/g, "-"), { granularity: "sentence" });
  } catch {
    seg = new Intl.Segmenter("es", { granularity: "sentence" }); // the page's lang is not a language code
  }
  for (const s of seg.segment(text)) {
    if (offset >= s.index && offset < s.index + s.segment.length) return s.segment.trim();
  }
  return text.trim();
}

/** How many words a text has. */
export const wordCount = (text: string): number => text.match(/\p{L}[\p{L}\p{M}\p{N}]*(?:['’-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu)?.length ?? 0;
