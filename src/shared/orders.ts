// The orders: titles for knowing the tenses of verbs, by the conjugation quiz (drill.ts). A verb
// counts for an order when one of the order's tenses is known. The compound tenses share an order,
// since a verb's participle gives all of them at once; so do other tenses made with the same form.
// Pure functions; the medals are SVG text with only the tags that party.ts can make.
import { knownIn, type Drills } from "./drill.ts";
import { LANGUAGES, type LangCode } from "./languages.ts";

/** The colour of the ribbon. */
type Ribbon = "red" | "blue" | "green" | "purple" | "teal";
type Symbol = "sun" | "hourglass" | "waves" | "arrow" | "fork" | "cloud" | "moon" | "bang" | "rings" | "loop" | "swap";
export interface Order {
  key: string;
  /** In the language learned, as the title. */
  name: string;
  ribbon: Ribbon;
  symbol: Symbol;
  tenses: readonly string[];
  /** Many verbs have no passive, the most common ones least of all. */
  anyVerbs?: true;
}
/** All orders with this ribbon in the first degree. */
export interface Grand {
  key: string;
  name: string;
  ribbon: Ribbon;
}

/** Verbs for the third, second and first degree. */
export const DEGREES = [5, 15, 40] as const;
/** 0: not earned; 1 is the third degree, 3 the first. */
export type Degree = 0 | 1 | 2 | 3;

const order = (key: string, name: string, ribbon: Ribbon, symbol: Symbol, tenses = key, more: Pick<Order, "anyVerbs"> = {}): Order => ({ key, name, ribbon, symbol, tenses: tenses.split(" "), ...more });

const ORDERS: Record<LangCode, readonly Order[]> = {
  es: [
    order("ind_present", "Orden del Presente", "red", "sun"),
    order("ind_preterite", "Orden del Pretérito perfecto simple", "red", "hourglass"),
    order("ind_imperfect", "Orden del Pretérito imperfecto", "red", "waves"),
    order("ind_future", "Orden del Futuro simple", "red", "arrow"),
    order("ind_conditional", "Orden del Condicional simple", "red", "fork"),
    order("subj_present", "Orden del Presente de subjuntivo", "blue", "cloud"),
    order("subj_imperfect", "Orden del Imperfecto de subjuntivo", "blue", "moon"),
    order("imperative", "Orden del Imperativo", "green", "bang"),
    order("compound", "Orden de los Tiempos compuestos", "purple", "rings", "ind_present_perfect ind_pluperfect ind_future_perfect ind_conditional_perfect subj_present_perfect subj_pluperfect"),
  ],
  fr: [
    order("ind_present", "Ordre du Présent", "red", "sun"),
    order("ind_imperfect", "Ordre de l’Imparfait", "red", "waves"),
    order("ind_preterite", "Ordre du Passé simple", "red", "hourglass"),
    order("ind_future", "Ordre du Futur simple", "red", "arrow"),
    order("cond_present", "Ordre du Conditionnel", "teal", "fork"),
    order("subj_present", "Ordre du Subjonctif", "blue", "cloud"),
    order("imperative", "Ordre de l’Impératif", "green", "bang"),
    order("compound", "Ordre des Temps composés", "purple", "rings", "ind_present_perfect ind_pluperfect ind_future_perfect subj_past cond_past"),
  ],
  en: [
    order("ind_present", "Order of the Present Simple", "red", "sun"),
    order("ind_past", "Order of the Past Simple", "red", "hourglass"),
    order("future", "Order of Will and Would", "teal", "arrow", "future conditional"),
    order("continuous", "Order of the Continuous Tenses", "purple", "loop",
      "present_continuous past_continuous future_continuous conditional_continuous present_perfect_continuous past_perfect_continuous future_perfect_continuous conditional_perfect_continuous"),
    order("perfect", "Order of the Perfect Tenses", "purple", "rings", "present_perfect past_perfect future_perfect conditional_perfect"),
    order("subjunctive", "Order of the Subjunctive", "blue", "cloud", "subj_present subj_past"),
    order("imperative", "Order of the Imperative", "green", "bang"),
  ],
  it: [
    order("ind_present", "Ordine del Presente", "red", "sun"),
    order("ind_imperfect", "Ordine dell’Imperfetto", "red", "waves"),
    order("ind_preterite", "Ordine del Passato remoto", "red", "hourglass"),
    order("ind_future", "Ordine del Futuro semplice", "red", "arrow"),
    order("cond_present", "Ordine del Condizionale", "teal", "fork"),
    order("subj_present", "Ordine del Congiuntivo presente", "blue", "cloud"),
    order("subj_imperfect", "Ordine del Congiuntivo imperfetto", "blue", "moon"),
    order("imperative", "Ordine dell’Imperativo", "green", "bang"),
    order("compound", "Ordine dei Tempi composti", "purple", "rings", "ind_present_perfect ind_pluperfect ind_future_perfect subj_past subj_pluperfect cond_past"),
  ],
  sv: [
    order("ind_present", "Presensorden", "red", "sun"),
    order("ind_past", "Preteritumorden", "red", "hourglass"),
    order("perfect", "Perfektorden", "purple", "rings", "ind_present_perfect ind_pluperfect"),
    order("future", "Futurumorden", "teal", "arrow", "future conditional conditional_perfect"),
    order("passive", "Passivorden", "blue", "swap", "pass_present pass_present_perfect pass_past pass_pluperfect", { anyVerbs: true }),
    order("imperative", "Imperativorden", "green", "bang"),
  ],
  nb: [
    order("ind_present", "Presensordenen", "red", "sun"),
    order("ind_past", "Preteritumsordenen", "red", "hourglass"),
    order("perfect", "Perfektumsordenen", "purple", "rings", "ind_present_perfect ind_pluperfect"),
    order("future", "Futurumsordenen", "teal", "arrow", "future conditional conditional_perfect"),
    order("passive", "Passivordenen", "blue", "swap", "pass_present pass_present_bli pass_past pass_present_perfect pass_pluperfect", { anyVerbs: true }),
    order("imperative", "Imperativordenen", "green", "bang"),
  ],
  de: [
    order("ind_present", "Orden des Präsens", "red", "sun"),
    order("ind_preterite", "Orden des Präteritums", "red", "hourglass"),
    order("perfect", "Orden des Perfekts", "purple", "rings", "ind_present_perfect ind_pluperfect subj_present_perfect subj_past_perfect"),
    order("future", "Orden des Futurs und der würde-Form", "teal", "arrow", "ind_future conditional"),
    order("subj_present", "Orden des Konjunktivs I", "blue", "cloud"),
    order("subj_past", "Orden des Konjunktivs II", "blue", "moon"),
    order("imperative", "Orden des Imperativs", "green", "bang"),
  ],
};
const GRANDS: Partial<Record<LangCode, readonly Grand[]>> = {
  es: [{ key: "grand_red", name: "Gran Maestría del Indicativo", ribbon: "red" }, { key: "grand_blue", name: "Gran Maestría del Subjuntivo", ribbon: "blue" }],
  fr: [{ key: "grand_red", name: "Grande Maîtrise de l’Indicatif", ribbon: "red" }],
  en: [{ key: "grand_red", name: "Grand Mastery of the Simple Tenses", ribbon: "red" }],
  it: [{ key: "grand_red", name: "Gran Maestria dell’Indicativo", ribbon: "red" }, { key: "grand_blue", name: "Gran Maestria del Congiuntivo", ribbon: "blue" }],
  de: [{ key: "grand_red", name: "Großmeisterschaft des Indikativs", ribbon: "red" }, { key: "grand_blue", name: "Großmeisterschaft des Konjunktivs", ribbon: "blue" }],
};
/** The third, second and first degree. */
const DEGREE_NAMES: Record<LangCode, readonly [string, string, string]> = {
  es: ["tercer grado", "segundo grado", "primer grado"],
  fr: ["troisième degré", "deuxième degré", "premier degré"],
  en: ["third degree", "second degree", "first degree"],
  it: ["terzo grado", "secondo grado", "primo grado"],
  sv: ["tredje graden", "andra graden", "första graden"],
  nb: ["tredje grad", "andre grad", "første grad"],
  de: ["dritter Grad", "zweiter Grad", "erster Grad"],
};
/** The ten most common irregular verbs: the first degree takes all of them. */
export const IRREGULAR: Record<LangCode, readonly string[]> = {
  es: ["ser", "estar", "tener", "hacer", "ir", "decir", "ver", "dar", "poner", "venir"],
  fr: ["être", "avoir", "faire", "aller", "dire", "voir", "venir", "prendre", "mettre", "savoir"],
  en: ["be", "have", "do", "go", "say", "get", "make", "know", "take", "see"],
  it: ["essere", "avere", "fare", "andare", "dire", "vedere", "venire", "stare", "dare", "sapere"],
  sv: ["vara", "ha", "göra", "gå", "säga", "se", "komma", "få", "ta", "ge"],
  nb: ["være", "ha", "gjøre", "gå", "si", "se", "komme", "få", "ta", "gi"],
  de: ["sein", "haben", "werden", "gehen", "sehen", "geben", "kommen", "nehmen", "finden", "wissen"],
};

export const ordersOf = (code: LangCode): readonly Order[] => ORDERS[code];

export interface Standing {
  order: Order;
  degree: Degree;
  /** Verbs known in it. */
  verbs: number;
  /** Verbs for the next degree; null in the first. */
  next: number | null;
  /** Irregular verbs still to learn, when only they are missing for the first degree. */
  missing: string[];
}
export interface GrandStanding {
  grand: Grand;
  done: number;
  of: number;
}

/** How far the user is in every order of a language. */
export function standings(drills: Drills, code: LangCode): Standing[] {
  const lang = LANGUAGES[code];
  const start = `${code}:`;
  const lemmas = Object.keys(drills).flatMap((k) => (k.startsWith(start) ? k.slice(start.length) : []));
  return ORDERS[code].map((o) => {
    const known = new Set(lemmas.filter((lemma) => knownIn(drills, lang, lemma, o.tenses) > 0));
    const verbs = known.size;
    const missing = o.anyVerbs ? [] : IRREGULAR[code].filter((v) => !known.has(v));
    const reached = DEGREES.filter((n) => verbs >= n).length;
    const degree = (reached === 3 && missing.length ? 2 : reached) as Degree;
    return { order: o, degree, verbs, next: degree === 3 ? null : DEGREES[degree], missing: reached === 3 ? missing : [] };
  });
}

export const grandStandings = (all: readonly Standing[], code: LangCode): GrandStanding[] =>
  (GRANDS[code] ?? []).map((grand) => {
    const own = all.filter((s) => s.order.ribbon === grand.ribbon);
    return { grand, done: own.filter((s) => s.degree === 3).length, of: own.length };
  });

export const degreeName = (code: LangCode, degree: Degree): string => (degree ? DEGREE_NAMES[code][degree - 1]! : "");

/** The earned orders, the best first; the same degree in the order of the list. */
export const earnedOrders = (all: readonly Standing[]): Standing[] => all.filter((s) => s.degree).sort((a, b) => b.degree - a.degree);

export interface Title {
  key: string;
  name: string;
  /** Of an order; a grand title has none. */
  degree: string;
}
/** The raven's title: the one chosen, while it is earned, or else the best. */
export function titleOf(drills: Drills, code: LangCode, chosen?: string): Title | null {
  const all = standings(drills, code);
  const titles: Title[] = [
    ...grandStandings(all, code).flatMap(({ grand, done, of }) => (done === of ? { key: grand.key, name: grand.name, degree: "" } : [])),
    ...earnedOrders(all).map((s) => ({ key: s.order.key, name: s.order.name, degree: degreeName(code, s.degree) })),
  ];
  return titles.find((t) => t.key === chosen) ?? titles[0] ?? null;
}

/** The orders that rose with what was just practised. */
export function risen(before: Drills, now: Drills, code: LangCode): Standing[] {
  const had = standings(before, code);
  return standings(now, code).filter((s, i) => s.degree > had[i]!.degree);
}

// ---- The medals ----

const RIBBONS: Record<Ribbon, readonly [string, string]> = {
  red: ["#b3303a", "#8c2029"],
  blue: ["#2b6cb0", "#1d4f86"],
  green: ["#2f7d4f", "#205a38"],
  purple: ["#7a4fa0", "#583778"],
  teal: ["#1f8a8a", "#146262"],
};
/** The metal, its edge, and what is engraved: bronze, silver and gold. */
const METALS = [["#f1f1f1", "#cfcfcf", "#a8a8a8"], ["#c98a5a", "#96592f", "#5a3014"], ["#d3d8de", "#8d96a1", "#3c444e"], ["#f0bd45", "#bd8414", "#5e3f04"]] as const;

const stroke = (ink: string, d: string, width = 2.6) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const disc = (ink: string, x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}"/>`;
const SYMBOLS: Record<Symbol, (ink: string) => string> = {
  sun: (c) => disc(c, 24, 38, 4) + stroke(c, "M24 29.5v-1M24 47.5v-1M15.5 38h-1M33.5 38h-1M18 32l-.7-.7M30.7 44.7l-.7-.7M18 44l-.7.7M30.7 31.3l-.7.7", 2.4),
  hourglass: (c) => stroke(c, "M18 30h12M18 46h12M19 30c0 5 10 11 10 16M29 30c0 5-10 11-10 16", 2.3),
  waves: (c) => stroke(c, "M15 35c3-4 6-4 9 0s6 4 9 0M15 42c3-4 6-4 9 0s6 4 9 0"),
  arrow: (c) => stroke(c, "M16.5 45l14-14M22 30.5h9v9"),
  fork: (c) => stroke(c, "M24 47v-8l-7-8M24 39l7-8"),
  cloud: (c) => `<path d="M18 44a4.5 4.5 0 0 1 0-9 6.5 6.5 0 0 1 12.5 0 4.5 4.5 0 0 1 0 9z" fill="${c}"/>`,
  moon: (c) => `<path d="M27 29a9 9 0 1 0 5 13 8 8 0 0 1-5-13z" fill="${c}"/>`,
  bang: (c) => stroke(c, "M24 29.5v10", 3.4) + disc(c, 24, 46, 2.1),
  rings: (c) => [20, 28].map((x) => `<circle cx="${x}" cy="38" r="5.5" fill="none" stroke="${c}" stroke-width="2.5"/>`).join(""),
  loop: (c) => stroke(c, "M31 34a8 8 0 1 0 1 6M32 29v5.5h-5.5"),
  swap: (c) => stroke(c, "M16 34h15M27 30l4 4-4 4M32 43h-15M21 39l-4 4 4 4", 2.3),
};
const STAR = "M24 27.5l3.200 6.900 7.5.9-5.5 5.200 1.400 7.400-6.600-3.700-6.600 3.700 1.400-7.400-5.5-5.200 7.5-.9z";

/** A medal as SVG text: the ribbon for the mood, the symbol for the tense, metal and dots for the
 *  degree; grey until it is earned. Hidden from screen readers. */
function medal(ribbon: Ribbon, engraved: (ink: string) => string, degree: Degree): string {
  const [light, dark] = degree ? RIBBONS[ribbon] : ["#dcdcdc", "#cfcfcf"];
  const [metal, edge, ink] = METALS[degree]!;
  const dots = Array.from({ length: degree }, (_, i) => disc(edge, 24 + (i - (degree - 1) / 2) * 7, 60.5, 2.6)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 0 36 66" aria-hidden="true"><path d="M13 0h22v14l-11 9-11-9z" fill="${light}"/><path d="M20 0h8v20l-4 3-4-3z" fill="${dark}"/>` +
    disc(edge, 24, 38, 16) + disc(metal, 24, 38, 13.5) + engraved(ink) + dots + `</svg>`;
}
export const orderMedal = (o: Order, degree: Degree): string => medal(o.ribbon, SYMBOLS[o.symbol], degree);
export const grandMedal = (g: Grand, earned: boolean): string => medal(g.ribbon, (c) => `<path d="${STAR}" fill="${c}"/>`, earned ? 3 : 0);
