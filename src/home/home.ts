// Home page. The user's own page (#home, in their main language) has their avatar and a card
// per language. A flag button per language opens that language's page, written in
// that language: this week's numbers and the word list. Settings (spending,
// sites, languages and levels, API key) are shared and in the main language.
import { ext } from "../shared/ext.ts";
import { WARN_FRACTION } from "../shared/budget.ts";
import {
  deleteFlags,
  getDrills,
  getFlags,
  getKnown,
  getReads,
  getLookups,
  getSettings,
  getSpent,
  getLangParts,
  getWordFilter,
  saveSettings,
  setLangPart,
  setWordFilter,
  type Settings,
} from "../shared/storage.ts";
import { toTestCases } from "../shared/flags.ts";
import { APP_TEXT, fillPage, languageName, translated } from "../shared/app-text.ts";
import { errorText, type AccountReply, type ConjugationReply, type Request as Message } from "../shared/messages.ts";
import type { LookupRecord, Source } from "../shared/types.ts";
import { fullTable, moodOf, personIndex } from "../shared/conjugate.ts";
import { allTenses, type SeenForms } from "../conjugation-view.ts";
import { makeDeck } from "../shared/cards.ts";
import { cleanHints, HINTS_MAX, isUsual, kindsAt, usualHints, type HintKind } from "../shared/hint-plan.ts";
import { SUMMARY_KINDS, summaryKind, usualSummary, type SummaryKind } from "../shared/summary.ts";
import { startCards } from "./cards.ts";
import { searchBox } from "./search.ts";
import { drawStories } from "./stories.ts";
import { isShown, wordHints, type HintSettings } from "./word-hints.ts";
import { drawDays, part, swatch } from "./days.ts";
import { drawGrid, openVerb } from "./conjugation.ts";
import { wheelWithPick } from "../drill-view.ts";
import { canDrill } from "../shared/drill.ts";
import { drawGrowth } from "./growth.ts";
import { sayButton } from "./say.ts";
import { drawVocabulary } from "./vocabulary.ts";
import type { VocabularyReply } from "../shared/messages.ts";
import { $, ask, drawing, flag, make } from "./dom.ts";
import type { SyncStatus } from "../sync/client.ts";
import {
  groupWords,
  isLookup,
  learnedSince,
  statusOf,
  stickyWords,
  wordList,
  type WordEntry,
  type WordStatus,
} from "../shared/words.ts";
import { goalProgress, latestDays, readingOf, readPerLanguage, type ReadDays } from "../shared/reading.ts";
import { dayOf, itemKey, MAX_POINTS, stepOf, STEPS, track, type Item } from "../shared/strength.ts";
import { faceSvg } from "../shared/avatar.ts";
import { drawRaven, drawRavenPage, ravenCard } from "./ravens.ts";
import { pageOrigins, siteOfPattern } from "../shared/sites.ts";
import {
  genderName,
  grammarLine,
  isLangCode,
  LANGUAGE_CODES,
  learningCodes,
  isNativeCode,
  NATIVE_CODES,
  NATIVES,
  LANGUAGES,
  LEVELS,
  typeName,
  type LangCode,
  type NativeCode,
  type Mood,
  textCode,
  uiOf,
} from "../shared/languages.ts";

const usd = (n: number) => `$${n.toFixed(2)}`;

/** The user's main language, read at each redraw, and the shared text in it. */
let native: NativeCode = "en";
const t = () => APP_TEXT[native];

type View = LangCode | "home" | "settings" | "cards";

/** The page of a language's raven: #es/raven. */
const RAVEN = "/raven";

/** The page shown: from the address (#home, #es, #es/raven, #settings). */
function currentView(settings: Settings): View {
  const hash = location.hash.slice(1).replace(RAVEN, "");
  const mine = learningCodes(settings);
  if (hash === "settings" || hash === "home") return hash;
  // A page of the phone app (src/app/start.ts), which also has the words looked up often.
  if (hash === "cards" && document.getElementById("cards-view")) return hash;
  if (isLangCode(hash) && mine.includes(hash)) return hash;
  if (!settings.apiKey || !mine.length) return "settings";
  return "home";
}

function renderTabs(settings: Settings, view: View) {
  const tabs: HTMLAnchorElement[] = [];
  const h = make("a", t().page.tabHome, "tab");
  h.href = "#home";
  if (view === "home") h.setAttribute("aria-current", "page");
  tabs.push(h);
  for (const code of learningCodes(settings)) {
    const a = make("a", "", "tab");
    a.href = `#${code}`;
    a.lang = code;
    a.append(flag(code), LANGUAGES[code].name);
    if (view === code) a.setAttribute("aria-current", "page");
    tabs.push(a);
  }
  const s = make("a", t().page.settings, "tab");
  s.href = "#settings";
  if (view === "settings") s.setAttribute("aria-current", "page");
  tabs.push(s);
  $("tabs").replaceChildren(...tabs);
}

document.querySelector(".brand")!.prepend(drawing(faceSvg()));

const search = searchBox({ langs: $("find-langs"), form: $("find-form") as HTMLFormElement, input: $("find-word") as HTMLInputElement, result: $("find-result") }, "search");

async function renderHome(settings: Settings) {
  document.title = "WordRaven";
  const { name } = settings.profile;
  const mine = learningCodes(settings);
  const lookups = await getLookups();
  const reads = await getReads();
  const known = await getKnown();
  drawGoal(reads, settings.goal, mine);
  $("find").hidden = !mine.length;
  search.draw({
    settings,
    lookups,
    t: t(),
    long: true,
    conjugation: (cell, code, { lemma }) => void drawConjugation(cell, code, lemma, lookups, [...track(lookups, readingOf(reads), known).values()]),
  });
  const reading = readingOf(reads);
  const words = wordList(lookups, reading, known);
  // The page still works if the background script cannot answer.
  const status = await ask<SyncStatus>({ type: "syncStatus" }).catch(() => null);
  const shown = name || status?.firstName || "";

  $("greeting").textContent = t().hi(shown);

  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const week = lookups.filter((l) => l.at >= weekAgo && isLookup(l) && mine.some((c) => c === l.language));
  const first = week.filter((l) => l.hintsShown === 1).length;
  $("week-line").textContent = week.length ? t().week(week.length, first) : t().noWeek;
  const fresh = learnedSince(track(lookups, reading, known).values(), weekAgo).filter((i) => mine.some((c) => c === i.language));
  $("learned-line").textContent = fresh.length ? t().learnedThisWeek(fresh.length) : "";

  // The language used last comes first.
  const latest = (code: LangCode) =>
    [...lookups.filter((l) => l.language === code).map((l) => dayOf(l.at)), ...Object.values(reads).filter((d) => d.language === code).map((d) => d.day)].reduce((a, b) => (b > a ? b : a), "");
  const { sizes } = await ask<VocabularyReply>({ type: "vocabulary" });
  const drills = await getDrills();
  $("lang-cards").dataset.count = String(mine.length);
  $("lang-cards").replaceChildren(
    ...mine
      .map((code) => ({ code, day: latest(code) }))
      .sort((a, b) => b.day.localeCompare(a.day))
      .map(({ code }) => {
        const { level, title } = settings.languages[code]!;
        return ravenCard({ code, level, title, size: sizes[code]?.size ?? 0, earned: sizes[code]?.earned ?? 0 }, drills, t(), native);
      }),
  );
  if (!mine.length) $("lang-cards").append(make("p", t().noLanguages, "hint"));

  // The words that don't stick are only in the phone app (src/app/start.ts): Andreas wanted the front page short.
  const sticky = document.getElementById("sticky");
  if (!sticky) return;
  const groups = mine
    .map((code) => ({ code, words: stickyWords(words.filter((w) => w.language === code)) }))
    .filter((g) => g.words.length);
  sticky.replaceChildren(...groups.map((g) => stickyGroup(g.code, g.words, lookups, levelIn(settings, g.code), settings.languages[g.code]?.hints)));
  if (!groups.length) sticky.append(make("p", t().noSticky, "hint"));
}

/** Words read today, and the days in a row. */
function drawGoal(reads: ReadDays, goal: number, mine: LangCode[]) {
  const today = dayOf(new Date());
  const { count, streak } = goalProgress(reads, goal, today);
  const read = readPerLanguage(reads, today);
  const codes = (Object.keys(LANGUAGES) as LangCode[]).filter((c) => mine.includes(c) || read.get(c)?.total);
  $("goal-line").textContent = t().readToday(count, goal);
  $("goal-fill").style.width = `${Math.min(1, count / goal) * 100}%`;
  $("goal-fill").replaceChildren(...codes.flatMap((c) => (read.get(c)?.today ? part(c, read.get(c)!.today) : [])));
  $("read-table").hidden = !codes.length;
  $("read-rows").replaceChildren(
    ...codes.map((c) => {
      const { today: now, week, total } = read.get(c) ?? { today: 0, week: 0, total: 0 };
      const name = make("th");
      name.scope = "row";
      const word = make("span", LANGUAGES[c].name);
      word.lang = c;
      name.append(swatch(c), word);
      const tr = make("tr");
      tr.append(name, ...[now, week, total].map((n) => make("td", n.toLocaleString(native))));
      return tr;
    }),
  );
  $("goal-streak").textContent = `${streak ? "🔥 " : ""}${t().streak(streak, count >= goal)}`;
  drawDays(latestDays(reads, goal, today), codes, t(), native);
  // Don't undo what is being typed when something else redraws the page.
  if (!$<HTMLDetailsElement>("goal-change").open) ($("goal-form") as HTMLFormElement).goal.value = String(goal);
}
$("goal-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const goal = Math.round(Number(new FormData(ev.target as HTMLFormElement).get("goal")));
  if (!(goal >= 1)) return;
  await saveSettings({ goal });
  $<HTMLDetailsElement>("goal-change").open = false;
});

const FRONT = "front";

/** One language's words that don't stick: each opens to its saved hints, and all of
 *  them together make a deck of flashcards. */
function stickyGroup(code: LangCode, words: WordEntry[], lookups: LookupRecord[], level: string, chosen?: HintKind[]): HTMLElement {
  const lang = LANGUAGES[code];
  const group = make("div", "", "sticky-group");
  const head = make("div", "", "sticky-head");
  const name = make("h3", lang.name);
  name.lang = code;
  const cards = make("button", t().makeCards);
  const size = makeDeck(words, lookups, new Date()).length;
  cards.disabled = !size;
  if (!size) cards.title = t().noCards;
  cards.addEventListener("click", () => startCards(lang, makeDeck(words, lookups, new Date()), lookups, level, t(), native));
  head.append(flag(code), name, cards);
  const list = make("ul");
  list.append(...words.map((w) => stickyWord(code, w, lookups, { level, chosen, native, t: t(), place: FRONT })));
  group.append(head, list);
  return group;
}

function stickyWord(code: LangCode, w: WordEntry, lookups: LookupRecord[], settings: HintSettings): HTMLElement {
  const li = make("li");
  const line = make("div", "", "sticky-line");
  const { box, show } = wordHints(code, w, lookups, settings);
  box.classList.add("sticky-detail");
  const word = make("button", w.lemma, "forms");
  word.lang = code;
  const apply = (open: boolean) => {
    word.setAttribute("aria-expanded", String(open));
    show(open);
  };
  word.addEventListener("click", () => apply(!isShown(w, FRONT)));
  line.append(word, sayButton(code, w.lemma), make("span", t().times(w.lookups), "hint"));
  li.append(line, box);
  apply(isShown(w, FRONT));
  return li;
}

const nameBox = ($("profile-form") as HTMLFormElement).elements.namedItem("name") as HTMLInputElement;
$("profile-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const name = nameBox.value.trim();
  nameBox.value = nameBox.defaultValue = name;
  await saveSettings({ profile: { name } });
  $("profile-saved").textContent = t().saved;
});
nameBox.addEventListener("input", () => ($("profile-saved").textContent = ""));

/** The user's level in a language, B1 until they choose. */
const levelIn = (settings: Settings, code: LangCode) => settings.languages[code]?.level ?? "B1";

/** The choice of level on a language's page; saved at once. */
function drawLevel(code: LangCode, level: string) {
  const ui = uiOf(code).level;
  const select = $<HTMLSelectElement>("lang-level");
  // Only rebuilt for other texts: a redraw must not close an open menu.
  const shown = `${code}-${textCode(code)}`;
  if (select.dataset.shown !== shown) {
    select.dataset.shown = shown;
    select.replaceChildren(...LEVELS.map((l) => new Option(`${l} · ${ui.names[l]}`, l)));
    $("lang-level-label").textContent = ui.label;
    $("lang-level-note").textContent = select.title = ui.note;
    select.onchange = async () => {
      const { languages } = await getSettings();
      await saveSettings({ languages: { ...languages, [code]: { ...languages[code], level: select.value } } });
    };
  }
  select.value = level;
}

/** The vocabulary of a language, and how many items its raven has. */
async function vocabularyIn(code: LangCode) {
  const none = { read: 0, size: 0, learned: 0 };
  return (await ask<VocabularyReply>({ type: "vocabulary" })).sizes[code] ?? { ...none, more: none, earned: 0 };
}

async function renderRaven(code: LangCode) {
  $("raven-view").lang = textCode(code);
  document.title = `WordRaven: ${LANGUAGES[code].name}`;
  const { earned, size } = await vocabularyIn(code);
  await drawRavenPage(code, earned, size);
}

/** One language's page, in that language: for a beginner in their main language (uiOf). */
async function renderLanguage(code: LangCode, level: string) {
  drawLevel(code, level);
  const lang = LANGUAGES[code];
  const ui = uiOf(lang.code);
  const lookups = (await getLookups()).filter((l) => l.language === code);
  const view = $("lang-view");
  view.lang = textCode(code);
  document.title = `WordRaven: ${lang.name}`;
  $("lang-title").replaceChildren(flag(code), ` ${lang.name}`);
  $("lang-title").lang = code;
  const vocabulary = await vocabularyIn(code);
  const drills = await getDrills();
  drawRaven({ code, size: vocabulary.size, earned: vocabulary.earned, title: (await getSettings()).languages[code]?.title }, drills);
  drawParts(code, await drawStories(code, level), (await getLangParts())[code]);

  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const week = lookups.filter((l) => l.at >= weekAgo && isLookup(l));
  $("week-title").textContent = ui.thisWeek;
  $("week-text").textContent = ui.weekSummary(week.length, week.filter((l) => l.hintsShown === 1).length);

  const reads = await getReads();
  const reading = readingOf(reads);
  const known = await getKnown();
  const items = [...track(lookups, reading, known).values()];
  $("learned-text").textContent = ui.learnedThisWeek(vocabulary.more.learned);
  drawVocabulary(code, vocabulary);
  drawGrowth(code, vocabulary.read > 0);

  const words = wordList(lookups, reading, known);
  const learning = words.filter((w) => w.status !== "known");
  const learned = words.filter((w) => w.status === "known");
  const verbs = lookups.filter((l) => l.partOfSpeech === "verb").map((l) => l.lemma).reverse();
  drawGrid(code, verbs, drills, t());
  $("words-title").textContent = `${ui.learningWords}${learning.length ? ` (${learning.length})` : ""}`;
  $("words-none").textContent = !words.length ? ui.noLookups : learning.length ? "" : ui.noneLearning;
  const shown = drawFilter(code, learning, (await getWordFilter())[code]);
  const cards = $<HTMLButtonElement>("words-cards");
  // Old words come back in the whole round only: with a filter it has just the words shown.
  const round = () => makeDeck(shown, lookups, new Date(), Math.random, shown === learning ? words : []);
  const deck = round().length;
  cards.hidden = !learning.length && !deck;
  cards.disabled = !deck;
  cards.textContent = ui.cards.make(deck);
  cards.title = deck ? "" : ui.cards.none;
  cards.onclick = () => startCards(lang, round(), lookups, level, t(), native);
  const hints: HintSettings = { level, chosen: (await getSettings()).languages[code]?.hints, native, t: t() };
  drawWords($("words-learning"), code, shown, lookups, items, hints);
  $("known-section").hidden = !learned.length;
  $("known-title").textContent = `${ui.knownWords} (${learned.length})`;
  drawWords($("words-known"), code, learned, lookups, items, hints);
}

/** What a language's page is split into, so that there is less at once (Andreas asked for this):
 *  the stories; flashcards, words and conjugation; and the vocabulary with this week. */
const PARTS = ["read", "practice", "progress"] as const;

/** Shows the part opened last, or the first one. A language without stories has no reading part. */
function drawParts(code: LangCode, stories: boolean, last: string | undefined) {
  const names = uiOf(code).parts;
  const parts = PARTS.filter((p) => stories || p !== "read");
  const box = $("lang-parts");
  const show = (now: (typeof PARTS)[number]) => {
    for (const p of PARTS) $(`part-${p}`).hidden = p !== now;
    for (const b of box.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.part === now));
  };
  // The buttons stay the same ones, so the keyboard keeps its place.
  const texts = `${code}-${textCode(code)}-${parts.length}`;
  if (box.dataset.shown !== texts) {
    box.dataset.shown = texts;
    box.setAttribute("aria-label", LANGUAGES[code].name);
    box.replaceChildren(
      ...parts.map((p) => {
        const b = make("button", names[p]);
        b.type = "button";
        b.dataset.part = p;
        b.addEventListener("click", () => {
          show(p);
          void setLangPart(code, p);
        });
        return b;
      }),
    );
  }
  show(parts.find((p) => p === last) ?? parts[0]!);
}

/** The buttons that filter the words being learned by their points. Returns the words to
 *  show: all of them when the chosen step has no words left. */
function drawFilter(code: LangCode, words: WordEntry[], chosen: number | undefined): WordEntry[] {
  const ui = uiOf(code).filter;
  const box = $("words-filter");
  // The buttons stay the same ones, so the keyboard keeps its place.
  const texts = `${code}-${textCode(code)}`;
  if (box.dataset.shown !== texts) {
    box.dataset.shown = texts;
    box.setAttribute("aria-label", ui.points);
    const button = (step: number | null) => {
      const b = make("button");
      b.type = "button";
      b.append(make("span", step === null ? ui.all : STEPS[step]), " ", make("span", "", "count"));
      b.addEventListener("click", () => void setWordFilter(code, step));
      return b;
    };
    box.replaceChildren(button(null), ...STEPS.map((_, step) => button(step)));
  }
  const steps = STEPS.map((_, step) => words.filter((w) => stepOf(w.points) === step));
  const step = chosen !== undefined && steps[chosen]?.length ? chosen : null;
  box.hidden = !words.length;
  box.querySelectorAll("button").forEach((b, i) => {
    const count = i ? steps[i - 1]!.length : words.length;
    b.querySelector(".count")!.textContent = String(count);
    b.setAttribute("aria-pressed", String(step === null ? i === 0 : i === step + 1));
    b.disabled = !count;
  });
  const shown = step === null ? words : steps[step]!;
  $("words-shown").textContent = words.length ? ui.shown(shown.length, step === null ? null : STEPS[step]!) : "";
  return shown;
}

/** Words and groups that are open; kept while the page redraws. All start closed. */
const openWords = new Set<string>();
const openGroups = new Set<string>();

/** A button that opens and closes rows, remembered in `set` under `key`. */
function opener(text: string, isOpen: boolean, set: Set<string>, key: string, show: (open: boolean) => void) {
  const button = make("button", text, "forms");
  const apply = (open: boolean) => {
    button.setAttribute("aria-expanded", String(open));
    show(open);
  };
  apply(isOpen);
  button.addEventListener("click", () => {
    if (!set.delete(key)) set.add(key);
    apply(button.getAttribute("aria-expanded") !== "true");
  });
  return button;
}

/** A word table with a part per word type. */
function drawWords(table: HTMLElement, code: LangCode, words: WordEntry[], lookups: LookupRecord[], items: Item[], hints: HintSettings) {
  const ui = uiOf(code);
  table.hidden = !words.length;
  const c = ui.columns;
  const head = make("thead");
  const headRow = make("tr");
  headRow.append(...[c.word, c.lookups, c.status].map((t) => make("th", t)));
  head.append(headRow);
  table.replaceChildren(
    head,
    ...groupWords(words).flatMap(({ group, words: own }) => {
      const key = `${table.id}:${code}:${group}`;
      const body = make("tbody");
      body.append(...own.flatMap((w) => wordRows(code, w, lookups, items, hints)));
      const title = make("th", "", "group");
      title.colSpan = 3;
      title.scope = "rowgroup";
      title.append(
        opener(`${ui.groups[group]} (${own.length})`, openGroups.has(key), openGroups, key, (open) => {
          body.hidden = !open;
        }),
      );
      const titleRow = make("tr");
      titleRow.append(title);
      const titleBody = make("tbody");
      titleBody.append(titleRow);
      return [titleBody, body];
    }),
  );
}

/** Forms named next to a verb before the rest become "…". */
const MAX_FORMS = 4;

/** A word's row. It opens to show its hints one by one; a verb also the forms met and its conjugation. */
function wordRows(code: LangCode, w: WordEntry, lookups: LookupRecord[], items: Item[], settings: HintSettings): HTMLTableRowElement[] {
  const lang = LANGUAGES[code];
  const word = make("td");
  word.lang = code;
  const { box, show } = wordHints(code, w, lookups, settings);
  const hintCell = make("td");
  hintCell.colSpan = 3;
  hintCell.append(box);
  const hintRow = make("tr", "", "form");
  hintRow.append(hintCell);
  const more: HTMLTableRowElement[] = [hintRow];
  const key = `${w.language}:${w.lemma}:${w.partOfSpeech}`;
  if (w.partOfSpeech === "verb") {
    const forms = w.items.map((i) => i.forms[0]!);
    if (forms.length > 1) more.push(...w.items.map((i) => formRow(code, i, uiOf(lang.code).status)));
    const cell = make("td", "", "conj");
    cell.lang = code;
    cell.colSpan = 3;
    const conjRow = make("tr", "", "form");
    conjRow.append(cell);
    more.push(conjRow);
    let drawn = false;
    word.append(
      opener(w.lemma, openWords.has(key), openWords, key, (open) => {
        for (const row of more) row.hidden = !open;
        show(open);
        if (open && !drawn) {
          drawn = true;
          void drawConjugation(cell, code, w.lemma, lookups, items);
        }
      }),
    );
    if (forms.some((f) => f !== w.lemma)) {
      const shown = forms.slice(0, MAX_FORMS).join(", ") + (forms.length > MAX_FORMS ? "…" : "");
      word.append(make("span", ` (${shown})`, "hint"));
    }
  } else {
    word.append(
      opener(w.lemma, openWords.has(key), openWords, key, (open) => {
        hintRow.hidden = !open;
        show(open);
      }),
    );
    // The group already says "noun": only its gender is left to say.
    const detail =
      w.partOfSpeech === "noun"
        ? w.gender && genderName(lang, w.gender)
        : groupWords([w])[0]!.group === "other"
          ? typeName(lang, w.partOfSpeech, null)
          : null;
    if (detail) {
      const note = make("span", ` ${detail}`, "hint");
      note.lang = textCode(code);
      word.append(note);
    }
  }
  word.append(" ", sayButton(code, w.lemma));
  const tr = make("tr");
  tr.append(
    word,
    make("td", String(w.lookups), "num"),
    statusCell(uiOf(lang.code).status[w.status], w.points),
  );
  return [tr, ...more];
}

/** Conjugations already fetched, and the tab open in each; by language and verb. */
const verbTables = new Map<string, Record<string, string[]>>();
const tableSources = new Map<string, Source>();
const verbTabs = new Map<string, Mood>();

/** All tenses of a verb, with the forms the user has met marked: green when known.
 *  Costs nothing, unless the user presses the button for a verb that has to come
 *  from Claude. */
async function drawConjugation(cell: HTMLElement, code: LangCode, lemma: string, lookups: LookupRecord[], items: Item[]) {
  const lang = LANGUAGES[code];
  const key = `${code}:${lemma}`;
  const met = lookups.filter((l) => l.lemma === lemma && l.partOfSpeech === "verb" && l.verb);
  const latest = met.at(-1) ?? null;
  const known = new Set(items.filter((i) => i.known).map((i) => i.key));
  const places = new Map(met.map((l) => [`${l.verb!.form}:${personIndex(l.verb)}`, known.has(itemKey(l))]));
  const seen: SeenForms = {
    tense: (form) => met.some((l) => l.verb!.form === form),
    line: (form, person) => {
      const isKnown = places.get(`${form}:${person}`);
      return isKnown === undefined ? "" : isKnown ? "me known" : "me";
    },
  };
  const draw = async (full: Record<string, string[]>) => {
    const drills = await getDrills();
    const tab = verbTabs.get(key) ?? moodOf(lang, latest?.verb?.form);
    const onTab = (m: Mood) => {
      verbTabs.set(key, m);
      void draw(full);
    };
    const wheel = canDrill(code, lemma) ? [wheelWithPick(lang, lemma, drills, (tense) => void openVerb(code, lemma, tense, t()))] : [];
    cell.replaceChildren(...wheel, ...allTenses({ lang, lemma, full, drills, native }, tab, onTab, seen), make("p", tableSources.get(key) === "list" ? t().tableSource : t().source[tableSources.get(key) ?? "saved"], "source"));
  };
  const load = async (freeOnly: boolean) => {
    cell.replaceChildren(make("p", uiOf(lang.code).loading, "hint"));
    const reply = await ask<ConjugationReply>({
      type: "conjugation",
      language: code,
      lemma,
      word: latest?.formSeen ?? "",
      seen: latest?.verb ?? null,
      url: location.href,
      freeOnly,
    }).catch((err): ConjugationReply => ({ ok: false, error: "failed", message: String(err) }));
    if (reply.ok) {
      const full = fullTable(lang, reply.table);
      verbTables.set(key, full);
      tableSources.set(key, reply.source);
      await draw(full);
      return;
    }
    const button = make("button", uiOf(lang.code).getConjugation.button);
    button.addEventListener("click", () => void load(false));
    const free = reply.error === "not_free";
    cell.replaceChildren(make("p", free ? uiOf(lang.code).getConjugation.note : errorText(t(), reply), "hint"), button);
  };
  const have = verbTables.get(key);
  if (have) await draw(have);
  else await load(true);
}

/** "learning 7/10", with a bar that is empty below zero. */
function statusCell(status: string, points: number): HTMLTableCellElement {
  const td = make("td");
  const bar = make("div", "", "strength");
  const fill = make("div");
  fill.style.width = `${(Math.max(0, points) / MAX_POINTS) * 100}%`;
  bar.append(fill);
  td.append(`${status} `, make("span", `${Math.round(points)}/${MAX_POINTS}`.replace("-", "−"), "hint"), bar);
  return td;
}

function formRow(code: LangCode, item: Item, status: Record<WordStatus, string>): HTMLTableRowElement {
  const tr = make("tr", "", "form");
  const name = make("td", item.forms[0]);
  name.colSpan = 2;
  name.append(" ", sayButton(code, item.forms[0]!));
  tr.append(name, statusCell(status[statusOf([item])], item.points));
  return tr;
}

/** The sites WordRaven is turned on for, each with a button to turn it off. */
async function renderSites() {
  const { origins = [] } = await ext.permissions.getAll();
  const list = $("site-list");
  const pages = pageOrigins(origins);
  if (!pages.length) {
    list.replaceChildren(make("li", t().noSites, "hint"));
    return;
  }
  list.replaceChildren(
    ...pages.map((origin) => {
      const li = make("li");
      // Patterns granted through Chrome's own menu are shown as they are.
      const off = make("button", t().turnOff);
      off.addEventListener("click", () => void ext.permissions.remove({ origins: [origin] }));
      li.append(make("span", siteOfPattern(origin) ?? origin), off);
      return li;
    }),
  );
}

/** Hints flagged in the popup, newest first, each with a Delete button. */
async function renderFlags() {
  const flags = (await getFlags()).slice().reverse();
  const list = $("flag-list");
  ($("flags-export") as HTMLButtonElement).disabled = !flags.length;
  ($("flags-clear") as HTMLButtonElement).disabled = !flags.length;
  if (!flags.length) {
    list.replaceChildren(make("li", t().noFlags, "hint"));
    return;
  }
  list.replaceChildren(
    ...flags.map((f) => {
      const li = make("li");
      const head = make("div", "", "flag-head");
      const del = make("button", t().delete);
      del.addEventListener("click", () => void deleteFlags([f.id]));
      const lang = isLangCode(f.request.language) ? LANGUAGES[f.request.language] : null;
      head.append(
        make("strong", f.request.word),
        make("span", f.reasons.map((r) => t().reasons[r]).join(", "), "flag-reasons"),
        make("span", `${languageName(native, f.request.language)} · ${new Date(f.at).toLocaleDateString(native)} · ${f.model.replace("claude-", "")}`, "hint"),
        del,
      );
      li.append(head);
      if (f.note) li.append(make("p", f.note, "flag-note"));
      if (f.request.sentence) {
        const sentence = make("p", f.request.sentence, "flag-sentence");
        sentence.lang = f.request.language;
        li.append(sentence);
      }
      const grammar = make("p", lang ? grammarLine(lang, f.result) : f.result.lemma, "hint");
      const hints = make("ol", "", "flag-hints");
      grammar.lang = hints.lang = f.request.language;
      for (const h of [[f.result.easy, f.result.hint1].filter(Boolean).join(" — "), f.result.gloss ?? "", f.result.hint2.join(", "), f.result.hint3].filter(Boolean)) hints.append(make("li", h));
      li.append(grammar, hints);
      return li;
    }),
  );
}

$("flags-export").addEventListener("click", async () => {
  const data = JSON.stringify(toTestCases(await getFlags()), null, 2);
  const a = make("a");
  a.href = URL.createObjectURL(new Blob([data + "\n"], { type: "application/json" }));
  a.download = `${t().downloadName}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$("flags-clear").addEventListener("click", () => {
  if (confirm(t().confirmClear)) void deleteFlags();
});

// Account and sync. Sign-in runs in the background script; this page only asks.
function accountMessage(text: string) {
  $("account-msg").textContent = text;
}

async function accountAction(msg: Message, done?: string): Promise<boolean> {
  accountMessage("");
  const reply = await ask<AccountReply>(msg);
  if (!reply.ok) {
    accountMessage(translated(t(), reply.message));
    return false;
  }
  if (done) accountMessage(done);
  await renderAccount();
  return true;
}

function ago(iso: string): string {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return t().justNow;
  if (min < 60) return t().minutesAgo(min);
  return new Date(iso).toLocaleString(native);
}

async function renderAccount() {
  const s = await ask<SyncStatus>({ type: "syncStatus" });
  $("account-off").hidden = s.configured;
  $("account-out").hidden = !s.configured || Boolean(s.email);
  $("account-in").hidden = !s.email;
  if (!s.email) return;
  $("account-email").textContent = s.email;
  const parts = [s.lastSync ? t().lastSynced(ago(s.lastSync)) : t().notSynced];
  if (s.pending) parts.push(t().pending(s.pending));
  if (s.lastError) parts.push(t().syncFailed(translated(t(), s.lastError)));
  $("sync-line").textContent = parts.join(" ");
}

$("google-sign-in").addEventListener("click", async () => {
  const button = $<HTMLButtonElement>("google-sign-in");
  button.disabled = true;
  accountMessage(t().googleOpens);
  await accountAction({ type: "signInGoogle" }, t().signedIn);
  button.disabled = false;
});
$("sync-now").addEventListener("click", () => void accountAction({ type: "syncNow" }));
$("sign-out").addEventListener("click", () => void accountAction({ type: "signOut" }, t().signedOut));
$("delete-account").addEventListener("click", () => {
  if (!confirm(t().confirmDelete)) return;
  void accountAction({ type: "deleteAccount" }, t().accountDeleted);
});

const HINT_PLACES = Array.from({ length: HINTS_MAX }, (_, i) => i + 1);

/** The hints and summaries chosen in the form, by language; read when it is saved. */
const chosenHints = new Map<LangCode, { hints: HintKind[]; summary: SummaryKind }>();

/** A language in the settings: whether it is learned, the level, and a menu for each hint. */
function languageRow(settings: Settings, code: LangCode): HTMLElement {
  const table = t().hintTable;
  const row = make("div", "", "lang-row");
  row.dataset.code = code;
  const label = make("label");
  const box = make("input");
  box.type = "checkbox";
  box.name = `lang-${code}`;
  box.checked = Boolean(settings.languages[code]);
  label.append(box, flag(code), LANGUAGES[code].name);
  label.lang = code;
  // The hints of a language that is not being learned would only take up room.
  const learned = () => row.classList.toggle("is-learned", box.checked);
  box.addEventListener("change", learned);
  learned();
  const level = make("select", "", "lang-level");
  level.name = `level-${code}`;
  level.setAttribute("aria-label", t().levelIn(languageName(native, code)));
  for (const l of LEVELS) level.append(new Option(`${l} · ${t().levels[l]}`, l));
  level.value = levelIn(settings, code);

  let hints = cleanHints(settings.languages[code]?.hints, level.value);
  const name = (k: HintKind) => (k === "gloss" ? t().glossHint : table[k]);
  const menus = HINT_PLACES.map((n) => {
    const place = make("label", "", "lang-hint");
    const menu = make("select");
    menu.setAttribute("aria-label", table.of(n, languageName(native, code)));
    menu.addEventListener("change", () => {
      const next: (HintKind | undefined)[] = HINT_PLACES.map((_, i) => hints[i]);
      const picked = (menu.value || undefined) as HintKind | undefined;
      // A hint that is somewhere else already changes places with this one.
      const other = picked ? next.indexOf(picked) : -1;
      if (other >= 0) next[other] = next[n - 1];
      next[n - 1] = picked;
      const kept = next.filter((k) => k !== undefined);
      if (kept.length) hints = kept; // one hint has to stay
      draw();
    });
    place.append(make("span", table.hint(n)), menu);
    return { place, menu };
  });
  let summary = summaryKind(level.value, settings.languages[code]?.summary);
  const { summaryMenu } = t();
  const sumPlace = make("label", "", "lang-hint");
  const sumMenu = make("select", "", "lang-summary");
  sumMenu.setAttribute("aria-label", summaryMenu.of(languageName(native, code)));
  sumMenu.append(...SUMMARY_KINDS.map((k) => new Option(summaryMenu[k], k)));
  sumMenu.addEventListener("change", () => {
    summary = summaryKind(level.value, sumMenu.value);
    draw();
  });
  sumPlace.append(make("span", summaryMenu.label), sumMenu);
  const reset = make("button", "", "link lang-reset");
  reset.type = "button";
  reset.addEventListener("click", () => {
    hints = usualHints(level.value);
    summary = usualSummary(level.value);
    draw();
    menus[0]!.menu.focus();
  });
  const draw = () => {
    chosenHints.set(code, { hints, summary });
    sumMenu.value = summary;
    menus.forEach(({ menu }, i) => {
      menu.replaceChildren(new Option(table.off, ""), ...kindsAt(level.value).map((k) => new Option(name(k), k)));
      menu.value = hints[i] ?? "";
      menu.classList.toggle("off", !hints[i]);
    });
    reset.textContent = table.reset(level.value);
    reset.hidden = isUsual(hints, level.value) && summary === usualSummary(level.value);
  };
  let before = level.value;
  level.addEventListener("change", () => {
    // What was never changed goes with the level.
    if (summary === usualSummary(before)) summary = usualSummary(level.value);
    hints = isUsual(hints, before) ? usualHints(level.value) : cleanHints(hints, level.value);
    before = level.value;
    draw();
  });
  draw();
  row.append(label, level, ...menus.map((m) => m.place), sumPlace, reset, make("span", t().isMain, "hint main"));
  return row;
}

async function renderSettings(settings: Settings) {
  document.title = `WordRaven: ${t().page.settings.toLowerCase()}`;
  const spent = await getSpent();
  $("spent").textContent = t().spent(usd(spent), usd(settings.limitUsd));
  const frac = settings.limitUsd > 0 ? Math.min(1, spent / settings.limitUsd) : 1;
  const fill = $("bar-fill");
  fill.style.width = `${frac * 100}%`;
  fill.classList.toggle("warn", frac >= WARN_FRACTION);

  const head = make("div", "", "lang-row lang-cols");
  head.append(make("span"), make("span"), ...HINT_PLACES.map((n) => make("span", t().hintTable.hint(n), "hint")), make("span", t().summaryMenu.label, "hint"));
  $("language-rows").replaceChildren(head, ...LANGUAGE_CODES.map((code) => languageRow(settings, code)));

  const main = $<HTMLSelectElement>("native");
  main.replaceChildren(...NATIVE_CODES.map((c) => new Option(NATIVES[c].name, c)));
  main.value = settings.native;
  // The main language cannot be learned at the same time.
  main.onchange = () => {
    for (const row of document.querySelectorAll<HTMLElement>("#language-rows [data-code]")) {
      const isMain = row.dataset.code === main.value;
      row.classList.toggle("is-main", isMain);
      for (const f of row.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")) f.disabled = isMain;
    }
  };
  main.onchange(new Event("change"));

  // Don't undo what is being typed when something else redraws the page.
  if (nameBox.value === nameBox.defaultValue) nameBox.value = nameBox.defaultValue = settings.profile.name;
  // Without a name, the one of the account is used.
  nameBox.placeholder = (await ask<SyncStatus>({ type: "syncStatus" }).catch(() => null))?.firstName ?? "";

  const form = $("settings-form") as HTMLFormElement;
  (form.elements.namedItem("apiKey") as HTMLInputElement).value = settings.apiKey;
  (form.elements.namedItem("model") as HTMLSelectElement).value = settings.model;
  (form.elements.namedItem("limitUsd") as HTMLInputElement).value = String(settings.limitUsd);
  await renderSites();
  await renderFlags();
  await renderAccount();
}

async function render() {
  const settings = await getSettings();
  native = settings.native;
  document.documentElement.lang = native;
  fillPage(document, t());
  const view = currentView(settings);
  renderTabs(settings, view);
  $("home-view").hidden = view !== "home";
  const raven = isLangCode(view) && location.hash.endsWith(RAVEN);
  $("raven-view").hidden = !raven;
  $("lang-view").hidden = !isLangCode(view) || raven;
  $("settings-view").hidden = view !== "settings";
  if (view === "settings") await renderSettings(settings);
  else if (view === "home" || view === "cards") await renderHome(settings);
  else if (raven) await renderRaven(view);
  else await renderLanguage(view, levelIn(settings, view));
}

$("settings-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const data = new FormData(ev.target as HTMLFormElement);
  const limit = Number(data.get("limitUsd"));
  const chosen = data.get("native");
  const main: NativeCode = isNativeCode(chosen) ? chosen : native;
  const before = await getSettings();
  const languages: Settings["languages"] = {};
  for (const code of LANGUAGE_CODES) {
    // Its boxes are off: what was set for it is kept for later.
    if (code === main) {
      if (before.languages[code]) languages[code] = before.languages[code];
    } else if (data.get(`lang-${code}`)) {
      const level = String(data.get(`level-${code}`) ?? "B1");
      const { hints, summary } = chosenHints.get(code)!;
      languages[code] = {
        level,
        ...(isUsual(hints, level) ? {} : { hints }),
        ...(summary === usualSummary(level) ? {} : { summary }),
        ...(before.languages[code]?.title ? { title: before.languages[code].title } : {}),
      };
    }
  }
  await saveSettings({
    apiKey: String(data.get("apiKey") ?? "").trim(),
    model: data.get("model") as Settings["model"],
    languages,
    native: main,
    limitUsd: Number.isFinite(limit) && limit >= 0 ? limit : 10,
  });
  await render(); // the page may have a new language
  $("saved").textContent = t().saved;
});

window.addEventListener("hashchange", (ev) => {
  // Between a language and its raven, which is at the top of both pages.
  if (location.hash.endsWith(RAVEN) || ev.oldURL.endsWith(RAVEN)) window.scrollTo(0, 0);
  void render();
});
// Re-draw when lookups or spending change, but not while the settings form is
// being edited (that would undo unsaved changes).
ext.storage.onChanged.addListener((changes) => {
  if ($("settings-view").hidden) void render();
  else {
    void Promise.all([getSpent(), getSettings()]).then(
      ([s, { limitUsd }]) => ($("spent").textContent = t().spent(usd(s), usd(limitUsd))),
    );
    if (changes.flags) void renderFlags();
    if (changes.syncState || changes.dirty || changes.syncSession) void renderAccount();
  }
});
ext.permissions.onAdded.addListener(() => void renderSites());
ext.permissions.onRemoved.addListener(() => void renderSites());
void render();
