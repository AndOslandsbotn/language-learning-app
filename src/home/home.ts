// Home page. A flag button per language opens that language's page, written in
// that language: this week's numbers and the word list. Settings (spending,
// sites, languages and levels, API key) are shared and in English.
import { ext } from "../shared/ext.ts";
import { WARN_FRACTION } from "../shared/budget.ts";
import { getLookups, getSettings, getSpent, saveSettings, type Settings } from "../shared/storage.ts";
import { wordList } from "../shared/words.ts";
import { pageOrigins, siteOfPattern } from "../shared/sites.ts";
import { isLangCode, LANGUAGE_CODES, LANGUAGES, LEVELS, typeName, type LangCode } from "../shared/languages.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const usd = (n: number) => `$${n.toFixed(2)}`;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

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

type View = LangCode | "settings";

/** The page shown: from the address (#es, #fr, #settings). */
function currentView(settings: Settings): View {
  const hash = location.hash.slice(1);
  const mine = LANGUAGE_CODES.filter((c) => settings.languages[c]);
  if (hash === "settings") return "settings";
  if (isLangCode(hash) && mine.includes(hash)) return hash;
  if (!settings.apiKey || !mine.length) return "settings";
  return mine[0];
}

function renderTabs(settings: Settings, view: View) {
  const tabs: HTMLAnchorElement[] = [];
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

/** One language's page, every word of it in that language. */
async function renderLanguage(code: LangCode) {
  const lang = LANGUAGES[code];
  const ui = lang.ui;
  const lookups = (await getLookups()).filter((l) => l.language === code);
  const view = $("lang-view");
  view.lang = code;
  document.title = `Reader: ${lang.name}`;
  $("lang-title").replaceChildren(flag(code), ` ${lang.name}`);

  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const week = lookups.filter((l) => l.at >= weekAgo);
  $("week-title").textContent = ui.thisWeek;
  $("week-text").textContent = ui.weekSummary(week.length, week.filter((l) => l.hintsShown === 1).length);

  $("words-title").textContent = ui.words;
  const c = ui.columns;
  $("word-head").replaceChildren(
    ...[c.word, c.type, c.lookups, c.hintsNeeded, c.status].map((t) => make("th", t)),
  );
  const words = wordList(lookups);
  const rows = $("word-rows");
  if (!words.length) {
    const td = make("td", ui.noLookups, "hint");
    td.colSpan = 5;
    const tr = make("tr");
    tr.append(td);
    rows.replaceChildren(tr);
    return;
  }
  rows.replaceChildren(
    ...words.map((w) => {
      const tr = make("tr");
      tr.append(
        make("td", w.lemma),
        make("td", typeName(lang, w.partOfSpeech, w.gender)),
        make("td", String(w.lookups), "num"),
        make("td", w.depths.join(" "), "num"),
        make("td", ui.status[w.status]),
      );
      return tr;
    }),
  );
}

/** The sites Reader is turned on for, each with a button to turn it off. */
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

async function renderSettings(settings: Settings) {
  document.title = "Reader: settings";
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
      for (const l of LEVELS) level.append(new Option(l, l));
      level.value = settings.languages[code]?.level ?? "B1";
      row.append(label, level);
      return row;
    }),
  );

  const form = $("settings-form") as HTMLFormElement;
  (form.elements.namedItem("apiKey") as HTMLInputElement).value = settings.apiKey;
  (form.elements.namedItem("model") as HTMLSelectElement).value = settings.model;
  (form.elements.namedItem("limitUsd") as HTMLInputElement).value = String(settings.limitUsd);
  await renderSites();
}

async function render() {
  const settings = await getSettings();
  const view = currentView(settings);
  renderTabs(settings, view);
  $("lang-view").hidden = view === "settings";
  $("settings-view").hidden = view !== "settings";
  if (view === "settings") await renderSettings(settings);
  else await renderLanguage(view);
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
ext.storage.onChanged.addListener(() => {
  if ($("settings-view").hidden) void render();
  else void getSpent().then((s) => ($("spent").textContent = usd(s)));
});
ext.permissions.onAdded.addListener(() => void renderSites());
ext.permissions.onRemoved.addListener(() => void renderSites());
void render();
