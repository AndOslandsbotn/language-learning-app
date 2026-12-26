// The extension's check marks at the end of each paragraph of an article: "read and
// understood". The words of a checked paragraph get points (src/shared/strength.ts).
// Everything stays in the browser: the background gets the words, and saves only those
// and fingerprints (src/shared/reading.ts).
import { drawCheckMarks, setSpoken, setSummary } from "./check-mark.ts";
import { drawArticleBar } from "./article-bar.ts";
import { barOf, sampleOf, type ArticleLevel, type KnownShare } from "./shared/article.ts";
import { celebrate } from "./party.ts";
import type { NewItem } from "./shared/avatar.ts";
import { itemParty } from "./shared/item-party.ts";
import { speak, stopSpeaking } from "./speak.ts";
import { findArticle, NOT_TEXT, paragraphsOf, readNodes, SKIP, spokenText, textBefore, textNodes, type Article } from "./page-text.ts";
import { setChecked } from "./highlight.ts";
import { ext } from "./shared/ext.ts";
import { LANGUAGES, markLabels, appCode, type LangCode, uiOf } from "./shared/languages.ts";
import { learnNames, noNames, phrasesOf, readForms, readWords } from "./shared/match.ts";
import { summaryError, type ArticleReply, type CheckReply, type LevelReply, type Request, type SummaryReply } from "./shared/messages.ts";
import { articleId, NO_PARAGRAPH, printOf } from "./shared/reading.ts";
import { wordCount } from "./shared/text.ts";
import { APP_TEXT } from "./shared/app-text.ts";
import { getArticle, getLookups, getSettings, type GoalReached } from "./shared/storage.ts";
import { addressOf, isStory } from "./shared/story.ts";
import { track } from "./shared/strength.ts";

/** The page's language, when the user is learning it and marks are turned on. */
let language: LangCode | null = null;
let checked: ReadonlySet<string> = new Set();
/** Goes up with every drawing, so an older one that is still waiting stops. */
let round = 0;

const printIn = (paragraph: Element) => printOf(readNodes(paragraph).map((n) => n.data).join(" "));

/** Tells the user that a check mark was not saved. */
let onFailed = () => {};
/** Tells the user that a paragraph could not be read aloud. */
let onSilent = (_: LangCode) => {};

/** Goes up with every paragraph read, so an older one that ends doesn't change the buttons. */
let reading = 0;

/** Reads a paragraph aloud, or stops. */
async function say(paragraph: Element, on: boolean) {
  if (!on || !language) return stopSpeaking();
  const mine = ++reading;
  const code = language;
  const end = speak(spokenText(paragraph), code);
  setSpoken(paragraph);
  const how = await end;
  if (mine === reading) setSpoken(null);
  if (how === "noVoice" || how === "failed") onSilent(code);
}

/** Reads the name of a thing in the picture of a story aloud. */
export async function sayThing(name: string) {
  const code = language;
  if (!code) return;
  reading++;
  setSpoken(null);
  const how = await speak(name, code);
  if (how === "noVoice" || how === "failed") onSilent(code);
}

/** Gets the main point of a text, and shows it under this paragraph. */
async function summarise(paragraph: Element, text: string) {
  const { native } = await getSettings();
  const t = APP_TEXT[native];
  const none = (text: string) => setSummary(paragraph, { text, lang: native, error: true });
  if (!language) return;
  const msg: Request = { type: "summary", language, text, url: addressOf(location) };
  try {
    const reply = (await ext.runtime.sendMessage(msg)) as SummaryReply;
    if (reply.ok) setSummary(paragraph, reply);
    else none(summaryError(t, reply));
  } catch {
    none(t.reloadAndRetry); // the extension was updated
  }
}

/** The line at the top of the article. `key` is what it was worked out for. */
interface Top {
  key: string;
  url: string;
  share: KnownShare | null;
  level: ArticleLevel | null;
  busy: boolean;
  error: { text: string; lang: string } | null;
}
let top: Top = { key: "", url: "", share: null, level: null, busy: false, error: null };
/** Goes up when the words the user knows may have changed. */
let stamp = 0;

function showTop(paragraphs: readonly Element[]) {
  const bar = language && top.share?.total ? barOf(language, top.share, top, isStory(top.url)) : null;
  drawArticleBar(paragraphs, bar, { sheet: false, onLevel: () => void askLevel(paragraphs) });
}

/** Counts the words the user knows, when the article or the user's words have changed. */
async function paintTop(paragraphs: Element[]) {
  if (!language || !paragraphs.length) return showTop([]);
  const url = addressOf(location);
  const key = [language, stamp, url, ...paragraphs.map(printIn)].join(" ");
  if (key !== top.key) {
    const mine = (top = { ...(url === top.url ? top : { share: null, level: null, busy: false, error: null }), url, key });
    const phrases = phrasesOf(track(await getLookups()).values(), language);
    const pieces = paragraphs.flatMap(readNodes).map((n) => ({ text: n.data, before: textBefore(n) }));
    const msg: Request = { type: "article", language, words: [...readWords(pieces, namesHere(), phrases, language)], url };
    const reply = (await ext.runtime.sendMessage(msg)) as ArticleReply;
    if (top !== mine) return; // a newer one is on its way
    if (reply.ok) Object.assign(top, { share: reply.share, level: reply.level ?? top.level });
  }
  showTop(paragraphs);
}

/** Asks Claude how hard the article is. */
async function askLevel(paragraphs: readonly Element[]) {
  if (!language || top.busy) return;
  const { url } = top;
  Object.assign(top, { busy: true, error: null });
  showTop(paragraphs);
  const { native } = await getSettings();
  const t = APP_TEXT[native];
  const msg: Request = { type: "level", language, text: sampleOf(paragraphs.map(spokenText)), url };
  const reply = await (ext.runtime.sendMessage(msg) as Promise<LevelReply>).catch(() => null); // the extension was updated
  if (top.url !== url) return;
  top.busy = false;
  if (reply?.ok) top.level = reply.level;
  else top.error = { text: reply ? summaryError(t, reply) : t.reloadAndRetry, lang: native };
  showTop(paragraphs);
}

/** Puts the marks on the page as last known to be saved. */
function paint() {
  const article = language && findArticle();
  const wanted = new Map((article ? paragraphsOf(article) : []).map((p) => [p, checked.has(printIn(p))]));
  drawCheckMarks(wanted, {
    labels: markLabels(language, isStory(addressOf(location))),
    sheet: false,
    onSay: (paragraph, on) => void say(paragraph, on),
    onSum: (paragraph, text) => void summarise(paragraph, text).catch(() => {}),
    onCheck: (paragraph, on) => void setChecks([printIn(paragraph)], on).then((ok) => ok || onFailed()),
  });
  setChecked(new Set([...wanted].flatMap(([p, on]) => (on ? p : []))));
  void paintTop([...wanted.keys()]).catch(() => {});
}

/** Draws the check marks, or takes them away when `to` is null. */
export async function drawChecks(to: LangCode | null = language): Promise<void> {
  language = to;
  const mine = ++round;
  const id = language && (await articleId(addressOf(location)));
  const have = id ? await getArticle(id) : null;
  if (mine !== round) return;
  checked = new Set(have?.paragraphs);
  if (!id) language = null; // no web page: nothing to keep the marks under
  paint();
}

/** The fingerprints of the article's paragraphs not checked yet, each once. */
export const leftIn = (article: Article): string[] =>
  language
    ? [...new Set(paragraphsOf(article).filter((p) => p.checkVisibility?.() !== false).map(printIn))].filter((p) => !checked.has(p))
    : [];

/** The fingerprints of the paragraphs these places are in. */
export function printsAt(nodes: readonly Node[]): string[] {
  const article = findArticle();
  const paragraphs = new Set(article ? paragraphsOf(article) : []);
  return nodes.map((node) => {
    const paragraph = node.parentElement?.closest("p, li, blockquote");
    return paragraph && paragraphs.has(paragraph) ? printIn(paragraph) : NO_PARAGRAPH;
  });
}

/** Fireworks when what was just marked gave the raven a new item, or reached the daily goal. */
export function cheer(code: LangCode, { reached, item }: { reached?: GoalReached; item?: NewItem }) {
  if (item) celebrate(itemParty(appCode(code), item), false);
  if (!reached) return;
  const { goal } = uiOf(code).check;
  celebrate([goal.title, goal.line(reached.count, reached.streak)], false);
}

/** What tells names from other words: all text of the page that is read. */
function namesHere() {
  const names = noNames();
  for (const node of textNodes(document.body)) {
    if (!node.parentElement?.closest(`${SKIP}, ${NOT_TEXT}`)) learnNames(node.data, names, textBefore(node));
  }
  return names;
}

/** Checks paragraphs, or takes that back. False when it could not be saved: a page that was
 *  open when the extension was updated has lost its connection to it, and every call throws. */
export async function setChecks(prints: string[], on: boolean): Promise<boolean> {
  const ok = await save(prints, on).catch(() => false);
  if (!ok) paint(); // the paragraph shows it as done already
  return ok;
}

async function save(prints: string[], on: boolean): Promise<boolean> {
  const article = findArticle();
  if (!language || !article) return false;
  const names = namesHere();
  const phrases = phrasesOf(track(await getLookups()).values(), language);
  const paragraphs = paragraphsOf(article).map((p) => ({
    print: printIn(p),
    words: readForms(readNodes(p).map((n) => ({ text: n.data, before: textBefore(n) })), names, phrases, language!),
    count: wordCount(readNodes(p).map((n) => n.data).join(" ")),
  }));
  const msg: Request = { type: "check", language, paragraphs, prints, on, url: addressOf(location) };
  const reply = (await ext.runtime.sendMessage(msg)) as CheckReply;
  if (!reply.ok) return false;
  await drawChecks();
  cheer(msg.language as LangCode, reply);
  return true;
}

/** Redraws when the page changes, or when something is checked in another tab or on
 *  another device. `failed` runs when a check mark could not be saved, `silent` when a
 *  paragraph could not be read aloud. */
export function watchChecks(onDrawn: () => void, failed: () => void, silent: (code: LangCode) => void) {
  onFailed = failed;
  onSilent = silent;
  const again = () => void drawChecks().then(onDrawn, () => {});
  ext.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.lookups || changes.known || changes.reads || changes.settings) stamp++;
    if (changes.articles || changes.reads) again();
  });
  let timer: ReturnType<typeof setTimeout> | null = null;
  new MutationObserver(() => {
    if (!language || document.hidden) return;
    timer ??= setTimeout(() => {
      timer = null;
      again();
    }, 1500);
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
}
