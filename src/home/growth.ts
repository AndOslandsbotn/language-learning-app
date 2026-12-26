// The graph of the vocabulary on a language's own page, as filled areas inside each other: the words
// read, those known, and those learned with WordRaven. In the shades of the table over it.
import { LANGUAGES, type LangCode, uiOf, textCode } from "../shared/languages.ts";
import { ticksTo } from "../shared/reading.ts";
import type { VocabularyReply } from "../shared/messages.ts";
import type { GrowthPoint } from "../shared/vocabulary.ts";
import { $, ask, make } from "./dom.ts";
import { pickable, sayPicked, tickLines } from "./plot.ts";
import { PARTS, partName, shade, SHADES } from "./vocabulary.ts";

let code: LangCode = "es";
let points: GrowthPoint[] = [];
let picked: string | null = null;

const box = $<HTMLDetailsElement>("growth");
const plot = $("growth-plot");
const cursor = make("div", "", "cursor");

const number = (n: number) => n.toLocaleString(textCode(code));
const date = (day: string) => new Intl.DateTimeFormat(textCode(code), { day: "numeric", month: "short" }).format(new Date(`${day}T12:00:00`));

function pick(at: number | null) {
  const i = at === null ? points.length - 1 : Math.max(0, Math.min(points.length - 1, at));
  const p = points[i];
  if (!p) return;
  picked = at === null ? null : p.day;
  const parts = PARTS.map((part) => ({ part, text: `${partName(code, part)}: ${number(p[part])}` }));
  $("growth-line").replaceChildren(
    make("strong", date(p.day)),
    ...parts.map(({ part, text }) => {
      const line = make("span");
      line.append(shade(code, part), text);
      return line;
    }),
  );
  cursor.hidden = at === null;
  cursor.style.left = `${(i / (points.length - 1)) * 100}%`;
  sayPicked(plot, i, points.length, `${date(p.day)}. ${parts.map((x) => x.text).join(", ")}`);
}

/** The area between two edges, as an SVG path in a box of 100 by 100. */
function area(top: readonly number[], bottom: readonly number[], most: number): string {
  const at = (n: number, i: number) => `${(i / (top.length - 1)) * 100} ${100 - (n / most) * 100}`;
  return `M${top.map(at).join("L")}L${bottom.map(at).reverse().join("L")}Z`;
}

async function draw() {
  if (!box.open) return; // replaying every day is only worth it when it shows
  const asked = code;
  const { growth } = await ask<VocabularyReply>({ type: "vocabulary", growth: asked });
  if (asked !== code) return; // another language was opened meanwhile
  points = growth;
  if (!points.length) return;
  const ticks = ticksTo(Math.max(...points.map((p) => p.read)));
  const most = ticks.at(-1)!;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" })) svg.setAttribute(k, v);
  // Each area ends where the next begins, so the shades are those of the table.
  const edges = [...PARTS.map((part) => points.map((p) => p[part])), points.map(() => 0)];
  for (const [i, part] of PARTS.entries()) {
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", area(edges[i]!, edges[i + 1]!, most));
    path.setAttribute("fill", LANGUAGES[code].colour);
    path.setAttribute("opacity", SHADES[part]);
    svg.append(path);
  }
  plot.setAttribute("aria-label", uiOf(code).vocabulary.growth);
  plot.replaceChildren(...tickLines(ticks, number), svg, cursor);
  // The first day, the last, and one between when there is room for it to differ.
  const middle = points.length > 4 ? [points[Math.floor((points.length - 1) / 2)]!] : [];
  $("growth-dates").replaceChildren(...[points[0]!, ...middle, points.at(-1)!].map((p) => make("span", date(p.day))));
  const at = points.findIndex((p) => p.day === picked);
  pick(at < 0 ? null : at);
}

export function drawGrowth(language: LangCode, any: boolean) {
  if (language !== code) picked = null;
  code = language;
  $("growth-title").textContent = uiOf(code).vocabulary.growth;
  box.hidden = !any;
  void draw();
}

box.addEventListener("toggle", () => void draw());
pickable(plot, {
  count: () => points.length,
  at: () => points.findIndex((p) => p.day === picked),
  under: (x) => Math.round(x * (points.length - 1)),
  pick,
});
