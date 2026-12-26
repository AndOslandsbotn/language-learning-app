// Content script: when a word or short phrase is selected, shows a small button
// next to it. Only a click on that button sends anything: it asks the background
// for hints and shows them one step at a time in a small popup.
// It also marks words from the user's vocabulary (src/highlight.ts). Resting the
// mouse on one shows two buttons: "I know it", which is free, and the hints.
// Many new words are marked as known at once by selecting text. Each paragraph of an
// article has a check mark (src/checks.ts), and at its end a button checks all that are
// left. All of it can be undone, and is free.
import { ext } from "./shared/ext.ts";
import { cheer, drawChecks, leftIn, printsAt, setChecks, watchChecks } from "./checks.ts";
import { contextOf } from "./context.ts";
import { el, lookUp, noVoice, quizButton, quizVerbs, sayButtons, showVerbs, STYLE, verbsOf, type HintHost } from "./hint-view.ts";
import { findArticle } from "./page-text.ts";
import { newWordsIn, startHighlights, type HoveredWord, type NewWords } from "./highlight.ts";
import { APP_TEXT } from "./shared/app-text.ts";
import type { KnewReply, KnowAllReply, Request } from "./shared/messages.ts";
import type { LookupRequest } from "./shared/types.ts";
import { cleanSelection } from "./shared/text.ts";
import { isPeek, startPeek } from "./page-peek.ts";
import { isSearch, searchShown, startPageSearch } from "./page-search.ts";
import { speakButton, speechIcon, stopSpeaking } from "./speak.ts";
import { chooseLanguage, LANGUAGES, type Detection, type LangCode, type Language, textCode, uiOf } from "./shared/languages.ts";
import { getSettings } from "./shared/storage.ts";
import { addressOf, isStory } from "./shared/story.ts";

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

function readSelection(): { req: LookupRequest; rect: DOMRect } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const word = cleanSelection(sel.toString()); // a word or a short phrase
  if (!word) return null;
  return contextOf(sel.getRangeAt(0), word);
}

/** What the shared hint view needs from this page. */
const view: HintHost = {
  native: "en",
  url: () => addressOf(location),
  changed: () => {
    const box = host && boxOf.get(host);
    if (box) fit(box);
  },
  wide: (on) => void (host && boxOf.get(host)?.classList.toggle("wide", on)),
  close: () => closePopup(),
};
/** The popup box inside each host: the shadow root is closed to everyone else. */
const boxOf = new WeakMap<HTMLElement, HTMLElement>();
const text = () => APP_TEXT[view.native];

/** Opens the popup near the selection and returns the element hints go into. */
function showPopup({ rect, req }: Found): HTMLElement {
  const root = newHost("popup");
  const box = el("div", "box", "");
  box.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 356))}px`;
  const below = rect.bottom + 8;
  box.style.top = `${below > window.innerHeight - 180 ? Math.max(8, rect.top - 188) : below}px`;
  const body = el("div", "body", "…");
  const word = el("div", "word", req.word);
  const note = el("div", "", "");
  // The language of the hints, once they are there: the user may have corrected it.
  word.append(...sayButtons(view, req, () => body.lang || detectLanguage(req.paragraph || req.sentence), note));
  box.append(word, note, body);
  root.append(box);
  boxOf.set(host!, box);
  return body;
}

/** Keeps the popup inside the window after it grows. */
function fit(box: HTMLElement) {
  box.style.maxHeight = `${window.innerHeight - 16}px`;
  const r = box.getBoundingClientRect();
  if (r.bottom > window.innerHeight - 8) box.style.top = `${Math.max(8, window.innerHeight - 8 - r.height)}px`;
  if (r.right > window.innerWidth - 8) box.style.left = `${Math.max(8, window.innerWidth - 8 - r.width)}px`;
}

/** A story of the app: its own page, not one on the web. */
const story = isStory(addressOf(location));

/** The language of the selected text: the browser's own detector on the
 *  paragraph, with the page's lang attribute as fallback. */
async function detectLanguage(text: string): Promise<string | null> {
  if (story) return document.documentElement.lang;
  let detected: Detection | null = null;
  try {
    detected = (await ext.i18n.detectLanguage(text)) as Detection;
  } catch {
    // Detection unavailable: fall back to the page's language.
  }
  return chooseLanguage(detected, document.documentElement.lang || null);
}

/** Asks for the hints of a word and shows them in the popup. Runs only after a click. */
const showHints = (found: Found) =>
  lookUp(view, showPopup(found), found.req, detectLanguage);

type Found = NonNullable<ReturnType<typeof readSelection>>;

/** Adds buttons for the conjugation and its quiz when the word is a form of a verb the app
 *  knows. Free: it is found on this device, and shown without asking Claude. */
async function offerConjugation(found: Found, cls: string, detect: typeof detectLanguage, place: (button: HTMLElement, quiz: HTMLElement | null) => void) {
  const mine = host;
  const got = await verbsOf(view, found.req, detect);
  if (!got || host !== mine) return;
  const button = el("button", cls, uiOf(got.lang.code).conjugation);
  button.lang = textCode(got.lang.code);
  button.addEventListener("mousedown", (ev) => ev.preventDefault());
  button.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const body = showPopup(found);
    const verbs = el("div", "", "");
    const row = el("div", "row", "");
    const hints = el("button", "", text().app.getHints);
    hints.addEventListener("click", (e) => {
      e.stopPropagation();
      void showHints(found);
    });
    row.append(hints);
    body.replaceChildren(row, verbs); // above: the table is long
    showVerbs(view, verbs, got.lang, got.verbs);
  });
  const quiz = quizButton(got.lang, got.verbs, cls.replace("conj", "quiz"));
  quiz?.addEventListener("mousedown", (ev) => ev.preventDefault());
  quiz?.addEventListener("click", (ev) => {
    ev.stopPropagation();
    void quizVerbs(view, showPopup(found), found.req, got.lang, got.verbs);
  });
  place(button, quiz);
}

/** Shows the small button at the end of the selection. Nothing is sent yet. */
function showButton(found: Found) {
  const root = newHost("button");
  const btn = el("button", "ask", "?");
  btn.title = text().ask;
  btn.setAttribute("aria-label", text().askAbout(found.req.word));
  const r = found.rect;
  btn.style.left = `${Math.max(4, Math.min(r.right + 4, window.innerWidth - 62))}px`;
  btn.style.top = `${r.top >= 34 ? r.top - 30 : Math.min(r.bottom + 4, window.innerHeight - 30)}px`;
  // Keep the page's selection when the button is pressed.
  btn.addEventListener("mousedown", (ev) => ev.preventDefault());
  btn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    void showHints(found);
  });
  const say = speakButton({
    text: found.req.word,
    code: () => detectLanguage(found.req.paragraph || found.req.sentence),
    label: text().listen,
    stop: text().stopListening,
    cls: "ask say",
    failed: silent,
  });
  say.style.left = `${parseFloat(btn.style.left) + 30}px`;
  say.style.top = btn.style.top;
  root.append(btn, say);
  void offerConjugation(found, "ask conj", detectLanguage, (conj, quiz) => {
    let [first, last] = [btn.getBoundingClientRect().left, say.getBoundingClientRect().right];
    for (const b of quiz ? [quiz, conj] : [conj]) {
      root.append(b);
      const { width } = b.getBoundingClientRect();
      b.style.top = btn.style.top;
      const fits = last + 4 + width <= window.innerWidth - 4;
      b.style.left = `${fits ? last + 4 : first - width - 4}px`;
      if (fits) last += width + 4;
      else first -= width + 4;
    }
  });
}

/** Asks the background. Not ok when it can't be reached: in a page that was open when the
 *  extension was updated, the call itself throws. */
async function send<T>(msg: Request): Promise<T | { ok: false }> {
  try {
    return await ext.runtime.sendMessage(msg);
  } catch {
    return { ok: false };
  }
}

/** Says in the corner that there is no voice for a language. */
function silent(code: string | null) {
  openDock("saved", LANGUAGES[learning ?? "en"], [noVoice(view.native, code)]);
}

/** The buttons on a marked word: "I know it", the hints and the loudspeaker. */
function showBar(word: HoveredWord) {
  if (mode === "button" || mode === "many" || mode === "popup" || window.getSelection()?.isCollapsed === false) return;
  const lang = LANGUAGES[word.language as LangCode];
  const found = contextOf(word.range, word.range.toString().replace(/\s+/g, " "));
  found.rect = word.rect;
  const root = newHost("bar");
  const bar = el("div", "bar", "");
  bar.lang = textCode(lang.code);
  const know = el("button", "know", "✓") as HTMLButtonElement;
  const more = el("button", "more", "?");
  know.title = uiOf(lang.code).marked.know;
  know.setAttribute("aria-label", uiOf(lang.code).marked.know);
  more.title = uiOf(lang.code).marked.hints;
  more.setAttribute("aria-label", uiOf(lang.code).marked.hints);
  const say = speakButton({
    text: found.req.word,
    code: () => lang.code,
    label: uiOf(lang.code).listen.word,
    stop: uiOf(lang.code).listen.stop,
    failed: silent,
  });
  bar.append(know, more, say);
  const r = word.rect;
  bar.style.left = `${Math.max(4, Math.min(r.left + r.width / 2 - 49, window.innerWidth - 104))}px`;
  bar.style.top = `${r.top >= 34 ? r.top - 31 : r.bottom + 1}px`;
  // Leave the page's selection and focus alone.
  bar.addEventListener("mousedown", (ev) => ev.preventDefault());
  more.addEventListener("click", (ev) => {
    ev.stopPropagation();
    void showHints(found);
  });
  know.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    know.disabled = true;
    if (!word.item) {
      closePopup();
      void knowAll({ language: word.language, forms: [word.form], nodes: [word.range.startContainer] });
      return;
    }
    const reply = await send<KnewReply>({
      type: "knew",
      item: word.item.key,
      form: found.req.word,
      at: printsAt([word.range.startContainer])[0]!,
      url: addressOf(location),
    });
    showKnew(found, lang, reply);
    if (reply.ok) cheer(lang.code, reply);
  });
  root.append(bar);
  void offerConjugation(found, "conj", async () => lang.code, (conj, quiz) => {
    if (quiz) more.after(quiz);
    bar.append(conj);
    const { left, width } = bar.getBoundingClientRect();
    bar.style.left = `${Math.max(4, Math.min(left, window.innerWidth - width - 4))}px`;
  });
}

/** The message in the corner: the button at the end of an article, or what was just
 *  marked as known with a way back. Apart from `host`, so neither closes the other. */
let dock: HTMLElement | null = null;
/** What is drawn in it: beside the search button when that is there. */
let boxInDock: HTMLElement | null = null;
let dockShows: "article" | "saved" | "speaking" | null = null;
/** Paragraphs behind the article button now on show, to redraw it only when that changes. */
let dockCount = 0;
let dockTimer: ReturnType<typeof setTimeout> | null = null;

function closeDock() {
  if (dockTimer) clearTimeout(dockTimer);
  dock?.remove();
  const spoke = dockShows === "speaking";
  dock = null;
  dockShows = null;
  if (spoke) stopSpeaking(); // nothing is left to stop it with
}

function openDock(shows: "article" | "saved" | "speaking", lang: Language, content: (Node | string)[], onClose = () => {}) {
  closeDock();
  dock = document.createElement("llr-dock");
  dockShows = shows;
  const root = dock.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLE;
  const box = el("div", searchShown() ? "dock aside" : "dock", "");
  box.lang = textCode(lang.code);
  boxInDock = box;
  box.setAttribute("role", "status");
  const close = el("button", "close", "×");
  close.title = uiOf(lang.code).many.close;
  close.setAttribute("aria-label", uiOf(lang.code).many.close);
  close.addEventListener("click", () => {
    closeDock();
    onClose();
  });
  box.append(...content, close);
  root.append(style, box);
  document.documentElement.append(dock);
}

/** Marks words as known without a lookup, and offers to undo it. */
async function knowAll({ language, forms, nodes }: NewWords) {
  const lang = LANGUAGES[language as LangCode];
  const reply = await send<KnowAllReply>({ type: "knowAll", language, forms, at: printsAt(nodes), url: addressOf(location) });
  if (!reply.ok) {
    openDock("saved", lang, [text().reloadAndRetry]);
    return;
  }
  showDone(lang, uiOf(lang.code).many.saved(forms.length), () =>
    void send({ type: "undoKnowAll", language, ids: reply.ids, counted: reply.counted, url: addressOf(location) }),
  );
  cheer(lang.code, reply);
}

/** Says what was just marked, with a way back, for a moment. */
function showDone(lang: Language, message: string, takeBack: () => void) {
  const undo = el("button", "", uiOf(lang.code).many.undo);
  undo.addEventListener("click", () => {
    closeDock();
    takeBack();
  });
  openDock("saved", lang, [message, undo]);
  dockTimer = setTimeout(closeDock, 12_000);
}

/** Reads a long selection aloud. The button to stop it is in the corner, since the one at the
 *  selection goes when the page is scrolled. */
function readSelected(selected: string, lang: Language) {
  const { selection, stop } = uiOf(lang.code).listen;
  const button = speakButton({
    text: selected,
    code: () => lang.code,
    label: selection,
    stop,
    caption: selection,
    failed: silent,
    ended: () => dock === mine && closeDock(),
  });
  openDock("speaking", lang, [button]);
  const mine = dock;
  button.click();
}

/** The buttons for a selection too long to look up: one reads it aloud, one marks its new
 *  words as known. */
function showMany(selected: string, words: NewWords | null, lang: Language, x: number, y: number) {
  const root = newHost("many");
  const pick = el("div", "pick", "");
  pick.lang = textCode(lang.code);
  pick.addEventListener("mousedown", (ev) => ev.preventDefault());
  const { listen } = uiOf(lang.code);
  const say = el("button", "many say", "");
  say.append(speechIcon(false));
  say.title = listen.selection;
  say.setAttribute("aria-label", listen.selection);
  say.addEventListener("click", (ev) => {
    ev.stopPropagation();
    closePopup();
    readSelected(selected, lang);
  });
  pick.append(say);
  if (words) {
    const btn = el("button", "many", `✓ ${uiOf(lang.code).many.these(words.forms.length)}`);
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      closePopup();
      window.getSelection()?.removeAllRanges();
      void knowAll(words);
    });
    pick.append(btn);
  }
  root.append(pick);
  const r = pick.getBoundingClientRect();
  pick.style.left = `${Math.max(8, Math.min(x + 6, window.innerWidth - r.width - 8))}px`;
  pick.style.top = `${Math.max(8, Math.min(y + 12, window.innerHeight - r.height - 8))}px`;
}

/** What the selection offers: hints for a word or phrase, or else reading it aloud and
 *  marking all of its new words as known. */
function offer(x: number, y: number) {
  const found = readSelection();
  if (found) {
    showButton(found);
    return;
  }
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  const selected = sel.toString();
  if (learning && /\p{L}/u.test(selected)) showMany(selected, newWordsIn(sel.getRangeAt(0)), LANGUAGES[learning], x, y);
}

/** Closed by the user: not shown again on this page. */
let articleDone = false;

/** The page's language, when the user is learning it. */
let learning: LangCode | null = null;

/** Shows "Check the paragraphs that are left" once the end of the article is on the screen. */
function checkArticleEnd() {
  // A story has its own button there.
  if (story || articleDone || dockShows === "saved" || dockShows === "speaking") return;
  const article = learning && findArticle();
  const bottom = article ? article.last.getBoundingClientRect().bottom : Infinity;
  const left = article && bottom <= window.innerHeight ? leftIn(article) : [];
  if (!learning || !article || !left.length) {
    if (dockShows === "article") closeDock();
    return;
  }
  if (dockShows === "article" && dockCount === left.length) return;
  const lang = LANGUAGES[learning];
  const button = el("button", "all", `✓ ${uiOf(lang.code).check.rest(left.length)}`);
  button.addEventListener("click", async () => {
    // Again: some may have been checked since the button was drawn.
    const now = leftIn(article);
    closeDock();
    if (!now.length) return;
    if (await setChecks(now, true)) showDone(lang, uiOf(lang.code).check.saved(now.length), () => void setChecks(now, false));
    else openDock("saved", lang, [text().reloadAndRetry]);
  });
  openDock("article", lang, [button], () => (articleDone = true));
  dockCount = left.length;
}

/** After "I know it": the saved translation to check against, and a way back. */
function showKnew(found: Found, lang: Language, reply: KnewReply) {
  const body = showPopup(found);
  body.lang = lang.code;
  const box = body.closest(".box")!;
  box.setAttribute("lang", lang.code);
  if (!reply.ok) {
    body.replaceChildren(el("div", "err", text().reloadAndRetry));
    return;
  }
  box.querySelector(".word")!.prepend(el("span", "knew", "✓ "));
  body.replaceChildren();
  if (reply.translation) body.append(el("div", "label", uiOf(lang.code).translation[reply.native]), el("div", "hint", reply.translation));
  const row = el("div", "row", "");
  const oops = el("button", "", uiOf(lang.code).marked.oops);
  oops.addEventListener("click", (ev) => {
    ev.stopPropagation();
    // Counts as having needed the translation.
    void ext.runtime.sendMessage({ type: "hintDepth", id: reply.id, depth: 3 } satisfies Request);
    closePopup();
  });
  row.append(oops);
  body.append(row);
}

/** True for an event on something WordRaven has put on the page. */
const isOurs = (ev: Event) => ev.composedPath().some((n) => n === host || n === dock || isSearch(n) || isPeek(n));

/** Hooks into the page. The background may start this script again in a page
 *  where it already runs (when a site is turned on); only the first start counts. */
function start() {
  const readNative = () => void getSettings().then((s) => (view.native = s.native)).catch(() => {});
  readNative();
  ext.storage.onChanged.addListener((changes) => {
    if (changes.settings) readNative();
  });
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
  const drawPeeks = story ? () => {} : startPeek(() => learning);
  startHighlights({
    detect: detectLanguage,
    onWord: showBar,
    onLeave: () => {
      if (mode === "bar") closePopup();
    },
    onMarked: (language) => {
      learning = language;
      void drawChecks(language).then(checkArticleEnd);
      drawPeeks();
    },
    isOurs,
  });
  watchChecks(checkArticleEnd, () => learning && openDock("saved", LANGUAGES[learning], [text().reloadAndRetry]), silent);
  startPageSearch(() => learning, () => boxInDock?.classList.toggle("aside", searchShown()));
  // A browser may go on speaking after the page is gone.
  window.addEventListener("pagehide", stopSpeaking);
}

const flag = globalThis as { llrReaderStarted?: boolean };
if (!flag.llrReaderStarted) {
  flag.llrReaderStarted = true;
  start();
}
