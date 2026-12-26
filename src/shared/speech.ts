// Reading aloud: which voice, and in what parts. Pure functions; the speaking itself is in
// src/speak.ts, and in MainActivity.java for the phone.
import { oneLine } from "./text.ts";

/** What is used of a browser's SpeechSynthesisVoice. */
export interface Voice {
  /** "es-ES", or "es_ES" in some browsers. */
  lang: string;
  name: string;
  /** False: the text goes to the maker of the browser to be spoken. */
  localService: boolean;
}

/** The accent of each language, when there is a choice. */
const REGION: Record<string, string> = { es: "es-es", fr: "fr-fr", en: "en-gb", it: "it-it", sv: "sv-se", nb: "nb-no", de: "de-de" };
export const speechTag = (code: string): string => REGION[code] ?? code;

/** A little slower than normal speech. */
export const RATE = 0.9;

/** The best voice for a language; null when there is none. Voices on the device itself come
 *  first, so the text stays there. */
export function voiceFor<V extends Voice>(voices: readonly V[], code: string): V | null {
  const tag = (v: Voice) => v.lang.toLowerCase().replace(/_/g, "-").replace(/^no(-no)?$/, "nb-no"); // some call Norwegian "no"
  const score = (v: Voice) =>
    (v.localService ? 4 : 0) + (tag(v) === speechTag(code) ? 2 : 0) + (/natural|premium|enhanced|neural/i.test(v.name) ? 1 : 0);
  return voices
    .filter((v) => tag(v).split("-")[0] === code)
    .reduce<V | null>((best, v) => (best && score(best) >= score(v) ? best : v), null);
}

/** Silence between the forms of a tense, in milliseconds. */
export const PAUSE_MS = 450;

/** A line of a conjugation table as it is said: the first of what is separated by a
 *  slash ("él/ella/Ud. habla", "yo hablara / hablase"), and "habla (tú)" is "habla tú". */
export const spokenForm = (line: string): string => line.replace(/\s*\/\s*[\p{L}.]+/gu, "").replace(/[()]/g, "").trim();

/** Longest part spoken in one go: some browsers fall silent in the middle of a longer one. */
export const MAX_PART = 180;
/** Longest text read aloud. */
export const MAX_SPOKEN = 20_000;

/** A text in the parts it is spoken in: its sentences, long ones cut at a comma or a space. */
export function speechParts(text: string, code: string): string[] {
  const parts: string[] = [];
  const sentences = new Intl.Segmenter(code, { granularity: "sentence" }).segment(oneLine(text, MAX_SPOKEN));
  for (const { segment } of sentences) {
    let rest = segment.trim();
    while (rest.length > MAX_PART) {
      const head = rest.slice(0, MAX_PART + 1);
      const comma = Math.max(...[", ", "; ", ": ", " – ", " — "].map((s) => head.lastIndexOf(s) + 1));
      const at = comma > MAX_PART / 3 ? comma : head.lastIndexOf(" ") > 0 ? head.lastIndexOf(" ") : MAX_PART;
      parts.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    parts.push(rest);
  }
  return parts.filter((p) => /[\p{L}\p{N}]/u.test(p));
}
