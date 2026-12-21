// Builds the built-in conjugation tables (src/shared/verbs/<lang>.ts) for the
// most common verbs, with the same Sonnet call the extension makes for new verbs.
// Verbs already in the file are skipped, so a rerun only pays for new ones.
//
//   npm run make-verbs -- es              # the common Spanish verbs below
//   npm run make-verbs -- fr prendre      # only these verbs
//   npm run make-verbs -- es --show decir # print a table, no API call
import { readFile, writeFile } from "node:fs/promises";
import { conjugateWithClaude, CONJUGATION_MODEL } from "../src/hints/claude.ts";
import { costUsd } from "../src/shared/budget.ts";
import { fullTable, pack, rows, unpack, type PackedTable } from "../src/shared/conjugate.ts";
import { isLangCode, LANGUAGES } from "../src/shared/languages.ts";

// Common verbs, roughly by frequency. haber, avoir and être are written by hand
// in src/shared/conjugate.ts.
const COMMON: Record<string, string[]> = {
  es: `ser estar tener hacer poder decir ir ver dar saber querer llegar pasar deber poner parecer
    quedar creer hablar llevar dejar seguir encontrar llamar venir pensar salir volver tomar conocer
    vivir sentir tratar mirar contar empezar esperar buscar existir entrar trabajar escribir perder
    producir ocurrir entender pedir recibir recordar terminar permitir aparecer conseguir comenzar
    servir sacar necesitar mantener resultar leer caer cambiar presentar crear abrir considerar oír
    acabar convertir ganar formar traer partir morir aceptar realizar suponer comprender lograr
    explicar preguntar tocar reconocer estudiar alcanzar nacer dirigir correr utilizar pagar ayudar
    gustar jugar escuchar cumplir ofrecer descubrir levantar intentar`.split(/\s+/),
  fr: `faire dire pouvoir aller voir savoir vouloir venir falloir devoir croire trouver donner prendre
    parler aimer passer mettre demander tenir sembler laisser rester penser entendre regarder répondre
    rendre connaître paraître arriver sentir attendre vivre chercher sortir comprendre porter entrer
    devenir revenir écrire appeler tomber reconnaître commencer finir lire partir suivre montrer
    servir apprendre ouvrir perdre mourir recevoir manger jouer payer envoyer boire courir conduire
    produire offrir permettre obtenir agir choisir apparaître ajouter présenter créer garder
    expliquer acheter battre craindre résoudre naître plaire rire valoir`.split(/\s+/),
};

const [langArg, ...rest] = process.argv.slice(2);
// The English verbs (verbs/en.ts) are written by hand and must not be overwritten.
if (!isLangCode(langArg) || langArg === "en") throw new Error("Usage: npm run make-verbs -- es|fr [--show] [verbs...]");
const lang = LANGUAGES[langArg];
const file = `src/shared/verbs/${lang.code}.ts`;
const NAME = `${lang.code.toUpperCase()}_VERBS`;

async function load(): Promise<Record<string, PackedTable>> {
  try {
    const text = await readFile(file, "utf8");
    return JSON.parse(text.slice(text.indexOf("= {") + 2, text.lastIndexOf("}") + 1));
  } catch {
    return {};
  }
}

async function save(tables: Record<string, PackedTable>) {
  const sorted = Object.fromEntries(Object.entries(tables).sort(([a], [b]) => a.localeCompare(b, lang.code)));
  await writeFile(
    file,
    `// Built-in ${lang.englishName} conjugation tables: simple forms only, made with
// scripts/make-verbs.ts (${CONJUGATION_MODEL}). Compound tenses are built in src/shared/conjugate.ts.
import type { PackedTable } from "../conjugate.ts";

export const ${NAME}: Record<string, PackedTable> = ${JSON.stringify(sorted, null, 2)};
`,
  );
}

const tables = await load();

if (rest[0] === "--show") {
  for (const verb of rest.slice(1)) {
    const packed = tables[verb];
    if (!packed) {
      console.log(`${verb}: not in ${file}`);
      continue;
    }
    const full = fullTable(lang, unpack(verb, packed));
    console.log(`\n${verb}`);
    for (const f of lang.verbForms) console.log(`  ${f.name}: ${rows(lang, f.code, full, verb).map((r) => r.text).join(", ")}`);
  }
  process.exit(0);
}

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set (it is read from .env).");
const wanted = rest.length ? rest : COMMON[lang.code];
let total = 0;
for (const verb of wanted) {
  if (tables[verb]) continue;
  const started = Date.now();
  try {
    const { table, usage } = await conjugateWithClaude(apiKey, lang, verb);
    const cost = costUsd(CONJUGATION_MODEL, usage);
    total += cost;
    tables[verb] = pack(table);
    await save(tables);
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    console.log(`${verb}: ${secs} s, ${usage.outputTokens} output tokens, $${cost.toFixed(4)}`);
  } catch (err) {
    console.log(`${verb}: FAILED ${err instanceof Error ? err.message : String(err)}`);
  }
}
console.log(`${Object.keys(tables).length} verbs in ${file}; this run cost $${total.toFixed(4)}`);
