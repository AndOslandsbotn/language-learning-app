// Writes the built-in conjugation tables for common verbs without any API call:
// regular patterns (with their spelling and stem changes) are applied by rule,
// and irregular verbs are given by their principal parts or written out.
//
//   npm run verbs-by-hand            # add missing verbs to src/shared/verbs/*.ts
//   npm run verbs-by-hand -- --check # compare with the tables already there
import { readFile, writeFile } from "node:fs/promises";
import type { PackedTable } from "../src/shared/conjugate.ts";
import { dre, er, es, fr, second } from "../src/shared/rules.ts";


// ---------- Spanish ----------

const ES: Record<string, PackedTable> = {
  // Regular, or with spelling changes the rules handle (busqué, pagué, empecé, dirijo).
  ...Object.fromEntries(
    `existir entrar trabajar escribir ocurrir recibir terminar permitir sacar necesitar resultar leer cambiar
    presentar crear abrir considerar acabar ganar formar partir aceptar realizar comprender lograr explicar
    preguntar tocar estudiar alcanzar dirigir correr utilizar pagar ayudar gustar escuchar cumplir descubrir
    levantar intentar esperar buscar aprender`
      .split(/\s+/)
      .map((v) => [v, es(v, { pp: { escribir: "escrito", abrir: "abierto", descubrir: "descubierto" }[v] })]),
  ),
  // Stem-changing.
  empezar: es("empezar", { change: "ie" }),
  comenzar: es("comenzar", { change: "ie" }),
  entender: es("entender", { change: "ie" }),
  perder: es("perder", { change: "ie" }),
  convertir: es("convertir", { change: "ie" }),
  recordar: es("recordar", { change: "ue" }),
  morir: es("morir", { change: "ue", pp: "muerto" }),
  pedir: es("pedir", { change: "i" }),
  servir: es("servir", { change: "i" }),
  conseguir: es("conseguir", { change: "i" }),
  jugar: es("jugar", { change: "jugar" }),
  // -zco in the 1st person present.
  aparecer: es("aparecer", { yo: "aparezco" }),
  nacer: es("nacer", { yo: "nazco" }),
  ofrecer: es("ofrecer", { yo: "ofrezco" }),
  reconocer: es("reconocer", { yo: "reconozco" }),
  producir: es("producir", { yo: "produzco", strong: "produj" }),
  // Irregular.
  traer: es("traer", { yo: "traigo", strong: "traj" }),
  caer: es("caer", { yo: "caigo" }),
  mantener: es("mantener", { change: "ie", yo: "mantengo", strong: "mantuv", fut: "mantendr", tu: "mantén" }),
  suponer: es("suponer", { yo: "supongo", strong: "supus", fut: "supondr", tu: "supón", pp: "supuesto" }),
  oír: {
    ind_present: "oigo|oyes|oye|oímos|oís|oyen",
    ind_preterite: "oí|oíste|oyó|oímos|oísteis|oyeron",
    ind_imperfect: "oía|oías|oía|oíamos|oíais|oían",
    ind_future: "oiré|oirás|oirá|oiremos|oiréis|oirán",
    ind_conditional: "oiría|oirías|oiría|oiríamos|oiríais|oirían",
    subj_present: "oiga|oigas|oiga|oigamos|oigáis|oigan",
    subj_imperfect: "oyera|oyeras|oyera|oyéramos|oyerais|oyeran",
    subj_future: "oyere|oyeres|oyere|oyéremos|oyereis|oyeren",
    imperative: "|oye|oiga|oigamos|oíd|oigan",
    infinitive: "oír",
    gerund: "oyendo",
    participle: "oído",
  },
};

// ---------- French ----------

const FR: Record<string, PackedTable> = {
  ...Object.fromEntries(
    "chercher porter montrer jouer ajouter présenter garder expliquer créer aimer demander donner laisser parler passer penser regarder rester sembler trouver"
      .split(" ")
      .map((v) => [v, er(v, v === "rester" ? { aux: "être" } : {})]),
  ),
  arriver: er("arriver", { aux: "être" }),
  entrer: er("entrer", { aux: "être" }),
  tomber: er("tomber", { aux: "être" }),
  manger: er("manger"),
  commencer: er("commencer"),
  appeler: er("appeler", { mute: "appell", fut: "appeller" }),
  acheter: er("acheter", { mute: "achèt", fut: "achèter" }),
  payer: er("payer", { mute: "pai", fut: "paier" }),
  envoyer: er("envoyer", { mute: "envoi", fut: "enverr" }),
  finir: second("finir"),
  choisir: second("choisir"),
  agir: second("agir"),
  attendre: dre("attendre"),
  perdre: dre("perdre"),
  entendre: dre("entendre"),
  rendre: dre("rendre"),
  répondre: dre("répondre"),
  battre: fr({ inf: "battre", pres: "bats|bats|bat|battons|battez|battent", impf: "batt", ps: ["batt", "i"], fut: "battr", pp: "battu" }),
  connaître: fr({ inf: "connaître", pres: "connais|connais|connaît|connaissons|connaissez|connaissent", impf: "connaiss", ps: ["conn", "u"], fut: "connaîtr", pp: "connu" }),
  reconnaître: fr({ inf: "reconnaître", pres: "reconnais|reconnais|reconnaît|reconnaissons|reconnaissez|reconnaissent", impf: "reconnaiss", ps: ["reconn", "u"], fut: "reconnaîtr", pp: "reconnu" }),
  paraître: fr({ inf: "paraître", pres: "parais|parais|paraît|paraissons|paraissez|paraissent", impf: "paraiss", ps: ["par", "u"], fut: "paraîtr", pp: "paru" }),
  apparaître: fr({ inf: "apparaître", pres: "apparais|apparais|apparaît|apparaissons|apparaissez|apparaissent", impf: "apparaiss", ps: ["appar", "u"], fut: "apparaîtr", pp: "apparu", aux: "être" }),
  naître: fr({ inf: "naître", pres: "nais|nais|naît|naissons|naissez|naissent", impf: "naiss", ps: ["naqu", "i"], fut: "naîtr", pp: "né", aux: "être" }),
  sentir: fr({ inf: "sentir", pres: "sens|sens|sent|sentons|sentez|sentent", impf: "sent", ps: ["sent", "i"], fut: "sentir", pp: "senti" }),
  partir: fr({ inf: "partir", pres: "pars|pars|part|partons|partez|partent", impf: "part", ps: ["part", "i"], fut: "partir", pp: "parti", aux: "être" }),
  sortir: fr({ inf: "sortir", pres: "sors|sors|sort|sortons|sortez|sortent", impf: "sort", ps: ["sort", "i"], fut: "sortir", pp: "sorti", aux: "être" }),
  servir: fr({ inf: "servir", pres: "sers|sers|sert|servons|servez|servent", impf: "serv", ps: ["serv", "i"], fut: "servir", pp: "servi" }),
  vivre: fr({ inf: "vivre", pres: "vis|vis|vit|vivons|vivez|vivent", impf: "viv", ps: ["véc", "u"], fut: "vivr", pp: "vécu" }),
  suivre: fr({ inf: "suivre", pres: "suis|suis|suit|suivons|suivez|suivent", impf: "suiv", ps: ["suiv", "i"], fut: "suivr", pp: "suivi" }),
  comprendre: fr({ inf: "comprendre", pres: "comprends|comprends|comprend|comprenons|comprenez|comprennent", impf: "compren", ps: ["compr", "i"], fut: "comprendr", pp: "compris" }),
  apprendre: fr({ inf: "apprendre", pres: "apprends|apprends|apprend|apprenons|apprenez|apprennent", impf: "appren", ps: ["appr", "i"], fut: "apprendr", pp: "appris" }),
  devenir: fr({ inf: "devenir", pres: "deviens|deviens|devient|devenons|devenez|deviennent", impf: "deven", ps: ["dev", "in"], fut: "deviendr", pp: "devenu", aux: "être" }),
  revenir: fr({ inf: "revenir", pres: "reviens|reviens|revient|revenons|revenez|reviennent", impf: "reven", ps: ["rev", "in"], fut: "reviendr", pp: "revenu", aux: "être" }),
  obtenir: fr({ inf: "obtenir", pres: "obtiens|obtiens|obtient|obtenons|obtenez|obtiennent", impf: "obten", ps: ["obt", "in"], fut: "obtiendr", pp: "obtenu" }),
  écrire: fr({ inf: "écrire", pres: "écris|écris|écrit|écrivons|écrivez|écrivent", impf: "écriv", ps: ["écriv", "i"], fut: "écrir", pp: "écrit" }),
  lire: fr({ inf: "lire", pres: "lis|lis|lit|lisons|lisez|lisent", impf: "lis", ps: ["l", "u"], fut: "lir", pp: "lu" }),
  ouvrir: fr({ inf: "ouvrir", pres: "ouvre|ouvres|ouvre|ouvrons|ouvrez|ouvrent", impf: "ouvr", ps: ["ouvr", "i"], fut: "ouvrir", pp: "ouvert" }),
  offrir: fr({ inf: "offrir", pres: "offre|offres|offre|offrons|offrez|offrent", impf: "offr", ps: ["offr", "i"], fut: "offrir", pp: "offert" }),
  mourir: fr({ inf: "mourir", pres: "meurs|meurs|meurt|mourons|mourez|meurent", impf: "mour", ps: ["mour", "u"], fut: "mourr", pp: "mort", aux: "être" }),
  recevoir: fr({ inf: "recevoir", pres: "reçois|reçois|reçoit|recevons|recevez|reçoivent", impf: "recev", ps: ["reç", "u"], fut: "recevr", pp: "reçu" }),
  boire: fr({ inf: "boire", pres: "bois|bois|boit|buvons|buvez|boivent", impf: "buv", ps: ["b", "u"], fut: "boir", pp: "bu" }),
  courir: fr({ inf: "courir", pres: "cours|cours|court|courons|courez|courent", impf: "cour", ps: ["cour", "u"], fut: "courr", pp: "couru" }),
  conduire: fr({ inf: "conduire", pres: "conduis|conduis|conduit|conduisons|conduisez|conduisent", impf: "conduis", ps: ["conduis", "i"], fut: "conduir", pp: "conduit" }),
  produire: fr({ inf: "produire", pres: "produis|produis|produit|produisons|produisez|produisent", impf: "produis", ps: ["produis", "i"], fut: "produir", pp: "produit" }),
  permettre: fr({ inf: "permettre", pres: "permets|permets|permet|permettons|permettez|permettent", impf: "permett", ps: ["perm", "i"], fut: "permettr", pp: "permis" }),
  craindre: fr({ inf: "craindre", pres: "crains|crains|craint|craignons|craignez|craignent", impf: "craign", ps: ["craign", "i"], fut: "craindr", pp: "craint" }),
  résoudre: fr({ inf: "résoudre", pres: "résous|résous|résout|résolvons|résolvez|résolvent", impf: "résolv", ps: ["résol", "u"], fut: "résoudr", pp: "résolu" }),
  plaire: fr({ inf: "plaire", pres: "plais|plais|plaît|plaisons|plaisez|plaisent", impf: "plais", ps: ["pl", "u"], fut: "plair", pp: "plu" }),
  rire: fr({ inf: "rire", pres: "ris|ris|rit|rions|riez|rient", impf: "ri", ps: ["r", "i"], fut: "rir", pp: "ri" }),
  valoir: fr({ inf: "valoir", pres: "vaux|vaux|vaut|valons|valez|valent", impf: "val", ps: ["val", "u"], fut: "vaudr", pp: "valu", subj: ["vaill", "val"] }),
};

// Regular verbs Sonnet made first; its tables had mistakes, so these replace them.
const ES_MORE: Record<string, PackedTable> = {
  hablar: es("hablar"), llamar: es("llamar"), llegar: es("llegar"), llevar: es("llevar"), mirar: es("mirar"),
  pasar: es("pasar"), tomar: es("tomar"), tratar: es("tratar"), dejar: es("dejar"), quedar: es("quedar"),
  vivir: es("vivir"), deber: es("deber"), creer: es("creer"), pensar: es("pensar", { change: "ie" }),
  contar: es("contar", { change: "ue" }), encontrar: es("encontrar", { change: "ue" }),
  volver: es("volver", { change: "ue", pp: "vuelto" }), sentir: es("sentir", { change: "ie" }),
  seguir: es("seguir", { change: "i" }), parecer: es("parecer", { yo: "parezco" }), conocer: es("conocer", { yo: "conozco" }),
};

// ---------- files ----------

async function load(lang: string): Promise<Record<string, PackedTable>> {
  const text = await readFile(`src/shared/verbs/${lang}.ts`, "utf8");
  return JSON.parse(text.slice(text.indexOf("= {") + 2, text.lastIndexOf("}") + 1));
}

async function save(lang: string, english: string, tables: Record<string, PackedTable>) {
  const sorted = Object.fromEntries(Object.entries(tables).sort(([a], [b]) => a.localeCompare(b, lang)));
  await writeFile(
    `src/shared/verbs/${lang}.ts`,
    `// Built-in ${english} conjugation tables: simple forms only. Written by
// scripts/verbs-by-hand.ts. The most irregular verbs were made with scripts/make-verbs.ts
// and checked by hand.
// Compound tenses are built in src/shared/conjugate.ts.
import type { PackedTable } from "../conjugate.ts";

export const ${lang.toUpperCase()}_VERBS: Record<string, PackedTable> = ${JSON.stringify(sorted, null, 2)};
`,
  );
}

function compare(name: string, mine: PackedTable, theirs: PackedTable | undefined): number {
  if (!theirs) return 0;
  let diffs = 0;
  for (const code of Object.keys(mine)) {
    if (mine[code] !== theirs[code]) {
      console.log(`  ${name} ${code}:\n    rules:  ${mine[code]}\n    stored: ${theirs[code]}`);
      diffs++;
    }
  }
  return diffs;
}

const check = process.argv.includes("--check");
for (const [lang, english, mine, extra] of [
  ["es", "Spanish", { ...ES, ...ES_MORE }, {}],
  ["fr", "French", FR, {}],
] as const) {
  const tables = await load(lang);
  if (check) {
    let diffs = 0;
    for (const [verb, t] of Object.entries({ ...mine, ...extra } as Record<string, PackedTable>)) diffs += compare(verb, t, tables[verb]);
    console.log(`${lang}: ${diffs} differences`);
    continue;
  }
  // Verbs built here always win over older tables of the same verb.
  let replaced = 0;
  for (const [verb, t] of Object.entries(mine)) {
    if (tables[verb] && compare(verb, t, tables[verb])) replaced++;
    tables[verb] = t;
  }
  await save(lang, english, tables);
  console.log(`${lang}: ${Object.keys(mine).length} verbs written here (${replaced} replaced), now ${Object.keys(tables).length} verbs`);
}
