// Bundles the web part of the Android app into a folder: Ainos's own page (the home page,
// the hint panel and the background script) and the script for pages being read.
// Usage: node scripts/build-app.mjs <folder>
import * as esbuild from "esbuild";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const out = process.argv[2];
if (!out) throw new Error("Usage: node scripts/build-app.mjs <folder>");
await mkdir(out, { recursive: true });

await esbuild.build({
  entryPoints: { app: "src/app/app.ts", reader: "src/app/reader.ts" },
  outdir: out,
  bundle: true,
  format: "iife",
  target: ["chrome121"],
  minify: true,
  logLevel: "warning",
  plugins: [
    {
      name: "app-config",
      setup: (build) =>
        build.onResolve({ filter: /shared\/config\.ts$/ }, () => ({ path: resolve("src/app/config.ts") })),
    },
  ],
});

// The home page is the extension's, with the app's styles and script. It may only load
// what is in the app and only talk to Anthropic.
const replace = (text, from, to) => {
  if (text.split(from).length !== 2) throw new Error(`home.html should contain this once: ${from}`);
  return text.replace(from, () => to);
};
let html = await readFile("static/home.html", "utf8");
html = replace(html, '<script src="home.js"></script>', '<script src="app.js"></script>');
html = replace(
  html,
  '<link rel="stylesheet" href="home.css">',
  `<link rel="stylesheet" href="home.css">
  <link rel="stylesheet" href="app.css">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src https://api.anthropic.com">`,
);
await writeFile(`${out}/app.html`, html);
await cp("static/home.css", `${out}/home.css`);
await cp("android/app.css", `${out}/app.css`);
await cp("android/assets/start.html", `${out}/start.html`);
