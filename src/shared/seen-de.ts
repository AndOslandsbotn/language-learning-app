// German sentences: the prefix of a verb at the end of its clause (ruft ... an), and which tense a
// form is in, from the auxiliary elsewhere in the clause. Pure functions.
import { auxiliaryTable, DE_WERDEN, takesBe, type VerbTable } from "./conjugate.ts";
import type { Place } from "./find-verb.ts";
import type { Language } from "./languages.ts";

const wordsOf = (text: string): string[] => text.toLowerCase().normalize("NFC").match(/[\p{L}\p{M}]+/gu) ?? [];
/** The clauses with the word, as words. German puts a comma between clauses. */
function clausesWith(word: string, sentence: string): { words: string[]; at: number }[] {
  const w = word.toLowerCase().normalize("NFC");
  return sentence.split(/[.,;:!?()«»„“”"–—]+/).flatMap((clause) => {
    const words = wordsOf(clause);
    return words.flatMap((x, at) => (x === w ? [{ words, at }] : []));
  });
}

/** After a loose prefix the clause ends, or goes on with one of these: "fängt an zu lesen". */
const AFTER_PREFIX = new Set("zu und oder aber sondern als wie".split(" "));

/** The words after this one that can be its prefix: those at the end of its clause. */
export function lastWords(word: string, sentence: string): string[] {
  const found = clausesWith(word, sentence).flatMap(({ words, at }) =>
    words.flatMap((x, i) => (i > at && (i === words.length - 1 || AFTER_PREFIX.has(words[i + 1]!)) ? [x] : [])));
  return [...new Set(found)];
}

const WERDEN = new Set("werde wirst wird werden werdet wurde wurdest wurden wurdet würde würdest würden würdet worden".split(" "));
const SEIN = new Set("bin bist ist sind seid war warst waren wart sei seien wäre wären".split(" "));
/** With an infinitive after them, the infinitive has no tense: kann rufen, lässt rufen. */
const WITH_INFINITIVE = /^(kann(st)?|könn|konnte|muss|musst|müss|will|woll|soll|darf|dürf|durfte|mag|mög|möcht|mochte|lass|läss|lasst|ließ|zu$|bleib|blieb)/;

/** A verb's readings where it stands. A participle or infinitive has a tense only with its auxiliary. */
export function seenInGerman(lang: Language, table: VerbTable, places: readonly Place[], word: string, sentence: string): Place[] {
  // An order starts with its verb: "Ruft an!", but "Er ruft an".
  const order = clausesWith(word, sentence).some(({ words, at }) => at === 0 || words.slice(0, at).every((x) => x === "bitte" || x === "und"));
  const plain = places.filter((p) => p.person !== null && (order || p.form !== "imperative" || places.every((x) => x.form === "imperative")));
  const has = (form: string) => places.some((p) => p.form === form);
  if (!has("past_participle") && !has("infinitive")) return plain;
  const own = takesBe(table) ? "sein" : "haben";
  /** The compound tenses that the auxiliaries in the clause make. */
  const tenses = (aux: string, inClause: readonly string[], werden: boolean) =>
    lang.verbForms.flatMap((f) => (f.compoundOf && !!DE_WERDEN[f.code] === werden && DE_WERDEN[f.code] !== "perfect" ? [f] : []))
      .flatMap((f) => auxiliaryTable(aux).forms[f.compoundOf!]!.flatMap((x, person) => {
        // "wir haben" is both moods: only the first is meant.
        const plainMood = auxiliaryTable(aux).forms[f.compoundOf === "subj_past" ? "ind_preterite" : "ind_present"]![person];
        return inClause.includes(x) && !(f.compoundOf!.startsWith("subj_") && plainMood === x) ? [{ form: f.code, person }] : [];
      }));
  for (const { words, at } of clausesWith(word, sentence)) {
    const rest = words.filter((_, i) => i !== at);
    // The auxiliary is before it, or right behind: "dass er gerufen hat".
    const near = [...words.slice(0, at), ...words.slice(at + 1, at + 2)];
    const passive = rest.some((x) => WERDEN.has(x));
    if (has("past_participle")) {
      const found = passive ? [] : tenses(own, near, false);
      if (found.length) return found;
      if (passive && !has("infinitive")) return [];
      if (at === words.length - 1 && near.some((x) => SEIN.has(x))) return []; // ist geschlossen
    }
    if (has("infinitive")) {
      const found = tenses("werden", near, true);
      if (found.length && has("past_participle")) return []; // wird vergessen: both are possible
      if (found.length) return found;
      if (words[at - 1] === "zu" || near.some((x) => WITH_INFINITIVE.test(x))) return [];
    }
  }
  return plain;
}
