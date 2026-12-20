// Content script: notices a selected word, asks the background for hints and
// shows them one step at a time in a small popup.
import { ext } from "./shared/ext.ts";
import type { LookupReply, Request } from "./shared/messages.ts";
import type { HintDepth, HintResult, LookupRequest } from "./shared/types.ts";
import { sentenceAround } from "./shared/text.ts";

const MAX_WORD_CHARS = 40;

let host: HTMLElement | null = null;

function closePopup() {
  if (host) host.remove();
  host = null;
}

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

function readSelection(): { req: LookupRequest; rect: DOMRect } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const word = sel
    .toString()
    .trim()
    .replace(/^[¿¡"«“(]+|[.,;:!?"»”)]+$/g, "");
  if (!word || word.length > MAX_WORD_CHARS || /\s/.test(word)) return null; // one word for now
  const range = sel.getRangeAt(0);
  const block = blockAncestor(range.startContainer);
  const text = block.textContent ?? "";
  // Offset of the selection inside the block's text.
  const before = document.createRange();
  before.selectNodeContents(block);
  before.setEnd(range.startContainer, range.startOffset);
  const offset = before.toString().length;
  return {
    req: {
      word,
      sentence: sentenceAround(text, offset, "es"),
      paragraph: text.replace(/\s+/g, " ").trim().slice(0, 2000),
      language: "es", // Spanish only for the MVP
      level: "", // filled in by the background from settings
    },
    rect: range.getBoundingClientRect(),
  };
}

const STYLE = `
  :host { all: initial; }
  .box { position: fixed; z-index: 2147483647; max-width: 340px; padding: 10px 12px;
    font: 14px/1.45 system-ui, sans-serif; color: #1a1a1a; background: #fff;
    border: 1px solid #ccc; border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,.15); }
  .word { font-weight: 600; margin-bottom: 6px; }
  .hint { margin: 2px 0 6px; }
  .label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: .04em; }
  .note { font-size: 12px; color: #8a5a00; margin-top: 6px; }
  .err { color: #a00; }
  .row { display: flex; gap: 8px; margin-top: 8px; }
  button { font: inherit; font-size: 13px; padding: 3px 10px; border: 1px solid #bbb;
    border-radius: 5px; background: #f5f5f5; cursor: pointer; }
  button:hover { background: #eaeaea; }
`;

function el(tag: string, cls: string, text: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

/** Opens the popup near the selection and returns the element hints go into. */
function showPopup(rect: DOMRect, word: string): HTMLElement {
  closePopup();
  host = document.createElement("llr-popup");
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLE;
  const box = el("div", "box", "");
  box.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 356))}px`;
  const below = rect.bottom + 8;
  box.style.top = `${below > window.innerHeight - 180 ? Math.max(8, rect.top - 188) : below}px`;
  const body = el("div", "body", "…");
  box.append(el("div", "word", word), body);
  root.append(style, box);
  document.documentElement.append(host);
  return body;
}

function renderHints(body: HTMLElement, id: string | null, result: HintResult, notes: string[]) {
  let depth: HintDepth = 1;
  const draw = () => {
    body.replaceChildren(el("div", "label", "Pista"), el("div", "hint", result.hint1));
    if (depth >= 2) body.append(el("div", "label", "Sinónimos"), el("div", "hint", result.hint2.join(", ")));
    if (depth >= 3) body.append(el("div", "label", "English"), el("div", "hint", result.hint3));
    for (const n of notes) body.append(el("div", "note", n));
    if (depth < 3) {
      const more = el("button", "", "Más");
      more.addEventListener("click", (ev) => {
        ev.stopPropagation();
        depth = (depth + 1) as HintDepth;
        if (id) void ext.runtime.sendMessage({ type: "hintDepth", id, depth } satisfies Request);
        draw();
      });
      const row = el("div", "row", "");
      row.append(more);
      body.append(row);
    }
  };
  draw();
}

function errorText(reply: Exclude<LookupReply, { ok: true }>): string {
  switch (reply.error) {
    case "limit_reached":
      return `Spending limit reached ($${reply.spentUsd.toFixed(2)} of $${reply.limitUsd.toFixed(2)}). Raise it on the home page to continue.`;
    case "account_limit":
      return "Your Anthropic account is out of credits or at its spend limit.";
    case "no_api_key":
      return "No API key set. Add one on the extension's home page.";
    default:
      return `Could not get hints: ${reply.message}`;
  }
}

document.addEventListener("mouseup", (ev) => {
  if (host && ev.composedPath().includes(host)) return;
  // Let the selection settle (double-click selects on mouseup).
  setTimeout(async () => {
    const found = readSelection();
    if (!found) return;
    const body = showPopup(found.rect, found.req.word);
    let reply: LookupReply;
    try {
      reply = await ext.runtime.sendMessage({
        type: "lookup",
        request: found.req,
        url: location.href,
      } satisfies Request);
    } catch (err) {
      reply = { ok: false, error: "failed", message: String(err) };
    }
    if (!body.isConnected) return; // popup was closed meanwhile
    if (!reply.ok) {
      body.replaceChildren(el("div", "err", errorText(reply)));
      return;
    }
    const notes: string[] = [];
    if (reply.placeholder) notes.push("Placeholder hints: the hint engine is not built yet.");
    if (reply.budgetWarning) notes.push("Over 80% of your spending limit is used.");
    renderHints(body, reply.id, reply.result, notes);
  }, 10);
});

document.addEventListener("mousedown", (ev) => {
  if (host && !ev.composedPath().includes(host)) closePopup();
});
document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") closePopup();
});
