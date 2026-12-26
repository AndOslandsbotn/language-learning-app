// The user's words in the pages being read. A page's script (reader.ts) sends the page's
// text; the words are looked for here, where no page can reach them, and only positions
// and colours go back. The text stays in memory, for the pages open, and is never saved.
import { native } from "./native.ts";
import { APP_TEXT } from "../shared/app-text.ts";
import type { SummaryBox } from "../shared/summary.ts";
import { barOf, headlineMark, sampleOf, type ArticleLevel, type ArticleText, type HeadlineMark, type KnownShare } from "../shared/article.ts";
import { ext } from "../shared/ext.ts";
import { chooseLanguage, isLangCode, learningCodes, type Detection, type LangCode, uiOf } from "../shared/languages.ts";
import { LANGUAGES, markLabels, appCode } from "../shared/languages.ts";
import type { NewItem } from "../shared/avatar.ts";
import { itemParty, type Party } from "../shared/item-party.ts";
import { buildIndex, learnNames, noNames, phrasesOf, readForms, readWords, type Match, type Names, type WordIndex } from "../shared/match.ts";
import { summaryError, type ArticleReply, type CheckReply, type HeadlinesReply, type LevelReply, type Request, type SummaryReply } from "../shared/messages.ts";
import { markedWord, marksIn, readArticleEnd, readPageText, readParagraphs, type Piece, type Shows } from "../shared/page-marks.ts";
import { articleId, NO_PARAGRAPH, printOf, readingOf, readPoints } from "../shared/reading.ts";
import { wordCount } from "../shared/text.ts";
import { getArticle, getKnown, getLookups, getReads, getSettings, type GoalReached } from "../shared/storage.ts";
import { dayOf, track } from "../shared/strength.ts";
import { speak, stopSpeaking } from "../speak.ts";
import { articleIn } from "../headlines.ts";
import { languageOfArticle, peekAt, type Peek } from "../peek.ts";
import { sameSite, siteBase } from "../shared/sites.ts";
import { isStory, storyAt } from "../shared/story.ts";
import { viewOf } from "../stories.ts";

interface Page {
  name: string;
  host: string;
  /** Its address when it was last heard from: never stored, only its fingerprint. */
  url: string;
  lang: string;
  sample: string;
  /** Its language, when the user is learning it. */
  language: LangCode | null;
  names: Names;
  pieces: Map<number, Piece>;
  /** Pieces with marks on the page now. */
  marked: Set<number>;
  chars: number;
  /** The pieces of the article while its end is on the screen. */
  article: number[] | null;
  /** The article's paragraphs by the page's number, with their pieces. */
  paragraphs: Map<number, number[]>;
  /** The pieces in checked paragraphs: their new words are not marked. */
  understood: Set<number>;
  /** Fingerprints of the paragraphs checked; null until looked up. */
  checked: Set<string> | null;
  /** The user closed the button for the rest of its paragraphs. */
  dismissed: boolean;
  /** The paragraphs checked by the button at the end of a story, to take that back. */
  finished: string[];
  /** Summaries and levels asked for. */
  summaries: number;
  /** The line at the top of its article. `key` is what it was worked out for. */
  top: { key: string; url: string; share: KnownShare | null; level: ArticleLevel | null; busy: boolean; error: { text: string; lang: string } | null };
  /** The addresses of its headlines. */
  headlines: string[];
  /** Goes up when everything is redone, so older work stops. */
  round: number;
}

/** The page read and one it opened, and a little history. */
const MAX_PAGES = 4;
const MAX_CHARS = 2_000_000;
/** Text looked through in one go; web pages and WordRaven share a processor. */
const SLICE_CHARS = 20_000;

const pages = new Map<string, Page>();

/** The switches, on this phone only. New words are not marked until the user wants it. */
export const DEFAULT_SHOWS: Shows = { own: true, new: false };
export const getShows = async (): Promise<Shows> => ({
  ...DEFAULT_SHOWS,
  ...((await ext.storage.local.get("marks")) as { marks?: Partial<Shows> }).marks,
});
let shows = DEFAULT_SHOWS;

/** `old`: made before the last change. Still good to recognise a tapped word. */
const indexes = new Map<LangCode, { day: string; index: WordIndex; old?: boolean }>();
async function indexFor(language: LangCode): Promise<WordIndex> {
  const now = new Date();
  const have = indexes.get(language);
  if (have?.day === dayOf(now) && !have.old) return have.index;
  const reading = readingOf(await getReads());
  const marked = await getKnown();
  const known = marked.filter((b) => b.language === language).flatMap((b) => b.forms);
  const index = buildIndex(track(await getLookups(), reading, marked).values(), language, now, known, readPoints(reading, language));
  indexes.set(language, { day: dayOf(now), index });
  return index;
}

/** A pause that also works while this page is hidden, when timers are slowed down. */
const breathe = () =>
  new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });

/** The language of a text: the phone's own detector, with the page's lang attribute as fallback. */
export async function detectIn(sample: string, pageLang: string): Promise<string | null> {
  let detected: Detection | null = null;
  try {
    detected = (await ext.i18n.detectLanguage(sample)) as Detection;
  } catch {
    // The phone cannot tell: go by the page's own language.
  }
  return chooseLanguage(detected, pageLang || null);
}

async function findLanguage(page: Page) {
  const found = storyAt(page.url)?.language ?? (await detectIn(page.sample, page.lang));
  page.language = isLangCode(found) && learningCodes(await getSettings()).includes(found) ? found : null;
}

let drawn = () => {};
/** Runs when marks have been drawn or have changed. */
export const onDrawn = (f: () => void) => void (drawn = f);

/** Looks through these pieces and tells the page what to mark. */
async function draw(page: Page, ids: number[]) {
  const mine = page.round;
  const index = page.language && (shows.own || shows.new) ? await indexFor(page.language) : null;
  let out: number[][] = [];
  let chars = 0;
  const send = () => {
    if (out.length) native.marks(page.host, JSON.stringify({ page: page.name, pieces: out }));
    out = [];
    chars = 0;
  };
  for (const id of ids) {
    if (mine !== page.round) return;
    const piece = page.pieces.get(id);
    if (!piece) continue;
    const marks = index ? marksIn(piece, index, page.names, page.understood.has(id) ? { ...shows, new: false } : shows) : [];
    if (marks.length) {
      page.marked.add(id);
      out.push([id, ...marks]);
    } else if (page.marked.delete(id)) {
      out.push([id]);
    }
    chars += piece.text.length;
    if (chars > SLICE_CHARS) {
      send();
      await breathe();
    }
  }
  send();
  drawn();
}

/** A page sent text: all of it at first, later what changed. */
export async function onText(json: string, url: string) {
  const got = readPageText(json);
  if (!got || !URL.canParse(url)) return;
  let page = pages.get(got.page);
  if (!page) {
    page = { name: got.page, host: new URL(url).hostname, url, paragraphs: new Map(), understood: new Set(), checked: null, lang: "", sample: "", language: null, names: noNames(), pieces: new Map(),
      marked: new Set(), chars: 0, article: null, dismissed: false, finished: [], summaries: 0, headlines: [], round: 0,
      top: { key: "", url: "", share: null, level: null, busy: false, error: null } };
    pages.set(got.page, page);
    for (const old of pages.keys()) if (pages.size > MAX_PAGES) pages.delete(old);
  }
  for (const id of got.gone) {
    page.chars -= page.pieces.get(id)?.text.length ?? 0;
    page.pieces.delete(id);
    page.marked.delete(id);
  }
  for (const piece of got.pieces) {
    const change = piece.text.length - (page.pieces.get(piece.id)?.text.length ?? 0);
    if (page.chars + change > MAX_CHARS) continue;
    page.chars += change;
    page.pieces.set(piece.id, piece);
    fresh.set(page, [...(fresh.get(page) ?? []), piece.id]);
    if (piece.reads) learnNames(piece.text, page.names, piece.before);
  }
  // All of it first: the whole text helps tell names from words that start a sentence.
  if (got.more) return;
  const ids = fresh.get(page) ?? [];
  fresh.delete(page);
  lastRead = page;
  page.lang = got.lang;
  if (got.sample) page.sample = got.sample;
  if (!page.language) await findLanguage(page);
  await draw(page, ids);
  await drawChecks(page);
  await drawHeadlines(page);
}
/** Pieces received and not yet looked through. */
const fresh = new WeakMap<Page, number[]>();

/** The end of a page's article came on the screen, or left it. */
export function onEnd(json: string) {
  const got = readArticleEnd(json);
  const page = got && pages.get(got.page);
  if (!page) return;
  for (const p of pages.values()) p.article = null;
  page.article = got.pieces.length ? got.pieces : null;
  drawn();
}

/** The user goes to another page. */
export function leavePages() {
  stopSpeaking();
  pages.forEach((p) => (p.article = null));
}

/** The language of the page read last, when the user is learning it. */
export const languageRead = (): LangCode | null => lastRead?.language ?? null;
let lastRead: Page | null = null;

/** A tapped word, when it is marked on its page. */
export function wordOn(name: string, word: string): { language: LangCode; match: Match } | null {
  const page = pages.get(name);
  const index = page?.language && indexes.get(page.language)?.index;
  const match = index ? markedWord(word, index, page!.names, shows) : null;
  return match ? { language: page!.language!, match } : null;
}

// ---- Check marks on paragraphs ----

/** The paragraphs of a page that have text, with their fingerprints. */
function paragraphsIn(page: Page) {
  return [...page.paragraphs].flatMap(([number, ids]) => {
    const pieces = ids.flatMap((id) => page.pieces.get(id) ?? []).filter((p) => p.reads);
    return pieces.length ? [{ number, ids, pieces, print: printOf(pieces.map((p) => p.text).join(" ")) }] : [];
  });
}

/** Tells the page which paragraphs get a check mark, and which are checked. */
async function drawChecks(page: Page) {
  if (!page.paragraphs.size) return;
  const id = await articleId(page.url);
  const checked = new Set((id && (await getArticle(id))?.paragraphs) || []);
  page.checked = checked;
  const on = id && page.language && (shows.own || shows.new);
  const checks = on ? paragraphsIn(page).map((p) => [p.number, checked.has(p.print) ? 1 : 0]) : [];
  native.marks(page.host, JSON.stringify({ page: page.name, pieces: [], checks, labels: markLabels(page.language, isStory(page.url)) }));
  void drawStory(page);
  void drawTop(page, Boolean(on));
  const before = page.understood;
  page.understood = new Set(paragraphsIn(page).flatMap((p) => (checked.has(p.print) ? p.ids : [])));
  const changed = [...page.pieces.keys()].filter((i) => before.has(i) !== page.understood.has(i));
  if (changed.length) await draw(page, changed);
  else drawn();
}

/** On the page of a story: what is around its text. */
async function drawStory(page: Page) {
  const story = await viewOf(page.url).catch(() => null);
  if (story) native.marks(page.host, JSON.stringify({ page: page.name, pieces: [], story }));
}

/** The story is finished: its other paragraphs are read too. Or the user takes that back. */
async function finish(page: Page, on: boolean) {
  const left = paragraphsIn(page).map((p) => p.print).filter((p) => !page.checked?.has(p));
  const prints = on ? [...new Set(left)] : page.finished;
  if (page.language && (!prints.length || (await setChecks(page.name, prints, on)))) {
    page.finished = on ? prints : [];
    const msg: Request = { type: "finish", language: page.language, on, url: page.url };
    await ext.runtime.sendMessage(msg);
  }
}
let showStories = (_language: string) => {};
export const onStories = (f: typeof showStories) => void (showStories = f);

/** Goes up when the words the user knows may have changed. */
let stamp = 0;

function showTop(page: Page) {
  const { top, language } = page;
  const article = language && top.share?.total ? barOf(language, top.share, top, isStory(top.url)) : null;
  native.marks(page.host, JSON.stringify({ page: page.name, pieces: [], article }));
}

/** The line at the top of the article: counts the words the user knows, when the article or
 *  the user's words have changed. */
async function drawTop(page: Page, on: boolean) {
  const { top } = page;
  const paragraphs = on ? paragraphsIn(page) : [];
  const key = paragraphs.length ? [page.language, stamp, page.url, ...paragraphs.map((p) => p.print)].join(" ") : "";
  if (key === top.key) return;
  top.key = key;
  // Another article on the same page.
  if (top.url !== page.url) Object.assign(top, { url: page.url, share: null, level: null, busy: false, error: null });
  if (!key) {
    top.share = null;
    return showTop(page);
  }
  const phrases = phrasesOf(track(await getLookups()).values(), page.language!);
  const words = [...readWords(paragraphs.flatMap((p) => p.pieces), page.names, phrases, page.language!)];
  const msg: Request = { type: "article", language: page.language!, words, url: page.url };
  const reply = (await ext.runtime.sendMessage(msg)) as ArticleReply;
  if (top.key !== key || !reply.ok) return; // a newer one is on its way
  top.share = reply.share;
  top.level = reply.level ?? top.level;
  showTop(page);
}

/** Asks Claude how hard the article is. */
async function askLevel(page: Page) {
  const { top } = page;
  if (!page.language || top.busy || top.level) return;
  const { url } = top;
  const { native: main } = await getSettings();
  const t = APP_TEXT[main];
  top.error = null;
  if (++page.summaries > MAX_SUMMARIES) top.error = { text: t.reloadAndRetry, lang: main };
  else {
    top.busy = true;
    showTop(page);
    const text = sampleOf(paragraphsIn(page).map((p) => p.pieces.map((x) => x.text).join("")));
    const msg: Request = { type: "level", language: page.language, text, url };
    const reply = await (ext.runtime.sendMessage(msg) as Promise<LevelReply>).catch(() => null);
    if (top.url !== url) return;
    top.busy = false;
    if (reply?.ok) top.level = reply.level;
    else top.error = { text: reply ? summaryError(t, reply) : t.reloadAndRetry, lang: main };
  }
  showTop(page);
}

/** The fingerprint of a page's paragraph, by its number. */
export function printAt(name: string, number: number | null): string {
  const page = pages.get(name);
  return (page && paragraphsIn(page).find((p) => p.number === number)?.print) ?? NO_PARAGRAPH;
}

/** Fireworks on the page when what was just marked gave the raven a new item, or reached the
 *  daily goal. */
export function cheer(name: string, language: LangCode, { reached, item }: { reached?: GoalReached; item?: NewItem }) {
  const page = pages.get(name);
  if (!page) return;
  const send = (party: Party) => native.marks(page.host, JSON.stringify({ page: page.name, pieces: [], party }));
  if (item) send(itemParty(appCode(language), item));
  const { goal } = uiOf(language).check;
  if (reached) send([goal.title, goal.line(reached.count, reached.streak)]);
}

/** Checks paragraphs, or takes that back. False when it could not be saved. */
export async function setChecks(name: string, prints: string[], on: boolean): Promise<boolean> {
  const page = pages.get(name);
  if (!page?.language) return false;
  const phrases = phrasesOf(track(await getLookups()).values(), page.language);
  const paragraphs = paragraphsIn(page).map((p) => ({ print: p.print, words: readForms(p.pieces, page.names, phrases, page.language!), count: wordCount(p.pieces.map((x) => x.text).join(" ")) }));
  const msg: Request = { type: "check", language: page.language, paragraphs, prints, on, url: page.url };
  const reply = (await ext.runtime.sendMessage(msg).catch(() => ({ ok: false }))) as CheckReply;
  if (!reply.ok) await drawChecks(page); // the page shows it as done already
  else cheer(name, page.language, reply);
  return reply.ok;
}

let silent = (_: LangCode) => {};
/** Runs when a paragraph could not be read aloud. */
export const onSilent = (f: (code: LangCode) => void) => void (silent = f);

/** Goes up with every paragraph read, so an older one that ends doesn't change the buttons. */
let reading = 0;

/** Reads a paragraph aloud, or stops when there is no text. */
async function say(page: Page, paragraph: number, text: string) {
  if (!text || !page.language) return stopSpeaking();
  const mine = ++reading;
  const code = page.language;
  const show = (spoken: number) => native.marks(page.host, JSON.stringify({ page: page.name, pieces: [], spoken }));
  const end = speak(text, code);
  show(paragraph);
  const how = await end;
  if (mine === reading) show(-1);
  if (how === "noVoice" || how === "failed") silent(code);
}

/** A summary costs money, and a page could pretend that its button was pressed: far more
 *  than anyone reads, and less than a few cents with the usual model. */
const MAX_SUMMARIES = 100;

/** Gets the main point of a text, to show under this paragraph. */
async function summarise(page: Page, number: number, text: string) {
  if (!page.language) return;
  const show = (summary: SummaryBox) =>
    native.marks(page.host, JSON.stringify({ page: page.name, pieces: [], summary: { paragraph: number, ...summary } }));
  const { native: main } = await getSettings();
  if (++page.summaries > MAX_SUMMARIES) return show({ text: APP_TEXT[main].reloadAndRetry, lang: main, error: true });
  const msg: Request = { type: "summary", language: page.language, text, url: page.url };
  const reply = (await ext.runtime.sendMessage(msg)) as SummaryReply;
  if (reply.ok) return show({ text: reply.text, lang: reply.lang });
  show({ text: summaryError(APP_TEXT[main], reply), lang: main, error: true });
}

/** A page told which paragraphs it has, or that the user pressed a check mark. */
export async function onCheck(json: string, url: string) {
  const got = readParagraphs(json);
  const page = got && pages.get(got.page);
  if (!page || !URL.canParse(url)) return;
  page.url = url;
  if ("paragraphs" in got) {
    page.paragraphs = got.paragraphs;
    await drawChecks(page);
    return;
  }
  if ("level" in got) return askLevel(page);
  if ("finish" in got) return isStory(url) ? finish(page, got.finish) : undefined;
  if ("stories" in got) return isStory(url) ? showStories(storyAt(url)!.language) : undefined;
  if ("headlines" in got) {
    page.headlines = got.headlines;
    return drawHeadlines(page);
  }
  if ("peek" in got) return peek(page, got.peek, got.article);
  if ("thing" in got) return isStory(url) ? say(page, -1, got.thing) : undefined;
  if ("say" in got) return say(page, got.paragraph, got.say);
  if ("sum" in got) return summarise(page, got.paragraph, got.sum);
  const paragraph = paragraphsIn(page).find((p) => p.number === got.paragraph);
  if (paragraph) await setChecks(page.name, [paragraph.print], got.on);
}

// ---- Headlines: the difficulty of an article that is not open ----

/** Tells the page which headlines get a mark; null when a finger held on one does nothing. */
async function drawHeadlines(page: Page) {
  const { language } = page;
  const on = language && !isStory(page.url) && (shows.own || shows.new);
  const headlines: Record<string, HeadlineMark> = {};
  if (on && page.headlines.length) {
    const msg: Request = { type: "headlines", urls: page.headlines, url: page.url };
    const { seen } = (await ext.runtime.sendMessage(msg)) as HeadlinesReply;
    for (const [url, { share, level }] of Object.entries(seen)) headlines[url] = headlineMark(language, share, level);
  }
  native.marks(page.host, JSON.stringify({ page: page.name, pieces: [], headlines: on ? headlines : null }));
}

/** What to show about an article: null while it is being read, "none" when that failed. */
let showPeek = (_url: string, _peek: Peek | "none" | null) => {};
export const onPeek = (f: typeof showPeek) => void (showPeek = f);

/** Articles looked at, the latest last, so that a second look fetches nothing. */
const texts = new Map<string, ArticleText>();
const MAX_TEXTS = 30;

const fetching = new Map<string, (html: string) => void>();
let fetches = 0;
/** The phone has fetched a page; empty when it could not. */
export const onFetched = (id: string, html: string) => fetching.get(id)?.(html);
/** What the page's script could not read itself: another part of the site, say. */
async function fetchArticle(url: string): Promise<ArticleText | null> {
  const id = String(++fetches);
  const html = await new Promise<string>((resolve) => {
    fetching.set(id, resolve);
    native.fetch(id, url, siteBase(new URL(url).hostname));
  });
  fetching.delete(id);
  return html ? articleIn(html) : null;
}

/** A finger is held on a headline; then the article comes, if the page could read it. */
async function peek(page: Page, url: string, article?: ArticleText | null) {
  // A page can ask for nothing but its own site.
  if (!page.language || !sameSite(new URL(url).hostname, page.host)) return;
  if (article === undefined) return showPeek(url, null);
  const text = article ?? texts.get(url) ?? (await fetchArticle(url).catch(() => null));
  if (text) {
    texts.delete(url);
    texts.set(url, text);
    for (const old of texts.keys()) if (texts.size > MAX_TEXTS) texts.delete(old);
  }
  const found = text && (await peekAt(url, languageOfArticle(text.lang, page.lang, page.language), text).catch(() => null));
  showPeek(url, found || "none");
}

/** The unchecked paragraphs of the article whose end is on the screen. */
export function restOfArticle(): { page: string; language: LangCode; prints: string[] } | null {
  const page = [...pages.values()].find((p) => p.article);
  if (!page?.language || !page.checked || page.dismissed || isStory(page.url) || !(shows.own || shows.new)) return null;
  const visible = new Set(page.article);
  const left = paragraphsIn(page).filter((p) => !page.checked!.has(p.print) && p.ids.some((id) => visible.has(id)));
  return left.length ? { page: page.name, language: page.language, prints: [...new Set(left.map((p) => p.print))] } : null;
}
export function dismissRest(name: string) {
  const page = pages.get(name);
  if (page) page.dismissed = true;
}

async function redrawAll(languages: boolean) {
  for (const page of [...pages.values()].reverse()) {
    page.round++;
    if (languages) await findLanguage(page);
    await draw(page, [...page.pieces.keys()]);
    await drawChecks(page);
    await drawHeadlines(page);
  }
}

const readShows = async () => void (shows = await getShows());
void readShows();
ext.storage.onChanged.addListener((changes) => {
  // Points from reading count from the next text on: no need to draw everything again.
  if (changes.lookups || changes.known || changes.reads) for (const have of indexes.values()) have.old = true;
  if (changes.lookups || changes.known || changes.reads || changes.settings) stamp++;
  if (changes.articles || changes.reads) for (const page of pages.values()) void drawChecks(page);
  if (changes.peeks || changes.levels) for (const page of pages.values()) void drawHeadlines(page);
  if (changes.marks) void readShows().then(() => redrawAll(false));
  else if (changes.lookups || changes.known || changes.settings) void redrawAll(Boolean(changes.settings));
});
