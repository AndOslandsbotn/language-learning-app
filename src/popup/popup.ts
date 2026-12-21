// Toolbar popup: turns Ainos on or off for the site in the current tab.
// Turning a site on asks Chrome for access to that site only; the background
// then starts the content script there (see permissions.onAdded).
import { ext } from "../shared/ext.ts";
import { patternFor, siteOf } from "../shared/sites.ts";
import { getSettings, saveSettings } from "../shared/storage.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function show(status: string, note = "") {
  $("status").textContent = status;
  const n = $("note");
  n.textContent = note;
  n.hidden = !note;
}

async function render() {
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  const site = tab?.url ? siteOf(tab.url) : null;
  const toggle = $<HTMLButtonElement>("toggle");
  if (!site) {
    toggle.hidden = true;
    show("Ainos can't run on this page.", "It works on ordinary web pages (http and https).");
    return;
  }
  const origins = [patternFor(site)];
  const on = await ext.permissions.contains({ origins });
  toggle.hidden = false;
  if (on) {
    show("", "Select a word or phrase on the page, then click the ? button.");
    $("status").replaceChildren("On for ", Object.assign(document.createElement("span"), { className: "site", textContent: site }));
    toggle.textContent = "Turn off";
    toggle.className = "";
    toggle.onclick = async () => {
      await ext.permissions.remove({ origins });
      show(`Off for ${site}.`, "Reload the page to remove the ? button from it.");
      toggle.hidden = true;
    };
  } else {
    show("", "Chrome will ask to let Ainos read this site. Nothing is sent until you click the ? button.");
    $("status").replaceChildren("Off for ", Object.assign(document.createElement("span"), { className: "site", textContent: site }));
    toggle.textContent = "Turn on for this site";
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
void getSettings().then((s) => {
  highlight.checked = s.highlight;
  newWords.checked = s.newWords;
});
highlight.addEventListener("change", () => void saveSettings({ highlight: highlight.checked }));
newWords.addEventListener("change", () => void saveSettings({ newWords: newWords.checked }));

void render();
