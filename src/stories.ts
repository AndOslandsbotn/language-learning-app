// The graded stories in this app: their list, their word hints and which are finished. The
// files are the app's own (scripts/stories.mjs); nothing here uses the internet.
import { ext } from "./shared/ext.ts";
import { articleId } from "./shared/reading.ts";
import { getArticles } from "./shared/storage.ts";
import { storyAt, storyPath, storyUrl, storyView, type StoryIndex, type StoryPlace, type StoryView, type StoryWords } from "./shared/story.ts";

const read = async (path: string): Promise<unknown> => {
  const res = await fetch(ext.runtime.getURL(`stories/${path}`));
  if (!res.ok) throw new Error(`No story file ${path}`);
  return res.json();
};

let index: Promise<StoryIndex> | null = null;
export function storyIndex(): Promise<StoryIndex> {
  index ??= read("index.json") as Promise<StoryIndex>;
  index.catch(() => (index = null));
  return index;
}

/** The word hints of a text; null when there is no such text. */
export const storyWords = (place: StoryPlace): Promise<StoryWords | null> =>
  (read(`${storyPath(place)}.json`) as Promise<StoryWords>).catch(() => null);

/** The texts that the user has finished, by storyPath. */
export async function finishedStories({ stories }: StoryIndex): Promise<Set<string>> {
  const articles = await getArticles();
  const places = stories.flatMap(({ id, language, texts }) => texts.map(({ level }) => ({ id, language, level })));
  const done = await Promise.all(places.map(async (p) => Boolean(articles[(await articleId(storyUrl(p))) ?? ""]?.finished)));
  return new Set(places.filter((_, i) => done[i]).map(storyPath));
}

/** What the page of a story shows around its text. */
export async function viewOf(url: string): Promise<StoryView | null> {
  const place = storyAt(url);
  if (!place) return null;
  const all = await storyIndex();
  return storyView(all, place, await finishedStories(all));
}
