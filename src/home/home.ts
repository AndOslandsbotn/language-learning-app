// Home page. A flag button per language opens that language's page, written in
// that language: this week's numbers and the word list. Settings (spending,
// sites, languages and levels, API key) are shared and in English.
import { ext } from "../shared/ext.ts";
import { WARN_FRACTION } from "../shared/budget.ts";
import {
  deleteFlags,
  getFlags,
  getLookups,
  getSettings,
  getSpent,
  saveSettings,
  type Settings,
} from "../shared/storage.ts";
import { FLAG_REASON_NAMES, toTestCases } from "../shared/flags.ts";
import type { AccountReply, Request as Message } from "../shared/messages.ts";
import type { SyncStatus } from "../sync/client.ts";
import { wordList } from "../shared/words.ts";
import { pageOrigins, siteOfPattern } from "../shared/sites.ts";
import {
  grammarLine,
  isLangCode,
  LANGUAGE_CODES,
  LANGUAGES,
  LEVELS,
  typeName,
  type LangCode,
} from "../shared/languages.ts";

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
  document.title = `Ainos: ${lang.name}`;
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
      const sentence = make("p", f.request.sentence, "flag-sentence");
      sentence.lang = f.request.language;
      li.append(sentence);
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
const ask = <T>(msg: Message) => ext.runtime.sendMessage(msg) as Promise<T>;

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
  await renderFlags();
  await renderAccount();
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
