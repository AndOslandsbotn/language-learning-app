// Puts the graded stories into a build: a page, a picture and the word hints for each, and the
// list of all. `extension`: its pages have a script of their own; in the app that is reader.ts.
import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { indexOf, pageOf, readShelves, wordsOf } from "./story-files.ts";

export async function buildStories(out, extension) {
  const shelves = readShelves();
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "index.json"), JSON.stringify(indexOf(shelves)));
  await cp("static/story.css", join(out, "story.css"));
  for (const shelf of shelves) {
    for (const story of shelf.stories) {
      const ready = story.texts.filter((t) => t.text.status !== "draft");
      if (!ready.length) continue;
      const to = join(out, shelf.language, story.file.id);
      await mkdir(to, { recursive: true });
      for (const image of [...story.file.images, ...ready.flatMap((t) => t.text.scene?.image ?? [])]) await cp(join(story.dir, image.file), join(to, image.file));
      for (const { level, text, words } of ready) {
        const name = join(to, level.toLowerCase());
        await writeFile(`${name}.html`, pageOf(story, text, extension));
        await writeFile(`${name}.json`, JSON.stringify(wordsOf(shelf, words)));
      }
    }
  }
}
