// German verbs. The forms of a verb with a loose prefix are written as in a main clause, "rufe an";
// find-verb.ts also knows them written together, "anrufe". Verbs in none of the lists are regular:
// machen, machte, gemacht. Verbs made with a prefix go like the verb after it.
import type { PackedTable } from "../conjugate.ts";

const words = (s: string) => new Set(s.trim().split(/\s+/));

/** Strong and mixed verbs: the stem of "du" and "er" when it changes, the past, the participle
 *  without ge-, and the second subjunctive when it isn't the past with an umlaut. */
const STRONG: Record<string, { you: string; past: string; pp: string; would?: string }> = Object.fromEntries(`
  backen - backte backen
  befehlen befiehl befahl befohlen
  beginnen - begann begonnen
  beißen - biss bissen
  bergen birg barg borgen
  biegen - bog bogen
  bieten - bot boten
  binden - band bunden
  bitten - bat beten
  blasen bläs blies blasen
  bleiben - blieb blieben
  braten brät briet braten
  brechen brich brach brochen
  brennen - brannte brannt brennte
  bringen - brachte bracht brächte
  denken - dachte dacht dächte
  dringen - drang drungen
  empfehlen empfiehl empfahl empfohlen
  erschaffen - erschuf erschaffen
  erwägen - erwog erwogen
  essen iss aß gessen
  fahren fähr fuhr fahren
  fallen fäll fiel fallen
  fangen fäng fing fangen
  finden - fand funden
  fliegen - flog flogen
  fliehen - floh flohen
  fließen - floss flossen
  fressen friss fraß fressen
  frieren - fror froren
  geben gib gab geben
  gehen - ging gangen
  gelingen - gelang gelungen
  gelten gilt galt golten
  genießen - genoss genossen
  geschehen geschieh geschah geschehen
  gewinnen - gewann gewonnen
  gießen - goss gossen
  gleichen - glich glichen
  gleiten - glitt glitten
  graben gräb grub graben
  greifen - griff griffen
  halten hält hielt halten
  hauen - haute hauen
  heben - hob hoben
  heißen - hieß heißen
  helfen hilf half holfen hülfe
  kennen - kannte kannt kennte
  klingen - klang klungen
  kneifen - kniff kniffen
  kommen - kam kommen
  kriechen - kroch krochen
  laden läd lud laden
  lassen läss ließ lassen
  laufen läuf lief laufen
  leiden - litt litten
  leihen - lieh liehen
  lesen lies las lesen
  liegen - lag legen
  lügen - log logen
  mahlen - mahlte mahlen
  meiden - mied mieden
  messen miss maß messen
  nehmen nimm nahm nommen
  nennen - nannte nannt nennte
  raten rät riet raten
  reißen - riss rissen
  reiten - ritt ritten
  rennen - rannte rannt rennte
  riechen - roch rochen
  ringen - rang rungen
  rufen - rief rufen
  schaffen - schuf schaffen
  scheiden - schied schieden
  scheinen - schien schienen
  schieben - schob schoben
  schießen - schoss schossen
  schlafen schläf schlief schlafen
  schlagen schläg schlug schlagen
  schließen - schloss schlossen
  schmelzen schmilz schmolz schmolzen
  schneiden - schnitt schnitten
  schreiben - schrieb schrieben
  schreien - schrie schrien
  schreiten - schritt schritten
  schweigen - schwieg schwiegen
  schwellen schwill schwoll schwollen
  schwimmen - schwamm schwommen
  schwinden - schwand schwunden
  schwingen - schwang schwungen
  schwören - schwor schworen
  sehen sieh sah sehen
  singen - sang sungen
  sinken - sank sunken
  sitzen - saß sessen
  spalten - spaltete spalten
  sprechen sprich sprach sprochen
  sprießen - spross sprossen
  springen - sprang sprungen
  stechen stich stach stochen
  stehen - stand standen stünde
  stehlen stiehl stahl stohlen
  steigen - stieg stiegen
  sterben stirb starb storben stürbe
  stinken - stank stunken
  stoßen stöß stieß stoßen
  streichen - strich strichen
  streiten - stritt stritten
  tragen träg trug tragen
  treffen triff traf troffen
  treiben - trieb trieben
  treten tritt trat treten
  trinken - trank trunken
  trügen - trog trogen
  verderben verdirb verdarb verdorben verdürbe
  vergessen vergiss vergaß vergessen
  verlieren - verlor verloren
  wachsen wächs wuchs wachsen
  waschen wäsch wusch waschen
  weichen - wich wichen
  weisen - wies wiesen
  werfen wirf warf worfen würfe
  wiegen - wog wogen
  winden - wand wunden
  wringen - wrang wrungen
  zeihen - zieh ziehen
  ziehen - zog zogen
  zwingen - zwang zwungen
`.trim().split("\n").map((l) => {
  const [inf, you, past, pp, would] = l.trim().split(" ") as [string, string, string, string, string?];
  return [inf, { you: you === "-" ? "" : you, past, pp, would }];
}));

/** Regular, although they look like a strong verb with a prefix, or are only strong without an object. */
const WEAK = words(`
  schaffen heiraten beantragen veranstalten verwalten gestalten beauftragen beinhalten beurteilen urteilen verurteilen bemitleiden bewegen hängen anhängen aufhängen
  erschrecken verabschieden bereiten vorbereiten verbreiten begleiten leiten umleiten einleiten ableiten verneinen handhaben besiegen siegen beschädigen kleiden bekleiden
  verklagen begrenzen reinigen vereinigen arbeiten deuten bedeuten andeuten ausbeuten verbreitern erweitern rasen einsingen
`);

/** The auxiliaries of the compound tenses, and tun and wissen. */
const FIXED: Record<string, PackedTable> = {
  sein: {
    ind_present: "bin|bist|ist|sind|seid|sind", ind_preterite: "war|warst|war|waren|wart|waren", subj_present: "sei|seist|sei|seien|seiet|seien",
    subj_past: "wäre|wärst|wäre|wären|wärt|wären", imperative: "|sei|||seid|seien Sie", infinitive: "sein", present_participle: "seiend", past_participle: "gewesen",
  },
  haben: {
    ind_present: "habe|hast|hat|haben|habt|haben", ind_preterite: "hatte|hattest|hatte|hatten|hattet|hatten", subj_present: "habe|habest|habe|haben|habet|haben",
    subj_past: "hätte|hättest|hätte|hätten|hättet|hätten", imperative: "|hab|||habt|haben Sie", infinitive: "haben", present_participle: "habend", past_participle: "gehabt",
  },
  werden: {
    ind_present: "werde|wirst|wird|werden|werdet|werden", ind_preterite: "wurde|wurdest|wurde|wurden|wurdet|wurden", subj_present: "werde|werdest|werde|werden|werdet|werden",
    subj_past: "würde|würdest|würde|würden|würdet|würden", imperative: "|werde|||werdet|werden Sie", infinitive: "werden", present_participle: "werdend", past_participle: "geworden",
  },
  tun: {
    ind_present: "tue|tust|tut|tun|tut|tun", ind_preterite: "tat|tatest|tat|taten|tatet|taten", subj_present: "tue|tuest|tue|tuen|tuet|tuen",
    subj_past: "täte|tätest|täte|täten|tätet|täten", imperative: "|tu|||tut|tun Sie", infinitive: "tun", present_participle: "tuend", past_participle: "getan",
  },
  wissen: {
    ind_present: "weiß|weißt|weiß|wissen|wisst|wissen", ind_preterite: "wusste|wusstest|wusste|wussten|wusstet|wussten", subj_present: "wisse|wissest|wisse|wissen|wisset|wissen",
    subj_past: "wüsste|wüsstest|wüsste|wüssten|wüsstet|wüssten", imperative: "|wisse|||wisst|wissen Sie", infinitive: "wissen", present_participle: "wissend", past_participle: "gewusst",
  },
};

/** With these three the compound tenses are made. */
export const DE_TABLES = { haben: { ...FIXED.haben!, auxiliary: "haben" }, sein: { ...FIXED.sein!, auxiliary: "sein" }, werden: { ...FIXED.werden!, auxiliary: "sein" } };

/** können: kann, konnte, gekonnt, könnte. */
const MODAL: Record<string, readonly [now: string, past: string, would: string, ihr: string]> = {
  können: ["kann", "konnte", "könnte", "könnt"], müssen: ["muss", "musste", "müsste", "müsst"], dürfen: ["darf", "durfte", "dürfte", "dürft"],
  sollen: ["soll", "sollte", "sollte", "sollt"], wollen: ["will", "wollte", "wollte", "wollt"], mögen: ["mag", "mochte", "möchte", "mögt"],
};

const LOOSE = ("ab an auf aus bei ein fort frei gegen her heim herauf heraus herein herunter hervor hin hinab hinauf hinaus hinein hinunter hinzu hoch irre kennen leid los mit nach nieder pleite " +
  "statt teil um vor voran voraus vorbei vorher weg weh weiter wieder wider zu zurück zusammen zufrieden bereit fest wahr durch durcheinander entgegen umher inne dar übrig überein unter " +
  "aufrecht empor vorüber näher bekannt schief tot").split(" ").sort((a, b) => b.length - a.length);
/** The prefix stays on in these, or they have none. */
const NOT_LOOSE = words(`
  umgeben umfassen umarmen umzingeln umgeben unterscheiden unterschreiben unterstreichen unterstützen unterbrechen unterdrücken unterhalten unterrichten untersuchen unterweisen unterziehen
  unternehmen unterliegen unterstellen unterschätzen wiederholen widerstehen widersetzen widersprechen widerlegen durchnässen durchsuchen durchqueren antworten angeln anfeinden
  arbeiten ausen beißen herrschen hindern hinken hinterlassen hinterfragen wehen losen lösen zögern züchten mitteln umwelt aufen anker inszenieren einigen
`);
/** begin like a prefix that stays on, but have none: gegeben, gebetet. */
const NO_PREFIX = words("beuten beugen beichten geben gehen gelten beten bellen beißen beben betteln erben ernten zerren gerben geizen missen vermen");
const FIRM = /^(be|ge|er|ver|zer|ent|emp|miss|hinter|über|unter|wider|wieder|um|durch|voll)(?=.{3,})/;

/** Compound tenses with sein: these verbs, also behind a prefix, except the ones in BUT. */
const BE = words(`
  sein bleiben werden gehen kommen fahren laufen fliegen fallen steigen springen rennen schwimmen reisen sterben wachsen schwinden geschehen passieren gelingen folgen fliehen kriechen sinken
  stürzen begegnen scheitern landen platzen explodieren altern klettern stolpern rutschen marschieren wandern reiten gleiten weichen schreiten eilen rasen flüchten schrumpfen schmelzen
  schwellen sprießen dringen aufwachen einschlafen aufstehen entstehen zusammenbrechen ausbrechen eintreten zurücktreten beitreten auftreten erkranken erröten auftauchen
  eintauchen umziehen verblassen ertrinken ersticken zustoßen zusammenstoßen umkehren zurückkehren heimkehren abprallen vorrücken umkippen einziehen einbrechen auswandern
  erscheinen fließen abbiegen einbiegen
`);
const BUT = words("begehen bekommen zurückbekommen bereisen verfolgen gefallen überstürzen befolgen übergehen überfallen befahren erfahren überspringen bestehen mitbekommen");
/** Only of "it". */
const IT = words("regnen schneien");
/** Only of "it" and "they". */
const THINGS = words("geschehen gelingen");
/** sich vorstellen: ich stelle mir vor. */
const DATIVE = words("vorstellen leisten einbilden merken");

/** mich, dich, sich; but "ich stelle mir vor". */
export const ownPronouns = (lemma: string): readonly string[] =>
  [...(DATIVE.has(lemma.replace(/^sich /, "")) ? ["mir", "dir"] : ["mich", "dich"]), "sich", "uns", "euch", "sich"];

const j = (xs: string[]) => xs.join("|");
const P6 = [0, 1, 2, 3, 4, 5];
const ENDS_S = /[sßzx]$/;
/** arbeitest, öffnest, atmest: an e before the ending. */
const NEEDS_E = /([dt]|(ch|[^aeiouäöüylrhmn])[mn])$/;
const umlaut = (s: string) => {
  if (/au(?=[^aeiouäöü]*$)/.test(s)) return s;
  const i = Math.max(s.lastIndexOf("a"), s.lastIndexOf("o"), s.lastIndexOf("u"));
  return i < 0 || i < Math.max(s.lastIndexOf("i"), s.lastIndexOf("e")) ? s : s.slice(0, i) + ({ a: "ä", o: "ö", u: "ü" } as Record<string, string>)[s[i]!] + s.slice(i + 1);
};
/** wäre, wärest, wäre, wären, wäret, wären. */
const inE = (form: string) => ["", "st", "", "n", "t", "n"].map((e) => form + e);

interface Verb { t: PackedTable; /** The participle has no ge-. */ bare: boolean }

/** A verb without a loose prefix. */
function firm(v: string): Verb | null {
  if (FIXED[v]) return { t: { ...FIXED[v] }, bare: false };
  const modal = MODAL[v];
  if (modal) {
    const [now, past, would, ihr] = modal;
    const stem = v.slice(0, -2);
    return { bare: false, t: {
      ind_present: j([now, now === "muss" ? "musst" : `${now}st`, now, v, ihr, v]), ind_preterite: j(inE(past)), subj_present: j([`${stem}e`, `${stem}est`, `${stem}e`, v, `${stem}et`, v]),
      subj_past: j(inE(would)), imperative: "|||||", infinitive: v, present_participle: "", past_participle: `ge${past.slice(0, -1)}`,
    } };
  }
  let prefix = "";
  let root = v;
  const strongOf = (w: string) => (WEAK.has(w) ? undefined : STRONG[w]);
  let strong = strongOf(v);
  const m = NO_PREFIX.has(v) || NOT_LOOSE.has(v) && /^(antworten|angeln|arbeiten|anfeinden|einigen)$/.test(v) ? null : FIRM.exec(v);
  if (!strong && m && !WEAK.has(v)) {
    // begreifen, missverstehen: like greifen, verstehen
    const inner = firm(v.slice(m[0].length));
    if (inner && (strongOf(v.slice(m[0].length)) || FIXED[v.slice(m[0].length)] || inner.bare)) {
      [prefix, root] = [m[0], v.slice(m[0].length)];
      const add = (cell: string) => cell.split("|").map((f) => (f ? prefix + f : "")).join("|");
      const t = Object.fromEntries(Object.entries(inner.t).map(([k, cell]) => [k, add(cell)]));
      const pp = inner.t.past_participle!;
      t.past_participle = prefix + (inner.bare ? pp : pp.replace(/^ge/, ""));
      return { t, bare: true };
    }
  }
  const bare = !!m || /ieren$/.test(v) && v !== "frieren" && !/^(frieren|zieren)$/.test(v) || /^(interviewen|prophezeien|miauen)$/.test(v) || (!!strong && /^(be|emp|er|ge|ver)/.test(v) && !NO_PREFIX.has(v));
  if (!/(e[lr]n|[^e]n|en)$/.test(v)) return null;

  const soft = /e[lr]n$/.test(v); // handeln, ändern
  const stem = soft ? v.slice(0, -1) : v === "knien" ? "knie" : v.replace(/e?n$/, "");
  if (!/[aeiouäöüy]/.test(stem)) return null;
  const e = NEEDS_E.test(stem) && !soft ? "e" : "";
  const first = soft ? (/eln$/.test(v) ? `${stem.slice(0, -2)}le` : `${stem}e`) : stem.endsWith("e") ? stem : `${stem}e`;
  const st = (s: string, x = "") => (ENDS_S.test(s) && !x ? `${s}t` : `${s}${x}st`);
  const plural = v;
  const you = strong?.you;
  const present = [
    first,
    you ? st(you) : st(stem, e),
    you ? (/t$/.test(you) ? you : `${you}t`) : `${stem}${e}t`,
    plural, `${stem}${e}t`, plural,
  ];
  let past: string[];
  let would: string[];
  if (!strong || /te$/.test(strong.past)) {
    const base = strong ? strong.past : `${stem}${e}te`;
    past = inE(base);
    would = inE(strong?.would ?? base);
  } else {
    const p = strong.past;
    const long = /[dt]$/.test(p) ? "e" : "";
    const n = p.endsWith("ie") ? "n" : "en";
    past = [p, `${p}${ENDS_S.test(p) || long ? "e" : ""}st`, p, p + n, `${p}${long}t`, p + n];
    const w = strong.would ?? (p.endsWith("ie") ? p : `${umlaut(p)}e`);
    would = inE(w);
  }
  const s1 = soft ? [first, `${stem}st`, first, plural, `${stem}t`, plural] : [first, `${first}st`, first, plural, `${first}t`, plural];
  const changed = you && !/[äö]/.test(you) ? you : ""; // gib, nimm; but fahr
  const order = changed ? changed : soft || e || /[^aeiouäöü]ig$/.test(stem) || stem.endsWith("e") ? first : stem;
  const pp = strong ? strong.pp : `${stem}${e}t`;
  return {
    bare,
    t: {
      ind_present: j(present), ind_preterite: j(past), subj_present: j(s1), subj_past: j(would), imperative: j(["", order, "", "", `${stem}${e}t`, `${plural} Sie`]),
      infinitive: v, present_participle: `${v}d`, past_participle: bare ? pp : `ge${pp}`,
    },
  };
}

/** The loose prefix of a verb: an, of anrufen. */
export function looseOf(verb: string): string {
  if (NOT_LOOSE.has(verb) || WEAK.has(verb) && /^(urteilen|unter|be|ver)/.test(verb)) return "";
  for (const p of LOOSE) {
    const rest = verb.slice(p.length);
    if (!verb.startsWith(p) || (rest.length < 4 && rest !== "tun")) continue;
    if (p === "unter" && !/^(gehen|bringen|kommen|ordnen)$/.test(rest)) continue;
    if (p === "wider" && rest !== "spiegeln") continue;
    // analysieren, absolvieren; but ausprobieren
    if (/ieren$/.test(rest) && !/^(marsch|prob|kass|sort|stud|rad|not|kop|telefon|fr|spaz)ieren$/.test(rest)) continue;
    if (/[aeiouäöü].*(en|e[lr]n|tun)$/.test(rest) || rest === "tun" || rest === "knien") return p;
  }
  return "";
}

/** The table of a verb in its dictionary form; null when it isn't a single verb. */
export function deVerb(lemma: string): PackedTable | null {
  const self = /^sich /.test(lemma);
  const v = lemma.replace(/^sich /, "");
  if (!/^[a-zäöüß]+n$/.test(v) || v.length < 3) return null;
  if (v === "möchten") {
    return { ind_present: "möchte|möchtest|möchte|möchten|möchtet|möchten", ind_preterite: "|||||", subj_present: "|||||", subj_past: "|||||", imperative: "|||||", infinitive: v, present_participle: "", past_participle: "", auxiliary: "haben" };
  }
  const loose = looseOf(v);
  const root = v.slice(loose.length);
  const made = v === "abhängen" ? HUNG : firm(root);
  if (!made) return null;
  const { t } = made;
  const be = !self && !BUT.has(v) && (BE.has(v) || BE.has(root) && !/^(einschlafen)$/.test(root) || [...BE].some((b) => firmRoot(root) === b));
  const pronouns = ownPronouns(v);
  const only = IT.has(v) ? [2] : THINGS.has(root) ? [2, 5] : P6;
  const finite = (cell: string, order = false) =>
    j(cell.split("|").map((f, i) => {
      if (!f || (!order && !only.includes(i)) || (order && only !== P6)) return "";
      const own = self ? ` ${order && i === 1 ? pronouns[1] : pronouns[i]}` : "";
      return f + own + (loose ? ` ${loose}` : "");
    }));
  return {
    ind_present: finite(t.ind_present!), ind_preterite: finite(t.ind_preterite!), subj_present: finite(t.subj_present!), subj_past: finite(t.subj_past!), imperative: finite(t.imperative!, true),
    infinitive: (self ? "sich " : "") + v, present_participle: t.present_participle ? loose + t.present_participle : "", past_participle: loose + t.past_participle,
    auxiliary: be ? "sein" : "haben",
  };
}

/** gehen of vergehen: for the auxiliary. */
const firmRoot = (v: string) => (NO_PREFIX.has(v) ? v : v.replace(/^(er|ver|zer|ent)(?=(gehen|kommen|laufen|fallen|sterben|sinken|schwinden|fliehen|eilen|springen|gleiten)$)/, ""));

/** abhängen: hing ab. Without an object hängen is strong. */
const HUNG: Verb = {
  bare: false,
  t: {
    ind_present: "hänge|hängst|hängt|hängen|hängt|hängen", ind_preterite: "hing|hingst|hing|hingen|hingt|hingen", subj_present: "hänge|hängest|hänge|hängen|hänget|hängen",
    subj_past: "hinge|hingest|hinge|hingen|hinget|hingen", imperative: "|häng|||hängt|hängen Sie", infinitive: "hängen", present_participle: "hängend", past_participle: "gehangen",
  },
};
