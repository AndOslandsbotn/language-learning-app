// Ainos's own page in the app. It lies over the page being read, and is one of three:
// hidden, a panel at the bottom with the word tapped, or the whole screen with the home
// page. The background script runs here too, so web pages never come near the API key.
import { installed, loginLeft, loginReturned, REDIRECT_URL } from "./shim.ts";
import { native } from "./native.ts";
import "../background.ts";
import { isPageOpen, pageShown, setLeave } from "./start.ts";
import "../home/home.ts";
import { ext } from "../shared/ext.ts";
import { APP_TEXT, translated } from "../shared/app-text.ts";
import { chooseLanguage, type Detection } from "../shared/languages.ts";
import { getDirty, getSettings } from "../shared/storage.ts";
import { readTap, type Tap } from "../shared/tap.ts";
import type { LookupRequest } from "../shared/types.ts";
import { finishSignIn, signInBegun, syncNow } from "../sync/client.ts";
import { el, lookUp, STYLE, type HintHost } from "../hint-view.ts";

const PANEL_STYLE = `
  .box { position: static; box-sizing: border-box; max-width: none; padding: 12px 16px 16px; border: 0; border-radius: 0;
    border-top: 1px solid #ccc; box-shadow: none; font-size: 17px; }
  .box.wide { width: auto; }
  .head { display: flex; align-items: center; gap: 12px; }
  .word { margin: 0; font-size: 19px; overflow-wrap: anywhere; min-width: 0; }
  .head .close { margin-left: auto; border-color: transparent; background: none; color: #666; font-size: 24px; line-height: 1; }
  .head .get { background: #2b6cb0; border-color: #1d5fa8; color: #fff; font-weight: 600; white-space: nowrap; }
  .body:not(:empty) { margin-top: 6px; }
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

function show(next: Shown) {
  shown = next;
  document.documentElement.dataset.shown = next;
  measure();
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

/** The page Ainos was opened at from the page being read; null when it was not. */
let cameTo: string | null = null;

/** Shows a page of Ainos over the whole screen: home, cards, settings or a language. */
function openHome(view: string, fromReading: boolean) {
  cameTo = fromReading && isPageOpen() ? view : null;
  location.hash = view;
  window.scrollTo(0, 0);
  show("home");
}
setLeave(() => show("nothing"));

/** Replaces the panel's content: a title, buttons beside it, and what goes below. */
function fill(title: string, buttons: HTMLElement[], below: HTMLElement) {
  const close = el("button", "close", "×");
  close.setAttribute("aria-label", text().app.close);
  close.addEventListener("click", () => show("nothing"));
  const head = el("div", "head", "");
  head.append(el("div", "word", title), ...buttons, close);
  box.className = "box";
  box.replaceChildren(head, below);
  window.scrollTo(0, 0);
  show("panel");
}

function detector(tap: Tap) {
  return async (sample: string): Promise<string | null> => {
    let detected: Detection | null = null;
    try {
      detected = (await ext.i18n.detectLanguage(sample)) as Detection;
    } catch {
      // The phone cannot tell: go by the page's own language.
    }
    return chooseLanguage(detected, tap.pageLang || null);
  };
}

/** A word was tapped or a phrase selected. Shows it; nothing is sent until the button. */
function onTap(json: string, url: string) {
  const tap = readTap(json);
  if (!tap || shown === "home") return;
  pageUrl = url;
  const body = el("div", "body", "");
  const get = el("button", "get", text().app.getHints);
  get.addEventListener("click", () => {
    get.remove();
    body.textContent = "…";
    const req: LookupRequest = { ...tap.request, language: "", level: "" };
    void lookUp(host, body, req, detector(tap));
  });
  fill(tap.request.word, [get], body);
}

type Note = "pageFailed" | "siteError" | "otherApp";
/** Something went wrong with a page. */
function onNote(kind: Note, detail: string, code: string) {
  if (shown === "home") return;
  const t = text().app;
  fill(kind === "siteError" ? t.siteError(code) : t[kind], [], el("div", "body grammar", detail));
}

/** The phone's back button, while Ainos's page is showing. */
function onBack() {
  const dialog = document.querySelector<HTMLDialogElement>("dialog[open]");
  const view = location.hash.slice(1);
  if (dialog) dialog.close();
  else if (shown === "panel" || (cameTo && (view === cameTo || view === "home"))) show("nothing");
  else if (view !== "home") {
    location.hash = "home"; // from there, back goes to the page being read, if there is one
    window.scrollTo(0, 0);
  } else native.exit();
}

/** The browser came back from signing in to Ainos. Any app or page can open this address,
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
  /** The fox above the page being read. */
  home: () => openHome("home", true),
  /** The app was opened, or left the first page read with the back button. */
  start: () => openHome("home", false),
  page: pageShown,
  signedIn: onSignedIn,
  resume: onResume,
  pause: onPause,
  /** A tap beside the text. */
  miss: () => shown === "panel" && show("nothing"),
};

show("nothing");
// The background's start-up: brings stored data up to date, as after an extension update.
installed.listeners.forEach((f) => f({}));
void readLanguage().finally(() => native.ready());
