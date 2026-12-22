# Ainos

Ainos (Greek αἶνος: a fable, a riddle) is a browser extension (Chrome and Firefox) for reading web pages in Spanish, French and English.
Select a word or phrase you don't know and get hints in three steps:

1. An explanation in the page's language.
2. Synonyms in the page's language.
3. The translation into your main language: English, Norwegian, Spanish or French.

The grammar is shown at once: word type, dictionary form, gender of nouns and the full
name of the verb form ("Subjuntivo presente, 3.ª persona del singular"). For a verb, a button
shows that tense in every person, and a second click shows every tense, with a tab per mood.

If a hint is wrong or gives the answer away, flag it with ⚑ in the popup. Flagged hints
are listed under Settings on the home page, and can be exported as test cases.

Every lookup is saved in the vocabulary of its language. The home page has a page per
language, written in that language, with your words and how many hints each needed.

**Status:** first working version. Hints come from Claude (Haiku 5.5 by default); add
your API key on the home page.

## Try it

Needs an official Node.js build, 22.18 or newer, for example from nvm. Ubuntu's packaged
Node can build the extension but can't run the tests, which run TypeScript files directly.

```bash
npm install
npm run build
```

- **Chrome:** go to `chrome://extensions`, turn on Developer mode, click "Load unpacked"
  and choose `dist/`.
- **Firefox:** go to `about:debugging#/runtime/this-firefox`, click "Load Temporary
  Add-on" and choose `dist/manifest.json`.

Ainos works only on sites you turn on. Open a site, click the Ainos button in the
toolbar and choose **Turn on for this site**; Chrome asks to allow it. Then select a word
or a phrase of up to 8 words and click the **?** button next to it. Nothing is sent until
you click it.

Words you have looked up are marked on the pages you read, and words that are new to you
get a dotted line. Rest the mouse on one to say you know it (✓) or get hints (?). To mark
many at once, select a paragraph, or use the button at the end of an article. All of this
is free and stays in your browser.

The toolbar popup also opens the home page, with your words, your sites and the settings
(API key, model, your main language, the languages you are learning and your level in each,
and spending limit). The home page and settings are in your main language.

## Android app

The app is a browser of its own: open a newspaper in it, tap a word (or hold it and drag for
a phrase) and press the button for hints. Sign in with Google in its settings to keep your
words the same on all your devices. Marked words are not in the app yet.

```bash
npm run build:app   # makes android/ainos.apk; needs Java 17 or newer, python3, zip, unzip and curl
```

Copy the file to the phone and open it to install. The signing key is made the first time, in
`~/.config/ainos-android`. Keep a copy of that folder: without it, a new version cannot be
installed over the old one.

## Cost

Hints use the Anthropic API, paid per use. The extension stops at a spending limit,
$10 by default. Also cap the account itself in the Claude Console with prepaid credits
(auto-reload off) or a workspace spend limit.

See `CLAUDE.md` for the design and decisions.
