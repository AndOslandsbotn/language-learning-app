// What the two charts share: the lines with their numbers, and picking a day by pointing,
// touching or the arrow keys.
import { make } from "./dom.ts";

/** A line across the chart for each number; the last one is at the top. */
export const tickLines = (ticks: readonly number[], number: (n: number) => string): HTMLElement[] =>
  ticks.map((n) => {
    const tick = make("div", "", "tick");
    tick.style.bottom = `${(n / ticks.at(-1)!) * 100}%`;
    tick.append(make("span", number(n)));
    return tick;
  });

/** Tells a screen reader which day is picked, of how many. */
export function sayPicked(plot: HTMLElement, at: number, count: number, text: string) {
  plot.setAttribute("aria-valuemax", String(count - 1));
  plot.setAttribute("aria-valuenow", String(at));
  plot.setAttribute("aria-valuetext", text);
}

/** `under` gives the day at a place from 0 to 1 across the chart; `pick` gets null for none. */
export function pickable(
  plot: HTMLElement,
  { count, at, under, pick }: { count: () => number; at: () => number; under: (x: number) => number; pick: (at: number | null) => void },
) {
  const point = (ev: PointerEvent) => {
    const box = plot.getBoundingClientRect();
    pick(under((ev.clientX - box.left) / box.width));
  };
  plot.addEventListener("pointerdown", point);
  plot.addEventListener("pointermove", point);
  // A finger that is lifted leaves too: its day stays to be read.
  plot.addEventListener("pointerleave", (ev) => ev.pointerType === "mouse" && pick(null));
  plot.addEventListener("blur", () => pick(null));
  plot.addEventListener("keydown", (ev) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[ev.key];
    if (step) pick(at() < 0 ? count() - 1 : at() + step);
    else if (ev.key === "Home") pick(0);
    else if (ev.key === "End") pick(count() - 1);
    else if (ev.key === "Escape") pick(null);
    else return;
    ev.preventDefault();
  });
}
