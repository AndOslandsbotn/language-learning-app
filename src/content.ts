// Content script: when a word or short phrase is selected, shows a small button
// next to it. Only a click on that button sends anything: it asks the background
// for hints and shows them one step at a time in a small popup.
import { ext } from "./shared/ext.ts";
import type { ConjugationReply, LookupReply, Request } from "./shared/messages.ts";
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
import { fullTable, moodOf, personIndex, rows, tenseName } from "./shared/conjugate.ts";
import { getSettings } from "./shared/storage.ts";

/** The one element we add to the page: holds either the button or the popup. */
let host: HTMLElement | null = null;
/** What `host` shows now. */
let mode: "button" | "popup" | null = null;

function closePopup() {
  if (host) host.remove();
  host = null;
  mode = null;
}

/** A fresh shadow root on the page, so page styles cannot reach our elements. */
function newHost(next: "button" | "popup"): ShadowRoot {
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
  const range = sel.getRangeAt(0);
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

  const tense = (code: string, title: string) => {
    const t = el("div", code === seen ? "tense seen" : "tense", "");
    t.append(el("div", "tname", title));
    for (const r of rows(lang, code, table!, result.lemma)) {
      t.append(el("div", code === seen && r.person === me ? "line me" : "line", r.text));
    }
    return t;
  };
  const nonFinite = () =>
    el(
      "div",
      "nonfinite",
      lang.nonFinite.forms
        .map((code) => {
          const name = lang.verbForms.find((f) => f.code === code)?.name ?? code;
          return `${name}: ${rows(lang, code, table!, result.lemma)[0]?.text ?? "—"}`;
        })
        .join(" · "),
    );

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
      conj.replaceChildren(code ? tense(code, name) : nonFinite());
      button.textContent = ui.allTenses;
    } else {
      const tabs = el("div", "tabs", "");
      for (const m of lang.moods) {
        const b = el("button", "small", m.name);
        b.setAttribute("aria-pressed", String(m === tab));
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          tab = m;
          draw();
        });
        tabs.append(b);
      }
      const grid = el("div", "grid", "");
      for (const code of tab.forms) grid.append(tense(code, tenseName(lang, tab, code)));
      conj.replaceChildren(nonFinite(), tabs, grid);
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

function errorText(reply: Exclude<LookupReply | ConjugationReply, { ok: true }>): string {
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

type Found = NonNullable<ReturnType<typeof readSelection>>;

/** Shows the small button at the end of the selection. Nothing is sent yet. */
function showButton(found: Found) {
  const root = newHost("button");
  const btn = el("button", "ask", "?");
  btn.title = "Get hints for this (Reader)";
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
        el("div", "note", `This text looks like ${languageName(detected)}. Reader is set up for:`),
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

/** Hooks into the page. The background may start this script again in a page
 *  where it already runs (when a site is turned on); only the first start counts. */
function start() {
  document.addEventListener("mouseup", (ev) => {
    if (host && ev.composedPath().includes(host)) return;
    // Let the selection settle (double-click selects on mouseup).
    setTimeout(() => {
      const found = readSelection();
      if (found) showButton(found);
    }, 10);
  });

  document.addEventListener("mousedown", (ev) => {
    if (host && !ev.composedPath().includes(host)) closePopup();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") closePopup();
  });
  // The button belongs to a selection: it goes when the selection goes, or when
  // the page scrolls away from it. The popup stays until closed.
  document.addEventListener("selectionchange", () => {
    if (mode === "button" && window.getSelection()?.isCollapsed !== false) closePopup();
  });
  window.addEventListener(
    "scroll",
    () => {
      if (mode === "button") closePopup();
    },
    { capture: true, passive: true },
  );
}

const flag = globalThis as { llrReaderStarted?: boolean };
if (!flag.llrReaderStarted) {
  flag.llrReaderStarted = true;
  start();
}
