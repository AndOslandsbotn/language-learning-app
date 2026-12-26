// The line at the top of an article: the words the user knows, and its level. Used by the
// extension (src/checks.ts) and by the app's script in pages (src/app/reader.ts), so it knows
// nothing but the texts it shows (src/shared/article.ts).
import type { ArticleBar } from "./shared/article.ts";

export const BAR_TAG = "llr-article";

// It floats: a page's large first letter then stays on the paragraph's text (tried in Chrome; not so for a block or flex box).
const HOST_STYLE = "\n  :host { all: initial; display: block !important; float: left; width: 100%; margin: 0 0 14px; }";
/** For articleLine. */
export const BAR_STYLE = `
  .bar { box-sizing: border-box; width: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 8px 12px;
    border-left: 3px solid #2b6cb0; background: #eef5fc; color: #1a1a1a; font: 14px/1.4 system-ui, sans-serif; text-align: start; white-space: normal; }
  .known { display: inline-flex; align-items: center; gap: 8px; }
  .track { flex: none; width: 48px; height: 6px; border-radius: 3px; background: #c9d9ea; overflow: hidden; }
  .fill { display: block; height: 100%; background: #2a7a2a; }
  button { all: unset; box-sizing: border-box; min-height: 28px; padding: 3px 12px; border: 1px solid #2b6cb0; border-radius: 14px; background: #fff;
    color: #2b6cb0; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
  button:hover { background: #dcebfa; }
  button:focus-visible { outline: 2px solid #2b6cb0; outline-offset: 2px; }
  button[disabled] { color: #666; border-color: #aaa; cursor: default; background: #fff; }
  .level { font-weight: 700; }
  .error { color: #b3261e; }
  [hidden] { display: none !important; }
  @media (pointer: coarse) { button { min-height: 40px; border-radius: 20px; padding: 3px 16px; } }`;

interface Line {
  host: HTMLElement;
  draw: (bar: ArticleBar) => void;
  paragraph: Element;
  /** Times put back after the page removed it. */
  again: number;
}
let line: Line | null = null;
/** A page that keeps removing it wins. */
const MAX_AGAIN = 5;
let pressed = () => {};

/** The line itself, to put anywhere. `onLevel` runs when the user presses the button. */
export function articleLine(onLevel: () => void): { box: HTMLElement; draw: (bar: ArticleBar) => void } {
  const add = (parent: Node, tag: string, cls: string) => {
    const el = document.createElement(tag);
    el.className = cls;
    parent.appendChild(el);
    return el;
  };
  const box = document.createElement("div");
  box.className = "bar";
  const share = add(box, "span", "known");
  const fill = add(add(share, "span", "track"), "span", "fill");
  const known = add(share, "span", "count");
  const button = add(box, "button", "ask") as HTMLButtonElement;
  button.type = "button";
  const result = add(box, "span", "result");
  result.setAttribute("role", "status");
  const level = add(result, "span", "level");
  const why = add(result, "span", "why");
  // The paragraph may be inside a link.
  box.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
  });
  button.addEventListener("mousedown", (ev) => ev.preventDefault());
  button.addEventListener("click", (ev) => {
    if (ev.isTrusted) onLevel(); // not when the page pressed it
  });
  const draw = (bar: ArticleBar) => {
    box.lang = bar.lang;
    share.hidden = !bar.known;
    fill.style.width = `${bar.percent}%`;
    known.textContent = bar.known;
    button.hidden = !bar.button;
    button.disabled = bar.busy;
    button.textContent = bar.busy ? "…" : bar.button;
    button.setAttribute("aria-label", bar.button);
    result.hidden = !bar.level && !bar.why;
    level.textContent = bar.level;
    why.lang = bar.whyLang;
    why.className = bar.error ? "why error" : "why";
    why.textContent = bar.level && bar.why ? ` · ${bar.why}` : bar.why;
  };
  return { box, draw };
}

function make(sheet: boolean): Pick<Line, "host" | "draw"> {
  const host = document.createElement(BAR_TAG);
  const root = host.attachShadow({ mode: "closed" });
  if (sheet) {
    const s = new CSSStyleSheet();
    s.replaceSync(HOST_STYLE + BAR_STYLE);
    root.adoptedStyleSheets = [s];
  } else {
    const s = document.createElement("style");
    s.textContent = HOST_STYLE + BAR_STYLE;
    root.append(s);
  }
  const { box, draw } = articleLine(() => pressed());
  root.append(box);
  return { host, draw };
}

/** Puts the line above the text of the article's first paragraph, or takes it away when
 *  there is none. `onLevel` runs when the user presses the button. `sheet` as in check-mark.ts. */
export function drawArticleBar(paragraphs: readonly Element[], bar: ArticleBar | null, { sheet, onLevel }: { sheet: boolean; onLevel: () => void }): void {
  const seen = paragraphs.filter((p) => p.checkVisibility?.() !== false);
  const first = seen.find((p) => p.matches("p")) ?? seen[0];
  if (!first || !bar) {
    line?.host.remove();
    line = null;
    return;
  }
  pressed = onLevel;
  if (!line) {
    line = { ...make(sheet), paragraph: first, again: 0 };
    first.prepend(line.host);
  } else if (line.paragraph !== first) {
    line.paragraph = first;
    first.prepend(line.host);
  } else if (line.host.parentNode !== first && line.again < MAX_AGAIN) {
    line.again++;
    first.prepend(line.host);
  }
  line.draw(bar);
}
