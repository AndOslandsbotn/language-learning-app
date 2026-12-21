# Language-learning reader

A browser extension (Chrome and Firefox) for reading Spanish news. Select a word you
don't know and get hints in three steps:

1. An explanation in Spanish.
2. Spanish synonyms.
3. The English translation.

Every lookup is saved, and the home page shows the words you've looked up and how many
hints each one needed.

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

Double-click a word on any page, or drag to select a phrase of up to 8 words. Click the
toolbar button to open the home page, where the settings are (API key, model, level and
spending limit).

## Cost

Hints use the Anthropic API, paid per use. The extension stops at a spending limit,
$10 by default. Also cap the account itself in the Claude Console with prepaid credits
(auto-reload off) or a workspace spend limit.

See `CLAUDE.md` for the design and decisions.
