// Conjugation rules: the regular patterns of Spanish and French (the other languages: verbs/), with their
// spelling changes (busqué, empecé, mangeons, commençons) and stem changes
// (piensa, achète). Used for the built-in tables (scripts/verbs-by-hand.ts) and,
// in the extension, for any regular verb that is not built in (ruleTable),
// so only irregular verbs need a Claude call. Pure functions.
import { elide, type PackedTable } from "./conjugate.ts";
import type { LangCode } from "./languages.ts";
import { enVerb } from "./verbs/en.ts";
import { itVerb } from "./verbs/it.ts";
import { deVerb } from "./verbs/de.ts";
import { nbVerb } from "./verbs/nb.ts";
import { svVerb } from "./verbs/sv.ts";

const j = (xs: string[]) => xs.join("|");
const P6 = [0, 1, 2, 3, 4, 5];

// ---------- Spanish ----------

export interface EsOpts {
  /** Stem change in stressed forms: e>ie, o>ue, e>i, or u>ue (jugar). */
  change?: "ie" | "ue" | "i" | "jugar";
  /** Irregular 1st person present; the present subjunctive is built from it. */
  yo?: string;
  /** Strong preterite stem (tuv-, dij-); j-stems take -eron. */
  strong?: string;
  fut?: string;
  /** Irregular imperative for tú. */
  tu?: string;
  pp?: string;
}

export function es(inf: string, o: EsOpts = {}): PackedTable {
  const cls = inf.slice(-2) as "ar" | "er" | "ir";
  const stem = inf.slice(0, -2);
  const vowelStem = cls !== "ar" && /[aeo]$/.test(stem);

  // Spelling changes keep the sound of the stem before the ending.
  const soft = (s: string, ending: string) => {
    if (cls === "ar" && /^[eé]/.test(ending)) {
      if (s.endsWith("c")) return s.slice(0, -1) + "qu";
      if (s.endsWith("g")) return s + "u";
      if (s.endsWith("z")) return s.slice(0, -1) + "c";
    }
    if (cls !== "ar" && /^[aáoó]/.test(ending)) {
      if (s.endsWith("gu")) return s.slice(0, -1);
      if (s.endsWith("g")) return s.slice(0, -1) + "j";
      // vencer -> venzo, ejercer -> ejerzo
      if (/[^aeiouáéíóú]c$/.test(s)) return s.slice(0, -1) + "z";
    }
    return s;
  };
  const replaceLast = (s: string, from: string, to: string) => {
    const i = s.lastIndexOf(from);
    return i < 0 ? s : s.slice(0, i) + to + s.slice(i + from.length);
  };
  const strongStem = () => {
    switch (o.change) {
      case "ie": return replaceLast(stem, "e", "ie");
      case "ue": return replaceLast(stem, "o", "ue");
      case "i": return replaceLast(stem, "e", "i");
      case "jugar": return replaceLast(stem, "u", "ue");
      default: return stem;
    }
  };
  // -ir verbs with a stem change: e>i, o>u in some unstressed forms.
  const weakStem = () => {
    if (cls !== "ir" || !o.change) return stem;
    return o.change === "ue" ? replaceLast(stem, "o", "u") : replaceLast(stem, "e", "i");
  };
  const form = (s: string, e: string) => soft(s, e) + e;

  const presEnd = { ar: ["o", "as", "a", "amos", "áis", "an"], er: ["o", "es", "e", "emos", "éis", "en"], ir: ["o", "es", "e", "imos", "ís", "en"] }[cls];
  const stressed = [0, 1, 2, 5];
  const pres = P6.map((i) => form(stressed.includes(i) ? strongStem() : stem, presEnd[i]));
  if (o.yo) pres[0] = o.yo;

  let pret: string[];
  if (o.strong) {
    const end = ["e", "iste", "o", "imos", "isteis", o.strong.endsWith("j") ? "eron" : "ieron"];
    pret = end.map((e) => o.strong + e);
  } else if (cls === "ar") {
    pret = ["é", "aste", "ó", "amos", "asteis", "aron"].map((e) => form(stem, e));
  } else if (vowelStem) {
    pret = ["í", "íste", "yó", "ímos", "ísteis", "yeron"].map((e) => stem + e);
  } else {
    const end = ["í", "iste", "ió", "imos", "isteis", "ieron"];
    pret = P6.map((i) => (i === 2 || i === 5 ? weakStem() : stem) + end[i]);
  }

  const impf = (cls === "ar" ? ["aba", "abas", "aba", "ábamos", "abais", "aban"] : ["ía", "ías", "ía", "íamos", "íais", "ían"]).map((e) => stem + e);
  const futBase = o.fut ?? inf;
  const fut = ["é", "ás", "á", "emos", "éis", "án"].map((e) => futBase + e);
  const cond = ["ía", "ías", "ía", "íamos", "íais", "ían"].map((e) => futBase + e);

  const subjEnd = cls === "ar" ? ["e", "es", "e", "emos", "éis", "en"] : ["a", "as", "a", "amos", "áis", "an"];
  let subj: string[];
  if (o.yo) {
    const s = o.yo.slice(0, -1);
    subj = subjEnd.map((e) => s + e);
  } else {
    subj = P6.map((i) => {
      const s = stressed.includes(i) ? strongStem() : cls === "ir" && o.change ? weakStem() : stem;
      return form(s, subjEnd[i]);
    });
  }

  const base = pret[5].slice(0, -3); // hablaron -> habla, dijeron -> dije
  const accent = (s: string) => s.slice(0, -1) + ({ a: "á", e: "é" } as Record<string, string>)[s.slice(-1)];
  const subjImpf = ["ra", "ras", "ra", "ramos", "rais", "ran"].map((e, i) => (i === 3 ? accent(base) : base) + e);
  const subjFut = ["re", "res", "re", "remos", "reis", "ren"].map((e, i) => (i === 3 ? accent(base) : base) + e);
  const imperative = ["", o.tu ?? pres[2], subj[2], subj[3], inf.slice(0, -1) + "d", subj[5]];
  const gerund = cls === "ar" ? stem + "ando" : vowelStem ? stem + "yendo" : weakStem() + "iendo";
  const pp = o.pp ?? (cls === "ar" ? stem + "ado" : vowelStem ? stem + "ído" : stem + "ido");

  return {
    ind_present: j(pres), ind_preterite: j(pret), ind_imperfect: j(impf), ind_future: j(fut),
    ind_conditional: j(cond), subj_present: j(subj), subj_imperfect: j(subjImpf), subj_future: j(subjFut),
    imperative: j(imperative), infinitive: inf, gerund, participle: pp,
  };
}

// ---------- French ----------

type Kind = "a" | "i" | "u" | "in";
const PS: Record<Kind, string[]> = {
  a: ["ai", "as", "a", "âmes", "âtes", "èrent"],
  i: ["is", "is", "it", "îmes", "îtes", "irent"],
  u: ["us", "us", "ut", "ûmes", "ûtes", "urent"],
  in: ["ins", "ins", "int", "înmes", "întes", "inrent"],
};
const SUBJ_IMPF: Record<Kind, string[]> = {
  a: ["asse", "asses", "ât", "assions", "assiez", "assent"],
  i: ["isse", "isses", "ît", "issions", "issiez", "issent"],
  u: ["usse", "usses", "ût", "ussions", "ussiez", "ussent"],
  in: ["insse", "insses", "înt", "inssions", "inssiez", "inssent"],
};

export interface FrParts {
  inf: string;
  pres: string; // "a|b|c|d|e|f"
  /** Stem of the imperfect, the nous/vous subjunctive and the present participle. */
  impf: string;
  ps: [string, Kind];
  fut: string;
  pp: string;
  aux?: "être";
  /** Subjunctive stems when not regular: [je/tu/il/ils, nous/vous]. */
  subj?: [string, string];
}

export function fr(p: FrParts): PackedTable {
  const pres = p.pres.split("|");
  const [s3, sN] = p.subj ?? [pres[5].slice(0, -3), p.impf];
  const imperative = ["", pres[2].endsWith("e") ? pres[2] : pres[1], "", pres[3], pres[4], ""];
  return {
    ind_present: p.pres,
    ind_imperfect: j(["ais", "ais", "ait", "ions", "iez", "aient"].map((e) => p.impf + e)),
    ind_preterite: j(PS[p.ps[1]].map((e) => p.ps[0] + e)),
    ind_future: j(["ai", "as", "a", "ons", "ez", "ont"].map((e) => p.fut + e)),
    cond_present: j(["ais", "ais", "ait", "ions", "iez", "aient"].map((e) => p.fut + e)),
    subj_present: j(["e", "es", "e", "ions", "iez", "ent"].map((e, i) => (i === 3 || i === 4 ? sN : s3) + e)),
    subj_imperfect: j(SUBJ_IMPF[p.ps[1]].map((e) => p.ps[0] + e)),
    imperative: j(imperative),
    infinitive: p.inf,
    present_participle: p.impf + "ant",
    past_participle: p.pp,
    auxiliary: p.aux ?? "avoir",
  };
}

export interface ErOpts {
  /** Stem before a mute e: appell-, achèt-, pai-. */
  mute?: string;
  fut?: string;
  aux?: "être";
}

/** First-group verbs (-er), with manger/commencer spelling and mute-e stems. */
export function er(inf: string, o: ErOpts = {}): PackedTable {
  const stem = inf.slice(0, -2);
  const m = o.mute ?? stem;
  // Before a or o: mangeons, commençons.
  const hard = stem.endsWith("g") ? stem + "e" : stem.endsWith("c") ? stem.slice(0, -1) + "ç" : stem;
  const fut = o.fut ?? inf;
  return {
    ind_present: j([m + "e", m + "es", m + "e", hard + "ons", stem + "ez", m + "ent"]),
    ind_imperfect: j([hard + "ais", hard + "ais", hard + "ait", stem + "ions", stem + "iez", hard + "aient"]),
    ind_preterite: j([...PS.a.slice(0, 5).map((e) => hard + e), stem + "èrent"]),
    ind_future: j(["ai", "as", "a", "ons", "ez", "ont"].map((e) => fut + e)),
    cond_present: j(["ais", "ais", "ait", "ions", "iez", "aient"].map((e) => fut + e)),
    subj_present: j([m + "e", m + "es", m + "e", stem + "ions", stem + "iez", m + "ent"]),
    subj_imperfect: j(SUBJ_IMPF.a.map((e) => hard + e)),
    imperative: j(["", m + "e", "", hard + "ons", stem + "ez", ""]),
    infinitive: inf,
    present_participle: hard + "ant",
    past_participle: stem + "é",
    auxiliary: o.aux ?? "avoir",
  };
}

/** Second group (finir, choisir): -iss- stems. */
export const second = (inf: string) => {
  const s = inf.slice(0, -2);
  return fr({ inf, pres: j(["is", "is", "it", "issons", "issez", "issent"].map((e) => s + e)), impf: s + "iss", ps: [s, "i"], fut: inf, pp: s + "i" });
};
/** -re verbs like attendre: attends, attend, attendu. */
export const dre = (inf: string, pp?: string) => {
  const s = inf.slice(0, -2);
  return fr({ inf, pres: j(["s", "s", "", "ons", "ez", "ent"].map((e) => s + e)), impf: s, ps: [s, "i"], fut: s + "r", pp: pp ?? s + "u" });
};


// ---------- which verbs the rules may conjugate ----------

const words = (s: string) => new Set(s.trim().split(/\s+/));

/** Spanish verbs with stem changes, irregular forms or accent shifts. */
const ES_NOT_REGULAR = words(`
  acertar alentar apretar arrendar atravesar calentar cegar cerrar comenzar concertar confesar
  desconcertar despertar desplegar empezar encerrar enmendar enterrar fregar gobernar helar
  manifestar merendar negar nevar pensar plegar quebrar recomendar regar renegar reventar segar
  sembrar sentar serrar sosegar temblar tentar tropezar ascender atender defender descender encender
  entender extender perder querer tender verter trascender condescender heder desatender
  acordar acostar almorzar apostar aprobar avergonzar colar colgar comprobar concordar consolar contar
  costar degollar demostrar descontar desollar encontrar esforzar forzar mostrar poblar probar recordar
  reforzar renovar reprobar rodar rogar soldar soltar sonar soñar tostar tronar volar volcar
  absolver cocer conmover devolver disolver doler envolver llover moler morder mover oler promover
  remover resolver revolver soler torcer volver retorcer demoler jugar
  adquirir advertir arrepentir asentir consentir convertir diferir digerir divertir herir hervir inferir
  invertir mentir preferir presentir referir requerir sentir sugerir transferir desmentir revertir
  conferir dormir morir competir concebir conseguir corregir derretir despedir elegir embestir expedir
  freír gemir impedir medir pedir perseguir proseguir reír rendir reñir repetir seguir servir sonreír
  teñir vestir ceñir desvestir investir regir colegir constreñir desteñir inquirir
  andar caber caer dar decir estar haber hacer ir oír poder poner saber salir ser tener traer valer
  venir ver prever entrever asir erguir yacer satisfacer bendecir maldecir predecir contradecir desdecir
  mecer placer complacer roer raer imprimir proveer
  ampliar ansiar averiar confiar criar desafiar desconfiar desviar enfriar enviar espiar esquiar expiar
  extraviar fiar fotografiar guiar liar piar porfiar resfriar reenviar rociar telegrafiar vaciar variar
  ataviar hastiar chirriar contrariar malcriar desliar
  reunir prohibir aislar aullar maullar rehusar ahumar
`);

/** Endings of whole families of irregular Spanish verbs. */
const ES_IRREGULAR_ENDINGS = /(tener|poner|venir|decir|hacer|traer|caer|valer|uir|üir|uar|eír|oír|ñir|ñer|llir|ller)$/;

/** Irregular past participles that regular verbs share. */
const ES_PARTICIPLES: [RegExp, string][] = [
  [/abrir$/, "abierto"],
  [/cubrir$/, "cubierto"],
  [/scribir$/, "scrito"],
  [/romper$/, "roto"],
];

/** Rules for a Spanish verb, or null when it is not clearly regular. */
export function esRule(lemma: string): PackedTable | null {
  if (!/^[a-zñáéíóú]+(ar|er|ir)$/.test(lemma) || lemma.length < 3) return null;
  if (ES_NOT_REGULAR.has(lemma) || ES_IRREGULAR_ENDINGS.test(lemma)) return null;
  // -guar verbs need ü (averigüe); left to the irregular path.
  if (/guar$/.test(lemma)) return null;
  const opts: EsOpts = {};
  for (const [end, pp] of ES_PARTICIPLES) if (end.test(lemma)) opts.pp = lemma.replace(end, pp);
  const stem = lemma.slice(0, -2);
  if (/ducir$/.test(lemma)) {
    // producir: produzco, produje
    opts.yo = stem.slice(0, -1) + "zco";
    opts.strong = stem.slice(0, -1) + "j";
  } else if (/[aeiouáéó]c(er|ir)$/.test(lemma)) {
    // conocer, parecer, lucir: -zco
    opts.yo = stem.slice(0, -1) + "zco";
  }
  return es(lemma, opts);
}

/** French -ir verbs of the third group (partir, ouvrir...): not like finir. */
const FR_THIRD_IR = words(`
  partir repartir départir sortir ressortir sentir consentir ressentir pressentir mentir démentir dormir
  endormir rendormir servir desservir resservir mourir offrir souffrir cueillir accueillir recueillir
  assaillir tressaillir défaillir faillir bouillir fuir enfuir haïr vêtir revêtir dévêtir gésir ouïr saillir
`);
const FR_THIRD_IR_ENDINGS = /(tenir|venir|courir|quérir|ouvrir|couvrir)$/;

/** Verbs that form compound tenses with être (the rule verbs among them). */
const FR_ETRE = words(`
  arriver entrer rentrer monter remonter descendre redescendre rester tomber retomber retourner décéder
`);

/** The stem a first-group verb takes before a mute e, and its future stem:
 *  lever -> lève, lèverai; céder -> cède, céderai; appeler -> appelle; employer -> emploie. */
function erStems(inf: string): ErOpts {
  const stem = inf.slice(0, -2);
  if (/(appeler|jeter)$/.test(inf)) {
    const m = stem + stem.slice(-1);
    return { mute: m, fut: m + "er" };
  }
  if (/[ou]yer$/.test(inf) || /ayer$/.test(inf)) {
    const m = stem.slice(0, -1) + "i";
    return { mute: m, fut: m + "er" };
  }
  // e or é before the last consonant (or consonant + r/l, gn, ch, ç): it opens to è.
  // A plain e must follow a consonant (not "ei", "ue"); é may follow anything (inquiéter).
  const m =
    /^(.*[^aeiouyéèêëâîôû])(e)(gn|ch|[bcdfgptv][rl]|[bcçdfgjklmnpqrstvz])$/.exec(stem) ??
    /^(.*)(é)(gn|ch|[bcdfgptv][rl]|[bcçdfgjklmnpqrstvz])$/.exec(stem);
  if (m) {
    const mute = m[1] + "è" + m[3];
    // Future: lever -> lèverai; céder keeps é (céderai) in the traditional spelling.
    return { mute, fut: m[2] === "e" ? mute + "er" : inf };
  }
  return {};
}

/** Rules for a French verb, or null when it is not clearly regular.
 *  Pronominal verbs (se lever, s'habiller) get their reflexive pronouns. */
export function frRule(lemma: string): PackedTable | null {
  const m = /^(se |s')(.+)$/.exec(lemma);
  const base = m ? m[2] : lemma;
  if (!/^[a-zàâçéèêëîïôûüœ]+$/.test(base) || base.length < 3) return null;
  let t: PackedTable | null = null;
  if (base.endsWith("er")) {
    if (/(^aller|envoyer)$/.test(base)) return null;
    t = er(base, { ...erStems(base), aux: FR_ETRE.has(base) ? "être" : undefined });
  } else if (base.endsWith("ir") && !base.endsWith("oir")) {
    if (FR_THIRD_IR.has(base) || FR_THIRD_IR_ENDINGS.test(base)) return null;
    t = second(base);
  } else if (base.endsWith("dre")) {
    if (/(prendre|indre|soudre|coudre|moudre)$/.test(base)) return null;
    t = dre(base);
    if (FR_ETRE.has(base)) t.auxiliary = "être";
  }
  if (!t || !m) return t;

  // Pronominal: me lève, te lèves... lève-toi; elided before a vowel unless written "se h...".
  const blocked = m[1] === "se ";
  const refl = ["me", "te", "se", "nous", "vous", "se"];
  const out: PackedTable = { ...t, infinitive: lemma, auxiliary: "être" };
  for (const code of ["ind_present", "ind_imperfect", "ind_preterite", "ind_future", "cond_present", "subj_present", "subj_imperfect"]) {
    out[code] = t[code].split("|").map((f, i) => (f ? elide(refl[i], f, blocked) : "")).join("|");
  }
  const imp = t.imperative.split("|");
  out.imperative = ["", `${imp[1]}-toi`, "", `${imp[3]}-nous`, `${imp[4]}-vous`, ""].join("|");
  out.present_participle = elide("se", t.present_participle, blocked);
  return out;
}

/** Rule-built table for a verb that is clearly regular, else null. */
export function ruleTable(lang: LangCode, lemma: string): PackedTable | null {
  // Every irregular English verb is in verbs/en.ts, so what is left is regular.
  if (lang === "en") return /^[a-z]{2,}$/.test(lemma) ? enVerb(lemma) : null;
  if (lang === "it") return itVerb(lemma);
  if (lang === "sv") return svVerb(lemma);
  if (lang === "nb") return nbVerb(lemma);
  if (lang === "de") return deVerb(lemma);
  return lang === "es" ? esRule(lemma) : frRule(lemma);
}
