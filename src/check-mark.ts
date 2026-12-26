// The buttons at the end of a paragraph: a loudspeaker that reads it aloud, and the check mark,
// "read and understood". After a long paragraph, or a few short ones, also one for a summary. Used by the extension (src/checks.ts) and by the app's script
// in pages (src/app/reader.ts), so it knows nothing about the user but whether the paragraph
// is checked.
import { NOT_TEXT, spokenText } from "./page-text.ts";
import { wordCount } from "./shared/text.ts";
import { summaryBlocks, SUMMARY_MIN_WORDS, type SummaryBox } from "./shared/summary.ts";
import { speechIcon } from "./speak.ts";

export const CHECK_TAG = "llr-check";

const STYLE = `
  :host { all: initial; position: relative; white-space: nowrap; }
  button { all: unset; box-sizing: border-box; position: relative; display: inline-flex; align-items: center; justify-content: center;
    width: 26px; height: 26px; margin: -4px 4px -4px 10px; vertical-align: middle; border: 1.5px solid #8a8a8a; border-radius: 50%;
    background: rgba(255, 255, 255, .85); color: #767676; cursor: pointer; user-select: none; -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent; }
  button::before { content: ""; position: absolute; inset: -9px; } /* room for a finger */
  button[hidden] { display: none; }
  .check, .sum { margin-left: 8px; }
  .check::before, .sum::before { left: -4px; }
  .sum { margin-right: 0; }
  .sum::before { right: -4px; }
  .sum[aria-expanded="true"] { background: #2b6cb0; border-color: #2b6cb0; color: #fff; }
  .box { display: block; box-sizing: border-box; margin: 8px 0 4px; padding: 8px 12px; border-left: 3px solid #2b6cb0; background: #eef5fc;
    color: #1a1a1a; font: 15px/1.5 system-ui, sans-serif; text-align: start; white-space: normal; }
  .box[hidden], .line[hidden] { display: none; }
  .line { position: absolute; width: 3px; border-radius: 2px; background: #2b6cb0; pointer-events: none; }
  .box.error { border-left-color: #b3261e; background: #fdf0ef; }
  .say { margin-right: 0; }
  .say::before { right: -4px; }
  .say[aria-pressed="true"] { background: #2b6cb0; border-color: #2b6cb0; color: #fff; }
  .check::after { content: "✓"; font: 700 14px/1 system-ui, sans-serif; }
  .check[aria-pressed="true"] { background: #2a7a2a; border-color: #2a7a2a; color: #fff; }
  button:focus-visible { outline: 2px solid #2b6cb0; outline-offset: 2px; }
  /* A mouse needs no room, and must reach the words on the line above. */
  @media (hover: hover) and (pointer: fine) { button::before { display: none; } }
  @media (hover: hover) {
    .check:hover { border-color: #2a7a2a; }
    .check[aria-pressed="false"]:hover { color: #2a7a2a; }
    .say:hover, .sum:hover { border-color: #2b6cb0; }
    .sum[aria-expanded="false"]:hover { color: #2b6cb0; }
    .say[aria-pressed="false"]:hover { color: #2b6cb0; }
  }`;

/** What the buttons are called, in the language of the page. */
export interface MarkLabels {
  check: string;
  say: string;
  stop: string;
  sum: string;
  /** For several paragraphs: how many in place of %. */
  sums: string;
  /** Closes the summary. */
  hide: string;
}


interface Mark {
  host: HTMLElement;
  button: HTMLElement;
  say: HTMLElement;
  sum: HTMLElement;
  box: HTMLElement;
  line: HTMLElement;
  /** Times put back after the page removed it. */
  again: number;
}
const marks = new Map<Element, Mark>();
/** A page that keeps removing it wins. */
const MAX_AGAIN = 5;

/** The paragraph being read aloud. */
let spoken: Element | null = null;
export const NO_LABELS: MarkLabels = { check: "", say: "", stop: "", sum: "", sums: "", hide: "" };
let names = NO_LABELS;

function drawSay(paragraph: Element, { say }: Mark) {
  const on = paragraph === spoken;
  if (say.getAttribute("aria-pressed") !== String(on)) {
    say.setAttribute("aria-pressed", String(on));
    say.replaceChildren(speechIcon(on));
  }
  const label = on ? names.stop : names.say;
  if (say.title === label) return;
  say.title = label;
  say.setAttribute("aria-label", label);
}

/** The paragraphs summarised together, by the last one, which has the button. */
let blocks = new Map<Element, { paragraphs: Element[]; words: number }>();
/** The blocks with their summary open, by the last paragraph; null while it is being written. */
const summaries = new Map<Element, SummaryBox | null>();

/** Groups the paragraphs that can be seen. A block that changed loses its summary. */
function findBlocks(all: readonly Element[]) {
  const seen = all.filter((p) => p.checkVisibility?.() !== false);
  const headings = [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter((h) => !h.closest(NOT_TEXT));
  let next = 0;
  const list = seen.map((p) => {
    const from = next;
    while (next < headings.length && headings[next]!.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING) next++;
    return { words: wordCount(spokenText(p)), starts: next > from };
  });
  const before = blocks;
  blocks = new Map(
    summaryBlocks(list).map((block) => [
      seen[block.at(-1)!]!,
      { paragraphs: block.map((i) => seen[i]!), words: block.reduce((n, i) => n + list[i]!.words, 0) },
    ]),
  );
  for (const last of summaries.keys()) {
    const [old, now] = [before.get(last)?.paragraphs, blocks.get(last)?.paragraphs];
    if (!now || old?.length !== now.length || old.some((p, i) => p !== now[i])) summaries.delete(last);
  }
}

/** The line beside the paragraphs of an open summary, when there are several. */
function placeLine(last: Element, { line }: Mark) {
  const paragraphs = blocks.get(last)?.paragraphs ?? [];
  line.hidden = !summaries.has(last) || paragraphs.length < 2;
  if (line.hidden) return;
  // From where it is now to where it should be: that works whatever the page has around it.
  line.style.cssText = "left:0;top:0;height:0";
  const at = line.getBoundingClientRect();
  const rects = paragraphs.map((p) => p.getBoundingClientRect());
  const left = Math.max(2, Math.min(...rects.map((r) => r.left)) - 10);
  const top = rects[0]!.top;
  line.style.cssText = `left:${left - at.left}px;top:${top - at.top}px;height:${rects.at(-1)!.bottom - top}px`;
}
/** Pictures that load and a turned phone move the text. */
const moved = new ResizeObserver(() => {
  for (const last of summaries.keys()) {
    const mark = marks.get(last);
    if (mark) placeLine(last, mark);
  }
});

/** Lines of text, the last one short. */
function summaryIcon(): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  const path = document.createElementNS(NS, "path");
  for (const [k, v] of [["viewBox", "0 0 16 16"], ["width", "16"], ["height", "16"], ["aria-hidden", "true"]] as const) svg.setAttribute(k, v);
  for (const [k, v] of [["d", "M3 4.5h10M3 8h10M3 11.5h5"], ["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "1.5"], ["stroke-linecap", "round"]] as const) path.setAttribute(k, v);
  svg.append(path);
  return svg;
}

function drawSummary(paragraph: Element, { sum, box }: Mark) {
  const open = summaries.has(paragraph);
  const block = blocks.get(paragraph);
  sum.hidden = !block || block.words < SUMMARY_MIN_WORDS || !names.sum;
  sum.setAttribute("aria-expanded", String(open));
  const many = block?.paragraphs.length ?? 1;
  const label = open ? names.hide : many > 1 ? names.sums.replace("%", String(many)) : names.sum;
  sum.title = label;
  sum.setAttribute("aria-label", label);
  const got = summaries.get(paragraph);
  box.hidden = !open;
  box.setAttribute("aria-busy", String(open && !got));
  box.className = got?.error ? "box error" : "box";
  box.lang = got?.lang ?? "";
  const text = open ? (got?.text ?? "…") : "";
  if (box.textContent !== text) box.textContent = text;
  placeLine(paragraph, marks.get(paragraph)!);
}

/** Shows a summary under the last of its paragraphs, unless the user has closed it meanwhile. */
export function setSummary(paragraph: Element, summary: SummaryBox) {
  const mark = marks.get(paragraph);
  if (!mark || !summaries.has(paragraph)) return;
  summaries.set(paragraph, summary);
  drawSummary(paragraph, mark);
}

/** Shows which paragraph is being read aloud: its loudspeaker becomes a stop button. */
export function setSpoken(paragraph: Element | null) {
  spoken = paragraph;
  for (const [p, mark] of marks) drawSay(p, mark);
}

/** Puts the buttons on exactly these paragraphs. `onCheck` runs when the user presses a check
 *  mark, `onSay` for a loudspeaker: `on` is false to stop. `onSum` when a summary of
 *  this text is wanted: give it to setSummary with the same paragraph.
 *  `sheet`: style it without a style element, which the rules of many sites forbid to the
 *  app's script (and which Firefox does not offer to an extension). */
export function drawCheckMarks(
  wanted: ReadonlyMap<Element, boolean>,
  { labels, sheet, onCheck, onSay, onSum }: {
    labels: MarkLabels;
    sheet: boolean;
    onCheck: (paragraph: Element, on: boolean) => void;
    onSay: (paragraph: Element, on: boolean) => void;
    onSum: (paragraph: Element, text: string) => void;
  },
): void {
  names = labels;
  for (const [paragraph, mark] of marks) {
    if (wanted.has(paragraph)) continue;
    mark.host.remove();
    marks.delete(paragraph);
    summaries.delete(paragraph);
  }
  for (const [paragraph, on] of wanted) {
    let mark = marks.get(paragraph);
    if (!mark) {
      const host = document.createElement(CHECK_TAG);
      const root = host.attachShadow({ mode: "closed" });
      if (sheet) {
        const s = new CSSStyleSheet();
        s.replaceSync(STYLE);
        root.adoptedStyleSheets = [s];
      } else {
        const s = document.createElement("style");
        s.textContent = STYLE;
        root.append(s);
      }
      const add = (cls: string, press: () => void) => {
        const button = document.createElement("button");
        button.setAttribute("type", "button");
        button.className = cls;
        root.append(button);
        // Leave the page's selection alone, and keep the page out of it: the paragraph may
        // be inside a link.
        button.addEventListener("mousedown", (ev) => ev.preventDefault());
        button.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (ev.isTrusted) press(); // not when the page pressed it
        });
        return button;
      };
      const say = add("say", () => onSay(paragraph, paragraph !== spoken));
      const sum = add("sum", () => {
        const open = !summaries.delete(paragraph);
        if (open) summaries.set(paragraph, null);
        drawSummary(paragraph, marks.get(paragraph)!);
        if (open) onSum(paragraph, blocks.get(paragraph)!.paragraphs.map(spokenText).join("\n"));
      });
      sum.append(summaryIcon());
      const button = add("check", () => {
        const next = button.getAttribute("aria-pressed") !== "true";
        button.setAttribute("aria-pressed", String(next)); // corrected if it can't be saved
        onCheck(paragraph, next);
      });
      const box = document.createElement("span");
      box.setAttribute("role", "status");
      // The paragraph may be inside a link.
      box.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      });
      const line = document.createElement("span");
      line.className = "line";
      root.append(box, line);
      paragraph.append(host);
      marks.set(paragraph, (mark = { host, button, say, sum, box, line, again: 0 }));
    } else if (mark.host.parentNode !== paragraph && mark.again < MAX_AGAIN) {
      mark.again++;
      paragraph.append(mark.host);
    }
    if (mark.button.getAttribute("aria-label") !== labels.check) {
      mark.button.setAttribute("aria-label", labels.check);
      mark.button.title = labels.check;
    }
    drawSay(paragraph, mark);
    mark.button.setAttribute("aria-pressed", String(on));
  }
  findBlocks([...wanted.keys()]);
  for (const paragraph of wanted.keys()) drawSummary(paragraph, marks.get(paragraph)!);
  moved.observe(document.body);
}
