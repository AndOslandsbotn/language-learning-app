// What a word of the home page's lists shows when it is opened: its dictionary entry, one hint
// at a time and the translation last. Free, except that Claude writes the entry the first time.
// Looking here costs no points: it is revising (Andreas decided this).
import type { AppText } from "../shared/app-text.ts";
import { savedFor } from "../shared/cards.ts";
import { entryHints, entryKey, entryOf, entryPlan } from "../shared/entry.ts";
import type { HintKind } from "../shared/hint-plan.ts";
import { LANGUAGES, type LangCode, type NativeCode } from "../shared/languages.ts";
import { errorText, type EntryReply } from "../shared/messages.ts";
import { savedHints } from "../shared/quiz.ts";
import { wordKey } from "../shared/strength.ts";
import type { DictEntry, Gender, LookupRecord, Source } from "../shared/types.ts";
import type { WordEntry } from "../shared/words.ts";
import { hintBlock } from "./cards.ts";
import { ask, make } from "./dom.ts";

/** The open words, by where they are listed, with the number of hints shown; kept while
 *  the page redraws. */
const shownOf = new Map<string, number>();
type Word = Pick<WordEntry, "language" | "lemma" | "partOfSpeech">;
const placeOf = (w: Word, place = "list") => `${place} ${wordKey(w)}`;
export const isShown = (w: Word, place?: string): boolean => shownOf.has(placeOf(w, place));
export function hideHints(w: Word, place?: string) {
  shownOf.delete(placeOf(w, place));
  // Opened again, it is no longer new; and what failed is tried again.
  for (const [id, reply] of replies) {
    if (!id.startsWith(`${wordKey(w)} `)) continue;
    if (!reply.ok) replies.delete(id);
    else if (reply.source === "new") replies.set(id, { ...reply, source: "saved" });
  }
}

/** Entries asked for, by word and kind: the page may be redrawn while one is written. */
const asked = new Map<string, Promise<EntryReply>>();
const replies = new Map<string, EntryReply>();

export interface HintSettings {
  level: string;
  /** Where the word is shown, if not in a language's list: each place opens by itself. */
  place?: string;
  /** The entry, for a word that has no lookup to keep it with. */
  entry?: DictEntry;
  source?: Source;
  /** The hints chosen in the settings, if any. */
  chosen?: HintKind[];
  native: NativeCode;
  t: AppText;
}

/** The box with a word's hints. `show` opens it at the first hint, or closes it. */
export function wordHints(code: LangCode, w: Word & { gender?: Gender | null }, lookups: readonly LookupRecord[], { level, chosen, native, t, place: where, entry: given, source: givenSource }: HintSettings) {
  const box = make("div", "", "word-hints");
  const word = wordKey(w);
  const place = placeOf(w, where);
  const same = lookups.filter((l) => wordKey(l) === word);
  const saved = savedFor(w, lookups);
  const key = entryKey(entryPlan(level, native, chosen));
  const id = `${word} ${key}`;

  const draw = () => {
    const shown = shownOf.get(place) ?? 0;
    box.hidden = !shown;
    if (!shown) return;
    const reply = replies.get(id);
    const kept = entryOf(same, key);
    const entry = kept ?? given ?? (reply?.ok ? reply.entry : null);
    const from = saved ?? same.at(-1);
    if (!entry && !reply) {
      box.replaceChildren(make("p", "…", "hint"));
      let call = asked.get(id);
      if (!call) {
        call = ask<EntryReply>(from ? { type: "entry", lookupId: from.id } : { type: "entry", word: { language: code, lemma: w.lemma, partOfSpeech: w.partOfSpeech, gender: w.gender ?? null } }).catch((err): EntryReply => ({ ok: false, error: "failed", message: String(err) }));
        asked.set(id, call);
        void call.then((r) => {
          asked.delete(id);
          replies.set(id, r);
        });
      }
      void call.then(() => box.isConnected && draw());
      return;
    }
    // Without an entry, the hints of the last lookup, or else the translation in the app's list.
    const old = !entry && saved ? savedHints(saved, lookups, level, chosen) : [];
    const listed = reply && !reply.ok ? reply.listed : null;
    const hints = entry ? entryHints(entry, level, native, chosen) : old.length ? old : listed ? entryHints(listed, level, native, chosen) : [];
    const source = entry ? (reply?.ok ? reply.source : kept ? "saved" : givenSource ?? "saved") : old.length ? "saved" : "list";
    const text = make("div");
    text.lang = code;
    text.append(...hints.slice(0, shown).map((h) => hintBlock(LANGUAGES[code], h)));
    box.replaceChildren(text);
    const next = hints[shown];
    if (next) {
      const more = make("button", { hint: t.showExplanation, gloss: t.showExplanation, synonyms: t.showSynonyms, translation: t.showTranslation }[next.kind]);
      more.type = "button";
      more.addEventListener("click", () => {
        shownOf.set(place, shown + 1);
        draw();
      });
      box.append(more);
    }
    if (!hints.length && !(reply && !reply.ok)) box.append(make("p", t.noHints, "hint"));
    if (reply && !reply.ok) box.append(make("p", errorText(t, reply), "hint"));
    if (hints.length) box.append(make("p", t.source[source], "source"));
  };
  const show = (open: boolean) => {
    if (open) shownOf.set(place, shownOf.get(place) ?? 1);
    else hideHints(w, where);
    draw();
  };
  return { box, show };
}
