// Reads the graded stories (stories/) and puts them together for the app. One folder per
// language and story, with the texts and their word hints; stories/<language>/words.json has
// what is the same for a word in every text, and grammar.json the grammar of the texts.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LANGUAGE_CODES, NATIVE_CODES, type LangCode, type NativeCode } from "../src/shared/languages.ts";
import { asKey, minutesFor, type Category, type Grammar, type StoryCard, type StoryIndex, type StoryLevel, type StoryText, type StoryWord, type StoryWords } from "../src/shared/story.ts";
import { STORY_ID } from "../src/shared/story-id.ts";
import { wordCount } from "../src/shared/text.ts";
import type { Gender, PartOfSpeech, VerbDetails } from "../src/shared/types.ts";

export const STORIES = join(import.meta.dirname, "../stories");

export interface StoryImage {
  file: string;
  alt: string;
  /** Drawn for the app: no credit under it. All others say where they are from. */
  own?: true;
  sourceUrl?: string;
  author?: string;
  licence?: string;
  licenceUrl?: string;
}
/** story.json */
export interface StoryFile {
  id: string;
  language: LangCode;
  variety: string;
  category: Category;
  /** About real places, people or events: its texts need sources. */
  factual: boolean;
  title: string;
  levels: StoryLevel[];
  images: StoryImage[];
}
export interface FocusSpan {
  paragraph: number;
  start: number;
  end: number;
  text: string;
}
/** Something in the picture of a text at A0. */
export interface SceneThing {
  /** The id of its group in the SVG. */
  objectId: string;
  article: string;
  word: string;
  /** Where to tap: x, y, width and height, in the units of the SVG. */
  box: [number, number, number, number];
}
/** a1.json. Only Andreas sets the status to "approved". */
export interface TextFile {
  storyId: string;
  level: StoryLevel;
  title: string;
  grammarFocus: { id: string; name: string; purpose: string; example: string };
  alsoAppears: string[];
  /** Only at A0: a picture of its own, with things to tap. */
  scene?: { image: StoryImage; words: SceneThing[] };
  targetWords: string[];
  paragraphs: string[];
  focusSpans: FocusSpan[];
  sources: string[];
  status: "draft" | "checked" | "approved";
}
/** words.json, by "lemma (part of speech)", with a number for a second meaning. */
export type Lexicon = Record<string, { gender?: Gender; level: string; easy: string; synonyms: string[] }>;

/** The main languages that a story's hints are translated into. */
export const translationsFor = (language: string): NativeCode[] => NATIVE_CODES.filter((c) => c !== language);

export interface Story {
  dir: string;
  file: StoryFile;
  /** With the word hints as written, by the word. */
  texts: { level: StoryLevel; text: TextFile; words: Record<string, string> }[];
}
export interface Shelf {
  language: LangCode;
  lexicon: Lexicon;
  grammar: Record<string, Grammar>;
  stories: Story[];
}

const json = <T>(...path: string[]): T => JSON.parse(readFileSync(join(...path), "utf8")) as T;

export function readShelves(root = STORIES): Shelf[] {
  return LANGUAGE_CODES.filter((c) => existsSync(join(root, c))).map((language) => {
    const dir = join(root, language);
    const names = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    return {
      language,
      lexicon: json<Lexicon>(dir, "words.json"),
      grammar: json<Record<string, Grammar>>(dir, "grammar.json"),
      stories: names.map((name) => {
        const file = json<StoryFile>(dir, name, "story.json");
        return {
          dir: join(dir, name),
          file,
          texts: file.levels.map((level) => ({
            level,
            text: json<TextFile>(dir, name, `${level.toLowerCase()}.json`),
            words: json<Record<string, string>>(dir, name, `${level.toLowerCase()}-words.json`),
          })),
        };
      }),
    };
  });
}

const POS = "noun|verb|adjective|adverb|pronoun|preposition|conjunction|determiner|interjection|phrase";
const LINE = new RegExp(`^(?<lemma>.+?) (?<pos>${POS})(?: (?<form>[a-z_]+))?(?: (?<person>[123])(?<number>[sp]))?(?: (?<sense>\\d))?$`);

/** What a line of word hints says: "tener verb ind_present 3s | has | har | a", or "name | …".
 *  The translations are in the order of translationsFor. Null when it says nothing. */
export function readLine(line: string, language: string): { key: string | null; lemma: string; partOfSpeech: PartOfSpeech; verb: VerbDetails | null; translation: StoryWord["translation"] } | null {
  const [word = "", ...rest] = line.split("|").map((x) => x.trim());
  const natives = translationsFor(language);
  if (rest.length !== natives.length || rest.some((r) => !r)) return null;
  const translation = Object.fromEntries(natives.map((n, i) => [n, rest[i]!]));
  if (word === "name") return { key: null, lemma: "", partOfSpeech: "other", verb: null, translation };
  const m = LINE.exec(word)?.groups;
  if (!m) return null;
  const verb: VerbDetails | null = m.form
    ? { form: m.form, person: m.person ? (Number(m.person) as 1 | 2 | 3) : null, number: m.number ? (m.number === "p" ? "plural" : "singular") : null }
    : null;
  return { key: `${m.lemma} (${m.pos}${m.sense ? ` ${m.sense}` : ""})`, lemma: m.lemma!, partOfSpeech: m.pos as PartOfSpeech, verb, translation };
}

/** The word hints of a text with what the lexicon says, as the app uses them. Lines or words
 *  that are wrong are left out: the checks tell about those. */
export function wordsOf(shelf: Pick<Shelf, "language" | "lexicon">, lines: Readonly<Record<string, string>>): StoryWords {
  const out: StoryWords = {};
  for (const [written, line] of Object.entries(lines)) {
    const got = readLine(line, shelf.language);
    if (!got) continue;
    const key = asKey(written);
    const { lemma, partOfSpeech, verb, translation } = got;
    if (got.key === null) {
      out[key] = { name: true, lemma: written.split(" @ ")[0]!, partOfSpeech, gender: null, verb, easy: "", synonyms: [], translation };
      continue;
    }
    const entry = shelf.lexicon[got.key];
    if (entry) out[key] = { lemma, partOfSpeech, gender: entry.gender ?? null, verb, easy: entry.easy, synonyms: entry.synonyms, translation };
  }
  return out;
}

export const textWords = (text: Pick<TextFile, "paragraphs">): number => text.paragraphs.reduce((n, p) => n + wordCount(p), 0);

/** The picture of a text at A0, as written. */
export function sceneSvg({ dir }: Pick<Story, "dir">, { scene }: TextFile): string | null {
  const path = scene && join(dir, scene.image.file);
  return path && existsSync(path) ? readFileSync(path, "utf8") : null;
}

/** A thing with its article: "la mesa", "la table", "l’arbre". */
export const withArticle = (article: string, word: string): string => (/['’]$/.test(article) ? article + word : `${article} ${word}`);

/** The width and height that an SVG is drawn in. */
export function sizeOfSvg(svg: string): [number, number] | null {
  const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** The things of a picture as the page shows them, over a picture of any width. */
function sceneOf(shelf: Shelf, dir: string, { text, words }: Story["texts"][number]): Pick<StoryText, "scene"> {
  if (!text.scene) return {};
  const [width, height] = sizeOfSvg(readFileSync(join(dir, text.scene.image.file), "utf8")) ?? [1, 1];
  const hints = wordsOf(shelf, words);
  const percent = (part: number, all: number) => Math.round((1000 * part) / all) / 10;
  return {
    scene: text.scene.words.map(({ article, word, box: [x, y, w, h] }) => ({
      name: withArticle(article, word),
      box: [percent(x, width), percent(y, height), percent(w, width), percent(h, height)],
      translation: hints[word]?.translation ?? {},
    })),
  };
}

/** The texts that are ready to be read, for the list of stories. */
export function indexOf(shelves: readonly Shelf[]): StoryIndex {
  const stories = shelves.flatMap((shelf) =>
    shelf.stories.flatMap(({ dir, file, texts }): StoryCard[] => {
      const ready = texts.filter((t) => t.text.status !== "draft");
      const { file: image, alt } = file.images[0] ?? { file: "", alt: "" };
      if (!ready.length) return [];
      return [{
        id: file.id, language: file.language, category: file.category, title: file.title, image: { file: image, alt },
        texts: ready.map((t) => {
          const { level, text } = t;
          const words = textWords(text);
          return { level, title: text.title, focus: text.grammarFocus.id, group: shelf.grammar[text.grammarFocus.id]!.group, example: text.grammarFocus.example, words, minutes: minutesFor(words, level), ...sceneOf(shelf, dir, t) };
        }),
      }];
    }),
  );
  return { stories, grammar: Object.fromEntries(shelves.map((s) => [s.language, s.grammar])) };
}

const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The page of one text. The rest of it is drawn by src/story-page.ts: what it says depends on
 *  the reader. In the app the script is not the page's own (src/app/reader.ts). */
export function pageOf({ file }: Story, text: TextFile, extension: boolean): string {
  const image = text.scene?.image ?? file.images[0];
  const spans = JSON.stringify(text.focusSpans.map((s) => [s.paragraph, s.start, s.end]));
  const link = (url: string, label: string) => `<a href="${safe(url)}" target="_blank" rel="noopener">${safe(label)}</a>`;
  return `<!doctype html>
<html lang="${file.language}">
<head>
  <meta charset="utf-8">
  <title>${safe(text.title)}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="../../story.css">${extension ? '\n  <link rel="stylesheet" href="../../../content.css">' : ""}
</head>
<body>
  <main>
    <nav id="story-top"></nav>
    <article id="${STORY_ID}" data-spans="${safe(spans)}">
      <h1>${safe(text.title)}</h1>
      <aside id="story-focus"></aside>${
        image
          ? `
      <figure>
        ${text.scene ? '<div class="scene">' : ""}<img src="${safe(image.file)}" alt="${safe(image.alt)}">${text.scene ? '<div id="story-scene"></div></div>\n        <div id="story-thing"></div>' : ""}
${image.own ? "" : `        <figcaption><aside><span id="story-photo"></span> ${link(image.sourceUrl!, image.author!)} · ${link(image.licenceUrl!, image.licence!)}</aside></figcaption>
`}      </figure>`
          : ""
      }
${text.paragraphs.map((p) => `      <p>${safe(p)}</p>`).join("\n")}
    </article>
    <nav id="story-end"></nav>
  </main>${extension ? '\n  <script src="../../story.js"></script>' : ""}
</body>
</html>
`;
}
