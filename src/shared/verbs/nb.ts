// Norwegian verbs (bokmål). A verb has one form for all persons. The groups follow from the lists
// below; a verb in none of them is regular: kaste, kastet or kasta. Verbs made with a prefix go
// like the verb after it: beskrive, skrive.
import type { PackedTable } from "../conjugate.ts";

const words = (s: string) => new Set(s.trim().split(/\s+/));

/** kjøpe, kjøpte, kjøpt; glemme, glemte, glemt; møte, møtte, møtt. All verbs in -ere are here too. */
const TE = words(`
  erklære gjenspeile ale anbefale anstrenge anvende bake befale begynne beføle bestille betale blåse brenne bruke dele dømme døpe drepe drømme dvele felle forberede forene forsyne
  føle fylle føre gjemme glemme helle hende henge hilse hvile høre kjemme kjenne kjøle kjøpe kjøre klare klemme knele knuse koke krympe leke lene lese lete like lime
  lure lyse lære låne låse male melde mene møte måle nevne nyse nøle overtale peke reise ringe rope rose røre rømme røyke seile sende skape skremme skille skinne
  skjule skrape skylde skåle slenge slepe sløse smake smile spare spille spise spøke steke stemme stenge stille stupe styre støpe støte svare svinge svømme søke søle tale
  tape tenke tenne tjene trene trenge tvile tåle tømme utløse vare venne vende vise vokse øke avsløre bekjenne forklare løse beise hyse uttale unnskylde felle syne
`);
/** leve, levde, levd; bygge, bygde, bygd. */
const DE = words("leve kreve prøve øve bygge leie eie feie pleie veie bøye tøye føye fordøye kløyve veve grave gnage");
/** Regular, although they end like a verb of another group. */
const ET = words("avle fremme strømme omringe forlenge berike understreke innrømme beskytte vandre kollapse utnytte forårsake krysse merke forsterke rette henrette opprette skrubbe samle hevde lede veilede avlede utvikle hviske dekke ende lande blande våkne danne fornye svette bryne utarbeide");

/** Past and participle. A present that isn't the infinitive with -r comes first, before a colon. */
const STRONG: Record<string, string> = Object.fromEntries(`
  avvike avvek/avviket avveket
  be ba bedt
  binde bandt bundet
  bite bet bitt
  bli ble blitt
  brekke brakk brukket
  bringe brakte brakt
  bryte brøt brutt
  burde bør:burde burdet
  by bød/bydde budt
  bære bar båret
  dra dro/drog dratt/dradd
  drikke drakk drukket
  drive drev drevet
  dø døde dødd
  ete åt ett
  falle falt falt
  fare for/farte faret/fart
  finne fant funnet
  fly fløy fløyet
  flyte fløt flytt
  forsvinne forsvant forsvunnet
  fryse frøs frosset
  følge fulgte fulgt
  få fikk fått
  gi ga gitt
  gjelde gjaldt gjeldt
  gjøre gjør:gjorde gjort
  gli gled/glei glidd
  gripe grep grepet
  gråte gråt grått
  gå gikk gått
  ha hadde hatt
  hete het/hette hett
  hive hev/hivde hevet/hivd
  hjelpe hjalp hjulpet
  holde holdt holdt
  klype kløp/klypte kløpet/klypt
  komme kom kommet
  krype krøp krøpet
  kunne kan:kunne kunnet
  kvele kvalte kvalt
  lage lagde/laget lagd/laget
  la lot latt
  late lot latt
  le lo ledd
  legge la lagt
  lide led lidd
  ligge lå ligget
  love lovet/lovte lovet/lovt
  lyde lød lydt
  lyve løy løyet
  løpe løp løpt
  låte låt/lød lått
  minne minnet/minte minnet/mint
  måtte må:måtte måttet
  nyte nøt nytt
  rekke rakk rukket
  opptre opptrådte opptrådt
  renne rant rent
  ri red/rei ridd
  rive rev revet
  se så sett
  selge solgte solgt
  sette satte satt
  si sier:sa sagt
  sitte satt sittet
  skal skal:skulle skullet
  skje skjedde skjedd
  skjelve skalv skjelvet
  skli skled/sklei sklidd
  skrike skrek skreket
  skrive skrev skrevet
  skryte skrøt skrytt
  skyte skjøt skutt
  skyve skjøv skjøvet
  slippe slapp sluppet
  slå slo slått
  smøre smurte smurt
  sove sov sovet
  spre spredde spredd/spredt
  sprekke sprakk sprukket
  sprette spratt sprettet
  springe sprang sprunget
  spørre spør:spurte spurt
  stige steg steget
  stikke stakk stukket
  stinke stinket/stank stinket
  stjele stjal stjålet
  strekke strakk/strakte strukket/strakt
  stryke strøk strøket
  stå sto/stod stått
  sverge sverget/svor sverget/svoret
  synge sang sunget
  synke sank sunket
  ta tok tatt
  telle telte/talte telt/talt
  fortelle fortalte fortalt
  treffe traff truffet
  trekke trakk trukket
  trykke trykte/trykket trykt/trykket
  tvinge tvang tvunget
  tygge tygde/tygget tygd/tygget
  tørre tør:torde/turte tort/turt
  velge valgte valgt
  vil vil:ville villet
  ville vil:ville villet
  vinne vant vunnet
  vite vet:visste visst
  vri vred/vridde vridd
  være er:var vært
`.trim().split("\n").map((l) => [l.trim().split(" ")[0]!, l.trim().slice(l.trim().indexOf(" ") + 1)]));

const PREFIXES = "opprett vedlike tilbake tilfreds iverk rettferdig virkelig gjennom kringka mis miss for fore an av på opp ut inn inne til ned under over fram frem gjen mot med om er unn hen sam etter fra vold god del fast plan grunn øde ren kunn kniv be bi inn ad full misfor ute forut overbe gjenopp mistil".split(" ");

/** Verbs that always end in -s: present, past, participle. */
const DEPONENT: Record<string, string> = {
  synes: "synes syntes syntes", finnes: "finnes fantes funnes", lykkes: "lykkes lyktes lyktes", mislykkes: "mislykkes mislyktes mislyktes", møtes: "møtes møttes møttes",
  slåss: "slåss sloss slåss", samles: "samles samledes samles", trives: "trives trivdes trivdes", minnes: "minnes mintes mintes",
};
/** No passive and no orders: verbs like can and must. */
const MODAL = words("kunne burde måtte skal vil ville tørre");
const NO_PASSIVE = words("være bli ha hete komme gå stå ligge sitte sove dø gråte le reise hende skje springe falle synke stinke skinne renne forsvinne leve lide gli ri skli smile våkne sovne eksistere vokse drukne oppstå bo");

/** A list or table entry for the verb itself or the one it is made from: utse, se. */
function own<T>(v: string, find: (w: string) => T | undefined): { found: T; prefix: string } | null {
  const whole = find(v);
  if (whole !== undefined) return { found: whole, prefix: "" };
  for (const p of PREFIXES) {
    const found = v.startsWith(p) ? find(v.slice(p.length)) : undefined;
    if (found !== undefined && !MODAL.has(v.slice(p.length))) return { found, prefix: p };
  }
  return null;
}
const inList = (list: ReadonlySet<string>) => (w: string) => (list.has(w) ? true : undefined);

/** glemm-, but glem: Norwegian does not end a word in mm. */
const short = (stem: string) => stem.replace(/mm$/, "m");
/** Before -te and -de a double consonant is written once: kjente, bygde. */
const single = (stem: string) => stem.replace(/([bdfgklmnprst])\1$/, "$1");

function pastOf(v: string): [past: string, participle: string] | null {
  if (!/e$/.test(v) || /^[^aeiouyæøå]*e$/.test(v)) return /[aeiouyæøå]$/.test(v) ? [`${v}dde`, `${v}dd`] : null; // bo, bodde
  const stem = v.slice(0, -1);
  if (!ET.has(v)) {
    if (own(v, inList(DE))) return [`${single(stem)}de`, `${single(stem)}d`];
    if (own(v, inList(TE)) || (/ere$/.test(v) && /[aeiouyæøå].*ere$/.test(v))) {
      // møte, møtte, møtt; sende, sendte, sendt
      const root = /[aeiouyæøå]t$/.test(stem) ? stem : single(stem);
      return [`${root}te`, `${root}t`];
    }
  }
  return [`${stem}et / ${stem}a`, `${stem}et / ${stem}a`];
}

/** The table of a verb in its dictionary form; null when it isn't a single verb. */
export function nbVerb(lemma: string): PackedTable | null {
  const self = / seg$/.test(lemma);
  const v = lemma.replace(/ seg$/, "");
  if (!/^[a-zæøåé]+$/.test(v) || v.length < 2) return null;
  const none = { present_participle: "", pass_infinitive: "", pass_present: "" };
  if (/s$/.test(v)) {
    const forms = DEPONENT[v]?.split(" ");
    return forms ? { infinitive: v, ind_present: forms[0]!, ind_past: forms[1]!, past_participle: forms[2]!, imperative: "", ...none } : null;
  }
  const strong = ET.has(v) ? null : own(v, (w) => STRONG[w]);
  const all = (cell: string, prefix: string) => cell.split("/").map((f) => prefix + f).join(" / ");
  let present = `${v}r`;
  let past: string;
  let participle: string;
  if (strong) {
    const [first, pp] = strong.found.split(" ") as [string, string];
    const [now, then] = first.includes(":") ? (first.split(":") as [string, string]) : [null, first];
    if (now) present = strong.prefix + now;
    past = all(then, strong.prefix);
    participle = all(pp, strong.prefix);
  } else {
    const weak = pastOf(v);
    if (!weak) return null;
    [past, participle] = weak;
  }
  const modal = MODAL.has(v);
  // skrive: skriv; but se, gå, tro
  const stem = /[aeiouyæøå].*e$/.test(v.slice(strong?.prefix.length ?? 0)) && v !== "opptre" ? v.slice(0, -1) : v;
  const infinitive = v === "skal" ? "skulle" : v === "vil" ? "ville" : v;
  if (self) {
    const seg = (cell: string) => cell.split(" / ").map((x) => `${x} seg`).join(" / ");
    return { ...none, infinitive: lemma, ind_present: seg(present), ind_past: seg(past), past_participle: seg(participle), imperative: `${short(stem)} deg` };
  }
  const passive = !NO_PASSIVE.has(v) && !modal;
  return {
    infinitive, ind_present: present, ind_past: past, past_participle: participle, imperative: modal || v === "hete" ? "" : v === "være" ? "vær" : short(stem),
    present_participle: modal || v === "ha" ? "" : `${stem}ende`, pass_infinitive: passive ? `${v}s` : "", pass_present: passive ? `${v}s` : "",
  };
}
