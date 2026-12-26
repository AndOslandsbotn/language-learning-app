// Which verb is this a form of? Answered from the verb tables the app has, so it is free
// and needs no call to Claude: "fuimos" is a form of ir and of ser. A word that is not a
// form of a known verb gives nothing. Pure functions.
import { fullTable, isPronominal, plainVerb, seForm, unpack, withoutAttached, type PackedTable, type VerbTable } from "./conjugate.ts";
import { describeVerb, type Language } from "./languages.ts";
import { lastWords } from "./seen-de.ts";
import { looseOf } from "./verbs/de.ts";

/** A place in the verb's table: a form code and 0-5 for the person, null without person. */
export interface Place {
  form: string;
  person: number | null;
}

export interface FoundVerb {
  lemma: string;
  table: VerbTable;
  /** Where in the table the word is. */
  places: Place[];
}

/** Every form of a language's verbs, with the verbs and places it belongs to. */
export type VerbIndex = Map<string, Map<string, Place[]>>;

const add = (index: VerbIndex, form: string, lemma: string, place: Place) => {
  let verbs = index.get(form);
  if (!verbs) index.set(form, (verbs = new Map()));
  const places = verbs.get(lemma);
  if (places) places.push(place);
  else verbs.set(lemma, [place]);
};

/** A pronominal verb's form without its pronoun: "mi vergogno", "m'évanouis", "bryr sig". */
const withoutPronoun = (form: string) =>
  form.replace(/^(?:(?:me|te|se|nos|os|nous|vous|mi|ti|si|ci|vi) |[mts]')/, "").replace(/ (?:sig|dig|seg|deg)$/, "");

const DECLINED = ["e", "en", "er", "es", "em"];
/** The forms of a German verb. One with a loose prefix is found as "ruft an" and as "anruft", never
 *  as "ruft". A subjunctive that looks like the indicative is left out: nobody can tell. */
function addGerman(index: VerbIndex, lang: Language, table: VerbTable, lemma: string) {
  const loose = looseOf(plainVerb("de", lemma));
  for (const f of lang.verbForms) {
    if (f.compoundOf) continue;
    (table.forms[f.code] ?? []).forEach((cell, i) => {
      if (!cell || / Sie\b/.test(cell)) return; // rufen Sie: the form of "sie rufen"
      const like = f.code === "subj_present" ? "ind_present" : f.code === "subj_past" ? "ind_preterite" : null;
      if (like && table.forms[like]?.[i] === cell) return;
      const place: Place = { form: f.code, person: f.finite ? i : null };
      const form = cell.replace(/^sich /, "").replace(/ (?:mich|dich|sich|uns|euch|mir|dir)(?= |$)/, "");
      add(index, form, lemma, place);
      if (f.finite && loose && !f.code.startsWith("imperative")) add(index, loose + form.split(" ")[0]!, lemma, place);
      if (f.code === "infinitive" && loose) add(index, `${loose}zu${form.slice(loose.length)}`, lemma, place);
      if (f.code.endsWith("_participle")) for (const e of DECLINED) add(index, form + e, lemma, place);
    });
  }
}

/** Pronominal verbs are left out when the plain verb is there: its forms are the same. */
export function buildVerbIndex(lang: Language, tables: Record<string, PackedTable>): VerbIndex {
  const index: VerbIndex = new Map();
  for (const [lemma, packed] of Object.entries(tables)) {
    const pronominal = isPronominal(lang, lemma);
    if (pronominal && tables[plainVerb(lang.code, lemma)]) continue;
    const table = unpack(lemma, packed);
    if (lang.code === "de") {
      addGerman(index, lang, table, lemma);
      continue;
    }
    // English builds its subjunctive from other forms; compound tenses are never one word.
    const forms = lang.code === "en" ? fullTable(lang, table) : table.forms;
    for (const f of lang.verbForms) {
      if (f.compoundOf) continue;
      (forms[f.code] ?? []).forEach((cell, i) => {
        const place: Place = { form: f.code, person: f.finite ? i : null };
        for (const written of cell.split(" / ")) {
          const form = pronominal ? withoutPronoun(written) : written;
          if (!form) continue;
          add(index, form, lemma, place);
          const se = lang.code === "es" && f.code === "subj_imperfect" ? seForm(form) : null;
          if (se) add(index, se, lemma, place);
          if (f.code === "participle") for (const e of ["a", "os", "as"]) add(index, form.replace(/o$/, e), lemma, place);
          if (f.code === "past_participle" && lang.code === "it") for (const e of ["a", "i", "e"]) add(index, form.replace(/o$/, e), lemma, place);
          if (f.code === "past_participle" && lang.code === "fr") {
            for (const e of form.endsWith("s") ? ["e", "es"] : ["e", "s", "es"]) add(index, form + e, lemma, place);
          }
        }
      });
    }
  }
  return index;
}

const noAccents = (s: string) => s.normalize("NFD").replace(/\u0301/g, "").normalize("NFC");

/** dámelo, hablarle, diciéndonos: Spanish pronouns behind an infinitive, gerund or imperative. */
function withoutPronouns(word: string, index: VerbIndex): Map<string, Place[]> {
  const out = new Map<string, Place[]>();
  let rest = word;
  for (let n = 0; n < 2 && !out.size; n++) {
    const m = /^(.{2,}?)(me|te|se|lo|la|le|nos|os|los|las|les)$/.exec(rest);
    if (!m) break;
    rest = m[1]!;
    // The accent may be there only because of the pronoun: diciéndo-, dá-.
    for (const form of new Set([rest, noAccents(rest)])) {
      for (const [lemma, places] of index.get(form) ?? []) {
        const fits = places.filter((p) => ["infinitive", "gerund", "imperative"].includes(p.form));
        if (fits.length && !out.has(lemma)) out.set(lemma, fits);
      }
    }
  }
  return out;
}

/** vederlo, dammi, portandola: Italian pronouns behind the forms that can have them. */
function withoutItalianPronouns(word: string, index: VerbIndex): Map<string, Place[]> {
  const out = new Map<string, Place[]>();
  for (const form of withoutAttached(word)) {
    for (const [lemma, places] of index.get(form) ?? []) {
      const fits = places.filter((p) => ["infinitive", "gerund", "imperative", "past_participle"].includes(p.form));
      if (fits.length && !out.has(lemma)) out.set(lemma, fits);
    }
  }
  return out;
}

/** The verbs this single word can be a form of, with the places in their tables. `sentence`: where
 *  it was read, for a German verb whose prefix is further on. */
export function findVerbs(lang: Language, word: string, index: VerbIndex, sentence = ""): { lemma: string; places: Place[] }[] {
  let w = word.trim().toLowerCase().normalize("NFC").replace(/’/g, "'");
  // "ruft an" can be typed, with its prefix.
  if (!w || (/\s/.test(w) && lang.code !== "de")) return [];
  if (lang.code === "fr") w = w.replace(/^(j|l|m|t|s|n|d|qu)'/, "").replace(/-(je|tu|t-il|t-elle|t-on|il|elle|on|nous|vous|ils|elles|moi|toi|le|la|les|lui|leur|en|y|ce)$/, "");
  if (lang.code === "en") {
    w = ({ "can't": "can", "won't": "will", "shan't": "shall" } as Record<string, string>)[w] ?? w.replace(/n't$/, "");
  }
  if (lang.code === "it") w = w.replace(/^(?:c|l|m|t|s|v|n|gl|dell|all|nell|sull|dall|un|quell|d)'(?=.)/, "");
  let found = index.get(w);
  if (lang.code === "de") {
    const split = lastWords(w, sentence).flatMap((last) => [...(index.get(`${w} ${last}`) ?? [])]);
    if (split.length) found = new Map(split);
  }
  if (!found && lang.code === "es") found = withoutPronouns(w, index);
  if (!found && lang.code === "it") found = withoutItalianPronouns(w, index);
  return [...(found ?? [])].map(([lemma, places]) => ({ lemma, places }));
}

/** What the word is, in the language itself: "Past simple", or with the person when only
 *  one is possible. The English subjunctive is named only when it is the only reading:
 *  its forms are always also those of another tense. */
export function placeNames(lang: Language, places: Place[]): string {
  const form = (p: Place) => lang.verbForms.find((f) => f.code === p.form);
  const plain = places.filter((p) => !form(p)?.madeFrom);
  const shown = plain.length ? plain : places;
  const only = shown[0];
  if (shown.length === 1 && only && only.person !== null) {
    const person = ((only.person % 3) + 1) as 1 | 2 | 3;
    return describeVerb(lang, { form: only.form, person, number: only.person > 2 ? "plural" : "singular" }) ?? "";
  }
  return [...new Set(shown.map((p) => form(p)?.name ?? p.form))].join(" / ");
}

/** The tenses and persons a typed form can be, in the language itself: "Subjuntivo presente (yo, él/ella/Ud.) ·
 *  Imperativo (usted)". The persons are left out when all of them share the form. */
export function placeList(lang: Language, places: readonly Place[]): string {
  const form = (code: string) => lang.verbForms.find((f) => f.code === code);
  const plain = places.filter((p) => !form(p.form)?.madeFrom);
  const byForm = new Map<string, number[]>();
  for (const { form: code, person } of plain.length ? plain : places) byForm.set(code, [...(byForm.get(code) ?? []), ...(person === null ? [] : [person])]);
  return [...byForm]
    .map(([code, persons]) => {
      const who = [...new Set(persons)].map((p) => (code.startsWith("imperative") && lang.imperativePronouns[p]?.replace(/[()]/g, "")) || lang.pronouns[p]);
      const name = form(code)?.name ?? code;
      return who.length && who.length < 6 ? `${name} (${[...new Set(who)].join(", ")})` : name;
    })
    .join(" · ");
}
