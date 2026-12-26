// The conjugation quiz: its questions, and how well the user knows each tense of a verb.
// Pure functions; the screens are in src/drill-view.ts.
//
// - Every tense has 0 to 10 points, apart from the points of the word (strength.ts): one is
//   about its meaning, the other about its forms.
// - All forms of a tense put in place give 5 points, once a day. All of them written give 10.
//   Mistakes take nothing.
// - A compound tense is not practised as a whole: it is known when both of its parts are, the
//   auxiliary in its tense (he, has, ha...), shared by all verbs, and the verb's participle.
// - English has few forms: persons with the same one share a place, and a compound tense is known
//   when its auxiliary (will have been) and the verb's form after it (going) both are.
// - Tenses hardly ever met (RARE) can't be missed: they don't count for a verb's score.
import { auxiliariesOf, auxiliaryOf, auxiliaryTable, auxiliaryWords, compoundsOf, DE_WERDEN, elide, fullTable, isPronominal, personIndex, plainVerb, rows, takesBe, type VerbTable } from "./conjugate.ts";
import type { Place } from "./find-verb.ts";
import { isLangCode, type LangCode, type Language, type Mood } from "./languages.ts";
import { shuffle } from "./quiz.ts";
import { seenInGerman } from "./seen-de.ts";
import { seenInEnglish } from "./seen-en.ts";
import { seenInNordic } from "./seen-nordic.ts";

/** What was practised of a part of a verb: a simple tense, or the participle. */
export interface PartDrills {
  /** The first days it was put in place without a mistake: as many as count. */
  days: string[];
  /** The first day it was written without a mistake. */
  written?: string;
}
export interface VerbDrills {
  parts: Record<string, PartDrills>;
  /** Takes être, essere: this decides whose tenses its compound tenses go by. */
  etre?: true;
}
/** By "language:lemma". */
export type Drills = Readonly<Record<string, VerbDrills>>;

export const FULL = 10;
const PLACED = 5;
const DAYS = FULL / PLACED;

/** Verbs with one or two forms and no other tenses. */
const MODALS: Partial<Record<LangCode, ReadonlySet<string>>> = {
  en: new Set("can may must ought shall should will would".split(" ")),
  sv: new Set("måste ska böra".split(" ")),
  de: new Set("können müssen dürfen sollen wollen mögen möchten würde".split(" ")),
  nb: new Set("kunne burde måtte skal skulle vil ville tørre".split(" ")),
};
/** Whether there is a quiz for this language, and for this verb. */
export const canDrill = (code: string, lemma = ""): boolean => isLangCode(code) && !MODALS[code]?.has(lemma);

const RARE: Record<string, readonly string[]> = {
  es: ["ind_past_anterior", "subj_future", "subj_future_perfect"],
  fr: ["ind_past_anterior", "subj_imperfect", "subj_pluperfect", "imperative_past"],
  it: ["ind_past_anterior"],
  de: ["ind_future_perfect"],
};

/** The tenses that count, by mood. */
export const countedMoods = (lang: Language): Mood[] =>
  lang.moods.map((m) => ({ ...m, forms: m.forms.filter((f) => !RARE[lang.code]?.includes(f)) }));

/** Tenses in a few letters, for the wheel and the grid. */
const SHORT: Record<string, Record<string, string>> = {
  es: {
    ind_present: "Pres.", ind_present_perfect: "P. comp.", ind_imperfect: "Imperf.", ind_pluperfect: "Plusc.", ind_preterite: "P. simple",
    ind_future: "Fut.", ind_future_perfect: "F. comp.", ind_conditional: "Cond.", ind_conditional_perfect: "C. comp.",
    subj_present: "Pres.", subj_present_perfect: "P. comp.", subj_imperfect: "Imperf.", subj_pluperfect: "Plusc.", imperative: "Imper.",
  },
  fr: {
    ind_present: "Prés.", ind_present_perfect: "P. comp.", ind_imperfect: "Imparf.", ind_pluperfect: "Pl.-q.-p.", ind_preterite: "P. simple",
    ind_future: "Fut.", ind_future_perfect: "F. ant.", subj_present: "Prés.", subj_past: "Passé", cond_present: "Prés.", cond_past: "Passé",
    imperative: "Impér.",
  },
  it: {
    ind_present: "Pres.", ind_present_perfect: "P. pross.", ind_imperfect: "Imperf.", ind_pluperfect: "Trap. p.", ind_preterite: "P. rem.",
    ind_future: "Fut.", ind_future_perfect: "F. ant.", subj_present: "Pres.", subj_past: "Pass.", subj_imperfect: "Imperf.", subj_pluperfect: "Trap.",
    cond_present: "Pres.", cond_past: "Pass.", imperative: "Imper.",
  },
  sv: {
    ind_present: "Pres.", ind_present_perfect: "Perf.", ind_past: "Pret.", ind_pluperfect: "Pluskv.", future: "Fut.", conditional: "Kond.",
    conditional_perfect: "K. perf.", pass_present: "Pres.", pass_present_perfect: "Perf.", pass_past: "Pret.", pass_pluperfect: "Pluskv.", imperative: "Imper.",
  },
  nb: {
    ind_present: "Pres.", ind_present_perfect: "Pr. perf.", ind_past: "Pret.", ind_pluperfect: "Pt. perf.", future: "Fut.", conditional: "Kond.",
    conditional_perfect: "K. perf.", pass_present: "Pres. -s", pass_present_bli: "Pres. bli", pass_past: "Pret.", pass_present_perfect: "Pr. perf.",
    pass_pluperfect: "Pt. perf.", imperative: "Imper.",
  },
  de: {
    ind_present: "Präs.", ind_present_perfect: "Perf.", ind_preterite: "Prät.", ind_pluperfect: "Plusq.", ind_future: "Fut. I", ind_future_perfect: "Fut. II",
    subj_present: "K. I", subj_present_perfect: "K. I Pf.", subj_past: "K. II", subj_past_perfect: "K. II Vg.", conditional: "würde", imperative: "Imper.",
  },
  en: {
    ind_present: "Present", present_continuous: "Pr. cont.", present_perfect: "Pr. perf.", present_perfect_continuous: "Pr. p. c.",
    ind_past: "Past", past_continuous: "Past cont.", past_perfect: "Past perf.", past_perfect_continuous: "Past p. c.",
    future: "Future", future_continuous: "Fut. cont.", future_perfect: "Fut. perf.", future_perfect_continuous: "Fut. p. c.",
    conditional: "Cond.", conditional_continuous: "Cond. cont.", conditional_perfect: "Cond. perf.", conditional_perfect_continuous: "Cond. p. c.",
    subj_present: "Subj. pres.", subj_past: "Subj. past", imperative: "Imper.",
  },
};
export const shortName = (lang: Language, tense: string): string => SHORT[lang.code]?.[tense] ?? tense;
/** The same under the name of its mood, where there is less room. */
export const columnName = (lang: Language, tense: string): string => {
  if (lang.code !== "en" || tense === "imperative") return shortName(lang, tense);
  if (tense.startsWith("subj_")) return tense === "subj_past" ? "Past" : "Pres.";
  return /_perfect_continuous$/.test(tense) ? "P. c." : /_continuous$/.test(tense) ? "Cont." : /_perfect$/.test(tense) ? "Perf." : "Simp.";
};

/** Moods in a few letters, for the buttons on a phone. */
const SHORT_MOODS: Record<string, string> = {
  Indicativo: "Ind.", Subjuntivo: "Subj.", Imperativo: "Imper.",
  Indicatif: "Ind.", Subjonctif: "Subj.", Conditionnel: "Cond.", Impératif: "Impér.",
  Aktiv: "Akt.", Passiv: "Pass.", Imperativ: "Imper.",
  Indikativ: "Ind.", Konjunktiv: "Konj.",
  Congiuntivo: "Cong.", Condizionale: "Cond.",
  Present: "Pres.", Past: "Past", Future: "Fut.", Conditional: "Cond.", Subjunctive: "Subj.", Imperative: "Imper.",
};
export const shortMood = (name: string): string => SHORT_MOODS[name] ?? name;
export const fullName = (lang: Language, form: string): string => lang.verbForms.find((f) => f.code === form)?.name ?? form;

export const participleOf = (lang: Language): string => (lang.code === "es" ? "participle" : "past_participle");
const baseOf = (lang: Language, tense: string) => lang.verbForms.find((f) => f.code === tense)?.compoundOf;

/** The parts that get points: the tenses of one word that count, and the participle. In English
 *  also each auxiliary, by its tense, and the forms that follow them. */
export const isPart = (lang: Language, part: string): boolean => {
  const counts = countedMoods(lang).some((m) => m.forms.includes(part));
  if (compoundsOf(lang)) return counts || lang.nonFinite.forms.includes(part) || Object.values(compoundsOf(lang)!).some(([, own]) => own === part);
  if (lang.code === "de" && part === "infinitive") return true; // wird rufen
  return part === participleOf(lang) || (!baseOf(lang, part) && counts);
};

/** The two parts of a compound tense: the auxiliary's, shared by all verbs, and the verb's own. */
function partsOf(lang: Language, lemma: string, tense: string, etre?: boolean): { aux: string; auxPart: string; own: string } | null {
  const base = baseOf(lang, tense);
  if (!base) return null;
  const worded = compoundsOf(lang)?.[tense];
  if (worded) return { aux: base, auxPart: tense, own: worded[1] };
  if (lang.code === "de" && DE_WERDEN[tense]) return { aux: "werden", auxPart: base, own: DE_WERDEN[tense] === "infinitive" ? "infinitive" : participleOf(lang) };
  return { aux: auxiliaryOf(lang, lemma, etre), auxPart: base, own: participleOf(lang) };
}

// ---- Points ----

export const drillKey = (code: string, lemma: string): string => `${code}:${lemma}`;

export function partPoints(drills: Drills, code: string, lemma: string, part: string): number {
  const p = drills[drillKey(code, lemma)]?.parts[part];
  return p ? (p.written ? FULL : Math.min(FULL, p.days.length * PLACED)) : 0;
}

export function tensePoints(drills: Drills, lang: Language, lemma: string, tense: string): number {
  const parts = partsOf(lang, lemma, tense, drills[drillKey(lang.code, lemma)]?.etre);
  if (!parts) return partPoints(drills, lang.code, lemma, tense);
  return Math.min(partPoints(drills, lang.code, parts.aux, parts.auxPart), partPoints(drills, lang.code, lemma, parts.own));
}

/** How many of these tenses the user knows. */
export const knownIn = (drills: Drills, lang: Language, lemma: string, tenses: readonly string[]): number =>
  tenses.filter((f) => tensePoints(drills, lang, lemma, f) >= FULL).length;

/** The first tense not known yet, in the order of the table. */
export const nextTense = (drills: Drills, lang: Language, lemma: string): string => {
  const all = countedMoods(lang).flatMap((m) => m.forms);
  return all.find((f) => tensePoints(drills, lang, lemma, f) < FULL) ?? all[0]!;
};

/** A verb's record after a round without mistakes in one part. */
export function withResult(have: VerbDrills | undefined, part: string, day: string, written: boolean, etre: boolean): VerbDrills {
  const now = have?.parts[part] ?? { days: [] };
  const next: PartDrills = written ? { ...now, written: now.written ?? day } : { ...now, days: firstDays([...now.days, day]) };
  return { parts: { ...have?.parts, [part]: next }, ...(etre || have?.etre ? { etre: true as const } : {}) };
}

const firstDays = (days: readonly string[]) => [...new Set(days)].sort().slice(0, DAYS);

/** What two devices know of one verb, together. */
export function mergeDrills(a: VerbDrills | undefined, b: VerbDrills): VerbDrills {
  if (!a) return b;
  const parts = { ...a.parts };
  for (const [part, theirs] of Object.entries(b.parts)) {
    const mine = parts[part];
    const written = [mine?.written, theirs.written].filter((d) => d !== undefined).sort()[0];
    parts[part] = { days: firstDays([...(mine?.days ?? []), ...theirs.days]), ...(written ? { written } : {}) };
  }
  return { parts, ...(a.etre || b.etre ? { etre: true as const } : {}) };
}

const isDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d);
/** A record from the server, checked; null when it is not one. */
export function readDrills(raw: unknown): VerbDrills | null {
  const r = raw as { parts?: unknown; etre?: unknown } | null;
  if (!r || typeof r !== "object" || !r.parts || typeof r.parts !== "object") return null;
  const parts: Record<string, PartDrills> = {};
  for (const [part, v] of Object.entries(r.parts as Record<string, Partial<PartDrills> | null>)) {
    if (!/^[a-z_]{1,40}$/.test(part) || !v || !Array.isArray(v.days)) continue;
    parts[part] = { days: firstDays(v.days.filter(isDay)), ...(isDay(v.written) ? { written: v.written } : {}) };
  }
  return { parts, ...(r.etre === true ? { etre: true as const } : {}) };
}

// ---- Questions ----

/** A line to fill: "yo ___". Any of the answers is right (tuviera, tuviese). */
export interface Slot {
  label: string;
  answers: string[];
}

/** English: one place for all persons with the same form, "I/you/we/they"; when that is
 *  everyone, "he/she/it", where the ending would be if there was one. */
function together(slots: Slot[]): Slot[] {
  const groups = new Map<string, Slot[]>();
  for (const s of slots) groups.set(s.answers.join(), [...(groups.get(s.answers.join()) ?? []), s]);
  if (groups.size === 1 && slots.length === 6) return [slots[2]!];
  return [...groups.values()].map((same) => {
    const lead = /^(if|that) /.exec(same[0]!.label)?.[0] ?? "";
    return { label: lead + [...new Set(same.map((s) => s.label.slice(lead.length)))].join("/"), answers: same[0]!.answers };
  });
}

/** The word before a form that is the same for all persons: "jag skriver", "det skrivs". */
const leadOf = (lang: Language, tense: string) =>
  tense.startsWith("imperative") ? lang.imperativePronouns[1]! : tense.startsWith("pass_") ? "det" : lang.pronouns[0]!;

function slotsOf(lang: Language, table: VerbTable, tense: string): Slot[] {
  const full = fullTable(lang, table);
  const slots = rows(lang, tense, full, table.lemma).map(({ person, text }) => {
    const cell = full[tense]![person ?? 0]!;
    if (person === null) return { label: leadOf(lang, tense), answers: cell.split(" / ") };
    const label = tense.startsWith("imperative") ? lang.imperativePronouns[person] || `(${lang.pronouns[person]})` : text.slice(0, text.length - cell.length).trim();
    return { label, answers: cell.split(" / ") };
  });
  return lang.code === "en" ? together(slots) : slots;
}

/** One part to practise. */
export interface Drill {
  lemma: string;
  part: string;
  slots: Slot[];
  /** The forms to choose from: those of the slots and a few that are wrong. */
  pool: string[];
}

export interface Round {
  tense: string;
  /** The forms of the tense, or of the auxiliary in a compound tense. */
  forms: Drill | null;
  /** The participle, or in English the form after the auxiliary, for a compound tense: one slot. */
  participle: Drill | null;
}

const WRONG_FORMS = 3;

function formsDrill(lang: Language, table: VerbTable, tense: string, random: () => number): Drill {
  const slots = slotsOf(lang, table, tense);
  const right = new Set(slots.flatMap((s) => s.answers));
  const others = [...countedMoods(lang).flatMap((m) => m.forms), ...(compoundsOf(lang) ? lang.nonFinite.forms : [])]
    .filter((f) => f !== tense && !baseOf(lang, f))
    .flatMap((f) => table.forms[f] ?? [])
    .flatMap((f) => f.split(" / "))
    .filter((f) => f && !right.has(f));
  const wrong = shuffle([...new Set(others)], random).slice(0, WRONG_FORMS);
  return { lemma: table.lemma, part: tense, slots, pool: shuffle([...slots.map((s) => s.answers[0]!), ...wrong], random) };
}

const onePerson = (lang: Language, tense: string) => !lang.verbForms.find((f) => f.code === tense)?.finite;

const everyone = (aux: string) => {
  const each = aux.split("|");
  return [0, 1, 2, 3, 4, 5].map((i) => each[i] ?? each[0]!);
};

/** The auxiliary of a tense that has the same one for every verb: "he/she/it ___": will have been. */
function wordedAuxiliary(lang: Language, tense: string, random: () => number): Drill {
  const compounds = compoundsOf(lang)!;
  const slots = onePerson(lang, tense)
    ? [{ label: leadOf(lang, tense), answers: auxiliaryWords(lang, compounds[tense]![0]) }]
    : together(everyone(compounds[tense]![0]).map((aux, i) => ({ label: lang.pronouns[i]!, answers: [aux] })));
  const right = slots.map((s) => s.answers[0]!);
  const others = [...new Set(Object.values(compounds).map(([aux]) => everyone(aux)[2]!))].filter((aux) => !right.includes(aux));
  return { lemma: baseOf(lang, tense)!, part: tense, slots, pool: shuffle([...right, ...shuffle(others, random).slice(0, WRONG_FORMS)], random) };
}

/** The verb's form after it: "he/she/it will have been ___": going. */
function wordedForm(lang: Language, table: VerbTable, tense: string, random: () => number): Drill {
  const [aux, part] = compoundsOf(lang)![tense]!;
  if (onePerson(lang, tense)) {
    const answers = table.forms[part]![0]!.split(" / ");
    const forms = ["supine", "ind_past", "infinitive", "past_participle", "ind_present"];
    const others = [...(tense.startsWith("pass_") ? ["pass_past", "pass_infinitive"] : []), ...forms].map((f) => table.forms[f]?.[0]?.split(" / ")[0] ?? "");
    const wrong = [...new Set(others)].filter((f) => f && !answers.includes(f)).slice(0, WRONG_FORMS);
    return { lemma: table.lemma, part, slots: [{ label: `${leadOf(lang, tense)} ${aux}`, answers }], pool: shuffle([answers[0]!, ...wrong], random) };
  }
  const split = (form: string, i = 0) => (table.forms[form]?.[i] ?? "").split(" / ");
  const answers = split(part);
  const others = [split(part === "ing_form" ? "past_participle" : "ing_form")[0]!, split("ind_past", 2)[0]!, split("infinitive")[0]!, split("ind_present", 2)[0]!];
  const wrong = [...new Set(others)].filter((f) => f && !answers.includes(f)).slice(0, WRONG_FORMS);
  return { lemma: table.lemma, part, slots: [{ label: `${lang.pronouns[2]} ${everyone(aux)[2]}`, answers }], pool: shuffle([answers[0]!, ...wrong], random) };
}

/** Verbs that take "to have" with an object and "to be" without: neither is wrong. */
const EITHER = new Set(("accourir apparaître demeurer descendre disparaître entrer expirer monter passer rentrer ressusciter retourner sortir " +
  "correre salire risalire scendere passare finire cominciare iniziare terminare cambiare crescere vivere sopravvivere migliorare peggiorare aumentare diminuire continuare " +
  "fahren fliegen ziehen umziehen einziehen ausziehen tanzen reiten schwimmen klettern segeln springen laufen rennen brechen einbrechen ausbrechen abbrechen biegen abbiegen treten schmelzen verderben " +
  "stoßen zusammenstoßen anstoßen starten heilen ersticken folgen landen liegen sitzen stehen hängen eilen rasen reißen " +
  "durare piovere nevicare saltare volare guarire invecchiare ingrassare dimagrire affondare bruciare raddoppiare variare appartenere arrossire").split(" "));
/** Spanish verbs with two participles for compound tenses. */
const TWO_PARTICIPLES: readonly string[][] = [["imprimido", "impreso"], ["freído", "frito"], ["proveído", "provisto"]];

/** "er/sie/es ___": hat gerufen; "er/sie/es wird ___": rufen. */
function germanDrill(lang: Language, table: VerbTable, tense: string, random: () => number): Drill {
  const full = fullTable(lang, table);
  const { lemma } = table;
  const right = full[tense]![2]!;
  const pp = table.forms.past_participle?.[0] ?? "";
  const infinitive = plainVerb("de", table.forms.infinitive?.[0] ?? lemma);
  const self = isPronominal(lang, lemma) ? " sich" : "";
  if (DE_WERDEN[tense]) {
    const lead = right.slice(0, right.length - infinitive.length).trim();
    const now = (table.forms.ind_present?.[2] ?? "").replace(/ sich\b/, "");
    const wrong = [pp, now, (table.forms.ind_preterite?.[2] ?? "").replace(/ sich\b/, "")].filter((f) => f && f !== infinitive);
    return { lemma, part: "infinitive", slots: [{ label: `${lang.pronouns[2]} ${lead}`, answers: [infinitive] }], pool: shuffle([...new Set([infinitive, ...wrong])], random) };
  }
  const own = auxiliaryOf(lang, lemma, takesBe(table));
  const other = auxiliariesOf(lang.code)!.find((a) => a !== own)!;
  const join = (aux: string, verb: string) => `${auxiliaryTable(aux).forms[baseOf(lang, tense)!]![2]}${self} ${verb}`;
  const wrong = [...(EITHER.has(lemma) ? [] : [join(other, pp)]), ...(infinitive === pp ? [] : [join(own, infinitive)])];
  return { lemma, part: participleOf(lang), slots: [{ label: lang.pronouns[2]!, answers: [right] }], pool: shuffle([right, ...wrong], random) };
}

function participleDrill(lang: Language, table: VerbTable, tense: string, random: () => number): Drill {
  if (lang.code === "de") return germanDrill(lang, table, tense, random);
  const part = participleOf(lang);
  const { lemma } = table;
  const pp = table.forms[part]?.[0] ?? "";
  const base = baseOf(lang, tense)!;
  if (lang.code === "es") {
    const aux = auxiliaryTable("haber").forms[base]![2]!;
    const label = `${lang.pronouns[2]} ${isPronominal(lang, lemma) ? "se " : ""}${aux}`;
    const answers = [...new Set([pp, ...(TWO_PARTICIPLES.find((two) => two.includes(pp)) ?? [])])];
    const wrong = [pp.replace(/o$/, "a"), table.forms.gerund?.[0] ?? "", table.forms.infinitive?.[0] ?? ""];
    // A pronominal verb's gerund has its pronoun behind it: acordándose.
    const options = [pp, ...wrong.map((w) => w.replace(/(?<=r|ndo)se$/, "").replace(/ándo$/, "ando").replace(/iéndo$/, "iendo"))];
    return { lemma, part, slots: [{ label, answers }], pool: shuffle([...new Set(options.filter(Boolean))].slice(0, 3), random) };
  }
  // French, Italian: which auxiliary is part of the answer.
  const pronominal = isPronominal(lang, lemma);
  const own = auxiliaryOf(lang, lemma, takesBe(table));
  const other = auxiliariesOf(lang.code)!.find((a) => a !== own)!;
  const form = (aux: string) => auxiliaryTable(aux).forms[base]![2]!;
  const self = (verb: string) => (!pronominal ? verb : lang.code === "fr" ? elide("se", verb) : `si ${verb}`);
  const join = (aux: string, verb: string) => self(`${form(aux)} ${verb}`);
  const right = join(own, pp);
  const infinitive = plainVerb(lang.code, table.forms.infinitive?.[0] ?? lemma);
  const wrong = [...(EITHER.has(lemma) ? [] : [join(other, pp)]), join(own, infinitive)];
  const subjunctive = tense.startsWith("subj_");
  const label = lang.code === "fr" ? (subjunctive ? "qu'il" : "il") : subjunctive ? "che lui" : "lui";
  return { lemma, part, slots: [{ label, answers: [right] }], pool: shuffle([...new Set([right, ...wrong])], random) };
}

/** What to practise of a tense: of a compound one only the part not known yet, or both when
 *  both are. */
export function roundOf(lang: Language, table: VerbTable, tense: string, drills: Drills, random: () => number = Math.random): Round {
  const parts = partsOf(lang, table.lemma, tense, takesBe(table));
  if (!parts) return { tense, forms: formsDrill(lang, table, tense, random), participle: null };
  const { aux, auxPart, own } = parts;
  const worded = compoundsOf(lang) !== undefined;
  const known = [partPoints(drills, lang.code, aux, auxPart), partPoints(drills, lang.code, table.lemma, own)].map((p) => p >= FULL);
  const both = known[0] === known[1];
  return {
    tense,
    forms: both || !known[0] ? (worded ? wordedAuxiliary(lang, tense, random) : formsDrill(lang, auxiliaryTable(aux), auxPart, random)) : null,
    participle: both || !known[1] ? (worded ? wordedForm : participleDrill)(lang, table, tense, random) : null,
  };
}

/** Words that may stand between a French or Italian auxiliary and its participle. */
const BETWEEN = new Set("già mai sempre ancora più anche appena molto bene poi solo pas plus jamais rien bien mal déjà toujours encore beaucoup trop peu tout tous aussi il elle on nous vous ils elles t y".split(" "));

/** Where a word of a verb is in the table. A participle right after its auxiliary is part of
 *  a compound tense: "han tenido". Forms without person give nothing. */
export function placesSeen(lang: Language, table: VerbTable, places: readonly Place[], word: string, sentence: string): Place[] {
  const order = lang.moods.flatMap((m) => m.forms);
  const sorted = (list: Place[]) => {
    const rank = (p: Place) => order.indexOf(p.form) + (RARE[lang.code]?.includes(p.form) ? 100 : 0);
    return list.sort((a, b) => rank(a) - rank(b));
  };
  if (lang.code === "en") return sorted(seenInEnglish(places, word, sentence));
  if (lang.code === "de") return sorted(seenInGerman(lang, table, places, word, sentence));
  if (compoundsOf(lang)) return sorted(seenInNordic(lang, places, word, sentence));
  if (places.some((p) => p.form === participleOf(lang))) {
    const words: string[] = sentence.toLowerCase().normalize("NFC").replace(/\b(j|l|m|t|s|n|d|qu|c|v)['’]/g, "$1 ").match(/[\p{L}\p{M}]+/gu) ?? [];
    const aux = auxiliaryTable(auxiliaryOf(lang, table.lemma, takesBe(table)));
    const w = word.toLowerCase().normalize("NFC");
    for (let at = words.indexOf(w); at >= 0; at = words.indexOf(w, at + 1)) {
      let i = at - 1;
      if (lang.code !== "es") while (i > at - 4 && (BETWEEN.has(words[i] ?? "") || /mente?$/.test(words[i] ?? ""))) i--;
      const before = words[i];
      const found = lang.verbForms.flatMap((f) =>
        f.finite && f.compoundOf ? (aux.forms[f.compoundOf] ?? []).flatMap((x, person) => (x && x === before ? [{ form: f.code, person }] : [])) : [],
      );
      if (found.length) return sorted(found);
    }
  }
  return sorted(places.filter((p) => p.person !== null));
}

export interface Naming {
  /** The tenses to choose from. */
  tenses: { form: string; right: boolean }[];
  /** All that are right, shown or not. */
  right: string[];
}

/** Which tense is this? Up to two right answers among four: "hablamos" is present and past. */
export function namingOf(lang: Language, places: readonly Place[], random: () => number = Math.random): Naming | null {
  const right = [...new Set(places.map((p) => p.form))];
  if (!right.length) return null;
  const others = countedMoods(lang).flatMap((m) => m.forms).filter((f) => !right.includes(f));
  const shown = right.slice(0, 2);
  const tenses = [...shown.map((form) => ({ form, right: true })), ...shuffle(others, random).slice(0, 4 - shown.length).map((form) => ({ form, right: false }))];
  return { tenses: shuffle(tenses, random), right };
}

const tidy = (s: string) => s.trim().toLowerCase().normalize("NFC").replace(/’/g, "'").replace(/\s+/g, " ");
const bare = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/œ/g, "oe").replace(/ø/g, "o").replace(/æ/g, "ae");

/** German ä is another letter than a (fahrt, fährt), but it may be written ae. */
const spelledOut = (s: string) => s.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");

/** "almost" when only accents are wrong. The pronoun may be written too. */
export function judge({ label, answers }: Slot, given: string, code = ""): "right" | "almost" | "wrong" {
  const plain = tidy(given);
  const lead = tidy(label);
  const w = plain.startsWith(lead) && !lead.startsWith("(") ? plain.slice(lead.length).trim() : plain;
  if (answers.some((a) => tidy(a) === w)) return "right";
  const like = code === "de" ? spelledOut : bare;
  return answers.some((a) => like(tidy(a)) === like(w)) ? "almost" : "wrong";
}

/** The place of a looked-up form, as places have it. */
export const placeOf = (verb: Parameters<typeof personIndex>[0]): Place[] => (verb ? [{ form: verb.form, person: personIndex(verb) }] : []);
