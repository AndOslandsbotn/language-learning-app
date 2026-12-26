// Which tense a Swedish or Norwegian verb is in, from the words before it: "har aldrig sett".
// A pure function.
import { auxiliaryWords, compoundsOf } from "./conjugate.ts";
import type { Place } from "./find-verb.ts";
import type { Language } from "./languages.ts";

/** Words that can stand between the auxiliary and the verb. */
const BETWEEN = new Set((
  "inte aldrig alltid redan också ofta bara nu just ännu ju väl nog kanske verkligen tidigare senare först snart sällan gärna jag du han hon den det man vi ni de dem sig mig dig oss er " +
  "ikke aldri alltid allerede også ofte bare nå akkurat enda ennå jo vel nok kanskje virkelig tidligere senere først snart sjelden gjerne jeg dere seg meg deg dere"
).split(" "));

/** After these a Norwegian form in -s is an infinitive: "må skrives". */
const MODAL = new Set("å kan kunne må måtte skal skulle vil ville bør burde får".split(" "));

/** The tense of each reading. A form that says nothing alone, such as the supine, has none. */
export function seenInNordic(lang: Language, places: readonly Place[], word: string, sentence: string): Place[] {
  const compounds = compoundsOf(lang)!;
  const own = places.filter((p) => !lang.nonFinite.forms.includes(p.form) && !/_(infinitive|supine)$/.test(p.form));
  const parts = new Set(places.map((p) => p.form));
  const text: string[] = sentence.toLowerCase().normalize("NFC").match(/[\p{L}\p{M}]+|[.,;:!?]/gu) ?? [];
  const w = word.toLowerCase().normalize("NFC");
  for (let at = text.indexOf(w); at >= 0; at = text.indexOf(w, at + 1)) {
    const back = (from: number) => {
      let i = from - 1;
      while (i > from - 5 && BETWEEN.has(text[i] ?? "")) i--;
      return i;
    };
    const i = back(at);
    const last = text[i] ?? "";
    const first = text[back(i)] ?? "";
    // The longest first: "skulle ha skrivit" is not "ha skrivit".
    const found = Object.entries(compounds)
      .filter(([, [aux, part]]) => parts.has(part) && auxiliaryWords(lang, aux).some((a) => { const [x, y] = a.split(" "); return y ? x === first && y === last : x === last; }))
      .map(([form]): Place => ({ form, person: null }));
    if (found.length) return found;
    if (parts.has("pass_infinitive") && MODAL.has(last)) return [];
  }
  return own;
}
