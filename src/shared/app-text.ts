// The text of everything that is not about one language being learned: the user's own
// page, the settings, the toolbar popup and the messages. In the user's main language.
// The text of the language pages is in languages.ts, in the language itself.
import type { Source } from "./types.ts";
import { LEVELS, type NativeCode } from "./languages.ts";
import type { HintKind } from "./hint-plan.ts";
import type { SummaryKind } from "./summary.ts";
import type { Category, GrammarGroup } from "./story.ts";
import type { FlagReason } from "./types.ts";

type Level = (typeof LEVELS)[number];

export interface AppText {
  /** Fixed text of home.html and popup.html, put in the elements with data-t. */
  page: Record<PageKey, string>;
  hi: (name: string) => string;
  /** What the avatar earns, in the order of ITEMS (avatar.ts). */
  items: readonly string[];
  avatarLabel: (items: string) => string;
  /** Before the number of words known. */
  vocabularyIs: string;
  /** What is left to the raven's next item. */
  toItem: (left: string, item: string) => string;
  /** The orders for verb tenses (orders.ts), on a language's page. */
  orders: {
    title: string;
    note: string;
    /** Verbs known of those for the next degree, and when it is the first already. */
    verbs: (n: number, of: number | null) => string;
    /** Only these irregular verbs are missing. */
    missing: (verbs: string) => string;
    grand: (done: number, of: number) => string;
    /** The one that is the raven's title, and the button for another. */
    shown: string;
    choose: string;
    /** For screen readers, the medals on the front page. */
    medals: (n: number) => string;
  };
  /** The way to the next item: words learned of the words it takes. */
  wayTo: (n: string, of: string) => string;
  /** For screen readers: an item that is not shown yet. */
  surprise: string;
  allItems: string;
  /** The celebration of a new item. */
  newItem: (item: string) => string;
  week: (lookups: number, firstHint: number) => string;
  noWeek: string;
  learnedThisWeek: (n: number) => string;
  /** The daily goal: words read of the goal, and days in a row (`done`: with today). */
  readToday: (n: number, goal: number) => string;
  /** In the search box on the home page. */
  searchLabel: (language: string) => string;
  searchNone: (text: string, language: string) => string;
  /** Above the words that a compound is made of. */
  searchParts: (text: string) => string;
  streak: (days: number, done: boolean) => string;
  /** Words read on a day, and on all of the latest days; `shown` is the number as written. */
  readOn: (day: string, n: number, shown: string, reached: boolean) => string;
  readLately: (n: number, shown: string, days: number) => string;
  /** After the number of words in a vocabulary, and how many of them are new. */
  words: (n: number) => string;
  /** The choice of all languages together. */
  allLanguages: string;
  noWords: string;
  noLanguages: string;
  noSticky: string;
  makeCards: string;
  noCards: string;
  noHints: string;
  /** Where a word's texts come from. */
  source: Record<Source, string>;
  /** The graded stories: their list and their pages. */
  story: {
    title: string;
    intro: string;
    showAll: (n: number) => string;
    categories: Record<Category, string>;
    grammar: string;
    groups: Record<GrammarGroup, string>;
    minutes: (n: number) => string;
    focus: string;
    example: string;
    highlight: string;
    level: string;
    category: string;
    any: string;
    none: string;
    photo: string;
    /** What a text at A0 is. */
    firstWords: string;
    sceneHint: string;
    finish: string;
    finished: string;
    undo: string;
    sameStory: (level: string) => string;
    newStory: (level: string) => string;
    all: string;
    progress: (level: string, done: number, all: number) => string;
  };
  /** The same for a conjugation that is in the app. */
  tableSource: string;
  askClaude: string;
  showTranslation: string;
  showSynonyms: string;
  showExplanation: string;
  times: (n: number) => string;
  saved: string;
  levels: Record<Level, string>;
  levelIn: (language: string) => string;
  /** The table in the settings with the hints to get. */
  hintTable: { hint: (n: number) => string; of: (n: number, language: string) => string; off: string; reset: (level: string) => string } & Record<Exclude<HintKind, "gloss">, string>;
  /** An explanation in this language. */
  glossHint: string;
  /** The column with the summaries of paragraphs. */
  summaryMenu: { label: string; of: (language: string) => string } & Record<SummaryKind, string>;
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
  /** The article behind a headline could not be read. */
  noPeek: string;
  /** Reading aloud: `language` is its name, empty when it is not known. */
  listen: string;
  sentence: string;
  stopListening: string;
  noVoice: (language: string) => string;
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
  rewards: "Your raven's rewards",
    searchTitle: "Look up a word",
    searchButton: "Search",
  wordsRead: "Words read",
  today: "Today",
  lastWeek: "7 days",
  inTotal: "In total",
  wordsPerDay: "Words read per day",
  goalDone: "Reading goal reached",
  changeGoal: "Change reading goal",
  goalWords: "Words to read a day",
  goalNote: "This is how much you read, not how many words you have learned. Counts all words in the paragraphs you check with ✓, and words you mark as known one by one.",
  name: "Name",
  save: "Save",
  yourLanguages: "Your ravens",
  aboutVocabulary: "About vocabulary size",
  vocabularyNote: "Vocabulary size counts the words WordRaven has seen that you know: words you needed a hint for and later knew without, words you marked as known, and words you read in two articles, in paragraphs you checked. A word you need a hint for again drops out until you know it once more. All forms of a word count as one. You probably know more words than this.",
  keepLookingUp: "Words you keep looking up",
  account: "Account and sync",
  accountOff: "Sync is not set up in this build of WordRaven.",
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
    "WordRaven stops making lookups at the limit. Keep a hard cap on your Anthropic account as well: prepaid credits with auto-reload off, or a workspace spend limit.",
  sites: "Sites",
  sitesNote: "WordRaven only works on sites you turn on. To add one, open the site and click the WordRaven button in the toolbar.",
  flags: "Flagged hints",
  flagsNote: "Hints you flagged with ⚑ in the popup. Export them as test cases, to check prompt changes against real mistakes.",
  flagsExport: "Export as test cases",
  flagsClear: "Delete all",
  languages: "Languages and API key",
  mainLanguage: "Your main language",
  mainLanguageNote: "Translations, this page and the settings are in this language. Words you have already looked up keep the translation they have.",
  learning: "Languages you are learning: your level and hints in each",
  hintsNote: "The hints come in this order when you look up a word. The summary is what you get for a paragraph: in your main language, or in the language you are learning. All of it follows your level until you change it.",
  apiKey: "Anthropic API key",
  model: "Model",
  limit: "Spending limit (USD)",
  keyNote: "The key is stored only on this device.",
  homePage: "Home page",
  highlight: "Highlight my words on pages",
  newWords: "Dotted line under new words",
  searchReading: "Search while reading",
};
export type PageKey = keyof typeof PAGE_EN;

const n1 = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const en: AppText = {
  page: PAGE_EN,
  hi: (name) => (name ? `Hi, ${name}` : "Hi"),
  items: ["a book", "glasses", "a cup of coffee", "a bow tie", "rollerblades", "a scholar's coat", "a globe", "a graduation hat", "a quill", "a pile of books", "a dog", "a throne", "a sceptre", "a royal cape", "a crown"],
  avatarLabel: (items) => `Your avatar: a raven${items ? ` with ${items}` : ""}`,
  vocabularyIs: "Vocabulary:",
  toItem: (left, item) => `${left} to ${item}`,
  orders: {
    title: "Verb orders",
    note: "Practise a tense in the conjugation quiz until it is full (10). Five such verbs give you the order of that tense in the third degree, 15 the second, and 40 the first, with the ten most common irregular verbs among them.",
    verbs: (n, of) => (of === null ? n1(n, "verb", "verbs") : `${n} of ${of} verbs`),
    missing: (verbs) => `Still missing: ${verbs}`,
    grand: (done, of) => `${done} of ${of} orders in the first degree`,
    shown: "✓ Raven's title",
    choose: "Use as title",
    medals: (n) => n1(n, "verb order", "verb orders"),
  },
  wayTo: (n, of) => `${n} of ${of}`,
  surprise: "A surprise",
  allItems: "Your raven has everything.",
  newItem: (item) => `Your raven got ${item}!`,
  week: (n, first) => `${n1(n, "lookup", "lookups")} this week, ${first} solved with the first hint.`,
  noWeek: "No lookups yet this week.",
  learnedThisWeek: (n) => `${n1(n, "word", "words")} learned this week.`,
  searchLabel: (language) => `A word in ${language}`,
  searchNone: (text, language) => `No word in ${language} found for “${text}”.`,
  searchParts: (text) => `“${text}” is made of these words:`,
  readToday: (n, goal) => (n < goal ? `${n} of ${goal} words read today` : `${n} words read today. Reading goal reached!`),
  streak: (days, done) =>
    days ? `${n1(days, "day", "days")} in a row.${done ? "" : " Read today to keep it going."}` : "Reach your reading goal today to start a streak.",
  readOn: (day, n, shown, reached) => `${day}: ${shown} ${n === 1 ? "word" : "words"} read${reached ? ", reading goal reached" : ""}`,
  readLately: (n, shown, days) => `${shown} ${n === 1 ? "word" : "words"} read in the last ${days} days`,
  words: (n) => (n === 1 ? "word" : "words"),
  allLanguages: "All",
  noWords: "No words yet. Select one on a page you're reading.",
  noLanguages: "No languages yet. Choose them in Settings.",
  noSticky: "Words you look up three times or more show up here.",
  makeCards: "Make flashcards",
  noCards: "These words have no saved hints yet. Look one up again on a page.",
  source: { list: "From the word list built into WordRaven. Free.", new: "Written by Claude just now, with your API key.", saved: "Written by Claude earlier and saved. Free.", story: "Written for this story. Free." },
  story: {
    title: "Stories",
    intro: "Short stories at your level. The hints were written along with them, so tapping a word is free and needs no API key.",
    categories: { history: "History", cities: "Cities", "famous-people": "Famous people", plans: "Plans", dialogue: "Dialogue", "mini-story": "Mini-story" },
    grammar: "Grammar",
    groups: { present: "Present", past: "Past", future: "Future and conditional", words: "Words and phrases" },
    minutes: (n) => `${n} min`,
    focus: "Grammar focus",
    example: "Example",
    highlight: "Highlight these forms",
    level: "Level",
    showAll: (n) => `Show all ${n} stories`,
    category: "Category",
    any: "All",
    none: "No stories with these choices.",
    photo: "Photo:",
    firstWords: "First words",
    sceneHint: "Tap a thing to see and hear its name.",
    finish: "I have finished this story",
    finished: "Finished",
    undo: "Undo",
    sameStory: (level) => `Read the same story at ${level}`,
    newStory: (level) => `Read a new story at ${level}`,
    all: "All stories",
    progress: (level, done, all) => `${level}: ${done} of ${all}`,
  },
  tableSource: "Conjugation built into WordRaven. Free.",
  askClaude: "Not the right word? Ask Claude",
  noHints: "No saved hints for this word. Look it up again on a page to save them.",
  showTranslation: "Show translation",
  showSynonyms: "Show synonyms",
  showExplanation: "Show the explanation",
  times: (n) => n1(n, "time", "times"),
  saved: "Saved.",
  levels: { A1: "beginner", A2: "elementary", B1: "intermediate", B2: "upper intermediate", C1: "advanced", C2: "near-native" },
  levelIn: (l) => `Your level in ${l}`,
  hintTable: {
    hint: (n) => `Hint ${n}`,
    of: (n, l) => `Hint ${n}, ${l}`,
    off: "Off",
    reset: (level) => `Use the defaults for ${level}`,
    easy: "Easy explanation",
    explanation: "Explanation",
    synonyms: "Synonyms",
    translation: "Translation",
  },
  glossHint: "Explanation in English",
  summaryMenu: { label: "Summary", of: (l) => `Summary, ${l}`, main: "In English", easy: "Simple language", normal: "Normal language" },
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
  cannotRun: "WordRaven can't run on this page.",
  worksOn: "It works on ordinary web pages (http and https).",
  onFor: "On for",
  offFor: "Off for",
  howTo: "Select a word or phrase on the page, then click the ? button.",
  willAsk: "The browser will ask to let WordRaven read this site. Nothing is sent until you click the ? button.",
  turnOn: "Turn on for this site",
  offNow: (site) => `Off for ${site}.`,
  reloadToRemove: "Reload the page to remove the ? button from it.",
  ask: "Get hints for this (WordRaven)",
  askAbout: (w) => `Get hints for "${w}"`,
  unknownLanguage: "an unknown language",
  looksLike: (l) => `This text looks like ${l}. WordRaven is set up for:`,
  listen: "Listen",
  sentence: "Sentence",
  stopListening: "Stop",
  noVoice: (l) => `This device has no voice for ${l || "this language"}. You can add one in its settings, under text-to-speech.`,
  reloadAndRetry: "Could not save this. Reload the page (F5) and try again.",
  noPeek: "Couldn't read this article from here. You can still open it.",
  nearLimit: "Over 80% of your spending limit is used.",
  limitReached: (a, b) => `Spending limit reached (${a} of ${b}). Raise it on the home page to continue.`,
  accountLimit: "Your Anthropic account is out of credits or at its spend limit.",
  noKey: "No API key set. Add one in the WordRaven settings.",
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
    rewards: "Ravnens belønninger",
    searchTitle: "Slå opp et ord",
    searchButton: "Søk",
    wordsRead: "Ord lest",
    today: "I dag",
    lastWeek: "7 dager",
    inTotal: "Totalt",
    wordsPerDay: "Leste ord per dag",
    goalDone: "Lesemålet nådd",
    changeGoal: "Endre lesemålet",
    goalWords: "Lesemål: ord per dag",
    goalNote: "Dette er hvor mye du leser, ikke hvor mange ord du har lært. Teller alle ordene i avsnittene du merker med ✓, og ord du merker som kjent hver for seg.",
    name: "Navn",
    save: "Lagre",
    yourLanguages: "Ravnene dine",
    aboutVocabulary: "Om ordforrådet",
    vocabularyNote: "Ordforrådet er ordene WordRaven har sett at du kan: ord du trengte hint til og senere kunne uten, ord du har merket som kjent, og ord du har lest i to artikler, i avsnitt du har merket med ✓. Et ord du trenger hint til igjen, faller ut til du kan det på nytt. Alle former av et ord teller som ett. Du kan nok flere ord enn dette.",
    keepLookingUp: "Ord du stadig slår opp",
    account: "Konto og synkronisering",
    accountOff: "Synkronisering er ikke satt opp i denne versjonen av WordRaven.",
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
      "WordRaven slutter å slå opp ord når grensen er nådd. Ha en fast grense på Anthropic-kontoen din også: forhåndsbetalt saldo uten automatisk påfyll, eller en forbruksgrense for arbeidsområdet.",
    sites: "Nettsteder",
    sitesNote: "WordRaven virker bare på nettsteder du slår på. For å legge til et nettsted åpner du det og klikker på WordRaven-knappen i verktøylinjen.",
    flags: "Flaggede hint",
    flagsNote: "Hint du har flagget med ⚑. Eksporter dem som testtilfeller for å prøve endringer mot virkelige feil.",
    flagsExport: "Eksporter som testtilfeller",
    flagsClear: "Slett alle",
    languages: "Språk og API-nøkkel",
    mainLanguage: "Hovedspråket ditt",
    mainLanguageNote: "Oversettelser, hjemmesiden og innstillingene er på dette språket. Ord du allerede har slått opp, beholder oversettelsen de har.",
    learning: "Språk du lærer: nivå og hint i hvert av dem",
    hintsNote: "Hintene kommer i denne rekkefølgen når du slår opp et ord. Sammendraget er det du får for et avsnitt: på hovedspråket ditt, eller på språket du lærer. Alt følger nivået ditt til du endrer det.",
    apiKey: "API-nøkkel fra Anthropic",
    model: "Modell",
    limit: "Forbruksgrense (USD)",
    keyNote: "Nøkkelen lagres bare på denne enheten.",
    homePage: "Hjemmeside",
    highlight: "Marker ordene mine på nettsider",
    newWords: "Prikket linje under nye ord",
    searchReading: "Søk mens jeg leser",
  },
  hi: (name) => (name ? `Hei, ${name}` : "Hei"),
  items: ["en bok", "briller", "en kopp kaffe", "en sløyfe", "rulleskøyter", "en professorfrakk", "en globus", "en doktorhatt", "en fjærpenn", "en bokstabel", "en hund", "en trone", "et septer", "en kongekappe", "en krone"],
  avatarLabel: (items) => `Avataren din: en ravn${items ? ` med ${items}` : ""}`,
  vocabularyIs: "Ordforråd:",
  toItem: (left, item) => `${left} til ${item}`,
  orders: {
    title: "Verbordener",
    note: "Øv på en tid i bøyningsquizen til den er full (10). Fem slike verb gir deg ordenen for den tiden i tredje grad, 15 gir andre grad, og 40 gir første grad når de ti vanligste uregelmessige verbene er med.",
    verbs: (n, of) => (of === null ? `${n} verb` : `${n} av ${of} verb`),
    missing: (verbs) => `Mangler ennå: ${verbs}`,
    grand: (done, of) => `${done} av ${of} ordener i første grad`,
    shown: "✓ Ravnens tittel",
    choose: "Bruk som tittel",
    medals: (n) => n1(n, "verborden", "verbordener"),
  },
  wayTo: (n, of) => `${n} av ${of}`,
  surprise: "En overraskelse",
  allItems: "Ravnen din har alt.",
  newItem: (item) => `Ravnen din fikk ${item}!`,
  week: (n, first) => `${n} oppslag denne uken, ${first} løst med det første hintet.`,
  noWeek: "Ingen oppslag denne uken ennå.",
  learnedThisWeek: (n) => `${n} ord lært denne uken.`,
  searchLabel: (language) => `Et ord på ${language}`,
  searchNone: (text, language) => `Fant ikke noe ord på ${language} for «${text}».`,
  searchParts: (text) => `«${text}» er satt sammen av disse ordene:`,
  readToday: (n, goal) => (n < goal ? `${n} av ${goal} ord lest i dag` : `${n} ord lest i dag. Lesemålet er nådd!`),
  streak: (days, done) =>
    days ? `${n1(days, "dag", "dager")} på rad.${done ? "" : " Les i dag for å holde den gående."}` : "Nå lesemålet i dag for å starte en rekke.",
  readOn: (day, _, shown, reached) => `${day}: ${shown} ord lest${reached ? ", lesemålet nådd" : ""}`,
  readLately: (_, shown, days) => `${shown} ord lest de siste ${days} dagene`,
  words: () => "ord",
  allLanguages: "Alle",
  noWords: "Ingen ord ennå. Marker et på en side du leser.",
  noLanguages: "Ingen språk ennå. Velg dem i innstillingene.",
  noSticky: "Ord du slår opp tre ganger eller mer, vises her.",
  makeCards: "Lag ordkort",
  noCards: "Disse ordene har ingen lagrede hint ennå. Slå opp et av dem på nytt på en nettside.",
  source: { list: "Fra ordlisten som følger med WordRaven. Gratis.", new: "Skrevet av Claude nå, med API-nøkkelen din.", saved: "Skrevet av Claude tidligere og lagret. Gratis.", story: "Skrevet til denne historien. Gratis." },
  story: {
    title: "Historier",
    intro: "Korte historier på ditt nivå. Hintene ble skrevet sammen med dem, så det er gratis å trykke på et ord, og du trenger ingen API-nøkkel.",
    categories: { history: "Historie", cities: "Byer", "famous-people": "Kjente personer", plans: "Planer", dialogue: "Samtale", "mini-story": "Minihistorie" },
    grammar: "Grammatikk",
    groups: { present: "Nåtid", past: "Fortid", future: "Framtid og kondisjonalis", words: "Ord og uttrykk" },
    minutes: (n) => `${n} min`,
    focus: "Grammatikk",
    example: "Eksempel",
    highlight: "Marker disse formene",
    level: "Nivå",
    showAll: (n) => `Vis alle ${n} historiene`,
    category: "Kategori",
    any: "Alle",
    none: "Ingen historier med disse valgene.",
    photo: "Foto:",
    firstWords: "De første ordene",
    sceneHint: "Trykk på en ting for å se og høre navnet.",
    finish: "Jeg er ferdig med denne historien",
    finished: "Ferdig",
    undo: "Angre",
    sameStory: (level) => `Les den samme historien på ${level}`,
    newStory: (level) => `Les en ny historie på ${level}`,
    all: "Alle historier",
    progress: (level, done, all) => `${level}: ${done} av ${all}`,
  },
  tableSource: "Bøyningen følger med WordRaven. Gratis.",
  askClaude: "Ikke riktig ord? Spør Claude",
  noHints: "Ingen lagrede hint for dette ordet. Slå det opp på nytt på en nettside for å lagre dem.",
  showTranslation: "Vis oversettelse",
  showSynonyms: "Vis synonymer",
  showExplanation: "Vis forklaringen",
  times: (n) => n1(n, "gang", "ganger"),
  saved: "Lagret.",
  levels: { A1: "nybegynner", A2: "grunnleggende", B1: "mellomnivå", B2: "høyere mellomnivå", C1: "avansert", C2: "nesten som morsmål" },
  levelIn: (l) => `Nivået ditt i ${l}`,
  hintTable: {
    hint: (n) => `Hint ${n}`,
    of: (n, l) => `Hint ${n}, ${l}`,
    off: "Av",
    reset: (level) => `Bruk standard for ${level}`,
    easy: "Enkel forklaring",
    explanation: "Forklaring",
    synonyms: "Synonymer",
    translation: "Oversettelse",
  },
  glossHint: "Forklaring på norsk",
  summaryMenu: { label: "Sammendrag", of: (l) => `Sammendrag, ${l}`, main: "På norsk", easy: "Enkelt språk", normal: "Vanlig språk" },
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
  cannotRun: "WordRaven kan ikke brukes på denne siden.",
  worksOn: "Det virker på vanlige nettsider (http og https).",
  onFor: "På for",
  offFor: "Av for",
  howTo: "Marker et ord eller uttrykk på siden, og klikk på ?-knappen.",
  willAsk: "Nettleseren spør om WordRaven får lese dette nettstedet. Ingenting sendes før du klikker på ?-knappen.",
  turnOn: "Slå på for dette nettstedet",
  offNow: (site) => `Av for ${site}.`,
  reloadToRemove: "Last siden på nytt for å fjerne ?-knappen.",
  ask: "Få hint om dette (WordRaven)",
  askAbout: (w) => `Få hint om «${w}»`,
  unknownLanguage: "et ukjent språk",
  looksLike: (l) => `Teksten ser ut til å være på ${l}. WordRaven er satt opp for:`,
  listen: "Hør",
  sentence: "Setning",
  stopListening: "Stopp",
  noVoice: (l) => `Denne enheten har ingen stemme for ${l || "dette språket"}. Du kan legge til en i innstillingene, under tekst til tale.`,
  reloadAndRetry: "Kunne ikke lagre dette. Last siden på nytt (F5) og prøv igjen.",
  noPeek: "Kunne ikke lese artikkelen herfra. Du kan fortsatt åpne den.",
  nearLimit: "Du har brukt over 80 % av forbruksgrensen.",
  limitReached: (a, b) => `Forbruksgrensen er nådd (${a} av ${b}). Øk den på hjemmesiden for å fortsette.`,
  accountLimit: "Anthropic-kontoen din er tom for penger eller har nådd forbruksgrensen.",
  noKey: "Ingen API-nøkkel er lagt inn. Legg den inn i innstillingene til WordRaven.",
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
    "Claude declined to summarise this text.": "Claude ville ikke lage et sammendrag av denne teksten.",
    "The reply had no summary. Try again.": "Svaret hadde ikke noe sammendrag. Prøv igjen.",
    "Claude declined to judge this text.": "Claude ville ikke vurdere denne teksten.",
    "The reply had no level. Try again.": "Svaret hadde ikke noe nivå. Prøv igjen.",
    "Claude declined to explain this word.": "Claude ville ikke forklare dette ordet.",
    "The reply had no explanation.": "Svaret hadde ingen forklaring.",
    "This does not look like a verb.": "Dette ser ikke ut som et verb.",
    "WordRaven is turned off for this site. Turn it on with the toolbar button.": "WordRaven er slått av for dette nettstedet. Slå det på med knappen i verktøylinjen.",
    "The extension was updated. Reload this page (F5) and try again.": "Utvidelsen er oppdatert. Last siden på nytt (F5) og prøv igjen.",
    "Sign-in was cancelled.": "Innloggingen ble avbrutt.",
    "Could not start Google sign-in.": "Kunne ikke starte innlogging med Google.",
  },
};

const es: AppText = {
  page: {
    tabHome: "Inicio",
    settings: "Ajustes",
    rewards: "Recompensas de tu cuervo",
    searchTitle: "Buscar una palabra",
    searchButton: "Buscar",
    wordsRead: "Palabras leídas",
    today: "Hoy",
    lastWeek: "7 días",
    inTotal: "En total",
    wordsPerDay: "Palabras leídas por día",
    goalDone: "Meta de lectura cumplida",
    changeGoal: "Cambiar la meta de lectura",
    goalWords: "Palabras que leer al día",
    goalNote: "Es cuánto lees, no cuántas palabras has aprendido. Cuenta todas las palabras de los párrafos que marcas con ✓ y las que marcas como conocidas una a una.",
    name: "Nombre",
    save: "Guardar",
    yourLanguages: "Tus cuervos",
    aboutVocabulary: "Sobre el vocabulario",
    vocabularyNote: "El vocabulario son las palabras que WordRaven ha visto que conoces: las que necesitaron una pista y después supiste sin ayuda, las que marcaste como conocidas y las que leíste en dos artículos, en párrafos marcados. Una palabra para la que vuelves a necesitar una pista sale hasta que la sepas otra vez. Todas las formas de una palabra cuentan como una. Seguramente conoces más.",
    keepLookingUp: "Palabras que consultas a menudo",
    account: "Cuenta y sincronización",
    accountOff: "La sincronización no está configurada en esta versión de WordRaven.",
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
      "WordRaven deja de hacer consultas al llegar al límite. Pon también un tope en tu cuenta de Anthropic: saldo prepago sin recarga automática o un límite de gasto del espacio de trabajo.",
    sites: "Sitios web",
    sitesNote: "WordRaven solo funciona en los sitios que actives. Para añadir uno, ábrelo y haz clic en el botón de WordRaven de la barra de herramientas.",
    flags: "Pistas marcadas",
    flagsNote: "Pistas que has marcado con ⚑. Expórtalas como casos de prueba para comprobar los cambios con errores reales.",
    flagsExport: "Exportar como casos de prueba",
    flagsClear: "Eliminar todas",
    languages: "Idiomas y clave de API",
    mainLanguage: "Tu idioma principal",
    mainLanguageNote: "Las traducciones, la página de inicio y los ajustes están en este idioma. Las palabras ya consultadas conservan la traducción que tienen.",
    learning: "Idiomas que estás aprendiendo: tu nivel y las pistas de cada uno",
    hintsNote: "Las pistas aparecen en este orden cuando consultas una palabra. El resumen es el de un párrafo: en tu idioma principal o en el que estás aprendiendo. Todo depende de tu nivel hasta que lo cambies.",
    apiKey: "Clave de API de Anthropic",
    model: "Modelo",
    limit: "Límite de gasto (USD)",
    keyNote: "La clave se guarda solo en este dispositivo.",
    homePage: "Página de inicio",
    highlight: "Resaltar mis palabras en las páginas",
    newWords: "Línea de puntos bajo las palabras nuevas",
    searchReading: "Buscar mientras leo",
  },
  hi: (name) => (name ? `Hola, ${name}` : "Hola"),
  items: ["un libro", "unas gafas", "una taza de café", "una pajarita", "unos patines", "una toga", "un globo terráqueo", "un birrete", "una pluma para escribir", "una pila de libros", "un perro", "un trono", "un cetro", "una capa real", "una corona"],
  avatarLabel: (items) => `Tu avatar: un cuervo${items ? ` con ${items}` : ""}`,
  vocabularyIs: "Vocabulario:",
  toItem: (left, item) => `${left} para ${item}`,
  orders: {
    title: "Órdenes de verbos",
    note: "Practica un tiempo en el juego de conjugación hasta llenarlo (10). Con cinco verbos así recibes la orden de ese tiempo en tercer grado, con 15 en segundo grado y con 40 en primer grado, si están los diez irregulares más comunes.",
    verbs: (n, of) => (of === null ? n1(n, "verbo", "verbos") : `${n} de ${of} verbos`),
    missing: (verbs) => `Todavía faltan: ${verbs}`,
    grand: (done, of) => `${done} de ${of} órdenes en primer grado`,
    shown: "✓ Título del cuervo",
    choose: "Usar como título",
    medals: (n) => n1(n, "orden de verbos", "órdenes de verbos"),
  },
  wayTo: (n, of) => `${n} de ${of}`,
  surprise: "Una sorpresa",
  allItems: "Tu cuervo lo tiene todo.",
  newItem: (item) => `¡Tu cuervo tiene ${item}!`,
  week: (n, first) => `${n1(n, "consulta", "consultas")} esta semana, ${first} ${first === 1 ? "resuelta" : "resueltas"} con la primera pista.`,
  noWeek: "Todavía no hay consultas esta semana.",
  learnedThisWeek: (n) => `${n1(n, "palabra aprendida", "palabras aprendidas")} esta semana.`,
  searchLabel: (language) => `Una palabra en ${language}`,
  searchNone: (text, language) => `No hay ninguna palabra en ${language} para «${text}».`,
  searchParts: (text) => `«${text}» está formada por estas palabras:`,
  readToday: (n, goal) => (n < goal ? `${n} de ${goal} palabras leídas hoy` : `${n} palabras leídas hoy. ¡Meta de lectura cumplida!`),
  streak: (days, done) =>
    days ? `${n1(days, "día seguido", "días seguidos")}.${done ? "" : " Lee hoy para mantener la racha."}` : "Cumple hoy la meta de lectura para empezar una racha.",
  readOn: (day, n, shown, reached) => `${day}: ${shown} ${n === 1 ? "palabra leída" : "palabras leídas"}${reached ? ", meta de lectura cumplida" : ""}`,
  readLately: (n, shown, days) => `${shown} ${n === 1 ? "palabra leída" : "palabras leídas"} en los últimos ${days} días`,
  words: (n) => (n === 1 ? "palabra" : "palabras"),
  allLanguages: "Todos",
  noWords: "Todavía no hay palabras. Selecciona una en una página que estés leyendo.",
  noLanguages: "Todavía no hay idiomas. Elígelos en Ajustes.",
  noSticky: "Aquí aparecen las palabras que consultas tres veces o más.",
  makeCards: "Crear tarjetas",
  noCards: "Estas palabras todavía no tienen pistas guardadas. Vuelve a consultar alguna en una página.",
  source: { list: "De la lista de palabras incluida en WordRaven. Gratis.", new: "Escrito por Claude ahora, con tu clave de API.", saved: "Escrito por Claude antes y guardado. Gratis.", story: "Escrito para esta historia. Gratis." },
  story: {
    title: "Historias",
    intro: "Historias cortas de tu nivel. Las pistas se escribieron con ellas: tocar una palabra es gratis y no hace falta ninguna clave de API.",
    categories: { history: "Historia", cities: "Ciudades", "famous-people": "Personas famosas", plans: "Planes", dialogue: "Diálogo", "mini-story": "Minihistoria" },
    grammar: "Gramática",
    groups: { present: "Presente", past: "Pasado", future: "Futuro y condicional", words: "Palabras y frases" },
    minutes: (n) => `${n} min`,
    focus: "Gramática",
    example: "Ejemplo",
    highlight: "Resaltar estas formas",
    level: "Nivel",
    showAll: (n) => `Ver las ${n} historias`,
    category: "Categoría",
    any: "Todas",
    none: "No hay historias con estas opciones.",
    photo: "Foto:",
    firstWords: "Primeras palabras",
    sceneHint: "Toca una cosa para ver y oír su nombre.",
    finish: "He terminado esta historia",
    finished: "Terminada",
    undo: "Deshacer",
    sameStory: (level) => `Leer la misma historia en ${level}`,
    newStory: (level) => `Leer otra historia en ${level}`,
    all: "Todas las historias",
    progress: (level, done, all) => `${level}: ${done} de ${all}`,
  },
  tableSource: "Conjugación incluida en WordRaven. Gratis.",
  askClaude: "¿No es esta palabra? Pregunta a Claude",
  noHints: "No hay pistas guardadas para esta palabra. Vuelve a consultarla en una página para guardarlas.",
  showTranslation: "Ver traducción",
  showSynonyms: "Ver sinónimos",
  showExplanation: "Ver la explicación",
  times: (n) => n1(n, "vez", "veces"),
  saved: "Guardado.",
  levels: { A1: "principiante", A2: "elemental", B1: "intermedio", B2: "intermedio alto", C1: "avanzado", C2: "casi nativo" },
  levelIn: (l) => `Tu nivel de ${l}`,
  hintTable: {
    hint: (n) => `Pista ${n}`,
    of: (n, l) => `Pista ${n}, ${l}`,
    off: "Ninguna",
    reset: (level) => `Usar lo habitual en ${level}`,
    easy: "Explicación fácil",
    explanation: "Explicación",
    synonyms: "Sinónimos",
    translation: "Traducción",
  },
  glossHint: "Explicación en español",
  summaryMenu: { label: "Resumen", of: (l) => `Resumen, ${l}`, main: "En español", easy: "Lenguaje sencillo", normal: "Lenguaje normal" },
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
  cannotRun: "WordRaven no puede funcionar en esta página.",
  worksOn: "Funciona en páginas web normales (http y https).",
  onFor: "Activado en",
  offFor: "Desactivado en",
  howTo: "Selecciona una palabra o expresión en la página y haz clic en el botón ?.",
  willAsk: "El navegador te preguntará si WordRaven puede leer este sitio. No se envía nada hasta que haces clic en el botón ?.",
  turnOn: "Activar en este sitio",
  offNow: (site) => `Desactivado en ${site}.`,
  reloadToRemove: "Recarga la página para quitar el botón ?.",
  ask: "Pedir pistas sobre esto (WordRaven)",
  askAbout: (w) => `Pedir pistas sobre «${w}»`,
  unknownLanguage: "un idioma desconocido",
  looksLike: (l) => `Este texto parece estar en ${l}. WordRaven está configurado para:`,
  listen: "Escuchar",
  sentence: "Frase",
  stopListening: "Parar",
  noVoice: (l) => `Este dispositivo no tiene voz para ${l ? `el ${l}` : "este idioma"}. Puedes añadir una en los ajustes, en texto a voz.`,
  reloadAndRetry: "No se ha podido guardar. Recarga la página (F5) e inténtalo de nuevo.",
  noPeek: "No se ha podido leer el artículo desde aquí. Puedes abrirlo igualmente.",
  nearLimit: "Has gastado más del 80 % de tu límite.",
  limitReached: (a, b) => `Has llegado al límite de gasto (${a} de ${b}). Auméntalo en la página de inicio para continuar.`,
  accountLimit: "Tu cuenta de Anthropic no tiene saldo o ha llegado a su límite de gasto.",
  noKey: "No hay ninguna clave de API. Añádela en los ajustes de WordRaven.",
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
    "Claude declined to summarise this text.": "Claude no ha querido resumir este texto.",
    "The reply had no summary. Try again.": "La respuesta no tenía resumen. Inténtalo de nuevo.",
    "Claude declined to judge this text.": "Claude no ha querido valorar este texto.",
    "The reply had no level. Try again.": "La respuesta no tenía nivel. Inténtalo de nuevo.",
    "Claude declined to explain this word.": "Claude no ha querido explicar esta palabra.",
    "The reply had no explanation.": "La respuesta no tenía explicación.",
    "This does not look like a verb.": "Esto no parece un verbo.",
    "WordRaven is turned off for this site. Turn it on with the toolbar button.": "WordRaven está desactivado en este sitio. Actívalo con el botón de la barra de herramientas.",
    "The extension was updated. Reload this page (F5) and try again.": "La extensión se ha actualizado. Recarga la página (F5) e inténtalo de nuevo.",
    "Sign-in was cancelled.": "Se ha cancelado el inicio de sesión.",
    "Could not start Google sign-in.": "No se ha podido iniciar sesión con Google.",
  },
};

const fr: AppText = {
  page: {
    tabHome: "Accueil",
    settings: "Paramètres",
    rewards: "Récompenses de votre corbeau",
    searchTitle: "Chercher un mot",
    searchButton: "Chercher",
    wordsRead: "Mots lus",
    today: "Aujourd'hui",
    lastWeek: "7 jours",
    inTotal: "Au total",
    wordsPerDay: "Mots lus par jour",
    goalDone: "Objectif de lecture atteint",
    changeGoal: "Changer l'objectif de lecture",
    goalWords: "Mots à lire par jour",
    goalNote: "C'est ce que vous lisez, pas le nombre de mots appris. Compte tous les mots des paragraphes que vous cochez avec ✓ et ceux que vous marquez comme connus un par un.",
    name: "Nom",
    save: "Enregistrer",
    yourLanguages: "Vos corbeaux",
    aboutVocabulary: "À propos du vocabulaire",
    vocabularyNote: "Le vocabulaire compte les mots que WordRaven vous a vu connaître : ceux qui ont demandé un indice et que vous avez sus ensuite sans aide, ceux que vous avez marqués comme connus et ceux que vous avez lus dans deux articles, dans des paragraphes cochés. Un mot qui demande de nouveau un indice sort jusqu'à ce que vous le sachiez encore. Toutes les formes d'un mot comptent pour un. Vous en connaissez sans doute davantage.",
    keepLookingUp: "Mots que vous recherchez souvent",
    account: "Compte et synchronisation",
    accountOff: "La synchronisation n'est pas configurée dans cette version de WordRaven.",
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
      "WordRaven arrête les recherches une fois la limite atteinte. Fixez aussi un plafond sur votre compte Anthropic : crédits prépayés sans recharge automatique, ou limite de dépenses de l'espace de travail.",
    sites: "Sites",
    sitesNote: "WordRaven ne fonctionne que sur les sites que vous activez. Pour en ajouter un, ouvrez-le et cliquez sur le bouton WordRaven de la barre d'outils.",
    flags: "Indices signalés",
    flagsNote: "Les indices que vous avez signalés avec ⚑. Exportez-les comme cas de test pour vérifier les changements sur de vraies erreurs.",
    flagsExport: "Exporter comme cas de test",
    flagsClear: "Tout supprimer",
    languages: "Langues et clé API",
    mainLanguage: "Votre langue principale",
    mainLanguageNote: "Les traductions, la page d'accueil et les paramètres sont dans cette langue. Les mots déjà recherchés gardent la traduction qu'ils ont.",
    learning: "Langues que vous apprenez : votre niveau et les indices de chacune",
    hintsNote: "Les indices viennent dans cet ordre quand vous cherchez un mot. Le résumé est celui d'un paragraphe : dans votre langue principale, ou dans celle que vous apprenez. Tout suit votre niveau jusqu'à ce que vous le changiez.",
    apiKey: "Clé API Anthropic",
    model: "Modèle",
    limit: "Limite de dépenses (USD)",
    keyNote: "La clé est conservée uniquement sur cet appareil.",
    homePage: "Page d'accueil",
    highlight: "Surligner mes mots dans les pages",
    newWords: "Pointillés sous les mots nouveaux",
    searchReading: "Rechercher pendant la lecture",
  },
  hi: (name) => (name ? `Bonjour, ${name}` : "Bonjour"),
  items: ["un livre", "des lunettes", "une tasse de café", "un nœud papillon", "des rollers", "une toge", "un globe terrestre", "une toque de diplômé", "une plume pour écrire", "une pile de livres", "un chien", "un trône", "un sceptre", "une cape royale", "une couronne"],
  avatarLabel: (items) => `Votre avatar : un corbeau${items ? ` avec ${items}` : ""}`,
  vocabularyIs: "Vocabulaire :",
  toItem: (left, item) => `encore ${left} pour ${item}`,
  orders: {
    title: "Ordres des verbes",
    note: "Exercez un temps dans le quiz de conjugaison jusqu'à le remplir (10). Cinq verbes donnent l'ordre de ce temps au troisième degré, 15 au deuxième et 40 au premier, si les dix verbes irréguliers les plus courants en font partie.",
    verbs: (n, of) => (of === null ? n1(n, "verbe", "verbes") : `${n} verbes sur ${of}`),
    missing: (verbs) => `Il manque encore : ${verbs}`,
    grand: (done, of) => `${done} ordres sur ${of} au premier degré`,
    shown: "✓ Titre du corbeau",
    choose: "Prendre comme titre",
    medals: (n) => n1(n, "ordre de verbes", "ordres de verbes"),
  },
  wayTo: (n, of) => `${n} sur ${of}`,
  surprise: "Une surprise",
  allItems: "Votre corbeau a tout.",
  newItem: (item) => `Votre corbeau a reçu ${item} !`,
  week: (n, first) => `${n1(n, "recherche", "recherches")} cette semaine, dont ${first} ${first > 1 ? "résolues" : "résolue"} avec le premier indice.`,
  noWeek: "Aucune recherche cette semaine pour l'instant.",
  learnedThisWeek: (n) => `${n1(n, "mot appris", "mots appris")} cette semaine.`,
  searchLabel: (language) => `Un mot en ${language}`,
  searchNone: (text, language) => `Aucun mot en ${language} trouvé pour « ${text} ».`,
  searchParts: (text) => `« ${text} » est composé de ces mots :`,
  readToday: (n, goal) => (n < goal ? `${n} mots lus sur ${goal} aujourd'hui` : `${n} mots lus aujourd'hui. Objectif de lecture atteint !`),
  streak: (days, done) =>
    days ? `${n1(days, "jour", "jours")} de suite.${done ? "" : " Lisez aujourd'hui pour continuer."}` : "Atteignez l'objectif de lecture aujourd'hui pour commencer une série.",
  readOn: (day, n, shown, reached) => `${day} : ${shown} ${n < 2 ? "mot lu" : "mots lus"}${reached ? ", objectif de lecture atteint" : ""}`,
  readLately: (n, shown, days) => `${shown} ${n < 2 ? "mot lu" : "mots lus"} ces ${days} derniers jours`,
  words: (n) => (n < 2 ? "mot" : "mots"),
  allLanguages: "Toutes",
  noWords: "Aucun mot pour l'instant. Sélectionnez-en un dans une page que vous lisez.",
  noLanguages: "Aucune langue pour l'instant. Choisissez-les dans les paramètres.",
  noSticky: "Les mots recherchés trois fois ou plus apparaissent ici.",
  makeCards: "Créer des cartes",
  noCards: "Ces mots n'ont pas encore d'indices enregistrés. Recherchez-en un de nouveau sur une page.",
  source: { list: "De la liste de mots intégrée à WordRaven. Gratuit.", new: "Écrit par Claude à l'instant, avec votre clé API.", saved: "Écrit par Claude auparavant et enregistré. Gratuit.", story: "Écrit pour cette histoire. Gratuit." },
  story: {
    title: "Histoires",
    intro: "De courtes histoires à votre niveau. Les indices ont été écrits avec elles : toucher un mot est gratuit et ne demande aucune clé API.",
    categories: { history: "Histoire", cities: "Villes", "famous-people": "Personnes célèbres", plans: "Projets", dialogue: "Dialogue", "mini-story": "Mini-histoire" },
    grammar: "Grammaire",
    groups: { present: "Présent", past: "Passé", future: "Futur et conditionnel", words: "Mots et expressions" },
    minutes: (n) => `${n} min`,
    focus: "Grammaire",
    example: "Exemple",
    highlight: "Surligner ces formes",
    level: "Niveau",
    showAll: (n) => `Voir les ${n} histoires`,
    category: "Catégorie",
    any: "Toutes",
    none: "Aucune histoire avec ces choix.",
    photo: "Photo :",
    firstWords: "Premiers mots",
    sceneHint: "Touchez une chose pour voir et entendre son nom.",
    finish: "J'ai terminé cette histoire",
    finished: "Terminée",
    undo: "Annuler",
    sameStory: (level) => `Lire la même histoire en ${level}`,
    newStory: (level) => `Lire une autre histoire en ${level}`,
    all: "Toutes les histoires",
    progress: (level, done, all) => `${level} : ${done} sur ${all}`,
  },
  tableSource: "Conjugaison intégrée à WordRaven. Gratuit.",
  askClaude: "Ce n'est pas le bon mot ? Demandez à Claude",
  noHints: "Aucun indice enregistré pour ce mot. Recherchez-le de nouveau sur une page pour les enregistrer.",
  showTranslation: "Voir la traduction",
  showSynonyms: "Voir les synonymes",
  showExplanation: "Voir l'explication",
  times: (n) => `${n} fois`,
  saved: "Enregistré.",
  levels: { A1: "débutant", A2: "élémentaire", B1: "intermédiaire", B2: "intermédiaire avancé", C1: "avancé", C2: "quasi natif" },
  levelIn: (l) => `Votre niveau en ${l}`,
  hintTable: {
    hint: (n) => `Indice ${n}`,
    of: (n, l) => `Indice ${n}, ${l}`,
    off: "Aucun",
    reset: (level) => `Revenir aux réglages du niveau ${level}`,
    easy: "Explication facile",
    explanation: "Explication",
    synonyms: "Synonymes",
    translation: "Traduction",
  },
  glossHint: "Explication en français",
  summaryMenu: { label: "Résumé", of: (l) => `Résumé, ${l}`, main: "En français", easy: "Langage simple", normal: "Langage normal" },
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
  cannotRun: "WordRaven ne peut pas fonctionner sur cette page.",
  worksOn: "Il fonctionne sur les pages web ordinaires (http et https).",
  onFor: "Activé sur",
  offFor: "Désactivé sur",
  howTo: "Sélectionnez un mot ou une expression dans la page, puis cliquez sur le bouton ?.",
  willAsk: "Le navigateur vous demandera si WordRaven peut lire ce site. Rien n'est envoyé avant que vous cliquiez sur le bouton ?.",
  turnOn: "Activer sur ce site",
  offNow: (site) => `Désactivé sur ${site}.`,
  reloadToRemove: "Rechargez la page pour retirer le bouton ?.",
  ask: "Obtenir des indices (WordRaven)",
  askAbout: (w) => `Obtenir des indices pour « ${w} »`,
  unknownLanguage: "une langue inconnue",
  looksLike: (l) => `Langue détectée dans ce texte : ${l}. WordRaven est configuré pour :`,
  listen: "Écouter",
  sentence: "Phrase",
  stopListening: "Arrêter",
  noVoice: (l) => `Cet appareil n'a pas de voix pour ${l ? `la langue « ${l} »` : "cette langue"}. Vous pouvez en ajouter une dans les réglages, à la synthèse vocale.`,
  reloadAndRetry: "Impossible d'enregistrer. Rechargez la page (F5) et réessayez.",
  noPeek: "Impossible de lire l'article d'ici. Vous pouvez quand même l'ouvrir.",
  nearLimit: "Vous avez dépensé plus de 80 % de votre limite.",
  limitReached: (a, b) => `Limite de dépenses atteinte (${a} sur ${b}). Augmentez-la sur la page d'accueil pour continuer.`,
  accountLimit: "Votre compte Anthropic n'a plus de crédits ou a atteint sa limite de dépenses.",
  noKey: "Aucune clé API. Ajoutez-la dans les paramètres de WordRaven.",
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
    "Claude declined to summarise this text.": "Claude a refusé de résumer ce texte.",
    "The reply had no summary. Try again.": "La réponse ne contenait pas de résumé. Réessayez.",
    "Claude declined to judge this text.": "Claude a refusé d'évaluer ce texte.",
    "The reply had no level. Try again.": "La réponse ne contenait pas de niveau. Réessayez.",
    "Claude declined to explain this word.": "Claude a refusé d'expliquer ce mot.",
    "The reply had no explanation.": "La réponse ne contenait pas d'explication.",
    "This does not look like a verb.": "Cela ne ressemble pas à un verbe.",
    "WordRaven is turned off for this site. Turn it on with the toolbar button.": "WordRaven est désactivé sur ce site. Activez-le avec le bouton de la barre d'outils.",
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
