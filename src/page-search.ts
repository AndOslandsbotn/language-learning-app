// The search while reading, in the extension: a round button in the corner of the page that opens
// a box with the search. Only there when the user has turned it on in the toolbar popup.
import { addressOf } from "./shared/story.ts";
import { STYLE, type HintHost } from "./hint-view.ts";
import { readingSearch, SEARCH_STYLE, type ReadingSearch } from "./reading-search.ts";
import { APP_TEXT } from "./shared/app-text.ts";
import { ext } from "./shared/ext.ts";
import type { LangCode } from "./shared/languages.ts";
import { getSettings } from "./shared/storage.ts";

const CORNER_STYLE = `
  .open { position: fixed; z-index: 2147483646; right: 16px; bottom: 16px; width: 44px; height: 44px; padding: 0; display: flex;
    align-items: center; justify-content: center; border: 1px solid #1d5fa8; border-radius: 50%; background: #2b6cb0; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
  .open:hover, .open[aria-expanded="true"] { background: #1d5fa8; }
  .open:focus-visible { outline: 2px solid #9cc3ef; outline-offset: 2px; }
  .open svg { width: 21px; height: 21px; fill: none; stroke: #fff; stroke-width: 2; stroke-linecap: round; }
  .box { box-sizing: border-box; right: 16px; bottom: 70px; width: 320px; max-width: calc(100vw - 32px); max-height: calc(100vh - 86px); padding: 12px 14px 14px; border-radius: 12px; }
  .box.wide { width: min(480px, calc(100vw - 32px)); }
  .box[hidden] { display: none; }
  .top { display: flex; align-items: center; gap: 8px; }
  .top .word { margin: 0; font-size: 15px; }
  .close { margin-left: auto; padding: 0 8px; border-color: transparent; background: none; color: #666; font-size: 20px; line-height: 1.4; }`;

let host: HTMLElement | null = null;
let close = () => {};
let label = async () => {};
export const isSearch = (node: EventTarget): boolean => node === host;
/** Whether the button takes the corner. */
export const searchShown = (): boolean => !!host;

function glass(): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", "M8.5 3a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11M12.7 12.7l4.6 4.6");
  svg.append(path);
  return svg;
}

function add(language: () => LangCode | null) {
  host = document.createElement("llr-search");
  const root = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLE + SEARCH_STYLE + CORNER_STYLE;
  const button = document.createElement("button");
  button.className = "open";
  button.setAttribute("aria-expanded", "false");
  button.append(glass());
  const box = document.createElement("div");
  box.className = "box";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  const shut = document.createElement("button");
  shut.className = "close";
  shut.textContent = "×";
  root.append(style, box, button);
  // Letters typed here are not shortcuts of the page.
  for (const type of ["keydown", "keypress", "keyup"]) {
    host.addEventListener(type, (ev) => {
      if (type === "keydown" && (ev as KeyboardEvent).key === "Escape") close();
      ev.stopPropagation();
    });
  }
  const view: HintHost = {
    native: "en",
    url: () => addressOf(location),
    changed: () => {},
    wide: (on) => void box.classList.toggle("wide", on),
    close: () => close(),
  };
  let search: ReadingSearch | null = null;
  close = () => {
    if (box.hidden) return;
    const inside = root.activeElement;
    box.hidden = true;
    button.setAttribute("aria-expanded", "false");
    if (inside) button.focus();
  };
  shut.addEventListener("click", () => close());
  button.addEventListener("click", () => {
    if (!box.hidden) return close();
    if (!search) {
      search = readingSearch(view, false);
      const top = document.createElement("div");
      top.className = "top";
      top.append(search.head, shut);
      box.append(top, search.body);
    }
    box.hidden = false;
    button.setAttribute("aria-expanded", "true");
    void search.open(language());
  });
  label = async () => {
    const { native } = await getSettings();
    const t = APP_TEXT[native];
    button.lang = native;
    button.title = t.page.searchTitle;
    for (const e of [button, box]) e.setAttribute("aria-label", t.page.searchTitle);
    shut.setAttribute("aria-label", t.app.close);
  };
  // Outside the body: the page's text did not change.
  document.documentElement.append(host);
}

/** Shows the button when the setting is on, also when that changes. `language` is that of the
 *  article, when the user is learning it; `changed` runs when the button came or went. */
export function startPageSearch(language: () => LangCode | null, changed: () => void) {
  const read = async () => {
    const { pageSearch } = await getSettings();
    if (pageSearch === !!host) return label();
    if (pageSearch) {
      add(language);
      void label();
    }
    else {
      host?.remove();
      host = null;
      close = () => {};
      label = async () => {};
    }
    changed();
  };
  ext.storage.onChanged.addListener((changes) => {
    if (changes.settings) void read().catch(() => {});
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") close();
  });
  void read().catch(() => {});
}
