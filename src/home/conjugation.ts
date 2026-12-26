// The scores of the conjugation quiz on a language's own page: a grid with a row per verb and
// a column per tense, on a narrow screen all tenses small or one mood at a time, and in a dialog the wheel of one verb and the quiz itself.
import { fullTable } from "../shared/conjugate.ts";
import { canDrill, columnName, countedMoods, FULL, fullName, knownIn, shortMood, tensePoints, type Drills } from "../shared/drill.ts";
import { DRILL_STYLE, startDrill, wheelWithPick } from "../drill-view.ts";
import { LANGUAGES, textCode, uiOf, type LangCode, type Mood } from "../shared/languages.ts";
import { errorText, type ConjugationReply, type DrillReply } from "../shared/messages.ts";
import type { AppText } from "../shared/app-text.ts";
import { getDrills } from "../shared/storage.ts";
import { $, ask, make } from "./dom.ts";

const style = document.createElement("style");
style.textContent = DRILL_STYLE;
document.head.append(style);

/** Verbs shown before "Show all". */
const FEW = 8;
/** Languages whose verbs are all shown; kept while the page redraws. */
const open = new Set<LangCode>();
/** The mood chosen on a narrow screen, by its place in the language; none for all. */
const chosen = new Map<LangCode, number>();

/** The verbs of the grid: those practised first, the best known on top, then the others the
 *  user has looked up, latest first. */
export function gridVerbs(drills: Drills, code: LangCode, lookedUp: readonly string[]): string[] {
  const lang = LANGUAGES[code];
  const tenses = countedMoods(lang).flatMap((m) => m.forms);
  const practised = Object.keys(drills)
    .filter((k) => k.startsWith(`${code}:`))
    .map((k) => k.slice(code.length + 1));
  const sum = (v: string) => tenses.reduce((n, f) => n + tensePoints(drills, lang, v, f), 0) + 1000 * knownIn(drills, lang, v, tenses);
  practised.sort((a, b) => sum(b) - sum(a) || a.localeCompare(b));
  return [...new Set([...practised, ...lookedUp])].filter((v) => canDrill(code, v));
}

/** Draws the section, or hides it when there is no quiz or no verb yet. */
export function drawGrid(code: LangCode, lookedUp: readonly string[], drills: Drills, t: AppText) {
  const section = $("conjugation");
  const verbs = canDrill(code) ? gridVerbs(drills, code, lookedUp) : [];
  section.hidden = !verbs.length;
  if (!verbs.length) return;
  const lang = LANGUAGES[code];
  const ui = uiOf(code).drill;
  const moods = countedMoods(lang);
  // English has more tenses than fit beside each other at the usual size.
  const many = moods.flatMap((m) => m.forms).length > 14;
  section.classList.toggle("many", many);
  $("conjugation-title").textContent = `${ui.title} (${verbs.length})`;
  $("conjugation-note").textContent = ui.note;
  const swatch = (alpha: number, text: string) => {
    const s = make("span", "", "key");
    const i = make("i");
    i.style.background = lang.colour;
    i.style.opacity = String(alpha);
    s.append(i, text);
    return s;
  };
  $("conjugation-key").replaceChildren(swatch(0.4, ui.half), swatch(1, `✓ ${ui.full}`));

  /** Colors a square by the points of a tense. */
  const paint = <T extends HTMLElement>(square: T, verb: string, tense: string): T => {
    const points = tensePoints(drills, lang, verb, tense);
    if (points) square.style.background = points >= FULL ? lang.colour : `color-mix(in srgb, ${lang.colour} 40%, white)`;
    return square;
  };
  /** A square that starts the quiz on its tense. */
  const tenseButton = (verb: string, tense: string) => {
    const points = tensePoints(drills, lang, verb, tense);
    const square = paint(make("button", points >= FULL ? "✓" : "", "square"), verb, tense);
    square.type = "button";
    square.title = `${fullName(lang, tense)} · ${points}/${FULL}`;
    square.setAttribute("aria-label", `${verb}, ${fullName(lang, tense)}: ${points}/${FULL}`);
    square.addEventListener("click", () => void openVerb(code, verb, tense, t));
    return square;
  };

  const head = make("thead");
  const moodRow = make("tr");
  const tenseRow = make("tr", "", "tenses");
  const verbHead = make("th", ui.verb);
  verbHead.rowSpan = 2;
  verbHead.scope = "col";
  moodRow.append(verbHead);
  for (const m of moods) {
    const mood = make("th", many && m.forms.length < 3 ? shortMood(m.name) : m.name, "mood");
    mood.title = m.name;
    mood.colSpan = m.forms.length;
    mood.scope = "colgroup";
    mood.lang = code;
    moodRow.append(mood);
    m.forms.forEach((f, i) => {
      const short = make("th", columnName(lang, f), i ? "" : "first");
      short.scope = "col";
      short.lang = code;
      short.title = fullName(lang, f);
      tenseRow.append(short);
    });
  }
  head.append(moodRow, tenseRow);

  const body = make("tbody");
  const shown = open.has(code) ? verbs : verbs.slice(0, FEW);
  for (const verb of shown) {
    const row = make("tr");
    const name = make("th");
    name.scope = "row";
    name.lang = code;
    const all = moods.flatMap((m) => m.forms);
    const b = make("button", verb, "verb-name");
    b.type = "button";
    b.addEventListener("click", () => void openVerb(code, verb, null, t));
    name.append(b, make("span", ` ${knownIn(drills, lang, verb, all)}/${all.length}`, "hint"));
    row.append(name);
    for (const m of moods) {
      m.forms.forEach((f, i) => {
        const cell = make("td", "", i ? "tense-cell" : "tense-cell first");
        cell.append(tenseButton(verb, f));
        row.append(cell);
      });
    }
    body.append(row);
  }
  $("conjugation-grid").replaceChildren(head, body);

  // The same on a narrow screen (home.css shows one of the two).
  const drawNarrow = () => {
    const at = chosen.get(code);
    const mood = at === undefined ? undefined : moods[at];
    const box = $("conjugation-moods");
    // The buttons stay the same ones, so the keyboard keeps its place.
    const texts = `${code}-${textCode(code)}`;
    if (box.dataset.shown !== texts) {
      box.dataset.shown = texts;
      box.setAttribute("aria-label", ui.title);
      const button = (text: string) => {
        const b = make("button", text);
        b.type = "button";
        return b;
      };
      box.replaceChildren(
        button(ui.allMoods),
        ...moods.map((m) => {
          const b = button(shortMood(m.name));
          b.lang = code;
          b.title = m.name;
          b.setAttribute("aria-label", m.name);
          return b;
        }),
      );
    }
    ([...box.children] as HTMLButtonElement[]).forEach((b, i) => {
      b.setAttribute("aria-pressed", String(i === (at === undefined ? 0 : at + 1)));
      b.onclick = () => {
        if (i) chosen.set(code, i - 1);
        else chosen.delete(code);
        drawNarrow();
      };
    });
    const list = $("conjugation-verbs");
    list.lang = code;
    if (mood) list.replaceChildren(namesOf(mood), ...shown.map((verb) => oneMood(verb, mood)));
    else list.replaceChildren(...shown.map(allMoods));
  };
  const known = (verb: string, tenses: readonly string[]) => make("span", `${knownIn(drills, lang, verb, tenses)}/${tenses.length}`, "hint");
  /** The columns of one mood; with few tenses they stay narrow, and there is room for whole names. */
  const columns = (m: Mood, cls: string) => {
    const row = make("div", "", cls);
    row.style.gridTemplateColumns = `repeat(${m.forms.length}, minmax(0, ${m.forms.length > 5 ? "1fr" : "72px"}))`;
    return row;
  };
  const namesOf = (m: Mood) => {
    // Nine names don't fit beside each other: they are turned on their side.
    const row = columns(m, m.forms.length > 7 ? "narrow-names upright" : "narrow-names");
    row.append(...m.forms.map((f) => make("span", columnName(lang, f))));
    return row;
  };
  const oneMood = (verb: string, m: Mood) => {
    const block = make("div", "", "narrow-verb");
    const name = make("button", "", "narrow-name");
    name.type = "button";
    name.append(make("span", verb, "verb"), known(verb, m.forms));
    name.addEventListener("click", () => void openVerb(code, verb, null, t));
    const squares = columns(m, "narrow-squares");
    squares.append(...m.forms.map((f) => tenseButton(verb, f)));
    block.append(name, squares);
    return block;
  };
  /** All tenses, too small to press one by one: the whole block opens the verb's wheel. */
  const allMoods = (verb: string) => {
    const every = moods.flatMap((m) => m.forms);
    const block = make("button", "", "narrow-verb");
    block.type = "button";
    const name = make("span", "", "narrow-name");
    name.append(make("span", verb, "verb"), known(verb, every));
    const squares = make("span", "", "narrow-all");
    squares.setAttribute("aria-hidden", "true");
    squares.style.gridTemplateColumns = `repeat(${every.length}, minmax(0, 1fr))`;
    for (const m of moods) squares.append(...m.forms.map((f, i) => paint(make("i", "", i || m === moods[0] ? "" : "first"), verb, f)));
    block.append(name, squares);
    block.addEventListener("click", () => void openVerb(code, verb, null, t));
    return block;
  };
  drawNarrow();

  const more = $<HTMLButtonElement>("conjugation-more");
  const all = open.has(code);
  more.hidden = verbs.length <= FEW;
  more.textContent = all ? ui.showFewer : ui.showAll(verbs.length);
  more.onclick = () => {
    if (all) open.delete(code);
    else open.add(code);
    drawGrid(code, lookedUp, drills, t);
    if (all) more.scrollIntoView({ block: "nearest" }); // the page just got shorter above it
  };
}

/** Opens a dialog with a verb: its wheel, or the quiz on one tense. A verb whose forms are not
 *  on this device is only fetched when the user presses the button for it. */
export async function openVerb(code: LangCode, lemma: string, tense: string | null, t: AppText, freeOnly = true): Promise<void> {
  const lang = LANGUAGES[code];
  const ui = uiOf(code);
  const dialog = $<HTMLDialogElement>("drill");
  dialog.lang = textCode(code);
  dialog.setAttribute("aria-label", ui.drill.title);
  const close = make("button", "×", "close");
  close.type = "button";
  close.setAttribute("aria-label", ui.many.close);
  close.addEventListener("click", () => dialog.close());
  const head = make("div", "", "cards-head");
  head.append(make("span", ui.drill.title), close);
  const body = make("div");
  dialog.replaceChildren(head, body);
  if (!dialog.open) dialog.showModal();
  body.append(make("p", ui.loading, "hint"));
  const reply = await ask<ConjugationReply>({ type: "conjugation", language: code, lemma, word: "", seen: null, url: location.href, freeOnly }).catch(
    (err): ConjugationReply => ({ ok: false, error: "failed", message: String(err) }),
  );
  const drills = await getDrills();
  if (!body.isConnected) return; // another verb was opened meanwhile
  if (!reply.ok) {
    const get = make("button", ui.getConjugation.button);
    get.type = "button";
    get.addEventListener("click", () => void openVerb(code, lemma, tense, t, false));
    body.replaceChildren(make("p", reply.error === "not_free" ? ui.getConjugation.note : errorText(t, reply), "hint"), get);
    return;
  }
  const { table } = reply;
  const practise = (chosen: string) =>
    startDrill(body, {
      lang,
      verbs: [{ lemma, table, places: [] }],
      tense: chosen,
      drills,
      save: (verb, part, written, etre) => ask<DrillReply>({ type: "drill", language: code, lemma: verb, part, written, etre, url: location.href }),
      notSaved: t.notSaved,
      close: () => dialog.close(),
    });
  // A verb without this tense (llover has no imperative) has nothing to put in place.
  if (tense && fullTable(lang, table)[tense]?.some(Boolean)) practise(tense);
  else body.replaceChildren(wheelWithPick(lang, lemma, drills, practise));
}
