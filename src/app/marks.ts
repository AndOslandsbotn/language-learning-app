// The user's words in the pages being read. A page's script (reader.ts) sends the page's
// text; the words are looked for here, where no page can reach them, and only positions
// and colours go back. The text stays in memory, for the pages open, and is never saved.
import { native } from "./native.ts";
import { ext } from "../shared/ext.ts";
import { chooseLanguage, isLangCode, learningCodes, type Detection, type LangCode } from "../shared/languages.ts";
import { buildIndex, learnNames, noNames, type Match, type Names, type WordIndex } from "../shared/match.ts";
import { markedWord, marksIn, newForms, readArticleEnd, readPageText, type Piece, type Shows } from "../shared/page-marks.ts";
import { getKnown, getLookups, getSettings } from "../shared/storage.ts";
import { dayOf, track } from "../shared/strength.ts";

interface Page {
  name: string;
  host: string;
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
  /** The user closed the button for the rest of its words. */
  dismissed: boolean;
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

const indexes = new Map<LangCode, { day: string; index: WordIndex }>();
async function indexFor(language: LangCode): Promise<WordIndex> {
  const now = new Date();
  const have = indexes.get(language);
  if (have?.day === dayOf(now)) return have.index;
  const known = (await getKnown()).filter((b) => b.language === language).flatMap((b) => b.forms);
  const index = buildIndex(track(await getLookups()).values(), language, now, known);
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
  const found = await detectIn(page.sample, page.lang);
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
    const marks = index ? marksIn(piece, index, page.names, shows) : [];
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
    page = { name: got.page, host: new URL(url).hostname, lang: "", sample: "", language: null, names: noNames(), pieces: new Map(),
      marked: new Set(), chars: 0, article: null, dismissed: false, round: 0 };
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
  page.lang = got.lang;
  if (got.sample) page.sample = got.sample;
  if (!page.language) await findLanguage(page);
  await draw(page, ids);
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
export const leavePages = () => pages.forEach((p) => (p.article = null));

/** A tapped word, when it is marked on its page. */
export function wordOn(name: string, word: string): { language: LangCode; match: Match } | null {
  const page = pages.get(name);
  const index = page?.language && indexes.get(page.language)?.index;
  const match = index ? markedWord(word, index, page!.names, shows) : null;
  return match ? { language: page!.language!, match } : null;
}

/** The new words of the article whose end is on the screen. */
export async function restOfArticle(): Promise<{ page: string; language: LangCode; forms: string[] } | null> {
  const page = [...pages.values()].find((p) => p.article);
  if (!page?.language || page.dismissed || !(shows.own || shows.new)) return null;
  const index = await indexFor(page.language);
  const pieces = (page.article ?? []).flatMap((id) => page.pieces.get(id) ?? []);
  const forms = newForms(pieces, index, page.names);
  return forms.length ? { page: page.name, language: page.language, forms } : null;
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
  }
}

const readShows = async () => void (shows = await getShows());
void readShows();
ext.storage.onChanged.addListener((changes) => {
  if (changes.lookups || changes.known) indexes.clear();
  if (changes.marks) void readShows().then(() => redrawAll(false));
  else if (changes.lookups || changes.known || changes.settings) void redrawAll(Boolean(changes.settings));
});
