// Text helpers that do not touch the DOM (so they can be unit-tested in Node).

/** The sentence of `text` that contains character `offset`. */
export function sentenceAround(text: string, offset: number, lang: string): string {
  const seg = new Intl.Segmenter(lang, { granularity: "sentence" });
  for (const s of seg.segment(text)) {
    if (offset >= s.index && offset < s.index + s.segment.length) return s.segment.trim();
  }
  return text.trim();
}
