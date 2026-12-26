// The text around a word on a page: what is sent along with a lookup. Used by the
// extension's content script and by the app's reader.
import { MAX_CONTEXT_LINE_CHARS, oneLine, sentenceAround } from "./shared/text.ts";
import type { LookupRequest } from "./shared/types.ts";

function blockAncestor(node: Node): HTMLElement {
  let el: HTMLElement | null =
    node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
  while (el && el !== document.body) {
    const display = getComputedStyle(el).display;
    if (display !== "inline" && display !== "inline-block") return el;
    el = el.parentElement;
  }
  return document.body;
}

/** The last h1-h3 before `node` in the page: the section or article heading. */
function headingBefore(node: Node): string {
  let found = "";
  for (const h of document.querySelectorAll("h1, h2, h3")) {
    if (h.contains(node)) break; // the selection is inside a heading
    if (!(h.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
    found = h.textContent ?? "";
  }
  return oneLine(found, MAX_CONTEXT_LINE_CHARS);
}

/** The word with everything sent along with a lookup, and where it is. */
export function contextOf(range: Range, word: string): { req: LookupRequest; rect: DOMRect } {
  const block = blockAncestor(range.startContainer);
  const text = block.textContent ?? "";
  // Offset of the selection inside the block's text.
  const before = document.createRange();
  before.selectNodeContents(block);
  before.setEnd(range.startContainer, range.startOffset);
  const offset = before.toString().length;
  const pageTitle = oneLine(document.title, MAX_CONTEXT_LINE_CHARS);
  const heading = headingBefore(range.startContainer);
  return {
    req: {
      word,
      sentence: sentenceAround(text, offset, document.documentElement.lang || "es"),
      paragraph: oneLine(text, 2000),
      at: offset,
      pageTitle,
      heading: heading === pageTitle ? "" : heading,
      language: "", // detected when the ? button is clicked
      level: "", // filled in by the background from settings
    },
    rect: range.getBoundingClientRect(),
  };
}
