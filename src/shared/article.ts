// The line at the top of an article: how many of its words the user knows, which is free, and
// how hard it is, which Claude is asked when the user presses the button. Pure functions.
import { isNativeCode, LEVELS, uiOf, textCode, type LangCode, type NativeCode } from "./languages.ts";
import { wordCount } from "./text.ts";

export type Level = (typeof LEVELS)[number];

/** Claude's judgement of an article, with the reason in the language `lang`. */
export interface ArticleLevel {
  level: Level;
  why: string;
  lang: NativeCode;
}

/** The levels kept on a device: the oldest go first. */
export const LEVELS_MAX = 500;

/** A level from another device, checked. */
export function readLevel(raw: unknown): ArticleLevel | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { level, why, lang } = raw as Record<string, unknown>;
  const known = LEVELS.find((l) => l === level);
  return known && typeof why === "string" && isNativeCode(lang) ? { level: known, why: why.slice(0, 300), lang } : null;
}

/** Words of an article, each time they are there: no names and numbers. */
export interface KnownShare {
  known: number;
  total: number;
}

/** What the line shows. The app sends it to the page as it is: texts only. */
export interface ArticleBar {
  lang: string;
  known: string;
  /** From 0 to 100, for the small bar. */
  percent: number;
  /** The button; empty when the level is there. */
  button: string;
  busy: boolean;
  level: string;
  why: string;
  whyLang: string;
  error: boolean;
}

/** The text of an article that is not open: each piece with what comes before it in its
 *  paragraph. `other` is the rest of the page, which helps tell names from words. */
export interface ArticleText {
  lang: string;
  paragraphs: [text: string, before: string][][];
  other: [text: string, before: string][];
}

/** The mark beside a headline the user has looked at, or whose level was checked. */
export interface HeadlineMark {
  lang: string;
  /** Empty when the user has not looked at it on this device. */
  known: string;
  /** Empty when Claude was not asked. */
  level: string;
  title: string;
}

/** Rounded down: 100 is for every word. */
export const percentOf = ({ known, total }: KnownShare): number => (total ? Math.floor((100 * known) / total) : 0);

export function barOf(
  code: LangCode,
  share: KnownShare,
  { level, busy, error }: { level: ArticleLevel | null; busy: boolean; error: { text: string; lang: string } | null },
  /** A story: its level is known. */
  story = false,
): ArticleBar {
  const t = uiOf(code).article;
  const percent = percentOf(share);
  return {
    lang: textCode(code),
    known: t.known(share.known, share.total, percent),
    percent,
    button: level || story ? "" : t.check,
    busy: busy && !level,
    level: level ? t.level(level.level) : "",
    why: level?.why ?? error?.text ?? "",
    whyLang: level?.lang ?? error?.lang ?? "",
    error: !level && error !== null,
  };
}

export function headlineMark(code: LangCode, share: KnownShare | null, level: ArticleLevel | null): HeadlineMark {
  const t = uiOf(code).article;
  const percent = share && percentOf(share);
  const title = [share && t.known(share.known, share.total, percent!), level && t.level(level.level)];
  return { lang: textCode(code), known: percent === null ? "" : t.percent(percent), level: level?.level ?? "", title: title.filter(Boolean).join(" · ") };
}

/** Enough to judge by, at half the price of a long article. */
const SAMPLE_WORDS = 400;
export const SAMPLE_CHARS = 5000;

/** The start of an article: whole paragraphs until there are enough words. */
export function sampleOf(paragraphs: readonly string[]): string {
  const sample: string[] = [];
  let words = 0;
  for (const p of paragraphs) {
    if (words >= SAMPLE_WORDS) break;
    sample.push(p.replace(/\s+/g, " ").trim());
    words += wordCount(p);
  }
  return sample.join("\n").slice(0, SAMPLE_CHARS);
}
