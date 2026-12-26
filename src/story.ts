// The extension's page of a story (dist/stories/…): the same script as on web pages, with what
// belongs to a story around the text.
import "./content.ts";
import { leftIn, sayThing, setChecks } from "./checks.ts";
import { findArticle } from "./page-text.ts";
import { ext } from "./shared/ext.ts";
import type { Request } from "./shared/messages.ts";
import { addressOf } from "./shared/story.ts";
import { viewOf } from "./stories.ts";
import { drawStory } from "./story-page.ts";

const url = addressOf(location);
/** The paragraphs checked by the button, to take that back. */
let checked: string[] = [];

async function finish(on: boolean) {
  const article = findArticle();
  const prints = on ? (article ? leftIn(article) : []) : checked;
  if (prints.length && !(await setChecks(prints, on))) return;
  checked = on ? prints : [];
  const msg: Request = { type: "finish", language: document.documentElement.lang, on, url };
  await ext.runtime.sendMessage(msg);
}

async function draw() {
  const view = await viewOf(url);
  if (view) drawStory(view, { onFinish: (on) => void finish(on), onAll: () => location.assign(ext.runtime.getURL(`home.html#${document.documentElement.lang}`)), onSay: (name) => void sayThing(name) });
}

ext.storage.onChanged.addListener((changes) => {
  if (changes.articles || changes.settings) void draw();
});
void draw();
