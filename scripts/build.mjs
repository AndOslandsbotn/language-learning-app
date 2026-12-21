// Bundles the TypeScript sources into dist/, which is the folder you load
// into the browser. Usage: node scripts/build.mjs [--watch]
import * as esbuild from "esbuild";
import { cp, mkdir } from "node:fs/promises";

const watch = process.argv.includes("--watch");

await mkdir("dist", { recursive: true });
await cp("static", "dist", { recursive: true });

const options = {
  entryPoints: {
    background: "src/background.ts",
    content: "src/content.ts",
    home: "src/home/home.ts",
    popup: "src/popup/popup.ts",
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
