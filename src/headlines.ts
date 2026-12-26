// Headlines on a page, which lead to an article, and the small mark beside those the user has
// looked at. Used by the extension (src/page-peek.ts) and by the app's script in pages
// (src/app/reader.ts), so it knows nothing but the texts it shows (src/shared/article.ts).
import { findArticle, NOT_TEXT, paragraphsOf, readNodes, SKIP, textBefore, textNodes } from "./page-text.ts";
import type { ArticleText, HeadlineMark } from "./shared/article.ts";
import { sameSite } from "./shared/sites.ts";

export interface Headline {
  link: HTMLAnchorElement;
  /** The element with the headline's text. */
  title: Element;
  /** The article's address, without the part after "#". */
  url: string;
}

const HEADING = "h1, h2, h3, h4, h5, h6";
const wordsIn = (text: string) => text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu)?.length ?? 0;

/** The link's own heading or text; or the heading of the card it lies over. */
function titleOf(link: Element): Element | null {
  const heading = link.closest(HEADING) ?? link.querySelector(HEADING);
  if (heading) return heading;
  if (wordsIn(link.textContent!) >= 4) return link;
  let card = link.parentElement;
  for (let i = 0; i < 5 && card && card !== document.body; i++, card = card.parentElement) {
    const all = card.querySelectorAll(HEADING);
    if (all.length) return all.length === 1 ? all[0]! : null;
  }
  return null;
}

/** What this link leads to, when it looks like an article of the same site. */
function headlineOf(link: HTMLAnchorElement): Headline | null {
  if (!URL.canParse(link.href) || link.hasAttribute("download")) return null;
  const url = new URL(link.href);
  if (location.protocol === "https:" && url.protocol === "http:") url.protocol = "https:";
  url.hash = "";
  if (!/^https?:$/.test(url.protocol) || !sameSite(url.hostname, location.hostname)) return null;
  if (url.pathname === "/" || /\.(pdf|jpe?g|png|webp|gif|mp[34]|xml)$/i.test(url.pathname)) return null;
  if (url.host === location.host && url.pathname === location.pathname && url.search === location.search) return null;
  if (link.closest("nav, footer, form, address, dialog, [role=navigation], [role=menu], [role=dialog]")) return null;
  const title = titleOf(link);
  const words = title ? wordsIn(title.textContent!) : 0;
  // "Muere Pelé" is a headline when it leads far in; "Economía" is a section.
  if (!title || words < 2 || (words < 4 && url.pathname.length < 25)) return null;
  // A link in running text.
  const text = title === link && link.closest("p, blockquote");
  if (text && text.textContent!.trim().length > 1.5 * link.textContent!.trim().length) return null;
  return { link, title, url: url.href };
}

/** The headline under the mouse or finger. */
export function headlineAt(target: EventTarget | null): Headline | null {
  if (!(target instanceof Element)) return null;
  const link = target.closest<HTMLAnchorElement>("a[href]") ?? target.closest(HEADING)?.querySelector<HTMLAnchorElement>("a[href]");
  return link ? headlineOf(link) : null;
}

const MAX_HEADLINES = 400;
/** The page's headlines, each place once. */
export function headlines(): Headline[] {
  const found = new Map<Element, Headline>();
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    if (found.size >= MAX_HEADLINES) break;
    const h = headlineOf(link);
    if (h && !found.has(h.title)) found.set(h.title, h);
  }
  return [...found.values()];
}

// ---- The article behind a headline ----

/** Enough for any article; what is outside it only helps tell names from words. */
const MAX_TEXT = 150_000;
const MAX_OTHER = 80_000;

/** The text of the article in a page that is not open. Nothing in it runs or loads. Null when
 *  there is none. */
export function articleIn(html: string): ArticleText | null {
  const page = new DOMParser().parseFromString(html, "text/html");
  const article = findArticle(page);
  if (!article) return null;
  const inside = new Set<Text>();
  let left = MAX_TEXT;
  const pieces = (nodes: Text[]) =>
    nodes.flatMap((n): [string, string][] => ((left -= n.data.length) >= 0 ? [[n.data, textBefore(n)]] : []));
  const paragraphs = paragraphsOf(article).map((p) => {
    const nodes = readNodes(p);
    for (const n of nodes) inside.add(n);
    return pieces(nodes);
  });
  left = MAX_OTHER;
  const other = pieces(
    textNodes(page.body).filter((n) => !inside.has(n) && /\p{L}/u.test(n.data) && !n.parentElement?.closest(`${SKIP}, ${NOT_TEXT}`)),
  );
  return { lang: page.documentElement.lang, paragraphs: paragraphs.filter((p) => p.length), other };
}

/** The page at this address, as the user's own browser gets it. Null when the site refuses,
 *  or when it is on another part of the site, which only the extension and the app can read. */
export async function fetchPage(url: string): Promise<string | null> {
  if (new URL(url).origin !== location.origin) return null;
  try {
    const reply = await fetch(url, { credentials: "same-origin", signal: AbortSignal.timeout(20_000) });
    return reply.ok && /html/.test(reply.headers.get("content-type") ?? "") ? await reply.text() : null;
  } catch {
    return null;
  }
}

// ---- The marks ----

export const HEADLINE_TAG = "llr-level";
const STYLE = `
  :host { all: initial; display: inline-block; margin-inline-start: 8px; vertical-align: middle; }
  .mark { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 9px; background: #e8f1fb; color: #1d5fa8;
    font: 600 12px/1.4 system-ui, sans-serif; letter-spacing: normal; text-transform: none; white-space: nowrap; }
  .level { padding: 0 5px; border-radius: 5px; background: #1d5fa8; color: #fff; }
  .known:empty, .level:empty { display: none; }`;

interface Drawn {
  host: HTMLElement;
  draw: (mark: HeadlineMark) => void;
  /** Times put back after the page removed it. */
  again: number;
}
const marks = new Map<Element, Drawn>();
/** A page that keeps removing it wins. */
const MAX_AGAIN = 5;

function make(sheet: boolean): Drawn {
  const host = document.createElement(HEADLINE_TAG);
  const root = host.attachShadow({ mode: "closed" });
  if (sheet) {
    const s = new CSSStyleSheet();
    s.replaceSync(STYLE);
    root.adoptedStyleSheets = [s];
  } else {
    const s = document.createElement("style");
    s.textContent = STYLE;
    root.append(s);
  }
  const box = document.createElement("span");
  box.className = "mark";
  const [known, level] = ["known", "level"].map((name) => {
    const el = document.createElement("span");
    el.className = name;
    box.append(el);
    return el;
  }) as [HTMLElement, HTMLElement];
  root.append(box);
  const draw = (mark: HeadlineMark) => {
    box.lang = mark.lang;
    box.title = mark.title;
    known.textContent = mark.known;
    level.textContent = mark.level;
  };
  return { host, draw, again: 0 };
}

/** Puts these marks beside the headlines, by address, and takes all others away. `sheet` as in check-mark.ts. */
export function drawHeadlineMarks(list: readonly Headline[], wanted: Readonly<Record<string, HeadlineMark>>, sheet: boolean): void {
  const keep = new Set<Element>();
  for (const { title, url } of list) {
    const mark = Object.hasOwn(wanted, url) ? wanted[url] : undefined;
    if (!mark) continue;
    keep.add(title);
    let drawn = marks.get(title);
    if (!drawn) {
      marks.set(title, (drawn = make(sheet)));
      title.append(drawn.host);
    } else if (drawn.host.parentNode !== title && drawn.again < MAX_AGAIN) {
      drawn.again++;
      title.append(drawn.host);
    }
    drawn.draw(mark);
  }
  for (const [title, drawn] of marks) {
    if (keep.has(title)) continue;
    drawn.host.remove();
    marks.delete(title);
  }
}
