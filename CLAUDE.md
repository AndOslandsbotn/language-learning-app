# WordRaven

WordRaven is an Android app and a browser extension for reading web pages in
Spanish, French and English. Select a word you don't know and get hints in three steps; every lookup is remembered, so the app learns
your vocabulary, kept separately per language. It was called Ainos until version 0.7 (December 2026);
technical names keep that: `app.ainos`, `AinosNative`, `ainos.apk`, `~/.config/ainos-android`.
It is for one user (Andreas) first.

## Hints: the product

One Claude call per lookup returns all three hints plus grammar data, as JSON
(`HintResult` in `src/shared/types.ts`). The popup reveals them one at a time.

- **Hint 1:** an explanation in the text's language. No other language,
  no form of the word itself, and no grammar talk.
- **Hint 2:** synonyms in the text's language.
- **Hint 3:** the translation into the user's main language that fits *this* sentence.
- Also returned, and shown at once under the word: the dictionary form (lemma), the part
  of speech, the gender of nouns and, for verbs, the form seen as a code from the
  language's table plus person and number. The app turns codes into full names in that
  language ("Indicativo pretérito perfecto simple", "Conditionnel présent") from the
  tables in `src/shared/languages.ts`; Claude never writes those names itself.

The meaning must fit the sentence, not just be the most common meaning.

## Decisions

- **MVP:** a desktop browser extension for webpages, in Spanish, French and English. It should run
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
  languages, search bar, "Continue reading" and newspapers; a menu at the bottom with Home,
  Flashcards (also the words looked up often) and Settings (also the name). Newspapers are
  the sites in the lookups, the latest first (`src/shared/papers.ts`); holding one removes it, on
  this phone only. The whole avatar and what it earns next are at the top. The address of the page last read (`lastPage`) stays on the phone; its title is
  not kept. A bar with the raven's face and the name stays at the top of all WordRaven's own pages and leads home. While reading, the raven with "Home" is at the top left, and the site's name at the right.
- **Marked words in the app** (`src/app/marks.ts`, `src/shared/page-marks.ts`): WordRaven's own page
  looks for the user's words in the text the page sent, and answers with numbers only: positions
  and colours. The text is kept in memory for the last four pages, never saved. As in the
  extension, a page can find out which of the words on it are marked, also words it hides there
  to test. Two switches in the settings, per phone (`marks`): own words (on) and new words (off).
  Tapping a marked word also offers "I know it"; its hints come from the last lookup for free
  when they fit the user's level and main language (`again`, recorded as a lookup), with a button
  for new hints. "I know all the rest" shows at the end of an article, also without dotted lines.
- **One raven for everyone** (Andreas decided this): the logo and the avatar are the same bird, so people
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
- **Main language** (`native` in the settings, synced): English, Norwegian (bokmål), Spanish or
  French. Translations, the user's own page, settings, toolbar popup and messages are in it:
  every text is in `src/shared/app-text.ts`, one table per language, and HTML elements name
  theirs with `data-t`. It can't be learned at the same time (`learningCodes`), but its
  level is kept. A new install follows the browser's language; older installs stay English.
  A lookup saves the language of its translation (`native`, English when missing), so old
  words keep the translation they have, with the right label.
- **English:** no gender. Irregular verbs are a list in `src/shared/verbs/en.ts`, all others
  follow the rules there, so almost no English verb costs a call. Adjectives
  are also found as comparatives.
- **Language detection:** when **?** is clicked, the browser's own detector
  (`i18n.detectLanguage`) reads the paragraph, with the page's `lang` attribute as
  fallback (`chooseLanguage`). Text in a language the user is not learning is not sent;
  the popup offers to treat it as one of their languages instead.
- **The user's own page** (`#home`, in the main language) opens first: avatar, greeting, a card per
  language and the words looked up three times or more. The avatar is the raven
  (`src/shared/avatar.ts`) that earns items for words **learned with WordRaven** (looked up
  once, known now), over all languages: book (10), glasses (50), bow tie (150), scholar's
  coat (400), graduation hat (1,000). An item is lost only 20% below its number. Not tied
  to CEFR levels, which differ per language. The name is part of the synced
  settings (`profile`).
- **Saved hints:** every lookup keeps all three hints (`explanation`, `synonyms`,
  `translation`), so the home page shows them again for free. The front page lists the words
  that don't stick per language; a word opens to its hints one at a time (not recorded).
- **Flashcards** (`src/shared/cards.ts`, `src/home/cards.ts`): "Make flashcards" makes a deck
  of one language's words on the front page, or of all words being learned on its own page:
  one card per item not known yet, at most 20 a round, the weakest first. The results are
  saved as lookup records with `card: true`, not counted as lookups.
- **Cards are multiple choice** (`src/shared/quiz.ts`): the word, its explanation ("pista") and
  four of other words, of the same type if possible and never of a synonym, plus "I don't
  know". Right counts as 90 instead of 100 (`choice: true`, one guess in five is right), so a
  new word needs three days; wrong counts as hint 3. With fewer than three options the card
  shows the word's own hints one at a time, as before.
- **Up to three pistas per word** take turns. Starting a round makes one Haiku call for all its
  words with fewer than three at the user's level (`src/hints/pistas.ts`; estimated under $0.001 for 20 words, not
  measured), saved in `morePistas` for the next round. Replies containing the word are dropped.
  "Pista mala" on a card stops a pista (`badPistas`) and lists it with the flagged hints.
- **Page text is not stored** with a lookup, not even the sentence (Andreas decided this, for
  copyright): it goes to Claude for the hints and is then forgotten. The hint cache is keyed by
  a fingerprint (`hintKey`). Only a flag (⚑) keeps its sentence, and never the paragraph,
  page title or heading (`keptRequest`).
- **Extension ID:** fixed by `key` in the manifest (`kfelfgnmffjbhjiknljdinkdmjedmham`), so
  the Google sign-in address is the same on every computer. Don't change it: Chrome would
  treat WordRaven as a new extension with empty storage.
- **Home page:** a flag button per language. Each language's page is written entirely
  in that language: this week, the words being learned and (closed) the words learned, both
  grouped by type (`groupWords`). A verb opens to its forms and full conjugation, with the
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
- **Claude access:** an Anthropic API key, entered in the extension's settings.
  Providers sit behind `HintProvider` (`src/hints/provider.ts`) so they can be swapped.
- **Model:** Haiku 5.5 by default, at low effort: about 1.2 s and $0.0004 a lookup, 19-20 of
  24 test sentences right. Sonnet 5.5 can be picked in settings: about 2.6 s and $0.007,
  23 of 24 right; it is clearly better at the grammar of compound tenses.
- **Conjugation:** a button under a verb's grammar line shows the tense seen in all
  persons, then every tense with a tab per mood. Tables hold only the simple forms;
  `src/shared/conjugate.ts` builds the compound tenses from haber/avoir/être and the
  participle. About 100 common verbs per language are built in (`src/shared/verbs/`,
  written by `scripts/verbs-by-hand.ts` at no cost). Other regular verbs are conjugated
  by the rules in `src/shared/rules.ts`, for free, if the result contains the form the
  user met (`hasSeenForm`). Only other irregular verbs get one Sonnet call (about $0.006),
  saved in storage for good. Sonnet made mistakes in regular tables, so rules come first.
- **Stored data** has a version (`migrateStorage` in `src/shared/storage.ts`). Version 2
  dropped the version 1 test lookups. Version 3 keeps spending as separate records, so
  the totals of several devices add up. Version 4 copies hints 1 and 2 into older lookups;
  versions 5 and 6 delete stored page text.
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
- **Word strength** (`src/shared/strength.ts`): 0 to 100, always worked out from the raw
  records, never stored, so the rules can change. A noun or adjective is one item in all
  its forms; a verb form, phrase or other word is one item per exact form. Each day counts
  once, with the deepest hint needed. The result pulls the strength towards a target (knew
  it 100, hint 1 75, hint 2 40, hint 3 0): half of the way up, a quarter of the way down.
  Known from 75, and until it falls below 50. Hints alone never make a word known.
- **Highlights** (`src/highlight.ts`): on the sites turned on, words from the vocabulary are
  marked, fainter as they get stronger; known words are not marked. Verbs only in the form
  looked up; nouns and adjectives also in plural and the other gender (`src/shared/forms.ts`,
  by rule). Capitals are ignored, accents count. Matching is local and free. Resting the
  mouse on a mark shows ✓ (I know it) and ? (hints). ✓ saves a lookup record with
  `hintsShown: 0`, hides the mark for the day and shows the saved translation with a way
  back ("Oops", recorded as hint 3). Turned off in the toolbar popup, per device.
- **New words** (`findWords` with `names`): every other word in the text gets a dotted
  line, free and local, with its own switch in the toolbar popup. Names, acronyms, numbers,
  addresses, one-letter words, menus and side columns are left out.
- **Marking many words as known:** ✓ on one new word, a selection longer than a lookup
  ("I know these N words"), or a button in the corner at the end of an article ("I know
  all the rest"). Never touches words being learned. One `KnownBatch` record per click, so
  "Undo" deletes the record. These words are *assumed* known: they are stored as written
  (no dictionary form, that would take a call), count in "You know N words" but never for
  the avatar, and a word looked up later is simply being learned again.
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
- **Claude never spends Andreas's API key.** Test runs (`try-hints`, `make-verbs`) and any
  call that uses the key are run by Andreas only. Prepare the command and its estimated
  cost, and leave the run to him.

## Layout

```
static/            manifest.json, home.html, home.css (copied into dist/)
src/background.ts  messages, provider choice, spending guard, storage writes
src/content.ts     selection -> popup with step-by-step hints (closed shadow DOM)
src/hint-view.ts   the hints step by step, grammar and flag form: for the popup and the app's panel
src/page-text.ts   the text and the article on a page, for marking words
src/context.ts     the sentence, paragraph and heading around a word on a page
src/app/           the app's own page (app.ts), its home page (start.ts), marked words
                   (marks.ts), extension API stand-in (shim.ts), what Android
                   offers (native.ts), the script in pages being read (reader.ts)
android/           the Android side (MainActivity.java), icons, app.css, build.sh
src/home/home.ts   home page: spending, weekly totals, word list, sites, account, settings
src/home/cards.ts  the flashcard dialog; dom.ts has the page's small helpers
src/popup/         toolbar popup: turn WordRaven on or off for the current site
src/hints/         HintProvider interface; prompt.ts (prompt, schema, reply check);
                   levels.ts (how to write for each CEFR level);
                   claude.ts (the Claude provider); pistas.ts (more explanations)
src/shared/        types, budget, storage, word list, text helpers, ext shim,
                   languages (per-language tables), conjugate.ts, rules.ts (regular
                   verbs), verbs/ (built-in tables), sync.ts (merge rules), config.ts,
                   avatar.ts (the avatar drawings), strength.ts,
                   forms.ts and match.ts (finding the user's words in text)
                   app-text.ts (shared pages and messages in each main language)
src/sync/          client.ts: sign-in and sync with Supabase (background only)
supabase/          schema.sql: the database table, access rules and account deletion
src/conjugation-view.ts  draws conjugation tables, for the popup and the language pages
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
npm run build:app  # android/ainos.apk (raise versionCode in AndroidManifest.xml for each new version)
npm run try-hints -- haiku   # try the prompt on test/hints (costs a few cents; Andreas runs it)
LEVEL=A1 npm run try-hints -- haiku   # the same, for a reader at that level
NATIVE=nb npm run try-hints -- haiku en   # only English sentences, translated into Norwegian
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
  user reads, not only news. Nothing is sent until the user selects text.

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
