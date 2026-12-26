// The graded stories on a language's page: a card for each, with its levels and which are finished.
import { APP_TEXT, type AppText } from "../shared/app-text.ts";
import { appCode, type LangCode } from "../shared/languages.ts";
import { CATEGORIES, filterStories, GRAMMAR_GROUPS, inOrder, NO_FILTER, progressOf, STORY_LEVELS, storyPath, textToOpen, type Finished, type StoryCard, type StoryFilter } from "../shared/story.ts";
import { finishedStories, storyIndex } from "../stories.ts";
import { $, make } from "./dom.ts";

let filter: StoryFilter = NO_FILTER;
let shownFor: LangCode | null = null;
/** More of them only when asked for. */
const FEW = 4;
let all = false;

/** Draws the stories of a language on its page. `level`: the user's. False when it has none. */
export async function drawStories(code: LangCode, level: string): Promise<boolean> {
  const text = APP_TEXT[appCode(code)];
  const t = text.story;
  const index = await storyIndex().catch(() => null);
  const stories = index?.stories.filter((s) => s.language === code) ?? [];
  if (!index || !stories.length) return false;
  const finished = await finishedStories(index);
  if (shownFor !== code) [filter, all] = [NO_FILTER, false];
  shownFor = code;
  const again = (change: Partial<StoryFilter>) => {
    filter = { ...filter, ...change };
    void drawStories(code, level);
  };
  $("stories-title").textContent = t.title;
  $("stories-progress").textContent = progressOf(stories, finished).map((p) => t.progress(p.level, p.done, p.all)).join(" · ");
  $("stories-intro").textContent = t.intro;

  // Only what gives a choice.
  const levels = STORY_LEVELS.filter((l) => stories.some((s) => s.texts.some((x) => x.level === l)));
  const categories = CATEGORIES.filter((c) => stories.some((s) => s.category === c));
  const groups = GRAMMAR_GROUPS.filter((g) => stories.some((s) => s.texts.some((x) => x.group === g)));
  const box = $("stories-filters");
  box.hidden = stories.length < 2;
  const row = make("div", "", "joined");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", t.level);
  row.append(
    ...["", ...levels].map((level) => {
      const b = make("button", level || t.any);
      b.type = "button";
      b.setAttribute("aria-pressed", String(filter.level === level));
      b.addEventListener("click", () => again({ level }));
      return b;
    }),
  );
  const choice = (label: string, now: string, options: Iterable<readonly [string, string]>, pick: (value: string) => void) => {
    const field = make("label", label);
    const select = make("select");
    for (const [value, name] of [["", t.any] as const, ...options]) {
      const o = make("option", name);
      o.value = value;
      select.append(o);
    }
    select.value = now;
    select.addEventListener("change", () => pick(select.value));
    field.append(select);
    return field;
  };
  box.replaceChildren(
    ...(levels.length > 1 ? [row] : []),
    ...(categories.length > 1 ? [choice(t.category, filter.category, categories.map((c) => [c, t.categories[c]] as const), (category) => again({ category }))] : []),
    ...(groups.length > 1 ? [choice(t.grammar, filter.group, groups.map((g) => [g, t.groups[g]] as const), (group) => again({ group }))] : []),
  );

  const shown = inOrder(filterStories(stories, box.hidden ? NO_FILTER : filter), level, finished);
  const cards = make("div", "", "story-cards");
  cards.append(...(all ? shown : shown.slice(0, FEW)).map((s) => card(s, level, finished, text)));
  $("stories-list").replaceChildren(shown.length ? cards : make("p", t.none, "hint"));
  const more = $("stories-more");
  more.hidden = all || shown.length <= FEW;
  more.textContent = t.showAll(shown.length);
  more.onclick = () => {
    all = true;
    void drawStories(code, level);
  };
  return true;
}

function card(story: StoryCard, level: string, finished: Finished, { story: t }: AppText): HTMLElement {
  const path = (x: StoryCard["texts"][number]) => `stories/${storyPath({ ...story, level: x.level })}.html`;
  const out = make("article", "", "story-card");
  const main = make("a");
  main.href = path(textToOpen(story, level, finished));
  const picture = make("img");
  picture.src = `stories/${story.language}/${story.id}/${story.image.file}`;
  picture.alt = "";
  picture.loading = "lazy";
  const title = make("h3", story.title);
  title.lang = story.language;
  main.append(picture, title, make("p", t.categories[story.category], "hint"));
  const levels = make("div", "", "story-levels");
  levels.append(
    ...story.texts.map((x) => {
      const done = finished.has(storyPath({ ...story, level: x.level }));
      const a = make("a", `${x.level} `);
      a.href = path(x);
      const state = make("span", done ? "✓" : "○", done ? "done" : "");
      if (done) state.setAttribute("aria-label", t.finished);
      else state.setAttribute("aria-hidden", "true");
      a.append(state, make("small", t.minutes(x.minutes)));
      return a;
    }),
  );
  out.append(main, levels);
  return out;
}
