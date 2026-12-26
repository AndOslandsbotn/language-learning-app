// The difficulty of an article from its headline, without opening it: the same line as at the
// top of the article. For the extension (src/page-peek.ts) and the app (src/app/marks.ts).
// Counting the words is free; Claude is asked only when the user presses the button.
import { APP_TEXT } from "./shared/app-text.ts";
import { barOf, sampleOf, type ArticleBar, type ArticleLevel, type ArticleText, type KnownShare } from "./shared/article.ts";
import { ext } from "./shared/ext.ts";
import { baseCode, isLangCode, type LangCode, type NativeCode } from "./shared/languages.ts";
import { learnNames, noNames, phrasesOf, readWords } from "./shared/match.ts";
import { summaryError, type ArticleReply, type LevelReply, type Request } from "./shared/messages.ts";
import { getLookups, getSettings } from "./shared/storage.ts";
import { track } from "./shared/strength.ts";

export interface Peek {
  url: string;
  language: LangCode;
  text: ArticleText;
  share: KnownShare;
  level: ArticleLevel | null;
  busy: boolean;
  error: { text: string; lang: string } | null;
}

/** The article's own language when the page says it is another than that of the page with the
 *  headline: some newspapers have an edition in English. */
export function languageOfArticle(article: string, front: string, language: LangCode): LangCode {
  const [a, f] = [article, front].map(baseCode);
  return a !== f && isLangCode(a) ? a : language;
}

/** Counts the words the user knows. Null when that cannot be done. */
export async function peekAt(url: string, language: LangCode, text: ArticleText): Promise<Peek | null> {
  const names = noNames();
  const pieces = text.paragraphs.flat().map(([text, before]) => ({ text, before }));
  for (const p of pieces) learnNames(p.text, names, p.before);
  for (const [other, before] of text.other) learnNames(other, names, before);
  const phrases = phrasesOf(track(await getLookups()).values(), language);
  const msg: Request = { type: "article", language, words: [...readWords(pieces, names, phrases, language)], url, peek: true };
  const reply = (await ext.runtime.sendMessage(msg)) as ArticleReply;
  return reply.ok && reply.share.total ? { url, language, text, share: reply.share, level: reply.level, busy: false, error: null } : null;
}

/** Asks Claude how hard the article is. `drawn` runs when there is something new to show. */
export async function askPeek(peek: Peek, drawn: () => void): Promise<void> {
  if (peek.busy || peek.level) return;
  Object.assign(peek, { busy: true, error: null });
  drawn();
  const { native } = await getSettings();
  const t = APP_TEXT[native];
  const text = sampleOf(peek.text.paragraphs.map((p) => p.map(([piece]) => piece).join("")));
  const msg: Request = { type: "level", language: peek.language, text, url: peek.url };
  const reply = await (ext.runtime.sendMessage(msg) as Promise<LevelReply>).catch(() => null); // the extension was updated
  peek.busy = false;
  if (reply?.ok) peek.level = reply.level;
  else peek.error = { text: reply ? summaryError(t, reply) : t.reloadAndRetry, lang: native };
  drawn();
}

export const peekBar = (peek: Peek): ArticleBar => barOf(peek.language, peek.share, peek);

/** Says that the article could not be read from here. */
export const noPeek = (native: NativeCode): ArticleBar => ({
  lang: native, known: "", percent: 0, button: "", busy: false, level: "", why: APP_TEXT[native].noPeek, whyLang: native, error: true,
});

/** While the article is being fetched. */
export const waitPeek = (native: NativeCode): ArticleBar => ({ ...noPeek(native), why: "…", error: false });

/** Added to BAR_STYLE: the line as a small card of its own. */
export const PEEK_STYLE = `
  .bar { padding: 0; border: 0; background: none; gap: 10px; }
  .known { flex-direction: column-reverse; align-items: stretch; width: 100%; gap: 7px; font-weight: 600; }
  .known .track { width: 100%; }`;
