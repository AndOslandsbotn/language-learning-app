// What the phone app adds to the home page (src/home/home.ts): the start of the app with
// languages, a search bar and newspapers, a page for flashcards, and the menu at the
// bottom. Must be imported before home.ts, which draws the rest into these elements.
import { getShows } from "./marks.ts";
import { native } from "./native.ts";
import { ext } from "../shared/ext.ts";
import { APP_TEXT } from "../shared/app-text.ts";
import { makeDeck } from "../shared/cards.ts";
import { LANGUAGES, learningCodes, type LangCode } from "../shared/languages.ts";
import { paperOf, PAPERS, toAddress, visitedPapers, type Paper } from "../shared/papers.ts";
import { readingOf } from "../shared/reading.ts";
import { getKnown, getLookups, getReads, getSettings, saveSettings } from "../shared/storage.ts";
import type { LookupRecord } from "../shared/types.ts";
import { isLookup, wordList } from "../shared/words.ts";
import { startCards } from "../home/cards.ts";
import { storyIndex } from "../stories.ts";
import { STORY_HOST } from "../shared/story-id.ts";
import { isStory, storyAt } from "../shared/story.ts";
import { $, flag, make } from "../home/dom.ts";

/** Only on this phone, never synced: the page last read, and newspapers taken off the list. */
interface Local {
  lastPage?: string;
  removedPapers?: Record<string, string>;
}
const getLocal = async () => (await ext.storage.local.get(["lastPage", "removedPapers"])) as Local;

/** True once a page is open under this one. */
let pageOpen = false;
let hide = () => {};
/** `onLeave` hides this page, so the page being read shows. */
export const setLeave = (onLeave: () => void) => void (hide = onLeave);
export const isPageOpen = () => pageOpen;

function open(url: string) {
  pageOpen = true;
  native.open(url);
  hide();
}

/** The app shows a page now. Only its address is kept, to continue there next time. */
export async function pageShown(url: string) {
  pageOpen = true;
  if ((paperOf(url) || isStory(url)) && (await getLocal()).lastPage !== url) await ext.storage.local.set({ lastPage: url });
}

function button(text: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = make("button", text, cls);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

// ---- The elements, in the order shown ----

const search = make("form");
search.id = "search";
search.setAttribute("role", "search");
const typed = make("input");
typed.type = "text";
typed.autocomplete = "off";
typed.autocapitalize = "none";
typed.spellcheck = false;
typed.enterKeyHint = "go";
const go = make("button", "→");
go.type = "submit";
search.append(typed, go);
search.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const url = toAddress(typed.value);
  if (!url) return typed.focus();
  typed.value = "";
  typed.blur();
  open(url);
});

const resume = make("div");
resume.id = "resume";
const papers = make("div");
papers.id = "papers";
$("learned-line").after(search, resume, papers);

const cardsView = make("div");
cardsView.id = "cards-view";
cardsView.hidden = true;
const cardsTitle = make("h1");
const decks = make("section");
decks.id = "decks";
cardsView.append(cardsTitle, decks);
$("home-view").after(cardsView);
// Filled in by home.ts.
const stickyTitle = make("h2");
stickyTitle.dataset.t = "keepLookingUp";
const sticky = make("section");
sticky.id = "sticky";
cardsView.append(stickyTitle, sticky);

const marksBox = make("section");
marksBox.id = "marks";
const marksTitle = make("h2");
marksBox.append(marksTitle);
const switches = (["own", "new"] as const).map((kind) => {
  const label = make("label");
  const input = make("input");
  input.type = "checkbox";
  const name = make("span");
  label.append(input, name);
  marksBox.append(label);
  input.addEventListener("change", async () => {
    await ext.storage.local.set({ marks: { ...(await getShows()), [kind]: input.checked } });
  });
  return { kind, input, name };
});
const searchLabel = make("label");
const searchSwitch = make("input");
searchSwitch.type = "checkbox";
const searchName = make("span");
searchLabel.append(searchSwitch, searchName);
searchSwitch.addEventListener("change", () => void saveSettings({ pageSearch: searchSwitch.checked }));
marksBox.append(searchLabel);
$("account").after(marksBox);

// The stories open like any other page to read.
$("stories").addEventListener("click", (ev) => {
  const link = ev.target instanceof Element ? ev.target.closest("a") : null;
  if (!link) return;
  ev.preventDefault();
  open(`https://${STORY_HOST}${new URL(link.href).pathname.slice("/stories".length)}`);
});

// The logo and the name at the top lead home, also from further down that page.
document.querySelector(".brand")!.addEventListener("click", () => window.scrollTo(0, 0));

const menu = make("nav");
menu.id = "menu";
const ICONS = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  cards: "M4 7h11v13H4zM8 7V4h12v13h-5",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
};
type Place = keyof typeof ICONS;
const places = Object.fromEntries(
  (Object.keys(ICONS) as Place[]).map((place) => {
    const a = make("a");
    a.href = `#${place}`;
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", ICONS[place]);
    svg.append(path);
    const label = make("span");
    a.append(svg, label);
    a.addEventListener("click", () => window.scrollTo(0, 0));
    menu.append(a);
    return [place, { a, label }];
  }),
) as Record<Place, { a: HTMLAnchorElement; label: HTMLElement }>;
document.body.append(menu);

// ---- What is in them ----

/** A newspaper to open. Holding a finger on a visited one takes it off the list. */
function paperButton(paper: Paper, onHold?: () => void): HTMLButtonElement {
  let held = false;
  let timer = 0;
  const b = button(paper.name, "paper", () => {
    if (!held) open(paper.url);
  });
  if (!onHold) return b;
  b.addEventListener("pointerdown", () => {
    held = false;
    timer = window.setTimeout(() => {
      held = true;
      onHold();
    }, 600);
  });
  // Scrolling the page ends in pointercancel.
  for (const end of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(end, () => clearTimeout(timer));
  b.addEventListener("contextmenu", (ev) => ev.preventDefault());
  return b;
}

let moreOpen = false;
/** The language chosen for flashcards; until then the one looked up last. */
let deckCode: LangCode | null = null;

async function draw() {
  const [settings, lookups, known, reads, local] = await Promise.all([getSettings(), getLookups(), getKnown(), getReads(), getLocal()]);
  const text = APP_TEXT[settings.native];
  const t = text.app;
  const mine = learningCodes(settings);
  const words = wordList(lookups, readingOf(reads), known);

  const at = location.hash.slice(1);
  cardsView.hidden = at !== "cards";
  for (const [place, { a, label }] of Object.entries(places)) {
    label.textContent = place === "home" ? text.page.tabHome : place === "cards" ? t.flashcards : text.page.settings;
    if (place === at || (place === "home" && !Object.hasOwn(places, at))) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }

  const shows = await getShows();
  marksTitle.textContent = t.marks;
  for (const { kind, input, name } of switches) {
    input.checked = shows[kind];
    name.textContent = kind === "own" ? t.markOwn : t.markNew;
  }

  searchSwitch.checked = settings.pageSearch;
  searchName.textContent = text.page.searchReading;

  typed.placeholder = t.search;
  typed.setAttribute("aria-label", t.search);
  go.setAttribute("aria-label", t.go);

  const story = storyAt(local.lastPage ?? "");
  const last = story
    ? { name: (await storyIndex().catch(() => null))?.stories.find((s) => s.id === story.id && s.language === story.language)?.texts.find((x) => x.level === story.level)?.title ?? text.story.title }
    : local.lastPage
      ? paperOf(local.lastPage)
      : null;
  resume.replaceChildren();
  if (last) {
    const b = button(last.name, "resume", () => (pageOpen ? hide() : open(local.lastPage!)));
    b.append(make("span", "→"));
    resume.append(make("h2", t.continueReading), b);
  }

  const removed = local.removedPapers ?? {};
  const visited = visitedPapers(lookups, removed).slice(0, 12);
  const others = PAPERS.filter((p) => mine.some((c) => c === p.lang) && !visited.some((v) => v.key === p.key));
  const showMore = moreOpen || !visited.length;
  const row = make("div", "", "papers");
  row.append(
    ...visited.map((p) =>
      paperButton(p, () => {
        if (!confirm(t.removePaper(p.name))) return;
        void ext.storage.local.set({ removedPapers: { ...removed, [p.key]: new Date().toISOString() } });
      }),
    ),
  );
  if (visited.length && others.length) {
    const more = button(showMore ? t.less : t.more, "paper more", () => {
      moreOpen = !moreOpen;
      void draw();
    });
    more.setAttribute("aria-expanded", String(showMore));
    row.append(more);
  }
  papers.replaceChildren(make("h2", visited.length ? t.yourPapers : t.papers), row);
  if (showMore) {
    for (const code of mine) {
      const own = others.filter((p) => p.lang === code);
      if (!own.length) continue;
      const name = make("h3", LANGUAGES[code].name);
      name.lang = code;
      const list = make("div", "", "papers");
      list.append(...own.map((p) => paperButton(p)));
      papers.append(name, list);
    }
  }

  cardsTitle.textContent = t.flashcards;
  const learning = (code: LangCode) => words.filter((w) => w.language === code && w.status !== "known");
  // With the known words that are due for a check.
  const round = (code: LangCode) => makeDeck(learning(code), lookups, new Date(), Math.random, words.filter((w) => w.language === code));
  const codes = mine.filter((c) => learning(c).length || round(c).length);
  const latest = lookups.filter(isLookup).reduce<LookupRecord | null>((a, l) => (!a || l.at > a.at ? l : a), null);
  const code = codes.find((c) => c === deckCode) ?? codes.find((c) => c === latest?.language) ?? codes[0];
  decks.replaceChildren();
  if (!code) {
    decks.append(make("p", text.noWords, "hint"));
    return;
  }
  if (codes.length > 1) {
    const choice = make("div", "", "choose");
    choice.append(
      ...codes.map((c) => {
        const b = button("", "", () => {
          deckCode = c;
          void draw();
        });
        b.lang = c;
        b.setAttribute("aria-pressed", String(c === code));
        b.append(flag(c), LANGUAGES[c].name);
        return b;
      }),
    );
    decks.append(choice);
  }
  const deck = round(code);
  if (!deck.length) {
    decks.append(make("p", text.noCards, "hint"));
    return;
  }
  const level = settings.languages[code]!.level;
  // A round may cost one small call to Claude, so it starts only on this button.
  const start = button(`${text.makeCards} (${deck.length})`, "primary", () =>
    startCards(LANGUAGES[code], round(code), lookups, level, text, settings.native),
  );
  decks.append(start);
}

window.addEventListener("hashchange", () => void draw());
ext.storage.onChanged.addListener(() => void draw());
void draw();
