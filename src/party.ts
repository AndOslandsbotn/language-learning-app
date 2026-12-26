// Fireworks over the page when the daily goal is reached or the raven gets a new item. Used by the
// home page, by the extension (src/checks.ts) and by the app's script in pages (src/app/reader.ts). Lets every tap
// through and goes away by itself.
import type { Party } from "./shared/item-party.ts";

const STYLE = `
  :host { all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  div { position: absolute; top: 18%; left: 50%; transform: translateX(-50%); box-sizing: border-box; max-width: calc(100vw - 32px); width: max-content;
    padding: 16px 24px; border-radius: 14px; background: #fff; color: #1a1a1a; box-shadow: 0 6px 30px rgba(0, 0, 0, .3);
    font: 15px/1.45 system-ui, sans-serif; text-align: center; }
  svg { display: block; height: min(200px, 34vh); max-width: 100%; margin: 0 auto 10px; }
  strong { display: block; font-size: 20px; color: #2a7a2a; }`;
const COLOURS = ["#e2492f", "#f2a900", "#2a9d4a", "#2b7de0", "#a33bc2"];
const SHOWN_MS = 4500;
/** With a picture there is more to look at. */
const PICTURE_MS = 6500;
/** No new rockets after this, so the last sparks are gone in time. */
const FIRE_MS = 3000;
const SPARK_MS = 1300;

interface Spark {
  x: number;
  y: number;
  dx: number;
  dy: number;
  colour: string;
  born: number;
}

/** One after the other: a new item and the daily goal can come together. */
let free = 0;

/** `sheet`: as in drawCheckMarks (check-mark.ts). */
export function celebrate(party: Party, sheet: boolean): void {
  const now = performance.now();
  const wait = Math.max(0, free - now);
  free = now + wait + (party[2] ? PICTURE_MS : SHOWN_MS) + 300;
  if (wait) setTimeout(() => show(party, sheet), wait);
  else show(party, sheet);
}

/** Our own drawing, made without parsing HTML: the rules of many sites forbid that to the app's script. */
export function pictureOf(svg: string): Element | null {
  const NS = "http://www.w3.org/2000/svg";
  let root = null as Element | null;
  let at = null as Element | null;
  for (const [, end, tag, attributes, closed] of svg.matchAll(/<(\/?)(svg|g|path|circle)\b([^<>]*?)(\/?)>/g)) {
    if (end) {
      at = at?.parentElement ?? null;
      continue;
    }
    const el = document.createElementNS(NS, tag!);
    for (const [, name, value] of attributes!.matchAll(/([\w-]+)="([^"]*)"/g)) if (name !== "xmlns") el.setAttribute(name!, value!);
    at?.append(el);
    root ??= el;
    if (!closed) at = el;
  }
  return root;
}

function show([title, line, picture]: Party, sheet: boolean) {
  const host = document.createElement("llr-party");
  const root = host.attachShadow({ mode: "closed" });
  if (sheet) {
    const s = new CSSStyleSheet();
    s.replaceSync(STYLE);
    root.adoptedStyleSheets = [s];
  } else {
    const s = document.createElement("style");
    s.textContent = STYLE;
    root.append(s);
  }
  const box = document.createElement("div");
  box.setAttribute("role", "status");
  const strong = document.createElement("strong");
  strong.textContent = title;
  const drawn = picture ? pictureOf(picture) : null;
  box.append(...(drawn ? [drawn] : []), strong, line);
  // Outside the body: the page's text did not change.
  document.documentElement.append(host);
  // Above an open dialog too, such as the flashcards.
  host.popover = "manual";
  host.showPopover?.();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) fireworks(root, host);
  root.append(box);
  // The box can cover what the user reads: a tap anywhere takes it away, and still does its own work.
  const close = () => {
    host.remove();
    removeEventListener("pointerdown", close, true);
  };
  addEventListener("pointerdown", close, true);
  setTimeout(close, picture ? PICTURE_MS : SHOWN_MS);
}

function fireworks(root: ShadowRoot, host: HTMLElement) {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  if (!g) return;
  root.append(canvas);
  const scale = Math.min(devicePixelRatio || 1, 2);
  const [width, height] = [innerWidth, innerHeight];
  canvas.width = width * scale;
  canvas.height = height * scale;
  g.scale(scale, scale);
  const start = performance.now();
  let next = start;
  let sparks: Spark[] = [];
  const draw = (now: number) => {
    if (!host.isConnected) return;
    if (now >= next && now - start < FIRE_MS) {
      next = now + 260;
      const [x, y] = [width * (0.1 + 0.8 * Math.random()), height * (0.1 + 0.5 * Math.random())];
      const colour = COLOURS[Math.floor(Math.random() * COLOURS.length)]!;
      for (let i = 0; i < 44; i++) {
        const angle = (i / 44) * 2 * Math.PI;
        const speed = 0.05 + 0.13 * Math.random();
        sparks.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, colour, born: now });
      }
    }
    g.clearRect(0, 0, width, height);
    sparks = sparks.filter((s) => now - s.born < SPARK_MS);
    for (const s of sparks) {
      const age = now - s.born;
      g.globalAlpha = 1 - age / SPARK_MS;
      g.fillStyle = s.colour;
      g.beginPath();
      g.arc(s.x + s.dx * age, s.y + s.dy * age + 0.00007 * age * age, 2.6, 0, 2 * Math.PI);
      g.fill();
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
