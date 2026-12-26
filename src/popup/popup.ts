// Toolbar popup: turns WordRaven on or off for the site in the current tab.
// Turning a site on asks Chrome for access to that site only; the background
// then starts the content script there (see permissions.onAdded).
import { drawing } from "../home/dom.ts";
import { APP_TEXT, fillPage, type AppText } from "../shared/app-text.ts";
import { faceSvg } from "../shared/avatar.ts";
import { ext } from "../shared/ext.ts";
import { patternFor, siteOf } from "../shared/sites.ts";
import { getSettings, saveSettings } from "../shared/storage.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

document.querySelector("header")!.prepend(drawing(faceSvg()));

/** `on`: whether WordRaven is on for this site; left out where it cannot run. */
function show(status: string, note: string, on?: boolean) {
  const s = $("status");
  s.textContent = status;
  if (on === undefined) delete s.dataset.on;
  else s.dataset.on = on ? "yes" : "no";
  const n = $("note");
  n.textContent = note;
  n.hidden = !note;
}

/** The text in the user's main language. */
let t: AppText = APP_TEXT.en;

async function render() {
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  const site = tab?.url ? siteOf(tab.url) : null;
  const toggle = $<HTMLButtonElement>("toggle");
  if (!site) {
    toggle.hidden = true;
    show(t.cannotRun, t.worksOn);
    return;
  }
  const origins = [patternFor(site)];
  const on = await ext.permissions.contains({ origins });
  toggle.hidden = false;
  if (on) {
    show("", t.howTo, true);
    $("status").replaceChildren(`${t.onFor} `, Object.assign(document.createElement("span"), { className: "site", textContent: site }));
    toggle.textContent = t.turnOff;
    toggle.className = "";
    toggle.onclick = async () => {
      await ext.permissions.remove({ origins });
      show(t.offNow(site), t.reloadToRemove, false);
      toggle.hidden = true;
    };
  } else {
    show("", t.willAsk, false);
    $("status").replaceChildren(`${t.offFor} `, Object.assign(document.createElement("span"), { className: "site", textContent: site }));
    toggle.textContent = t.turnOn;
    toggle.className = "primary";
    // Must be called straight from the click: Chrome only asks on a user action.
    toggle.onclick = async () => {
      const granted = await ext.permissions.request({ origins });
      if (granted) await render();
    };
  }
}

$("home").addEventListener("click", () => {
  void ext.tabs.create({ url: ext.runtime.getURL("home.html") });
  window.close();
});

// Open pages listen for these settings and change at once.
const highlight = $<HTMLInputElement>("highlight");
const newWords = $<HTMLInputElement>("new-words");
const pageSearch = $<HTMLInputElement>("page-search");
void getSettings().then((s) => {
  highlight.checked = s.highlight;
  newWords.checked = s.newWords;
  pageSearch.checked = s.pageSearch;
  t = APP_TEXT[s.native];
  document.documentElement.lang = s.native;
  fillPage(document, t);
  void render();
});
highlight.addEventListener("change", () => void saveSettings({ highlight: highlight.checked }));
newWords.addEventListener("change", () => void saveSettings({ newWords: newWords.checked }));
pageSearch.addEventListener("change", () => void saveSettings({ pageSearch: pageSearch.checked }));
