// Norwegian (bokmål) nouns and adjectives with their endings: jente, jenta, jenter, jentene;
// stor, stort, store, større. Where two forms are allowed both are made: these are only for
// finding words, so a form too many does no harm.
import type { Gender } from "../types.ts";
import type { FormKind, WordForm } from "../word-forms.ts";

const rows = (s: string) => new Map(s.trim().split("\n").map((l) => l.trim().split(" ")).map(([w, ...f]) => [w!, f] as [string, string[]]));

/** The "the ..." form, the plural and the "the" plural of nouns that go their own way; also of
 *  words that end in one of them: hovedstad. */
const NOUNS = rows(`
  mann mannen menn mennene
  hånd hånda/hånden hender hendene
  tann tanna/tannen tenner tennene
  natt natta/natten netter nettene
  bok boka/boken bøker bøkene
  fot foten føtter føttene
  rot rota/roten røtter røttene
  strand stranda/stranden strender strendene
  stad staden steder stedene
  kraft krafta/kraften krefter kreftene
  bonde bonden bønder bøndene
  bror broren brødre brødrene
  far faren fedre fedrene
  mor mora/moren mødre mødrene
  søster søstera/søsteren søstre søstrene
  datter dattera/datteren døtre døtrene
  ku kua/kuen kuer/kyr kuene/kyrne
  gås gåsa/gåsen gjess gjessene
  mus musa/musen mus musene
  sko skoen sko/skor skoene
  ski skia/skien ski skiene
  ting tingen ting tingene
  feil feilen feil feilene
  tå tåa/tåen tær tærne
  klo kloa/kloen klør klørne
  kne kneet knær knærne
  tre treet trær trærne
  øye øyet øyne øynene
  øre øret ører ørene
  barn barnet barn barna/barnene
  bein beinet bein beina/beinene
  meter meteren meter meterne
  kilometer kilometeren kilometer kilometerne
  liter literen liter literne
  kilo kiloen/kiloet kilo kiloene
  himmel himmelen himler himlene
  sommer sommeren somre/somrer somrene
  hammer hammeren hammere/hamre hamrene/hammerne
  finger fingeren fingre/fingrer fingrene
  åker åkeren åkre/åkrer åkrene
  alder alderen aldre/aldrer aldrene
  tiger tigeren tigre/tigrer tigrene
  vinter vinteren vintre/vintrer vintrene
  genser genseren gensere genserne
  skulder skuldera/skulderen skuldre/skuldrer skuldrene
  morgen morgenen morgener/morgner morgenene/morgnene
  eksamen eksamenen eksamener eksamenene
  teater teatret/teateret teatre/teater teatrene
  kapittel kapitlet/kapittelet kapitler/kapittel kapitlene
  sted stedet steder stedene
  forelder forelderen foreldre foreldrene
  foreldre foreldrene forelder -
  besteforeldre besteforeldrene besteforelder -
  klær klærne - -
  penger pengene - -
  vekslepenger vekslepengene - -
  briller brillene - -
  utlandet - - -
  forsvar forsvaret forsvar forsvarene
  data dataen data dataene
  mynt mynten mynter myntene
  program programmet program/programmer programmene
  by byen byer byene
  søvn søvnen - -
  møbel møbelet/møblet møbler møblene
  våpen våpenet/våpnet våpen våpnene
  middel middelet/midlet midler midlene
  gulrot gulrota/gulroten gulrøtter gulrøttene
  lekser leksene lekse -
  voksen voksne voksne voksne
  fremmed fremmede fremmede fremmede
  ansatt ansatte ansatte ansatte
  reisende reisende reisende reisende
  overlevende overlevende overlevende overlevende
  idé ideen ideer ideene
  kafé kafeen/kaféen kafeer/kaféer kafeene/kaféene
  passasjer passasjeren passasjerer passasjerene
  karakter karakteren karakterer karakterene
  faktum faktumet fakta faktaene
  sentrum sentrumet/sentret sentre/sentrer sentrene
  studio studioet studioer/studio studioene
  foto fotoet fotoer/foto fotoene
  konto kontoen kontoer/konti kontoene
  piano pianoet pianoer/piano pianoene
`);
/** So short that many words end in them by chance. */
const WHOLE_ONLY = new Set("far mor rot by ku ski sko klo tå tre øre mus liter meter ting data mynt fot tiger alder".split(" "));

/** The m or n is doubled before an ending: drømmen, rommet. */
const DOUBLE = /(drøm|medlem|strøm|kam|stam|hjem|rom|program|diagram|lam|sum|flom|klem|skam|skam|slam|dom)$/;
const doubled = (w: string) => (DOUBLE.test(w) ? `${w}m` : w);

/** nøkkel, vakker, sulten: the e goes, and a double consonant before it becomes single. */
const DROPS = /[aeiouyæøå].*[^aeiouyæøå](el|er|en)$/;
const dropped = (w: string) => (w.slice(0, -2) + w.at(-1)).replace(/([bdfgklmnprst])\1([lrn])$/, "$1$2");

/** Neuter nouns that can also take -er: hoteller, resultater. Not the short ones: håp and forsøk
 *  have no plural "håper", which is a verb. */
const ER = /^(verb|punkt)$|punkt$|[aeiouyæøå].*(ment|ent|at|ett|ekt|ikt|ukt|ur|i|iv|a|o|u|å|ek|em|al|am|irus|irkus|ell|or|ir|en|on|ol|et|ed|ipp|id|um|ass|skrift)$/;

function nounRows(w: string, gender: Gender | null): string[][] {
  const own = NOUNS.get(w) ?? [...NOUNS].filter(([k]) => !WHOLE_ONLY.has(k) && w.endsWith(k)).sort(([a], [b]) => b.length - a.length).map(([k, f]) =>
    f.map((cell) => cell.split("/").map((x) => (x === "-" ? x : w.slice(0, -k.length) + x)).join("/")))[0]
    ?? (/..(far|mor)$/.test(w) && !/humor$/.test(w) ? NOUNS.get(w.slice(-3))!.map((cell) => cell.split("/").map((x) => w.slice(0, -3) + x).join("/")) : undefined);
  if (own) return [0, 1].map((i) => own.map((c) => { const all = c === "-" ? [""] : c.split("/"); return all[i] ?? all[0]!; }));
  if (gender === "neuter") {
    if (/eum$|ium$/.test(w)) return [[w.replace(/um$/, "et"), w.replace(/um$/, "er"), w.replace(/um$/, "ene")]];
    if (/e$/.test(w) && w.length > 3) return [[`${w}t`, `${w}r`, `${w}ne`]];
    if (/e[lr]$/.test(w) && DROPS.test(w)) {
      const d = dropped(w);
      return [[`${d}et`, /r$/.test(w) ? `${d}e` : `${d}er`, `${d}ene`], [`${w}et`, w, `${w}ene`]]; // eksempel, eksempler; nummer, numre
    }
    const s = doubled(w);
    return [[`${s}et`, w, `${s}ene`], ...(ER.test(w) ? [[`${s}et`, `${s}er`, `${s}ene`]] : [])];
  }
  const feminine = gender !== "masculine" && gender !== "common" && !/a$/.test(w);
  const both = (row: string[], a: string) => (feminine ? [row, [a, row[1]!, row[2]!]] : [row]);
  const others = gender === null ? nounRows(w, "neuter") : [];
  if (/e$/.test(w) && w.length > 2) return [...both([`${w}n`, `${w}r`, `${w}ne`], `${w.slice(0, -1)}a`), ...others];
  if (/[^aeiouyæøå]er$|[io]er$/.test(w) && w.length > 3) return [...both([`${w}en`, `${w}e`, `${w}ne`], `${w}a`), ...others]; // lærer, lærere
  if (/el$/.test(w) && DROPS.test(w) && !/([^dn]|for)del$|^(kamel|juvel|kanel)$/.test(w)) return [...both([`${w}en`, `${dropped(w)}er`, `${dropped(w)}ene`], `${w}a`), ...others];
  const s = doubled(w);
  return [...both([`${s}en`, `${s}er`, `${s}ene`], `${s}a`), ...others];
}

/** Neuter, plural and with "the", more, most (and "the most"). */
const ADJECTIVES = rows(`
  liten lite/lita små/lille mindre minst/minste
  gammel gammelt gamle eldre eldst/eldste
  god godt gode bedre best/beste
  bra - - bedre best/beste
  dårlig - dårlige dårligere/verre dårligst/dårligste/verst/verste
  ond ondt onde verre/ondere verst/ondest
  stor stort store større størst/største
  ung ungt unge yngre yngst/yngste
  lang langt lange lengre lengst/lengste
  tung tungt tunge tyngre tyngst/tyngste
  få - - færre færrest/færreste
  mange - - flere flest/fleste
  mye - - mer/mere mest/meste
  nær nært nære nærmere nærmest/nærmeste
  egen eget/eiga egne - -
  annen annet/anna andre - -
  bitteliten bittelite/bittelita bittesmå/bittelille - -
  slem slemt slemme slemmere slemmest/slemmeste
  full fullt fulle fullere fullest/fulleste
  regnfull regnfullt regnfulle - -
  sprø sprøtt sprø/sprøe sprøere sprøest/sprøeste
  sjalu - - - -
  viss visst visse - -
  best - beste - -
  verst - verste - -
  viktigst - viktigste - -
  fornøyd - fornøyde - -
  dum dumt dumme dummere dummest/dummeste
  tom tomt tomme tommere tommest/tommeste
  stram stramt stramme strammere strammest/strammeste
  blå blått blå/blåe blåere blåest/blåeste
  grå grått grå/gråe gråere gråest/gråeste
  rå rått rå/råe råere råest/råeste
  fri fritt frie friere friest/frieste
  ny nytt nye nyere nyest/nyeste
  glad - glade gladere gladest/gladeste
  redd - redde reddere reddest/reddeste
`);

const SAME = new Set("gratis annerledes felles stakkars middels feil nok alene".split(" "));

function adjective(w: string): WordForm[] {
  const out: WordForm[] = [];
  const add = (kind: FormKind, cell: string) => cell !== "-" && cell.split("/").forEach((form) => out.push({ form, kind }));
  const own = ADJECTIVES.get(w);
  if (own) {
    (["neuter", "inflected", "comparative", "superlative"] as const).forEach((k, i) => add(k, own[i]!));
    return out;
  }
  if (/[eao-]$/.test(w) || SAME.has(w)) return out; // moderne, rosa, gratis
  if (/..et$/.test(w) && !/(kret|^(het|fet))$/.test(w)) {
    add("inflected", `${w.slice(0, -1)}de/${w}e`); // skuffet, skuffede
    return out;
  }
  const some = /som$/.test(w); // morsom, morsomme, morsomst
  const stem = some ? `${w}m` : DROPS.test(w) ? dropped(w) : w;
  // No -t after -ig, -t and most -sk: viktig, svart, politisk; but friskt, vått, feigt.
  if (/^(våt|søt|het|hvit|fet|flat)$/.test(w)) add("neuter", `${w}t`);
  else if (!/([^e]ig|t|..sk)$/.test(w) || /^(frisk|fersk|rask|falsk)$/.test(w)) add("neuter", stem === w && /([bdfgklmnprst])\1$/.test(w) ? `${w.slice(0, -1)}t` : `${w}t`);
  add("inflected", `${stem}e`);
  add("comparative", `${stem}ere`);
  add("superlative", some || /[^e]ig$/.test(w) ? `${w}st/${w}ste` : `${stem}est/${stem}este`);
  return out;
}

export function nbForms(w: string, noun: boolean, gender: Gender | null): WordForm[] {
  if (/[^\p{L}-]/u.test(w)) return [];
  if (!noun) return adjective(w);
  const out: WordForm[] = [];
  const all = nounRows(w, gender);
  for (const [one, many, theMany] of all) {
    if (one) out.push({ form: one, kind: "definite" });
    if (many) out.push({ form: many, kind: "plural" });
    if (theMany) out.push({ form: theMany, kind: "definitePlural" });
  }
  for (const f of [w, ...all.flat()]) if (f && !/[sxz]$/.test(f)) out.push({ form: `${f}s`, kind: "genitive" });
  return out;
}
