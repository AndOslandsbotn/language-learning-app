// Finding the text to mark on a page, and the article in it. Used by the extension
// (src/highlight.ts) and by the app's script in pages (src/app/reader.ts), so nothing here
// may know anything about the user.

import { STORY_ID } from "./shared/story-id.ts";

/** Text we never mark: code, form fields and text being edited. */
export const SKIP = "script, style, noscript, textarea, select, option, code, pre, svg, math, [contenteditable=''], [contenteditable=true]";

/** Where new words are not marked: menus and the like, not text to read. */
export const NOT_TEXT = "nav, footer, aside, button, dialog, form, address, [role=navigation], [role=dialog], [role=button], [role=menu], [aria-hidden=true]";

/** Elements whose text reads as one piece, to see what comes before a word. */
const BLOCK = "p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, blockquote, figcaption, div, section, article, main, body";

/** The end of the text before this node in the same paragraph or heading. */
export function textBefore(node: Text): string {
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

export function textNodes(root: Node): Text[] {
  if (root instanceof Text) return [root];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
}

export interface Article {
  root: Element;
  last: Element;
}

/** The page's article: its element and last paragraph. Null on front pages and
 *  other pages without a long running text. */
export function findArticle(page: Document = document): Article | null {
  const story = page.getElementById(STORY_ID);
  const end = story?.querySelector(":scope > p:last-of-type");
  if (story && end) return { root: story, last: end };
  const groups = new Map<Element, { chars: number; last: Element }>();
  for (const p of page.querySelectorAll("p")) {
    const chars = p.textContent!.trim().length;
    if (chars < 60 || p.closest(NOT_TEXT)) continue;
    const root = p.closest("article, main, [role=main]") ?? page.body;
    groups.set(root, { chars: (groups.get(root)?.chars ?? 0) + chars, last: p });
  }
  const [root, best] = [...groups].sort((a, b) => b[1].chars - a[1].chars)[0] ?? [];
  return root && best && best.chars >= 600 ? { root, last: best.last } : null;
}

/** True for text of the article, headline included. What follows its last paragraph
 *  (links to other articles, comments) is left out. */
export const inArticle = (article: Article, node: Node): boolean =>
  article.last.contains(node) ||
  (article.root.contains(node) &&
    Boolean(article.last.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING));

/** True when more than half of an element's text is links: a list of other articles. */
function mostlyLinks(el: Element, length: number): boolean {
  let linked = 0;
  for (const a of el.querySelectorAll("a[href]")) linked += a.textContent!.trim().length;
  return linked > length / 2;
}

/** The paragraphs of the article that can be checked as read, in order. */
export const paragraphsOf = (article: Article): Element[] =>
  [...article.root.querySelectorAll("p, li, blockquote")].filter((el) => {
    const length = el.textContent!.trim().length;
    return (
      length >= (article.root.id === STORY_ID ? 1 : el.matches("p") ? 20 : 60) &&
      inArticle(article, el) &&
      !el.closest(`${NOT_TEXT}, ${SKIP}, figure`) &&
      !el.querySelector("p, li, blockquote, div") && // its own parts are the paragraphs
      !mostlyLinks(el, length)
    );
  });

/** The text nodes of a paragraph that are read. */
export const readNodes = (paragraph: Element): Text[] =>
  textNodes(paragraph).filter((n) => /\p{L}/u.test(n.data) && !n.parentElement?.closest(`${SKIP}, ${NOT_TEXT}`));

/** A paragraph's text to read aloud, in the order it is read. */
export const spokenText = (paragraph: Element): string =>
  textNodes(paragraph).filter((n) => !n.parentElement?.closest(`${SKIP}, ${NOT_TEXT}`)).map((n) => n.data).join("");
