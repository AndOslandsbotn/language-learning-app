// Bundles the TypeScript sources into dist/, which is the folder you load
// into the browser. Usage: node scripts/build.mjs [--watch]
import * as esbuild from "esbuild";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { buildStories } from "./stories.mjs";

const watch = process.argv.includes("--watch");

await mkdir("dist", { recursive: true });
await cp("static", "dist", { recursive: true });
await buildStories("dist/stories", true);

// The extension has the Android app's version number, which is raised for each new version.
const version = /android:versionName="(\d+(?:\.\d+)*)"/.exec(await readFile("android/AndroidManifest.xml", "utf8"))?.[1];
if (!version) throw new Error("No versionName in android/AndroidManifest.xml");
const manifest = JSON.parse(await readFile("static/manifest.json", "utf8"));
await writeFile("dist/manifest.json", `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);

const options = {
  entryPoints: {
    background: "src/background.ts",
    content: "src/content.ts",
    home: "src/home/home.ts",
    popup: "src/popup/popup.ts",
    "stories/story": "src/story.ts",
  },
  outdir: "dist",
  bundle: true,
  format: "iife",
  target: ["chrome121", "firefox121"],
  sourcemap: true,
  // The Anthropic SDK is large (about 1.7 MB of source); minified it is ~460 KB.
  minify: true,
  logLevel: "info",
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
