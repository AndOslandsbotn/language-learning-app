// The plural, feminine and compared forms of a noun or adjective, made by rules with a list of
// exceptions: gato -> gatos, beau -> belle, big -> bigger. The rules may make a form nobody uses;
// they are for finding the dictionary form of a word that was typed, not for teaching. Pure functions.
import { INFLECT } from "./inflect/all.ts";
import type { LangCode, TextCode } from "./languages.ts";
import type { Gender, PartOfSpeech } from "./types.ts";

export type FormKind = "plural" | "feminine" | "femininePlural" | "comparative" | "superlative" | "vowel" | "short" | "definite" | "definitePlural" | "neuter" | "genitive" | "inflected";
export interface WordForm {
  form: string;
  kind: FormKind;
}

const pairs = (text: string): Record<string, string[]> =>
  Object.fromEntries(text.trim().split(/\s*,\s*/).map((p) => { const [a, ...b] = p.split(" "); return [a!, b]; }));

const ACUTE: Record<string, string> = { á: "a", é: "e", í: "i", ó: "o", ú: "u" };
const plain = (s: string) => s.replace(/[áéíóú]/g, (c) => ACUTE[c]!);

const ES_PLURAL = pairs("joven jóvenes, examen exámenes, imagen imágenes, orden órdenes, origen orígenes, margen márgenes, carácter caracteres, volumen volúmenes, régimen regímenes, crimen crímenes, club clubes");
const ES_SAME = new Set("lunes martes miércoles jueves viernes crisis virus paraguas lavavajillas gafas tijeras vacaciones rebajas matemáticas deberes vaqueros padres abuelos celos datos gracias internet".split(" "));
function esPlural(w: string): string {
  if (ES_PLURAL[w]) return ES_PLURAL[w][0]!;
  if (ES_SAME.has(w)) return w;
  if (/[aeiouáéó]$/.test(w)) return w + "s";
  if (/z$/.test(w)) return w.slice(0, -1) + "ces";
  if (/[áéíóú][ns]$/.test(w)) return plain(w.slice(-2)) === w.slice(-2) ? w + "es" : w.slice(0, -2) + plain(w.slice(-2)) + "es";
  return w + "es";
}
const ES_ONE_GENDER = new Set("mejor peor mayor menor superior inferior anterior posterior exterior interior marrón joven común".split(" "));
function esFeminine(w: string, noun: boolean): string {
  if (w === "actor") return "actriz";
  if (/o$/.test(w)) return w.slice(0, -1) + "a";
  if (ES_ONE_GENDER.has(w)) return w;
  if (/or$/.test(w)) return w + "a";
  if (/[áéó][ns]$/.test(w)) return w.slice(0, -2) + plain(w.slice(-2)) + "a";
  if (w === "español") return "española";
  return noun && /e$/.test(w) ? w.slice(0, -1) + "a" : w;
}

const FR_PLURAL = pairs("œil yeux, travail travaux, vitrail vitraux, bijou bijoux, caillou cailloux, chou choux, genou genoux, hibou hiboux, joujou joujoux, bal bals, carnaval carnavals, festival festivals, final finals, banal banals, fatal fatals, natal natals, naval navals, pneu pneus, bleu bleus, ciel cieux, monsieur messieurs, madame mesdames");
function frPlural(w: string): string {
  if (FR_PLURAL[w]) return FR_PLURAL[w][0]!;
  if (/[sxz]$/.test(w)) return w;
  if (/al$/.test(w)) return w.slice(0, -1) + "ux";
  if (/(eau|au|eu)$/.test(w)) return w + "x";
  return w + "s";
}
const FR_FEMININE = pairs("beau belle, nouveau nouvelle, vieux vieille, fou folle, mou molle, blanc blanche, franc franche, frais fraîche, sec sèche, doux douce, faux fausse, roux rousse, long longue, public publique, grec grecque, turc turque, favori favorite, gros grosse, bas basse, gras grasse, las lasse, épais épaisse, gentil gentille, malin maligne, bénin bénigne, aigu aiguë, jaloux jalouse, complet complète, discret discrète, inquiet inquiète, secret secrète, concret concrète, sot sotte, nul nulle, pareil pareille, vermeil vermeille, loup louve, copain copine, héros héroïne, paysan paysanne, meilleur meilleure, supérieur supérieure, inférieur inférieure, extérieur extérieure, intérieur intérieure, antérieur antérieure, voyageur voyageuse, enchanteur enchanteresse, roi reine, marron marron, chic chic, bon bonne, brun brune");
/** Forms before a vowel. */
const FR_VOWEL: Record<string, string> = { beau: "bel", nouveau: "nouvel", vieux: "vieil", fou: "fol", mou: "mol" };
function frFeminine(w: string): string {
  if (FR_FEMININE[w]) return FR_FEMININE[w][0]!;
  if (/e$/.test(w)) return w;
  if (/(ateur|cteur|iteur)$/.test(w)) return w.slice(0, -3) + "rice";
  if (/eur$/.test(w)) return w.slice(0, -1) + "se";
  if (/eux$/.test(w)) return w.slice(0, -1) + "se";
  if (/f$/.test(w)) return w.slice(0, -1) + "ve";
  if (/er$/.test(w)) return w.slice(0, -2) + "ère";
  if (/(el|en|on|et|ul|eil)$/.test(w)) return w + w.at(-1) + "e";
  return w + "e";
}

const EN_PLURAL = pairs("man men, woman women, child children, person people, foot feet, tooth teeth, goose geese, mouse mice, ox oxen, life lives, wife wives, knife knives, leaf leaves, half halves, wolf wolves, shelf shelves, thief thieves, loaf loaves, calf calves, scarf scarves, self selves, sheep sheep, fish fish, deer deer, series series, species species, potato potatoes, tomato tomatoes, hero heroes, echo echoes, crisis crises, policeman policemen, fisherman fishermen, postman postmen, grandchild grandchildren, phenomenon phenomena, criterion criteria, analysis analyses, basis bases");
function enPlural(w: string): string {
  // The last word of a compound: swimming pool, washing machine; but fathers-in-law.
  if (/^\w+-in-law$/.test(w)) return w.replace("-", "s-");
  const at = w.lastIndexOf(" ") + 1;
  const last = w.slice(at);
  const made = EN_PLURAL[last]?.[0] ?? (/(s|x|z|ch|sh)$/.test(last) ? last + "es" : /[^aeiou]y$/.test(last) ? last.slice(0, -1) + "ies" : last + "s");
  return w.slice(0, at) + made;
}
const EN_COMPARED = pairs("good better best, bad worse worst, far farther farthest, little less least, many more most, old older oldest");
function enCompared(w: string): string[] {
  if (EN_COMPARED[w]) return EN_COMPARED[w];
  if (/[ -]/.test(w) || (w.match(/[aeiouy]+/g)?.length ?? 0) > 2) return [];
  const stem = /e$/.test(w) ? w.slice(0, -1) : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + "i" : /^[^aeiou]*[aeiou][bdgmnpt]$/.test(w) ? w + w.at(-1) : w;
  return [stem + "er", stem + "est"];
}

/** The forms besides the dictionary form. `feminine`: a noun that has a form for women, too. */
export function wordForms(code: LangCode, lemma: string, pos: PartOfSpeech, feminine = false, gender: Gender | null = null): WordForm[] {
  const out: WordForm[] = [];
  const add = (form: string | undefined, kind: FormKind) => {
    if (form && form !== lemma && !out.some((f) => f.form === form)) out.push({ form, kind });
  };
  // A compound such as "pomme de terre" bends its first word, which is not worth the rules.
  if (code !== "en" && lemma.includes(" ")) return out;
  const inflect = INFLECT[code];
  if (inflect) {
    if (pos === "noun" || pos === "adjective") for (const f of inflect(lemma, pos === "noun", gender, feminine)) add(f.form, f.kind);
    return out;
  }
  if (pos === "noun") {
    if (code === "en") add(enPlural(lemma), "plural");
    else {
      const plural = code === "es" ? esPlural : frPlural;
      add(plural(lemma), "plural");
      if (feminine) {
        const f = code === "es" ? esFeminine(lemma, true) : frFeminine(lemma);
        add(f, "feminine");
        add(plural(f), "femininePlural");
      }
    }
  } else if (pos === "adjective") {
    if (code === "en") {
      const [more, most] = enCompared(lemma);
      add(more, "comparative");
      add(most, "superlative");
    } else {
      const f = code === "es" ? esFeminine(lemma, false) : frFeminine(lemma);
      const plural = code === "es" ? esPlural : frPlural;
      add(f, "feminine");
      add(plural(lemma), "plural");
      add(plural(f), "femininePlural");
      if (code === "fr") add(FR_VOWEL[lemma], "vowel");
    }
  }
  return out;
}

const NAMES: Record<TextCode, Record<FormKind, string>> = {
  en: {
    plural: "plural", feminine: "feminine", femininePlural: "feminine plural", comparative: "comparative", superlative: "superlative", vowel: "before a vowel",
    short: "before a noun", definite: "definite form", definitePlural: "definite plural", neuter: "neuter", genitive: "genitive", inflected: "form with an ending",
  },
  nb: {
    plural: "flertall", feminine: "hunkjønn", femininePlural: "hunkjønn flertall", comparative: "komparativ", superlative: "superlativ", vowel: "foran vokal",
    short: "foran et substantiv", definite: "bestemt form", definitePlural: "bestemt form flertall", neuter: "intetkjønn", genitive: "genitiv", inflected: "bøyd form",
  },
  es: {
    plural: "plural", feminine: "femenino", femininePlural: "femenino plural", comparative: "comparativo", superlative: "superlativo", vowel: "ante vocal",
    short: "ante un sustantivo", definite: "forma definida", definitePlural: "plural definido", neuter: "neutro", genitive: "genitivo", inflected: "forma con terminación",
  },
  fr: {
    plural: "pluriel", feminine: "féminin", femininePlural: "féminin pluriel", comparative: "comparatif", superlative: "superlatif", vowel: "devant une voyelle",
    short: "devant un nom", definite: "forme définie", definitePlural: "pluriel défini", neuter: "neutre", genitive: "génitif", inflected: "forme avec terminaison",
  },
  it: {
    plural: "plurale", feminine: "femminile", femininePlural: "femminile plurale", comparative: "comparativo", superlative: "superlativo", vowel: "davanti a vocale",
    short: "davanti a un nome", definite: "forma determinata", definitePlural: "plurale determinato", neuter: "neutro", genitive: "genitivo", inflected: "forma declinata",
  },
  sv: {
    plural: "plural", feminine: "femininum", femininePlural: "femininum plural", comparative: "komparativ", superlative: "superlativ", vowel: "före vokal",
    short: "före ett substantiv", definite: "bestämd form", definitePlural: "bestämd form plural", neuter: "neutrum", genitive: "genitiv", inflected: "böjd form",
  },
  de: {
    plural: "Plural", feminine: "Femininum", femininePlural: "Femininum Plural", comparative: "Komparativ", superlative: "Superlativ", vowel: "vor einem Vokal",
    short: "vor einem Substantiv", definite: "bestimmte Form", definitePlural: "bestimmte Form Plural", neuter: "Neutrum", genitive: "Genitiv", inflected: "gebeugte Form",
  },
};
export const formName = (kind: FormKind, textLanguage: TextCode): string => NAMES[textLanguage][kind];
