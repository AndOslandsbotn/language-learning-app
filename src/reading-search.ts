// The search while reading: the same as on the home page, in a box on the page (the extension,
// src/page-search.ts) or in the panel at the bottom (the app). Off until the user turns it on.
import { conjugationOf, el, type HintHost } from "./hint-view.ts";
import { searchBox } from "./home/search.ts";
import { APP_TEXT } from "./shared/app-text.ts";
import { LANGUAGES, learningCodes, textCode, type LangCode } from "./shared/languages.ts";
import { getLookups, getSettings } from "./shared/storage.ts";
import type { VerbDetails } from "./shared/types.ts";

/** Added to STYLE (hint-view.ts). The names are those of the home page (static/home.css). */
export const SEARCH_STYLE = `
  .find-langs { display: flex; min-width: 0; border: 1px solid #bbb; border-radius: 8px; overflow: hidden; }
  .find-langs[hidden] { display: none; }
  .find-langs button { display: flex; align-items: center; gap: 6px; padding: 5px 10px; border: 0; border-radius: 0; background: #fff; color: inherit; }
  .find-langs button + button { border-left: 1px solid #ddd; }
  .find-langs button[aria-pressed="true"] { background: #dfebf8; font-weight: 600; }
  .find-langs.crowded button:not([aria-pressed="true"]) .lang-name { display: none; }
  .find-langs button:focus-visible { outline: 2px solid #2b6cb0; outline-offset: -2px; }
  .flag { flex: none; width: 18px; height: 12px; }
  .find-field { display: flex; gap: 8px; margin: 10px 0 0; }
  .find-field input { flex: 1; min-width: 0; box-sizing: border-box; padding: 6px 9px; font: inherit; color: inherit; background: #fff; border: 1px solid #767676; border-radius: 6px; }
  .find-field input:focus-visible { outline: 2px solid #2b6cb0; outline-offset: 0; }
  .find-field button { flex: none; background: #2b6cb0; border-color: #1d5fa8; color: #fff; font-weight: 600; }
  .find-field button:hover { background: #1d5fa8; }
  .find-result > p { margin: 12px 0 0; }
  .find-word { margin-top: 12px; }
  .find-word + .find-word { padding-top: 12px; border-top: 1px solid #ddd; }
  .find-head { display: flex; flex-wrap: wrap; align-items: center; gap: 0 6px; }
  .find-head h3 { margin: 0; font-size: 1.2em; overflow-wrap: anywhere; }
  .find-head .hint { margin: 0; color: #666; font-size: .9em; }
  .find-form { margin: 0 0 6px; color: #555; font-size: .9em; }
  .word-hints { margin-top: 6px; }
  .word-hints[hidden] { display: none; }
  .word-hints ol { margin: 2px 0; padding-left: 22px; }
  .saved-hint { margin-bottom: 8px; }
  .source { margin: 8px 0 0; font-size: 12px; color: #666; }
  .find-word > .conj { margin-top: 8px; }
  .find-other { margin-top: 12px; }`;

export interface ReadingSearch {
  /** The languages to choose from; for a learner of one, what the box is for. */
  head: HTMLElement;
  body: HTMLElement;
  /** Gets ready to type, in the language of the article if that is being learned. */
  open(language: LangCode | null): Promise<void>;
}

/** `tidy`: the phone's keyboard goes away after typing, since it covers the result. */
export function readingSearch(host: HintHost, tidy: boolean): ReadingSearch {
  const head = el("div", "find-title", "");
  const title = el("div", "word", "");
  const langs = el("div", "find-langs", "");
  langs.setAttribute("role", "group");
  head.append(title, langs);
  const form = document.createElement("form");
  form.className = "find-field";
  form.setAttribute("role", "search");
  const input = document.createElement("input");
  input.type = "search";
  for (const [k, v] of Object.entries({ autocomplete: "off", autocapitalize: "none", autocorrect: "off", spellcheck: "false", enterkeyhint: "search" })) input.setAttribute(k, v);
  const go = el("button", "", "");
  form.append(input, go);
  const result = el("div", "find-result", "");
  result.setAttribute("aria-live", "polite");
  const body = el("div", "body", "");
  body.append(form, result);
  if (tidy) form.addEventListener("submit", () => input.blur());
  const box = searchBox({ langs, form, input, result }, "reading");
  /** The language of the article it was last opened at: another article, another start. */
  let from: LangCode | null = null;

  return {
    head,
    body,
    async open(language) {
      const [settings, lookups] = await Promise.all([getSettings(), getLookups()]);
      host.native = settings.native;
      const t = APP_TEXT[settings.native];
      const mine = learningCodes(settings);
      head.lang = body.lang = settings.native;
      title.textContent = t.page.searchTitle;
      title.hidden = mine.length > 1;
      go.textContent = t.page.searchButton;
      form.hidden = !mine.length;
      if (!mine.length) return result.replaceChildren(el("p", "hint", t.noLanguages));
      const code = mine.find((c) => c === language) ?? null;
      if (code && code !== from) box.choose(code);
      from = code ?? from;
      box.draw({
        settings,
        lookups,
        t,
        long: false,
        conjugation: (cell, lang, word, typed) => {
          cell.lang = textCode(lang);
          const place = word.places?.[0];
          const person = place?.person ?? null;
          const verb: VerbDetails | null = place
            ? { form: place.form, person: person === null ? null : (((person % 3) + 1) as 1 | 2 | 3), number: person === null ? null : person < 3 ? "singular" : "plural" }
            : null;
          conjugationOf(host, cell, LANGUAGES[lang], { lemma: word.lemma, verb }, typed);
        },
      });
      input.focus({ preventScroll: true });
      input.select();
    },
  };
}
