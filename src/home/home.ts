// Home page. The user's own page (#home, in English) has their avatar and a card
// per language. A flag button per language opens that language's page, written in
// that language: this week's numbers and the word list. Settings (spending,
// sites, languages and levels, API key) are shared and in English.
import { ext } from "../shared/ext.ts";
import { WARN_FRACTION } from "../shared/budget.ts";
import {
  deleteFlags,
  getFlags,
  getKnown,
  getLookups,
  getSettings,
  getSpent,
  saveSettings,
  type Settings,
} from "../shared/storage.ts";
import { FLAG_REASON_NAMES, toTestCases } from "../shared/flags.ts";
import { errorText, type AccountReply, type ConjugationReply, type Request as Message } from "../shared/messages.ts";
import type { LookupRecord } from "../shared/types.ts";
import { fullTable, moodOf, personIndex } from "../shared/conjugate.ts";
import { allTenses, type SeenForms } from "../conjugation-view.ts";
import { hintsOf, makeDeck, savedFor } from "../shared/cards.ts";
import { atLevel } from "../shared/quiz.ts";
import { hintBlock, startCards } from "./cards.ts";
import { $, ask, make } from "./dom.ts";
import type { SyncStatus } from "../sync/client.ts";
import {
  groupWords,
  isLookup,
  learnedSince,
  statusOf,
  stickyWords,
  vocabularySize,
  wordList,
  type WordEntry,
  type WordStatus,
} from "../shared/words.ts";
import { itemKey, progress, track, type Item } from "../shared/strength.ts";
import {
  AVATAR_NAMES,
  AVATARS,
  avatarSvg,
  isAvatarId,
  itemsFor,
  nextItem,
  type AvatarId,
} from "../shared/avatar.ts";
import { pageOrigins, siteOfPattern } from "../shared/sites.ts";
import {
  grammarLine,
  isLangCode,
  LANGUAGE_CODES,
  LANGUAGES,
  LEVEL_NAMES,
  LEVELS,
  typeName,
  type LangCode,
  type Mood,
} from "../shared/languages.ts";

const usd = (n: number) => `$${n.toFixed(2)}`;

/** Small flag drawn as SVG (Windows does not draw flag emoji). */
function flag(code: LangCode): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 3 2");
  svg.setAttribute("class", "flag");
  svg.setAttribute("aria-hidden", "true");
  const rect = (x: number, y: number, w: number, h: number, fill: string) => {
    const r = document.createElementNS(NS, "rect");
    for (const [k, v] of Object.entries({ x, y, width: w, height: h, fill })) r.setAttribute(k, String(v));
    svg.append(r);
  };
  if (code === "es") {
    rect(0, 0, 3, 2, "#AA151B");
    rect(0, 0.5, 3, 1, "#F1BF00");
  } else {
    rect(0, 0, 1, 2, "#0055A4");
    rect(1, 0, 1, 2, "#FFFFFF");
    rect(2, 0, 1, 2, "#EF4135");
  }
  return svg;
}

type View = LangCode | "home" | "settings";

/** The page shown: from the address (#home, #es, #fr, #settings). */
function currentView(settings: Settings): View {
  const hash = location.hash.slice(1);
  const mine = LANGUAGE_CODES.filter((c) => settings.languages[c]);
  if (hash === "settings" || hash === "home") return hash;
  if (isLangCode(hash) && mine.includes(hash)) return hash;
  if (!settings.apiKey || !mine.length) return "settings";
  return "home";
}

function renderTabs(settings: Settings, view: View) {
  const tabs: HTMLAnchorElement[] = [];
  const h = make("a", "Home", "tab");
  h.href = "#home";
  if (view === "home") h.setAttribute("aria-current", "page");
  tabs.push(h);
  for (const code of LANGUAGE_CODES.filter((c) => settings.languages[c])) {
    const a = make("a", "", "tab");
    a.href = `#${code}`;
    a.lang = code;
    a.append(flag(code), LANGUAGES[code].name);
    if (view === code) a.setAttribute("aria-current", "page");
    tabs.push(a);
  }
  const s = make("a", "Settings", "tab");
  s.href = "#settings";
  if (view === "settings") s.setAttribute("aria-current", "page");
  tabs.push(s);
  $("tabs").replaceChildren(...tabs);
}

/** Our own drawing (never page text) as an element. */
function drawAvatar(id: AvatarId, earned: number, title = ""): Element {
  const doc = new DOMParser().parseFromString(avatarSvg(id, earned, title), "image/svg+xml");
  return document.importNode(doc.documentElement, true);
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listOf = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

async function renderHome(settings: Settings) {
  document.title = "Ainos";
  const { name, avatar } = settings.profile;
  const mine = LANGUAGE_CODES.filter((c) => settings.languages[c]);
  const lookups = await getLookups();
  const known = await getKnown();
  const words = wordList(lookups);
  const { items: tracked, learned, earned } = progress(lookups);
  // The page still works if the background script cannot answer.
  const status = await ask<SyncStatus>({ type: "syncStatus" }).catch(() => null);
  const shown = name || status?.firstName || "";

  $("greeting").textContent = shown ? `Hi, ${shown}` : "Hi";
  const animal = AVATAR_NAMES[avatar].toLowerCase();
  const items = itemsFor(earned);
  $("avatar").replaceChildren(drawAvatar(avatar, earned, `Your avatar: ${animal}${items.length ? ` with ${listOf(items)}` : ""}`));
  const next = nextItem(earned);
  $("outfit").textContent =
    `${plural(learned, "word")} learned with Ainos. ` +
    (next ? `At ${next.words}, your ${animal} gets ${next.item}.` : `Your ${animal} has everything: ${listOf(items)}.`);

  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const week = lookups.filter((l) => l.at >= weekAgo && isLookup(l) && mine.some((c) => c === l.language));
  const first = week.filter((l) => l.hintsShown === 1).length;
  $("week-line").textContent = week.length
    ? `${plural(week.length, "lookup")} this week, ${first} solved with the first hint.`
    : "No lookups yet this week.";
  const fresh = learnedSince(tracked.values(), weekAgo).filter((i) => mine.some((c) => c === i.language));
  $("learned-line").textContent = fresh.length ? `${plural(fresh.length, "word")} learned this week.` : "";

  const form = $("profile-form") as HTMLFormElement;
  const nameBox = form.elements.namedItem("name") as HTMLInputElement;
  nameBox.placeholder = status?.firstName ?? "";
  // Don't undo what is being typed when lookups or sync redraw the page.
  if (!$<HTMLDetailsElement>("profile").open) {
    nameBox.value = name;
    $("avatar-choices").replaceChildren(
      ...AVATARS.map((id) => {
        const label = make("label", "", "choice");
        const radio = make("input");
        radio.type = "radio";
        radio.name = "avatar";
        radio.value = id;
        radio.checked = id === avatar;
        label.append(radio, drawAvatar(id, earned), AVATAR_NAMES[id]);
        return label;
      }),
    );
  }

  $("lang-cards").replaceChildren(
    ...mine.map((code) => {
      const own = words.filter((w) => w.language === code);
      const count = (s: string) => own.filter((w) => w.status === s).length;
      const card = make("a", "", "lang-card");
      card.href = `#${code}`;
      const head = make("p", "", "lang-head");
      const langName = make("span", LANGUAGES[code].name);
      langName.lang = code;
      head.append(flag(code), langName, make("span", settings.languages[code]!.level, "level"));
      card.append(head);
      const size = vocabularySize(tracked.values(), known, code);
      if (size) card.append(make("p", `You know ${plural(size, "word")}`));
      if (!own.length) {
        if (!size) card.append(make("p", "No words yet. Select one on a page you're reading.", "hint"));
        return card;
      }
      const bar = make("div", "", "bar");
      for (const s of ["known", "learning"] as const) {
        const part = make("div", "", s);
        part.style.width = `${(count(s) / own.length) * 100}%`;
        bar.append(part);
      }
      const last = make("p", "Last word: ", "hint");
      const latest = lookups.filter((l) => l.language === code).reduce((a, b) => (b.at > a.at ? b : a));
      const word = make("span", latest.lemma);
      word.lang = code;
      last.append(word);
      card.append(bar, make("p", `Looked up: ${count("known")} known, ${count("learning")} learning, ${count("new")} new`, "hint"), last);
      return card;
    }),
  );
  if (!mine.length) $("lang-cards").append(make("p", "No languages yet. Choose them in Settings.", "hint"));

  const groups = mine
    .map((code) => ({ code, words: stickyWords(words.filter((w) => w.language === code)) }))
    .filter((g) => g.words.length);
  $("sticky").replaceChildren(...groups.map((g) => stickyGroup(g.code, g.words, lookups, levelIn(settings, g.code))));
  if (!groups.length) $("sticky").append(make("p", "Words you look up three times or more show up here.", "hint"));
}

/** Words of the front page that are open, with the number of hints shown. */
const hintsOpen = new Map<string, number>();

/** One language's words that don't stick: each opens to its saved hints, and all of
 *  them together make a deck of flashcards. */
function stickyGroup(code: LangCode, words: WordEntry[], lookups: LookupRecord[], level: string): HTMLElement {
  const lang = LANGUAGES[code];
  const group = make("div", "", "sticky-group");
  const head = make("div", "", "sticky-head");
  const name = make("h3", lang.name);
  name.lang = code;
  const cards = make("button", "Make flashcards");
  const size = makeDeck(words, lookups, new Date()).length;
  cards.disabled = !size;
  if (!size) cards.title = "These words have no saved hints yet. Look one up again on a page.";
  cards.addEventListener("click", () => startCards(lang, makeDeck(words, lookups, new Date()), lookups, level));
  head.append(flag(code), name, cards);
  const list = make("ul");
  list.append(...words.map((w) => stickyWord(code, w, lookups, level)));
  group.append(head, list);
  return group;
}

function stickyWord(code: LangCode, w: WordEntry, lookups: LookupRecord[], level: string): HTMLElement {
  const lang = LANGUAGES[code];
  const key = `${code}:${w.lemma}:${w.partOfSpeech}`;
  const li = make("li");
  const line = make("div", "", "sticky-line");
  const word = make("button", w.lemma, "forms");
  word.lang = code;
  const detail = make("div", "", "sticky-detail");
  const saved = savedFor(w, lookups);
  const hints = saved ? hintsOf(atLevel(saved, lookups, level)) : [];
  const draw = () => {
    const shown = hintsOpen.get(key) ?? 0;
    word.setAttribute("aria-expanded", String(shown > 0));
    detail.hidden = !shown;
    if (!shown) return;
    if (!saved) {
      detail.replaceChildren(make("p", "No saved hints for this word. Look it up again on a page to save them.", "hint"));
      return;
    }
    const text = make("div");
    text.lang = code;
    text.append(...hints.slice(0, shown).map((h) => hintBlock(lang, h)));
    detail.replaceChildren(text);
    if (shown < hints.length) {
      const more = make("button", hints[shown]!.kind === "english" ? "Show English" : "Show synonyms");
      more.addEventListener("click", () => {
        hintsOpen.set(key, shown + 1);
        draw();
      });
      detail.append(more);
    }
  };
  word.addEventListener("click", () => {
    if (!hintsOpen.delete(key)) hintsOpen.set(key, 1);
    draw();
  });
  draw();
  line.append(word, make("span", `${w.lookups} times`, "hint"));
  li.append(line, detail);
  return li;
}

$("profile-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const data = new FormData(ev.target as HTMLFormElement);
  const avatar = data.get("avatar");
  await saveSettings({
    profile: { name: String(data.get("name") ?? "").trim(), avatar: isAvatarId(avatar) ? avatar : "fox" },
  });
  $("profile-saved").textContent = "Saved.";
});
$("profile").addEventListener("toggle", () => ($("profile-saved").textContent = ""));

/** One language's page, every word of it in that language. */
/** The user's level in a language, B1 until they choose. */
const levelIn = (settings: Settings, code: LangCode) => settings.languages[code]?.level ?? "B1";

/** The choice of level on a language's page; saved at once. */
function drawLevel(code: LangCode, level: string) {
  const ui = LANGUAGES[code].ui.level;
  const select = $<HTMLSelectElement>("lang-level");
  // Only rebuilt for another language: a redraw must not close an open menu.
  if (select.dataset.code !== code) {
    select.dataset.code = code;
    select.replaceChildren(...LEVELS.map((l) => new Option(`${l} · ${ui.names[l]}`, l)));
    $("lang-level-label").textContent = ui.label;
    $("lang-level-note").textContent = ui.note;
    select.onchange = async () => {
      const { languages } = await getSettings();
      await saveSettings({ languages: { ...languages, [code]: { level: select.value } } });
    };
  }
  select.value = level;
}

async function renderLanguage(code: LangCode, level: string) {
  drawLevel(code, level);
  const lang = LANGUAGES[code];
  const ui = lang.ui;
  const lookups = (await getLookups()).filter((l) => l.language === code);
  const view = $("lang-view");
  view.lang = code;
  document.title = `Ainos: ${lang.name}`;
  $("lang-title").replaceChildren(flag(code), ` ${lang.name}`);

  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const week = lookups.filter((l) => l.at >= weekAgo && isLookup(l));
  $("week-title").textContent = ui.thisWeek;
  $("week-text").textContent = ui.weekSummary(week.length, week.filter((l) => l.hintsShown === 1).length);

  const items = [...track(lookups).values()];
  $("learned-text").textContent = ui.learnedThisWeek(learnedSince(items, weekAgo).length);
  $("vocabulary-text").textContent = ui.vocabulary(vocabularySize(items, await getKnown(), code));

  const words = wordList(lookups);
  const learning = words.filter((w) => w.status !== "known");
  const learned = words.filter((w) => w.status === "known");
  $("words-title").textContent = `${ui.learningWords}${learning.length ? ` (${learning.length})` : ""}`;
  $("words-none").textContent = !words.length ? ui.noLookups : learning.length ? "" : ui.noneLearning;
  const cards = $<HTMLButtonElement>("words-cards");
  const size = makeDeck(learning, lookups, new Date()).length;
  cards.hidden = !learning.length;
  cards.disabled = !size;
  cards.textContent = ui.cards.make(size);
  cards.title = size ? "" : ui.cards.none;
  cards.onclick = () => startCards(lang, makeDeck(learning, lookups, new Date()), lookups, level);
  drawWords($("words-learning"), code, learning, lookups, items);
  $("known-section").hidden = !learned.length;
  $("known-title").textContent = `${ui.knownWords} (${learned.length})`;
  drawWords($("words-known"), code, learned, lookups, items);
}

/** Verbs that are open and groups that are closed; kept while the page redraws. */
const openWords = new Set<string>();
const closedGroups = new Set<string>();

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
function drawWords(table: HTMLElement, code: LangCode, words: WordEntry[], lookups: LookupRecord[], items: Item[]) {
  const ui = LANGUAGES[code].ui;
  table.hidden = !words.length;
  const c = ui.columns;
  const head = make("thead");
  const headRow = make("tr");
  headRow.append(...[c.word, c.lookups, c.hintsNeeded, c.status].map((t) => make("th", t)));
  head.append(headRow);
  table.replaceChildren(
    head,
    ...groupWords(words).flatMap(({ group, words: own }) => {
      const key = `${table.id}:${code}:${group}`;
      const body = make("tbody");
      body.append(...own.flatMap((w) => wordRows(code, w, lookups, items)));
      const title = make("th", "", "group");
      title.colSpan = 4;
      title.scope = "rowgroup";
      title.append(
        opener(`${ui.groups[group]} (${own.length})`, !closedGroups.has(key), closedGroups, key, (open) => {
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

/** A word's row. A verb opens to show the forms met and its conjugation. */
function wordRows(code: LangCode, w: WordEntry, lookups: LookupRecord[], items: Item[]): HTMLTableRowElement[] {
  const lang = LANGUAGES[code];
  const word = make("td");
  const more: HTMLTableRowElement[] = [];
  if (w.partOfSpeech === "verb") {
    const key = `${w.language}:${w.lemma}`;
    const forms = w.items.map((i) => i.forms[0]!);
    if (forms.length > 1) more.push(...w.items.map((i) => formRow(i, lang.ui.status)));
    const cell = make("td", "", "conj");
    cell.colSpan = 4;
    const conjRow = make("tr", "", "form");
    conjRow.append(cell);
    more.push(conjRow);
    let drawn = false;
    word.append(
      opener(w.lemma, openWords.has(key), openWords, key, (open) => {
        for (const row of more) row.hidden = !open;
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
    word.append(w.lemma);
    // The group already says "noun": only its gender is left to say.
    const detail =
      w.partOfSpeech === "noun"
        ? w.gender && lang.noun[w.gender].replace(/^\S+ /, "")
        : groupWords([w])[0]!.group === "other"
          ? typeName(lang, w.partOfSpeech, null)
          : null;
    if (detail) word.append(make("span", ` ${detail}`, "hint"));
  }
  const tr = make("tr");
  tr.append(
    word,
    make("td", String(w.lookups), "num"),
    make("td", w.depths.map((d) => d || "✓").join(" "), "num"),
    statusCell(lang.ui.status[w.status], w.strength),
  );
  return [tr, ...more];
}

/** Conjugations already fetched, and the tab open in each; by language and verb. */
const verbTables = new Map<string, Record<string, string[]>>();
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
  const draw = (full: Record<string, string[]>) => {
    const tab = verbTabs.get(key) ?? moodOf(lang, latest?.verb?.form);
    const onTab = (m: Mood) => {
      verbTabs.set(key, m);
      draw(full);
    };
    cell.replaceChildren(...allTenses({ lang, lemma, full }, tab, onTab, seen));
  };
  const load = async (freeOnly: boolean) => {
    cell.replaceChildren(make("p", lang.ui.loading, "hint"));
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
      draw(full);
      return;
    }
    const button = make("button", lang.ui.getConjugation.button);
    button.addEventListener("click", () => void load(false));
    const free = reply.error === "not_free";
    cell.replaceChildren(make("p", free ? lang.ui.getConjugation.note : errorText(reply), "hint"), button);
  };
  const have = verbTables.get(key);
  if (have) draw(have);
  else await load(true);
}

function statusCell(status: string, strength: number): HTMLTableCellElement {
  const td = make("td");
  const bar = make("div", "", "strength");
  const fill = make("div");
  fill.style.width = `${Math.round(strength)}%`;
  bar.append(fill);
  td.append(`${status} `, make("span", String(Math.round(strength)), "hint"), bar);
  return td;
}

function formRow(item: Item, status: Record<WordStatus, string>): HTMLTableRowElement {
  const tr = make("tr", "", "form");
  const name = make("td", item.forms[0]);
  name.colSpan = 3;
  tr.append(name, statusCell(status[statusOf([item])], item.strength));
  return tr;
}

/** The sites Ainos is turned on for, each with a button to turn it off. */
async function renderSites() {
  const { origins = [] } = await ext.permissions.getAll();
  const list = $("site-list");
  const pages = pageOrigins(origins);
  if (!pages.length) {
    list.replaceChildren(make("li", "No sites yet.", "hint"));
    return;
  }
  list.replaceChildren(
    ...pages.map((origin) => {
      const li = make("li");
      // Patterns granted through Chrome's own menu are shown as they are.
      const off = make("button", "Turn off");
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
    list.replaceChildren(make("li", "No flagged hints.", "hint"));
    return;
  }
  list.replaceChildren(
    ...flags.map((f) => {
      const li = make("li");
      const head = make("div", "", "flag-head");
      const del = make("button", "Delete");
      del.addEventListener("click", () => void deleteFlags([f.id]));
      const lang = isLangCode(f.request.language) ? LANGUAGES[f.request.language] : null;
      head.append(
        make("strong", f.request.word),
        make("span", f.reasons.map((r) => FLAG_REASON_NAMES[r]).join(", "), "flag-reasons"),
        make("span", `${lang?.englishName ?? f.request.language} · ${new Date(f.at).toLocaleDateString()} · ${f.model.replace("claude-", "")}`, "hint"),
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
      for (const h of [f.result.hint1, f.result.hint2.join(", "), f.result.hint3]) hints.append(make("li", h));
      li.append(grammar, hints);
      return li;
    }),
  );
}

$("flags-export").addEventListener("click", async () => {
  const data = JSON.stringify(toTestCases(await getFlags()), null, 2);
  const a = make("a");
  a.href = URL.createObjectURL(new Blob([data + "\n"], { type: "application/json" }));
  a.download = `flagged-hints-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$("flags-clear").addEventListener("click", () => {
  if (confirm("Delete all flagged hints? Export them first if you want to keep them.")) void deleteFlags();
});

// Account and sync. Sign-in runs in the background script; this page only asks.
function accountMessage(text: string) {
  $("account-msg").textContent = text;
}

async function accountAction(msg: Message, done?: string): Promise<boolean> {
  accountMessage("");
  const reply = await ask<AccountReply>(msg);
  if (!reply.ok) {
    accountMessage(reply.message);
    return false;
  }
  if (done) accountMessage(done);
  await renderAccount();
  return true;
}

function ago(iso: string): string {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  return new Date(iso).toLocaleString();
}

async function renderAccount() {
  const s = await ask<SyncStatus>({ type: "syncStatus" });
  $("account-off").hidden = s.configured;
  $("account-out").hidden = !s.configured || Boolean(s.email);
  $("account-in").hidden = !s.email;
  if (!s.email) return;
  $("account-email").textContent = s.email;
  const parts = [s.lastSync ? `Last synced ${ago(s.lastSync)}.` : "Not synced yet."];
  if (s.pending) parts.push(`${s.pending} change${s.pending === 1 ? "" : "s"} waiting to be sent.`);
  if (s.lastError) parts.push(`Last sync failed: ${s.lastError}`);
  $("sync-line").textContent = parts.join(" ");
}

$("google-sign-in").addEventListener("click", async () => {
  const button = $<HTMLButtonElement>("google-sign-in");
  button.disabled = true;
  accountMessage("A Google window opens: choose your account there.");
  await accountAction({ type: "signInGoogle" }, "Signed in. Syncing your data...");
  button.disabled = false;
});
$("sync-now").addEventListener("click", () => void accountAction({ type: "syncNow" }));
$("sign-out").addEventListener("click", () => void accountAction({ type: "signOut" }, "Signed out. Your data is still on this device."));
$("delete-account").addEventListener("click", () => {
  if (!confirm("Delete your account and everything synced to the server? The data on this device stays.")) return;
  void accountAction({ type: "deleteAccount" }, "Account deleted. Your data is still on this device.");
});

async function renderSettings(settings: Settings) {
  document.title = "Ainos: settings";
  const spent = await getSpent();
  $("spent").textContent = usd(spent);
  $("limit").textContent = usd(settings.limitUsd);
  const frac = settings.limitUsd > 0 ? Math.min(1, spent / settings.limitUsd) : 1;
  const fill = $("bar-fill");
  fill.style.width = `${frac * 100}%`;
  fill.classList.toggle("warn", frac >= WARN_FRACTION);

  $("language-rows").replaceChildren(
    ...LANGUAGE_CODES.map((code) => {
      const row = make("div", "", "lang-row");
      const label = make("label");
      const box = make("input");
      box.type = "checkbox";
      box.name = `lang-${code}`;
      box.checked = Boolean(settings.languages[code]);
      label.append(box, flag(code), LANGUAGES[code].name);
      label.lang = code;
      const level = make("select");
      level.name = `level-${code}`;
      level.setAttribute("aria-label", `Your level in ${LANGUAGES[code].englishName}`);
      for (const l of LEVELS) level.append(new Option(`${l} · ${LEVEL_NAMES[l]}`, l));
      level.value = levelIn(settings, code);
      row.append(label, level);
      return row;
    }),
  );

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
  const view = currentView(settings);
  renderTabs(settings, view);
  $("home-view").hidden = view !== "home";
  $("lang-view").hidden = view === "settings" || view === "home";
  $("settings-view").hidden = view !== "settings";
  if (view === "settings") await renderSettings(settings);
  else if (view === "home") await renderHome(settings);
  else await renderLanguage(view, levelIn(settings, view));
}

$("settings-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const data = new FormData(ev.target as HTMLFormElement);
  const limit = Number(data.get("limitUsd"));
  const languages: Settings["languages"] = {};
  for (const code of LANGUAGE_CODES) {
    if (data.get(`lang-${code}`)) languages[code] = { level: String(data.get(`level-${code}`) ?? "B1") };
  }
  await saveSettings({
    apiKey: String(data.get("apiKey") ?? "").trim(),
    model: data.get("model") as Settings["model"],
    languages,
    limitUsd: Number.isFinite(limit) && limit >= 0 ? limit : 10,
  });
  $("saved").textContent = "Saved.";
});

window.addEventListener("hashchange", () => void render());
// Re-draw when lookups or spending change, but not while the settings form is
// being edited (that would undo unsaved changes).
ext.storage.onChanged.addListener((changes) => {
  if ($("settings-view").hidden) void render();
  else {
    void getSpent().then((s) => ($("spent").textContent = usd(s)));
    if (changes.flags) void renderFlags();
    if (changes.syncState || changes.dirty || changes.syncSession) void renderAccount();
  }
});
ext.permissions.onAdded.addListener(() => void renderSites());
ext.permissions.onRemoved.addListener(() => void renderSites());
void render();
