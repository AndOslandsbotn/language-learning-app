// All verbs the app comes with, by language, with their tables: free and without internet.
import { AVOIR, ETRE, HABER, type PackedTable } from "../conjugate.ts";
import type { LangCode } from "../languages.ts";
import { ruleTable } from "../rules.ts";
import { wordListOf } from "../word-list.ts";
import { EN_VERBS } from "./en.ts";
import { ES_VERBS } from "./es.ts";
import { FR_VERBS } from "./fr.ts";
import { MORE_VERBS, REGULAR_VERBS } from "./more.ts";

/** Tables written out; those of the other languages all come from the rules (ruleTable). */
export const BUILT_IN_VERBS: Partial<Record<LangCode, Record<string, PackedTable>>> = {
  es: { ...MORE_VERBS.es, ...ES_VERBS, haber: HABER },
  fr: { ...MORE_VERBS.fr, ...FR_VERBS, avoir: AVOIR, être: ETRE },
  en: EN_VERBS,
};

/** The tables of these verbs that the rules can make. */
export function ruled(code: LangCode, lemmas: Iterable<string>): Record<string, PackedTable> {
  return Object.fromEntries([...lemmas].flatMap((v) => {
    const table = ruleTable(code, v);
    return table ? [[v, table]] : [];
  }));
}

const listed: Partial<Record<LangCode, readonly string[]>> = REGULAR_VERBS;
/** Verbs that the word list has only in phrases (stare bene). */
const ALSO: Partial<Record<LangCode, readonly string[]>> = { it: ["stare"] };
const listedVerbs = (code: LangCode) => [...(ALSO[code] ?? []), ...wordListOf(code).words.filter((w) => w.partOfSpeech === "verb").map((w) => w.lemma)];

export const verbsOfApp = (code: LangCode): Record<string, PackedTable> =>
  ({ ...ruled(code, listed[code] ?? listedVerbs(code)), ...BUILT_IN_VERBS[code] });
