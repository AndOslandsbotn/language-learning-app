// Stand-in until the hint-engine agent builds the Claude provider.
// Lets the selection -> popup -> "More" flow be tried without an API key or cost.
import type { HintProvider } from "./provider.ts";

export const placeholderProvider: HintProvider = {
  model: null,
  maxOutputTokens: 0,
  fixedPromptTokens: 0,
  placeholder: true,
  async getHints(req) {
    return {
      usage: null,
      result: {
        hint1: `(Pista 1 de ejemplo para «${req.word}»: el motor de pistas aún no está hecho.)`,
        hint2: ["(sinónimo 1)", "(sinónimo 2)"],
        hint3: "(English translation will appear here)",
        lemma: req.word.toLowerCase(),
        partOfSpeech: "other",
        verb: null,
      },
    };
  },
};
