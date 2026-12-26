// Shows the hints for a word, one step at a time, with the grammar, the conjugation and
// the form for flagging a bad hint. Used by the popup on a page (the extension) and by
// the panel at the bottom of the screen (the app).
import { ext } from "./shared/ext.ts";
import { APP_TEXT, languageName } from "./shared/app-text.ts";
import { errorText, type ConjugationReply, type LookupReply, type Request, type VerbsReply } from "./shared/messages.ts";
import { type FoundVerb, placeNames } from "./shared/find-verb.ts";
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
  textCode,
  uiOf,
} from "./shared/languages.ts";
import { fullTable, moodOf, personIndex } from "./shared/conjugate.ts";
import { allTenses, nonFiniteLine, tenseBlock } from "./conjugation-view.ts";
import { hintsOf } from "./shared/cards.ts";
import { DRILL_STYLE, startDrill } from "./drill-view.ts";
import { canDrill, type Drills } from "./shared/drill.ts";
import { getSettings, getDrills } from "./shared/storage.ts";
import { speakButton } from "./speak.ts";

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
  .row + div > .grammar:first-child, .row + div > .tabs:first-child { margin-top: 8px; }
  .conj { font-size: 13px; line-height: 1.4; }
  .conj .row { margin: 4px 0 8px; }
  .tense { padding: 3px 6px; border-radius: 5px; }
  .tense.seen { background: #eef5fc; }
  .tname { font-size: 12px; font-weight: 600; color: #2b6cb0; }
  .line.me { font-weight: 600; }
  .line.now { background: #cfe3f8; border-radius: 3px; }
  .tname { display: flex; align-items: center; }
  .tname .say { flex: none; margin: -4px 0 -4px 2px; padding: 4px 6px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 10px; margin-top: 4px; }
  .tabs { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0 2px; }
  .tabs button[aria-pressed="true"] { background: #2b6cb0; border-color: #2b6cb0; color: #fff; }
  .nonfinite { font-size: 12px; color: #555; }
  .hint { margin: 2px 0 6px; }
  .easy { margin-bottom: 0; font-weight: 600; }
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
  .ask.quiz { background: #fff; color: #1d5fa8; }
  .ask.quiz:hover, .ask.quiz:focus-visible { color: #fff; }
  .ask.conj { width: auto; padding: 0 10px; border-radius: 13px; background: #fff; color: #1d5fa8; font-size: 13px; }
  .ask.conj:hover, .ask.conj:focus-visible { color: #fff; }
  .bar { position: fixed; z-index: 2147483647; display: flex; gap: 2px; padding: 2px; background: #fff;
    border: 1px solid #ccc; border-radius: 7px; box-shadow: 0 2px 8px rgba(0,0,0,.2); }
  .bar button { width: 30px; height: 24px; padding: 0; border: 0; background: none; font: 600 14px/24px system-ui, sans-serif; }
  .bar .know { color: #2a7a2a; }
  .bar .know:hover, .bar .know:focus-visible { background: #e3f3e3; }
  .bar .more { color: #2b6cb0; }
  .bar .more:hover, .bar .more:focus-visible { background: #e3eefa; }
  .bar .quiz { color: #2b6cb0; }
  .bar .quiz:hover, .bar .quiz:focus-visible { background: #e3eefa; }
  .bar .conj { width: auto; padding: 0 8px; color: #2b6cb0; font-size: 13px; }
  .bar .conj:hover, .bar .conj:focus-visible { background: #e3eefa; }
  .knew { color: #2a7a2a; }
  .say { display: inline-flex; align-items: center; gap: 4px; margin-left: 6px; padding: 2px 6px; border-color: transparent;
    background: none; color: #2b6cb0; font-weight: 400; font-size: 12px; vertical-align: middle; }
  .say:hover, .say:focus-visible { background: #e3eefa; }
  .ask.say { display: block; margin: 0; padding: 0; border-color: #1d5fa8; background: #fff; color: #1d5fa8; }
  .ask.say:hover, .ask.say:focus-visible { background: #e3eefa; }
  .bar .say { display: block; margin: 0; color: #2b6cb0; }
  .pick { position: fixed; z-index: 2147483647; display: flex; gap: 6px; }
  .pick .many { position: static; }
  .many.say { display: block; margin: 0; border-color: #1d5fa8; color: #1d5fa8; }
  .many.say:hover, .many.say:focus-visible { background: #e3eefa; }
  .many { position: fixed; z-index: 2147483647; padding: 5px 12px; border-radius: 16px; border: 1px solid #2a7a2a;
    background: #fff; color: #1f641f; font: 600 13px/1.4 system-ui, sans-serif; box-shadow: 0 2px 8px rgba(0,0,0,.2); }
  .many:hover, .many:focus-visible { background: #e3f3e3; }
  .dock { position: fixed; z-index: 2147483646; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 6px;
    max-width: calc(100vw - 32px); box-sizing: border-box; padding: 6px 8px 6px 12px; font: 13px/1.4 system-ui, sans-serif;
    color: #1a1a1a; background: #fff; border: 1px solid #ccc; border-radius: 10px; box-shadow: 0 4px 16px rgba(0,0,0,.2); }
  .dock.aside { right: 72px; max-width: calc(100vw - 88px); }
  .dock .all { border-color: #2a7a2a; color: #1f641f; background: #fff; font-weight: 600; }
  .dock .all:hover { background: #e3f3e3; }
  .dock .close { border-color: transparent; background: none; color: #666; padding: 3px 7px; }
  .ask:hover, .ask:focus-visible { background: #1d5fa8; outline: 2px solid #9cc3ef; }
${DRILL_STYLE}`;

export function el(tag: string, cls: string, text: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

/** What to tell when something could not be read aloud. */
export const noVoice = (native: NativeCode, code: string | null) =>
  APP_TEXT[native].noVoice(code ? languageName(native, code) : "");

/** Loudspeakers for a word and for the sentence it is in. `code` finds the language when one
 *  is pressed; what went wrong is shown in `note`. */
export function sayButtons(
  host: HintHost,
  req: Pick<LookupRequest, "word" | "sentence">,
  code: () => string | null | Promise<string | null>,
  note: HTMLElement,
): HTMLElement[] {
  const t = APP_TEXT[host.native];
  const button = (text: string, label: string, caption?: string) =>
    speakButton({
      text,
      code,
      label,
      stop: t.stopListening,
      caption,
      failed: (found) => {
        note.replaceChildren(el("div", "note", noVoice(host.native, found)));
        host.changed();
      },
    });
  const word = button(req.word, t.listen);
  if (!/\p{L}/u.test(req.sentence.replace(req.word, ""))) return [word];
  return [word, button(req.sentence, `${t.listen}: ${t.sentence}`, t.sentence)];
}

/** The reader's level, by which hints count, and the hints to show. */
type Shown = Pick<Extract<LookupReply, { ok: true }>, "level" | "kinds">;

function renderHints(
  host: HintHost,
  body: HTMLElement,
  lang: Language,
  id: string | null,
  result: HintResult,
  { level, kinds }: Shown,
  notes: string[],
  req: LookupRequest,
) {
  const ui = uiOf(lang.code);
  const grammar = el("div", "", "");
  const hints = el("div", "", "");
  body.replaceChildren(grammar, hints);
  renderGrammar(host, grammar, lang, result, req.word);
  const flagArea = el("div", "", "");
  body.append(flagArea);
  let flagged = false;
  // Which hints there are depends on the level or the settings: see hint-plan.ts.
  const { easy, gloss } = result;
  const steps = hintsOf({
    explanation: result.hint1, synonyms: result.hint2, translation: result.hint3, native: host.native, ...(easy ? { easy } : {}), ...(gloss ? { gloss } : {}),
  }, level, kinds);
  let shown = 1;
  // The deepest hint shown is what gets recorded; stepping back does not undo it.
  let deepest: HintDepth = steps[0]?.depth ?? 1;
  const draw = () => {
    hints.replaceChildren();
    for (const h of steps.slice(0, shown)) {
      const text = el("div", "hint", h.text);
      if (h.kind === "translation" || h.kind === "gloss") text.lang = host.native;
      hints.append(
        el("div", "label", h.kind === "translation" || h.kind === "gloss" ? ui[h.kind][host.native] : ui[h.kind]),
        ...(h.easy ? [el("div", "hint easy", h.easy)] : []),
        text,
      );
    }
    for (const n of notes) hints.append(el("div", "note", n));
    const row = el("div", "row", "");
    if (shown < steps.length) {
      const more = el("button", "", ui.more);
      more.addEventListener("click", (ev) => {
        ev.stopPropagation();
        shown++;
        const { depth } = steps[shown - 1]!;
        if (depth > deepest) {
          deepest = depth;
          if (id) void ext.runtime.sendMessage({ type: "hintDepth", id, depth } satisfies Request);
        }
        draw();
      });
      row.append(more);
    }
    if (shown > 1) {
      const less = el("button", "", ui.less);
      less.addEventListener("click", (ev) => {
        ev.stopPropagation();
        shown--;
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
export function showSaved(host: HintHost, body: HTMLElement, lang: Language, id: string | null, result: HintResult, shown: Shown, req: LookupRequest) {
  body.lang = lang.code;
  renderHints(host, body, lang, id, result, shown, [APP_TEXT[host.native].app.savedHints], req);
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
  const t = uiOf(lang.code).flag;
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

/** The grammar line and, for verbs, the button for the conjugation. */
function renderGrammar(host: HintHost, wrap: HTMLElement, lang: Language, result: HintResult, word: string) {
  wrap.append(el("div", "grammar", grammarLine(lang, result)));
  if (result.partOfSpeech === "verb") conjugationOf(host, wrap, lang, result, word);
}

/** A button that shows a verb's conjugation: first the tense of the form in `verb`, then all. */
export function conjugationOf(host: HintHost, wrap: HTMLElement, lang: Language, result: Pick<HintResult, "lemma" | "verb">, word: string) {
  const ui = uiOf(lang.code);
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
  let drills: Drills = {};
  let step = 0;
  let tab: Mood = moodOf(lang, seen);

  const verb = () => ({ lang, lemma: result.lemma, full: table!, drills, native: host.native });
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
      drills = await getDrills();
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

/** The verbs a selected word can be a form of, when it is one word in a language the user is
 *  learning. Free, and nothing leaves the device. */
export async function verbsOf(
  host: HintHost,
  req: Pick<LookupRequest, "word" | "sentence" | "paragraph">,
  detect: (text: string) => Promise<string | null>,
): Promise<{ lang: Language; verbs: FoundVerb[] } | null> {
  if (/\s/.test(req.word)) return null;
  try {
    const code = await detect(req.paragraph || req.sentence);
    if (!isLangCode(code)) return null;
    const reply = (await ext.runtime.sendMessage({
      type: "verbs",
      language: code,
      word: req.word,
      sentence: req.sentence,
      url: host.url(),
    } satisfies Request)) as VerbsReply | undefined;
    return reply?.verbs.length ? { lang: LANGUAGES[code], verbs: reply.verbs } : null;
  } catch {
    return null; // the button is an extra: without an answer it stays away
  }
}

/** The whole conjugation of a word's verb, with the word marked in it. When it can be
 *  a form of several verbs (fue: ir, ser), a button for each. */
export function showVerbs(host: HintHost, body: HTMLElement, lang: Language, verbs: FoundVerb[]) {
  body.lang = lang.code;
  let drills: Drills = {};
  let redraw = () => {};
  const open = (verb: FoundVerb, chosen?: Mood) => {
    redraw = () => open(verb, chosen);
    const { lemma, places, table } = verb;
    const finite = lang.verbForms.find((f) => f.finite && places.some((p) => p.form === f.code));
    const tab = chosen ?? moodOf(lang, finite?.code);
    const met = {
      tense: (code: string) => places.some((p) => p.form === code),
      line: (code: string, person: number | null) => (places.some((p) => p.form === code && p.person === person) ? "me" : ""),
    };
    const conj = el("div", "conj", "");
    conj.append(...allTenses({ lang, lemma, full: fullTable(lang, table), drills, native: host.native }, tab, (m) => open(verb, m), met));
    const parts = [el("div", "grammar", `${lang.partOfSpeech.verb} · ${lemma} — ${placeNames(lang, places)}`), conj];
    if (verbs.length > 1) {
      const choice = el("div", "tabs", "");
      for (const v of verbs) {
        const b = el("button", "small", v.lemma);
        b.setAttribute("aria-pressed", String(v === verb));
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          open(v);
        });
        choice.append(b);
      }
      parts.unshift(choice);
    }
    body.replaceChildren(...parts);
    host.changed();
  };
  host.wide(true);
  open(verbs[0]!);
  void getDrills().then((d) => {
    drills = d;
    if (body.isConnected && Object.keys(d).length) redraw();
  });
}

/** The Q button: a quiz on the conjugation of a word's verb. None for verbs without one (can, must). */
export function quizButton(lang: Language, verbs: readonly FoundVerb[], cls: string): HTMLButtonElement | null {
  if (!verbs.some((v) => canDrill(lang.code, v.lemma))) return null;
  const b = el("button", cls, "Q") as HTMLButtonElement;
  b.title = uiOf(lang.code).drill.quiz;
  b.setAttribute("aria-label", b.title);
  b.lang = textCode(lang.code);
  return b;
}

/** Runs that quiz in `body`. Free: the forms are already on this device. */
export async function quizVerbs(host: HintHost, body: HTMLElement, req: Pick<LookupRequest, "word" | "sentence">, lang: Language, verbs: FoundVerb[]) {
  host.wide(true);
  startDrill(body, {
    lang,
    verbs: verbs.filter((v) => canDrill(lang.code, v.lemma)),
    seen: { word: req.word, sentence: req.sentence },
    drills: await getDrills(),
    save: (lemma, part, written, etre) =>
      ext.runtime.sendMessage({ type: "drill", language: lang.code, lemma, part, written, etre, url: host.url() } satisfies Request),
    notSaved: APP_TEXT[host.native].reloadAndRetry,
    close: host.close,
    changed: host.changed,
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
  if (!reply.placeholder) notes.push(text().source[reply.source]);
  if (reply.budgetWarning) notes.push(text().nearLimit);
  renderHints(host, body, lang, reply.id, reply.result, reply, notes, { ...req, language: lang.code });
}
