// Reads words, sentences and paragraphs aloud, with the voices the browser or the phone
// already has: free, no call to Claude and no key. One thing at a time. The app replaces the
// engine with the phone's own (src/app/app.ts): its web views have no voices.
import { PAUSE_MS, RATE, speechParts, voiceFor } from "./shared/speech.ts";

type Ended = "done" | "noVoice" | "failed";
export type SpeechEnd = Ended | "stopped";

export interface Engine {
  /** `pause`: silence between the parts, in milliseconds. `begins`: this part is spoken now. */
  speak(parts: string[], code: string, ended: (how: Ended) => void, pause: number, begins: (part: number) => void): void;
  stop(): void;
}

/** The browser gives its voices late the first time it is asked. */
async function voices(): Promise<SpeechSynthesisVoice[]> {
  const have = speechSynthesis.getVoices();
  if (have.length) return have;
  await new Promise<void>((resolve) => {
    speechSynthesis.addEventListener("voiceschanged", () => resolve(), { once: true });
    setTimeout(resolve, 1500);
  });
  return speechSynthesis.getVoices();
}

let turn = 0;
/** Kept until spoken: Chrome forgets the events of those nobody holds. */
let queue: SpeechSynthesisUtterance[] = [];
const browserEngine: Engine = {
  async speak(parts, code, ended, pause, begins) {
    const mine = ++turn;
    if (typeof speechSynthesis === "undefined") return ended("noVoice");
    const voice = voiceFor(await voices(), code);
    if (mine !== turn) return;
    if (!voice) return ended("noVoice");
    queue = parts.map((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = RATE;
      u.onerror = () => mine === turn && ended("failed");
      u.onstart = () => mine === turn && begins(i);
      u.onend = () => {
        if (mine !== turn) return;
        if (i === parts.length - 1) ended("done");
        else if (pause) setTimeout(() => mine === turn && speechSynthesis.speak(queue[i + 1]!), pause);
      };
      return u;
    });
    for (const u of pause ? queue.slice(0, 1) : queue) speechSynthesis.speak(u);
  },
  stop() {
    turn++;
    queue = [];
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  },
};

let engine = browserEngine;
export const useEngine = (e: Engine) => void (engine = e);

let current: ((how: SpeechEnd) => void) | null = null;

export function stopSpeaking() {
  const end = current;
  if (!end) return;
  current = null;
  engine.stop();
  end("stopped");
}

/** Speaks a text in a language ("es"), after stopping what is being spoken. Tells how it ended.
 *  A list is spoken with a pause after each; `begins` gets the number of the one spoken now. */
export function speak(text: string | readonly string[], code: string, begins: (part: number) => void = () => {}): Promise<SpeechEnd> {
  stopSpeaking();
  const parts = typeof text === "string" ? speechParts(text, code) : [...text];
  if (!parts.length) return Promise.resolve("done");
  return new Promise((resolve) => {
    current = resolve;
    engine.speak(parts, code, (how) => {
      if (current !== resolve) return;
      current = null;
      if (how === "failed") engine.stop();
      resolve(how);
    }, typeof text === "string" ? 0 : PAUSE_MS, (part) => current === resolve && begins(part));
  });
}

/** A loudspeaker, or a square to stop. */
export function speechIcon(speaking: boolean): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  const set = (e: Element, all: Record<string, string>) => Object.entries(all).forEach(([k, v]) => e.setAttribute(k, v));
  set(svg, { viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true" });
  svg.style.cssText = "display:inline-block;vertical-align:-3px;flex:none";
  const path = document.createElementNS(NS, "path");
  set(path, { d: speaking ? "M4 4h8v8H4z" : "M2 6v4h2.5L8 13V3L4.5 6z", fill: "currentColor" });
  if (!speaking) {
    const waves = document.createElementNS(NS, "path");
    set(waves, { d: "M10.3 5.4a3.6 3.6 0 0 1 0 5.2M12.2 3.4a6.4 6.4 0 0 1 0 9.2", fill: "none", stroke: "currentColor", "stroke-width": "1.3", "stroke-linecap": "round" });
    svg.append(waves);
  }
  svg.append(path);
  return svg;
}

export interface SpeakOptions {
  /** What it says; a list is spoken one by one, with pauses. */
  text: string | readonly string[];
  /** Its language, found when the button is pressed. */
  code: () => string | null | Promise<string | null>;
  label: string;
  stop: string;
  cls?: string;
  /** Text beside the icon. */
  caption?: string;
  /** There is no voice for the language (null: not known), or it could not be spoken. */
  failed: (code: string | null) => void;
  /** This one of the list is spoken now; null when it is over. */
  begins?: (part: number | null) => void;
  /** It was read to the end, or stopped. */
  ended?: () => void;
}

/** A button that speaks, and stops when pressed again. */
export function speakButton({ text, code, label, stop, cls = "say", caption, failed, begins, ended }: SpeakOptions): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = cls;
  let speaking = false;
  const draw = (on: boolean) => {
    speaking = on;
    button.replaceChildren(speechIcon(on), ...(caption ? [` ${caption}`] : []));
    button.title = on ? stop : label;
    button.setAttribute("aria-label", on ? stop : label);
  };
  draw(false);
  // Leave the page's selection alone.
  button.addEventListener("mousedown", (ev) => ev.preventDefault());
  button.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    if (speaking) return stopSpeaking();
    draw(true);
    const language = await code();
    const how = language ? await speak(text, language, begins) : "noVoice";
    draw(false);
    begins?.(null);
    if (how === "noVoice" || how === "failed") failed(language);
    else ended?.();
  });
  return button;
}
