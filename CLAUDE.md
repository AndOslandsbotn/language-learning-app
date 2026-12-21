# Language-learning reader

A browser extension for reading Spanish news. Select a word you don't know and get
hints in three steps; every lookup is remembered, so the app learns your vocabulary.
It is for one user (Andreas) first.

## Hints: the product

One Claude call per lookup returns all three hints plus grammar data, as JSON
(`HintResult` in `src/shared/types.ts`). The popup reveals them one at a time.

- **Hint 1:** an explanation in Spanish. No English, and no form of the word itself.
- **Hint 2:** Spanish synonyms.
- **Hint 3:** the English translation that fits *this* sentence.
- Also returned: the dictionary form (lemma), part of speech and, for verbs, mood,
  tense, person and number of the form seen.

The meaning must fit the sentence, not just be the most common meaning.

## Decisions

- **MVP:** a desktop browser extension for webpages, in Spanish only. It should run on
  Chrome and Firefox from one codebase (Manifest V3).
- **Claude access:** an Anthropic API key, entered in the extension's settings.
  Providers sit behind `HintProvider` (`src/hints/provider.ts`) so they can be swapped.
- **Model:** Haiku 5.5 by default, at low effort: about 1.5 s and $0.0002 a lookup. Sonnet
  5.5 can be picked on the home page: about 2.4 s and $0.005, with slightly richer hints.
- **Store the dictionary form** with the form seen. **Record verb details on every verb
  lookup**: they cannot be added back later.
- **"Learned" is measured by hint depth** for now (`src/shared/words.ts`). Keep the raw
  records, so a better model can be built later.
- **Phrases:** a selection of up to 8 words is looked up as a phrase. A fixed expression
  is stored under its dictionary form (echamos de menos -> echar de menos) with part of
  speech `phrase`, and keeps the verb details of the form seen. A single word is always
  stored as itself, even inside an idiom.
- **Not in the MVP:** PDFs, Android, sync, level estimation, review, the verb page (next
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

## Layout

```
static/            manifest.json, home.html, home.css (copied into dist/)
src/background.ts  messages, provider choice, spending guard, storage writes
src/content.ts     selection -> popup with step-by-step hints (closed shadow DOM)
src/home/home.ts   home page: spending, weekly totals, word list, settings
src/hints/         HintProvider interface; prompt.ts (prompt, schema, reply check);
                   claude.ts (the Claude provider)
src/shared/        types, budget, storage, word list, text helpers, ext shim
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
npm run try-hints -- haiku   # try the prompt on test/hints (costs a few cents; key from .env)
```

- **Chrome:** go to `chrome://extensions`, turn on Developer mode, click "Load unpacked"
  and choose `dist/`.
- **Firefox:** go to `about:debugging#/runtime/this-firefox`, click "Load Temporary
  Add-on" and choose `dist/manifest.json`.

## Conventions

- Plain TypeScript and the WebExtension API. Dependencies are esbuild, typescript and
  types only. **Ask before adding a framework, library or service.**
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

1. Andreas tries the real hints while reading, and notes hints that are wrong or give
   the answer away.
2. Grow `test/hints/cases.json` with real sentences from articles, and use it to check
   every prompt change on both models.
3. Known weak spots (Haiku, low effort): Hint 1 sometimes uses a form of the word
   itself, and compound tenses are sometimes recorded as a bare participle.
