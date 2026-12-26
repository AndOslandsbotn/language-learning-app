// Swedish nouns and adjectives with their endings: flicka, flickan, flickor, flickorna; stor,
// stort, stora, större. A noun that could go two ways gets both plurals: a form too many does
// no harm, since these are only for finding words.
import type { Gender } from "../types.ts";
import type { FormKind, WordForm } from "../word-forms.ts";

const words = (s: string) => new Set(s.trim().split(/\s+/));
const rows = (s: string) => new Map(s.trim().split("\n").map((l) => l.trim().split(" ")).map(([w, ...f]) => [w!, f] as [string, string[]]));

/** The one "the ..." form, the plural and "the" plural of nouns that go their own way. */
const NOUNS = rows(`
  man mannen män männen
  brandman brandmannen brandmän brandmännen
  vetenskapsman vetenskapsmannen vetenskapsmän vetenskapsmännen
  hand handen händer händerna
  strand stranden stränder stränderna
  tand tanden tänder tänderna
  stad staden städer städerna
  huvudstad huvudstaden huvudstäder huvudstäderna
  rand randen ränder ränderna
  natt natten nätter nätterna
  midnatt midnatten midnätter midnätterna
  bok boken böcker böckerna
  ordbok ordboken ordböcker ordböckerna
  guidebok guideboken guideböcker guideböckerna
  dagbok dagboken dagböcker dagböckerna
  plånbok plånboken plånböcker plånböckerna
  skrivbok skrivboken skrivböcker skrivböckerna
  fot foten fötter fötterna
  rot roten rötter rötterna
  morot moroten morötter morötterna
  son sonen söner sönerna
  sonson sonsonen sonsöner sonsönerna
  systerson systersonen systersöner systersönerna
  brorson brorsonen brorsöner brorsönerna
  ko kon kor korna
  sko skon skor skorna
  tå tån tår tårna
  klo klon klor klorna
  mus musen möss mössen
  gås gåsen gäss gässen
  bonde bonden bönder bönderna
  fader fadern fäder fäderna
  far fadern fäder fäderna
  farfar farfadern farfäder farfäderna
  morfar morfadern morfäder morfäderna
  svärfar svärfadern svärfäder svärfäderna
  mor modern mödrar mödrarna
  farmor farmodern farmödrar farmödrarna
  mormor mormodern mormödrar mormödrarna
  svärmor svärmodern svärmödrar svärmödrarna
  bror brodern bröder bröderna
  farbror farbrodern farbröder farbröderna
  morbror morbrodern morbröder morbröderna
  dotter dottern döttrar döttrarna
  systerdotter systerdottern systerdöttrar systerdöttrarna
  dotterdotter dotterdottern dotterdöttrar dotterdöttrarna
  brorsdotter brorsdottern brorsdöttrar brorsdöttrarna
  nöt nöten nötter nötterna
  land landet länder länderna
  utland utlandet utländer utländerna
  öga ögat ögon ögonen
  öra örat öron öronen
  huvud huvudet huvuden huvudena
  schema schemat scheman schemana
  tema temat teman temana
  hjärta hjärtat hjärtan hjärtana
  examen examen examina examina
  tentamen tentamen tentamina tentamina
  kafé kaféet kaféer kaféerna
  ben benet ben benen
  barn barnet barn barnen
  mun munnen munnar munnarna
  vän vännen vänner vännerna
  flickvän flickvännen flickvänner flickvännerna
  pojkvän pojkvännen pojkvänner pojkvännerna
  himmel himlen himlar himlarna
  djävul djävulen djävlar djävlarna
  sommar sommaren somrar somrarna
  morgon morgonen morgnar morgnarna
  afton aftonen aftnar aftnarna
  sekel seklet sekler seklen
  fängelse fängelset fängelser fängelserna
  bi biet bin bina
  geni geniet genier genierna
  parti partiet partier partierna
  batteri batteriet batterier batterierna
  bageri bageriet bagerier bagerierna
  knä knäet knän knäna
  trä träet trän träna
  frö fröet frön fröna
  te teet teer teerna
  drama dramat dramer dramerna
  stadion stadion stadion stadion
  lakan lakanet lakan lakanen
  faktum faktumet fakta fakta
  förflutet förflutna - -
  nyheter nyheterna - -
  pengar pengarna pengarna -
  kläder kläderna - -
  föräldrar föräldrarna förälder föräldern
  farföräldrar farföräldrarna - -
  morföräldrar morföräldrarna - -
  uppgifter uppgifterna - -
  sopor soporna - -
  byxor byxorna - -
  jeans jeansen - -
  glasögon glasögonen - -
  datum datumet datum datumen
  fiende fienden fiender fienderna
  frände fränden fränder fränderna
  hustru hustrun hustrur hustrurna
  fru frun fruar fruarna
  intervju intervjun intervjuer intervjuerna
  kilo kilot kilon kilona
  konto kontot konton kontona
  kvitto kvittot kvitton kvittona
  foto fotot foton fotona
  piano pianot pianon pianona
  bokstav bokstaven bokstäver bokstäverna
  nummer numret nummer numren
  telefonnummer telefonnumret telefonnummer telefonnumren
  bekymmer bekymret bekymmer bekymren
  botten bottnen bottnar bottnarna
  tv tv:n tv:ar tv:arna
  data datan - -
  radio radion radior radiorna
  studio studion studior studiorna
  bio bion biografer biograferna
  centrum centrumet centrum centrumen
  köpcentrum köpcentrumet köpcentrum köpcentrumen
  väsen väsendet väsen väsendena
  åker åkern åkrar åkrarna
  vuxen vuxna vuxna -
  anställd anställda anställda -
  början början - -
  önskan önskan önskningar önskningarna
  verkan verkan verkningar verkningarna
  problem problemet problem problemen
  avokado avokadon avokador avokadorna
  papper papperet papper papperen
  bebis bebisen bebisar bebisarna
  fenomen fenomenet fenomen fenomenen
  ansökan ansökan ansökningar ansökningarna
  begäran begäran - -
  efterfrågan efterfrågan - -
  service servicen - -
  fe fen feer feerna
`);

/** The m or n is doubled before an ending: drömmen, rummet. */
const DOUBLE = /(dröm|ström|kam|stam|medlem|gom|hem|rum|program|diagram|lamm|kram)$/;
const doubled = (w: string) => (DOUBLE.test(w) && !/dom$|mm$|kram$/.test(w) ? w + "m" : w);

/** nyckel, vacker, öppen: the e goes before an ending. Not sten or hel: the e is their only vowel. */
const DROPS = /[aeiouyåäö].*[^aeiouyåäö](el|er|en)$/;

/** Nouns with only one likely plural, by how they end. */
const AR = /(ing|dom|lek|[^aeiouyåäö]el|en|kniv|bil|dag|båt|häst|hund|fågel|tvätt|sked|stol|vägg|väg|sjö|ö|arm|skog|sten|fisk|katt|kropp|dörr|kväll|höst|vår|buss)$/;
const ER = /(het|ion|tet|ik|ist|ant|ent|and|skap|at|ör|är|or|ur|al|ell|nad|graf|log|nom|it|else|iv|ans|ens|ut|et|yt|ie|é|i|ad|sak|bild|färg|plats|form|text|film|park|punkt|månad|sång|vän|gäst|tjänst|konst|kust|kost|roll|sort|kund|minut|del)$/;

function nounRows(w: string, neuter: boolean | null): string[][] {
  const own = NOUNS.get(w);
  if (own) return [own.map((f) => (f === "-" ? "" : f))];
  const n = neuter;
  if (n === null) return [...nounRows(w, true), ...nounRows(w, false)];
  if (n) {
    if (/um$/.test(w) && w.length > 4 && !/rum$/.test(w)) return [[w.replace(/um$/, "et"), w.replace(/um$/, "er"), w.replace(/um$/, "erna")], [`${w}et`, w, `${w}en`]];
    if (/eri$/.test(w)) return [[`${w}et`, `${w}er`, `${w}erna`]];
    if (/ande$|ende$/.test(w)) return [[`${w}t`, `${w}n`, `${w}na`]];
    if (/[aeiouyåäöé]$/.test(w)) return [[`${w}t`, `${w}n`, `${w}na`], ...(/[aeiouy]e$|[iouyåäöé]$/.test(w) ? [[`${w}et`, w, `${w}na`]] : [])];
    if (DROPS.test(w)) {
      const stem = w.slice(0, -2) + w.at(-1); // fönster, fönstret; tecken, tecknet
      return [[`${stem}et`, w, `${stem}en`], ...(/en$/.test(w) ? [[`${stem}et`, w, `${stem}en`]] : []), [`${w}et`, w, `${w}en`]];
    }
    const s = doubled(w);
    return [[`${s}et`, w, `${s}en`]];
  }
  if (/a$/.test(w)) return [[`${w}n`, `${w.slice(0, -1)}or`, `${w.slice(0, -1)}orna`]];
  if (/are$/.test(w)) return [[`${w}n`, w, `${w.slice(0, -1)}na`]];
  if (/ande$|ende$/.test(w)) return [[`${w}n`, w, `${w}na`]];
  if (/else$|ie$|je$|ude$|ide$/.test(w)) return [[`${w}n`, `${w}r`, `${w}rna`]];
  if (/iker$/.test(w)) return [[`${w}n`, w, `${w}na`]]; // politiker
  if (/e$/.test(w)) return [[`${w}n`, `${w.slice(0, -1)}ar`, `${w.slice(0, -1)}arna`]];
  if (DROPS.test(w)) {
    const stem = w.slice(0, -2) + w.at(-1); // nyckel, nyckeln, nycklar; öken, öknen
    const one = /en$/.test(w) ? `${stem}en` : `${w}n`;
    return [[one, `${stem}ar`, `${stem}arna`], ...(/el$|er$/.test(w) ? [[one, `${stem}er`, `${stem}erna`]] : [])];
  }
  const s = /um$/.test(w) ? w : doubled(w);
  const one = /[åöoéyäi]$/.test(w) ? `${w}n` : /(or|är)$/.test(w) && w.length > 4 && !/är$/.test(w) ? `${w}n` : `${s}en`;
  const ar = [one, `${s}ar`, `${s}arna`];
  const er = [one, `${s}er`, `${s}erna`];
  const [isAr, isEr] = [AR.test(w), ER.test(w)];
  return isAr && !isEr ? [ar] : isEr && !isAr ? [er] : [ar, er];
}

/** Neuter, plural and with "the", more, most (and "the most"). */
const ADJECTIVES = rows(`
  liten litet små/lilla mindre minst/minsta
  gammal gammalt gamla äldre äldst/äldsta
  god gott goda godare/bättre godast/bäst/bästa
  bra - - bättre bäst/bästa
  dålig dåligt dåliga sämre sämst/sämsta
  stor stort stora större störst/största
  ung ungt unga yngre yngst/yngsta
  lång långt långa längre längst/längsta
  hög högt höga högre högst/högsta
  låg lågt låga lägre lägst/lägsta
  tung tungt tunga tyngre tyngst/tyngsta
  trång trångt trånga trängre trängst/trängsta
  grov grovt grova grövre grövst/grövsta
  många - - fler/flera flest/flesta
  mycket - - mer/mera mest/mesta
  egen eget egna - -
  ledsen ledset ledsna ledsnare ledsnast/ledsnaste
  dum dumt dumma dummare dummast/dummaste
  tom tomt tomma tommare tommast/tommaste
  nästa - - - -
  annan annat andra - -
`);

function adjective(w: string): WordForm[] {
  const out: WordForm[] = [];
  const add = (kind: FormKind, cell: string) => cell !== "-" && cell.split("/").forEach((form) => out.push({ form, kind }));
  const own = ADJECTIVES.get(w);
  if (own) {
    (["neuter", "inflected", "comparative", "superlative"] as const).forEach((k, i) => add(k, own[i]!));
    return out;
  }
  if (/[ae]$/.test(w) || /([^aeiouyåäös]|ti)s$/.test(w)) return out; // extra, ledande, gratis
  const vowel = /[aeiouyåäö]$/.test(w);
  const stem = DROPS.test(w) ? w.slice(0, -2) + w.at(-1) : w; // enkel, vacker, mogen
  const neuter = vowel ? `${w}tt`
    : /(en)$/.test(w) && stem !== w ? `${w.slice(0, -1)}t`
    : /[aeiouyåäö]d$/.test(w) && !/ad$/.test(w) || /^glad$/.test(w) ? `${w.slice(0, -1)}tt`
    : /[^aeiouyåäö]d$|ad$/.test(w) ? `${w.slice(0, -1)}t`.replace(/dt$/, "dd")
    : /^[^aeiouyåäö]*[aeiouyåäö]t$/.test(w) ? `${w}t`
    : /t$/.test(w) ? w
    : /nn$|ss$/.test(w) && !/viss$/.test(w) ? (/ss$/.test(w) ? `${w}t` : `${w.slice(0, -1)}t`)
    : `${w}t`;
  add("neuter", neuter);
  if (/[^l]ad$/.test(w) && w.length > 4) {
    add("inflected", `${w}e`); // älskade
    return out;
  }
  add("inflected", vowel ? `${w}a` : `${stem}a`);
  if (vowel) add("inflected", w === "blå" || w === "grå" ? w : `${w}e`);
  else add("inflected", `${stem}e`);
  add("comparative", `${stem}are`);
  add("superlative", `${stem}ast`);
  add("superlative", `${stem}aste`);
  return out;
}

export function svForms(w: string, noun: boolean, gender: Gender | null): WordForm[] {
  if (/\s/.test(w)) return [];
  if (!noun) return adjective(w);
  const neuter = gender === "neuter" ? true : gender === "common" ? false : null;
  const out: WordForm[] = [];
  const genitive = (form: string) => form && !/[sxz]$/.test(form) && out.push({ form: `${form}s`, kind: "genitive" });
  const all = nounRows(w, neuter);
  for (const [one, many, theMany] of all) {
    if (one) out.push({ form: one, kind: "definite" });
    if (many) out.push({ form: many, kind: "plural" });
    if (theMany) out.push({ form: theMany, kind: "definitePlural" });
  }
  genitive(w);
  for (const row of all) for (const f of row) genitive(f);
  return out;
}
