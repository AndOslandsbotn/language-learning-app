// Small helpers for the home page.
import { ext } from "../shared/ext.ts";
import type { LangCode } from "../shared/languages.ts";
import type { Request as Message } from "../shared/messages.ts";

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

/** Asks the background script. */
export const ask = <T>(msg: Message) => ext.runtime.sendMessage(msg) as Promise<T>;

/** Flags of three standing stripes. */
const STANDING: Partial<Record<LangCode, readonly string[]>> = { fr: ["#0055A4", "#FFFFFF", "#EF4135"], it: ["#008C45", "#F4F9FF", "#CD212A"] };

/** Flags with a Nordic cross: the field, the cross, and the one inside it. */
const CROSSES: Partial<Record<LangCode, readonly string[]>> = { sv: ["#006AA7", "#FECC02"], nb: ["#BA0C2F", "#FFFFFF", "#00205B"] };

/** Small flag drawn as SVG (Windows does not draw flag emoji). */
export function flag(code: LangCode): SVGSVGElement {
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
  } else if (code === "de") {
    ["#000000", "#DD0000", "#FFCC00"].forEach((colour, i) => rect(0, (i * 2) / 3, 3, 2 / 3, colour));
  } else if (CROSSES[code]) {
    const [field, ...cross] = CROSSES[code];
    rect(0, 0, 3, 2, field!);
    cross.forEach((colour, i) => {
      const w = i ? 0.2 : 0.4;
      rect(1.05 - w / 2, 0, w, 2, colour);
      rect(0, 1 - w / 2, 3, w, colour);
    });
  } else if (code === "en") {
    rect(0, 0, 3, 2, "#012169");
    const lines = (d: string, stroke: string, width: number) => {
      const p = document.createElementNS(NS, "path");
      for (const [k, v] of Object.entries({ d, stroke, "stroke-width": width })) p.setAttribute(k, String(v));
      svg.append(p);
    };
    lines("M0 0L3 2M3 0L0 2", "#FFFFFF", 0.4);
    lines("M0 0L3 2M3 0L0 2", "#C8102E", 0.14);
    lines("M1.5 0V2M0 1H3", "#FFFFFF", 0.66);
    lines("M1.5 0V2M0 1H3", "#C8102E", 0.4);
  } else {
    STANDING[code]?.forEach((colour, i) => rect(i, 0, 1, 2, colour));
  }
  return svg;
}

/** Our own drawing (never page text) as an element. */
export function drawing(svg: string): Element {
  return document.importNode(new DOMParser().parseFromString(svg, "image/svg+xml").documentElement, true);
}
