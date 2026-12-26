// Runs the Claude provider on the sentences in test/hints/cases.json and prints
// the hints, the automatic checks, time and cost per lookup. Costs real money
// (a few cents for both models). Reads the key from .env, never prints it.
//
// Usage: npm run try-hints -- [haiku|sonnet|both] [es|fr|en]
//        NATIVE=nb npm run try-hints -- haiku en    (translations into Norwegian)
//        LEVEL=A1 npm run try-hints -- haiku        (for a reader at that level)
//        EFFORT=medium npm run try-hints -- haiku   (low is the default)
import { readFile } from "node:fs/promises";
import { claudeProvider, type ClaudeModel, type Effort } from "../src/hints/claude.ts";
import { cleanHints, hintPlan } from "../src/shared/hint-plan.ts";
import { costUsd } from "../src/shared/budget.ts";
import { GAP } from "../src/shared/quiz.ts";
import type { HintResult, VerbDetails } from "../src/shared/types.ts";
import { grammarLine, isNativeCode, LANGUAGES, type LangCode } from "../src/shared/languages.ts";

interface Case {
  language: LangCode;
  sentence: string;
  word: string;
  why: string;
  lemma: string;
  partOfSpeech: string;
  gender: string | null;
  verb: VerbDetails | null;
  /** Context from a flagged lookup (see src/shared/flags.ts); else the sentence alone. */
  paragraph?: string;
  pageTitle?: string;
  heading?: string;
  level?: string;
}

const MODELS: Record<string, ClaudeModel[]> = {
  haiku: ["claude-haiku-5-5"],
  sonnet: ["claude-sonnet-5-5"],
  both: ["claude-haiku-5-5", "claude-sonnet-5-5"],
};

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.error("ANTHROPIC_API_KEY is not set. Put it in .env (see README).");
  process.exit(1);
}
const which = process.argv[2] ?? "both";
const models = MODELS[which];
if (!models) {
  console.error(`Unknown choice "${which}". Use haiku, sonnet or both.`);
  process.exit(1);
}

const all = (JSON.parse(await readFile("test/hints/cases.json", "utf8")) as { cases: Case[] }).cases;
const only = process.argv[3];
const cases = only ? all.filter((c) => c.language === only) : all;
if (!cases.length) {
  console.error(`No test sentences for "${only}". Use es, fr or en.`);
  process.exit(1);
}
const native = isNativeCode(process.env.NATIVE) ? process.env.NATIVE : "en";

/** Hints as chosen in the settings: HINTS=easy,synonyms,translation. */
const hints = process.env.HINTS ? cleanHints(process.env.HINTS.split(","), process.env.LEVEL || "B1") : undefined;

/** Lowercase without accents, for loose comparisons. */
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function checks(c: Case, r: HintResult, level: string): string[] {
  const failed: string[] = [];
  const h1 = fold(`${r.easy ?? ""} ${r.hint1}`);
  // Crude check for "no form of the word": each selected word of 4+ letters,
  // or the stem of each such word in the lemma.
  const words = (s: string) => fold(s).split(/\s+/).filter((w) => w.length >= 4);
  for (const w of words(c.word)) if (h1.includes(w)) failed.push(`hint1 contains "${w}"`);
  for (const w of words(c.lemma)) {
    const stem = w.replace(/se$/, "").slice(0, Math.max(4, w.length - 2));
    if (!words(c.word).some((x) => h1.includes(x)) && h1.includes(stem)) {
      failed.push(`hint1 may contain the word family ("${stem}")`);
    }
  }
  // From B1 up there is an easy line; it is left out when it gave the word away or was in English.
  if (hintPlan(level, hints).easyLine && !r.easy) failed.push("no usable easy line");
  // At A1 there is an explanation in the main language, for the cards; the translation in it is blanked.
  if (hintPlan(level, hints).gloss && !r.gloss) failed.push("no explanation in the main language");
  if (r.gloss?.includes(GAP)) failed.push("the main-language explanation had the translation in it");
  if (r.gloss && r.gloss.split(/\s+/).length > 22) failed.push("the main-language explanation is long");
  if (r.easy && r.easy.split(/\s+/).length > 14) failed.push("the easy line is long");
  if (fold(r.lemma) !== fold(c.lemma)) failed.push(`lemma ${r.lemma}, expected ${c.lemma}`);
  if (r.partOfSpeech !== c.partOfSpeech) failed.push(`part of speech ${r.partOfSpeech}, expected ${c.partOfSpeech}`);
  if ((r.gender ?? null) !== (c.gender ?? null)) failed.push(`gender ${r.gender}, expected ${c.gender}`);
  const got = JSON.stringify(r.verb);
  const want = JSON.stringify(c.verb);
  if (got !== want) failed.push(`verb ${got}, expected ${want}`);
  return failed;
}

for (const model of models) {
  const effort = (process.env.EFFORT ?? "low") as Effort;
  const provider = claudeProvider(apiKey, model, effort);
  let passed = 0;
  let totalMs = 0;
  let totalUsd = 0;
  let maxInput = 0;
  console.log(`\n=== ${model}, effort ${effort}, level ${process.env.LEVEL || "of each case, or B1"} ===`);
  for (const c of cases) {
    const started = performance.now();
    try {
      const level = process.env.LEVEL || c.level || "B1";
      const { result, usage } = await provider.getHints({
        word: c.word,
        sentence: c.sentence,
        paragraph: c.paragraph ?? c.sentence,
        pageTitle: c.pageTitle ?? "",
        heading: c.heading ?? "",
        language: c.language,
        level,
        native,
        ...(hints ? { hints } : {}),
      });
      const ms = performance.now() - started;
      const usd = usage ? costUsd(model, usage) : 0;
      totalMs += ms;
      totalUsd += usd;
      maxInput = Math.max(maxInput, usage?.inputTokens ?? 0);
      const failed = checks(c, result, level);
      if (!failed.length) passed++;
      console.log(`\n[${c.language}] ${c.word}  (${c.why})`);
      console.log(`  ${c.sentence}`);
      if (result.easy) console.log(`  0: ${result.easy}`);
      const steps = [result.hint1, result.hint2.join(", "), result.hint3];
      steps.filter(Boolean).forEach((s, i) => console.log(`  ${i + 1}: ${s}`));
      if (result.gloss) console.log(`  on cards: ${result.gloss}`);
      console.log(`  ${grammarLine(LANGUAGES[c.language], result)}`);
      console.log(
        `  ${(ms / 1000).toFixed(1)} s, ${usage?.inputTokens} in / ${usage?.outputTokens} out, $${usd.toFixed(5)}`,
      );
      console.log(failed.length ? `  CHECK: ${failed.join("; ")}` : "  checks ok");
    } catch (err) {
      console.log(`\n${c.word}: ERROR ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  const n = cases.length;
  console.log(
    `\n${model}: ${passed}/${n} passed the automatic checks, ` +
      `average ${(totalMs / n / 1000).toFixed(1)} s and $${(totalUsd / n).toFixed(5)} per lookup, ` +
      `total $${totalUsd.toFixed(4)}, largest input ${maxInput} tokens`,
  );
}
