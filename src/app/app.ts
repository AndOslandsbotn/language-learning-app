// WordRaven's own page in the app. It lies over the page being read, and is one of three:
// hidden, a panel at the bottom with the word tapped, or the whole screen with the home
// page. The background script runs here too, so web pages never come near the API key.
import { installed, loginLeft, loginReturned, REDIRECT_URL } from "./shim.ts";
import { native } from "./native.ts";
import "../background.ts";
import { detectIn, dismissRest, leavePages, onDrawn, onEnd, onText, restOfArticle, wordOn } from "./marks.ts";
import { isPageOpen, pageShown, setLeave } from "./start.ts";
import "../home/home.ts";
import { ext } from "../shared/ext.ts";
import { APP_TEXT, translated } from "../shared/app-text.ts";
import { LANGUAGES, type LangCode } from "../shared/languages.ts";
import type { KnewReply, KnowAllReply, LookupReply, Request } from "../shared/messages.ts";
import { getDirty, getSettings } from "../shared/storage.ts";
import { readTap } from "../shared/tap.ts";
import type { LookupRequest } from "../shared/types.ts";
import { finishSignIn, signInBegun, syncNow } from "../sync/client.ts";
import { el, lookUp, showSaved, STYLE, type HintHost } from "../hint-view.ts";

const PANEL_STYLE = `
  .box { position: static; box-sizing: border-box; max-width: none; padding: 12px 16px 16px; border: 0; border-radius: 0;
    border-top: 1px solid #ccc; box-shadow: none; font-size: 17px; }
  .box.wide { width: auto; }
  .head { display: flex; align-items: center; gap: 12px; }
  .word { margin: 0; font-size: 19px; overflow-wrap: anywhere; min-width: 0; }
  .head .close { margin-left: auto; border-color: transparent; background: none; color: #666; font-size: 24px; line-height: 1; }
  .head .get { background: #2b6cb0; border-color: #1d5fa8; color: #fff; font-weight: 600; white-space: nowrap; }
  .body:not(:empty) { margin-top: 6px; }
  .choice { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  .choice button { flex: 1 1 auto; font-weight: 600; }
  .choice .know, .head .all { border-color: #2a7a2a; background: #fff; color: #1f641f; }
  .choice .get { background: #2b6cb0; border-color: #1d5fa8; color: #fff; }
  .head .all { font-weight: 600; }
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
`;

const holder = document.createElement("div");
holder.id = "panel";
const root = holder.attachShadow({ mode: "closed" });
const style = document.createElement("style");
style.textContent = STYLE + PANEL_STYLE;
const box = el("div", "box", "");
root.append(style, box);
document.body.prepend(holder);

type Shown = "nothing" | "panel" | "home";
let shown: Shown = "nothing";
let pageUrl = "";
/** As last told to the app. */
let height: number | null = null;

/** What the panel shows when it is not about a word: the button for the rest of an
 *  article, or what was just marked as known. A tap beside the text leaves it there. */
let bar: "rest" | "saved" | null = null;
let restCount = 0;

function show(next: Shown) {
  shown = next;
  if (next !== "panel") bar = null;
  document.documentElement.dataset.shown = next;
  measure();
  if (next === "nothing") void offerRest();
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
  const detect = (sample: string) => detectIn(sample, tap.pageLang);
  const marked = wordOn(tap.page, word);
  if (!marked) {
    get.addEventListener("click", () => {
      get.remove();
      body.textContent = "…";
      void lookUp(host, body, req, detect);
    });
    fill(word, [get], body);
    return;
  }

  // A marked word: the user may know it by now, or see the hints from last time again.
  const { language, match } = marked;
  const lang = LANGUAGES[language];
  const know = el("button", "know", `✓ ${text().app.know}`);
  const choice = el("div", "choice", "");
  choice.append(know, get);
  const below = el("div", "", "");
  below.append(choice, body);
  get.addEventListener("click", async () => {
    choice.remove();
    body.textContent = "…";
    const saved = match.item ? await ask<LookupReply>({ type: "again", item: match.item.key, form: word, url }) : null;
    if (!saved?.ok) return lookUp(host, body, req, detect, language);
    showSaved(host, body, lang, saved.id, saved.result, { ...req, language });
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
    if (!match.item) return knowAll(language, [match.form]);
    const reply = await ask<KnewReply>({ type: "knew", item: match.item.key, form: word, url });
    if (!reply.ok) {
      body.replaceChildren(el("div", "err", text().reloadAndRetry));
      return;
    }
    // The saved translation to check against, and a way back.
    body.lang = lang.code;
    box.querySelector(".word")!.prepend(el("span", "knew", "✓ "));
    if (reply.translation) body.append(el("div", "label", lang.ui.translation[reply.native]), el("div", "hint", reply.translation));
    const row = el("div", "row", "");
    const oops = el("button", "", lang.ui.marked.oops);
    oops.addEventListener("click", () => {
      // Counts as having needed the translation.
      void ask({ type: "hintDepth", id: reply.id, depth: 3 });
      show("nothing");
    });
    row.append(oops);
    body.append(row);
  });
  fill(word, [], below);
}

/** Shows "I know all the rest" while the end of an article is on the screen. */
async function offerRest() {
  const words = await restOfArticle();
  if (shown !== "nothing" && bar !== "rest") return;
  if (!words) {
    if (bar === "rest") show("nothing");
    return;
  }
  if (bar === "rest" && restCount === words.forms.length) return;
  const button = el("button", "all", `✓ ${LANGUAGES[words.language].ui.many.rest(words.forms.length)}`);
  button.lang = words.language;
  button.addEventListener("click", async () => {
    // Counted again: words may have been looked up since the button was drawn.
    const now = await restOfArticle();
    if (now) await knowAll(now.language, now.forms);
  });
  fill(button, [], el("div", "body", ""), () => dismissRest(words.page));
  bar = "rest";
  restCount = words.forms.length;
}
onDrawn(() => void offerRest());

/** Marks words as known without a lookup, and offers to undo it. */
async function knowAll(language: LangCode, forms: string[]) {
  const { many } = LANGUAGES[language].ui;
  const reply = await ask<KnowAllReply>({ type: "knowAll", language, forms, url: pageUrl || "https://page.invalid/" });
  if (!reply.ok) {
    fill(text().reloadAndRetry, [], el("div", "body", ""));
    return;
  }
  const undo = el("button", "", many.undo);
  undo.lang = language;
  undo.addEventListener("click", () => {
    void ask({ type: "undoKnowAll", ids: reply.ids, url: pageUrl || "https://page.invalid/" });
    show("nothing");
  });
  const saved = el("div", "", many.saved(forms.length));
  saved.lang = language;
  fill(saved, [undo], el("div", "body", ""));
  bar = "saved";
  setTimeout(() => {
    if (saved.isConnected && shown === "panel") show("nothing");
  }, 12_000);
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
    location.hash = "home"; // from there, back goes to the page being read, if there is one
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
  if ((await getDirty()).length) void syncNow();
}

async function readLanguage() {
  host.native = (await getSettings()).native;
  native.labels(JSON.stringify({ home: text().page.tabHome }));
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
};

show("nothing");
// The background's start-up: brings stored data up to date, as after an extension update.
installed.listeners.forEach((f) => f({}));
void readLanguage().finally(() => native.ready());
