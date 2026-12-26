// The extension's box that shows how difficult an article is when the mouse rests on its
// headline, and the marks beside the headlines looked at. The article is fetched from the
// newspaper as the user's browser would when opening it, and only for that headline.
import { articleLine, BAR_STYLE } from "./article-bar.ts";
import { articleIn, drawHeadlineMarks, fetchPage, headlineAt, headlines, type Headline } from "./headlines.ts";
import { askPeek, languageOfArticle, noPeek, peekAt, peekBar, PEEK_STYLE, waitPeek, type Peek } from "./peek.ts";
import { headlineMark, type ArticleBar, type ArticleText } from "./shared/article.ts";
import { ext } from "./shared/ext.ts";
import type { LangCode } from "./shared/languages.ts";
import type { HeadlinesReply, PageReply, Request } from "./shared/messages.ts";
import { getSettings } from "./shared/storage.ts";

const STYLE = `
  :host { all: initial; }
  .peek { position: fixed; z-index: 2147483646; box-sizing: border-box; width: 270px; max-width: calc(100vw - 16px); padding: 11px 13px 12px;
    border: 1px solid #c5c5c5; border-radius: 11px; background: #fff; box-shadow: 0 6px 22px rgba(0, 0, 0, .2); }`;
const WIDTH = 270;

/** The mouse must rest on a headline: each look fetches a page. */
const REST_MS = 500;
/** Time to move the mouse from the headline to the box. */
const LEAVE_MS = 350;

let host: HTMLElement | null = null;
/** The headline the box is about. */
let shown: Headline | null = null;
let draw: (bar: ArticleBar) => void = () => {};
let place = () => {};
export const isPeek = (node: EventTarget): boolean => node === host;

function hide() {
  host?.remove();
  host = null;
  shown = null;
}

function show(headline: Headline, x: number, onLevel: () => void) {
  hide();
  shown = headline;
  host = document.createElement("llr-peek");
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLE + BAR_STYLE + PEEK_STYLE;
  const box = document.createElement("div");
  box.className = "peek";
  const line = articleLine(onLevel);
  box.append(line.box);
  root.append(style, box);
  document.documentElement.append(host);
  // Under the headline: the buttons for a marked word in it are above the word.
  const at = headline.title.getBoundingClientRect();
  box.style.left = `${Math.max(8, Math.min(x - 30, document.documentElement.clientWidth - WIDTH - 8))}px`;
  place = () => {
    const { height } = box.getBoundingClientRect();
    const below = Math.max(8, at.bottom + 6);
    box.style.top = `${below + height <= window.innerHeight - 8 ? below : Math.max(8, Math.min(at.top, window.innerHeight) - height - 6)}px`;
  };
  draw = (bar) => {
    line.draw(bar);
    place();
  };
}

/** Articles looked at on this page, so that a second look fetches nothing. */
const texts = new Map<string, ArticleText>();
const peeks = new Map<string, Peek>();

async function read(url: string): Promise<ArticleText | null> {
  const have = texts.get(url);
  if (have) return have;
  let html = await fetchPage(url);
  if (html === null && new URL(url).origin !== location.origin) {
    html = ((await ext.runtime.sendMessage({ type: "page", url } satisfies Request)) as PageReply).html;
  }
  const text = html === null ? null : articleIn(html);
  if (text) texts.set(url, text);
  return text;
}

async function open(headline: Headline, x: number, language: LangCode) {
  const { url } = headline;
  const here = () => shown?.url === url;
  const redraw = () => {
    const peek = peeks.get(url);
    if (peek && here()) draw(peekBar(peek));
  };
  show(headline, x, () => {
    const peek = peeks.get(url);
    if (peek) void askPeek(peek, redraw).catch(() => {});
  });
  const { native } = await getSettings();
  if (here()) draw(peeks.has(url) ? peekBar(peeks.get(url)!) : waitPeek(native));
  let found: Peek | null = null;
  try {
    const text = await read(url);
    // Counted again at a second look: the user may have learned some.
    found = text && (await peekAt(url, languageOfArticle(text.lang, document.documentElement.lang, language), text));
  } catch {
    // Said below.
  }
  const before = peeks.get(url);
  if (found) peeks.set(url, before ? Object.assign(before, { share: found.share, level: found.level ?? before.level }) : found);
  if (peeks.has(url)) redraw();
  else if (here()) draw(noPeek(native));
}

// ---- The marks beside the headlines ----

let seen: HeadlinesReply["seen"] = {};
let askedFor = "";
/** Goes up with every drawing, so an older one that is still waiting stops. */
let round = 0;

/** Draws the marks, or takes them away when the language is not one the user is learning. */
async function drawMarks(language: LangCode | null, again: boolean) {
  const mine = ++round;
  const list = language ? headlines() : [];
  const urls = [...new Set(list.map((h) => h.url))];
  const asked = urls.join("\n");
  if (urls.length && (again || asked !== askedFor)) {
    const reply = (await ext.runtime.sendMessage({ type: "headlines", urls, url: location.href } satisfies Request)) as HeadlinesReply;
    if (mine !== round) return;
    seen = reply.seen;
    askedFor = asked;
  }
  const marks = language ? Object.entries(seen).map(([url, { share, level }]) => [url, headlineMark(language, share, level)]) : [];
  drawHeadlineMarks(list, Object.fromEntries(marks), false);
}

/** Watches the mouse. `language` is that of the page, when the user is learning it and marks
 *  are turned on. Returns what draws the marks again. */
export function startPeek(language: () => LangCode | null): () => void {
  let wait: ReturnType<typeof setTimeout> | undefined;
  let leave: ReturnType<typeof setTimeout> | undefined;
  /** The headline the mouse is on. */
  let on: Headline | null = null;
  let last: EventTarget | null = null;
  let [x, y] = [-1, -1];
  const stop = () => {
    clearTimeout(wait);
    clearTimeout(leave);
    leave = undefined;
    on = null;
    last = null;
  };
  document.addEventListener(
    "pointermove",
    (ev) => {
      // Scrolling moves the page under a mouse that lies still: not a sign of interest.
      if (ev.pointerType !== "mouse" || (ev.clientX === x && ev.clientY === y)) return;
      ({ clientX: x, clientY: y } = ev);
      if (ev.target === last && !ev.buttons) return;
      last = ev.target;
      if (ev.target === host && host) {
        clearTimeout(wait);
        clearTimeout(leave);
        leave = undefined;
        on = shown;
        return;
      }
      const code = ev.buttons ? null : language();
      const headline = code && headlineAt(ev.target);
      if (headline && headline.link === on?.link) return;
      on = headline || null;
      clearTimeout(wait);
      if (headline && headline.link === shown?.link) {
        clearTimeout(leave);
        leave = undefined;
        return;
      }
      if (shown) leave ??= setTimeout(() => ((leave = undefined), hide()), LEAVE_MS);
      if (headline) {
        wait = setTimeout(() => {
          clearTimeout(leave);
          leave = undefined;
          if (headline.link.isConnected) void open(headline, x, code).catch(() => {});
        }, REST_MS);
      }
    },
    { passive: true },
  );
  document.addEventListener("pointerdown", (ev) => {
    if (ev.target === host && host) return;
    stop();
    hide();
  }, true);
  document.documentElement.addEventListener("pointerleave", () => {
    stop();
    if (shown) leave = setTimeout(() => ((leave = undefined), hide()), LEAVE_MS);
  });
  window.addEventListener("scroll", () => {
    stop();
    hide();
  }, { capture: true, passive: true });
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    stop();
    hide();
  });

  const again = (asks: boolean) => void drawMarks(language(), asks).catch(() => {});
  ext.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && (changes.peeks || changes.levels)) again(true);
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  new MutationObserver(() => {
    if (!language() || document.hidden) return;
    timer ??= setTimeout(() => {
      timer = undefined;
      again(false);
    }, 1500);
  }).observe(document.body, { childList: true, subtree: true });
  return () => {
    if (!language()) hide();
    again(true);
  };
}
