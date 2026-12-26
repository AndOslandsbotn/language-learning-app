// Italian plurals and feminines, by rules with their exceptions: amico, amici; bianco, bianche.
import type { Gender } from "../types.ts";
import type { WordForm } from "../word-forms.ts";

const words = (s: string) => new Set(s.split(" "));
const pairs = (s: string) => new Map(s.split(" ").map((p) => p.split(":") as [string, string]));

const PLURAL = pairs(
  "uomo:uomini dio:dei bue:buoi tempio:templi uovo:uova braccio:braccia dito:dita labbro:labbra orecchio:orecchie ginocchio:ginocchia osso:ossa paio:paia " +
    "centinaio:centinaia migliaio:migliaia miglio:miglia lenzuolo:lenzuola ala:ali arma:armi mano:mani moglie:mogli amico:amici nemico:nemici " +
    "greco:greci porco:porci asparago:asparagi zio:zii mille:mila sindaco:sindaci monaco:monaci stomaco:stomaci farmaco:farmaci superficie:superfici incinta:incinte",
);
/** The same in the plural: crisi, and words that were cut short or came from another language. */
const SAME = words(
  "foto moto auto radio cinema bici frigo metro mouse computer internet film bar sport tram autobus pullman test menù euro gas robot stress " +
    "virus link file password app hotel garage yogurt weekend tennis basket jeans email mail partner single stop video boia gorilla " +
    "blu rosa viola arancione gratis ferie nozze vacanze re avocado forbici occhiali pantaloni soldi",
);
/** Stressed on the last i or a: farmacia, farmacie; addio stays regular by hand. */
const STRESSED_IA = words("farmacia bugia magia energia allergia strategia nostalgia tecnologia biologia psicologia ecologia");
/** -ico with -ichi, since the i is stressed. */
const ICHI = words("antico fico ubriaco carico scarico incarico rammarico");
/** Nouns for people and animals that change -o to -a, for finding them on a page. */
const PEOPLE = words(
  "ragazzo bambino figlio amico zio nonno cugino gatto cavallo lupo cuoco impiegato operaio alunno maestro vicino cittadino ministro " +
    "sindaco avvocato medico nemico compagno marito suocero fidanzato sposo invitato politico scienziato fotografo poliziotto soldato " +
    "contadino macellaio fornaio commesso assassino ladro rifugiato straniero sconosciuto immigrato deputato candidato pazzo turco tedesco " +
    "italiano americano africano europeo spagnolo russo polacco svizzero greco arabo",
);
const FEMININE = pairs(
  "signore:signora studente:studentessa professore:professoressa dottore:dottoressa leone:leonessa poeta:poetessa principe:principessa " +
    "campione:campionessa attore:attrice re:regina dio:dea eroe:eroina gallo:gallina cane:cagna padrone:padrona infermiere:infermiera " +
    "infermieri:infermiere francese:francese inglese:inglese",
);

function plural(w: string, feminine: boolean | null): string[] {
  const special = PLURAL.get(w);
  if (special) return w === "orecchio" ? ["orecchi", special] : [special];
  if (SAME.has(w) || /[àèéìòùi]$|[^aeiou]$|[^gl]ie$/.test(w)) return [w];
  if (/ca$|ga$/.test(w)) return feminine === false ? [`${w.slice(0, -1)}hi`] : feminine ? [`${w.slice(0, -1)}he`] : [`${w.slice(0, -1)}he`, `${w.slice(0, -1)}hi`];
  if (/[cg]ia$/.test(w)) return [STRESSED_IA.has(w) || /[aeiou][cg]ia$/.test(w) ? `${w.slice(0, -1)}e` : `${w.slice(0, -2)}e`];
  if (/a$/.test(w)) return feminine === null ? [`${w.slice(0, -1)}e`, `${w.slice(0, -1)}i`] : [w.slice(0, -1) + (feminine ? "e" : "i")];
  if (/ico$/.test(w) && !ICHI.has(w) && (w.match(/[aeiou]+/g)?.length ?? 0) > 2) return [`${w.slice(0, -1)}i`];
  if (/[^a]logo$/.test(w) && w !== "dialogo") return [`${w.slice(0, -1)}i`]; // psicologo, but catalogo
  if (/[cg]o$/.test(w)) return [`${w.slice(0, -1)}hi`];
  if (/io$/.test(w)) return [w.slice(0, -1)];
  return [`${w.slice(0, -1)}i`]; // libro, fiore
}

function feminineOf(w: string, noun: boolean): string {
  const special = noun ? FEMININE.get(w) : undefined;
  if (special) return special;
  if (/o$/.test(w)) return `${w.slice(0, -1)}a`;
  if (!noun) return w; // grande, felice
  if (/[ts]ore$/.test(w)) return `${w.slice(0, -3)}rice`;
  if (/iere$/.test(w)) return `${w.slice(0, -1)}a`;
  return w;
}

/** The forms before a noun: un bel giorno, un buon libro. */
const SHORT: Record<string, string[]> = { bello: ["bel", "bell'", "bei", "begli"], buono: ["buon"], grande: ["gran"], santo: ["san"] };

/** `feminine`: a noun with a form for women; null when that is not known. */
export function itForms(w: string, noun: boolean, gender: Gender | null, feminine: boolean | null): WordForm[] {
  if (noun) {
    const isF = gender === "feminine" ? true : gender === "masculine" ? false : null;
    const out: WordForm[] = plural(w, isF).map((form) => ({ form, kind: "plural" }));
    const other = feminine ?? (PEOPLE.has(w) || FEMININE.has(w) || /..[ts]ore$/.test(w));
    if (other && isF !== true) {
      const f = feminineOf(w, true);
      if (f !== w) out.push({ form: f, kind: "feminine" }, ...plural(f, true).map((form): WordForm => ({ form, kind: "femininePlural" })));
    }
    return out;
  }
  if (w === "vari" || w === "diversi") return [{ form: w.replace(/(?<=r)i$|(?<=s)i$/, w === "vari" ? "ie" : "e"), kind: "feminine" }];
  if (SAME.has(w)) return [];
  const f = feminineOf(w, false);
  const stem = plural(w, false)[0]!.replace(/i$/, "");
  const most = /[aeiou]$/.test(w) && !/(ore|ista)$/.test(w) ? ["o", "a", "i", "e"].map((e): WordForm => ({ form: `${stem}issim${e}`, kind: "superlative" })) : [];
  return [
    ...(f === w ? [] : [{ form: f, kind: "feminine" } as WordForm]),
    ...plural(w, /ista$/.test(w) ? null : false).map((form): WordForm => ({ form, kind: "plural" })),
    ...(f === w ? [] : plural(f, true).map((form): WordForm => ({ form, kind: "femininePlural" }))),
    ...(SHORT[w] ?? []).map((form): WordForm => ({ form, kind: "short" })),
    ...most,
  ];
}
