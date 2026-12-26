// Checks all graded stories and prints a short report. Usage: npm run check-stories
import { statSync } from "node:fs";
import { join } from "node:path";
import { checkStory, checkText, type Report } from "./story-check.ts";
import { readShelves, sceneSvg } from "./story-files.ts";

const sizeIn = (dir: string) => (file: string) => {
  try {
    return statSync(join(dir, file)).size;
  } catch {
    return null;
  }
};
const reports: (Report & { status?: string })[] = readShelves().flatMap((shelf) =>
  shelf.stories.flatMap((story) => [
    checkStory(story, shelf.language, sizeIn(story.dir)),
    ...story.texts.map(({ level, text, words }) => ({ ...checkText(shelf, story.file, level, text, words, sceneSvg(story, text)), status: text.status })),
  ]),
);
for (const { name, fails, warnings, notes, status } of reports) {
  console.log(`${fails.length ? "FAIL" : "ok  "} ${name}${status ? ` (${status})` : ""}`);
  for (const f of fails) console.log(`     FAIL ${f}`);
  for (const w of warnings) console.log(`     warn ${w}`);
  for (const n of notes) console.log(`          ${n}`);
}
if (reports.some((r) => r.fails.length)) process.exitCode = 1;
