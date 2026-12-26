// The summary of a paragraph, or of a few short ones: in which language, and of which. Pure functions.

/** main: in the main language; easy and normal: in the language learned. */
export const SUMMARY_KINDS = ["main", "easy", "normal"] as const;
export type SummaryKind = (typeof SUMMARY_KINDS)[number];

/** The summary that goes with a level when the user chose none (Andreas decided these). */
export const usualSummary = (level: string): SummaryKind =>
  level === "A1" || level === "A2" ? "main" : level === "B1" ? "easy" : "normal";

/** The kind chosen in the settings, or else the usual one. */
export const summaryKind = (level: string, chosen?: unknown): SummaryKind =>
  SUMMARY_KINDS.find((k) => k === chosen) ?? usualSummary(level);

/** A shorter text gets no button: its summary would be about as long. */
export const SUMMARY_MIN_WORDS = 20;
/** A paragraph from this length has a summary of its own. */
const LONG_WORDS = 50;
/** Shorter ones are taken together until they have this many words. Some news sites (the BBC)
 *  have one sentence in each paragraph. */
const BLOCK_WORDS = 80;
/** Fewer words than this at the end join the block before. */
const REST_WORDS = 40;

/** Which paragraphs are summarised together: their places in the list, block by block. `starts`:
 *  the paragraph comes after a heading, so it begins a new block. */
export function summaryBlocks(paragraphs: readonly { words: number; starts: boolean }[]): number[][] {
  const blocks: number[][] = [];
  let open: number[] = [];
  const count = (block: readonly number[]) => block.reduce((n, i) => n + paragraphs[i]!.words, 0);
  const isShort = (i: number) => paragraphs[i]!.words < LONG_WORDS;
  const close = () => {
    if (!open.length) return;
    const before = blocks.at(-1);
    if (before && count(open) < REST_WORDS && !paragraphs[open[0]!]!.starts && before.every(isShort)) before.push(...open);
    else blocks.push(open);
    open = [];
  };
  paragraphs.forEach(({ starts }, i) => {
    if (starts || !isShort(i)) close();
    open.push(i);
    if (!isShort(i) || count(open) >= BLOCK_WORDS) close();
  });
  close();
  return blocks;
}
/** The most of a paragraph that is sent. */
export const SUMMARY_MAX_CHARS = 4000;

/** What a paragraph's box shows. `lang`: the language it is written in; `error`: it is no
 *  summary but says why there is none. */
export interface SummaryBox {
  text: string;
  lang: string;
  error?: true;
}
