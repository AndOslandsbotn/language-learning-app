// Runs in every page opened in the app. Tells the app which word was tapped, or which
// phrase was selected, with the text around it; sends the page's text, and colours the
// places the app names in reply. It knows nothing about the user, only those places: a
// web page could read whatever is here.
import { contextOf } from "../context.ts";
import { CHECK_TAG, drawCheckMarks, NO_LABELS, setSpoken, setSummary, type MarkLabels } from "../check-mark.ts";
import { celebrate } from "../party.ts";
import type { Party } from "../shared/item-party.ts";
import { findArticle, inArticle, NOT_TEXT, paragraphsOf, readNodes, SKIP, spokenText, textBefore, textNodes } from "../page-text.ts";
import { COLOURS, markStyles, NEW } from "../shared/mark-colours.ts";
import type { SummaryBox } from "../shared/summary.ts";
import type { ArticleBar, HeadlineMark } from "../shared/article.ts";
import { articleIn, drawHeadlineMarks, fetchPage, headlineAt, headlines, HEADLINE_TAG, type Headline } from "../headlines.ts";
import { BAR_TAG, drawArticleBar } from "../article-bar.ts";
import { cleanSelection } from "../shared/text.ts";
import { STORY_HOST } from "../shared/story-id.ts";
import type { StoryView } from "../shared/story.ts";
import { drawStory } from "../story-page.ts";

/** From MainActivity.java. The token keeps advertising frames from using it. */
declare const AinosReader: {
  tap(token: string, json: string): void;
  miss(token: string): void;
  text(token: string, json: string): void;
  end(token: string, json: string): void;
  check(token: string, json: string): void;
};
/** Put in by the app when it adds this script to a page. */
declare const AINOS_TOKEN: string;

const LETTER = /[\p{L}\p{M}\p{N}'’-]/u;
/** A tap on these does what the page wants: open the link, press the button. */
const CONTROLS =
  "a[href], button, input, textarea, select, label, summary, video, audio, [role=button], [role=link], [contenteditable]";
/** The word tapped. */
const MARK = "ainos-word";
const STYLE = `
  ${markStyles("ainos")}
  ::highlight(${MARK}) { background-color: #ffd98a; color: #000; }`;

/** This page's name in messages. */
const PAGE = Math.random().toString(36).slice(2, 14) || "p";
const highlights = typeof CSS === "undefined" ? undefined : CSS.highlights;

let current: Range | null = null;

function send(range: Range, word: string) {
  current = range.cloneRange();
  const { req } = contextOf(range, word);
  const { sentence, paragraph, pageTitle, heading, at: offset } = req;
  const at = paragraphNumbers.get(range.startContainer.parentElement?.closest("p, li, blockquote") ?? document.body);
  AinosReader.tap(
    AINOS_TOKEN,
    JSON.stringify({ word, sentence, paragraph, pageTitle, heading, pageLang: document.documentElement.lang, page: PAGE, at, offset }),
  );
}

/** The word under the finger, or null when the tap was beside the text. A phrase being
 *  learned counts as one word. */
function wordAt(x: number, y: number): Range | null {
  const caret = document.caretRangeFromPoint(x, y);
  const node = caret?.startContainer;
  if (!caret || !(node instanceof Text)) return null;
  const text = node.data;
  let start = caret.startOffset;
  let end = start;
  const mark = marksOn(node).find((m) => m.colour < NEW && m.start <= start && start <= m.end);
  if (mark) {
    start = mark.start;
    end = mark.end;
  } else {
    while (start > 0 && LETTER.test(text[start - 1]!)) start--;
    while (end < text.length && LETTER.test(text[end]!)) end++;
    while (start < end && /['’-]/.test(text[start]!)) start++;
    while (end > start && /['’-]/.test(text[end - 1]!)) end--;
  }
  if (start === end) return null;
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const near = 6;
  const hit = [...range.getClientRects()].some(
    (r) => x >= r.left - near && x <= r.right + near && y >= r.top - near && y <= r.bottom + near,
  );
  return hit ? range : null;
}

/** The panel now covers this part of the screen, from the bottom: 0 when it closed.
 *  Moves the page if the word would be behind it. */
function room(covered: number) {
  if (covered <= 0) {
    current = null;
    highlights?.delete(MARK);
    return;
  }
  if (!current) return;
  const screen = window.visualViewport?.height ?? window.innerHeight;
  const top = window.visualViewport?.offsetTop ?? 0;
  const free = top + screen * (1 - covered);
  const below = current.getBoundingClientRect().bottom + 12 - free;
  if (below > 0) window.scrollBy({ top: below, behavior: "smooth" });
}

// ---- The page's text, and the marks on it ----

interface Sent {
  node: Text;
  text: string;
  marks: { start: number; end: number; colour: number; range: StaticRange }[];
}
const pieces = new Map<number, Sent>();
const numbers = new WeakMap<Text, number>();
let nextNumber = 0;

/** Text of one message, of one piece and of the whole page: the most that is sent. */
const MESSAGE_CHARS = 60_000;
const PIECE_CHARS = 20_000;
let charsLeft = 1_500_000;
/** Time for one stretch of work before the page gets its turn. */
const SLICE_MS = 8;

/** The marks on a piece of text, unless it has changed since. */
function marksOn(node: Text): Sent["marks"] {
  const piece = pieces.get(numbers.get(node) ?? -1);
  return piece && piece.text === node.data ? piece.marks : [];
}

function unmark(piece: Sent) {
  for (const m of piece.marks) highlights?.get(`ainos-${COLOURS[m.colour]}`)?.delete(m.range);
  piece.marks = [];
}

/** The app says where to put which colour. */
function drawMarks(json: string) {
  const got = JSON.parse(json) as { page: string; pieces: number[][]; checks?: [number, 0 | 1][]; labels?: MarkLabels; party?: Party; spoken?: number; summary?: SummaryBox & { paragraph: number }; article?: ArticleBar | null; story?: StoryView; headlines?: Record<string, HeadlineMark> | null };
  if (got.page !== PAGE) return; // for the page before this one
  if (got.checks && got.labels) drawChecks(got.checks, got.labels);
  if (got.spoken !== undefined) setSpoken(paragraphs.get(got.spoken) ?? null); // -1 for none
  const summarised = got.summary && paragraphs.get(got.summary.paragraph);
  if (summarised) setSummary(summarised, got.summary!);
  if (got.article !== undefined) drawTop(got.article);
  if (got.headlines !== undefined) {
    shownHeadlines = got.headlines;
    drawHeadlineMarks(shownHeadlines ? headlines() : [], shownHeadlines ?? {}, true);
  }
  if (got.story) {
    drawStory(got.story, {
      onFinish: (finish) => AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, finish })),
      onAll: () => AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, stories: true })),
      onSay: (thing) => AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, thing })),
    });
  }
  if (got.party) celebrate(got.party, true); // the daily goal is reached, or the raven has a new item
  for (const [id, ...marks] of got.pieces) {
    const piece = pieces.get(id!);
    if (!piece) continue;
    unmark(piece);
    if (!piece.node.isConnected || piece.node.data !== piece.text) continue; // changed: sent again soon
    for (let i = 0; i + 2 < marks.length; i += 3) {
      const [start, end, colour] = [marks[i]!, marks[i + 1]!, marks[i + 2]!];
      const highlight = highlights?.get(`ainos-${COLOURS[colour]}`);
      if (!highlight || end > piece.text.length) continue;
      const range = new StaticRange({ startContainer: piece.node, startOffset: start, endContainer: piece.node, endOffset: end });
      piece.marks.push({ start, end, colour, range });
      highlight.add(range);
    }
  }
}

const changed = new Set<Text>();
let sending = false;

/** Sends the text that is new or has changed, a slice at a time. */
async function sendText() {
  if (sending) return;
  sending = true;
  let batch: [number, string, string, 0 | 1][] = [];
  let gone: number[] = [];
  let size = 0;
  let sent = false;
  const post = (more: boolean) => {
    const paragraphs = more ? "" : [...document.querySelectorAll("p")].slice(0, 40).map((p) => p.textContent ?? "").join(" ");
    const sample = more || paragraphs.trim().length > 200 ? paragraphs : [...pieces.values()].slice(0, 400).map((p) => p.text).join(" ");
    AinosReader.text(
      AINOS_TOKEN,
      JSON.stringify({ page: PAGE, lang: document.documentElement.lang, sample: sample.slice(0, 5000), pieces: batch, gone, more }),
    );
    batch = [];
    gone = [];
    size = 0;
    sent = true;
  };
  for (const [id, piece] of pieces) {
    if (piece.node.isConnected) continue;
    unmark(piece);
    pieces.delete(id);
    numbers.delete(piece.node);
    gone.push(id);
  }
  let until = performance.now() + SLICE_MS;
  while (changed.size) {
    const nodes = [...changed];
    changed.clear();
    for (const node of nodes) {
      if (performance.now() > until) {
        await new Promise((r) => setTimeout(r));
        until = performance.now() + SLICE_MS;
      }
      const parent = node.parentElement;
      if (!parent || !node.isConnected) continue;
      const id = numbers.get(node);
      const old = id === undefined ? undefined : pieces.get(id);
      const text = node.data;
      if (old?.text === text) continue;
      if (old) unmark(old);
      const use = text.length <= PIECE_CHARS && text.length <= charsLeft && /\p{L}/u.test(text) && parent.closest("body") && !parent.closest(SKIP);
      if (!use) {
        if (id !== undefined && old) {
          pieces.delete(id);
          numbers.delete(node);
          gone.push(id);
        }
        continue;
      }
      const number = id ?? nextNumber++;
      numbers.set(node, number);
      pieces.set(number, { node, text, marks: [] });
      batch.push([number, text, textBefore(node), parent.closest(NOT_TEXT) ? 0 : 1]);
      charsLeft -= text.length;
      size += text.length;
      if (size > MESSAGE_CHARS) post(true);
    }
  }
  if (sent || batch.length || gone.length) post(false);
  sending = false;
  tellParagraphs();
  tellEnd();
  tellHeadlines();
}

/** The article's paragraphs by number, for the check marks. */
let paragraphs = new Map<number, Element>();
const paragraphNumbers = new WeakMap<Element, number>();
let nextParagraph = 0;
let toldParagraphs = "[]";
/** What was drawn last, to put back marks the page removed. */
let drawnChecks: { list: [number, 0 | 1][]; labels: MarkLabels } = { list: [], labels: NO_LABELS };

/** Tells the app which paragraphs the article has, when that has changed. */
function tellParagraphs() {
  const article = findArticle();
  paragraphs = new Map();
  const list: [number, number[]][] = [];
  for (const el of article ? paragraphsOf(article) : []) {
    const ids = readNodes(el).flatMap((n) => numbers.get(n) ?? []);
    if (!ids.length) continue;
    const number = paragraphNumbers.get(el) ?? nextParagraph++;
    paragraphNumbers.set(el, number);
    paragraphs.set(number, el);
    list.push([number, ids]);
  }
  const told = JSON.stringify(list);
  if (told === toldParagraphs) {
    drawTop(shownTop);
    return drawChecks(drawnChecks.list, drawnChecks.labels);
  }
  toldParagraphs = told;
  AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, paragraphs: list }));
}

/** What the line at the top of the article shows, to put it back when the page removed it. */
let shownTop: ArticleBar | null = null;
function drawTop(bar: ArticleBar | null) {
  shownTop = bar;
  drawArticleBar([...paragraphs.values()], bar, { sheet: true, onLevel: () => AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, level: true })) });
}

/** The app says which paragraphs get a check mark, and which are checked. */
function drawChecks(list: [number, 0 | 1][], labels: MarkLabels) {
  drawnChecks = { list, labels };
  const wanted = new Map<Element, boolean>();
  for (const [number, on] of list) {
    const el = paragraphs.get(number);
    if (el?.isConnected) wanted.set(el, on === 1);
  }
  drawCheckMarks(wanted, {
    labels,
    sheet: true,
    // The app speaks: web pages in it have no voices.
    onSay: (el, on) =>
      AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, paragraph: paragraphNumbers.get(el), say: on ? spokenText(el) : "" })),
    onSum: (el, text) => AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, paragraph: paragraphNumbers.get(el), sum: text })),
    onCheck: (el, on) => AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, paragraph: paragraphNumbers.get(el), on })),
  });
}

/** The marks beside the headlines, by address. Null: not a page in a language being learned. */
let shownHeadlines: Record<string, HeadlineMark> | null = null;
let toldHeadlines = "";
/** Tells the app which headlines the page has, when that has changed. */
function tellHeadlines() {
  const list = headlines();
  const urls = [...new Set(list.map((h) => h.url))];
  if (urls.join("\n") === toldHeadlines) return drawHeadlineMarks(shownHeadlines ? list : [], shownHeadlines ?? {}, true);
  toldHeadlines = urls.join("\n");
  AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, headlines: urls }));
}

/** Articles already sent: the app keeps them. */
const looked = new Set<string>();
/** A finger was held on a headline: the app shows how difficult its article is. */
async function peek({ url, title }: Headline) {
  const tell = (more: object) => AinosReader.check(AINOS_TOKEN, JSON.stringify({ page: PAGE, peek: url, ...more }));
  // The headline stands out, and stays above the panel.
  const range = document.createRange();
  range.selectNodeContents(title);
  current = range;
  highlights?.set(MARK, new Highlight(range));
  tell({});
  let article = null;
  try {
    const html = looked.has(url) ? null : await fetchPage(url);
    article = html === null ? null : articleIn(html);
  } catch {
    // The page's own rules may forbid reading it here: the app tries.
  }
  if (article) looked.add(url);
  tell({ article });
}

/** A headline being held, and one that was: the tap that ends it opens nothing. */
function watchHolding() {
  const HOLD_MS = 450;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let at: { headline: Headline; x: number; y: number } | null = null;
  const forget = () => {
    clearTimeout(timer);
    at = null;
  };
  const begin = () => {
    const now = at;
    forget();
    if (!now || !shownHeadlines) return;
    held = true;
    void peek(now.headline);
  };
  window.addEventListener("touchstart", (ev) => {
    forget();
    held = false;
    const headline = shownHeadlines && ev.touches.length === 1 ? headlineAt(ev.target) : null;
    if (!headline) return;
    const { clientX: x, clientY: y } = ev.touches[0]!;
    at = { headline, x, y };
    timer = setTimeout(begin, HOLD_MS);
  }, { capture: true, passive: true });
  window.addEventListener("touchmove", (ev) => {
    const t = ev.touches[0];
    if (at && t && Math.hypot(t.clientX - at.x, t.clientY - at.y) > 10) forget();
  }, { capture: true, passive: true });
  for (const type of ["touchend", "touchcancel", "scroll"]) window.addEventListener(type, forget, { capture: true, passive: true });
  // What the phone does itself with a held link: its menu, or dragging it.
  for (const type of ["contextmenu", "dragstart"]) {
    window.addEventListener(type, (ev) => {
      if (!ev.isTrusted || (!at && !held)) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      begin();
    }, true);
  }
  window.addEventListener("click", (ev) => {
    if (!held || !ev.isTrusted) return;
    held = false;
    ev.preventDefault();
    ev.stopImmediatePropagation();
  }, true);
}
let held = false;

/** What was last said about the end of the article: its pieces, "" when out of sight. */
let toldEnd = "";
/** Tells the app when the end of the article comes on the screen, or leaves it. */
function tellEnd() {
  const article = findArticle();
  const at = article !== null && article.last.getBoundingClientRect().bottom <= window.innerHeight;
  const ids = at
    ? [...pieces].filter(([, p]) => inArticle(article, p.node) && p.node.parentElement?.checkVisibility?.() !== false).map(([id]) => id)
    : [];
  if (ids.join() === toldEnd) return;
  toldEnd = ids.join();
  AinosReader.end(AINOS_TOKEN, JSON.stringify({ page: PAGE, pieces: ids }));
}

function watchText() {
  if (!highlights) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = () => {
    timer ??= setTimeout(() => {
      timer = undefined;
      if (sending) soon();
      else void sendText();
    }, 400);
  };
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") {
        if (m.target instanceof Text) changed.add(m.target);
      } else for (const n of m.addedNodes) for (const t of textNodes(n)) changed.add(t);
    }
    soon();
  }).observe(document.documentElement, { childList: true, characterData: true, subtree: true });
  for (const t of textNodes(document.documentElement)) changed.add(t);
  void sendText();
  let scrolled: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener(
    "scroll",
    () => {
      scrolled ??= setTimeout(() => {
        scrolled = undefined;
        tellEnd();
      }, 250);
    },
    { capture: true, passive: true },
  );
}

function start() {
  // Not a style element: the rules of many news sites forbid those.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(STYLE);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  for (const name of COLOURS) highlights?.set(`ainos-${name}`, new Highlight());
  watchHolding(); // before the taps below
  // On the window and first in line, so the page cannot swallow the tap.
  window.addEventListener(
    "click",
    (ev) => {
      if (!ev.isTrusted || !(ev.target instanceof Element) || ev.target.closest(CONTROLS)) return;
      if (location.host === STORY_HOST && ev.target.id.startsWith("story-")) return; // drawn by story-page.ts
      if (ev.target.localName === CHECK_TAG || ev.target.localName === BAR_TAG || ev.target.localName === HEADLINE_TAG) return; // our own
      if (window.getSelection()?.isCollapsed === false) return;
      const range = wordAt(ev.clientX, ev.clientY);
      const word = range && cleanSelection(range.toString());
      if (!range || !word) {
        AinosReader.miss(AINOS_TOKEN);
        return;
      }
      const mark = new Highlight(range);
      mark.priority = 1; // over the word's own colour
      highlights?.set(MARK, mark);
      send(range, word);
    },
    true,
  );
  // Holding a word selects it; dragging the handles makes it a phrase.
  let timer: ReturnType<typeof setTimeout> | undefined;
  document.addEventListener("selectionchange", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const sel = window.getSelection();
      if (held || !sel || sel.rangeCount === 0 || sel.isCollapsed) return;
      const word = cleanSelection(sel.toString());
      if (!word) return;
      highlights?.delete(MARK);
      send(sel.getRangeAt(0), word);
    }, 350);
  });
  watchText();
}

const page = window as unknown as { ainosRoom?: (covered: number) => void; ainosMarks?: (json: string) => void };
if (!page.ainosRoom) {
  page.ainosRoom = room;
  page.ainosMarks = drawMarks;
  start();
}
