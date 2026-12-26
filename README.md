# WordRaven

WordRaven is a browser extension (Chrome and Firefox) for reading web pages in Spanish, French,
English, Italian, Swedish, Norwegian and German.
Select a word or phrase you don't know and get hints one at a time. They fit your level:

| Level | Hint 1 | Hint 2 | Hint 3 |
|---|---|---|---|
| A1 | Translation | | |
| A2 | Easy explanation in the page's language | Translation | |
| B1 and up | Very easy line, then an explanation in the page's language | Synonyms | Translation |

In the settings you can choose yourself what hint 1, 2 and 3 are in each language, or turn some off.
Your main language can be English, Norwegian, Spanish or French.

The grammar is shown at once: word type, dictionary form, gender of nouns and the full
name of the verb form ("Subjuntivo presente, 3.ª persona del singular"). For a verb, a button
shows that tense in every person, and a second click shows every tense, with a tab per mood.

A loudspeaker beside each tense says all its forms. At the end of a paragraph, or of a few short ones, a button shows a summary in one
or two sentences: in your main language at A1 and A2, in simple words of the page's language at B1, and in ordinary
language from B2. You can change that in the settings.

If a hint is wrong or gives the answer away, flag it with ⚑ in the popup. Flagged hints
are listed under Settings on the home page, and can be exported as test cases.

Every lookup is saved in the vocabulary of its language. The home page has a page per
language, written in that language (at A1 and A2 in your main language), with your words and how many
hints each needed.

Every word in your lists opens like an entry in a dictionary: one or two typical meanings first, then
synonyms and the translation when you ask. It takes no points. Claude writes the entry the first time
you open the word, and it is saved after that.

At the top of an article you see how many of its words you know, free. Press "Check level" and Claude says how hard the
article is (A1 to C2) and why. That uses your key once per article; the answer is saved, and syncs between your devices.
On a newspaper's front page you get the same without opening the article: rest the mouse on a headline, or hold a finger on it in the
app. A small mark stays beside the headline. Some newspapers may refuse this.

If the news is still too hard, start with the stories on the language's page, under **Reading**: short texts from A0 (a picture with things to tap, and a few sentences) to B2, each with one point of grammar to look for.
Tapping a word is free there and needs no API key. For now there are eight stories (thirty texts) in Spanish and eight (thirty texts) in French.

Search for any word on the home page, in any form: "corriendo" finds correr, and "fue" finds both ser and ir. It says
which form it is, gives the same hints, and shows the conjugation of a verb. About 3,000 common words in each language come
with the app, with their translations, free and without internet. Claude writes the explanations, and looks up words that are
not in the list. Every hint says where it came from: the built-in list, Claude now (uses your key), or saved from before (free).
Turn on "Search while reading" (in the toolbar popup, or in the app's settings) to get a button that opens the same search
in an article.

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

WordRaven works only on sites you turn on. Open a site, click the WordRaven button in the
toolbar and choose **Turn on for this site**; Chrome asks to allow it. Then select a word
or a phrase of up to 8 words and click the **?** button next to it. Nothing is sent until
you click it.

Words you have looked up are marked on the pages you read, and words that are new to you
get a dotted line. Rest the mouse on one to say you know it (✓) or get hints (?). To mark
many at once, select a paragraph. Both kinds of marks fade as you get to know the word.

Each paragraph of an article ends with a ✓: press it when you have read and understood the
paragraph. The words in it that you did not look up get 5 points, once per article, and with 10 points a word is
known: after two articles, or three if you needed a hint for it. If you need a hint for a known word later, it loses points
and is no longer counted as known until it has 10 again. All of this is free.

A word you learned comes back on a flashcard when you haven't met it for a month, then after three months and a year. If you
have forgotten it, it goes back to the words you are learning.

On a verb, **Q** starts a quiz: which tense and person is this, then put the forms in
place or write them. Each tense has its own score from 0 to 10. All forms in place gives 5 points, once a day;
all of them written gives 10. The verb's wheel fills in as you learn its tenses, and the page of each language has a
grid of your verbs. This is free as well.

A loudspeaker reads words, sentences, selections and whole paragraphs aloud, with the voices your
browser or phone already has. That is free too. Some browsers send the text to their maker to be
spoken when there is no voice for the language on the device itself.

Your own page shows how many words you have read today, in the paragraphs you checked and
among the words you marked as known one by one, and how many days in a row you reached your goal.
Nothing counts twice. The goal is 50 words a day until you change it there. Reaching it sets off
fireworks. Each language has its own raven, which earns 15 items as your vocabulary in it grows, from a
book at 25 words to a crown at 3,000, each with a celebration. Knowing a tense of 5, 15 or 40 verbs in the
conjugation quiz gives your raven the order of that tense, with a medal and a title. A table shows how much you read in each language, and
"Words read per day" opens to the last 30 days as bars, for all languages or one. Each language shows your
vocabulary size, where all forms of a word count as one, and its own page how far it is to the next item. That page has three parts: reading, practice and progress. In the last one you see how many
different words you have read, know and learned with WordRaven, with a graph from your first day.

The toolbar popup also opens the home page, with your words, your sites and the settings
(API key, model, your main language, the languages you are learning and your level in each,
and spending limit). The home page and settings are in your main language.

## Android app

The app is a browser of its own: open a newspaper in it, tap a word (or hold it and drag for
a phrase) and press the button for hints. Sign in with Google in its settings to keep your
words the same on all your devices.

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
