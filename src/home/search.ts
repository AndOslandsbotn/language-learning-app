// The search: type a word in a language being learned, and its dictionary entry opens one hint at
// a time, with the conjugation of a verb below. On the home page (src/home/home.ts) and, when the
// user turns that on, while reading (src/reading-search.ts). Free for the user's own words
// and for what was searched before; Claude writes the rest. No lookup and no points.
import type { AppText } from "../shared/app-text.ts";
import { entryKey, entryPlan } from "../shared/entry.ts";
import { languageName } from "../shared/app-text.ts";
import { placeList } from "../shared/find-verb.ts";
import { formName } from "../shared/word-forms.ts";
import { LANGUAGES, learningCodes, textCode, typeName, uiOf, type LangCode } from "../shared/languages.ts";
import { errorText, type SearchReply } from "../shared/messages.ts";
import { cleanSearch, SEARCH_CHARS } from "../shared/search.ts";
import type { Settings } from "../shared/storage.ts";
import type { FoundWord, LookupRecord } from "../shared/types.ts";
import { ask, flag, make } from "./dom.ts";
import { sayButton } from "./say.ts";
import { hideHints, wordHints } from "./word-hints.ts";

export interface SearchPage {
  settings: Settings;
  lookups: LookupRecord[];
  t: AppText;
  /** Draws a verb's conjugation in `cell`; `typed` is what was searched for. */
  conjugation: (cell: HTMLElement, code: LangCode, word: FoundWord, typed: string) => void;
  /** The conjugations are long: with several words they are folded. */
  long: boolean;
}

export interface SearchParts {
  /** For the languages to choose from. */
  langs: HTMLElement;
  form: HTMLFormElement;
  input: HTMLInputElement;
  result: HTMLElement;
}

/** `place` names this search: each remembers by itself how many hints are open. */
export function searchBox({ langs, form, input, result }: SearchParts, place: string) {
  /** Conjugations that are open, when a search found several words. */
  const opened = new Set<string>();

  /** The language chosen; until then that of the latest word looked up. */
  let chosen: LangCode | null = null;
  /** The latest search. Its result stays while the page redraws. */
  let search: { code: LangCode; text: string; key: string; reply: SearchReply | null } | null = null;

  let page: SearchPage;

  const kindOf = (code: LangCode): string => {
    const { level, hints } = page.settings.languages[code]!;
    return entryKey(entryPlan(level, page.settings.native, hints));
  };
  const languages = () => learningCodes(page.settings);
  const current = (): LangCode => {
    const mine = languages();
    const latest = page.lookups.reduce<LookupRecord | null>((a, b) => (mine.some((c) => c === b.language) && (!a || b.at > a.at) ? b : a), null);
    return mine.find((c) => c === chosen) ?? mine.find((c) => c === latest?.language) ?? mine[0]!;
  };

  function draw(now: SearchPage) {
    page = now;
    const mine = languages();
    if (!mine.length) return;
    // Other hints or another level need another entry.
    if (search && (!mine.includes(search.code) || search.key !== kindOf(search.code))) search = null;
    drawForm();
    drawResult();
  }

  function drawForm() {
    const { t, settings } = page;
    const mine = languages();
    const code = current();
    const box = langs;
    box.hidden = mine.length < 2;
    // The buttons stay the same ones, so the keyboard keeps its place.
    const shown = mine.join();
    if (box.dataset.shown !== shown) {
      box.dataset.shown = shown;
      // In a narrow place more than three names don't fit: then only the chosen one has its name.
      box.classList.toggle("crowded", mine.length > 3);
      box.replaceChildren(
        ...mine.map((c) => {
          const b = make("button");
          b.type = "button";
          b.lang = c;
          b.setAttribute("aria-label", LANGUAGES[c].name);
          b.title = LANGUAGES[c].name;
          b.append(flag(c), make("span", LANGUAGES[c].name, "lang-name"));
          b.addEventListener("click", () => {
            chosen = c;
            if (search && search.code !== c) search = null;
            drawForm();
            drawResult();
            input.focus();
          input.select(); // the word before was in another language
          });
          return b;
        }),
      );
    }
    box.setAttribute("aria-label", t.page.yourLanguages);
    box.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(mine[i] === code)));
    input.lang = code;
    input.maxLength = SEARCH_CHARS;
    input.setAttribute("aria-label", t.searchLabel(languageName(settings.native, code)));
    input.placeholder = t.searchLabel(languageName(settings.native, code));
  }

  function drawResult() {
    const { t, settings, lookups } = page;
    const out = result;
    if (!search) return out.replaceChildren();
    const { code, text, reply } = search;
    if (!reply) return out.replaceChildren(make("p", "…", "hint"));
    if (!reply.ok) return out.replaceChildren(make("p", errorText(t, reply), "hint"));
    if (!reply.words.length) return out.replaceChildren(make("p", t.searchNone(text, languageName(settings.native, code)), "hint"));
    const { source } = reply;
    const { level, hints } = settings.languages[code]!;
    out.replaceChildren(
      ...(reply.parts ? [make("p", t.searchParts(cleanSearch(text)), "hint")] : []),
      ...reply.words.map((word) => {
        const found = make("div", "", "find-word");
        const head = make("div", "", "find-head");
        const name = make("h3", word.lemma);
        name.lang = code;
        const type = make("span", typeName(LANGUAGES[code], word.partOfSpeech, word.gender), "hint");
        type.lang = code;
        head.append(name, sayButton(code, word.lemma), type);
        const { box, show } = wordHints(code, { ...word, language: code }, lookups, { level, chosen: hints, native: settings.native, t, place, entry: word.entry, source });
        found.append(head);
        const form = word.places ? placeList(LANGUAGES[code], word.places) : word.kind ? formName(word.kind, textCode(code)) : "";
        if (form) {
          const line = make("p", "", "find-form");
          line.lang = code;
          const typed = cleanSearch(text);
          const seen = make("strong", code === "de" && word.partOfSpeech === "noun" ? typed.replace(/^./u, (c) => c.toUpperCase()) : typed);
          line.append(seen, `: ${form}`);
          found.append(line);
        }
        found.append(box);
        if (word.partOfSpeech === "verb") {
          const cell = make("div", "", "conj");
          if (reply.words.length === 1 || !page.long) {
            found.append(cell);
            page.conjugation(cell, code, word, text);
          } else {
            // The other words would be far down below a whole conjugation.
            const more = make("details");
            more.append(make("summary", uiOf(code).drill.title), cell);
            const id = `${code}:${word.lemma}`;
            more.addEventListener("toggle", () => {
              if (!more.open) return void opened.delete(id);
              opened.add(id);
              if (!cell.firstChild) page.conjugation(cell, code, word, text);
            });
            more.open = opened.has(id);
            found.append(more);
          }
        }
        // Only a box in the page is drawn again when its entry comes.
        queueMicrotask(() => show(true));
        return found;
      }),
    );
    if (source !== "list") return;
    const other = make("button", t.askClaude, "find-other");
    other.type = "button";
    other.addEventListener("click", () => run(text, code, true));
    out.append(other);
  }

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const text = input.value.trim();
    if (text) run(text, current());
  });

  /** Searches; with `askClaude` also when the app itself knows a word like this. */
  function run(text: string, code: LangCode, askClaude = false) {
    opened.clear();
    const mine = (search = { code, text, key: kindOf(code), reply: null as SearchReply | null });
    const done = (reply: SearchReply) => {
      if (search !== mine) return; // another search, or cleared
      if (reply.ok) for (const w of reply.words) hideHints({ ...w, language: code }, place); // from the first hint
      mine.reply = reply;
      drawResult();
    };
    if (!cleanSearch(text)) return done({ ok: true, words: [], source: "list" });
    drawResult();
    void ask<SearchReply>({ type: "search", language: code, text, ask: askClaude })
      .catch((err): SearchReply => ({ ok: false, error: "failed", message: String(err) }))
      .then(done);
  }
  input.addEventListener("input", () => {
    if (input.value || !search) return;
    search = null;
    drawResult();
  });

  /** Begins with this language, and forgets a search in another. */
  function choose(code: LangCode) {
    chosen = code;
    if (search && search.code !== code) search = null;
  }
  return { draw, choose };
}
