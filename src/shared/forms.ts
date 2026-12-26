// The other forms of a noun or adjective: plural and the other gender, by
// spelling rules and short lists of exceptions. Used to find the word on a page,
// so a form that does not exist does no harm, but one that is another common word
// does (libro -> libra, mer -> mère). Nouns therefore only get the other gender
// when they are known to name people or animals.
import type { LangCode } from "./languages.ts";
import { INFLECT } from "./inflect/all.ts";
import type { Gender, PartOfSpeech } from "./types.ts";

const words = (s: string) => new Set(s.split(" "));
/** "a:b c:d" as a two-way lookup is not needed; first form -> other forms. */
const pairs = (s: string) => new Map(s.split(" ").map((p) => p.split(":") as [string, string]));

const PLAIN: Record<string, string> = { á: "a", é: "e", í: "i", ó: "o", ú: "u" };
const ACCENT: Record<string, string> = { a: "á", e: "é", i: "í", o: "ó", u: "ú" };

// ---- Spanish ----

const ES_PLURAL = pairs("régimen:regímenes espécimen:especímenes carácter:caracteres");
/** Comparatives and others in -or with one form for both genders. */
const ES_ONE_GENDER = words(
  "mayor menor mejor peor superior inferior exterior interior anterior posterior ulterior cortés marrón",
);
const ES_SHORT = pairs("bueno:buen malo:mal grande:gran primero:primer tercero:tercer alguno:algún ninguno:ningún santo:san");
/** Nouns for people and animals that change -o to -a. */
const ES_O_A = words(
  "niño hijo hermano abuelo bisabuelo amigo tío primo chico muchacho alumno maestro médico abogado vecino ciudadano " +
    "empleado gato perro novio esposo suegro cuñado nieto sobrino ministro candidato diputado funcionario enfermero cocinero " +
    "camarero compañero ingeniero arquitecto psicólogo científico músico obrero peluquero panadero pasajero prisionero " +
    "extranjero heredero viudo socio enemigo lobo oso burro pato gallego italiano mexicano americano europeo africano " +
    "chino ruso griego turco colombiano argentino chileno peruano cubano venezolano sueco noruego suizo polaco",
);
const ES_OTHER_GENDER = pairs(
  "español:española francés:francesa inglés:inglesa portugués:portuguesa japonés:japonesa danés:danesa holandés:holandesa " +
    "irlandés:irlandesa alemán:alemana catalán:catalana bailarín:bailarina campeón:campeona león:leona señor:señora autor:autora " +
    "presidente:presidenta cliente:clienta jefe:jefa dependiente:dependienta juez:jueza actor:actriz rey:reina príncipe:princesa",
);

/** Position of the vowel before the last one, when the word has no written accent. */
function accentPenult(word: string): string {
  if (/[áéíóú]/.test(word)) return word;
  const vowels = [...word.matchAll(/[aeiou]/g)].map((m) => m.index);
  if (vowels.length < 2) return word;
  const i = vowels[vowels.length - 2]!;
  return word.slice(0, i) + ACCENT[word[i]!] + word.slice(i + 1);
}

/** Drops the accent of the last syllable (canción -> cancion), except on an í or ú
 *  that stands apart from the vowel before it (país). */
const dropLastAccent = (word: string) =>
  word.replace(/(^|.)([áéíóú])([ns])$/, (all, prev: string, v: string, end: string) =>
    /[íú]/.test(v) && /[aeo]/.test(prev) ? all : prev + PLAIN[v] + end,
  );

function esPlural(w: string): string[] {
  const special = ES_PLURAL.get(w);
  if (special) return [special];
  if (/z$/.test(w)) return [`${w.slice(0, -1)}ces`];
  if (/[aeiouáéó]$/.test(w)) return [`${w}s`];
  if (/[íú]$/.test(w)) return [`${w}s`, `${w}es`];
  if (/[sx]$/.test(w)) {
    const oneSyllable = (w.match(/[aeiouáéíóú]+/g) ?? []).length === 1;
    return /[áéíóú]s$/.test(w) || oneSyllable ? [`${dropLastAccent(w)}es`] : [w]; // el lunes, los lunes
  }
  if (/n$/.test(w)) return [`${/[áéíóú]n$/.test(w) ? dropLastAccent(w) : accentPenult(w)}es`];
  if (/[bcgkmpt]$/.test(w)) return [`${w}s`, `${w}es`]; // club, robot
  return [`${w}es`];
}

function esFeminine(w: string, noun: boolean): string[] {
  const other = ES_OTHER_GENDER.get(w);
  if (other) return [other];
  if (noun) {
    if (/o$/.test(w)) return ES_O_A.has(w) ? [`${w.slice(0, -1)}a`] : [];
    return /..[dts]or$/.test(w) ? [`${w}a`] : []; // trabajador, profesor, escritor
  }
  if (ES_ONE_GENDER.has(w)) return [];
  if (/o$/.test(w)) return [`${w.slice(0, -1)}a`];
  if (/or$/.test(w)) return [`${w}a`];
  if (/([áíó]n|és)$/.test(w)) return [`${dropLastAccent(w)}a`];
  return [];
}

function esMasculine(w: string): string[] {
  for (const [m, f] of ES_OTHER_GENDER) if (f === w) return [m];
  if (/a$/.test(w) && ES_O_A.has(`${w.slice(0, -1)}o`)) return [`${w.slice(0, -1)}o`];
  return /..[dts]ora$/.test(w) ? [w.slice(0, -1)] : [];
}

// ---- French ----

const FR_PLURAL = pairs(
  "ciel:cieux œil:yeux monsieur:messieurs madame:mesdames mademoiselle:mesdemoiselles tout:tous " +
    "bail:baux corail:coraux émail:émaux soupirail:soupiraux travail:travaux vitrail:vitraux",
);
const FR_AL_S = words("bal carnaval festival récital régal chacal cal banal fatal natal naval bancal final");
const FR_AU_S = words("pneu bleu landau sarrau");
const FR_OU_X = words("bijou caillou chou genou hibou joujou pou");
/** Adjectives whose feminine follows no rule. */
const FR_FEMININE = pairs(
  "beau:belle nouveau:nouvelle vieux:vieille fou:folle mou:molle blanc:blanche franc:franche sec:sèche frais:fraîche " +
    "long:longue doux:douce faux:fausse roux:rousse gros:grosse bas:basse épais:épaisse las:lasse gras:grasse public:publique " +
    "grec:grecque turc:turque favori:favorite gentil:gentille nul:nulle malin:maligne bénin:bénigne aigu:aiguë ambigu:ambiguë " +
    "jumeau:jumelle métis:métisse bref:brève complet:complète concret:concrète discret:discrète secret:secrète inquiet:inquiète " +
    "meilleur:meilleure majeur:majeure mineur:mineure supérieur:supérieure inférieur:inférieure intérieur:intérieure " +
    "extérieur:extérieure antérieur:antérieure postérieur:postérieure ultérieur:ultérieure chic:chic marron:marron",
);
/** The form before a vowel: un bel homme, un vieil ami. */
const FR_BEFORE_VOWEL = pairs("beau:bel nouveau:nouvel vieux:vieil fou:fol mou:mol");
/** Nouns for people and animals, with the other gender. */
const FR_PEOPLE = pairs(
  "ami:amie étudiant:étudiante client:cliente avocat:avocate voisin:voisine cousin:cousine président:présidente " +
    "assistant:assistante habitant:habitante enseignant:enseignante adolescent:adolescente employé:employée invité:invitée " +
    "député:députée marié:mariée époux:épouse copain:copine roi:reine chat:chatte lapin:lapine français:française " +
    "anglais:anglaise allemand:allemande espagnol:espagnole américain:américaine africain:africaine marocain:marocaine " +
    "danseur:danseuse chanteur:chanteuse vendeur:vendeuse acheteur:acheteuse menteur:menteuse voleur:voleuse serveur:serveuse " +
    "joueur:joueuse coureur:coureuse travailleur:travailleuse chercheur:chercheuse voyageur:voyageuse nageur:nageuse " +
    "boulanger:boulangère étranger:étrangère berger:bergère boucher:bouchère passager:passagère prince:princesse maître:maîtresse " +
    "champion:championne patron:patronne lion:lionne paysan:paysanne citoyen:citoyenne européen:européenne lycéen:lycéenne",
);

function frPlural(w: string): string[] {
  const special = FR_PLURAL.get(w);
  if (special) return [special];
  if (/[sxz]$/.test(w)) return [w];
  if (/al$/.test(w)) return [FR_AL_S.has(w) ? `${w}s` : `${w.slice(0, -1)}ux`];
  if (/(au|eu)$/.test(w)) return [FR_AU_S.has(w) ? `${w}s` : `${w}x`];
  if (/ou$/.test(w)) return [FR_OU_X.has(w) ? `${w}x` : `${w}s`];
  return [`${w}s`];
}

function frFeminine(w: string, noun: boolean): string[] {
  if (noun) {
    const other = FR_PEOPLE.get(w);
    if (other) return [other];
    if (/.ien$/.test(w)) return [`${w}ne`]; // musicien, chien
    if (/..ier$/.test(w)) return [`${w.slice(0, -2)}ère`]; // ouvrier
    if (/..teur$/.test(w)) return [`${w.slice(0, -3)}rice`]; // acteur
    return [];
  }
  const special = FR_FEMININE.get(w);
  if (special) return [special];
  if (/e$/.test(w)) return [];
  if (/er$/.test(w)) return [`${w.slice(0, -2)}ère`];
  if (/eux$/.test(w)) return [`${w.slice(0, -1)}se`];
  if (/teur$/.test(w)) return [`${w.slice(0, -3)}rice`, `${w.slice(0, -1)}se`];
  if (/eur$/.test(w)) return [`${w.slice(0, -1)}se`];
  if (/f$/.test(w)) return [`${w.slice(0, -1)}ve`];
  if (/(eil|el|en|on|et)$/.test(w)) return [`${w}${w.at(-1)}e`];
  return [`${w}e`];
}

function frMasculine(w: string): string[] {
  for (const [m, f] of FR_PEOPLE) if (f === w) return [m];
  if (/.ienne$/.test(w)) return [w.slice(0, -2)];
  if (/..ière$/.test(w) && w !== "lumière" && w !== "matière" && w !== "manière") return [`${w.slice(0, -3)}er`];
  return /..trice$/.test(w) ? [`${w.slice(0, -4)}teur`] : [];
}

// ---- English ----

const EN_PLURAL = pairs(
  "person:people child:children foot:feet tooth:teeth goose:geese mouse:mice louse:lice ox:oxen man:men woman:women " +
    "life:lives wife:wives knife:knives leaf:leaves half:halves shelf:shelves self:selves wolf:wolves thief:thieves calf:calves " +
    "loaf:loaves scarf:scarves elf:elves hoof:hooves criterion:criteria phenomenon:phenomena stimulus:stimuli " +
    "potato:potatoes tomato:tomatoes hero:heroes echo:echoes veto:vetoes torpedo:torpedoes mosquito:mosquitoes " +
    "volcano:volcanoes embargo:embargoes quiz:quizzes",
);
const EN_SAME = words("sheep fish series species aircraft deer means news headquarters crossroads salmon");
const EN_COMPARE = pairs("good:better,best bad:worse,worst far:further,furthest,farther,farthest little:less,least many:more,most much:more,most");
/** Adjectives whose -er form is another common word: own -> owner, strange -> stranger. */
const EN_NO_ER = words("own strange prime flat clean");
const EN_NOT_MAN = words("human german roman shaman");

function enPlural(w: string): string[] {
  const special = EN_PLURAL.get(w);
  if (special) return [special];
  if (EN_SAME.has(w)) return [w];
  if (/...man$/.test(w) && !EN_NOT_MAN.has(w)) return [`${w.slice(0, -2)}en`]; // policeman
  if (/.sis$/.test(w)) return [`${w.slice(0, -2)}es`]; // crisis
  if (/[^aeiou]y$/.test(w)) return [`${w.slice(0, -1)}ies`];
  return [/(s|x|z|ch|sh)$/.test(w) ? `${w}es` : `${w}s`];
}

/** Comparative and superlative, for the adjectives that make them with an ending. */
function enCompare(w: string): string[] {
  const special = EN_COMPARE.get(w);
  if (special) return special.split(",");
  const syllables = (w.replace(/e$/, "").match(/[aeiouy]+/g) ?? []).length;
  if (syllables > 1 && !(syllables === 2 && /[^aeiou]y$/.test(w))) return [];
  const stem = /e$/.test(w)
    ? w.slice(0, -1)
    : /[^aeiou]y$/.test(w)
      ? `${w.slice(0, -1)}i`
      : /^[^aeiou]*[aeiou][bdgmnpt]$/.test(w)
        ? w + w.at(-1)
        : w;
  return EN_NO_ER.has(w) ? [`${stem}est`] : [`${stem}er`, `${stem}est`];
}

/** Every form of a noun or adjective worth looking for, the dictionary form
 *  included. Other words, and anything of several words, are returned as they are. */
export function nounForms(lang: LangCode, lemma: string, pos: PartOfSpeech, gender: Gender | null = null): string[] {
  const w = lemma.normalize("NFC").toLowerCase().trim();
  if ((pos !== "noun" && pos !== "adjective") || !/^\p{L}+$/u.test(w)) return [w];
  const noun = pos === "noun";
  const inflect = INFLECT[lang];
  // As written: the rules for German know its nouns by their capital.
  if (inflect) return [...new Set([w, ...inflect(lang === "de" ? lemma.normalize("NFC").trim() : w, noun, gender, null).map((f) => f.form.toLowerCase())])];
  if (lang === "en") return [...new Set([w, ...(noun ? enPlural(w) : enCompare(w))])];
  const es = lang === "es";
  const other = [
    ...(es ? esFeminine(w, noun) : frFeminine(w, noun)),
    ...(noun ? (es ? esMasculine(w) : frMasculine(w)) : []),
  ];
  const singular = [w, ...other];
  const short = (es ? ES_SHORT : FR_BEFORE_VOWEL).get(w);
  return [
    ...new Set([...singular, ...singular.flatMap(es ? esPlural : frPlural), ...(short && !noun ? [short] : [])]),
  ];
}
