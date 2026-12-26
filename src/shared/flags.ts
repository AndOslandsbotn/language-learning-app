// Turns flagged lookups into test cases for scripts/try-hints.ts. The expected
// grammar is filled in from the reply as a starting point: check it by hand
// before adding a case to test/hints/cases.json. Pure functions.
import type { FlagReason, FlagRecord, FlagRequest } from "./types.ts";

export const FLAG_REASON_NAMES: Record<FlagReason, string> = {
  gives_away: "gives the answer away",
  wrong_meaning: "wrong meaning",
  wrong_grammar: "wrong grammar",
  other: "other",
};

/** Only what a flag may keep: the paragraph, page title and heading go to Claude for
 *  the hints, but are never stored. */
export const keptRequest = ({ word, sentence, language, level }: FlagRequest): FlagRequest => ({
  word,
  sentence,
  language,
  level,
});

export function toTestCases(flags: FlagRecord[]) {
  return {
    note:
      "Exported from flagged hints. lemma, partOfSpeech, gender and verb are copied from the reply " +
      "that was flagged: correct them before adding a case to test/hints/cases.json.",
    // An explanation flagged on a flashcard has no sentence, so it makes no test case.
    cases: flags.filter((f) => f.request.sentence).map((f) => ({
      language: f.request.language,
      sentence: f.request.sentence,
      word: f.request.word,
      why: [f.reasons.map((r) => FLAG_REASON_NAMES[r]).join(", "), f.note].filter(Boolean).join(": "),
      lemma: f.result.lemma,
      partOfSpeech: f.result.partOfSpeech,
      gender: f.result.gender,
      verb: f.result.verb,
      level: f.request.level,
      flagged: {
        at: f.at,
        url: f.url,
        model: f.model,
        hint1: f.result.hint1,
        ...(f.result.easy ? { easy: f.result.easy } : {}),
        ...(f.result.gloss ? { gloss: f.result.gloss } : {}),
        hint2: f.result.hint2,
        hint3: f.result.hint3,
      },
    })),
  };
}
