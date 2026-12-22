// Runs in every page opened in the app. Tells the app which word was tapped, or which
// phrase was selected, with the text around it. Shows nothing itself except a mark on
// the word, and knows nothing about the user: a web page could read whatever is here.
import { contextOf } from "../context.ts";
import { cleanSelection } from "../shared/text.ts";

/** From MainActivity.java. The token keeps advertising frames from using it. */
declare const AinosReader: { tap(token: string, json: string): void; miss(token: string): void };
/** Put in by the app when it adds this script to a page. */
declare const AINOS_TOKEN: string;

const LETTER = /[\p{L}\p{M}\p{N}'’-]/u;
/** A tap on these does what the page wants: open the link, press the button. */
const CONTROLS =
  "a[href], button, input, textarea, select, label, summary, video, audio, [role=button], [role=link], [contenteditable]";
const MARK = "ainos-word";

let current: Range | null = null;

function send(range: Range, word: string) {
  current = range.cloneRange();
  const { req } = contextOf(range, word);
  const { sentence, paragraph, pageTitle, heading } = req;
  AinosReader.tap(
    AINOS_TOKEN,
    JSON.stringify({ word, sentence, paragraph, pageTitle, heading, pageLang: document.documentElement.lang }),
  );
}

/** The word under the finger, or null when the tap was beside the text. */
function wordAt(x: number, y: number): Range | null {
  const caret = document.caretRangeFromPoint(x, y);
  const node = caret?.startContainer;
  if (!caret || node?.nodeType !== Node.TEXT_NODE) return null;
  const text = node.textContent ?? "";
  let start = caret.startOffset;
  let end = start;
  while (start > 0 && LETTER.test(text[start - 1]!)) start--;
  while (end < text.length && LETTER.test(text[end]!)) end++;
  while (start < end && /['’-]/.test(text[start]!)) start++;
  while (end > start && /['’-]/.test(text[end - 1]!)) end--;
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
    CSS.highlights?.delete(MARK);
    return;
  }
  if (!current) return;
  const screen = window.visualViewport?.height ?? window.innerHeight;
  const top = window.visualViewport?.offsetTop ?? 0;
  const free = top + screen * (1 - covered);
  const below = current.getBoundingClientRect().bottom + 12 - free;
  if (below > 0) window.scrollBy({ top: below, behavior: "smooth" });
}

function start() {
  const style = document.createElement("style");
  style.textContent = `::highlight(${MARK}) { background: #ffd98a; color: #000; }`;
  document.documentElement.append(style);
  // On the window and first in line, so the page cannot swallow the tap.
  window.addEventListener(
    "click",
    (ev) => {
      if (!ev.isTrusted || !(ev.target instanceof Element) || ev.target.closest(CONTROLS)) return;
      if (window.getSelection()?.isCollapsed === false) return;
      const range = wordAt(ev.clientX, ev.clientY);
      const word = range && cleanSelection(range.toString());
      if (!range || !word) {
        AinosReader.miss(AINOS_TOKEN);
        return;
      }
      CSS.highlights?.set(MARK, new Highlight(range));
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
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
      const word = cleanSelection(sel.toString());
      if (!word) return;
      CSS.highlights?.delete(MARK);
      send(sel.getRangeAt(0), word);
    }, 350);
  });
}

const page = window as unknown as { ainosRoom?: (covered: number) => void };
if (!page.ainosRoom) {
  page.ainosRoom = room;
  start();
}
