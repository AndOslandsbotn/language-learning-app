// Shows the hints for a word, one step at a time, with the grammar, the conjugation and
// the form for flagging a bad hint. Used by the popup on a page (the extension) and by
// the panel at the bottom of the screen (the app).
import { ext } from "./shared/ext.ts";
import { APP_TEXT, languageName } from "./shared/app-text.ts";
import { errorText, type ConjugationReply, type LookupReply, type Request } from "./shared/messages.ts";
import type { FlagReason, HintDepth, HintResult, LookupRequest } from "./shared/types.ts";
import {
  grammarLine,
  isLangCode,
  learningCodes,
  LANGUAGES,
  type LangCode,
  type Language,
  type Mood,
  type NativeCode,
} from "./shared/languages.ts";
import { fullTable, moodOf, personIndex } from "./shared/conjugate.ts";
import { allTenses, nonFiniteLine, tenseBlock } from "./conjugation-view.ts";
import { getSettings } from "./shared/storage.ts";

/** Where the hints are shown. */
export interface HintHost {
  /** The user's main language; read again at each lookup. */
  native: NativeCode;
  /** The page the word is on. */
  url(): string;
  /** The content may have a new size. */
  changed(): void;
  /** All tenses are shown (or no longer): they need more room. */
  wide(on: boolean): void;
  close(): void;
  /** Opens the settings, when they are a click away: offered when there is no API key. */
  settings?(): void;
}

export const STYLE = `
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

export function el(tag: string, cls: string, text: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

function renderHints(
  host: HintHost,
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
  renderGrammar(host, grammar, lang, result, req.word);
  const flagArea = el("div", "", "");
  body.append(flagArea);
  let flagged = false;
  let depth: HintDepth = 1;
  // The deepest hint shown is what gets recorded; stepping back does not undo it.
  let deepest: HintDepth = 1;
  const draw = () => {
    hints.replaceChildren(el("div", "label", ui.hint), el("div", "hint", result.hint1));
    if (depth >= 2) hints.append(el("div", "label", ui.synonyms), el("div", "hint", result.hint2.join(", ")));
    if (depth >= 3) hints.append(el("div", "label", ui.translation[host.native]), el("div", "hint", result.hint3));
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
        showFlagForm(host, flagArea, lang, () => {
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
            url: host.url(),
          } satisfies Request),
        );
      });
      row.append(flag);
    }
    hints.append(row);
  };
  draw();
}

/** Shows hints saved with an earlier lookup: free, and with a note that says so. */
export function showSaved(host: HintHost, body: HTMLElement, lang: Language, id: string | null, result: HintResult, req: LookupRequest) {
  body.lang = lang.code;
  renderHints(host, body, lang, id, result, [APP_TEXT[host.native].app.savedHints], req);
}

const FLAG_REASONS: FlagReason[] = ["gives_away", "wrong_meaning", "wrong_grammar", "other"];

/** The short form for flagging bad hints: what is wrong, and a note. */
function showFlagForm(
  host: HintHost,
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
      if (type === "keydown" && (ev as KeyboardEvent).key === "Escape") host.close();
    });
  }
  const save = el("button", "", t.save) as HTMLButtonElement;
  const cancel = el("button", "", t.cancel);
  const row = el("div", "row", "");
  row.append(save, cancel);
  form.append(note, row);
  area.replaceChildren(form);
  host.changed();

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

/** The grammar line and, for verbs, a button that shows the conjugation:
 *  first the tense seen with all persons, then every tense by mood. */
function renderGrammar(host: HintHost, wrap: HTMLElement, lang: Language, result: HintResult, word: string) {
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

  const verb = () => ({ lang, lemma: result.lemma, full: table! });
  const met = {
    tense: (code: string) => code === seen,
    line: (code: string, person: number | null) => (code === seen && person === me ? "me" : ""),
  };

  const draw = () => {
    button.hidden = step === 2;
    less.hidden = step === 0;
    host.wide(step === 2);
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
    host.changed();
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
          url: host.url(),
        } satisfies Request);
      } catch (err) {
        reply = { ok: false, error: "failed", message: String(err) };
      }
      button.disabled = false;
      if (!reply.ok) {
        conj.replaceChildren(el("div", "err", errorText(APP_TEXT[host.native], reply)));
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

/** Sends the lookup and shows the hints. Runs only after a click on the button.
 *  `detect` finds the language of a text; `forced` is set when the user corrected the detected language. */
export async function lookUp(
  host: HintHost,
  body: HTMLElement,
  req: LookupRequest,
  detect: (text: string) => Promise<string | null>,
  forced?: LangCode,
): Promise<void> {
  const text = () => APP_TEXT[host.native];
  let reply: LookupReply;
  let lang: Language | null = null;
  try {
    const settings = await getSettings();
    host.native = settings.native;
    const mine = learningCodes(settings);
    const detected = forced ?? (await detect(req.paragraph || req.sentence));
    if (!isLangCode(detected) || !mine.includes(detected)) {
      // Not a language the user is learning: send nothing, offer a correction.
      body.replaceChildren(
        el("div", "note", text().looksLike(languageName(host.native, detected))),
      );
      const row = el("div", "row", "");
      for (const code of mine) {
        const b = el("button", "", LANGUAGES[code].name);
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          body.replaceChildren("…");
          void lookUp(host, body, req, detect, code);
        });
        row.append(b);
      }
      body.append(row);
      return;
    }
    lang = LANGUAGES[detected];
    body.lang = lang.code;
    reply = await ext.runtime.sendMessage({
      type: "lookup",
      request: { ...req, language: lang.code },
      url: host.url(),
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
    body.replaceChildren(el("div", "err", reply.ok ? "" : errorText(text(), reply)));
    if (!reply.ok && reply.error === "no_api_key" && host.settings) {
      const row = el("div", "row", "");
      const open = el("button", "", text().page.settings);
      open.addEventListener("click", () => host.settings?.());
      row.append(open);
      body.append(row);
    }
    return;
  }
  const notes: string[] = [];
  if (reply.budgetWarning) notes.push(text().nearLimit);
  renderHints(host, body, lang, reply.id, reply.result, notes, { ...req, language: lang.code });
}
