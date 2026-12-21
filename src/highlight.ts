// Marks the user's words, and words new to the user, on the page and tells when the mouse rests on one.
// Everything happens in the browser: no page text is sent anywhere. The marks use
// the CSS Custom Highlight API (styles in static/content.css), which leaves the
// page's own elements alone. Browsers without it show no marks.
import { ext } from "./shared/ext.ts";
import { LANGUAGE_CODES } from "./shared/languages.ts";
import { buildIndex, findWords, isEmpty, learnNames, noNames, type Match, type Names, type WordIndex } from "./shared/match.ts";
import { getKnown, getLookups, getSettings } from "./shared/storage.ts";
import { track, type Item } from "./shared/strength.ts";

type Mark = Match & { range: StaticRange; name: string };

const NAMES = ["llr-weak", "llr-mid", "llr-strong", "llr-new"] as const;
const nameFor = (item: Item | null) => NAMES[!item ? 3 : item.strength < 30 ? 0 : item.strength < 60 ? 1 : 2]!;

/** Text we never mark: code, form fields and text being edited. */
const SKIP = "script, style, noscript, textarea, select, option, code, pre, svg, math, [contenteditable=''], [contenteditable=true]";

/** Where new words are not marked: menus and the like, not text to read. */
const NOT_TEXT = "nav, footer, aside, button, dialog, form, address, [role=navigation], [role=dialog], [role=button], [role=menu], [aria-hidden=true]";

/** Elements whose text reads as one piece, to see what comes before a word. */
const BLOCK = "p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, blockquote, figcaption, div, section, article, main, body";

/** Time for one stretch of work before the page gets its turn. */
const SLICE_MS = 8;

const marks = new Map<Text, Mark[]>();
let index: WordIndex | null = null;
/** The page's language, one of the user's own; null while nothing is marked. */
let language: string | null = null;
/** Which marks are turned on. */
let showOwn = true;
/** What the page says about names; null when new words are not marked. */
let names: Names | null = null;
/** Goes up when everything is redone, so work in progress for an older index stops. */
let round = 0;

function unmark(node: Text) {
  for (const m of marks.get(node) ?? []) CSS.highlights.get(m.name)?.delete(m.range);
  marks.delete(node);
}

/** The end of the text before this node in the same paragraph or heading. */
function textBefore(node: Text): string {
  const block = node.parentElement?.closest(BLOCK);
  let at: Node | null = node;
  while (at && at !== block) {
    let prev: Node | null = at.previousSibling;
    while (prev && !prev.textContent) prev = prev.previousSibling;
    if (prev) return prev instanceof Element && prev.matches(BLOCK) ? "" : (prev.textContent ?? "").slice(-6);
    at = at.parentNode;
  }
  return "";
}

function markNode(node: Text) {
  unmark(node);
  const parent = node.parentElement;
  if (!index || !node.isConnected || !parent || parent.closest(SKIP)) return;
  const news = names && !parent.closest(NOT_TEXT) ? names : null;
  const matches = findWords(node.data, index, news, news ? textBefore(node) : "");
  const found = matches.filter((m) => showOwn || !m.item).map((m): Mark => {
    const range = new StaticRange({ startContainer: node, startOffset: m.start, endContainer: node, endOffset: m.end });
    return { ...m, range, name: nameFor(m.item) };
  });
  if (!found.length) return;
  marks.set(node, found);
  for (const m of found) CSS.highlights.get(m.name)!.add(m.range);
}

function textNodes(root: Node): Text[] {
  if (root instanceof Text) return [root];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
}

/** Marks these nodes a slice at a time, so a long page stays responsive. */
async function markAll(nodes: Iterable<Text>, mine: number) {
  const list = [...nodes];
  let until = performance.now() + SLICE_MS;
  const each = async (work: (node: Text) => void) => {
    for (const node of list) {
      if (performance.now() > until) {
        await new Promise((r) => setTimeout(r));
        if (mine !== round) return false;
        until = performance.now() + SLICE_MS;
      }
      work(node);
    }
    return true;
  };
  // Names first: the whole text helps tell them from words that start a sentence.
  if (names) {
    const known = names;
    const learn = (node: Text) => {
      if (!node.parentElement?.closest(`${SKIP}, ${NOT_TEXT}`)) learnNames(node.data, known, textBefore(node));
    };
    if (!(await each(learn))) return;
  }
  await each(markNode);
}

/** Reads the vocabulary again and marks the whole page anew. */
async function refresh(detect: (text: string) => Promise<string | null>) {
  const mine = ++round;
  const settings = await getSettings();
  let next: WordIndex | null = null;
  let found: string | null = null;
  if (settings.highlight || settings.newWords) {
    const paragraphs = [...document.querySelectorAll("p")].slice(0, 40).map((p) => p.textContent ?? "").join(" ");
    const sample = (paragraphs.trim().length > 200 ? paragraphs : (document.body.textContent ?? "")).slice(0, 5000);
    found = await detect(sample);
    if (LANGUAGE_CODES.some((c) => c === found && settings.languages[c])) {
      const known = (await getKnown()).filter((b) => b.language === found).flatMap((b) => b.forms);
      next = buildIndex(track(await getLookups()).values(), found!, new Date(), known);
    }
  }
  if (mine !== round) return; // a newer refresh has started
  index = next && (settings.newWords || !isEmpty(next)) ? next : null;
  language = index && found;
  showOwn = settings.highlight;
  names = index && settings.newWords ? noNames() : null;
  for (const node of [...marks.keys()]) unmark(node);
  if (index) await markAll(textNodes(document.body), mine);
}

/** Words new to the user, as written in lower case, each once. */
export type NewWords = { language: string; forms: string[] };

function newWords(accept: (node: Text, mark: Mark) => boolean): NewWords | null {
  const forms = new Set<string>();
  for (const [node, list] of marks) {
    if (!list.some((m) => !m.item) || !node.isConnected) continue;
    if (node.parentElement?.checkVisibility?.() === false) continue;
    for (const m of list) if (!m.item && accept(node, m)) forms.add(m.form);
  }
  return language && forms.size ? { language, forms: [...forms] } : null;
}

/** The new words that lie wholly inside a selection. */
export const newWordsIn = (range: Range): NewWords | null =>
  newWords(
    (node, m) =>
      range.intersectsNode(node) &&
      (node !== range.startContainer || m.start >= range.startOffset) &&
      (node !== range.endContainer || m.end <= range.endOffset),
  );

/** The page's article: its element and last paragraph. Null on front pages and
 *  other pages without a long running text. */
export function findArticle(): { root: Element; last: Element } | null {
  const groups = new Map<Element, { chars: number; last: Element }>();
  for (const p of document.querySelectorAll("p")) {
    const chars = p.textContent!.trim().length;
    if (chars < 60 || p.closest(NOT_TEXT)) continue;
    const root = p.closest("article, main, [role=main]") ?? document.body;
    groups.set(root, { chars: (groups.get(root)?.chars ?? 0) + chars, last: p });
  }
  const [root, best] = [...groups].sort((a, b) => b[1].chars - a[1].chars)[0] ?? [];
  return root && best && best.chars >= 600 ? { root, last: best.last } : null;
}

/** The new words of the article, headline included. What follows its last
 *  paragraph (links to other articles, comments) is left out. */
export const newWordsOf = (article: { root: Element; last: Element }): NewWords | null =>
  newWords(
    (node) =>
      article.last.contains(node) ||
      (article.root.contains(node) &&
        Boolean(article.last.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING)),
  );

/** The marked word at a point of the window, with the box around it. */
function markAt(x: number, y: number): { mark: Mark; rect: DOMRect } | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
  };
  let node: Node | undefined;
  let offset = 0;
  if (doc.caretPositionFromPoint) {
    const at = doc.caretPositionFromPoint(x, y);
    node = at?.offsetNode;
    offset = at?.offset ?? 0;
  } else {
    const at = document.caretRangeFromPoint(x, y);
    node = at?.startContainer;
    offset = at?.startOffset ?? 0;
  }
  if (!(node instanceof Text)) return null;
  const mark = marks.get(node)?.find((m) => m.start <= offset && offset <= m.end);
  if (!mark || mark.end > node.length) return null;
  // The nearest caret can be far from the mouse: it must be inside the word's box.
  const rect = [...rangeOf(mark).getClientRects()].find(
    (r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 2 && y <= r.bottom + 2,
  );
  return rect ? { mark, rect } : null;
}

export function rangeOf(mark: { range: StaticRange }): Range {
  const range = document.createRange();
  range.setStart(mark.range.startContainer, mark.range.startOffset);
  range.setEnd(mark.range.endContainer, mark.range.endOffset);
  return range;
}

/** `item` is null for a word that is new to the user. */
export type HoveredWord = { item: Item | null; form: string; language: string; range: Range; rect: DOMRect };

/** Starts marking this page's words. `onWord` runs when the mouse has rested on a
 *  marked word, `onLeave` when it has been away from it for a moment; `isOurs` says
 *  whether the mouse is on what `onWord` has put on the page. */
export function startHighlights(options: {
  detect: (text: string) => Promise<string | null>;
  onWord: (word: HoveredWord) => void;
  onLeave: () => void;
  /** Runs when the marks have been drawn, at the start and after every change. */
  onMarked: () => void;
  isOurs: (ev: Event) => boolean;
}) {
  if (typeof CSS === "undefined" || !("highlights" in CSS) || !document.body) return;
  for (const name of NAMES) CSS.highlights.set(name, new Highlight());
  const again = () => void refresh(options.detect).then(options.onMarked, () => {});
  again();

  ext.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && (changes.lookups || changes.known || changes.settings)) again();
  });

  // Text the page adds or changes later.
  const changed = new Set<Text>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  new MutationObserver((list) => {
    if (!index) return;
    for (const m of list) {
      if (m.type === "characterData") changed.add(m.target as Text);
      for (const n of m.addedNodes) for (const t of textNodes(n)) changed.add(t);
    }
    timer ??= setTimeout(() => {
      timer = null;
      for (const node of marks.keys()) if (!node.isConnected) unmark(node);
      const nodes = [...changed];
      changed.clear();
      void markAll(nodes, round);
    }, 400);
  }).observe(document.body, { childList: true, characterData: true, subtree: true });

  let current: Mark | null = null;
  let wait: ReturnType<typeof setTimeout> | null = null;
  const later = (fn: () => void, ms: number) => {
    if (wait) clearTimeout(wait);
    wait = setTimeout(fn, ms);
  };
  let next: PointerEvent | null = null;
  document.addEventListener(
    "pointermove",
    (ev) => {
      if (ev.pointerType !== "mouse" || (!marks.size && !current)) return;
      const waiting = next !== null;
      next = ev;
      if (options.isOurs(ev)) {
        // On the buttons themselves: keep them.
        next = null;
        if (wait) clearTimeout(wait);
        return;
      }
      if (waiting) return;
      setTimeout(() => {
        const at = next;
        next = null;
        if (!at) return;
        const hit = at.buttons ? null : markAt(at.clientX, at.clientY);
        if (hit && hit.mark === current) {
          if (wait) clearTimeout(wait);
          return;
        }
        if (hit) {
          later(() => {
            if (!language) return;
            current = hit.mark;
            const { item, form } = hit.mark;
            options.onWord({ item, form, language, range: rangeOf(hit.mark), rect: hit.rect });
            // New words are everywhere at first: wait longer, so the buttons don't pop
            // up on every move of the mouse.
          }, hit.mark.item ? 180 : 450);
        } else if (current) {
          later(() => {
            current = null;
            options.onLeave();
          }, 350);
        } else if (wait) {
          clearTimeout(wait);
        }
      }, 40);
    },
    { passive: true },
  );
}
