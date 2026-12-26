// The dictionary word of a form in text, so that casa and casas count as one word. Free: from the
// app's own word list and verb tables. Pure functions, but too big for pages: only for the background.
import { plainVerb } from "./conjugate.ts";
import { buildVerbIndex, findVerbs, type VerbIndex } from "./find-verb.ts";
import { isLangCode, LANGUAGES, type LangCode } from "./languages.ts";
import { verbsOfApp } from "./verbs/all.ts";
import { listed, wordsLike } from "./word-list.ts";

const indexes = new Map<LangCode, VerbIndex>();
/** The forms of all verbs the app came with; made at the first question, then kept. */
export function verbIndexOf(code: LangCode): VerbIndex {
  let index = indexes.get(code);
  if (!index) indexes.set(code, (index = buildVerbIndex(LANGUAGES[code], verbsOfApp(code))));
  return index;
}

/** How two names of one word are compared: levantarse is levantar. */
export const lemmaKey = (language: string, lemma: string): string => (isLangCode(language) ? plainVerb(language, lemma.toLowerCase()) : lemma.toLowerCase());

function find(code: LangCode, form: string): string {
  const inList = wordsLike(code, form);
  // A dictionary form stands for itself: casa is a house, not a form of casar.
  const word = (inList.find((f) => !f.kind) ?? inList[0])?.word;
  if (word) return lemmaKey(code, word.lemma);
  const rank = (lemma: string) => listed(code, lemma, "verb")?.rank ?? Infinity;
  const verbs = findVerbs(LANGUAGES[code], form, verbIndexOf(code)).map((v) => v.lemma);
  // fue is a form of ser and of ir: the more common one.
  return lemmaKey(code, verbs.reduce((a, b) => (rank(b) < rank(a) ? b : a), verbs[0] ?? form));
}

const found = new Map<string, string>();
/** The dictionary word this form most likely belongs to; the form itself when the app doesn't know it. */
export function lemmaOf(language: string, form: string): string {
  if (!isLangCode(language)) return form;
  const key = `${language}:${form}`;
  let lemma = found.get(key);
  if (lemma === undefined) found.set(key, (lemma = find(language, form)));
  return lemma;
}
