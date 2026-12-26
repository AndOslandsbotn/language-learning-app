# WordRaven

WordRaven is an Android app and a browser extension for reading web pages in
Spanish, French, English, Italian, Swedish, Norwegian (bokmål) and German. Select a word you don't know and get hints in three steps; every lookup is remembered, so the app learns
your vocabulary, kept separately per language. It was called Ainos until version 0.7 (December 2026);
technical names keep that: `app.ainos`, `AinosNative`, `ainos.apk`, `~/.config/ainos-android`.
It is for one user (Andreas) first.

## Hints: the product

One Claude call per lookup returns all hints plus grammar data, as JSON
(`HintResult` in `src/shared/types.ts`). The popup reveals them one at a time.

The hints depend on the reader's level in the language (Andreas decided these steps):

| Level | Hint 1 | Hint 2 | Hint 3 |
|---|---|---|---|
| A1 | Translation | none | none |
| A2 | Easy explanation in the text's language | Translation | none |
| B1 and up | Easy line and explanation in the text's language | Synonyms | Translation |

- **Every explanation is a dictionary definition** (Andreas decided this; `DEFINITION` in `src/hints/levels.ts`): the easy one,
  the one at the reader's level, the one in the main language and those on flashcards. Only how hard the words are goes by the level.
  It is about the dictionary form ("ser", never "sido" or its tense). While reading: one meaning, that of the sentence.
- **Dictionary entry in the word lists** (Andreas decided this; `src/shared/entry.ts`, `src/hints/entry.ts`, `entry` in
  `src/background.ts`, `src/home/word-hints.ts`): every word in a language's list opens to one or two typical
  meanings apart from any sentence, one hint at a time in the order of the settings, translation last; a verb has its conjugation
  below. Haiku writes the entry the first time the word is opened (under $0.001, estimated, not measured), also for words saved
  before 0.42. It is kept in `entries` on one of the word's lookups, by level and main language, and syncs with it. Without a key,
  or when the call fails, the hints saved while reading are shown. Looking there takes no points and is no lookup.
- **Search on the home page** (Andreas asked for this; `src/shared/search.ts`, `src/hints/search.ts`, `src/home/search.ts`, `search`
  in `src/background.ts`): type a word in one of the languages, in any form, and it opens with the same hints, and the
  conjugation if it is a verb. `findWords` looks in the user's own words, the app's word list and its verb tables, free, and shows
  every word the form can belong to (at most three: fue is ser and ir), with a line that says which form it is. Only a word it does
  not find goes to Claude, or one for which the reader presses "Ask Claude". The last 300 answers are kept on the device
  (`searches`), not synced. A search is no lookup: no points, and not added to the word list.
  Its ids start with `find-`: the phone app's web search bar already has the id `search`.
- **Search while reading** (Andreas asked for this): the same search (`searchBox` in `src/home/search.ts`,
  `src/reading-search.ts`) without leaving the article. Off until turned on, per device and not synced
  (`pageSearch`): in the toolbar popup, or in the app's settings. A button and not a bar, which would
  take reading space all the time: in the extension a round one in the corner of the page
  (`src/page-search.ts`), in the app a magnifying glass above the page, which opens the panel. It starts in
  the article's language. The page's own shortcuts don't get the letters typed.
- **Word list in the app** (Andreas decided this; `src/shared/word-list.ts`, `src/shared/dictionary/`): about 3,000 words a language
  with translations into all main languages, written by Claude in a session, so without API cost. One meaning a line,
  `Spanish|French|English|Norwegian|Italian|Swedish|German`, a comma between words that mean the same, a word's main meaning first;
  nouns in all but English end in m, f, n, c (Swedish en), b (same word for both), x (has a feminine: amigo, amiga) or p (plural only). `test/word-list.test.ts` checks the format, and
  that every verb the app can conjugate is there. Plurals, feminines and comparatives are made by rules in `src/shared/word-forms.ts`;
  they are for finding a word, never for teaching. The list gives translations only: Claude writes the explanations, and while
  reading, Claude decides the meaning from the sentence.
- **Line at the top of an article** (Andreas decided this; `src/shared/article.ts`, `src/shared/known-share.ts`, `src/article-bar.ts`):
  how many of its words the user knows, always there and free, and a button that asks Claude for the level (A1 to C2) with a short
  reason in the main language. The words are counted each time they are there, without names and numbers. Known means known by the
  points; one known form of a noun or adjective in the app's list is enough for all its forms, a verb goes form by form. Claude is
  only asked when the button is pressed, gets the first 400 words or so, and always Haiku (about $0.0002, estimated, not measured).
  The level is kept under the article's fingerprint (`levels`, last 500 on a device) and syncs with its short reason (Andreas
  asked for this; kind `level`, no address or text), so it is paid once for all devices. The counting is in the
  background: the word list is too big for the script in every page.
- **Difficulty from the headline** (Andreas asked for this; `src/headlines.ts`, `src/peek.ts`, `src/page-peek.ts`): the same
  line without opening the article. The mouse rests half a second on a headline (extension), or a finger is held on it (app); a
  small mark stays beside it ("78 % B1"). Only the headline pointed at is fetched, never the whole front page: each look is a
  visit to the newspaper, and may count as an article read. The page's script fetches it, so the newspaper sees its own reader;
  another part of the site (sport.lefigaro.fr) is fetched by the background, or by `fetchPage` in `MainActivity.java`, which never
  leaves the site, so no cookie reaches another. The text stays in memory; the counts are kept on the device under the article's
  fingerprint (`peeks`, last 500), not synced: a headline whose level was checked on another device shows only "B1". Newspapers that refuse (El País and Le Monde did in an automated browser) get a line that says so.
  Follows the switches for marked words; no switch of its own.
- **Where a text comes from** (Andreas decided this): every hint says whether it is from the app's list, written by Claude now with
  the reader's key, or saved from before (`Source` in `types.ts`, `source` in the replies and in `app-text.ts`).
- **Explanation in the text's language:** no other language, no form of the word itself, and no grammar talk.
- **Table in the settings** (Andreas decided this): per language a menu each for hint 1, 2 and 3: easy explanation, explanation,
  synonyms, explanation in the main language, translation, or off. The rows above are the defaults, and follow the level until the
  user changes something. There are no gaps: hints move up when one is turned off, and one always stays. `hints` in the language's
  profile is the list, read with `hintPlan` (`src/shared/hint-plan.ts`). An easy explanation is written for A2, also for a
  reader above it; A1 and A2 have only the easy one. Flashcards don't follow the table.
- **Points:** an explanation costs 2 and synonyms 4. A translation costs by the level, whatever was chosen: 2 at A1, where nobody
  can do without it, 4 at A2, 6 from B1. No hint costs more than the translation at that level (`hintDepth`).
- **Explanation in the main language** (`gloss`): comes with a lookup at A1, for the flashcards; in a lookup it shows only when chosen in the table. Never the
  translation: Claude is told so, and `hideAnswer` (`src/shared/quiz.ts`) blanks a translation it uses anyway.
- **Translation:** into the user's main language, the one that fits *this* sentence.
- `hintsOf` (`src/shared/cards.ts`) makes the steps from a lookup, for the popup, the home page and the cards alike.
- Also returned, and shown at once under the word: the dictionary form (lemma), the part
  of speech, the gender of nouns and, for verbs, the form seen as a code from the
  language's table plus person and number. The app turns codes into full names in that
  language ("Indicativo pretérito perfecto simple", "Conditionnel présent") from the
  tables in `src/shared/languages.ts`; Claude never writes those names itself.

The meaning must fit the sentence, not just be the most common meaning.

## Decisions

- **MVP:** a desktop browser extension for webpages, first in Spanish, French and English. It should run
  on Chrome and Firefox from one codebase (Manifest V3).
- **Android app first** (decided 2026-12-22): Andreas reads only on the phone, a Samsung. Plain
  Android (Java, no Gradle or AndroidX), not Expo or React Native: their web view never shows a
  second window, and Google login at El País needs one (`onCreateWindow`). Order: hints while
  reading (built), login and sync (built), a home page of its own (built), marked words (built).
- **How the app works** (`android/`, `src/app/`): two web views. One shows the page being read
  and gets only `reader.ts`, which reports the page's text and the word tapped; it never has
  the user's words, settings or key. The other is WordRaven's own page (`app.html`, made from `static/home.html`): the
  hint panel, home page and `background.ts`, on a small stand-in for the extension API
  (`shim.ts`). Treat everything from a page as untrusted (`src/shared/tap.ts`). Nothing is
  sent until the button in the panel is pressed. The script is not added to Google's login page.
- **Signing in to WordRaven in the app** opens the phone's own browser (Google refuses web views) and
  comes back to `app.ainos://signed-in`, which must be allowed in Supabase, through
  `SignedInActivity`. Android may close the app meanwhile, so `onSignedIn` in `app.ts` can finish a
  sign-in after a fresh start. The app syncs at the start, when it comes back in front, when it is
  left with unsent changes, soon after a change and every 15 minutes.
- **The app's home page** (`src/app/start.ts`, added to `home.html` around what `home.ts` draws):
  the ravens, search bar, "Continue reading" and newspapers; a menu at the bottom with Home,
  Flashcards (also the words looked up often) and Settings (also the name). Newspapers are
  the sites in the lookups, the latest first (`src/shared/papers.ts`); holding one removes it, on
  this phone only. The address of the page last read (`lastPage`) stays on the phone; its title is
  not kept. A bar with the raven's face and the name stays at the top of all WordRaven's own pages and leads home. While reading, the raven with "Home" is at the top left, and the site's name at the right.
- **Marked words in the app** (`src/app/marks.ts`, `src/shared/page-marks.ts`): WordRaven's own page
  looks for the user's words in the text the page sent, and answers with numbers only: positions
  and colours. The text is kept in memory for the last four pages, never saved. As in the
  extension, a page can find out which of the words on it are marked, also words it hides there
  to test. Two switches in the settings, per phone (`marks`): own words (on) and new words (off).
  Tapping a marked word also offers "I know it"; its hints come from the last lookup for free
  when they fit the user's level and main language (`again`, recorded as a lookup), with a button
  for new hints.
- **The same raven everywhere** (Andreas decided this): the logo and the avatar are the same bird, so people
  remember it. The logo (`android/res/drawable/ic_logo.xml`) is the raven with a red graduation hat, large, in front of a
  black W, which is also its wings; beside "Home" and beside the name only the face (`ic_raven.xml`, `faceSvg` in `avatar.ts`; Andreas decided this). Beak and glasses
  never have the same colour: that looked like a monkey. The avatar starts without clothes and earns them.
  The extension's icons (`static/icons/`) are pictures of the same drawings: the
  face alone at 16 and 32 pixels, where the W can't be read. A changed logo must be changed in all these places.
- **App data** is in files in the app's private storage, one per storage key. The signing key is
  in `~/.config/ainos-android`, never in the repository.
- **Languages:** everything that differs per language lives in `src/shared/languages.ts`:
  verb form tables, part-of-speech and gender names, the popup and home page text, and
  prompt notes. Adding a language means adding an entry there and test sentences.
- **Italian, Swedish, Norwegian and German** (Andreas asked for them, December 2026; only as languages to learn, except Norwegian, which was a
  main language already): each has its texts and prompt notes in `src/shared/langs/`, its verbs as rules with lists of the irregular ones in
  `src/shared/verbs/`, and its plurals and endings in `src/shared/inflect/`. All of it, and their columns in the word list, was written
  by Claude in a session without API cost, and no native speaker has checked it. They are off until turned on in the settings
  (`FIRST_LANGUAGES`). Swedish and Norwegian verbs have one form for all persons; `src/shared/seen-nordic.ts` reads the tense from the
  words before the verb. Words written together (skolbuss, Schulbus) are split into parts the list knows (`src/shared/compounds.ts`), for
  the search and for the count of known words; in the marks on a page they are still one word. Norwegian pages may say no, nb or nn, and
  short texts are often taken for Danish (`baseCode`, `chooseLanguage`).
- **German is the hardest one for the app.** Split verbs: "ruft ... an" is found by looking for the prefix at the end of the same
  clause (`src/shared/seen-de.ts`), so the sentence goes along with the `verbs` message; it stays on the device. The marks on a page know only the
  form that was looked up: "ruft" of anrufen is also marked where it belongs to rufen. Names: every noun has a capital, so names are
  recognised by a list of common ones, by a title before them (Herr, Frau) and by two capitals in a row without an article
  (`learnGerman` in `src/shared/match.ts`); rare surnames alone are counted as words. A subjunctive that looks like the indicative is not named.
  In the verb quiz a missing umlaut is wrong (fahrt, fährt are two forms), but ae, oe, ue and ss count as nearly right.
- **Main language** (`native` in the settings, synced): English, Norwegian (bokmål), Spanish or
  French. Translations, the user's own page, settings, toolbar popup and messages are in it:
  every text is in `src/shared/app-text.ts`, one table per language, and HTML elements name
  theirs with `data-t`. It can't be learned at the same time (`learningCodes`), but its
  level is kept. A new install follows the browser's language; older installs stay English.
  A lookup saves the language of its translation (`native`, English when missing), so old
  words keep the translation they have, with the right label.
- **Texts for beginners** (Andreas decided this, after feedback from a beginner): at A1 and A2 WordRaven's own texts
  about a language (its page, flashcards, hint labels, buttons in articles, kinds of words) are in the main language, from B1 in
  the language itself. Each language goes by its own level. Always read these texts with `uiOf(code)` in
  `languages.ts`, and mark them with `textCode(code)`; `getSettings` keeps them in step. The names of the
  tenses stay in the language learned, and hints go by the table above.
- **English:** no gender. Irregular verbs are a list in `src/shared/verbs/en.ts`, all others
  follow the rules there, so almost no English verb costs a call. Adjectives
  are also found as comparatives.
- **Language detection:** when **?** is clicked, the browser's own detector
  (`i18n.detectLanguage`) reads the paragraph, with the page's `lang` attribute as
  fallback (`chooseLanguage`). Text in a language the user is not learning is not sent;
  the popup offers to treat it as one of their languages instead.
- **The user's own page** (`#home`, in the main language) opens first: greeting, daily goal, "Look up a word",
  a card per language with its raven (`src/home/ravens.ts`, the language used last first) and the words looked up
  three times or more.
- **One raven per language** (`src/shared/avatar.ts`; Andreas decided this, so that a new language is a new start): always
  the same bird, with its own items for the **whole vocabulary** of its language, not only words learned with
  WordRaven. 15 items (`ITEMS`), from a book at 25 words to a crown at 3,000, with steps that hardly grow, since new
  words get rarer. An item is lost only 20% below its number (`ravens` in storage, on this device only). The raven is at the
  top of its language's page, small, with its title, the vocabulary size, the way to the next item and very small medals.
  A tap opens the raven's own page (`#es/raven`): all 15 items, with "?" for later ones, which it never names,
  and all orders (Andreas decided both), with a Close button that stays in view: the way back was not found without it. A new item is celebrated with the raven (`earning` in `background.ts`,
  `src/shared/item-party.ts`, `src/party.ts`) after a check mark, "I know it" or a flashcard: once per item and device,
  not for what sync brought.
- **Verb orders** (`src/shared/orders.ts`; Andreas's idea): knowing a tense (10 points in the quiz) of 5, 15 or 40 verbs gives
  its order in the third, second or first degree; the first also takes the ten most common irregular verbs. Compound tenses share
  one order, since the participle gives all of them at once. Names are in the language learned. The medal's ribbon is the mood, its symbol the tense, its
  metal and dots the degree. All orders of a mood in the first degree give a grand title. The best one is the raven's title until the
  user chooses another (`title` in the language's settings, synced). Medals are only for verbs, so no item of the raven is one. The end of
  the quiz shows a medal just earned.
- **The user's name** is part of the synced
  settings (`profile`), and is changed at the top of the settings.
- **Saved hints:** every lookup keeps its hints (`explanation`, `gloss`, `synonyms`,
  `translation`), so the home page shows them again for free. The words that don't stick are listed per language on the app's Flashcards page
  only (Andreas took them off the front page to keep it short); a word opens to its hints one at a time (not recorded).
- **Flashcards** (`src/shared/cards.ts`, `src/home/cards.ts`): "Make flashcards" makes a deck
  of the words that don't stick (in the app), or of all words being learned on its own page:
  one card per item not known yet, at most 20 a round, the weakest first. The results are
  saved as lookup records with `card: true`, not counted as lookups.
- **Cards are multiple choice** (`src/shared/quiz.ts`), easier the fewer points a word has (Andreas chose
  the steps): below 0 its synonyms, from 0 a sentence with a gap, both with four words to choose
  from; from 3 the word, with three explanations. Without a synonym or sentence the card shows the explanation
  and asks for the word. Wrong choices are of the same type if possible, never a synonym, plus "I don't
  know". Three days of right answers make a new word known; wrong takes points like hint 2. With fewer than three options the card
  shows the word's own hints one at a time.
- **Cards at A1** (Andreas decided this) are always the word with three explanations in the main language. A lookup made at
  A1 has one (`gloss`); for other words Claude writes them, one call a round, saved in `cardTexts` under
  `gloss-<language>` (`glossKey`). A card waits for that call if its word has none yet; if the call fails, it shows the old kind.
- **Card texts** (`cardTexts`, `src/hints/card-texts.ts`): an explanation, up to two easy synonyms and a sentence, written by
  Haiku one level below the user's (`cardLevel`), once per word and level. Starting a round makes one
  call for all its words without them (estimated $0.002 for 20 words, not measured); the cards still to come use
  them, the first ones use the saved hints. The sentence is Claude's own, never from a page. Replies containing the word are
  dropped. "Pista mala" on a card stops a text (`badPistas`), lists it with the flagged hints, and the word gets new texts.
  `morePistas` are explanations from before 0.19, used until a word has card texts.
- **A1 is for the first weeks of a course** (`src/hints/levels.ts`; Andreas found the old A1 too hard): sentences of at most six words,
  examples instead of definitions. They write the easy line from B1 and the card texts at A2. Examples in a prompt are in
  the language being learned (`examples` in `languages.ts`): after English ones Claude wrote all A1 card texts in English (0.19).
  English card texts are refused (`inEnglish`), and saved ones replaced.
- **Page text is not stored** with a lookup, not even the sentence (Andreas decided this, for
  copyright): it goes to Claude for the hints and is then forgotten. The hint cache is keyed by
  a fingerprint (`hintKey`). Only a flag (⚑) keeps its sentence, and never the paragraph,
  page title or heading (`keptRequest`).
- **Extension ID:** fixed by `key` in the manifest (`kfelfgnmffjbhjiknljdinkdmjedmham`), so
  the Google sign-in address is the same on every computer. Don't change it: Chrome would
  treat WordRaven as a new extension with empty storage.
- **Home page:** a flag button per language. Each language's page is written entirely
  in that language. Below the raven, three buttons show one part at a time (`drawParts` in `src/home/home.ts`; Andreas found the
  page overwhelming): reading (the stories), practice (flashcards, words, conjugation) and progress (vocabulary, this week). The part
  opened last comes back (`langParts` in storage, on this device only); a language without stories has no reading part.
  Practice has the words being learned and (closed) the words learned, both
  grouped by type (`groupWords`), each group closed until opened. A verb opens to its forms and full conjugation, with the
  forms met marked, green once known. That is free: the page asks with `freeOnly`, and a
  verb that would need Claude gets a button that says what it costs. Settings (spending,
  sites, languages and levels, API key) are shared and in the main language. Each language has its
  own CEFR level.
- **Level:** the user chooses it per language, at the top of the language's page or in
  settings; WordRaven never estimates or changes it (Andreas decided this). It decides how
  explanations and synonyms are written: `src/hints/levels.ts` has the rules per level, and a
  prompt gets only those of the reader's level. An explanation is saved with its level
  (`level`, `pistaLevels`); once there is one for the current level, those of other levels
  are not shown. Older ones have no level and count as another level.
- **Easy line** (Andreas decided this): from B1 up hint 1 starts with one more explanation, written by the A1
  rules, to nudge the reader towards the right kind of meaning; the explanation at their own level follows it. Same
  call to Claude (about 8% more, estimated), still one hint for the points. Claude writes it after hint 1, so that
  hint 1 keeps its depth. Left out when it gives the word away or is in English (`toHintResult`). Saved as `easy`
  on the lookup; older lookups have none, and flashcards don't show it.
- **Claude access:** an Anthropic API key, entered in the extension's settings.
  Providers sit behind `HintProvider` (`src/hints/provider.ts`) so they can be swapped.
- **Model:** Haiku 5.5 by default, at low effort: about 1.2 s and $0.0004 a lookup, 19-20 of
  24 test sentences right. Sonnet 5.5 can be picked in settings: about 2.6 s and $0.007,
  23 of 24 right; it is clearly better at the grammar of compound tenses.
- **Conjugation:** a button under a verb's grammar line shows the tense seen in all
  persons, then every tense with a tab per mood. Tables hold only the simple forms;
  `src/shared/conjugate.ts` builds the compound tenses from haber/avoir/être and the
  participle. The English subjunctive is built there too, from the infinitive and the past.
  About 100 common verbs per language are built in (`src/shared/verbs/`,
  written by `scripts/verbs-by-hand.ts` at no cost), and 236 more irregular Spanish and French
  ones are made from patterns or a similar verb (`verbs/more.ts`). Other regular verbs are conjugated
  by the rules in `src/shared/rules.ts`, for free, if the result contains the form the
  user met (`hasSeenForm`). Only other irregular verbs get one Sonnet call (about $0.006),
  saved in storage for good. Sonnet made mistakes in regular tables, so rules come first.
- **Conjugation without hints:** a button beside the hint button, for a single word that is a form
  of a verb the app knows (`src/shared/find-verb.ts`). Always free: it never calls Claude, and it
  is not recorded as a lookup. A form of several verbs (fue: ir, ser) shows a button for each. Only
  verbs with a table, listed in `REGULAR_VERBS` or looked up before count: by the rules alone,
  any noun could be a form of a verb that does not exist.
- **Conjugation quiz** (`src/shared/drill.ts`, `src/drill-view.ts`; Andreas decided the rules): Q beside ? and ✓ on a
  verb. First the tense and person of the form met (no points), then the six forms are put in
  place, or written. Each tense has 0 to 10 points, apart from the word's: placed without a mistake gives 5, once a
  day, written gives 10, and mistakes take nothing. A compound tense is known when both its parts are: haber (or
  avoir, être) in its tense, shared by all verbs, and the verb's participle. 14 Spanish, 12 French and 19 English tenses count, and 11 German ones, where the future and würde go by werden and the infinitive;
  those hardly ever met (`RARE`) don't. Free: it uses the tables on the device. Saved as synced `drill` records, one per
  verb, which only add up. Shown as a wheel with a segment per tense, as ✓ and totals in the conjugation tables,
  and as a grid of verbs and tenses on the language's page (`src/home/conjugation.ts`; on a phone
  "All" with small squares under each verb, or one mood at a time with squares to press; Andreas decided this).
- **The quiz in English:** persons with the same form share a place ("I/you/we/they": go). A compound tense is its auxiliary
  ("will have been", saved under have, be, will or would and shared by all verbs) and the verb's form after it (going). The
  form alone says little about the tense, so `src/shared/seen-en.ts` reads the words before it; without a tense there ("to
  go", "was built") the quiz starts with the forms. Modal verbs (can, must) have no quiz.
- **Stored data** has a version (`migrateStorage` in `src/shared/storage.ts`). Version 2
  dropped the version 1 test lookups. Version 3 keeps spending as separate records, so
  the totals of several devices add up. Version 4 copies hints 1 and 2 into older lookups;
  versions 5 and 6 delete stored page text; version 7 sends the levels of articles and fetches everything once more.
- **Sync (Supabase):** sign in with Google on the home page (Supabase OAuth with PKCE,
  opened with `identity.launchWebAuthFlow`; the extension's redirect URL must be allowed in
  Supabase), and lookups, flags,
  saved verb tables, spending and settings sync between devices. Each device keeps working
  from its own storage and syncs in the background (every 15 minutes, and soon after a
  change). One table, `records`, with row-level security (`supabase/schema.sql`). Every
  write marks its record as changed (`markDirty`); the merge rules are in
  `src/shared/sync.ts`: records never overwrite each other, hint depth only goes up,
  settings: last change wins. Sync runs only in the background (`src/sync/client.ts`).
  The project URL and publishable key are in `src/shared/config.ts` (public by design;
  never the secret key).
- **Each user brings their own Anthropic key.** The API key never syncs and is never
  stored on the server; the backend is for accounts and sync, never for paying for other
  users' lookups. A paid hosted hint service may come later, as another `HintProvider`.
- **Store the dictionary form** with the form seen. **Record verb details on every verb
  lookup**: they cannot be added back later.
- **Points per word** (`src/shared/strength.ts`; Andreas chose these numbers): -3 to 10, always worked out
  from the raw records, never stored, so the rules can change. A noun or adjective is one
  item in all its forms; a verb form, phrase or other word is one item per exact form. A checked
  paragraph gives its words +5, once per article however many of its paragraphs they are in (`POINTS_PER_ARTICLE`). So a
  word is known after two articles, or three when it needed a hint, on one scale from 0 to 10 for all words. Hints take 2, 4 or 6 for the deepest one that day, and on
  such a day reading gives nothing. A flashcard gives +5, or -4 when wrong, once a day.
  "I know it" makes a word known at once, and so does marking one that was never looked up. Known with 10 points and only then:
  any hint or wrong flashcard later takes a word out of the vocabulary until it has 10 again (Andreas decided this).
- **Old words come back** (`CHECKS` in `src/shared/strength.ts`; Andreas chose this): a known word that once needed a hint is due for a
  flashcard 30 days after it was last met, then after 90 and 365 days, and then never again. Meeting it in a checked paragraph
  without a hint counts as a right answer, so regular readers get few. At most 5 of the 20 cards in a round (`OLD_MAX`), only in a
  round without a filter and never in the round of words that don't stick. After a wrong answer
  the word is being learned again, with 6 points, until a right answer on another day. Worked
  out from the records like the points: nothing stored or synced.
- **Checked paragraphs** (`src/check-mark.ts`, `src/checks.ts`, `src/app/marks.ts`, `src/shared/reading.ts`): every paragraph of an
  article ends with a ✓, "read and understood"; at the end of the article one button checks all that are left.
  The words in it that were not looked up in that article get points, names and numbers left out. A word
  never looked up is known from 10 points too. Shown
  while either kind of mark is on. A checked paragraph loses its dotted lines but keeps the orange marks
  (Andreas decided this). Free: no call to Claude. Two kinds of synced records: `read`, the
  words of one day on one device with the number of articles they were in, in alphabetical order (records without
  `articles` are older and counted paragraphs, see `articlesIn`), so devices add up; and `article`,
  fingerprints of the address and of the paragraphs checked, so nothing counts twice. Never the
  address or text. The database must allow both kinds (run `supabase/schema.sql` again).
  Roughly 1-3 MB a year at a few articles a day; browsers give an extension 10 MB.
- **Summary of a paragraph** (`src/shared/summary.ts`, `src/hints/summary.ts`, `summary` in `src/background.ts`): a button beside
  the ✓ shows the main point under the paragraph, in at most two sentences. Main language at A1 and A2, simple language of the
  text at B1 (written as for A2), ordinary language from B2; the "Summary" column in the settings changes that per language
  (`summary` in the profile). Andreas decided these. Only when pressed, with the model from the settings: about $0.0002 with Haiku
  (estimated, not measured). Never touches the points. Short paragraphs (under 50 words) are summarised together, up to about
  80 words or the next heading (`summaryBlocks`; Andreas decided this, since the BBC has one sentence in each): the button
  comes after the last one, and a line shows which ones an open summary is about. No button under 20 words. The last 300 are kept on the device
  under a fingerprint of the text, so opening one again is free; not synced. The box is in the closed shadow root of the
  buttons, and in the app a page gets at most 100, since a page could pretend that its button was pressed.
- **Daily goal** (`goalProgress` and `addCount` in `reading.ts`, `src/party.ts`, `drawGoal` in `src/home/home.ts`): words to
  read a day, 50 by default (`settings.goal`, synced). Counts every word in the checked paragraphs, names and
  repeated words too, in all languages and on all devices together; taking a check back takes them off. A word
  marked as known by itself, or in a selection, counts as one, once per paragraph (`countMarked` in `storage.ts`);
  the `article` record keeps a fingerprint of it with its paragraph's (`marked`), so checking that paragraph later
  adds only the rest (`wordsAdded`). Andreas decided both. Each
  `read` record keeps its `count` and the `goal` of that day, so a new goal doesn't change earlier days. The
  streak stands until a whole day is missed. Reaching the goal shows fireworks on the page, once a day per
  device (`cheered`), without movement when the user's system asks for that. One goal and one streak for all
  languages (Andreas decided this), but what was read is shown per language: in the bar, a table
  (`readPerLanguage`) and "Words read per day" (every text about the goal says "read": a tester took 600 words read for words learned), a bar per day (`latestDays`, `src/home/days.ts`) with a dot over days that
  reached their own goal. Each language has one fixed `colour` in `languages.ts`. The vocabulary size stands on each
  language's card. All forms of a word count as one (casa and casas, voy and fui; `src/shared/lemmas.ts`, from the word list and the
  verb tables). These are too big for the pages, so the background counts (message `vocabulary`).
  The language's own page also shows the way to the raven's next item, and three numbers, each a part of the one before
  (`vocabularyParts`; Andreas chose them): words read (the different words in checked paragraphs, marked as known or looked up),
  words known (10 points: the vocabulary size, also for the raven) and learned with WordRaven (known, but needed a hint once).
  An ⓘ explains them. The graph (`src/home/growth.ts`, `vocabularyGrowth` in `src/shared/vocabulary.ts`) shows them as filled
  areas inside each other, in three shades of the language's colour (`SHADES`); Andreas wants to keep that style. It is replayed
  from the dated records, so nothing extra is saved.
- **Reading aloud** (`src/speak.ts`, `src/shared/speech.ts`; on the phone `say` in `MainActivity.java`): loudspeakers for a
  word, its sentence, a selection and each paragraph (beside its ✓), in the word list and on flashcards. Uses the
  voices the browser or phone already has: free, no key, no call to Claude. A voice on the device itself is chosen
  first; when a browser only has online ones for a language, the text goes to the browser's maker to be spoken.
  Each tense in a conjugation table has one too (Andreas asked for this): its forms one by one with a pause (`PAUSE_MS`), with
  one pronoun each (`spokenForm`), and the line spoken lights up.
  Spoken sentence by sentence, since some browsers go silent in long texts. The app never listens (Andreas decided this).
- **Filter of the word list** (`drawFilter` in `src/home/home.ts`): the words being learned by points, in the
  same four steps as the marks (`STEPS`). Its flashcards button takes only the words shown. Remembered per
  language, on this device only (`wordFilter`).
- **Highlights** (`src/highlight.ts`): on the sites turned on, words from the vocabulary are
  marked, fainter in four steps as their points go up; known words are not marked. Verbs only in the form
  looked up; nouns and adjectives also in plural and the other gender (`src/shared/forms.ts`,
  by rule). Capitals are ignored, accents count. Matching is local and free. Resting the
  mouse on a mark shows ✓ (I know it) and ? (hints). ✓ saves a lookup record with
  `hintsShown: 0`, which makes the word known, and shows the saved translation with a way
  back ("Oops", recorded as hint 3). Turned off in the toolbar popup, per device.
- **New words** (`findWords` with `names`): every other word in the text gets a dotted
  line that gets fainter after the first article read, free and local, with its own switch in the toolbar popup. Names, acronyms, numbers,
  addresses, one-letter words, menus and side columns are left out.
- **Marking many words as known:** ✓ on one new word, a selection longer than a lookup
  ("I know these N words"). Never touches words being learned. One `KnownBatch` record per click, so
  "Undo" deletes the record. These words are *assumed* known: they are stored as written
  (the free dictionary form is only looked up when counting), and a word looked up later is simply being learned again.
- **Sites:** the extension has no access to web pages by default. The user turns a site
  on from the toolbar popup, which requests that site as an optional host permission;
  the background registers the content script for the granted sites only
  (`src/shared/sites.ts`, `syncContentScripts`) and refuses lookups from other pages.
- **Lookups start on a click:** selecting text shows a small **?** button; nothing is
  sent until it is clicked.
- **Phrases:** a selection of up to 8 words is looked up as a phrase. A fixed expression
  is stored under its dictionary form (echamos de menos -> echar de menos) with part of
  speech `phrase`, and keeps the verb details of the form seen. A single word is always
  stored as itself, even inside an idiom.
- **Graded stories** (`stories/`, eight stories, thirty texts each in Spanish and French): short texts for readers who find
  the news too hard. One folder per story: `story.json`, a text per level (`a1.json`) with one grammar focus, and
  its word hints (`a1-words.json`: "tener verb ind_present 3s | has | har | a", in the order en, nb, fr;
  "de @ de piedra" is the word inside that phrase). `words.json` has what is the same for a word in every text
  (level, easy definition, synonyms), `grammar.json` the explanations, each in one of four groups (present, past, future and conditional, words
  and phrases): only these are in the page's filter, since a choice per text confuses beginners (Andreas decided this). Everything is written by hand, with no API
  call, so a tapped word is free and needs no API key; a phrase without a hint goes to Claude as usual.
  `npm run check-stories` checks length, tenses, hints, sources and licences (also in the tests), with its own rules per language. Word keys
  in French have a straight apostrophe, the texts a curly one. The limits are
  Andreas's: never loosen one to make a text pass. Facts need sources, photos a licence that allows commercial
  use and changes. A new text is read by a separate reviewer for language, level and facts before it gets the
  status `checked`; **only Andreas sets `approved`**. A `draft` is not built in.
  Levels: A1, A2 and B1 are for every story; A0 only for market, cafe, new-apartment and big-trip; B2 only for
  sagrada-familia and ramon-y-cajal in Spanish, notre-dame and marie-curie in French. A new language gets the five everyday stories
  rewritten, not translated, and three factual ones of its own (Andreas agreed to this). The page shows the levels a story has.
  **A0** is a drawing of its own (`scene` in `a0.json`, `scene-1.svg`) whose things can be tapped to see and hear
  their names, and four to six tiny sentences that must be true of the drawing. Its limits in `story-check.ts` are
  our suggestion, the other levels' are Andreas's. A tap area must be 44 px on a narrow phone.
  Drawings are our own SVGs (`own: true`, no credit; eight colours, objects and not people, named groups).
  The list shows unfinished stories at the reader's level first, four at a time; a card opens the unfinished text
  nearest to the reader's level.
  A story has the address `https://stories.wordraven.invalid/<language>/<id>/<level>.html` everywhere, so progress
  syncs: the app serves it from its assets, the extension from `dist/stories/`. "Finished" checks the paragraphs
  that are left and sets `finished` on the article's record; no change in the database.
- **Not in the MVP:** PDFs, iPhone, level estimation, the verb page (next
  after the MVP).

## Spending cap ($10)

- The hard cap is on the Anthropic account: prepaid credits with auto-reload off,
  and/or a workspace spend limit.
- The extension also guards spending (`src/shared/budget.ts`). Before each call it
  reserves the worst case (estimated input plus the full `max_tokens` of output) and
  refuses the call if the reservation would cross the limit (default $10, set on the
  home page). After the call it records the real cost from `usage`.
- Every provider must report `usage`, set `model` and `maxOutputTokens`, and send
  `max_tokens` equal to `maxOutputTokens`. Prices are in `PRICES`; an unknown model
  throws rather than counting as free.
- Map the API's 429 `enforced_spend_limit_reached` and out-of-credit errors to the
  `account_limit` reply, so the popup explains it.
- Never put the API key in the repository. **The repository is public.**
- **Claude never spends Andreas's API key.** Test runs (`try-hints`, `try-cards`, `make-verbs`) and any
  call that uses the key are run by Andreas only. Prepare the command and its estimated
  cost, and leave the run to him.

## Layout

```
static/            manifest.json, home.html, home.css (copied into dist/)
src/background.ts  messages, provider choice, spending guard, storage writes
src/content.ts     selection -> popup with step-by-step hints (closed shadow DOM)
src/hint-view.ts   the hints step by step, grammar and flag form: for the popup and the app's panel
src/headlines.ts   finds headlines, reads the article behind one, draws the marks; peek.ts the counting, page-peek.ts the extension's box
src/reading-search.ts  the search while reading, for the page (page-search.ts) and the app's panel
src/page-text.ts   the text, the article and its paragraphs on a page
src/speak.ts       reads aloud, and the loudspeaker button
src/check-mark.ts  the check mark and the loudspeaker at the end of a paragraph; checks.ts uses it in the extension
src/party.ts       the fireworks for the daily goal and for a new item of the raven
src/context.ts     the sentence, paragraph and heading around a word on a page
src/stories.ts     the stories' files; story-page.ts what is around a story's text; story.ts the extension's page
stories/           the graded stories (scripts/stories.mjs builds them, scripts/story-check.ts checks them)
src/app/           the app's own page (app.ts), its home page (start.ts), marked words
                   (marks.ts), extension API stand-in (shim.ts), what Android
                   offers (native.ts), the script in pages being read (reader.ts)
android/           the Android side (MainActivity.java), icons, app.css, build.sh
src/home/home.ts   home page: spending, weekly totals, word list, sites, account, settings
src/home/stories.ts  the stories on a language's page
src/home/cards.ts  the flashcard dialog; conjugation.ts the grid and dialog of the conjugation quiz; dom.ts has the page's small helpers
src/popup/         toolbar popup: turn WordRaven on or off for the current site
src/hints/         HintProvider interface; prompt.ts (prompt, schema, reply check);
                   levels.ts (how to write for each CEFR level);
                   claude.ts (the Claude provider); card-texts.ts (flashcards)
src/shared/        types, budget, storage, word list, text helpers, ext shim,
                   languages (per-language tables), conjugate.ts, rules.ts (regular
                   verbs), verbs/ (built-in tables), sync.ts (merge rules), config.ts,
                   avatar.ts (the raven's drawings), orders.ts (verb orders and medals), strength.ts (points), reading.ts (checked paragraphs),
                   forms.ts and match.ts (finding the user's words in text)
                   app-text.ts (shared pages and messages in each main language)
src/sync/          client.ts: sign-in and sync with Supabase (background only)
supabase/          schema.sql: the database table, access rules and account deletion
src/conjugation-view.ts  draws conjugation tables, for the popup and the language pages
src/drill-view.ts  the conjugation quiz and the wheel, for the popup, the app's panel and the language pages
src/highlight.ts   marks the user's words on the page (CSS Custom Highlight API)
test/              unit tests (node:test, run on the .ts files directly)
test/hints/        sentences for trying the prompt (scripts/try-hints.ts)
```

`dist/` is the folder you load into the browser. It is built, never committed.

## Commands

```bash
npm install
npm run check      # typecheck + tests + build
npm run build      # bundle into dist/
npm run watch      # rebuild on change
npm run build:app  # android/ainos.apk, and on WSL a copy in Windows Downloads as wordraven-<version>.apk (raise versionCode and versionName in AndroidManifest.xml for each new version; the extension gets the same number)
npm run try-hints -- haiku   # try the prompt on test/hints (costs a few cents; Andreas runs it)
LEVEL=A1 npm run try-hints -- haiku   # the same, for a reader at that level
LEVEL=B1 HINTS=easy,gloss,translation npm run try-hints -- haiku es   # with hints as chosen in the settings (kinds in hint-plan.ts)
NATIVE=nb npm run try-hints -- haiku en   # only English sentences, translated into Norwegian
LEVEL=A2 npm run try-cards -- fr       # flashcard texts for a few words (about $0.002; Andreas runs it); A1 and es when left out
NATIVE=en npm run try-cards            # what cards at A1 show: explanations in the main language
npm run check-stories        # checks the graded stories (free)
npm run verbs-by-hand        # write the built-in conjugation tables (free, no API)
```

- **Chrome:** go to `chrome://extensions`, turn on Developer mode, click "Load unpacked"
  and choose `dist/`.
- **Firefox:** go to `about:debugging#/runtime/this-firefox`, click "Load Temporary
  Add-on" and choose `dist/manifest.json`.

## Conventions

- Plain TypeScript and the WebExtension API. Dependencies are esbuild, typescript, types,
  the Anthropic SDK and supabase-js. **Ask before adding a framework, library or service.**
- Use only erasable TypeScript syntax (no enums, no parameter properties), because the
  tests run the `.ts` files directly with Node's type stripping. Write imports with the
  `.ts` extension.
- Use `ext` from `src/shared/ext.ts`, never `chrome.*` or `browser.*` directly. Use only
  APIs that work in both browsers.
- Keep logic that doesn't need the DOM in `src/shared/` as pure functions with tests.
- The popup must not inherit page styles: keep it in the shadow root.
- The content script sends the selection, its sentence, its paragraph (up to 2,000
  characters), the page title and the nearest heading to Anthropic, from any page the
  user reads, not only news. Nothing is sent until the user selects text, or asks for the summary of a paragraph: then that
  paragraph (up to 4,000 characters).

## Agents

Agent definitions live in `.claude/agents/`. The main session leads: it plans, splits
the work and reports back.

- `extension-developer`: selection, popup, storage and the home page.
- `hint-engine`: the prompt, the Claude provider, the JSON format, caching and the
  test set.
- `reviewer` (read-only): build, tests and judging hint quality against the test set.

`hint-engine` and `reviewer` stay separate: one writes the prompt, the other checks it
against fixed cases.

## Next steps

1. Andreas reads real pages and flags hints that are wrong or give the answer away (⚑ in
   the popup). Flags are kept in the browser (`FlagRecord`) and listed on the home page;
   "Export as test cases" gives JSON in the format of `test/hints/cases.json`, with the
   reply's grammar copied in: correct it by hand before adding a case.
2. Grow `test/hints/cases.json` with cases from real reading, with the sentence rewritten in
   our own words (the repository is public: no quotes from articles), and use it to check
   every prompt change on both models.
3. Known weak spots (Haiku, low effort): Hint 1 sometimes uses a form of the word
   itself, and compound tenses are sometimes recorded as a bare participle.
