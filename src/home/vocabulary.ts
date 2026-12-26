// The size of the user's vocabulary on the language's own page, with the way to the next milestone, the
// words read and those learned with WordRaven.
import { LANGUAGES, textCode, uiOf, type LangCode } from "../shared/languages.ts";
import type { Vocabulary } from "../shared/vocabulary.ts";
import { nextMilestone } from "../shared/words.ts";
import { $, make } from "./dom.ts";

/** How strong the language's colour is for words read, known, and learned with WordRaven: in the
 *  bar, the table and the graph. */
export const SHADES = { read: ".2", size: ".5", learned: "1" } as const;
export const PARTS = ["read", "size", "learned"] as const;
/** What the user reads for each. */
export const partName = (code: LangCode, part: (typeof PARTS)[number]) => {
  const { read, known, learned } = uiOf(code).vocabulary;
  return { read, size: known, learned }[part];
};
/** A small square in that shade. */
export function shade(code: LangCode, part: (typeof PARTS)[number], e: HTMLElement = make("i", "", "swatch")): HTMLElement {
  e.style.background = LANGUAGES[code].colour;
  e.style.opacity = SHADES[part];
  return e;
}

/** The vocabulary on a language's own page. */
export function drawVocabulary(code: LangCode, vocabulary: Vocabulary) {
  const { size, learned, more } = vocabulary;
  const v = uiOf(code).vocabulary;
  const number = (n: number) => n.toLocaleString(textCode(code));
  $("vocabulary-title").textContent = v.title;
  $("vocabulary-about").textContent = v.about;
  $("vocabulary-note").replaceChildren(...v.note.map((line) => make("p", line)));
  $("vocabulary-size").replaceChildren(make("strong", number(size)), ` ${v.words(size)}`);
  const next = nextMilestone(size);
  $("vocabulary-bar").replaceChildren(
    ...([["learned", learned], ["size", size - learned]] as const).flatMap(([part, n]) => {
      if (!n) return [];
      const piece = shade(code, part, make("div"));
      piece.style.width = `${(n / next) * 100}%`;
      return piece;
    }),
  );
  $("vocabulary-next").textContent = v.toGo(number(next - size), number(next));
  $("vocabulary-total").textContent = v.total;
  $("vocabulary-week").textContent = v.lastWeek;
  $("vocabulary-rows").replaceChildren(
    ...PARTS.map((part) => {
      const head = make("th");
      head.scope = "row";
      head.append(shade(code, part), partName(code, part));
      const tr = make("tr");
      const plus = more[part];
      tr.append(head, make("td", number(vocabulary[part])), make("td", plus ? `+${number(plus)}` : "0"));
      return tr;
    }),
  );
}

// The ⓘ buttons open and close the note they name.
for (const button of document.querySelectorAll<HTMLButtonElement>("button.info")) {
  button.addEventListener("click", () => {
    const note = $(button.getAttribute("aria-controls")!);
    note.hidden = !note.hidden;
    button.setAttribute("aria-expanded", String(!note.hidden));
  });
}
