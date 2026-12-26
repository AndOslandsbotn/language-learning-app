// The bars of words read per day, under the daily goal on the user's own page. Each language
// has its own colour, and a dot stands over a day that reached its goal. Pointing at a day,
// touching it or the arrow keys show its number in the line above.
import type { AppText } from "../shared/app-text.ts";
import { LANGUAGES, type LangCode, type NativeCode } from "../shared/languages.ts";
import { ticksTo, type DayRead } from "../shared/reading.ts";
import { $, make } from "./dom.ts";
import { pickable, sayPicked, tickLines } from "./plot.ts";

let days: DayRead[] = [];
/** The languages there is something to show of, always in the same order. */
let codes: LangCode[] = [];
/** The language chosen; null for all together. Kept when the page is redrawn. */
let only: LangCode | null = null;
/** The day shown above the bars; null for all together. Kept when the page is redrawn. */
let picked: string | null = null;
let text: AppText;
let native: NativeCode = "en";

const plot = $("days-plot");
const line = $("days-line");

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(native, { day: "numeric", month: "short", ...options }).format(new Date(`${day}T12:00:00`));
const number = (n: number) => n.toLocaleString(native);

/** The words of a day in what is chosen. */
const countOf = (d: DayRead) => (only ? (d.by[only] ?? 0) : d.count);
/** The languages of a day, when there is more than one. */
function parts(d: DayRead): string[] {
  const read = only ? [] : codes.filter((c) => d.by[c]);
  return read.length > 1 ? read.map((c) => `${LANGUAGES[c].name} ${number(d.by[c]!)}`) : [];
}

function pick(at: number | null) {
  const all = days.reduce((sum, d) => sum + countOf(d), 0);
  const day = at === null ? undefined : days[Math.max(0, Math.min(days.length - 1, at))];
  picked = day?.day ?? null;
  [...plot.querySelectorAll(".day")].forEach((e, i) => e.classList.toggle("picked", days[i] === day));
  line.textContent = day
    ? [text.readOn(format(day.day, { weekday: "short" }), countOf(day), number(countOf(day)), !only && day.reached), ...parts(day)].join(" · ")
    : text.readLately(all, number(all), days.length);
  const now = day ? days.indexOf(day) : days.length - 1;
  sayPicked(plot, now, days.length, line.textContent);
}

export const swatch = (code: LangCode) => {
  const i = make("i", "", "swatch");
  i.style.background = LANGUAGES[code].colour;
  return i;
};

/** The choice between all languages and one of them. */
function drawFilter() {
  const box = $("days-filter");
  box.hidden = codes.length < 2;
  // The buttons stay the same ones, so the keyboard keeps its place.
  const shown = [text.allLanguages, ...codes].join();
  if (box.dataset.shown !== shown) {
    box.dataset.shown = shown;
    box.setAttribute("aria-label", text.page.wordsPerDay);
    box.classList.toggle("crowded", codes.length > 3);
    box.replaceChildren(
      ...[null, ...codes].map((c) => {
        const b = make("button");
        b.type = "button";
        if (c) {
          b.setAttribute("aria-label", LANGUAGES[c].name);
          b.title = LANGUAGES[c].name;
          b.append(swatch(c), make("span", LANGUAGES[c].name, "lang-name"), make("span", c === "nb" ? "NO" : c.toUpperCase(), "lang-short"));
        }
        else b.append(text.allLanguages);
        b.addEventListener("click", () => {
          only = c;
          draw();
        });
        return b;
      }),
    );
  }
  box.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String((i ? codes[i - 1] : null) === only)));
}

export function drawDays(next: DayRead[], languages: LangCode[], t: AppText, code: NativeCode) {
  [days, text, native] = [next, t, code];
  codes = languages.filter((c) => days.some((d) => d.by[c]));
  if (only && !codes.includes(only)) only = null;
  draw();
}

function draw() {
  drawFilter();
  $("days-key").hidden = only !== null || !days.some((d) => d.reached);
  plot.setAttribute("aria-label", text.page.wordsPerDay);
  const ticks = ticksTo(Math.max(...days.map(countOf)));
  const top = ticks.at(-1)!;
  const bars = days.map((d) => {
    const day = make("div", "", "day");
    const count = countOf(d);
    if (!count) return day;
    const stack = make("div", "", !only && d.reached ? "stack reached" : "stack");
    stack.style.height = `${(count / top) * 100}%`;
    stack.append(...(only ? [only] : codes).filter((c) => d.by[c]).map((c) => part(c, d.by[c]!)));
    day.append(stack);
    return day;
  });
  plot.replaceChildren(...tickLines(ticks, number), ...bars);
  // A date under every seventh day, counted back from today.
  $("days-dates").replaceChildren(
    ...days.map(({ day }, i) => make("span", (days.length - 1 - i) % 7 ? "" : format(day, {}))),
  );
  const at = days.findIndex((d) => d.day === picked);
  pick(at < 0 ? null : at);
}

/** One language's share of a bar. */
export function part(code: LangCode, count: number): HTMLElement {
  const e = make("div");
  e.style.flex = `${count} 0 0`;
  e.style.background = LANGUAGES[code].colour;
  return e;
}

pickable(plot, {
  count: () => days.length,
  at: () => days.findIndex((d) => d.day === picked),
  under: (x) => Math.floor(x * days.length),
  pick,
});
