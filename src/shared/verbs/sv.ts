// Swedish verbs. A verb has one form for all persons, so a table is short: present, past,
// supine, participles, imperative, and the passive with -s. The groups follow from the lists
// below; a verb in none of them is regular (group 1: kallar, kallade, kallat). Verbs made with a
// prefix go like the verb after it: beskriva, skriva.
import type { PackedTable } from "../conjugate.ts";

const words = (s: string) => new Set(s.trim().split(/\s+/));

/** Group 2: ringer, ringde, ringt; köper, köpte, köpt. */
const SECOND = words(`
  anlända använda avboja avböja befalla begrava behöva bekänna berömma bestämma beställa blåsa blöda blöta bränna bygga byta böja döma dränka drömma döpa
  fylla fälla fästa föda följa föra förbereda förhöra förstöra förtära gifta glömma gräva gälla gömma hysa hyra hälla hända hänga hjälpa höja höra häva anmäla råda förråda
  klippa klämma klösa knäböja krympa kräva kränka kväva kyla kyssa känna köpa köra leda leka leva lyda lyfta lysa låsa läka lära läsa lösa mista mäta märka möta
  nämna nära nysa påminna resa ringa rymma röja röka röra rösa samtycka skrämma skälla skänka sköta skölja släcka släppa slänga smeka smälta spränga
  steka ställa stämma stänga stöta störa stärka sträcka styra svälla svänga sända sänka söka söva täcka tända tänja tänka tömma trycka tycka
  tigga uppträda upptäcka utreda viga väcka väga vända värma väva välta ärva äga åka överväga anstränga förlänga dröja betyda antyda inrymma skymma
  skölja skämma förfölja tåla uttömma 
`);

/** Regular, although they end like a verb of another group. */
const FIRST = words(`
  bevilja omringa tillbringa avsluta sluta besluta bevara förvara försvara svara motsvara avvara spara klara förklara skada bada städa
  förakta frukta vakta avboka blanda landa vandra stycka uppskatta uppfatta omfatta
`);

/** Past, supine and, where it isn't the supine with -en, the participle. A present that isn't
 *  the stem with -er comes first, before a colon. */
const STRONG: Record<string, string> = Object.fromEntries(`
  be ber:bad bett bedd/bett/bedda
  binda band bundit
  bita bet bitit
  bjuda bjöd bjudit
  bli blir:blev blivit
  brinna brann brunnit
  brista brast brustit
  bryta bröt brutit
  bära bär:bar burit
  böra bör:borde bort -
  dra drar:drog dragit
  dricka drack druckit
  driva drev drivit
  dyka dök dykt -
  dö dör:dog dött -
  dölja dolde dolt dold/dolt/dolda
  falla föll fallit
  finna fann funnit
  försvinna försvann försvunnit
  flyga flög flugit
  flyta flöt flutit
  frysa frös frusit
  få får:fick fått -
  ge ger:gav gett given/givet/givna
  gjuta göt gjutit
  glida gled glidit
  glädja gläder:gladde glatt -
  gripa grep gripit
  gråta grät gråtit
  gå går:gick gått gången/gånget/gångna
  göra gör:gjorde gjort gjord/gjort/gjorda
  ha har:hade haft -
  heta hette hetat -
  hinna hann hunnit
  hugga högg huggit
  hålla höll hållit
  klia kliar:kliade kliat -
  kliva klev klivit
  klyva klöv kluvit
  klä klär:klädde klätt klädd/klätt/klädda
  knyta knöt knutit
  komma kom kommit
  krypa kröp krupit
  kunna kan:kunde kunnat -
  le ler:log lett -
  lida led lidit
  ligga låg legat -
  ljuga ljög ljugit
  lägga la/lade lagt lagd/lagt/lagda
  låta lät låtit
  mala mal:malde malt mald/malt/malda
  måste måste:måste måst -
  njuta njöt njutit
  nypa nöp nupit
  rida red ridit
  rinna rann runnit
  riva rev rivit
  se ser:såg sett sedd/sett/sedda
  sitta satt suttit -
  sjunga sjöng sjungit
  sjunka sjönk sjunkit
  ska ska:skulle skolat -
  skina sken skinit -
  skilja skilde skilt skild/skilt/skilda
  skjuta sköt skjutit
  skrika skrek skrikit
  skriva skrev skrivit
  skära skär:skar skurit
  slippa slapp sluppit
  slita slet slitit
  slå slår:slog slagit
  sova sov sovit -
  spricka sprack spruckit
  sprida spred spridit spridd/spritt/spridda
  spritta spratt spruttit -
  tillägga tillade tillagt tillagd/tillagt/tillagda
  tillåta tillät tillåtit
  springa sprang sprungit
  sticka stack stuckit
  stiga steg stigit
  stinka stank stunkit -
  stjäla stjäl:stal stulit
  stryka strök strukit
  stå står:stod stått -
  stödja stöder/stödjer:stödde stött stödd/stött/stödda
  suga sög sugit
  svika svek svikit
  svälja svalde svalt svald/svalt/svalda
  svälta svalt svultit -
  svära svär:svor svurit
  säga säger:sa/sade sagt sagd/sagt/sagda
  sälja sålde sålt såld/sålt/sålda
  sätta satte satt satt/satt/satta
  ta tar:tog tagit
  tiga teg tigit -
  vara är:var varit -
  veta vet:visste vetat -
  vika vek vikit
  vilja vill:ville velat -
  vinna vann vunnit
  vrida vred vridit
  välja valde valt vald/valt/valda
  vänja vande vant vand/vant/vanda
  växa växte vuxit
  äta åt ätit
  förstå förstår:förstod förstått förstådd/förstått/förstådda
  missförstå missförstår:missförstod missförstått missförstådd/missförstått/missförstådda
  uppstå uppstår:uppstod uppstått uppstånden/uppståndet/uppståndna
  återstå återstår:återstod återstått -
  utesluta uteslöt uteslutit
  ansluta anslöt anslutit
  påstå påstår:påstod påstått påstådd/påstått/påstådda
  våldta våldtar:våldtog våldtagit
`.trim().split("\n").map((l) => [l.trim().split(" ")[0]!, l.trim().slice(l.trim().indexOf(" ") + 1)]));

const PREFIXES = "ifråga åsido tillfreds tillhanda missupp miss undan under upprätt upp över åter tillbaka före för fram från genom hän igen inne in jäm kvar med mot ner ned när om på rå sam sön ut vid vidare väg vilse här av an be bort bi ent er efter fast und lång iakt del god ren klar möjlig förut bön kniv fort till tillkänna återupp å".split(" ");

/** Present, past and supine of the verbs that always end in -s. Those of group 1 are not here. */
const DEPONENT: Record<string, string> = {
  finnas: "finns fanns funnits", minnas: "minns mindes mints", synas: "syns syntes synts", tyckas: "tycks tycktes tyckts", kräkas: "kräks kräktes kräkts",
  behövas: "behövs behövdes behövts", skämmas: "skäms skämdes skämts", slåss: "slåss slogs slagits", födas: "föds föddes fötts", trivas: "trivs trivdes trivts",
  umgås: "umgås umgicks umgåtts", höras: "hörs hördes hörts", märkas: "märks märktes märkts",
};
/** No passive and no orders: verbs like can and must. */
const MODAL = words("kunna vilja böra måste ska");
const NO_PASSIVE = words("vara bli ha heta kunna vilja böra måste ska komma gå stå ligga sitta sova dö gråta le resa hända springa falla sjunka stinka skina rinna brinna försvinna leva lida glida rida simma vakna somna existera växa drunkna uppstå återstå");

/** The entry of the verb a verb is made from: utse, se. */
function strongOf(v: string): { data: string; prefix: string } | null {
  if (STRONG[v]) return { data: STRONG[v]!, prefix: "" };
  for (const p of PREFIXES) if (v.startsWith(p) && STRONG[v.slice(p.length)] && v.slice(p.length) !== "måste") return { data: STRONG[v.slice(p.length)]!, prefix: p };
  return null;
}
const isSecond = (v: string) => SECOND.has(v) || PREFIXES.some((p) => v.startsWith(p) && SECOND.has(v.slice(p.length)));

interface Forms { present: string; past: string; supine: string; participle: string; order: string; doing: string; passive: string }

/** glömm-, but glöm: Swedish does not end a word in mm. */
const short = (stem: string) => stem.replace(/mm$/, "m");

function formsOf(v: string): Forms | null {
  const strong = FIRST.has(v) || SECOND.has(v) ? null : strongOf(v);
  if (strong) {
    const { data, prefix } = strong;
    const [first, supine, participle] = data.split(" ") as [string, string, string?];
    const own = v.slice(prefix.length);
    const stem = /[aeiouyåäö].*a$/.test(own) ? own.slice(0, -1) : own; // skriv-, but ta-, få-
    const [present, past] = first.includes(":") ? first.split(":") as [string, string] : [`${stem}er`, first];
    const all = (cell: string) => [...new Set(cell.split("/"))].map((f) => prefix + f).join(" / ");
    const adjective = participle === "-" ? "" : participle ?? (/it$/.test(supine) ? ["en", "et", "na"].map((e) => supine.replace(/it$/, e)).join("/").replace(/nnna$/, "nna").replace(/mmna$/, "mna") : "");
    const vowel = own === stem; // få, gå, se
    // skriver, skrivs; läser, läses; bär, bärs; går, gås
    const base = present.split("/")[0]!;
    const passive = vowel ? `${stem}s` : /er$/.test(base) ? base.slice(0, -2) + (/s$/.test(stem) ? "es" : "s") : `${base}s`;
    return {
      present: all(present), past: all(past), supine: prefix + supine, participle: adjective && all(adjective),
      order: own === "heta" ? "" : prefix + (own === "glädja" ? "gläd" : short(stem)), doing: prefix + (vowel ? { ge: "givande", bli: "blivande", ta: "tagande", dra: "dragande", ha: "havande", be: "bedjande", få: "" }[own] ?? `${stem}ende` : `${stem}ande`), passive: prefix + passive,
    };
  }
  if (/[aeiouyåäö]$/.test(v) && !/a$/.test(v)) {
    // Group 3: bor, bodde, bott
    return { present: `${v}r`, past: `${v}dde`, supine: `${v}tt`, participle: `${v}dd / ${v}tt / ${v}dda`, order: v, doing: `${v}ende`, passive: `${v}s` };
  }
  if (!/[a-zåäö]a$/.test(v)) return null;
  const stem = v.slice(0, -1);
  if (!FIRST.has(v) && isSecond(v)) {
    const s = short(stem);
    const present = /r$|^tål$/.test(stem) ? stem : `${stem}er`;
    const passive = present === stem ? `${stem}s` : s + (/s$/.test(stem) ? "es" : "s");
    const hard = /[kpstx]$/.test(stem);
    const vowelBefore = /[aeiouyåäö][dt]$/.test(stem);
    // leda, ledde, lett; möta, mötte, mött; tända, tände, tänt; lyfta, lyfte, lyft
    const root = /[dt]$/.test(stem) ? (vowelBefore ? stem + stem.at(-1) : stem) : stem.replace(/([mn])\1$/, "$1");
    const past = /[dt]$/.test(stem) ? `${root}e` : `${root}${hard ? "te" : "de"}`;
    const neuter = /d$/.test(stem) ? (vowelBefore ? `${stem.slice(0, -1)}tt` : `${stem.slice(0, -1)}t`) : /t$/.test(stem) ? root : `${root}t`;
    const common = /[dt]$/.test(stem) ? root : `${root}${hard ? "t" : "d"}`;
    const kn = /nn$/.test(stem) ? { past: `${stem.slice(0, -1)}de` } : {};
    return {
      present, past: kn.past ?? past, supine: neuter, participle: [...new Set([common, neuter, `${common}a`])].join(" / "), order: s, doing: `${stem}ande`, passive,
    };
  }
  return { present: `${stem}ar`, past: `${stem}ade`, supine: `${stem}at`, participle: `${stem}ad / ${stem}at / ${stem}ade`, order: v, doing: `${stem}ande`, passive: `${stem}as` };
}

const withS = (cell: string) => cell.split(" / ").map((f) => `${f}s`).join(" / ");

/** The table of a verb in its dictionary form; null when it isn't a single verb. */
export function svVerb(lemma: string): PackedTable | null {
  const self = / sig$/.test(lemma);
  const v = lemma.replace(/ sig$/, "");
  if (!/^[a-zåäöé]+$/.test(v) || v.length < 2 || v === "skulle" || v === "närvara") return null;
  const none = { past_participle: "", present_participle: "", pass_infinitive: "", pass_present: "", pass_past: "", pass_supine: "" };
  if (/s$/.test(v)) {
    if (!DEPONENT[v] && !/as$/.test(v)) return null;
    const stem = v.slice(0, -1);
    const [present, past, supine] = DEPONENT[v]?.split(" ") ?? [v, `${stem}des`, `${stem}ts`];
    return { infinitive: v, ind_present: present!, ind_past: past!, supine: supine!, imperative: present!, ...none };
  }
  const f = formsOf(v);
  if (!f) return null;
  const modal = MODAL.has(v);
  const infinitive = v === "måste" ? "" : v;
  if (self) {
    const sig = (cell: string) => cell.split(" / ").map((x) => `${x} sig`).join(" / ");
    return { ...none, infinitive: lemma, ind_present: sig(f.present), ind_past: sig(f.past), supine: sig(f.supine), imperative: `${f.order} dig`, present_participle: "" };
  }
  const passive = !NO_PASSIVE.has(v);
  return {
    infinitive, ind_present: f.present, ind_past: f.past, supine: f.supine, imperative: modal ? "" : f.order,
    present_participle: modal ? "" : v === "vara" ? "varande" : f.doing, past_participle: f.participle,
    pass_infinitive: passive ? `${v}s` : "", pass_present: passive ? f.passive : "", pass_past: passive ? withS(f.past) : "", pass_supine: passive ? `${f.supine}s` : "",
  };
}
