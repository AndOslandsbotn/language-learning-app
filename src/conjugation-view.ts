// Draws conjugation tables, for the popup and the language pages. The styles are in
// src/content.ts (the popup's shadow root) and static/home.css.
import type { Language, Mood } from "./shared/languages.ts";
import { rows, tenseName } from "./shared/conjugate.ts";

/** The verb with all its tenses, from fullTable. */
export interface FullVerb {
  lang: Language;
  lemma: string;
  full: Record<string, string[]>;
}

/** Which places in the table the user has met. */
export interface SeenForms {
  tense: (code: string) => boolean;
  /** Extra class for a line of a tense: "me" for a form met, "" for none. */
  line: (code: string, person: number | null) => string;
}

function el(tag: string, cls: string, text = ""): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

/** One tense: its name and a line per person. */
export function tenseBlock(verb: FullVerb, code: string, title: string, seen: SeenForms): HTMLElement {
  const block = el("div", seen.tense(code) ? "tense seen" : "tense");
  block.append(el("div", "tname", title));
  for (const r of rows(verb.lang, code, verb.full, verb.lemma)) {
    block.append(el("div", `line ${seen.line(code, r.person)}`.trim(), r.text));
  }
  return block;
}

/** The forms without person, on one line. */
export function nonFiniteLine({ lang, lemma, full }: FullVerb): HTMLElement {
  const parts = lang.nonFinite.forms.map((code) => {
    const name = lang.verbForms.find((f) => f.code === code)?.name ?? code;
    return `${name}: ${rows(lang, code, full, lemma)[0]?.text ?? "—"}`;
  });
  return el("div", "nonfinite", parts.join(" · "));
}

/** Every tense, with a tab per mood. */
export function allTenses(verb: FullVerb, tab: Mood, onTab: (m: Mood) => void, seen: SeenForms): HTMLElement[] {
  const has = (code: string) => rows(verb.lang, code, verb.full, verb.lemma).length > 0;
  const tabs = el("div", "tabs");
  // A modal verb has no future or perfect: tenses without forms are left out.
  for (const m of verb.lang.moods.filter((m) => m === tab || m.forms.some(has))) {
    const b = el("button", "small", m.name);
    b.setAttribute("aria-pressed", String(m === tab));
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      onTab(m);
    });
    tabs.append(b);
  }
  const grid = el("div", "grid");
  for (const code of tab.forms.filter(has)) grid.append(tenseBlock(verb, code, tenseName(verb.lang, tab, code), seen));
  return [nonFiniteLine(verb), tabs, grid];
}
