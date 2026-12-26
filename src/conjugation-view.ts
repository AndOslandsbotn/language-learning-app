// Draws conjugation tables, for the popup and the language pages. The styles are in
// src/content.ts (the popup's shadow root) and static/home.css.
import { uiOf, type Language, type Mood, type NativeCode } from "./shared/languages.ts";
import { rows, tenseName } from "./shared/conjugate.ts";
import { speakButton, stopSpeaking } from "./speak.ts";
import { APP_TEXT, languageName } from "./shared/app-text.ts";
import { spokenForm } from "./shared/speech.ts";
import { canDrill, countedMoods, FULL, isPart, knownIn, partPoints, tensePoints, type Drills } from "./shared/drill.ts";

/** The verb with all its tenses, from fullTable. */
export interface FullVerb {
  lang: Language;
  lemma: string;
  full: Record<string, string[]>;
  /** The scores of the conjugation quiz: shown with each tense and mood. */
  drills?: Drills;
  /** The main language, for messages. */
  native: NativeCode;
}

/** " ✓" for what is known, " 5/10" for what is on its way. */
const scored = (points: number) => (points >= FULL ? " ✓" : points ? ` ${points}/${FULL}` : "");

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

/** One tense: its name, a loudspeaker that says it, and a line per person. */
export function tenseBlock(verb: FullVerb, code: string, title: string, seen: SeenForms): HTMLElement {
  const block = el("div", seen.tense(code) ? "tense seen" : "tense");
  const { drills, lang, lemma } = verb;
  const forms = rows(lang, code, verb.full, lemma);
  const lines = forms.map((r) => el("div", `line ${seen.line(code, r.person)}`.trim(), r.text));
  const { word, stop } = uiOf(lang.code).listen;
  const say = speakButton({
    text: forms.map((r) => spokenForm(r.text)),
    code: () => lang.code,
    label: `${word}: ${title}`,
    stop,
    // The line that is spoken lights up.
    begins: (part) => {
      if (part !== null && !block.checkVisibility()) return stopSpeaking(); // closed meanwhile
      lines.forEach((line, i) => line.classList.toggle("now", i === part));
    },
    failed: () => {
      if (block.querySelector(".no-voice")) return;
      const note = el("div", "note no-voice", APP_TEXT[verb.native].noVoice(languageName(verb.native, lang.code)));
      note.lang = verb.native;
      name.after(note);
    },
  });
  const name = el("div", "tname", title + (drills ? scored(tensePoints(drills, lang, lemma, code)) : ""));
  name.append(say);
  block.append(name, ...lines);
  return block;
}

/** The forms without person, on one line. */
export function nonFiniteLine({ lang, lemma, full, drills }: FullVerb): HTMLElement {
  const parts = lang.nonFinite.forms.map((code) => {
    const name = lang.verbForms.find((f) => f.code === code)?.name ?? code;
    return `${name}: ${rows(lang, code, full, lemma)[0]?.text ?? "—"}${drills && isPart(lang, code) ? scored(partPoints(drills, lang.code, lemma, code)) : ""}`;
  });
  return el("div", "nonfinite", parts.join(" · "));
}

/** Every tense, with a tab per mood. */
export function allTenses(verb: FullVerb, tab: Mood, onTab: (m: Mood) => void, seen: SeenForms): HTMLElement[] {
  const has = (code: string) => rows(verb.lang, code, verb.full, verb.lemma).length > 0;
  const tabs = el("div", "tabs");
  // A modal verb has no future or perfect: tenses without forms are left out.
  for (const m of verb.lang.moods.filter((m) => m === tab || m.forms.some(has))) {
    const counted = verb.drills && canDrill(verb.lang.code, verb.lemma) && countedMoods(verb.lang).find((c) => c.name === m.name)?.forms;
    const b = el("button", "small", counted ? `${m.name} ${knownIn(verb.drills!, verb.lang, verb.lemma, counted)}/${counted.length}` : m.name);
    b.setAttribute("aria-pressed", String(m === tab));
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      stopSpeaking(); // its button goes away
      onTab(m);
    });
    tabs.append(b);
  }
  const grid = el("div", "grid");
  for (const code of tab.forms.filter(has)) grid.append(tenseBlock(verb, code, tenseName(verb.lang, tab, code), seen));
  return [nonFiniteLine(verb), tabs, grid];
}
