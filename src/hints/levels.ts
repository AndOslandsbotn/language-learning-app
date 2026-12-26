// How to write an explanation for a reader at each CEFR level. The user chooses the
// level; both prompts (hints and flashcards) include only the rules of that level.
import { LEVELS, NATIVES, type Language, type NativeCode } from "../shared/languages.ts";

type Level = (typeof LEVELS)[number];

interface LevelRules {
  explanation: string;
  synonyms: string;
}

/** What every explanation is, at every level and in either language (Andreas decided this). */
export const DEFINITION = `It is a definition, as in a dictionary: it says what the word itself means, in its dictionary form: a verb in the infinitive, a noun in the singular, never the tense, person or number that was met. Start with the definition itself, without "it means" or "this word". Say first what kind of thing, action or quality it is, then what sets it apart from others of that kind. Define a verb as an action and an adjective as a quality. For a word that is hard to define by itself, such as an auxiliary verb, a preposition or a conjunction, say what people use it for, like "used to say that...". No riddles, no lists of examples instead of a definition, and nothing about the page or the people in the sentence.`;

const RULES: Record<Level, LevelRules> = {
  A1: {
    explanation: `A complete beginner, in the first weeks of a course, who gives up at the first unknown word. One or two sentences of at most 6 words each, in the present tense, with no subordinate clauses. Use only words from the first weeks: family, food, home, body, animals, colours, numbers, days, be, have, go, do, eat, want, see, big, small, good. Define it as a first dictionary for small children does, with the simplest words there are. Good examples: EXAMPLES.`,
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

/** How to explain in the reader's main language. Used for hints and flashcards. */
export function glossRules(lang: Language, native: NativeCode): string {
  const { inPrompt: N, glossExample } = NATIVES[native];
  return `For a reader who knows ${N} well but hardly any ${lang.englishName}. One sentence of at most 18 words, plain and concrete. ${DEFINITION} It is a hint and not the answer: it must not contain the translation, another form of it, a word from the same family, or any other single ${N} word that could stand as the translation. A good example, for the word that means "${glossExample[0]}": "${glossExample[1]}" Only ${N}.`;
}

/** The rules for a level; an unknown one counts as B1. The examples are in the language
 *  being learned: after English ones Claude wrote whole explanations in English. */
export function levelRules(level: string, lang: Language): LevelRules {
  const rules = RULES[(LEVELS as readonly string[]).includes(level) ? (level as Level) : "B1"];
  const examples = lang.examples.easy.map(([word, text]) => `"${text}" for "${word}"`).join(", ");
  return { ...rules, explanation: rules.explanation.replace("EXAMPLES", examples) };
}
