// Home page: spending, weekly totals, word list and settings.
import { ext } from "../shared/ext.ts";
import { WARN_FRACTION } from "../shared/budget.ts";
import { getLookups, getSettings, getSpent, saveSettings, type Settings } from "../shared/storage.ts";
import { wordList } from "../shared/words.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const usd = (n: number) => `$${n.toFixed(2)}`;

function td(text: string, cls = ""): HTMLTableCellElement {
  const c = document.createElement("td");
  c.textContent = text;
  if (cls) c.className = cls;
  return c;
}

async function render() {
  const [settings, spent, lookups] = await Promise.all([getSettings(), getSpent(), getLookups()]);

  $("spent").textContent = usd(spent);
  $("limit").textContent = usd(settings.limitUsd);
  const frac = settings.limitUsd > 0 ? Math.min(1, spent / settings.limitUsd) : 1;
  const fill = $("bar-fill");
  fill.style.width = `${frac * 100}%`;
  fill.classList.toggle("warn", frac >= WARN_FRACTION);

  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const week = lookups.filter((l) => l.at >= weekAgo);
  $("week-lookups").textContent = String(week.length);
  $("week-hint1").textContent = String(week.filter((l) => l.hintsShown === 1).length);

  const rows = $("word-rows");
  const words = wordList(lookups);
  if (words.length) {
    rows.replaceChildren(
      ...words.map((w) => {
        const tr = document.createElement("tr");
        tr.append(
          td(w.lemma),
          td(w.partOfSpeech),
          td(String(w.lookups), "num"),
          td(w.depths.join(" "), "num"),
          td(w.status),
        );
        return tr;
      }),
    );
  }

  const form = $("settings-form") as HTMLFormElement;
  (form.elements.namedItem("apiKey") as HTMLInputElement).value = settings.apiKey;
  (form.elements.namedItem("model") as HTMLSelectElement).value = settings.model;
  (form.elements.namedItem("level") as HTMLSelectElement).value = settings.level;
  (form.elements.namedItem("limitUsd") as HTMLInputElement).value = String(settings.limitUsd);
}

$("settings-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const data = new FormData(ev.target as HTMLFormElement);
  const limit = Number(data.get("limitUsd"));
  await saveSettings({
    apiKey: String(data.get("apiKey") ?? "").trim(),
    model: data.get("model") as Settings["model"],
    level: String(data.get("level")),
    limitUsd: Number.isFinite(limit) && limit >= 0 ? limit : 10,
  });
  $("saved").textContent = "Saved.";
  await render();
});

ext.storage.onChanged.addListener(() => void render());
void render();
