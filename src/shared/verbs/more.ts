// More verbs whose tables cost nothing, written by hand: irregular ones that follow a
// pattern or another verb (their tables are made here), and the names of common regular
// verbs (their tables come from rules.ts). The names matter: by the rules alone any noun
// could be a verb ("perro" of "perrar"), so a form is only recognised for a verb listed.
import type { PackedTable } from "../conjugate.ts";
import { es, fr, type EsOpts } from "../rules.ts";
import { ES_VERBS } from "./es.ts";
import { FR_VERBS } from "./fr.ts";

const list = (s: string) => s.trim().split(/\s+/);
/** Applies a change to every form, except the name of the auxiliary. */
const mapForms = (t: PackedTable, change: (form: string) => string): PackedTable =>
  Object.fromEntries(
    Object.entries(t).map(([code, v]) => [code, code === "auxiliary" ? v : v.split("|").map((f) => f && change(f)).join("|")]),
  );

// ---------- Spanish ----------

const ES_STEMS: [EsOpts["change"], string][] = [
  ["ie", `acertar alentar apretar arrendar atravesar calentar cerrar confesar despertar desplegar encerrar enterrar
    fregar gobernar helar manifestar negar quebrar recomendar regar reventar sembrar sentar temblar tropezar
    ascender atender defender descender encender extender tender verter
    advertir consentir desmentir diferir digerir divertir herir hervir inferir invertir mentir preferir referir
    requerir sugerir transferir`],
  ["ue", `acordar acostar almorzar apostar aprobar colgar comprobar concordar consolar costar demostrar descontar
    esforzar forzar mostrar poblar probar reforzar renovar rodar rogar soltar sonar soñar tostar volar volcar
    conmover doler llover morder mover promover remover soler torcer devolver disolver envolver resolver revolver dormir`],
  [undefined, "distinguir"], // regular, but esRule leaves verbs in -uir alone
  ["i", `competir concebir corregir derretir despedir elegir gemir impedir medir perseguir proseguir rendir repetir vestir`],
];
/** envío, continúo, reúno, prohíbo: an accent where the stem is stressed. */
const ES_ACCENT = `ampliar confiar desafiar desviar enfriar enviar espiar esquiar vaciar variar acentuar actuar
  continuar efectuar evaluar graduar insinuar situar aislar prohibir reunir`;
const ES_UIR = `atribuir concluir constituir construir contribuir destruir disminuir distribuir excluir incluir
  influir instruir reconstruir sustituir`;
/** Conjugated like another verb, behind a prefix. */
const ES_LIKE: Record<string, string> = {
  tener: "contener detener entretener obtener retener sostener",
  venir: "convenir intervenir prevenir",
  poner: "componer disponer exponer imponer oponer proponer reponer",
  hacer: "deshacer",
  traer: "atraer contraer distraer extraer",
};

function esAccent(inf: string): PackedTable {
  const t = es(inf);
  const stem = inf.slice(0, -2);
  const at = Math.max(stem.lastIndexOf("i"), stem.lastIndexOf("u"));
  const stressed = stem.slice(0, at) + (stem[at] === "i" ? "í" : "ú") + stem.slice(at + 1);
  const some = (code: string, where: number[]) =>
    t[code]!.split("|").map((f, i) => (where.includes(i) ? f.replace(stem, stressed) : f)).join("|");
  return {
    ...t,
    ind_present: some("ind_present", [0, 1, 2, 5]),
    subj_present: some("subj_present", [0, 1, 2, 5]),
    imperative: some("imperative", [1, 2, 5]),
  };
}

/** construir: construyo, construyó, construyendo, but construimos, construía. */
function esUir(inf: string): PackedTable {
  const stem = inf.slice(0, -2);
  return mapForms(es(inf), (f) => {
    const end = f.slice(stem.length);
    return stem + end.replace(/^i(?=[eéó])/, "y").replace(/^(?=[aáeéo])/, "y");
  });
}

function esLike(inf: string, model: string): PackedTable {
  const prefix = inf.slice(0, -model.length);
  const t = mapForms(ES_VERBS[model]!, (f) => prefix + f);
  // ten -> contén, pon -> propón, ven -> prevén
  return { ...t, imperative: t.imperative!.replace(/^\|([^|]*)([eo])n\|/, (_, a: string, v: string) => `|${a}${v === "e" ? "é" : "ó"}n|`) };
}

/** reír and sonreír: the prefix gives "rio" and "riais" their accent. */
function esReir(prefix: string): PackedTable {
  const [o, ai] = prefix ? ["ó", "ái"] : ["o", "ai"];
  const t: PackedTable = {
    ind_present: "río|ríes|ríe|reímos|reís|ríen",
    ind_preterite: `reí|reíste|ri${o}|reímos|reísteis|rieron`,
    ind_imperfect: "reía|reías|reía|reíamos|reíais|reían",
    ind_future: "reiré|reirás|reirá|reiremos|reiréis|reirán",
    ind_conditional: "reiría|reirías|reiría|reiríamos|reiríais|reirían",
    subj_present: `ría|rías|ría|riamos|ri${ai}s|rían`,
    subj_imperfect: "riera|rieras|riera|riéramos|rierais|rieran",
    subj_future: "riere|rieres|riere|riéremos|riereis|rieren",
    imperative: "|ríe|ría|riamos|reíd|rían",
    infinitive: "reír",
    gerund: "riendo",
    participle: "reído",
  };
  return mapForms(t, (f) => prefix + f);
}

const MORE_ES: Record<string, PackedTable> = {
  // No Spanish word begins with "ue": huelo, but olemos.
  oler: mapForms(es("oler", { change: "ue" }), (f) => f.replace(/^ue/, "hue")),
  andar: es("andar", { strong: "anduv" }),
  ...Object.fromEntries(["", "son"].map((prefix) => [`${prefix}reír`, esReir(prefix)])),
  ...Object.fromEntries(
    ES_STEMS.flatMap(([change, verbs]) =>
      list(verbs).map((v) => [v, es(v, { change, pp: /olver$/.test(v) ? v.replace(/olver$/, "uelto") : undefined })]),
    ),
  ),
  ...Object.fromEntries(list(ES_ACCENT).map((v) => [v, esAccent(v)])),
  ...Object.fromEntries(list(ES_UIR).map((v) => [v, esUir(v)])),
  ...Object.fromEntries(Object.entries(ES_LIKE).flatMap(([model, verbs]) => list(verbs).map((v) => [v, esLike(v, model)]))),
};

const REGULAR_ES = `abandonar abarcar acelerar acercar aclarar acompañar aconsejar acusar adaptar admirar admitir
  adoptar afectar afirmar agotar agradecer ahorrar alejar alimentar alquilar alterar amar amenazar analizar anunciar
  añadir apagar aplaudir aplicar apoyar apreciar aprovechar arrancar arreglar arrojar asegurar asistir asociar asumir
  asustar atacar atropellar aumentar autorizar avanzar avisar bailar bajar bañar barrer beber besar borrar brillar calcular callar
  calmar caminar cancelar cansar cantar capturar carecer cargar castigar causar celebrar cenar cesar charlar chocar
  citar cobrar cocinar coger colaborar colocar combatir combinar comentar comer cometer compartir compensar completar
  complicar comprar comunicar conceder condenar conectar confirmar confundir conservar consistir consultar consumir contemplar
  contestar contratar controlar convencer copiar cortar crecer criticar cruzar cubrir cuestionar cuidar culpar curar
  debatir decidir declarar dedicar definir denunciar depender derribar derrotar desaparecer desarrollar desayunar
  descansar descargar describir desear desempeñar desplazar destacar destinar detectar determinar dibujar diseñar
  disfrutar discutir disparar disputar dividir doblar dominar dudar durar echar ejecutar ejercer elaborar elevar
  eliminar emitir emplear enamorar encabezar encantar encargar enfadar enfocar enfrentar engañar enojar enseñar entregar
  entrenar entrevistar equivocar escapar esconder escoger establecer estallar estimar estropear evitar exagerar examinar exigir
  experimentar explotar exportar expresar extrañar fabricar facilitar fallar fallecer faltar favorecer felicitar fijar
  financiar fingir firmar flotar fomentar fracasar fumar funcionar fundar garantizar gastar generar gestionar girar
  golpear grabar gritar guardar habitar heredar identificar ignorar iluminar imaginar implicar importar improvisar impulsar
  inaugurar incendiar incorporar incrementar indicar iniciar insistir inspirar instalar integrar interesar interpretar
  interrumpir introducir invadir inventar investigar invitar jubilar juntar jurar justificar juzgar lamentar lanzar lavar
  liberar limitar limpiar llenar llorar luchar mandar manejar marcar marchar matar mejorar mencionar meter mezclar
  modificar molestar montar motivar nadar navegar negociar nombrar notar obedecer obligar observar ocultar ocupar odiar
  ofender olvidar operar opinar ordenar organizar otorgar padecer participar pelear permanecer pertenecer perdonar pescar pintar
  pisar planear plantar plantear poseer practicar precisar preocupar preparar presionar prestar pretender proceder
  programar prometer pronunciar proteger protestar provocar publicar quemar quitar rechazar reclamar recoger recorrer
  recuperar reducir reemplazar reflejar regalar registrar regresar relacionar relajar rellenar renunciar reparar
  repartir representar rescatar reservar residir resistir respetar respirar responder restaurar retirar retrasar
  revelar revisar robar romper saltar saludar salvar secuestrar señalar separar significar sobrar sobrevivir solicitar
  solucionar someter soportar sorprender sospechar subir subrayar suceder sufrir sujetar sumar superar suprimir surgir
  suspender suspirar tapar tardar temer tirar tolerar traducir transformar transmitir transportar trasladar triunfar unir usar
  vencer vender verificar viajar vigilar violar visitar votar pesar`;

// ---------- French ----------

/** Conjugated like a built-in verb, with another beginning: [model, its beginning, verbs
 *  with theirs, auxiliary if not the model's]. */
const FR_LIKE: [model: string, from: string, verbs: string, aux?: string][] = [
  ["venir", "v", "parv interv prov surv redev"],
  ["venir", "v", "conv prév", "avoir"],
  ["tenir", "t", "appart cont dét entret maint ret sout"],
  ["mettre", "m", "adm comm comprom ém om prom rem soum transm"],
  ["prendre", "pr", "entrepr repr surpr"],
  ["produire", "prod", "constr reconstr déd détr instr introd réd reprod séd trad"],
  ["ouvrir", "ouv", "couv découv recouv"],
  ["offrir", "off", "souff"],
  ["écrire", "écr", "décr inscr prescr récr"],
  ["craindre", "crai", "contrai plai attei étei pei"],
  ["courir", "cour", "parcour recour secour"],
  ["sentir", "s", "cons m ress"],
  ["battre", "bat", "abat combat débat"],
  ["paraître", "par", "compar dispar"],
  ["lire", "l", "él rel"],
  ["suivre", "sui", "poursui"],
  ["vivre", "v", "surv"],
  ["voir", "v", "rev"],
  ["faire", "f", "ref satisf"],
  ["recevoir", "re", "aper con dé per"],
  ["rire", "r", "sour"],
];

/** Irregular, and only with se: "je me souviens". */
function pronominal(verb: string, t: PackedTable): PackedTable {
  const self = ["me", "te", "se", "nous", "vous", "se"];
  const [, tu, , nous, vous] = t.imperative!.split("|");
  return {
    ...Object.fromEntries(Object.entries(t).map(([code, v]) => [code, v.includes("|") ? v.split("|").map((f, i) => f && `${self[i]} ${f}`).join("|") : v])),
    imperative: `|${tu}-toi||${nous}-nous|${vous}-vous|`, infinitive: `se ${verb}`, present_participle: `se ${t.present_participle}`, auxiliary: "être",
  };
}

const MORE_FR: Record<string, PackedTable> = {
  ...Object.fromEntries(
    FR_LIKE.flatMap(([model, from, verbs, aux]) =>
      list(verbs).map((to) => {
        const t = mapForms(FR_VERBS[model]!, (f) => to + f.slice(from.length));
        return [t.infinitive!, aux ? { ...t, auxiliary: aux } : t];
      }),
    ),
  ),
  ...Object.fromEntries(
    ["", "ac", "re"].map((p) => {
      const c = `${p}cueill`;
      return [`${c}ir`, fr({ inf: `${c}ir`, pres: `${c}e|${c}es|${c}e|${c}ons|${c}ez|${c}ent`, impf: c, ps: [c, "i"], fut: `${c}er`, pp: `${c}i` })];
    }),
  ),
  ...Object.fromEntries(
    ["", "en"].map((p) => {
      const d = `${p}dor`;
      return [`${d}mir`, fr({ inf: `${d}mir`, pres: `${d}s|${d}s|${d}t|${d}mons|${d}mez|${d}ment`, impf: `${d}m`, ps: [`${d}m`, "i"], fut: `${d}mir`, pp: `${d}mi` })];
    }),
  ),
  asseoir: fr({ inf: "asseoir", pres: "assieds|assieds|assied|asseyons|asseyez|asseyent", impf: "assey", ps: ["ass", "i"], fut: "assiér", pp: "assis" }),
  conclure: fr({ inf: "conclure", pres: "conclus|conclus|conclut|concluons|concluez|concluent", impf: "conclu", ps: ["concl", "u"], fut: "conclur", pp: "conclu" }),
  "se souvenir": pronominal("souvenir", mapForms(FR_VERBS.venir!, (f) => "sou" + f)),
  // Of "il" only.
  pleuvoir: {
    ind_present: "||pleut|||", ind_imperfect: "||pleuvait|||", ind_preterite: "||plut|||", ind_future: "||pleuvra|||", cond_present: "||pleuvrait|||",
    subj_present: "||pleuve|||", subj_imperfect: "||plût|||", imperative: "|||||", infinitive: "pleuvoir", present_participle: "pleuvant", past_participle: "plu", auxiliary: "avoir",
  },
};

const REGULAR_FR = `abandonner aborder accepter accompagner accorder accrocher accuser adapter adorer adresser affirmer
  afficher affronter aider allumer améliorer amener amuser analyser animer annoncer annuler appliquer apporter apprécier
  approcher approuver appuyer arracher arranger arrêter assister associer assurer attaquer attirer attraper augmenter
  autoriser avaler avancer avouer baisser blesser bloquer bouger briller briser brûler cacher calculer calmer casser
  causer célébrer cesser changer chanter charger chasser chauffer circuler citer classer coller commander commenter
  communiquer comparer compléter compliquer compter concentrer concerner condamner confier confirmer conseiller conserver considérer
  consister consommer constater consulter contacter continuer contribuer contrôler copier corriger coucher couler couper
  coûter crier critiquer cuisiner cultiver danser dater débuter décider déclarer déclencher déjeuner demeurer démissionner
  démonter démontrer dénoncer dépasser dépenser déplacer déposer déranger désigner désirer dessiner détester développer deviner
  diffuser diminuer dîner diriger discuter disposer disputer distinguer distribuer diviser dominer doubler douter durer
  échanger échapper échouer éclairer éclater économiser écouter effacer effectuer élever éliminer emmener empêcher employer
  emporter emprunter encourager engager enlever enregistrer enseigner entourer entraîner envisager épouser éprouver
  espérer essayer estimer étonner étudier évaluer éviter évoluer évoquer examiner excuser exécuter exercer exiger
  exister exploiter explorer exploser exposer exprimer fabriquer fâcher faciliter fatiguer féliciter fermer fêter filmer
  financer fixer fonctionner fonder forcer former frapper fumer gagner geler gérer glisser goûter grimper guider habiller
  habiter hésiter identifier ignorer illustrer imaginer imiter imposer inaugurer indiquer informer inquiéter insister inspirer
  installer intéresser interpréter interroger inventer inviter jeter juger jurer justifier lancer laver lever libérer
  licencier limiter livrer loger lutter manifester manquer marcher marier marquer mélanger menacer mener mentionner
  mériter mesurer modifier monter motiver multiplier murmurer nager négocier nettoyer nommer noter obliger observer occuper
  opérer opposer ordonner organiser oser oublier pardonner partager participer pêcher persuader pencher peser placer planter
  pleurer plonger poser posséder pousser pratiquer précéder préciser préférer préparer préserver prêter prier priver
  profiter progresser prolonger prononcer proposer protéger protester prouver provoquer publier quitter raconter
  ramasser ramener ranger rappeler rassembler rassurer rater réaliser rechercher réclamer récompenser recommander recommencer
  récupérer refuser regretter rejeter relever remarquer remercier remonter remplacer rencontrer renforcer renoncer
  rentrer renverser réparer répéter reporter reposer représenter réserver résister respecter respirer ressembler retirer
  retourner retrouver réveiller révéler rêver risquer rouler saluer sauter sauver séparer serrer signaler signer
  signifier situer soigner sonner souhaiter souligner suggérer supporter supposer supprimer surveiller tailler téléphoner témoigner
  tenter terminer tester tirer tolérer toucher tourner traîner traiter transférer transformer transporter travailler
  traverser tromper tuer utiliser vérifier verser visiter voler voter voyager
  aboutir accomplir affaiblir applaudir avertir bâtir définir démolir élargir enrichir envahir établir fournir franchir garantir
  grandir grossir guérir investir nourrir obéir punir ralentir réagir réfléchir remplir réunir réussir rougir saisir
  subir surgir trahir unir vieillir
  confondre correspondre défendre dépendre descendre détendre étendre fondre mordre prétendre suspendre tendre tordre
  vendre`;

// ---------- English ----------

const REGULAR_EN = `accept achieve act add admire admit advise afford agree aim allow announce annoy answer apologise
  apologize appear apply approach approve argue arrange arrest arrive ask assume attach attack attempt attend attract
  avoid bake balance ban beg behave believe belong benefit blame bless boil borrow bounce breathe brush bury call care
  carry cause celebrate chase cheat check cheer choke chop claim clap clean clear climb close collapse collect combine
  commit communicate compare compete complain complete concentrate concern conclude confirm confuse connect consider
  consist contain continue contribute control convince cook copy correct count cover crash create cross cry damage dance
  dare decide declare decline decorate delay deliver demand deny depend describe deserve destroy develop die disagree
  disappear discover discuss dislike divide donate double doubt drag dress drop drown dry earn employ enable encourage
  end endorse enjoy ensure enter entertain escape establish examine exist expand expect explain explode explore express
  extend face fade fail fear fetch fill finish fix float flow fold follow force form found frighten gain gather glance
  grab greet guarantee guard guess guide handle happen hate heal help hesitate hope hug hunt hurry identify ignore
  imagine implement improve include increase indicate influence inform injure insist intend introduce invade invent
  invest investigate invite involve join joke judge jump justify kick kill kiss knock lack land last laugh launch like
  link listen live lock look love lower maintain manage mark marry match matter measure melt mention mind miss mix move
  murder need negotiate notice obey observe obtain occur offer open operate order organise organize own pack paint park
  participate pass perform persuade pick place plan plant play point pour practise praise pray predict prefer prepare
  present press pretend prevent print proceed produce promise promote propose protect protest provide publish pull punish
  purchase push raise reach react realise realize receive recognise recognize recommend record recover reduce refer
  reflect refuse regard regret reject relate relax release rely remain remember remind remove rent repair repeat replace
  reply report represent request require rescue resign resist resolve respect respond rest retire return reveal rob roll
  ruin rule rush save scare score scream search seem select separate serve settle shape share shock shop shout sigh sign
  slip slow smile smoke solve sound spare stare start state stay step stop store stretch struggle study succeed suffer
  suggest suit supply support suppose surprise surrender surround survive suspect switch talk tap taste tempt tend test
  thank threaten tie touch trade train transfer translate trap travel treat tremble trust try turn unite use vanish visit
  vote wait walk wander want warn wash waste watch wave weigh welcome whisper wipe wish wonder work worry wrap yawn yell`;

/** Tables of irregular verbs beside the built-in ones. */
export const MORE_VERBS: Record<"es" | "fr", Record<string, PackedTable>> = { es: MORE_ES, fr: MORE_FR };

/** Common verbs that follow the rules (ruleTable). For the other languages, all verbs of the word
 *  list are taken: their rules know the irregular ones too. */
export const REGULAR_VERBS: Record<"es" | "fr" | "en", readonly string[]> = {
  es: list(REGULAR_ES),
  fr: list(REGULAR_FR),
  en: list(REGULAR_EN),
};
