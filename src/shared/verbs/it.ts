// Italian verbs: the rules for the three groups with their spelling changes (cerchi, mangerò), and
// the irregular ones by what is special about them. A verb with a prefix follows the verb inside it
// (sorprendere: prendere). Written by Claude for this app. src/shared/conjugate.ts builds the
// compound tenses.
import type { PackedTable } from "../conjugate.ts";

interface ItOpts {
  /** The whole present, when no rule gives it. */
  pres?: string;
  /** First person: "vengo", and with it "vengono" and the subjunctive "venga". */
  io?: string;
  /** Strong passato remoto, first person: "presi" gives prese, presero. */
  rem?: string;
  /** All six of the passato remoto. */
  remAll?: string;
  pp?: string;
  /** Stem of the future and the conditional: "verr". */
  fut?: string;
  /** Stem of contracted verbs: "dic" of dire, "pon" of porre. */
  stem?: string;
  /** Present subjunctive, first person, when it does not follow from "io". */
  subj?: string;
  subjImpf?: string;
  /** Imperative for tu, and for voi. */
  tu?: string;
  voi?: string;
  /** Finisco, finisci: -isc- in the present. */
  isc?: boolean;
  /** Verbs without an imperative (potere), and those about the weather. */
  noOrders?: boolean;
  weather?: boolean;
}

const j = (forms: string[]) => forms.join("|");
/** "studi" + "i" is "studi"; only a stressed i stays: "invii". */
const STRESSED_I = new Set("inviare rinviare avviare sciare spiare deviare".split(" "));

function build(inf: string, o: ItOpts, essere: boolean): PackedTable {
  const cls = /are$/.test(inf) ? "a" : /ire$/.test(inf) ? "i" : "e";
  const stem = o.stem ?? inf.slice(0, -3);
  const softI = /i$/.test(stem) && !STRESSED_I.has(inf);
  const add = (ending: string): string => {
    if (cls === "a" && /[cg]$/.test(stem) && /^[ie]/.test(ending)) return `${stem}h${ending}`;
    if (softI && ending.startsWith("i")) return stem + ending.slice(1);
    if (cls === "a" && softI && /[cg]i$/.test(stem) && ending.startsWith("e")) return stem.slice(0, -1) + ending; // mangerò
    if (STRESSED_I.has(inf) && /^ia/.test(ending)) return stem + ending.slice(1); // inviamo
    return stem + ending;
  };
  const isc = o.isc ? "isc" : "";
  const io = o.io ?? add(`${isc}o`);
  const pres = o.pres?.split("|") ?? [
    io, add(`${isc}i`), add(cls === "a" ? "a" : `${isc}e`), add("iamo"), add(`${cls}te`), o.io ? `${io}no` : add(cls === "a" ? "ano" : `${isc}ono`),
  ];
  const v = cls === "a" && !o.stem ? "a" : cls === "i" && !o.stem ? "i" : "e";
  const impf = ["vo", "vi", "va", "vamo", "vate", "vano"].map((e) => stem + v + e);
  let rem: string[];
  if (o.remAll) rem = o.remAll.split("|");
  else if (o.rem) {
    const s = o.rem.slice(0, -1);
    rem = [o.rem, `${stem}${v}sti`, `${s}e`, `${stem}${v}mmo`, `${stem}${v}ste`, `${s}ero`];
  } else if (v === "a") rem = ["ai", "asti", "ò", "ammo", "aste", "arono"].map((e) => stem + e);
  else if (cls === "i") rem = ["ii", "isti", "ì", "immo", "iste", "irono"].map((e) => stem + e);
  else {
    const two = !/t$/.test(stem); // credei or credetti, but only battei
    rem = [["ei", "etti"], ["esti"], ["é", "ette"], ["emmo"], ["este"], ["erono", "ettero"]].map((e) => (two ? e : e.slice(0, 1)).map((x) => stem + x).join(" / "));
  }
  const fut = o.fut ?? (cls === "a" ? add("er") : inf.slice(0, -1));
  const subjStem = o.subj?.slice(0, -1) ?? (o.pres && !o.io ? pres[0]!.slice(0, -1) : io.slice(0, -1));
  const regularA = cls === "a" && !o.subj;
  const one = regularA ? add("i") : `${subjStem}a`;
  const noi = pres[3]!;
  const subj = [one, one, one, noi, noi.replace(/mo$/, "te"), regularA ? add("ino") : `${subjStem}ano`];
  const si = o.subjImpf ?? `${stem}${v}ssi`;
  const subjImpf = [si, si, si.replace(/i$/, "e"), `${si}mo`, si.replace(/ssi$/, "ste"), si.replace(/i$/, "ero")];
  const imperative = o.noOrders ? ["", "", "", "", "", ""] : ["", o.tu ?? (cls === "a" ? pres[2]! : pres[1]!), one, noi, o.voi ?? pres[4]!, subj[5]!];
  const only = (forms: string[]) => (o.weather ? forms.map((f, i) => (i === 2 || i === 5 ? f : "")) : forms);
  return {
    ind_present: j(only(pres)),
    ind_imperfect: j(only(impf)),
    ind_preterite: j(only(rem)),
    ind_future: j(only(["ò", "ai", "à", "emo", "ete", "anno"].map((e) => fut + e))),
    cond_present: j(only(["ei", "esti", "ebbe", "emmo", "este", "ebbero"].map((e) => fut + e))),
    subj_present: j(only(subj)),
    subj_imperfect: j(only(subjImpf)),
    imperative: o.weather ? "|||||" : j(imperative),
    infinitive: inf,
    gerund: stem + (v === "a" ? "ando" : "endo"),
    past_participle: o.pp ?? stem + (cls === "a" ? "ato" : cls === "i" ? "ito" : "uto"),
    auxiliary: essere ? "essere" : "avere",
  };
}

/** What is special about a verb, and about all verbs that end in it. */
const SPECIAL: Record<string, ItOpts> = {
  // -are
  andare: { pres: "vado|vai|va|andiamo|andate|vanno", fut: "andr", subj: "vada", tu: "va' / vai" },
  dare: { pres: "do|dai|dà|diamo|date|danno", fut: "dar", subj: "dia", tu: "da' / dai", remAll: "diedi / detti|desti|diede / dette|demmo|deste|diedero / dettero", subjImpf: "dessi" },
  stare: { pres: "sto|stai|sta|stiamo|state|stanno", fut: "star", subj: "stia", tu: "sta' / stai", remAll: "stetti|stesti|stette|stemmo|steste|stettero", subjImpf: "stessi" },
  fare: { pres: "faccio|fai|fa|facciamo|fate|fanno", fut: "far", subj: "faccia", tu: "fa' / fai", stem: "fac", rem: "feci", pp: "fatto" },
  // -ere
  bere: { stem: "bev", rem: "bevvi", fut: "berr" },
  piacere: { pres: "piaccio|piaci|piace|piacciamo|piacete|piacciono", rem: "piacqui", pp: "piaciuto" },
  giacere: { pres: "giaccio|giaci|giace|giacciamo|giacete|giacciono", rem: "giacqui", pp: "giaciuto" },
  tacere: { pres: "taccio|taci|tace|tacciamo|tacete|tacciono", rem: "tacqui", pp: "taciuto" },
  vincere: { rem: "vinsi", pp: "vinto" },
  cuocere: { io: "cuocio", rem: "cossi", pp: "cotto" },
  torcere: { rem: "torsi", pp: "torto" },
  nascere: { rem: "nacqui", pp: "nato" },
  crescere: { rem: "crebbi", pp: "cresciuto" },
  conoscere: { rem: "conobbi", pp: "conosciuto" },
  cadere: { rem: "caddi", fut: "cadr" },
  radere: { rem: "rasi", pp: "raso" },
  suadere: { rem: "suasi", pp: "suaso" },
  vadere: { rem: "vasi", pp: "vaso" },
  concedere: { rem: "concessi", pp: "concesso" },
  succedere: { rem: "successi", pp: "successo" },
  chiedere: { rem: "chiesi", pp: "chiesto" },
  sedere: { pres: "siedo|siedi|siede|sediamo|sedete|siedono" },
  vedere: { rem: "vidi", pp: "visto", fut: "vedr" },
  prevedere: { rem: "previdi", pp: "previsto", fut: "preveder" },
  cidere: { rem: "cisi", pp: "ciso" },
  ridere: { rem: "risi", pp: "riso" },
  dividere: { rem: "divisi", pp: "diviso" },
  cendere: { rem: "cesi", pp: "ceso" },
  fendere: { rem: "fesi", pp: "feso" },
  pendere: { rem: "pesi", pp: "peso" },
  dipendere: { rem: "dipesi", pp: "dipeso" },
  rendere: { rem: "resi", pp: "reso" },
  prendere: { rem: "presi", pp: "preso" },
  tendere: { rem: "tesi", pp: "teso" },
  nascondere: { rem: "nascosi", pp: "nascosto" },
  fondere: { rem: "fusi", pp: "fuso" },
  spondere: { rem: "sposi", pp: "sposto" },
  godere: { fut: "godr" },
  plodere: { rem: "plosi", pp: "ploso" },
  perdere: { rem: "persi", pp: "perso" },
  mordere: { rem: "morsi", pp: "morso" },
  chiudere: { rem: "chiusi", pp: "chiuso" },
  cludere: { rem: "clusi", pp: "cluso" },
  ludere: { rem: "lusi", pp: "luso" },
  leggere: { rem: "lessi", pp: "letto" },
  reggere: { rem: "ressi", pp: "retto" },
  teggere: { rem: "tessi", pp: "tetto" },
  figgere: { rem: "fissi", pp: "fitto" },
  friggere: { rem: "frissi", pp: "fritto" },
  struggere: { rem: "strussi", pp: "strutto" },
  redigere: { rem: "redassi", pp: "redatto" },
  dirigere: { rem: "diressi", pp: "diretto" },
  esigere: { pp: "esatto" },
  volgere: { rem: "volsi", pp: "volto" },
  piangere: { rem: "piansi", pp: "pianto" },
  fingere: { rem: "finsi", pp: "finto" },
  pingere: { rem: "pinsi", pp: "pinto" },
  stringere: { rem: "strinsi", pp: "stretto" },
  giungere: { rem: "giunsi", pp: "giunto" },
  pungere: { rem: "punsi", pp: "punto" },
  mergere: { rem: "mersi", pp: "merso" },
  corgere: { rem: "corsi", pp: "corto" },
  sorgere: { rem: "sorsi", pp: "sorto" },
  scegliere: { io: "scelgo", rem: "scelsi", pp: "scelto" },
  cogliere: { io: "colgo", rem: "colsi", pp: "colto" },
  sciogliere: { io: "sciolgo", rem: "sciolsi", pp: "sciolto" },
  togliere: { io: "tolgo", rem: "tolsi", pp: "tolto" },
  valere: { io: "valgo", rem: "valsi", pp: "valso", fut: "varr" },
  volere: { pres: "voglio|vuoi|vuole|vogliamo|volete|vogliono", rem: "volli", fut: "vorr", noOrders: true },
  solere: { pres: "soglio|suoli|suole|sogliamo|solete|sogliono", pp: "solito", noOrders: true },
  primere: { rem: "pressi", pp: "presso" },
  sumere: { rem: "sunsi", pp: "sunto" },
  rimanere: { io: "rimango", rem: "rimasi", pp: "rimasto", fut: "rimarr" },
  permanere: { io: "permango", rem: "permasi", pp: "permaso", fut: "permarr" },
  tenere: { pres: "tengo|tieni|tiene|teniamo|tenete|tengono", rem: "tenni", fut: "terr" },
  spegnere: { io: "spengo", rem: "spensi", pp: "spento" },
  sapere: { pres: "so|sai|sa|sappiamo|sapete|sanno", rem: "seppi", fut: "sapr", subj: "sappia", tu: "sappi", voi: "sappiate" },
  rompere: { rem: "ruppi", pp: "rotto" },
  parere: { pres: "paio|pari|pare|paiamo|parete|paiono", rem: "parvi", pp: "parso", fut: "parr", noOrders: true },
  correre: { rem: "corsi", pp: "corso" },
  potere: { pres: "posso|puoi|può|possiamo|potete|possono", fut: "potr", noOrders: true },
  scuotere: { rem: "scossi", pp: "scosso" },
  sistere: { pp: "sistito" },
  mettere: { rem: "misi", pp: "messo" },
  connettere: { pp: "connesso" },
  discutere: { rem: "discussi", pp: "discusso" },
  distinguere: { rem: "distinsi", pp: "distinto" },
  avere: { pres: "ho|hai|ha|abbiamo|avete|hanno", rem: "ebbi", fut: "avr", subj: "abbia", tu: "abbi", voi: "abbiate" },
  scrivere: { rem: "scrissi", pp: "scritto" },
  vivere: { rem: "vissi", pp: "vissuto", fut: "vivr" },
  risolvere: { rem: "risolsi", pp: "risolto" },
  evolvere: { pp: "evoluto" },
  dovere: { pres: "devo|devi|deve|dobbiamo|dovete|devono", fut: "dovr", subj: "debba", noOrders: true },
  piovere: { rem: "piovvi", weather: true },
  muovere: { rem: "mossi", pp: "mosso" },
  // -ire
  dire: { pres: "dico|dici|dice|diciamo|dite|dicono", stem: "dic", rem: "dissi", pp: "detto", fut: "dir", tu: "di'" },
  uscire: { pres: "esco|esci|esce|usciamo|uscite|escono" },
  udire: { pres: "odo|odi|ode|udiamo|udite|odono", fut: "udr" },
  salire: { io: "salgo" },
  venire: { pres: "vengo|vieni|viene|veniamo|venite|vengono", rem: "venni", fut: "verr", pp: "venuto" },
  morire: { pres: "muoio|muori|muore|moriamo|morite|muoiono", pp: "morto" },
  aprire: { pp: "aperto" },
  coprire: { pp: "coperto" },
  offrire: { pp: "offerto" },
  soffrire: { pp: "sofferto" },
  parire: { pres: "paio|pari|pare|pariamo|parite|paiono", rem: "parvi", pp: "parso" },
  seppellire: { isc: true, pp: "sepolto" },
  riempire: { pres: "riempio|riempi|riempie|riempiamo|riempite|riempiono" },
  cucire: { io: "cucio" },
  applaudire: {}, bollire: {}, dormire: {}, fuggire: {}, mentire: {}, nutrire: {}, partire: {}, seguire: {}, sentire: {},
  servire: {}, vertire: {}, vestire: {},
  // Contracted
  porre: { pres: "pongo|poni|pone|poniamo|ponete|pongono", stem: "pon", rem: "posi", pp: "posto", fut: "porr" },
  trarre: { pres: "traggo|trai|trae|traiamo|traete|traggono", stem: "tra", rem: "trassi", pp: "tratto", fut: "trarr" },
  durre: { stem: "duc", rem: "dussi", pp: "dotto", fut: "durr" },
};
/** These only look as if they had one of those inside. */
const PLAIN = new Set(("sparire smentire compatire ripetere vendere risiedere riguardare guardare ricordare raccomandare mandare rimandare domandare comandare " +
  "badare affidare fidare sfidare gridare guidare scaldare riscaldare raffreddare brindare circondare fondare affondare lodare ritardare accordare " +
  "concordare sudare trionfare restare prestare arrestare testare protestare acquistare intervistare costare spostare tostare aggiustare manifestare " +
  "calpestare tessere esordire progredire impedire spedire obbedire tradire sbiadire").split(" "));
/** Verbs in -are are regular, except these and what is made of them. */
const ARE = new Set("andare dare stare fare rifare disfare soddisfare".split(" "));
/** Verbs with no usual form, or one the rules can't make. */
const UNKNOWN = new Set(["adempiere", "competere", "prudere"]);

const ESSERE = new Set(("andare arrivare restare entrare rientrare diventare tornare ritornare sembrare bastare costare stare scappare scivolare " +
  "mancare capitare durare crollare invecchiare ingrassare bisognare precipitare essere rimanere permanere nascere cadere accadere scadere decedere " +
  "succedere scendere dipendere crescere piacere dispiacere parere esistere consistere emergere sorgere giungere valere esplodere sopravvivere evolvere " +
  "partire uscire riuscire venire provenire intervenire sopravvenire convenire divenire morire salire risalire sparire scomparire apparire comparire " +
  "fuggire arrossire dimagrire guarire").split(" "));

const withPrefix = (forms: string, p: string) => forms.split("|").map((f) => f && f.split(" / ").map((x) => p + x).join(" / ")).join("|");

/** What is special about this verb: its own entry, or that of the longest verb it ends in. */
function special(inf: string): ItOpts | null {
  if (SPECIAL[inf]) return SPECIAL[inf];
  if (PLAIN.has(inf) || (/are$/.test(inf) && !ARE.has(inf))) return null;
  for (let i = 1; i <= inf.length - 4; i++) {
    const base = SPECIAL[inf.slice(i)];
    if (!base) continue;
    const p = inf.slice(0, i);
    const out: ItOpts = { ...base };
    for (const key of ["pres", "io", "rem", "remAll", "pp", "fut", "stem", "subj", "subjImpf"] as const) if (base[key]) out[key] = withPrefix(base[key], p);
    delete out.tu; // di', but predici
    if (inf.endsWith("fare")) out.pres = out.pres!.replace(/fa\|/, "fà|");
    return out;
  }
  return null;
}

const ITSELF = ["mi", "ti", "si", "ci", "vi", "si"];

/** The table of an Italian verb, lavarsi too; null when the rules can't tell its forms: an unknown
 *  verb in -ere is as likely irregular as not. */
export function itVerb(lemma: string): PackedTable | null {
  const self = /[^ ]rsi$/.test(lemma);
  const inf = self ? unself(lemma) : lemma;
  if (!/^[a-zàèéìòù]+(are|ere|ire|rre)$/.test(inf) || inf.length < 4 || UNKNOWN.has(inf)) return null;
  if (inf === "essere") return ESSERE_TABLE;
  const own = special(inf);
  if (!own && /(ere|rre)$/.test(inf) && !REGULAR_ERE.test(inf)) return null;
  const t = build(inf, own ?? (/ire$/.test(inf) ? { isc: true } : {}), self || ESSERE.has(inf));
  if (!self) return t;
  const out: PackedTable = { ...t, infinitive: lemma, gerund: `${t.gerund}si` };
  for (const code of ["ind_present", "ind_imperfect", "ind_preterite", "ind_future", "cond_present", "subj_present", "subj_imperfect"]) {
    out[code] = t[code]!.split("|").map((f, i) => f && f.split(" / ").map((x) => `${ITSELF[i]} ${x}`).join(" / ")).join("|");
  }
  const imp = t.imperative!.split("|");
  out.imperative = ["", `${imp[1]!.split(" / ")[0]!.replace(/'$/, "t")}ti`, `si ${imp[2]}`, `${imp[3]}ci`, `${imp[4]}vi`, `si ${imp[5]}`].join("|");
  return out;
}

/** lavarsi: lavare; opporsi: opporre. */
export const unself = (lemma: string): string =>
  /porsi$/.test(lemma) ? lemma.replace(/rsi$/, "rre") : /(tra|du)rsi$/.test(lemma) ? lemma.replace(/rsi$/, "rre") : lemma.replace(/rsi$/, "re");

const REGULAR_ERE = /(accedere|decedere|precedere|procedere|cedere|credere|risiedere|vendere|gemere|premere|temere|tessere|battere|ripetere|flettere|ricevere)$/;

export const ESSERE_TABLE: PackedTable = {
  ind_present: "sono|sei|è|siamo|siete|sono",
  ind_imperfect: "ero|eri|era|eravamo|eravate|erano",
  ind_preterite: "fui|fosti|fu|fummo|foste|furono",
  ind_future: "sarò|sarai|sarà|saremo|sarete|saranno",
  cond_present: "sarei|saresti|sarebbe|saremmo|sareste|sarebbero",
  subj_present: "sia|sia|sia|siamo|siate|siano",
  subj_imperfect: "fossi|fossi|fosse|fossimo|foste|fossero",
  imperative: "|sii|sia|siamo|siate|siano",
  infinitive: "essere",
  gerund: "essendo",
  past_participle: "stato",
  auxiliary: "essere",
};
export const AVERE_TABLE: PackedTable = itVerb("avere")!;
