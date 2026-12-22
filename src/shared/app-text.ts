// The text of everything that is not about one language being learned: the user's own
// page, the settings, the toolbar popup and the messages. In the user's main language.
// The text of the language pages is in languages.ts, in the language itself.
import type { AvatarId } from "./avatar.ts";
import { LEVELS, type NativeCode } from "./languages.ts";
import type { FlagReason } from "./types.ts";

type Level = (typeof LEVELS)[number];

export interface AppText {
  /** Fixed text of home.html and popup.html, put in the elements with data-t. */
  page: Record<PageKey, string>;
  hi: (name: string) => string;
  /** Names of the avatars, and how "your fox" is said in a sentence. */
  animals: Record<AvatarId, { name: string; yours: string }>;
  /** What the avatar earns, in the order of ITEMS (avatar.ts). */
  items: readonly string[];
  avatarLabel: (animal: string, items: string) => string;
  learnedWithAinos: (n: number) => string;
  nextItem: (words: number, yours: string, item: string) => string;
  allItems: (yours: string, items: string) => string;
  week: (lookups: number, firstHint: number) => string;
  noWeek: string;
  learnedThisWeek: (n: number) => string;
  youKnow: (n: number) => string;
  noWords: string;
  lastWord: string;
  lookedUp: (known: number, learning: number, fresh: number) => string;
  noLanguages: string;
  noSticky: string;
  makeCards: string;
  noCards: string;
  noHints: string;
  showTranslation: string;
  showSynonyms: string;
  times: (n: number) => string;
  saved: string;
  levels: Record<Level, string>;
  levelIn: (language: string) => string;
  /** Next to the language that cannot be learned, being the main one. */
  isMain: string;
  spent: (spent: string, limit: string) => string;
  noSites: string;
  turnOff: string;
  noFlags: string;
  delete: string;
  reasons: Record<FlagReason, string>;
  confirmClear: string;
  downloadName: string;
  justNow: string;
  minutesAgo: (n: number) => string;
  lastSynced: (when: string) => string;
  notSynced: string;
  pending: (n: number) => string;
  syncFailed: (why: string) => string;
  googleOpens: string;
  signedIn: string;
  signedOut: string;
  confirmDelete: string;
  accountDeleted: string;
  notSaved: string;
  noNewPistas: (why: string) => string;
  /** The toolbar popup. */
  cannotRun: string;
  worksOn: string;
  onFor: string;
  offFor: string;
  howTo: string;
  willAsk: string;
  turnOn: string;
  offNow: (site: string) => string;
  reloadToRemove: string;
  /** On a page. */
  ask: string;
  askAbout: (word: string) => string;
  unknownLanguage: string;
  looksLike: (language: string) => string;
  reloadAndRetry: string;
  nearLimit: string;
  /** The phone app. */
  app: {
    getHints: string;
    /** On a marked word. */
    know: string;
    savedHints: string;
    newHints: string;
    /** The switches for marks, in the settings. */
    marks: string;
    markOwn: string;
    markNew: string;
    close: string;
    /** The start of the app. */
    search: string;
    go: string;
    continueReading: string;
    yourPapers: string;
    papers: string;
    more: string;
    less: string;
    removePaper: (name: string) => string;
    words: (n: number) => string;
    flashcards: string;
    pageFailed: string;
    siteError: (code: string) => string;
    otherApp: string;
  };
  /** Failed calls. */
  limitReached: (spent: string, limit: string) => string;
  accountLimit: string;
  noKey: string;
  failed: (why: string) => string;
  /** Messages from the background, by their English text. Others (from Anthropic,
   *  Google or the browser) are shown as they come. */
  messages: Record<string, string>;
}

const PAGE_EN = {
  tabHome: "Home",
  settings: "Settings",
  changeProfile: "Change name or avatar",
  name: "Name",
  avatar: "Avatar",
  save: "Save",
  yourLanguages: "Your languages",
  keepLookingUp: "Words you keep looking up",
  account: "Account and sync",
  accountOff: "Sync is not set up in this build of Ainos.",
  accountWhy:
    "Sign in to keep your words, flags and settings the same on all your devices. Your Anthropic API key is never synced: enter it on each device.",
  signIn: "Sign in with Google",
  signedInAs: "Signed in as",
  syncNow: "Sync now",
  signOut: "Sign out",
  deleteAccount: "Delete account",
  accountNote:
    "Signing out keeps your data on this device. Deleting the account removes everything synced from the server; the data on this device stays.",
  spending: "Spending",
  spendingNote:
    "Ainos stops making lookups at the limit. Keep a hard cap on your Anthropic account as well: prepaid credits with auto-reload off, or a workspace spend limit.",
  sites: "Sites",
  sitesNote: "Ainos only works on sites you turn on. To add one, open the site and click the Ainos button in the toolbar.",
  flags: "Flagged hints",
  flagsNote: "Hints you flagged with ⚑ in the popup. Export them as test cases, to check prompt changes against real mistakes.",
  flagsExport: "Export as test cases",
  flagsClear: "Delete all",
  languages: "Languages and API key",
  mainLanguage: "Your main language",
  mainLanguageNote: "Translations, this page and the settings are in this language. Words you have already looked up keep the translation they have.",
  learning: "Languages you are learning, and your level in each",
  apiKey: "Anthropic API key",
  model: "Model",
  limit: "Spending limit (USD)",
  keyNote: "The key is stored only on this device.",
  homePage: "Home page",
  highlight: "Highlight my words on pages",
  newWords: "Dotted line under new words",
};
export type PageKey = keyof typeof PAGE_EN;

const n1 = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const en: AppText = {
  page: PAGE_EN,
  hi: (name) => (name ? `Hi, ${name}` : "Hi"),
  animals: {
    fox: { name: "Fox", yours: "your fox" },
    owl: { name: "Owl", yours: "your owl" },
    tortoise: { name: "Tortoise", yours: "your tortoise" },
    crow: { name: "Crow", yours: "your crow" },
  },
  items: ["a book", "glasses", "a bow tie", "a scholar's coat", "a graduation hat"],
  avatarLabel: (animal, items) => `Your avatar: ${animal}${items ? ` with ${items}` : ""}`,
  learnedWithAinos: (n) => `${n1(n, "word", "words")} learned with Ainos.`,
  nextItem: (words, yours, item) => `At ${words}, ${yours} gets ${item}.`,
  allItems: (yours, items) => `${yours[0]!.toUpperCase()}${yours.slice(1)} has everything: ${items}.`,
  week: (n, first) => `${n1(n, "lookup", "lookups")} this week, ${first} solved with the first hint.`,
  noWeek: "No lookups yet this week.",
  learnedThisWeek: (n) => `${n1(n, "word", "words")} learned this week.`,
  youKnow: (n) => `You know ${n1(n, "word", "words")}`,
  noWords: "No words yet. Select one on a page you're reading.",
  lastWord: "Last word:",
  lookedUp: (k, l, f) => `Looked up: ${k} known, ${l} learning, ${f} new`,
  noLanguages: "No languages yet. Choose them in Settings.",
  noSticky: "Words you look up three times or more show up here.",
  makeCards: "Make flashcards",
  noCards: "These words have no saved hints yet. Look one up again on a page.",
  noHints: "No saved hints for this word. Look it up again on a page to save them.",
  showTranslation: "Show translation",
  showSynonyms: "Show synonyms",
  times: (n) => n1(n, "time", "times"),
  saved: "Saved.",
  levels: { A1: "beginner", A2: "elementary", B1: "intermediate", B2: "upper intermediate", C1: "advanced", C2: "near-native" },
  levelIn: (l) => `Your level in ${l}`,
  isMain: "your main language",
  spent: (a, b) => `${a} of ${b} used`,
  noSites: "No sites yet.",
  turnOff: "Turn off",
  noFlags: "No flagged hints.",
  delete: "Delete",
  reasons: { gives_away: "gives the answer away", wrong_meaning: "wrong meaning", wrong_grammar: "wrong grammar", other: "other" },
  confirmClear: "Delete all flagged hints? Export them first if you want to keep them.",
  downloadName: "flagged-hints",
  justNow: "just now",
  minutesAgo: (n) => `${n} min ago`,
  lastSynced: (when) => `Last synced ${when}.`,
  notSynced: "Not synced yet.",
  pending: (n) => `${n1(n, "change", "changes")} waiting to be sent.`,
  syncFailed: (why) => `Last sync failed: ${why}`,
  googleOpens: "A Google window opens: choose your account there.",
  signedIn: "Signed in. Syncing your data...",
  signedOut: "Signed out. Your data is still on this device.",
  confirmDelete: "Delete your account and everything synced to the server? The data on this device stays.",
  accountDeleted: "Account deleted. Your data is still on this device.",
  notSaved: "Could not save this result.",
  noNewPistas: (why) => `No new explanations this time. ${why}`,
  cannotRun: "Ainos can't run on this page.",
  worksOn: "It works on ordinary web pages (http and https).",
  onFor: "On for",
  offFor: "Off for",
  howTo: "Select a word or phrase on the page, then click the ? button.",
  willAsk: "The browser will ask to let Ainos read this site. Nothing is sent until you click the ? button.",
  turnOn: "Turn on for this site",
  offNow: (site) => `Off for ${site}.`,
  reloadToRemove: "Reload the page to remove the ? button from it.",
  ask: "Get hints for this (Ainos)",
  askAbout: (w) => `Get hints for "${w}"`,
  unknownLanguage: "an unknown language",
  looksLike: (l) => `This text looks like ${l}. Ainos is set up for:`,
  reloadAndRetry: "Could not save this. Reload the page (F5) and try again.",
  nearLimit: "Over 80% of your spending limit is used.",
  limitReached: (a, b) => `Spending limit reached (${a} of ${b}). Raise it on the home page to continue.`,
  accountLimit: "Your Anthropic account is out of credits or at its spend limit.",
  noKey: "No API key set. Add one in the Ainos settings.",
  failed: (why) => `Could not get hints: ${why}`,
  app: {
    getHints: "Get hints",
    know: "I know it",
    savedHints: "Saved from an earlier lookup. Free.",
    newHints: "New hints for this sentence",
    marks: "Words in articles",
    markOwn: "Colour the words I am learning",
    markNew: "Dotted line under new words",
    close: "Close",
    search: "Search or web address",
    go: "Open",
    continueReading: "Continue reading",
    yourPapers: "Your newspapers",
    papers: "Newspapers",
    more: "More",
    less: "Less",
    removePaper: (name) => `Remove ${name} from the list?`,
    words: (n) => `${n} ${n === 1 ? "word" : "words"}`,
    flashcards: "Flashcards",
    pageFailed: "The page did not open",
    siteError: (code) => `The site answered with error ${code}`,
    otherApp: "This link belongs to another app",
  },
  messages: {},
};

const nb: AppText = {
  page: {
    tabHome: "Hjem",
    settings: "Innstillinger",
    changeProfile: "Endre navn eller avatar",
    name: "Navn",
    avatar: "Avatar",
    save: "Lagre",
    yourLanguages: "Språkene dine",
    keepLookingUp: "Ord du stadig slår opp",
    account: "Konto og synkronisering",
    accountOff: "Synkronisering er ikke satt opp i denne versjonen av Ainos.",
    accountWhy:
      "Logg inn for å ha de samme ordene, flaggene og innstillingene på alle enhetene dine. API-nøkkelen fra Anthropic synkroniseres aldri: skriv den inn på hver enhet.",
    signIn: "Logg inn med Google",
    signedInAs: "Logget inn som",
    syncNow: "Synkroniser nå",
    signOut: "Logg ut",
    deleteAccount: "Slett konto",
    accountNote:
      "Når du logger ut, blir dataene værende på denne enheten. Sletter du kontoen, fjernes alt som er synkronisert til serveren, men dataene på denne enheten blir værende.",
    spending: "Forbruk",
    spendingNote:
      "Ainos slutter å slå opp ord når grensen er nådd. Ha en fast grense på Anthropic-kontoen din også: forhåndsbetalt saldo uten automatisk påfyll, eller en forbruksgrense for arbeidsområdet.",
    sites: "Nettsteder",
    sitesNote: "Ainos virker bare på nettsteder du slår på. For å legge til et nettsted åpner du det og klikker på Ainos-knappen i verktøylinjen.",
    flags: "Flaggede hint",
    flagsNote: "Hint du har flagget med ⚑. Eksporter dem som testtilfeller for å prøve endringer mot virkelige feil.",
    flagsExport: "Eksporter som testtilfeller",
    flagsClear: "Slett alle",
    languages: "Språk og API-nøkkel",
    mainLanguage: "Hovedspråket ditt",
    mainLanguageNote: "Oversettelser, hjemmesiden og innstillingene er på dette språket. Ord du allerede har slått opp, beholder oversettelsen de har.",
    learning: "Språk du lærer, og nivået ditt i hvert av dem",
    apiKey: "API-nøkkel fra Anthropic",
    model: "Modell",
    limit: "Forbruksgrense (USD)",
    keyNote: "Nøkkelen lagres bare på denne enheten.",
    homePage: "Hjemmeside",
    highlight: "Marker ordene mine på nettsider",
    newWords: "Prikket linje under nye ord",
  },
  hi: (name) => (name ? `Hei, ${name}` : "Hei"),
  animals: {
    fox: { name: "Rev", yours: "reven din" },
    owl: { name: "Ugle", yours: "uglen din" },
    tortoise: { name: "Skilpadde", yours: "skilpadden din" },
    crow: { name: "Kråke", yours: "kråken din" },
  },
  items: ["en bok", "briller", "en sløyfe", "en professorfrakk", "en doktorhatt"],
  avatarLabel: (animal, items) => `Avataren din: ${animal}${items ? ` med ${items}` : ""}`,
  learnedWithAinos: (n) => `${n} ord lært med Ainos.`,
  nextItem: (words, yours, item) => `Ved ${words} får ${yours} ${item}.`,
  allItems: (yours, items) => `${yours[0]!.toUpperCase()}${yours.slice(1)} har alt: ${items}.`,
  week: (n, first) => `${n} oppslag denne uken, ${first} løst med det første hintet.`,
  noWeek: "Ingen oppslag denne uken ennå.",
  learnedThisWeek: (n) => `${n} ord lært denne uken.`,
  youKnow: (n) => `Du kan ${n} ord`,
  noWords: "Ingen ord ennå. Marker et på en side du leser.",
  lastWord: "Siste ord:",
  lookedUp: (k, l, f) => `Slått opp: ${k} kan du, ${l} lærer du, ${f} nye`,
  noLanguages: "Ingen språk ennå. Velg dem i innstillingene.",
  noSticky: "Ord du slår opp tre ganger eller mer, vises her.",
  makeCards: "Lag ordkort",
  noCards: "Disse ordene har ingen lagrede hint ennå. Slå opp et av dem på nytt på en nettside.",
  noHints: "Ingen lagrede hint for dette ordet. Slå det opp på nytt på en nettside for å lagre dem.",
  showTranslation: "Vis oversettelse",
  showSynonyms: "Vis synonymer",
  times: (n) => n1(n, "gang", "ganger"),
  saved: "Lagret.",
  levels: { A1: "nybegynner", A2: "grunnleggende", B1: "mellomnivå", B2: "høyere mellomnivå", C1: "avansert", C2: "nesten som morsmål" },
  levelIn: (l) => `Nivået ditt i ${l}`,
  isMain: "hovedspråket ditt",
  spent: (a, b) => `${a} av ${b} brukt`,
  noSites: "Ingen nettsteder ennå.",
  turnOff: "Slå av",
  noFlags: "Ingen flaggede hint.",
  delete: "Slett",
  reasons: { gives_away: "røper svaret", wrong_meaning: "feil betydning", wrong_grammar: "feil grammatikk", other: "annet" },
  confirmClear: "Slette alle flaggede hint? Eksporter dem først hvis du vil beholde dem.",
  downloadName: "flaggede-hint",
  justNow: "akkurat nå",
  minutesAgo: (n) => `for ${n} min siden`,
  lastSynced: (when) => `Sist synkronisert: ${when}.`,
  notSynced: "Ikke synkronisert ennå.",
  pending: (n) => `${n1(n, "endring", "endringer")} venter på å bli sendt.`,
  syncFailed: (why) => `Siste synkronisering mislyktes: ${why}`,
  googleOpens: "Et Google-vindu åpnes: velg kontoen din der.",
  signedIn: "Logget inn. Synkroniserer dataene dine …",
  signedOut: "Logget ut. Dataene dine er fortsatt på denne enheten.",
  confirmDelete: "Slette kontoen din og alt som er synkronisert til serveren? Dataene på denne enheten blir værende.",
  accountDeleted: "Kontoen er slettet. Dataene dine er fortsatt på denne enheten.",
  notSaved: "Kunne ikke lagre dette resultatet.",
  noNewPistas: (why) => `Ingen nye forklaringer denne gangen. ${why}`,
  cannotRun: "Ainos kan ikke brukes på denne siden.",
  worksOn: "Det virker på vanlige nettsider (http og https).",
  onFor: "På for",
  offFor: "Av for",
  howTo: "Marker et ord eller uttrykk på siden, og klikk på ?-knappen.",
  willAsk: "Nettleseren spør om Ainos får lese dette nettstedet. Ingenting sendes før du klikker på ?-knappen.",
  turnOn: "Slå på for dette nettstedet",
  offNow: (site) => `Av for ${site}.`,
  reloadToRemove: "Last siden på nytt for å fjerne ?-knappen.",
  ask: "Få hint om dette (Ainos)",
  askAbout: (w) => `Få hint om «${w}»`,
  unknownLanguage: "et ukjent språk",
  looksLike: (l) => `Teksten ser ut til å være på ${l}. Ainos er satt opp for:`,
  reloadAndRetry: "Kunne ikke lagre dette. Last siden på nytt (F5) og prøv igjen.",
  nearLimit: "Du har brukt over 80 % av forbruksgrensen.",
  limitReached: (a, b) => `Forbruksgrensen er nådd (${a} av ${b}). Øk den på hjemmesiden for å fortsette.`,
  accountLimit: "Anthropic-kontoen din er tom for penger eller har nådd forbruksgrensen.",
  noKey: "Ingen API-nøkkel er lagt inn. Legg den inn i innstillingene til Ainos.",
  failed: (why) => `Kunne ikke hente hint: ${why}`,
  app: {
    getHints: "Få hint",
    know: "Jeg kan det",
    savedHints: "Lagret fra et tidligere oppslag. Gratis.",
    newHints: "Nye hint for denne setningen",
    marks: "Ord i artikler",
    markOwn: "Farg ordene jeg lærer",
    markNew: "Prikket linje under nye ord",
    close: "Lukk",
    search: "Søk eller nettadresse",
    go: "Åpne",
    continueReading: "Les videre",
    yourPapers: "Avisene dine",
    papers: "Aviser",
    more: "Flere",
    less: "Færre",
    removePaper: (name) => `Fjerne ${name} fra listen?`,
    words: (n) => `${n} ord`,
    flashcards: "Ordkort",
    pageFailed: "Siden ble ikke åpnet",
    siteError: (code) => `Nettstedet svarte med feil ${code}`,
    otherApp: "Denne lenken hører til en annen app",
  },
  messages: {
    "The API key was rejected. Check it on the home page.": "API-nøkkelen ble avvist. Sjekk den på hjemmesiden.",
    "Too many requests right now. Wait a moment and try again.": "For mange forespørsler akkurat nå. Vent litt og prøv igjen.",
    "Could not reach Anthropic. Check your internet connection.": "Fikk ikke kontakt med Anthropic. Sjekk internettforbindelsen.",
    "Claude declined to give hints for this text.": "Claude ville ikke gi hint for denne teksten.",
    "The reply was cut off. Try again.": "Svaret ble avbrutt. Prøv igjen.",
    "The conjugation was cut off. Try again.": "Bøyningen ble avbrutt. Prøv igjen.",
    "This does not look like a verb.": "Dette ser ikke ut som et verb.",
    "Ainos is turned off for this site. Turn it on with the toolbar button.": "Ainos er slått av for dette nettstedet. Slå det på med knappen i verktøylinjen.",
    "The extension was updated. Reload this page (F5) and try again.": "Utvidelsen er oppdatert. Last siden på nytt (F5) og prøv igjen.",
    "Sign-in was cancelled.": "Innloggingen ble avbrutt.",
    "Could not start Google sign-in.": "Kunne ikke starte innlogging med Google.",
  },
};

const es: AppText = {
  page: {
    tabHome: "Inicio",
    settings: "Ajustes",
    changeProfile: "Cambiar nombre o avatar",
    name: "Nombre",
    avatar: "Avatar",
    save: "Guardar",
    yourLanguages: "Tus idiomas",
    keepLookingUp: "Palabras que consultas a menudo",
    account: "Cuenta y sincronización",
    accountOff: "La sincronización no está configurada en esta versión de Ainos.",
    accountWhy:
      "Inicia sesión para tener las mismas palabras, avisos y ajustes en todos tus dispositivos. Tu clave de API de Anthropic nunca se sincroniza: introdúcela en cada dispositivo.",
    signIn: "Iniciar sesión con Google",
    signedInAs: "Sesión iniciada como",
    syncNow: "Sincronizar ahora",
    signOut: "Cerrar sesión",
    deleteAccount: "Eliminar cuenta",
    accountNote:
      "Al cerrar sesión, tus datos se quedan en este dispositivo. Al eliminar la cuenta se borra todo lo sincronizado en el servidor; los datos de este dispositivo se conservan.",
    spending: "Gasto",
    spendingNote:
      "Ainos deja de hacer consultas al llegar al límite. Pon también un tope en tu cuenta de Anthropic: saldo prepago sin recarga automática o un límite de gasto del espacio de trabajo.",
    sites: "Sitios web",
    sitesNote: "Ainos solo funciona en los sitios que actives. Para añadir uno, ábrelo y haz clic en el botón de Ainos de la barra de herramientas.",
    flags: "Pistas marcadas",
    flagsNote: "Pistas que has marcado con ⚑. Expórtalas como casos de prueba para comprobar los cambios con errores reales.",
    flagsExport: "Exportar como casos de prueba",
    flagsClear: "Eliminar todas",
    languages: "Idiomas y clave de API",
    mainLanguage: "Tu idioma principal",
    mainLanguageNote: "Las traducciones, la página de inicio y los ajustes están en este idioma. Las palabras ya consultadas conservan la traducción que tienen.",
    learning: "Idiomas que estás aprendiendo y tu nivel en cada uno",
    apiKey: "Clave de API de Anthropic",
    model: "Modelo",
    limit: "Límite de gasto (USD)",
    keyNote: "La clave se guarda solo en este dispositivo.",
    homePage: "Página de inicio",
    highlight: "Resaltar mis palabras en las páginas",
    newWords: "Línea de puntos bajo las palabras nuevas",
  },
  hi: (name) => (name ? `Hola, ${name}` : "Hola"),
  animals: {
    fox: { name: "Zorro", yours: "tu zorro" },
    owl: { name: "Búho", yours: "tu búho" },
    tortoise: { name: "Tortuga", yours: "tu tortuga" },
    crow: { name: "Cuervo", yours: "tu cuervo" },
  },
  items: ["un libro", "unas gafas", "una pajarita", "una toga", "un birrete"],
  avatarLabel: (animal, items) => `Tu avatar: ${animal}${items ? ` con ${items}` : ""}`,
  learnedWithAinos: (n) => `${n1(n, "palabra aprendida", "palabras aprendidas")} con Ainos.`,
  nextItem: (words, yours, item) => `Con ${words}, ${yours} recibe ${item}.`,
  allItems: (yours, items) => `${yours[0]!.toUpperCase()}${yours.slice(1)} lo tiene todo: ${items}.`,
  week: (n, first) => `${n1(n, "consulta", "consultas")} esta semana, ${first} ${first === 1 ? "resuelta" : "resueltas"} con la primera pista.`,
  noWeek: "Todavía no hay consultas esta semana.",
  learnedThisWeek: (n) => `${n1(n, "palabra aprendida", "palabras aprendidas")} esta semana.`,
  youKnow: (n) => `Conoces ${n1(n, "palabra", "palabras")}`,
  noWords: "Todavía no hay palabras. Selecciona una en una página que estés leyendo.",
  lastWord: "Última palabra:",
  lookedUp: (k, l, f) => `Consultadas: ${n1(k, "conocida", "conocidas")}, ${l} en aprendizaje, ${n1(f, "nueva", "nuevas")}`,
  noLanguages: "Todavía no hay idiomas. Elígelos en Ajustes.",
  noSticky: "Aquí aparecen las palabras que consultas tres veces o más.",
  makeCards: "Crear tarjetas",
  noCards: "Estas palabras todavía no tienen pistas guardadas. Vuelve a consultar alguna en una página.",
  noHints: "No hay pistas guardadas para esta palabra. Vuelve a consultarla en una página para guardarlas.",
  showTranslation: "Ver traducción",
  showSynonyms: "Ver sinónimos",
  times: (n) => n1(n, "vez", "veces"),
  saved: "Guardado.",
  levels: { A1: "principiante", A2: "elemental", B1: "intermedio", B2: "intermedio alto", C1: "avanzado", C2: "casi nativo" },
  levelIn: (l) => `Tu nivel de ${l}`,
  isMain: "tu idioma principal",
  spent: (a, b) => `${a} de ${b} gastados`,
  noSites: "Todavía no hay sitios.",
  turnOff: "Desactivar",
  noFlags: "No hay pistas marcadas.",
  delete: "Eliminar",
  reasons: { gives_away: "revela la respuesta", wrong_meaning: "significado equivocado", wrong_grammar: "gramática equivocada", other: "otro" },
  confirmClear: "¿Eliminar todas las pistas marcadas? Expórtalas antes si quieres conservarlas.",
  downloadName: "pistas-marcadas",
  justNow: "ahora mismo",
  minutesAgo: (n) => `hace ${n} min`,
  lastSynced: (when) => `Última sincronización: ${when}.`,
  notSynced: "Todavía sin sincronizar.",
  pending: (n) => `${n1(n, "cambio pendiente", "cambios pendientes")} de enviar.`,
  syncFailed: (why) => `La última sincronización falló: ${why}`,
  googleOpens: "Se abre una ventana de Google: elige tu cuenta allí.",
  signedIn: "Sesión iniciada. Sincronizando tus datos…",
  signedOut: "Sesión cerrada. Tus datos siguen en este dispositivo.",
  confirmDelete: "¿Eliminar tu cuenta y todo lo sincronizado en el servidor? Los datos de este dispositivo se conservan.",
  accountDeleted: "Cuenta eliminada. Tus datos siguen en este dispositivo.",
  notSaved: "No se ha podido guardar este resultado.",
  noNewPistas: (why) => `Esta vez no hay explicaciones nuevas. ${why}`,
  cannotRun: "Ainos no puede funcionar en esta página.",
  worksOn: "Funciona en páginas web normales (http y https).",
  onFor: "Activado en",
  offFor: "Desactivado en",
  howTo: "Selecciona una palabra o expresión en la página y haz clic en el botón ?.",
  willAsk: "El navegador te preguntará si Ainos puede leer este sitio. No se envía nada hasta que haces clic en el botón ?.",
  turnOn: "Activar en este sitio",
  offNow: (site) => `Desactivado en ${site}.`,
  reloadToRemove: "Recarga la página para quitar el botón ?.",
  ask: "Pedir pistas sobre esto (Ainos)",
  askAbout: (w) => `Pedir pistas sobre «${w}»`,
  unknownLanguage: "un idioma desconocido",
  looksLike: (l) => `Este texto parece estar en ${l}. Ainos está configurado para:`,
  reloadAndRetry: "No se ha podido guardar. Recarga la página (F5) e inténtalo de nuevo.",
  nearLimit: "Has gastado más del 80 % de tu límite.",
  limitReached: (a, b) => `Has llegado al límite de gasto (${a} de ${b}). Auméntalo en la página de inicio para continuar.`,
  accountLimit: "Tu cuenta de Anthropic no tiene saldo o ha llegado a su límite de gasto.",
  noKey: "No hay ninguna clave de API. Añádela en los ajustes de Ainos.",
  failed: (why) => `No se han podido obtener las pistas: ${why}`,
  app: {
    getHints: "Ver pistas",
    know: "La conozco",
    savedHints: "Guardadas de una consulta anterior. Gratis.",
    newHints: "Pistas nuevas para esta frase",
    marks: "Palabras en los artículos",
    markOwn: "Colorear las palabras que estoy aprendiendo",
    markNew: "Línea de puntos bajo las palabras nuevas",
    close: "Cerrar",
    search: "Buscar o escribir una dirección",
    go: "Abrir",
    continueReading: "Seguir leyendo",
    yourPapers: "Tus periódicos",
    papers: "Periódicos",
    more: "Más",
    less: "Menos",
    removePaper: (name) => `¿Quitar ${name} de la lista?`,
    words: (n) => `${n} ${n === 1 ? "palabra" : "palabras"}`,
    flashcards: "Tarjetas",
    pageFailed: "No se ha podido abrir la página",
    siteError: (code) => `El sitio ha respondido con el error ${code}`,
    otherApp: "Este enlace es de otra aplicación",
  },
  messages: {
    "The API key was rejected. Check it on the home page.": "La clave de API ha sido rechazada. Compruébala en la página de inicio.",
    "Too many requests right now. Wait a moment and try again.": "Hay demasiadas peticiones ahora mismo. Espera un momento e inténtalo de nuevo.",
    "Could not reach Anthropic. Check your internet connection.": "No se ha podido conectar con Anthropic. Comprueba tu conexión a internet.",
    "Claude declined to give hints for this text.": "Claude no ha querido dar pistas para este texto.",
    "The reply was cut off. Try again.": "La respuesta se ha cortado. Inténtalo de nuevo.",
    "The conjugation was cut off. Try again.": "La conjugación se ha cortado. Inténtalo de nuevo.",
    "This does not look like a verb.": "Esto no parece un verbo.",
    "Ainos is turned off for this site. Turn it on with the toolbar button.": "Ainos está desactivado en este sitio. Actívalo con el botón de la barra de herramientas.",
    "The extension was updated. Reload this page (F5) and try again.": "La extensión se ha actualizado. Recarga la página (F5) e inténtalo de nuevo.",
    "Sign-in was cancelled.": "Se ha cancelado el inicio de sesión.",
    "Could not start Google sign-in.": "No se ha podido iniciar sesión con Google.",
  },
};

const fr: AppText = {
  page: {
    tabHome: "Accueil",
    settings: "Paramètres",
    changeProfile: "Changer de nom ou d'avatar",
    name: "Nom",
    avatar: "Avatar",
    save: "Enregistrer",
    yourLanguages: "Vos langues",
    keepLookingUp: "Mots que vous recherchez souvent",
    account: "Compte et synchronisation",
    accountOff: "La synchronisation n'est pas configurée dans cette version d'Ainos.",
    accountWhy:
      "Connectez-vous pour retrouver vos mots, vos signalements et vos paramètres sur tous vos appareils. Votre clé API Anthropic n'est jamais synchronisée : saisissez-la sur chaque appareil.",
    signIn: "Se connecter avec Google",
    signedInAs: "Connecté en tant que",
    syncNow: "Synchroniser",
    signOut: "Se déconnecter",
    deleteAccount: "Supprimer le compte",
    accountNote:
      "Si vous vous déconnectez, vos données restent sur cet appareil. Supprimer le compte efface tout ce qui est synchronisé sur le serveur ; les données de cet appareil sont conservées.",
    spending: "Dépenses",
    spendingNote:
      "Ainos arrête les recherches une fois la limite atteinte. Fixez aussi un plafond sur votre compte Anthropic : crédits prépayés sans recharge automatique, ou limite de dépenses de l'espace de travail.",
    sites: "Sites",
    sitesNote: "Ainos ne fonctionne que sur les sites que vous activez. Pour en ajouter un, ouvrez-le et cliquez sur le bouton Ainos de la barre d'outils.",
    flags: "Indices signalés",
    flagsNote: "Les indices que vous avez signalés avec ⚑. Exportez-les comme cas de test pour vérifier les changements sur de vraies erreurs.",
    flagsExport: "Exporter comme cas de test",
    flagsClear: "Tout supprimer",
    languages: "Langues et clé API",
    mainLanguage: "Votre langue principale",
    mainLanguageNote: "Les traductions, la page d'accueil et les paramètres sont dans cette langue. Les mots déjà recherchés gardent la traduction qu'ils ont.",
    learning: "Langues que vous apprenez, et votre niveau dans chacune",
    apiKey: "Clé API Anthropic",
    model: "Modèle",
    limit: "Limite de dépenses (USD)",
    keyNote: "La clé est conservée uniquement sur cet appareil.",
    homePage: "Page d'accueil",
    highlight: "Surligner mes mots dans les pages",
    newWords: "Pointillés sous les mots nouveaux",
  },
  hi: (name) => (name ? `Bonjour, ${name}` : "Bonjour"),
  animals: {
    fox: { name: "Renard", yours: "votre renard" },
    owl: { name: "Hibou", yours: "votre hibou" },
    tortoise: { name: "Tortue", yours: "votre tortue" },
    crow: { name: "Corbeau", yours: "votre corbeau" },
  },
  items: ["un livre", "des lunettes", "un nœud papillon", "une toge", "une toque de diplômé"],
  avatarLabel: (animal, items) => `Votre avatar : ${animal}${items ? ` avec ${items}` : ""}`,
  learnedWithAinos: (n) => `${n1(n, "mot appris", "mots appris")} avec Ainos.`,
  nextItem: (words, yours, item) => `À ${words}, ${yours} reçoit ${item}.`,
  allItems: (yours, items) => `${yours[0]!.toUpperCase()}${yours.slice(1)} a tout : ${items}.`,
  week: (n, first) => `${n1(n, "recherche", "recherches")} cette semaine, dont ${first} ${first > 1 ? "résolues" : "résolue"} avec le premier indice.`,
  noWeek: "Aucune recherche cette semaine pour l'instant.",
  learnedThisWeek: (n) => `${n1(n, "mot appris", "mots appris")} cette semaine.`,
  youKnow: (n) => `Vous connaissez ${n1(n, "mot", "mots")}`,
  noWords: "Aucun mot pour l'instant. Sélectionnez-en un dans une page que vous lisez.",
  lastWord: "Dernier mot :",
  lookedUp: (k, l, f) => `Recherchés : ${n1(k, "connu", "connus")}, ${l} en cours, ${n1(f, "nouveau", "nouveaux")}`,
  noLanguages: "Aucune langue pour l'instant. Choisissez-les dans les paramètres.",
  noSticky: "Les mots recherchés trois fois ou plus apparaissent ici.",
  makeCards: "Créer des cartes",
  noCards: "Ces mots n'ont pas encore d'indices enregistrés. Recherchez-en un de nouveau sur une page.",
  noHints: "Aucun indice enregistré pour ce mot. Recherchez-le de nouveau sur une page pour les enregistrer.",
  showTranslation: "Voir la traduction",
  showSynonyms: "Voir les synonymes",
  times: (n) => `${n} fois`,
  saved: "Enregistré.",
  levels: { A1: "débutant", A2: "élémentaire", B1: "intermédiaire", B2: "intermédiaire avancé", C1: "avancé", C2: "quasi natif" },
  levelIn: (l) => `Votre niveau en ${l}`,
  isMain: "votre langue principale",
  spent: (a, b) => `${a} dépensés sur ${b}`,
  noSites: "Aucun site pour l'instant.",
  turnOff: "Désactiver",
  noFlags: "Aucun indice signalé.",
  delete: "Supprimer",
  reasons: { gives_away: "donne la réponse", wrong_meaning: "mauvais sens", wrong_grammar: "grammaire fausse", other: "autre" },
  confirmClear: "Supprimer tous les indices signalés ? Exportez-les d'abord si vous voulez les garder.",
  downloadName: "indices-signales",
  justNow: "à l'instant",
  minutesAgo: (n) => `il y a ${n} min`,
  lastSynced: (when) => `Dernière synchronisation : ${when}.`,
  notSynced: "Pas encore synchronisé.",
  pending: (n) => `${n1(n, "modification", "modifications")} en attente d'envoi.`,
  syncFailed: (why) => `La dernière synchronisation a échoué : ${why}`,
  googleOpens: "Une fenêtre Google s'ouvre : choisissez-y votre compte.",
  signedIn: "Connecté. Synchronisation de vos données…",
  signedOut: "Déconnecté. Vos données sont toujours sur cet appareil.",
  confirmDelete: "Supprimer votre compte et tout ce qui est synchronisé sur le serveur ? Les données de cet appareil sont conservées.",
  accountDeleted: "Compte supprimé. Vos données sont toujours sur cet appareil.",
  notSaved: "Impossible d'enregistrer ce résultat.",
  noNewPistas: (why) => `Pas de nouvelles explications cette fois. ${why}`,
  cannotRun: "Ainos ne peut pas fonctionner sur cette page.",
  worksOn: "Il fonctionne sur les pages web ordinaires (http et https).",
  onFor: "Activé sur",
  offFor: "Désactivé sur",
  howTo: "Sélectionnez un mot ou une expression dans la page, puis cliquez sur le bouton ?.",
  willAsk: "Le navigateur vous demandera si Ainos peut lire ce site. Rien n'est envoyé avant que vous cliquiez sur le bouton ?.",
  turnOn: "Activer sur ce site",
  offNow: (site) => `Désactivé sur ${site}.`,
  reloadToRemove: "Rechargez la page pour retirer le bouton ?.",
  ask: "Obtenir des indices (Ainos)",
  askAbout: (w) => `Obtenir des indices pour « ${w} »`,
  unknownLanguage: "une langue inconnue",
  looksLike: (l) => `Langue détectée dans ce texte : ${l}. Ainos est configuré pour :`,
  reloadAndRetry: "Impossible d'enregistrer. Rechargez la page (F5) et réessayez.",
  nearLimit: "Vous avez dépensé plus de 80 % de votre limite.",
  limitReached: (a, b) => `Limite de dépenses atteinte (${a} sur ${b}). Augmentez-la sur la page d'accueil pour continuer.`,
  accountLimit: "Votre compte Anthropic n'a plus de crédits ou a atteint sa limite de dépenses.",
  noKey: "Aucune clé API. Ajoutez-la dans les paramètres d'Ainos.",
  failed: (why) => `Impossible d'obtenir les indices : ${why}`,
  app: {
    getHints: "Voir les indices",
    know: "Je le connais",
    savedHints: "Enregistrés lors d’une recherche précédente. Gratuit.",
    newHints: "Nouveaux indices pour cette phrase",
    marks: "Mots dans les articles",
    markOwn: "Colorer les mots que j’apprends",
    markNew: "Pointillés sous les mots nouveaux",
    close: "Fermer",
    search: "Rechercher ou saisir une adresse",
    go: "Ouvrir",
    continueReading: "Reprendre la lecture",
    yourPapers: "Vos journaux",
    papers: "Journaux",
    more: "Plus",
    less: "Moins",
    removePaper: (name) => `Retirer ${name} de la liste ?`,
    words: (n) => `${n} ${n < 2 ? "mot" : "mots"}`,
    flashcards: "Cartes",
    pageFailed: "La page ne s'est pas ouverte",
    siteError: (code) => `Le site a répondu avec l'erreur ${code}`,
    otherApp: "Ce lien appartient à une autre application",
  },
  messages: {
    "The API key was rejected. Check it on the home page.": "La clé API a été refusée. Vérifiez-la sur la page d'accueil.",
    "Too many requests right now. Wait a moment and try again.": "Trop de demandes en ce moment. Patientez un instant et réessayez.",
    "Could not reach Anthropic. Check your internet connection.": "Impossible de joindre Anthropic. Vérifiez votre connexion internet.",
    "Claude declined to give hints for this text.": "Claude a refusé de donner des indices pour ce texte.",
    "The reply was cut off. Try again.": "La réponse a été coupée. Réessayez.",
    "The conjugation was cut off. Try again.": "La conjugaison a été coupée. Réessayez.",
    "This does not look like a verb.": "Cela ne ressemble pas à un verbe.",
    "Ainos is turned off for this site. Turn it on with the toolbar button.": "Ainos est désactivé sur ce site. Activez-le avec le bouton de la barre d'outils.",
    "The extension was updated. Reload this page (F5) and try again.": "L'extension a été mise à jour. Rechargez la page (F5) et réessayez.",
    "Sign-in was cancelled.": "La connexion a été annulée.",
    "Could not start Google sign-in.": "Impossible de démarrer la connexion avec Google.",
  },
};

export const APP_TEXT: Record<NativeCode, AppText> = { en, nb, es, fr };

/** A message from the background in the user's main language, if it is one of ours. */
export const translated = (t: AppText, message: string): string => t.messages[message] ?? message;

/** "a, b and c" in the user's main language. */
export const listOf = (native: NativeCode, items: readonly string[]): string =>
  new Intl.ListFormat(native, { type: "conjunction" }).format(items);

/** A language's name in the user's main language ("fransk"). */
export function languageName(native: NativeCode, code: string | null): string {
  if (!code) return APP_TEXT[native].unknownLanguage;
  try {
    return new Intl.DisplayNames([native], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Fills the elements marked data-t. */
export function fillPage(root: ParentNode, t: AppText): void {
  for (const e of root.querySelectorAll<HTMLElement>("[data-t]")) {
    const text = t.page[e.dataset.t as PageKey];
    if (text) e.textContent = text;
  }
}
