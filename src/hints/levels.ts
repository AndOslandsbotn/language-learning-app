// How to write an explanation for a reader at each CEFR level. The user chooses the
// level; both prompts (hints and flashcards) include only the rules of that level.
import { LEVELS } from "../shared/languages.ts";

type Level = (typeof LEVELS)[number];

interface LevelRules {
  explanation: string;
  synonyms: string;
}

const RULES: Record<Level, LevelRules> = {
  A1: {
    explanation: `A complete beginner. One sentence of at most 10 words, in the present tense, with one main verb and no subordinate clause beyond a simple "that" or "where". Use only the few hundred most common everyday words (people, food, home, body, work, time, be, have, go, do, big, good). A concrete typical example is better than a definition.`,
    synonyms: "Give one or two, only very common words.",
  },
  A2: {
    explanation: `A beginner. One or two short sentences, at most 15 words in all. Use common everyday words, the present or a simple past tense, and only simple connectors such as "and", "but", "because", "when". No abstract, formal or technical words.`,
    synonyms: "Give one to three, common everyday words.",
  },
  B1: {
    explanation: `An intermediate reader. One or two ordinary sentences, at most 20 words in all. Use everyday vocabulary, and avoid rare, formal, literary and technical words. Do not write as for a beginner.`,
    synonyms: "Give two to four, words in general use.",
  },
  B2: {
    explanation: `An upper-intermediate reader, who finds childish explanations useless. At most 25 words. Write naturally and precisely, like a good dictionary for learners, with general and abstract vocabulary and normal sentence structure. Avoid only rare and highly technical words.`,
    synonyms: "Give two to four, preferring the most precise ones over the most basic ones.",
  },
  C1: {
    explanation: `An advanced reader. At most 30 words. Write as a dictionary for native speakers would: exact, with the full general vocabulary, and with the nuance, register or connotation when it matters here. Do not simplify.`,
    synonyms: "Give two to four, including less common words that match the nuance and register.",
  },
  C2: {
    explanation: `A reader close to a native speaker. At most 30 words. Write as an unabridged dictionary for native speakers would: concise and exact, with what sets this word apart from its near-synonyms (nuance, register, connotation). Do not simplify.`,
    synonyms: "Give two to four, including rarer or literary words that match the nuance and register.",
  },
};

/** The rules for a level; an unknown one counts as B1. */
export const levelRules = (level: string): LevelRules => RULES[(LEVELS as readonly string[]).includes(level) ? (level as Level) : "B1"];
