// The graded stories that come with the app (stories/): their addresses, their word hints and
// what their pages show. Pure functions. The build puts the texts together (scripts/stories.mjs).
import { APP_TEXT } from "./app-text.ts";
import { appCode, type LangCode, type NativeCode } from "./languages.ts";
import { STORY_HOST } from "./story-id.ts";
import type { HintResult } from "./types.ts";

/** A0 is a picture with the names of things and a few sentences. No reader is at that level: it is for before A1. */
export const STORY_LEVELS = ["A0", "A1", "A2", "B1", "B2"] as const;
export type StoryLevel = (typeof STORY_LEVELS)[number];
export const CATEGORIES = ["history", "cities", "famous-people", "plans", "dialogue", "mini-story"] as const;
export type Category = (typeof CATEGORIES)[number];
/** The grammar of the texts, to choose from: four groups for every language. Each text names its exact
 *  grammar itself. "future" has the conditional too, "words" everything that is not a tense. */
export const GRAMMAR_GROUPS = ["present", "past", "future", "words"] as const;
export type GrammarGroup = (typeof GRAMMAR_GROUPS)[number];

const PATH = /^\/([a-z]{2})\/([a-z0-9-]{1,60})\/(a0|[ab][12])\.html$/;

export interface StoryPlace {
  language: string;
  id: string;
  level: StoryLevel;
}

export const storyPath = ({ language, id, level }: StoryPlace): string => `${language}/${id}/${level.toLowerCase()}`;
export const storyUrl = (place: StoryPlace): string => `https://${STORY_HOST}/${storyPath(place)}.html`;

/** The story with this address; null for any other page. */
export function storyAt(url: string): StoryPlace | null {
  if (!URL.canParse(url)) return null;
  const { protocol, host, pathname } = new URL(url);
  const m = protocol === "https:" && host === STORY_HOST ? PATH.exec(pathname) : null;
  return m ? { language: m[1]!, id: m[2]!, level: m[3]!.toUpperCase() as StoryLevel } : null;
}
export const isStory = (url: string): boolean => storyAt(url) !== null;

/** The address a page is known by: its own, but for a story in the extension that of the story. */
export function addressOf({ href, protocol, pathname }: Pick<Location, "href" | "protocol" | "pathname">): string {
  if (/^https?:$/.test(protocol) || !pathname.startsWith("/stories/")) return href;
  const url = `https://${STORY_HOST}${pathname.slice("/stories".length)}`;
  return isStory(url) ? url : href;
}

// ---- What there is ----

export type InMain = Partial<Record<NativeCode, string>>;
export interface Grammar {
  group: GrammarGroup;
  /** In the language learned. */
  name: string;
  purpose: InMain;
  explanation: InMain;
}
export interface StoryText {
  level: StoryLevel;
  title: string;
  /** The id of its grammar focus, and the group that is in. */
  focus: string;
  group: GrammarGroup;
  example: string;
  words: number;
  minutes: number;
  /** What can be tapped in the picture of a text at A0. */
  scene?: SceneWord[];
}
/** A thing in a picture: its name ("la manzana"), and where it is: left, top, width and height, in percent. */
export interface SceneWord {
  name: string;
  box: [number, number, number, number];
  translation: InMain;
}
export interface StoryCard {
  id: string;
  language: LangCode;
  category: Category;
  title: string;
  image: { file: string; alt: string };
  texts: StoryText[];
}
export interface StoryIndex {
  stories: StoryCard[];
  /** By language and id. */
  grammar: Record<string, Record<string, Grammar>>;
}

/** How fast someone reads in a language they are learning, in words a minute. */
const WORDS_A_MINUTE: Record<StoryLevel, number> = { A0: 40, A1: 60, A2: 80, B1: 110, B2: 140 };
export const minutesFor = (words: number, level: StoryLevel): number => Math.max(1, Math.round(words / WORDS_A_MINUTE[level]));

// ---- Word hints ----

/** The hints of one word or phrase of a text. */
export interface StoryWord extends Pick<HintResult, "lemma" | "partOfSpeech" | "gender" | "verb"> {
  /** A name of a person or place: no word to learn. */
  name?: true;
  easy: string;
  synonyms: string[];
  translation: InMain;
}
/** By the word as written, in lower case. "de @ de piedra" is for the word inside that phrase. */
export type StoryWords = Record<string, StoryWord>;

/** A form or phrase as it is compared: lower case, one kind of apostrophe and of space. */
export const asKey = (s: string) => s.toLowerCase().normalize("NFC").replaceAll("’", "'").replace(/\s+/g, " ").trim();
/** A text for finding those in: the same, but as long as it was. */
const asText = (s: string) => s.toLowerCase().normalize("NFC").replaceAll("’", "'").replace(/\s/g, " ");
const LETTER = /[\p{L}\p{M}\p{N}]/u;

/** Where a word or phrase is in a text, as whole words. */
export function placesOf(phrase: string, text: string): number[] {
  const out: number[] = [];
  for (let i = text.indexOf(phrase); i >= 0; i = text.indexOf(phrase, i + 1)) {
    if (!LETTER.test(text[i - 1] ?? " ") && !LETTER.test(text[i + phrase.length] ?? " ")) out.push(i);
  }
  return out;
}

/** The hints of a word in a text; `at` is where in the text it is, when that is known. */
export function wordIn(words: StoryWords, selected: string, text: string, at?: number): StoryWord | null {
  const word = asKey(selected);
  const where = asText(text);
  const own = at === undefined ? placesOf(word, where) : [at];
  for (const [key, hints] of Object.entries(words)) {
    const [form, phrase] = key.split(" @ ");
    if (form !== word || !phrase) continue;
    if (placesOf(phrase, where).some((p) => own.some((o) => o >= p && o + word.length <= p + phrase.length))) return hints;
  }
  return Object.hasOwn(words, word) ? words[word]! : null;
}

/** What stands before an apostrophe without belonging to the word: l'homme, qu'il, jusqu'ici. */
const FR_BEFORE = /^(?:[cdjlmnst]|qu|jusqu|lorsqu|puisqu|quoiqu)'(?=.)/;
/** What stands behind a hyphen without belonging to the word: a-t-il, donnez-le-moi, ce jour-là. */
const FR_AFTER = /(?:-t)?-(?:je|tu|ils?|elles?|on|nous|vous|ce|moi|toi|les?|la|lui|leur|y|en|là|ci)$/;

/** The words that a word with an apostrophe or a hyphen can be, the longest first, and where in it
 *  they start: "qu'est-ce" itself, then "est-ce", "qu'est" and "est". */
function partsOfFrench(word: string): { part: string; from: number }[] {
  const out = [{ part: word, from: 0 }];
  for (const { part, from } of out) {
    const before = FR_BEFORE.exec(part)?.[0].length;
    const after = FR_AFTER.exec(part)?.[0].length;
    for (const next of [before && { part: part.slice(before), from: from + before }, after && { part: part.slice(0, -after), from }]) {
      if (next && !out.some((o) => o.part === next.part)) out.push(next);
    }
  }
  return out;
}
const JOINED = /['-]/;

/** The word of a story that was tapped, and its hints. In French a tap can give more or less than
 *  one word: the app sends "l'homme" and "a-t-il", a double click in the browser "peut" of "peut-être". */
export function tappedWord(words: StoryWords, language: string, selected: string, text: string, at?: number): { word: string; hints: StoryWord } | null {
  const found = (word: string, from?: number) => {
    const hints = wordIn(words, word, text, from);
    return hints && { word, hints };
  };
  const word = asKey(selected);
  if (language !== "fr" || word.includes(" ")) return found(selected, at);
  // The whole that it is a piece of comes first, when that has hints: peut-être, aujourd'hui.
  // A double click takes "Qu'est" of "Qu'est-ce".
  const where = asText(text);
  const start = at ?? placesOf(word, where)[0];
  if (start !== undefined) {
    let [from, to] = [start, start + word.length];
    while (from > 0 && /[\p{L}\p{M}\p{N}'-]/u.test(where[from - 1]!)) from--;
    while (to < where.length && /[\p{L}\p{M}\p{N}'-]/u.test(where[to]!)) to++;
    for (const whole of partsOfFrench(where.slice(from, to).replace(/['-]+$/, ""))) {
      const own = from + whole.from;
      if (JOINED.test(whole.part) && own <= start && own + whole.part.length >= start + word.length) {
        const hit = found(whole.part, own);
        if (hit) return hit;
      }
    }
  }
  if (!JOINED.test(word)) return found(selected, at);
  for (const { part, from } of partsOfFrench(word)) {
    const hit = found(part, at === undefined ? undefined : at + from);
    if (hit) return hit;
  }
  return null;
}

/** The hints as Claude would have given them. Only the texts asked for. */
export function hintsFrom(w: StoryWord, native: NativeCode, wants: { explanation: boolean; synonyms: boolean }): HintResult | null {
  const translation = w.translation[native];
  if (!translation) return null;
  const { lemma, partOfSpeech, gender, verb } = w;
  return {
    hint1: wants.explanation ? w.easy : "",
    hint2: wants.synonyms ? w.synonyms : [],
    hint3: translation,
    lemma,
    partOfSpeech,
    gender,
    verb,
  };
}

// ---- The list of stories ----

/** What the user has chosen to see; empty for all. */
export interface StoryFilter {
  level: string;
  category: string;
  group: string;
}
export const NO_FILTER: StoryFilter = { level: "", category: "", group: "" };

/** The stories that fit, each with the texts that do. */
export function filterStories(stories: readonly StoryCard[], { level, category, group }: StoryFilter): StoryCard[] {
  return stories
    .filter((s) => !category || s.category === category)
    .map((s) => ({ ...s, texts: s.texts.filter((x) => (!level || x.level === level) && (!group || x.group === group)) }))
    .filter((s) => s.texts.length > 0);
}

/** First what there is to read at the user's level, last what is finished at every level. */
export function inOrder(stories: readonly StoryCard[], level: string, finished: Finished): StoryCard[] {
  const rank = (s: StoryCard) => {
    const left = s.texts.filter((x) => !finished.has(storyPath({ ...s, level: x.level })));
    return !left.length ? 2 : left.some((x) => x.level === level) ? 0 : 1;
  };
  return [...stories].sort((a, b) => rank(a) - rank(b));
}

/** The text to open for a story: of those not finished, the one nearest to the reader's level; of two, the harder. */
export function textToOpen(story: StoryCard, level: string, finished: Finished): StoryText {
  const open = story.texts.filter((x) => !finished.has(storyPath({ ...story, level: x.level })));
  // A reader at C1 or C2 is past the last of them.
  const at = (STORY_LEVELS as readonly string[]).indexOf(level);
  const reader = at < 0 ? STORY_LEVELS.length : at;
  const away = (x: StoryText) => Math.abs(STORY_LEVELS.indexOf(x.level) - reader);
  return (open.length ? open : story.texts).reduce((best, x) => (away(x) <= away(best) ? x : best));
}

/** Finished texts and all texts at each level that has any. */
export function progressOf(stories: readonly StoryCard[], finished: Finished): { level: StoryLevel; done: number; all: number }[] {
  return STORY_LEVELS.flatMap((level) => {
    const at = stories.filter((s) => s.texts.some((x) => x.level === level));
    return at.length ? [{ level, done: at.filter((s) => finished.has(storyPath({ ...s, level }))).length, all: at.length }] : [];
  });
}

// ---- What a story's page and the list of stories show ----

/** Finished texts, by storyPath. */
export type Finished = ReadonlySet<string>;

export interface StoryLink {
  /** From the page of a story to another. */
  href: string;
  label: string;
  detail: string;
}
/** All texts around a story. The app sends them to the page as they are. */
export interface StoryView {
  lang: string;
  about: string;
  focusLabel: string;
  focus: string;
  purpose: string;
  explanation: string;
  exampleLabel: string;
  example: string;
  highlight: string;
  levelLabel: string;
  levels: { level: string; href: string; here: boolean; done: boolean }[];
  photo: string;
  /** Only at A0. */
  scene: { hint: string; showTranslation: string; words: { name: string; box: SceneWord["box"]; translation: string }[] } | null;
  finish: string;
  /** Empty until the text is finished. */
  finished: string;
  /** For the ticks at the levels. */
  finishedLabel: string;
  undo: string;
  next: StoryLink[];
  all: string;
}

const inMain = (texts: InMain, code: NativeCode) => texts[code] ?? texts.en ?? "";
export const nameOfFocus = (index: StoryIndex, language: string, id: string) => index.grammar[language]?.[id]?.name ?? id;

export function storyView(index: StoryIndex, place: StoryPlace, finished: Finished): StoryView | null {
  const story = index.stories.find((s) => s.id === place.id && s.language === place.language);
  const text = story?.texts.find((x) => x.level === place.level);
  const grammar = text && index.grammar[place.language]?.[text.focus];
  if (!story || !text || !grammar) return null;
  const lang = appCode(story.language);
  const t = APP_TEXT[lang].story;
  const href = (s: StoryCard, x: StoryText) => `${s.id === story.id ? "" : `../${s.id}/`}${x.level.toLowerCase()}.html`;
  const isDone = (s: StoryCard, x: StoryText) => finished.has(storyPath({ ...s, level: x.level }));
  const done = isDone(story, text);
  // The same story one level up, and another one at this level.
  const higher = story.texts.filter((x) => STORY_LEVELS.indexOf(x.level) > STORY_LEVELS.indexOf(text.level))[0];
  const others = index.stories
    .filter((s) => s.language === story.language && s.id !== story.id)
    .flatMap((s) => s.texts.filter((x) => x.level === text.level).map((x) => ({ s, x })));
  const other = others.find(({ s, x }) => !isDone(s, x));
  return {
    lang,
    about: [text.level, text.scene ? t.firstWords : t.categories[story.category], t.minutes(text.minutes)].join(" · "),
    focusLabel: t.focus,
    focus: grammar.name,
    purpose: inMain(grammar.purpose, lang),
    explanation: inMain(grammar.explanation, lang),
    exampleLabel: t.example,
    example: text.example,
    highlight: t.highlight,
    levelLabel: t.level,
    levels: story.texts.map((x) => ({ level: x.level, href: href(story, x), here: x === text, done: isDone(story, x) })),
    photo: t.photo,
    scene: text.scene
      ? { hint: t.sceneHint, showTranslation: APP_TEXT[lang].showTranslation, words: text.scene.map(({ name, box, translation }) => ({ name, box, translation: inMain(translation, lang) })) }
      : null,
    finish: t.finish,
    finished: done ? t.finished : "",
    finishedLabel: t.finished,
    undo: t.undo,
    next: done
      ? [
          ...(higher ? [{ href: href(story, higher), label: t.sameStory(higher.level), detail: nameOfFocus(index, story.language, higher.focus) }] : []),
          ...(other ? [{ href: href(other.s, other.x), label: t.newStory(text.level), detail: other.x.title }] : []),
        ]
      : [],
    all: t.all,
  };
}
