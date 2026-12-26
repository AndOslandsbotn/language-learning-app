// WordRaven's own page in the app. It lies over the page being read, and is one of three:
// hidden, a panel at the bottom with the word tapped, or the whole screen with the home
// page. The background script runs here too, so web pages never come near the API key.
import { installed, loginLeft, loginReturned, REDIRECT_URL } from "./shim.ts";
import { native } from "./native.ts";
import "../background.ts";
import { cheer, detectIn, dismissRest, languageRead, leavePages, onCheck, onDrawn, onEnd, onFetched, onPeek, onSilent, onStories, onText, printAt, restOfArticle, setChecks, wordOn } from "./marks.ts";
import { isPageOpen, pageShown, setLeave } from "./start.ts";
import "../home/home.ts";
import { ext } from "../shared/ext.ts";
import { APP_TEXT, translated } from "../shared/app-text.ts";
import { LANGUAGES, type LangCode, textCode, uiOf } from "../shared/languages.ts";
import type { KnewReply, KnowAllReply, LookupReply, Request } from "../shared/messages.ts";
import { getDirty, getSettings } from "../shared/storage.ts";
import { storyAt } from "../shared/story.ts";
import { readTap } from "../shared/tap.ts";
import type { LookupRequest } from "../shared/types.ts";
import { finishSignIn, signInBegun, syncNow } from "../sync/client.ts";
import { el, lookUp, noVoice, sayButtons, showSaved, quizButton, quizVerbs, showVerbs, STYLE, verbsOf, type HintHost } from "../hint-view.ts";
import { RATE, speechTag } from "../shared/speech.ts";
import { stopSpeaking, useEngine } from "../speak.ts";
import { readingSearch, SEARCH_STYLE } from "../reading-search.ts";
import { articleLine, BAR_STYLE } from "../article-bar.ts";
import { askPeek, noPeek, peekBar, PEEK_STYLE, waitPeek, type Peek } from "../peek.ts";

const PANEL_STYLE = `
  .box { position: static; box-sizing: border-box; max-width: none; padding: 12px 16px 16px; border: 0; border-radius: 0;
    border-top: 1px solid #ccc; box-shadow: none; font-size: 17px; }
  .box.wide { width: auto; }
  .head { display: flex; align-items: center; gap: 12px; }
  .word { margin: 0; font-size: 19px; overflow-wrap: anywhere; min-width: 0; }
  .head .close { margin-left: auto; border-color: transparent; background: none; color: #666; font-size: 24px; line-height: 1; }
  .head .get { background: #2b6cb0; border-color: #1d5fa8; color: #fff; font-weight: 600; white-space: nowrap; }
  .peek { flex: 1; min-width: 0; padding: 6px 0; }
  .peek ~ .close { align-self: flex-start; }
  .body:not(:empty) { margin-top: 6px; }
  .choice:empty { display: none; }
  .choice { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  .choice button { flex: 1 1 auto; font-weight: 600; }
  .choice .quiz { flex: 0 0 52px; padding: 6px 0; color: #1d5fa8; }
  .dr { font-size: 16px; }
  .dr button, .dr button.dr-slot, .dr input.dr-slot { min-height: 42px; font-size: 16px; }
  .dr-note, .dr-sub { font-size: 14px; }
  .dr-pool button { padding: 6px 10px; }
  .choice .know, .head .all { border-color: #2a7a2a; background: #fff; color: #1f641f; }
  .choice .get { background: #2b6cb0; border-color: #1d5fa8; color: #fff; }
  .head .all { font-weight: 600; }
  .say { padding: 6px 10px; font-size: 15px; }
  .say svg { width: 21px; height: 21px; }
  .tname .say { min-height: 36px; margin: -6px 0; }
  .choice .say { justify-content: center; margin: 0; border-color: #9cc3ef; }
  button { font-size: 16px; min-height: 44px; min-width: 44px; padding: 6px 16px; border-radius: 8px; }
  button.small { font-size: 15px; padding: 4px 14px; }
  .grammar, .note, .nonfinite { font-size: 14px; }
  .label, .tname { font-size: 13px; }
  .conj { font-size: 15px; }
  .tabs button { font-size: 14px; padding: 4px 12px; }
  .row { flex-wrap: wrap; }
  .conj + .row { margin-bottom: 12px; }
  .row .flag { min-width: 44px; }
  .flagform, .flagform textarea { font-size: 16px; }
  .flagform label { padding: 9px 0; }
  .flagform input[type="checkbox"] { width: 20px; height: 20px; vertical-align: -4px; }
  .find-langs button { padding: 5px 12px; font-size: 15px; }
  .find-langs button, .find-field input { min-height: 44px; }
  .find-field input { font-size: 17px; }
  .find-word .hint, .find-form, .source { font-size: 14px; }
`;

/** The phone's own voices. What is told back about an earlier text is left alone. */
let spoken = 0;
let spokenEnd: (how: "done" | "noVoice" | "failed") => void = () => {};
let spokenNow: (part: number) => void = () => {};
useEngine({
  speak(parts, code, ended, pause, begins) {
    spokenEnd = ended;
    spokenNow = begins;
    native.speak(String(++spoken), JSON.stringify(parts), speechTag(code), RATE, pause);
  },
  stop() {
    spoken++;
    native.hush();
  },
});

const holder = document.createElement("div");
holder.id = "panel";
const root = holder.attachShadow({ mode: "closed" });
const style = document.createElement("style");
style.textContent = STYLE + SEARCH_STYLE + PANEL_STYLE;
const box = el("div", "box", "");
root.append(style, box);
document.body.prepend(holder);

type Shown = "nothing" | "panel" | "home";
let shown: Shown = "nothing";
let pageUrl = "";
/** As last told to the app. */
let height: number | null = null;

/** What the panel shows when it is not about a word: the button for the rest of an
 *  article's paragraphs, or what was just marked. A tap beside the text leaves it there. */
let bar: "rest" | "saved" | null = null;
let restCount = 0;

function show(next: Shown) {
  shown = next;
  if (next !== "panel") bar = null;
  document.documentElement.dataset.shown = next;
  measure();
  if (next === "nothing") offerRest();
}

/** The app gives this page the height its content needs. */
function measure() {
  const next = shown === "home" ? -1 : shown === "panel" ? Math.ceil(box.getBoundingClientRect().height) : 0;
  if (next !== height) native.height((height = next));
}

const host: HintHost = {
  native: "en",
  url: () => pageUrl,
  changed: () => {}, // seen by the observer below
  wide: (on) => void box.classList.toggle("wide", on),
  close: () => show("nothing"),
  // Asked for when the API key is missing: show where it goes.
  settings: () => {
    openHome("settings", true);
    setTimeout(() => document.getElementById("api-settings")!.scrollIntoView(), 100);
  },
};
const text = () => APP_TEXT[host.native];

new MutationObserver(() => shown === "panel" && measure()).observe(box, {
  subtree: true,
  childList: true,
  attributes: true,
  characterData: true,
});
window.addEventListener("resize", () => shown === "panel" && measure());

/** The page WordRaven was opened at from the page being read; null when it was not. */
let cameTo: string | null = null;

/** Shows a page of WordRaven over the whole screen: home, cards, settings or a language. */
function openHome(view: string, fromReading: boolean) {
  cameTo = fromReading && isPageOpen() ? view : null;
  location.hash = view;
  window.scrollTo(0, 0);
  show("home");
}
setLeave(() => show("nothing"));

/** Replaces the panel's content: a title, buttons beside it, and what goes below. */
function fill(title: string | HTMLElement, buttons: HTMLElement[], below: HTMLElement, onClose = () => {}) {
  const close = el("button", "close", "×");
  close.setAttribute("aria-label", text().app.close);
  close.addEventListener("click", () => {
    onClose();
    show("nothing");
  });
  const head = el("div", "head", "");
  head.append(typeof title === "string" ? el("div", "word", title) : title, ...buttons, close);
  bar = null;
  box.className = "box";
  box.replaceChildren(head, below);
  window.scrollTo(0, 0);
  show("panel");
}

/** Adds a button for the conjugation when the word tapped is a form of a verb the app
 *  knows. Free: it is found on this phone, and shown without asking Claude. */
async function offerConjugation(row: HTMLElement, get: HTMLElement, body: HTMLElement, req: LookupRequest, detect: (sample: string) => Promise<string | null>) {
  const got = await verbsOf(host, req, detect);
  if (!got || !row.isConnected) return;
  const button = el("button", "conj", uiOf(got.lang.code).conjugation);
  button.lang = textCode(got.lang.code);
  button.addEventListener("click", () => {
    button.remove();
    showVerbs(host, body, got.lang, got.verbs);
  });
  // Side by side; beside the word there is no room for both.
  if (get.isConnected) row.append(get);
  const quiz = quizButton(got.lang, got.verbs, "quiz");
  quiz?.addEventListener("click", () => {
    for (const b of [quiz, button]) b.remove();
    void quizVerbs(host, body, req, got.lang, got.verbs);
  });
  if (quiz) row.append(quiz);
  row.append(button);
}

const ask = <T,>(msg: Request) => ext.runtime.sendMessage(msg).catch(() => ({ ok: false })) as Promise<T>;

/** A word was tapped or a phrase selected. Shows it; nothing is sent until the button. */
function onTap(json: string, url: string) {
  const tap = readTap(json);
  if (!tap || shown === "home") return;
  pageUrl = url;
  const { word } = tap.request;
  const body = el("div", "body", "");
  const get = el("button", "get", text().app.getHints);
  const req: LookupRequest = { ...tap.request, language: "", level: "" };
  const detect = async (sample: string) => storyAt(url)?.language ?? detectIn(sample, tap.pageLang);
  const marked = wordOn(tap.page, word);
  const title = el("div", "word", word);
  const silence = el("div", "", "");
  // The language of the hints, once they are there: the user may have corrected it.
  const [sayWord, saySentence] = sayButtons(host, req, () => marked?.language ?? (body.lang || detect(req.paragraph || req.sentence)), silence);
  title.append(sayWord!);
  if (!marked) {
    const verb = el("div", "choice", "");
    const below = el("div", "", "");
    if (saySentence) verb.append(saySentence);
    below.append(silence, verb, body);
    get.addEventListener("click", () => {
      get.remove();
      if (saySentence) title.append(saySentence); // stays when the choices go
      verb.remove();
      host.wide(false);
      body.textContent = "…";
      void lookUp(host, body, req, detect);
    });
    fill(title, [get], below);
    void offerConjugation(verb, get, body, req, detect);
    return;
  }

  // A marked word: the user may know it by now, or see the hints from last time again.
  const { language, match } = marked;
  const lang = LANGUAGES[language];
  const know = el("button", "know", `✓ ${text().app.know}`);
  const choice = el("div", "choice", "");
  choice.append(know, get);
  if (saySentence) title.append(saySentence);
  const below = el("div", "", "");
  below.append(silence, choice, body);
  get.addEventListener("click", async () => {
    choice.remove();
    host.wide(false);
    body.textContent = "…";
    // In a story the hints for this very place cost nothing either.
    const saved = match.item && !storyAt(url) ? await ask<LookupReply>({ type: "again", item: match.item.key, form: word, url }) : null;
    if (!saved?.ok) return lookUp(host, body, req, detect, language);
    showSaved(host, body, lang, saved.id, saved.result, saved, { ...req, language });
    const more = el("div", "row", "");
    const fresh = el("button", "small", text().app.newHints);
    fresh.addEventListener("click", () => {
      more.remove();
      body.textContent = "…";
      void lookUp(host, body, req, detect, language);
    });
    more.append(fresh);
    body.after(more);
  });
  know.addEventListener("click", async () => {
    choice.remove();
    host.wide(false);
    body.replaceChildren();
    const at = printAt(tap.page, tap.paragraph);
    if (!match.item) return knowAll(tap.page, language, match.form, at);
    const reply = await ask<KnewReply>({ type: "knew", item: match.item.key, form: word, at, url });
    if (!reply.ok) {
      body.replaceChildren(el("div", "err", text().reloadAndRetry));
      return;
    }
    cheer(tap.page, language, reply);
    // The saved translation to check against, and a way back.
    body.lang = lang.code;
    box.querySelector(".word")!.prepend(el("span", "knew", "✓ "));
    if (reply.translation) body.append(el("div", "label", uiOf(lang.code).translation[reply.native]), el("div", "hint", reply.translation));
    const row = el("div", "row", "");
    const oops = el("button", "", uiOf(lang.code).marked.oops);
    oops.addEventListener("click", () => {
      // Counts as having needed the translation.
      void ask({ type: "hintDepth", id: reply.id, depth: 3 });
      show("nothing");
    });
    row.append(oops);
    body.append(row);
  });
  fill(title, [], below);
  void offerConjugation(choice, get, body, req, async () => language);
}

const finder = readingSearch(host, true);
/** The search button above the page: opens the search in the panel, or closes it. */
async function onSearch() {
  if (shown === "home") return;
  if (shown === "panel" && finder.body.isConnected) return show("nothing");
  fill(finder.head, [], finder.body);
  await finder.open(languageRead());
  native.keyboard();
}

/** The article whose difficulty the panel shows. */
let peeked = "";
/** The line in the panel; its styles would clash with the panel's own. */
const peekHolder = el("div", "peek", "");
let peekNow: Peek | null = null;
const peekLine = articleLine(() => {
  const mine = peekNow;
  if (mine) void askPeek(mine, () => mine === peekNow && peekLine.draw(peekBar(mine)));
});
{
  const inside = peekHolder.attachShadow({ mode: "closed" });
  const styles = document.createElement("style");
  styles.textContent = `${BAR_STYLE}${PEEK_STYLE}\n  .bar { font-size: 16px; }`;
  inside.append(styles, peekLine.box);
}
/** A finger is held on a headline: shows how difficult its article is. */
onPeek((url, peek) => {
  if (shown === "home") return;
  if (peek === null) {
    peeked = url;
    peekNow = null;
    peekLine.draw(waitPeek(host.native));
    return fill(peekHolder, [], el("div", "body", ""));
  }
  if (peeked !== url || !peekHolder.isConnected || shown !== "panel") return; // closed, or about another one by now
  peekNow = peek === "none" ? null : peek;
  peekLine.draw(peekNow ? peekBar(peekNow) : noPeek(host.native));
});

/** Shows "Check the paragraphs that are left" while the end of an article is on the screen. */
function offerRest() {
  const rest = restOfArticle();
  if (shown !== "nothing" && bar !== "rest") return;
  if (!rest) {
    if (bar === "rest") show("nothing");
    return;
  }
  const { page, language, prints } = rest;
  if (bar === "rest" && restCount === prints.length) return;
  const { check } = uiOf(language);
  const button = el("button", "all", `✓ ${check.rest(prints.length)}`);
  button.lang = textCode(language);
  button.addEventListener("click", async () => {
    // Again: some may have been checked since the button was drawn.
    const now = restOfArticle();
    if (!now) return;
    bar = null; // so that drawing the checks doesn't close the panel first
    if (await setChecks(now.page, now.prints, true)) {
      showDone(language, check.saved(now.prints.length), () => void setChecks(now.page, now.prints, false));
    } else fill(text().reloadAndRetry, [], el("div", "body", ""));
  });
  fill(button, [], el("div", "body", ""), () => dismissRest(page));
  bar = "rest";
  restCount = prints.length;
}
onDrawn(offerRest);
// They are at the top of the language's page.
onStories((language) => openHome(language, true));
onSilent((code) => shown !== "home" && fill(noVoice(host.native, code), [], el("div", "body", "")));

/** Says what was just marked, with a way back, for a moment. */
function showDone(language: LangCode, message: string, takeBack: () => void) {
  const undo = el("button", "", uiOf(language).many.undo);
  undo.lang = textCode(language);
  undo.addEventListener("click", () => {
    takeBack();
    show("nothing");
  });
  const saved = el("div", "", message);
  saved.lang = textCode(language);
  fill(saved, [undo], el("div", "body", ""));
  bar = "saved";
  setTimeout(() => {
    if (saved.isConnected && shown === "panel") show("nothing");
  }, 12_000);
}

/** Marks a new word as known without a lookup, and offers to undo it. */
async function knowAll(page: string, language: LangCode, form: string, at: string) {
  const url = pageUrl || "https://page.invalid/";
  const reply = await ask<KnowAllReply>({ type: "knowAll", language, forms: [form], at: [at], url });
  if (!reply.ok) return fill(text().reloadAndRetry, [], el("div", "body", ""));
  const { ids, counted } = reply;
  showDone(language, uiOf(language).many.saved(1), () => void ask({ type: "undoKnowAll", language, ids, counted, url }));
  cheer(page, language, reply);
}

type Note = "pageFailed" | "siteError" | "otherApp";
/** Something went wrong with a page. */
function onNote(kind: Note, detail: string, code: string) {
  if (shown === "home") return;
  const t = text().app;
  fill(kind === "siteError" ? t.siteError(code) : t[kind], [], el("div", "body grammar", detail));
}

/** The phone's back button, while WordRaven's page is showing. */
function onBack() {
  const dialog = document.querySelector<HTMLDialogElement>("dialog[open]");
  const view = location.hash.slice(1);
  if (dialog) dialog.close();
  else if (shown === "panel" && bar) native.pageBack(); // it asks nothing: go back in the page
  else if (shown === "panel" || (cameTo && (view === cameTo || view === "home"))) show("nothing");
  else if (view !== "home") {
    location.hash = view.endsWith("/raven") ? view.slice(0, -"/raven".length) : "home"; // from there, back goes to the page being read, if there is one
    window.scrollTo(0, 0);
  } else native.exit();
}

/** The browser came back from signing in to WordRaven. Any app or page can open this address,
 *  so it counts only if this phone began a sign-in; the code in it is useless elsewhere. */
async function onSignedIn(url: string) {
  if (!url.startsWith(`${REDIRECT_URL}?`) && !url.startsWith(`${REDIRECT_URL}#`)) return;
  if (loginReturned(url) || !(await signInBegun())) return;
  let result = text().signedIn;
  try {
    await finishSignIn(url);
  } catch (err) {
    result = translated(text(), err instanceof Error ? err.message : String(err));
  }
  openHome("settings", false);
  document.getElementById("account-msg")!.textContent = result;
}

/** The app is in front again: fetch what other devices saved. */
function onResume() {
  loginLeft();
  void syncNow();
}

/** The app goes out of sight, and Android may close it: send what is waiting. */
async function onPause() {
  stopSpeaking();
  if ((await getDirty()).length) void syncNow();
}

async function readLanguage() {
  const settings = await getSettings();
  host.native = settings.native;
  native.labels(JSON.stringify({ home: text().page.tabHome, search: settings.pageSearch ? text().page.searchTitle : "" }));
}

ext.storage.onChanged.addListener((changes) => {
  if (changes.settings) void readLanguage();
});

(globalThis as unknown as { ainosApp: unknown }).ainosApp = {
  tap: onTap,
  note: onNote,
  back: onBack,
  /** The raven above the page being read. */
  home: () => openHome("home", true),
  search: onSearch,
  /** The app was opened, or left the first page read with the back button. */
  start: () => openHome("home", false),
  page: pageShown,
  signedIn: onSignedIn,
  resume: onResume,
  pause: onPause,
  /** A tap beside the text. */
  miss: () => shown === "panel" && !bar && show("nothing"),
  /** Another page is on its way, or a window the page opened came or went. */
  leave: () => {
    leavePages();
    if (shown === "panel") show("nothing");
  },
  text: onText,
  end: onEnd,
  fetched: onFetched,
  check: onCheck,
  /** The phone has spoken a text, or could not. */
  spoke: (id: string, how: "done" | "noVoice" | "failed") => id === String(spoken) && spokenEnd(how),
  /** The phone begins with this one of the texts. */
  speaking: (id: string, part: string) => id === String(spoken) && spokenNow(Number(part)),
};

show("nothing");
// The background's start-up: brings stored data up to date, as after an extension update.
installed.listeners.forEach((f) => f({}));
void readLanguage().finally(() => native.ready());
