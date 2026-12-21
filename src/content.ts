// Content script: when a word or short phrase is selected, shows a small button
// next to it. Only a click on that button sends anything: it asks the background
// for hints and shows them one step at a time in a small popup.
// It also marks words from the user's vocabulary (src/highlight.ts). Resting the
// mouse on one shows two buttons: "I know it", which is free, and the hints.
// Many new words are marked as known at once by selecting text, or with the button
// at the end of an article; both can be undone, and both are free.
import { ext } from "./shared/ext.ts";
import { findArticle, newWordsIn, newWordsOf, startHighlights, type HoveredWord, type NewWords } from "./highlight.ts";
import { errorText, type ConjugationReply, type KnewReply, type KnowAllReply, type LookupReply, type Request } from "./shared/messages.ts";
import type { FlagReason, HintDepth, HintResult, LookupRequest } from "./shared/types.ts";
import { cleanSelection, MAX_CONTEXT_LINE_CHARS, oneLine, sentenceAround } from "./shared/text.ts";
import {
  chooseLanguage,
  grammarLine,
  isLangCode,
  LANGUAGE_CODES,
  LANGUAGES,
  type Detection,
  type LangCode,
  type Language,
  type Mood,
} from "./shared/languages.ts";
import { fullTable, moodOf, personIndex } from "./shared/conjugate.ts";
import { allTenses, nonFiniteLine, tenseBlock } from "./conjugation-view.ts";
import { getSettings } from "./shared/storage.ts";

/** The one element we add to the page: holds the button, the bar on a marked word
 *  or the popup. */
let host: HTMLElement | null = null;
/** What `host` shows now. */
type Mode = "button" | "many" | "bar" | "popup";
let mode: Mode | null = null;

function closePopup() {
  if (host) host.remove();
  host = null;
  mode = null;
}

/** A fresh shadow root on the page, so page styles cannot reach our elements. */
function newHost(next: Mode): ShadowRoot {
  closePopup();
  host = document.createElement("llr-popup");
  mode = next;
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLE;
  root.append(style);
  document.documentElement.append(host);
  return root;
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

function readSelection(): { req: LookupRequest; rect: DOMRect } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const word = cleanSelection(sel.toString()); // a word or a short phrase
  if (!word) return null;
  return contextOf(sel.getRangeAt(0), word);
}

/** The word with everything sent along with a lookup, and where it is. */
function contextOf(range: Range, word: string): { req: LookupRequest; rect: DOMRect } {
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
      pageTitle,
      heading: heading === pageTitle ? "" : heading,
      language: "", // detected when the ? button is clicked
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
  .word { font-weight: 600; margin-bottom: 2px; }
  .grammar { font-size: 12px; color: #555; margin-bottom: 8px; }
  .box { overflow: auto; }
  .box.wide { width: min(480px, calc(100vw - 16px)); max-width: none; }
  button.small { font-size: 12px; padding: 1px 8px; }
  .conj { font-size: 13px; line-height: 1.4; }
  .conj .row { margin: 4px 0 8px; }
  .tense { padding: 3px 6px; border-radius: 5px; }
  .tense.seen { background: #eef5fc; }
  .tname { font-size: 12px; font-weight: 600; color: #2b6cb0; }
  .line.me { font-weight: 600; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 10px; margin-top: 4px; }
  .tabs { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0 2px; }
  .tabs button[aria-pressed="true"] { background: #2b6cb0; border-color: #2b6cb0; color: #fff; }
  .nonfinite { font-size: 12px; color: #555; }
  .hint { margin: 2px 0 6px; }
  .label { font-size: 11px; color: #666; text-transform: uppercase; letter-spacing: .04em; }
  .note { font-size: 12px; color: #8a5a00; margin-top: 6px; }
  .err { color: #a00; }
  .row { display: flex; gap: 8px; margin-top: 8px; }
  button { font: inherit; font-size: 13px; padding: 3px 10px; border: 1px solid #bbb;
    border-radius: 5px; background: #f5f5f5; cursor: pointer; }
  button:hover { background: #eaeaea; }
  button[hidden] { display: none; }
  .row .flag { margin-left: auto; border-color: transparent; background: none; color: #888; padding: 2px 6px; }
  .row .flag:hover { color: #a33; background: #f5f5f5; }
  .flagform { margin-top: 8px; padding: 8px; border: 1px solid #e3e3e3; border-radius: 6px; font-size: 13px; }
  .flagform label { display: block; margin: 2px 0; }
  .flagform input[type="checkbox"] { margin: 0 6px 0 0; vertical-align: -2px; }
  .flagform textarea { display: block; box-sizing: border-box; width: 100%; margin-top: 6px; min-height: 46px;
    font: inherit; font-size: 13px; padding: 4px 6px; border: 1px solid #ccc; border-radius: 5px; resize: vertical; }
  .done { font-size: 12px; color: #2a7a2a; margin-top: 6px; }
  .ask { position: fixed; z-index: 2147483647; width: 26px; height: 26px; padding: 0;
    border-radius: 50%; border: 1px solid #1d5fa8; background: #2b6cb0; color: #fff;
    font: 600 14px/24px system-ui, sans-serif; text-align: center;
    box-shadow: 0 2px 8px rgba(0,0,0,.25); }
  .bar { position: fixed; z-index: 2147483647; display: flex; gap: 2px; padding: 2px; background: #fff;
    border: 1px solid #ccc; border-radius: 7px; box-shadow: 0 2px 8px rgba(0,0,0,.2); }
  .bar button { width: 30px; height: 24px; padding: 0; border: 0; background: none; font: 600 14px/24px system-ui, sans-serif; }
  .bar .know { color: #2a7a2a; }
  .bar .know:hover, .bar .know:focus-visible { background: #e3f3e3; }
  .bar .more { color: #2b6cb0; }
  .bar .more:hover, .bar .more:focus-visible { background: #e3eefa; }
  .knew { color: #2a7a2a; }
  .many { position: fixed; z-index: 2147483647; padding: 5px 12px; border-radius: 16px; border: 1px solid #2a7a2a;
    background: #fff; color: #1f641f; font: 600 13px/1.4 system-ui, sans-serif; box-shadow: 0 2px 8px rgba(0,0,0,.2); }
  .many:hover, .many:focus-visible { background: #e3f3e3; }
  .dock { position: fixed; z-index: 2147483646; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 6px;
    max-width: calc(100vw - 32px); box-sizing: border-box; padding: 6px 8px 6px 12px; font: 13px/1.4 system-ui, sans-serif;
    color: #1a1a1a; background: #fff; border: 1px solid #ccc; border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,.2); }
  .dock .all { border-color: #2a7a2a; color: #1f641f; background: #fff; font-weight: 600; }
  .dock .all:hover { background: #e3f3e3; }
  .dock .close { border-color: transparent; background: none; color: #666; padding: 3px 7px; }
  .ask:hover, .ask:focus-visible { background: #1d5fa8; outline: 2px solid #9cc3ef; }
`;

function el(tag: string, cls: string, text: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

/** Opens the popup near the selection and returns the element hints go into. */
function showPopup(rect: DOMRect, word: string): HTMLElement {
  const root = newHost("popup");
  const box = el("div", "box", "");
  box.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 356))}px`;
  const below = rect.bottom + 8;
  box.style.top = `${below > window.innerHeight - 180 ? Math.max(8, rect.top - 188) : below}px`;
  const body = el("div", "body", "…");
  box.append(el("div", "word", word), body);
  root.append(box);
  return body;
}

function renderHints(
  body: HTMLElement,
  lang: Language,
  id: string | null,
  result: HintResult,
  notes: string[],
  req: LookupRequest,
) {
  const ui = lang.ui;
  const grammar = el("div", "", "");
  const hints = el("div", "", "");
  body.replaceChildren(grammar, hints);
  renderGrammar(grammar, lang, result, req.word);
  const flagArea = el("div", "", "");
  body.append(flagArea);
  let flagged = false;
  let depth: HintDepth = 1;
  // The deepest hint shown is what gets recorded; stepping back does not undo it.
  let deepest: HintDepth = 1;
  const draw = () => {
    hints.replaceChildren(el("div", "label", ui.hint), el("div", "hint", result.hint1));
    if (depth >= 2) hints.append(el("div", "label", ui.synonyms), el("div", "hint", result.hint2.join(", ")));
    if (depth >= 3) hints.append(el("div", "label", ui.english), el("div", "hint", result.hint3));
    for (const n of notes) hints.append(el("div", "note", n));
    const row = el("div", "row", "");
    if (depth < 3) {
      const more = el("button", "", ui.more);
      more.addEventListener("click", (ev) => {
        ev.stopPropagation();
        depth = (depth + 1) as HintDepth;
        if (depth > deepest) {
          deepest = depth;
          if (id) void ext.runtime.sendMessage({ type: "hintDepth", id, depth } satisfies Request);
        }
        draw();
      });
      row.append(more);
    }
    if (depth > 1) {
      const less = el("button", "", ui.less);
      less.addEventListener("click", (ev) => {
        ev.stopPropagation();
        depth = (depth - 1) as HintDepth;
        draw();
      });
      row.append(less);
    }
    if (!flagged) {
      const flag = el("button", "flag", "⚑");
      flag.title = ui.flag.button;
      flag.setAttribute("aria-label", ui.flag.button);
      flag.addEventListener("click", (ev) => {
        ev.stopPropagation();
        showFlagForm(flagArea, lang, () => {
          flagged = true;
          draw();
        }, (reasons, note) =>
          ext.runtime.sendMessage({
            type: "flag",
            lookupId: id,
            request: req,
            result,
            reasons,
            note,
            url: location.href,
          } satisfies Request),
        );
      });
      row.append(flag);
    }
    hints.append(row);
  };
  draw();
}

const FLAG_REASONS: FlagReason[] = ["gives_away", "wrong_meaning", "wrong_grammar", "other"];

/** The short form for flagging bad hints: what is wrong, and a note. */
function showFlagForm(
  area: HTMLElement,
  lang: Language,
  onSaved: () => void,
  send: (reasons: FlagReason[], note: string) => Promise<unknown>,
) {
  const t = lang.ui.flag;
  if (area.firstChild) {
    area.replaceChildren(); // a second click on the flag closes the form
    return;
  }
  const form = el("div", "flagform", "");
  const boxes = FLAG_REASONS.map((r) => {
    const label = el("label", "", "");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = r;
    label.append(box, t.reasons[r]);
    form.append(label);
    return box;
  });
  const note = document.createElement("textarea");
  note.placeholder = t.note;
  note.maxLength = 1000;
  // Keep typing to ourselves: pages often have keyboard shortcuts.
  for (const type of ["keydown", "keyup", "keypress"]) {
    note.addEventListener(type, (ev) => {
      ev.stopPropagation();
      if (type === "keydown" && (ev as KeyboardEvent).key === "Escape") closePopup();
    });
  }
  const save = el("button", "", t.save) as HTMLButtonElement;
  const cancel = el("button", "", t.cancel);
  const row = el("div", "row", "");
  row.append(save, cancel);
  form.append(note, row);
  area.replaceChildren(form);
  const box = area.closest(".box") as HTMLElement | null;
  if (box) fit(box);

  cancel.addEventListener("click", (ev) => {
    ev.stopPropagation();
    area.replaceChildren();
  });
  save.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    const reasons = boxes.filter((b) => b.checked).map((b) => b.value as FlagReason);
    save.disabled = true;
    try {
      await send(reasons.length ? reasons : ["other"], note.value.trim());
      area.replaceChildren(el("div", "done", t.saved));
      onSaved();
    } catch (err) {
      save.disabled = false;
      area.append(el("div", "err", String(err)));
    }
  });
}

/** Keeps the popup inside the window after it grows. */
function fit(box: HTMLElement) {
  box.style.maxHeight = `${window.innerHeight - 16}px`;
  const r = box.getBoundingClientRect();
  if (r.bottom > window.innerHeight - 8) box.style.top = `${Math.max(8, window.innerHeight - 8 - r.height)}px`;
  if (r.right > window.innerWidth - 8) box.style.left = `${Math.max(8, window.innerWidth - 8 - r.width)}px`;
}

/** The grammar line and, for verbs, a button that shows the conjugation:
 *  first the tense seen with all persons, then every tense by mood. */
function renderGrammar(wrap: HTMLElement, lang: Language, result: HintResult, word: string) {
  const ui = lang.ui;
  wrap.append(el("div", "grammar", grammarLine(lang, result)));
  if (result.partOfSpeech !== "verb") return;

  const seen = result.verb?.form;
  const seenFinite = lang.verbForms.find((f) => f.code === seen)?.finite ?? false;
  const me = personIndex(result.verb);
  const conj = el("div", "conj", "");
  const button = el("button", "small", ui.conjugation) as HTMLButtonElement;
  const less = el("button", "small", ui.less) as HTMLButtonElement;
  const row = el("div", "row", "");
  row.append(button, less);
  less.hidden = true;
  wrap.append(conj, row);

  let table: Record<string, string[]> | null = null;
  let step = 0;
  let tab: Mood = moodOf(lang, seen);
  const box = () => wrap.closest(".box") as HTMLElement | null;

  const verb = () => ({ lang, lemma: result.lemma, full: table! });
  const met = {
    tense: (code: string) => code === seen,
    line: (code: string, person: number | null) => (code === seen && person === me ? "me" : ""),
  };

  const draw = () => {
    button.hidden = step === 2;
    less.hidden = step === 0;
    box()?.classList.toggle("wide", step === 2);
    if (step === 0) {
      conj.replaceChildren();
      button.textContent = ui.conjugation;
    } else if (step === 1) {
      // The tense seen; for an infinitive or participle, the forms without person.
      const code = seenFinite && seen ? seen : seen ? null : "ind_present";
      const name = code ? lang.verbForms.find((f) => f.code === code)?.name ?? code : "";
      conj.replaceChildren(code ? tenseBlock(verb(), code, name, met) : nonFiniteLine(verb()));
      button.textContent = ui.allTenses;
    } else {
      const onTab = (m: Mood) => {
        tab = m;
        draw();
      };
      conj.replaceChildren(...allTenses(verb(), tab, onTab, met));
    }
    const b = box();
    if (b) fit(b);
  };

  button.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    if (!table) {
      button.disabled = true;
      conj.replaceChildren(el("div", "note", ui.loading));
      let reply: ConjugationReply;
      try {
        reply = await ext.runtime.sendMessage({
          type: "conjugation",
          language: lang.code,
          lemma: result.lemma,
          word,
          seen: result.verb,
          url: location.href,
        } satisfies Request);
      } catch (err) {
        reply = { ok: false, error: "failed", message: String(err) };
      }
      button.disabled = false;
      if (!reply.ok) {
        conj.replaceChildren(el("div", "err", errorText(reply)));
        return;
      }
      table = fullTable(lang, reply.table);
    }
    step = Math.min(2, step + 1);
    draw();
  });
  less.addEventListener("click", (ev) => {
    ev.stopPropagation();
    step = Math.max(0, step - 1);
    draw();
  });
}

/** The language of the selected text: the browser's own detector on the
 *  paragraph, with the page's lang attribute as fallback. */
async function detectLanguage(text: string): Promise<string | null> {
  let detected: Detection | null = null;
  try {
    detected = (await ext.i18n.detectLanguage(text)) as Detection;
  } catch {
    // Detection unavailable: fall back to the page's language.
  }
  return chooseLanguage(detected, document.documentElement.lang || null);
}

/** English name of a language code, for the "not one of your languages" note. */
function languageName(code: string | null): string {
  if (!code) return "an unknown language";
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

type Found = NonNullable<ReturnType<typeof readSelection>>;

/** Shows the small button at the end of the selection. Nothing is sent yet. */
function showButton(found: Found) {
  const root = newHost("button");
  const btn = el("button", "ask", "?");
  btn.title = "Get hints for this (Ainos)";
  btn.setAttribute("aria-label", `Get hints for "${found.req.word}"`);
  const r = found.rect;
  btn.style.left = `${Math.max(4, Math.min(r.right + 4, window.innerWidth - 32))}px`;
  btn.style.top = `${r.top >= 34 ? r.top - 30 : Math.min(r.bottom + 4, window.innerHeight - 30)}px`;
  // Keep the page's selection when the button is pressed.
  btn.addEventListener("mousedown", (ev) => ev.preventDefault());
  btn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    void lookUp(found);
  });
  root.append(btn);
}

/** The two buttons on a marked word: "I know it" and the hints. */
function showBar(word: HoveredWord) {
  if (mode === "button" || mode === "many" || mode === "popup" || window.getSelection()?.isCollapsed === false) return;
  const lang = LANGUAGES[word.language as LangCode];
  const found = contextOf(word.range, word.range.toString().replace(/\s+/g, " "));
  found.rect = word.rect;
  const root = newHost("bar");
  const bar = el("div", "bar", "");
  bar.lang = lang.code;
  const know = el("button", "know", "✓") as HTMLButtonElement;
  const more = el("button", "more", "?");
  know.title = lang.ui.marked.know;
  know.setAttribute("aria-label", lang.ui.marked.know);
  more.title = lang.ui.marked.hints;
  more.setAttribute("aria-label", lang.ui.marked.hints);
  bar.append(know, more);
  const r = word.rect;
  bar.style.left = `${Math.max(4, Math.min(r.left + r.width / 2 - 33, window.innerWidth - 72))}px`;
  bar.style.top = `${r.top >= 34 ? r.top - 31 : r.bottom + 1}px`;
  // Leave the page's selection and focus alone.
  bar.addEventListener("mousedown", (ev) => ev.preventDefault());
  more.addEventListener("click", (ev) => {
    ev.stopPropagation();
    void lookUp(found);
  });
  know.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    know.disabled = true;
    if (!word.item) {
      closePopup();
      void knowAll({ language: word.language, forms: [word.form] });
      return;
    }
    const reply = (await ext.runtime
      .sendMessage({
        type: "knew",
        item: word.item.key,
        form: found.req.word,
        sentence: found.req.sentence,
        url: location.href,
      } satisfies Request)
      .catch(() => ({ ok: false }))) as KnewReply;
    showKnew(found, lang, reply);
  });
  root.append(bar);
}

/** The message in the corner: the button at the end of an article, or what was just
 *  marked as known with a way back. Apart from `host`, so neither closes the other. */
let dock: HTMLElement | null = null;
let dockShows: "article" | "saved" | null = null;
/** Words behind the article button now on show, to redraw it only when that changes. */
let dockCount = 0;
let dockTimer: ReturnType<typeof setTimeout> | null = null;

function closeDock() {
  if (dockTimer) clearTimeout(dockTimer);
  dock?.remove();
  dock = null;
  dockShows = null;
}

function openDock(shows: "article" | "saved", lang: Language, content: (Node | string)[], onClose = () => {}) {
  closeDock();
  dock = document.createElement("llr-dock");
  dockShows = shows;
  const root = dock.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLE;
  const box = el("div", "dock", "");
  box.lang = lang.code;
  box.setAttribute("role", "status");
  const close = el("button", "close", "×");
  close.title = lang.ui.many.close;
  close.setAttribute("aria-label", lang.ui.many.close);
  close.addEventListener("click", () => {
    closeDock();
    onClose();
  });
  box.append(...content, close);
  root.append(style, box);
  document.documentElement.append(dock);
}

/** Marks words as known without a lookup, and offers to undo it. */
async function knowAll(words: NewWords) {
  const lang = LANGUAGES[words.language as LangCode];
  const send = (msg: Request) =>
    ext.runtime.sendMessage(msg).catch(() => ({ ok: false })) as Promise<KnowAllReply>;
  const reply = await send({ type: "knowAll", ...words, url: location.href });
  if (!reply.ok) {
    openDock("saved", lang, ["Could not save this. Reload the page (F5) and try again."]);
    return;
  }
  const undo = el("button", "", lang.ui.many.undo);
  undo.addEventListener("click", () => {
    closeDock();
    void send({ type: "undoKnowAll", ids: reply.ids, url: location.href });
  });
  openDock("saved", lang, [lang.ui.many.saved(words.forms.length), undo]);
  dockTimer = setTimeout(closeDock, 12_000);
}

/** The button for a selection too long to look up: marks its new words as known. */
function showMany(words: NewWords, x: number, y: number) {
  const lang = LANGUAGES[words.language as LangCode];
  const root = newHost("many");
  const btn = el("button", "many", `✓ ${lang.ui.many.these(words.forms.length)}`);
  btn.lang = lang.code;
  btn.addEventListener("mousedown", (ev) => ev.preventDefault());
  btn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    closePopup();
    window.getSelection()?.removeAllRanges();
    void knowAll(words);
  });
  root.append(btn);
  const r = btn.getBoundingClientRect();
  btn.style.left = `${Math.max(8, Math.min(x + 6, window.innerWidth - r.width - 8))}px`;
  btn.style.top = `${Math.max(8, Math.min(y + 12, window.innerHeight - r.height - 8))}px`;
}

/** What the selection offers: hints for a word or phrase, or else marking all of its
 *  new words as known. */
function offer(x: number, y: number) {
  const found = readSelection();
  if (found) {
    showButton(found);
    return;
  }
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  const words = newWordsIn(sel.getRangeAt(0));
  if (words) showMany(words, x, y);
}

/** Closed by the user: not shown again on this page. */
let articleDone = false;

/** Shows "I know all the rest" once the end of the article is on the screen. */
function checkArticleEnd() {
  if (articleDone || dockShows === "saved") return;
  const article = findArticle();
  const bottom = article?.last.getBoundingClientRect().bottom ?? Infinity;
  const words = article && bottom <= window.innerHeight ? newWordsOf(article) : null;
  if (!article || !words) {
    if (dockShows === "article") closeDock();
    return;
  }
  if (dockShows === "article" && dockCount === words.forms.length) return;
  const lang = LANGUAGES[words.language as LangCode];
  const button = el("button", "all", `✓ ${lang.ui.many.rest(words.forms.length)}`);
  button.addEventListener("click", () => {
    // Counted again: words may have been looked up since the button was drawn.
    const now = newWordsOf(article);
    closeDock();
    if (now) void knowAll(now);
  });
  openDock("article", lang, [button], () => (articleDone = true));
  dockCount = words.forms.length;
}

/** After "I know it": the saved translation to check against, and a way back. */
function showKnew(found: Found, lang: Language, reply: KnewReply) {
  const body = showPopup(found.rect, found.req.word);
  const box = body.closest(".box")!;
  box.setAttribute("lang", lang.code);
  if (!reply.ok) {
    body.replaceChildren(el("div", "err", "Could not save this. Reload the page (F5) and try again."));
    return;
  }
  box.querySelector(".word")!.prepend(el("span", "knew", "✓ "));
  body.replaceChildren();
  if (reply.translation) body.append(el("div", "label", lang.ui.english), el("div", "hint", reply.translation));
  const row = el("div", "row", "");
  const oops = el("button", "", lang.ui.marked.oops);
  oops.addEventListener("click", (ev) => {
    ev.stopPropagation();
    // Counts as having needed the translation.
    void ext.runtime.sendMessage({ type: "hintDepth", id: reply.id, depth: 3 } satisfies Request);
    closePopup();
  });
  row.append(oops);
  body.append(row);
}

/** Sends the lookup and shows the hints. Runs only after a click on the button.
 *  `forced` is set when the user corrected the detected language. */
async function lookUp(found: Found, forced?: LangCode) {
  const body = showPopup(found.rect, found.req.word);
  let reply: LookupReply;
  let lang: Language | null = null;
  try {
    const settings = await getSettings();
    const mine = LANGUAGE_CODES.filter((c) => settings.languages[c]);
    const detected = forced ?? (await detectLanguage(found.req.paragraph || found.req.sentence));
    if (!isLangCode(detected) || !mine.includes(detected)) {
      // Not a language the user is learning: send nothing, offer a correction.
      body.replaceChildren(
        el("div", "note", `This text looks like ${languageName(detected)}. Ainos is set up for:`),
      );
      const row = el("div", "row", "");
      for (const code of mine) {
        const b = el("button", "", LANGUAGES[code].name);
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          void lookUp(found, code);
        });
        row.append(b);
      }
      body.append(row);
      return;
    }
    lang = LANGUAGES[detected];
    body.closest(".box")?.setAttribute("lang", lang.code);
    reply = await ext.runtime.sendMessage({
      type: "lookup",
      request: { ...found.req, language: lang.code },
      url: location.href,
    } satisfies Request);
  } catch (err) {
    // After the extension is reloaded or updated, scripts already in open
    // pages lose their connection to it until the page is reloaded.
    const stale = !ext.runtime?.id || /context invalidated/i.test(String(err));
    reply = stale
      ? { ok: false, error: "failed", message: "The extension was updated. Reload this page (F5) and try again." }
      : { ok: false, error: "failed", message: String(err) };
  }
  if (!body.isConnected) return; // popup was closed meanwhile
  if (!reply.ok || !lang) {
    body.replaceChildren(el("div", "err", reply.ok ? "Could not get hints." : errorText(reply)));
    return;
  }
  const notes: string[] = [];
  if (reply.budgetWarning) notes.push("Over 80% of your spending limit is used.");
  renderHints(body, lang, reply.id, reply.result, notes, { ...found.req, language: lang.code });
}

/** True for an event on something Ainos has put on the page. */
const isOurs = (ev: Event) => ev.composedPath().some((n) => n === host || n === dock);

/** Hooks into the page. The background may start this script again in a page
 *  where it already runs (when a site is turned on); only the first start counts. */
function start() {
  document.addEventListener("mouseup", (ev) => {
    if (isOurs(ev)) return;
    // Let the selection settle (double-click selects on mouseup).
    setTimeout(() => offer(ev.clientX, ev.clientY), 10);
  });

  document.addEventListener("mousedown", (ev) => {
    if (host && !isOurs(ev)) closePopup();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") closePopup();
    // The whole page selected with the keyboard.
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "a") {
      setTimeout(() => offer(window.innerWidth / 2, window.innerHeight / 2), 50);
    }
  });
  // The button belongs to a selection: it goes when the selection goes, or when
  // the page scrolls away from it. The popup stays until closed.
  document.addEventListener("selectionchange", () => {
    if ((mode === "button" || mode === "many") && window.getSelection()?.isCollapsed !== false) closePopup();
  });
  let endTimer: ReturnType<typeof setTimeout> | null = null;
  window.addEventListener(
    "scroll",
    () => {
      if (mode === "button" || mode === "bar") closePopup();
      endTimer ??= setTimeout(() => {
        endTimer = null;
        checkArticleEnd();
      }, 250);
    },
    { capture: true, passive: true },
  );
  startHighlights({
    detect: detectLanguage,
    onWord: showBar,
    onLeave: () => {
      if (mode === "bar") closePopup();
    },
    onMarked: checkArticleEnd,
    isOurs,
  });
}

const flag = globalThis as { llrReaderStarted?: boolean };
if (!flag.llrReaderStarted) {
  flag.llrReaderStarted = true;
  start();
}
