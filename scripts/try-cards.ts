// Prints the flashcard texts Claude writes for a few common words, to read whether they are
// easy enough. One call per run: about $0.002. Reads the key from .env, never prints it.
//
// Usage: npm run try-cards                      (Spanish, written for A1)
//        LEVEL=A2 npm run try-cards -- fr       (the code of the language; the level the texts are for)
//        NATIVE=en npm run try-cards            (what a reader at A1 gets: explanations in the main language)
import { CARD_MODEL, cardTextsWithClaude } from "../src/hints/claude.ts";
import { costUsd } from "../src/shared/budget.ts";
import { isLangCode, isNativeCode, LANGUAGE_CODES, LANGUAGES, type LangCode } from "../src/shared/languages.ts";
import type { LookupRecord, PartOfSpeech } from "../src/shared/types.ts";

type Word = [form: string, lemma: string, type: PartOfSpeech, translation: string];
const WORDS: Record<LangCode, Word[]> = {
  es: [
    ["puente", "puente", "noun", "bridge"],
    ["obras", "obra", "noun", "construction works"],
    ["alcalde", "alcalde", "noun", "mayor"],
    ["deuda", "deuda", "noun", "debt"],
    ["anunció", "anunciar", "verb", "he announced"],
    ["crecieron", "crecer", "verb", "they grew"],
    ["cansado", "cansado", "adjective", "tired"],
    ["escaso", "escaso", "adjective", "scarce"],
    ["todavía", "todavía", "adverb", "still"],
    ["a menudo", "a menudo", "phrase", "often"],
  ],
  fr: [
    ["pont", "pont", "noun", "bridge"],
    ["travaux", "travail", "noun", "construction works"],
    ["maire", "maire", "noun", "mayor"],
    ["dette", "dette", "noun", "debt"],
    ["annonçait", "annoncer", "verb", "he was announcing"],
    ["fatigué", "fatigué", "adjective", "tired"],
    ["rare", "rare", "adjective", "scarce"],
    ["souvent", "souvent", "adverb", "often"],
  ],
  en: [
    ["bridge", "bridge", "noun", "puente"],
    ["mayor", "mayor", "noun", "alcalde"],
    ["debt", "debt", "noun", "deuda"],
    ["announced", "announce", "verb", "anunció"],
    ["grew", "grow", "verb", "creció"],
    ["tired", "tired", "adjective", "cansado"],
    ["scarce", "scarce", "adjective", "escaso"],
    ["still", "still", "adverb", "todavía"],
  ],
  it: [
    ["ponte", "ponte", "noun", "bridge"],
    ["sindaco", "sindaco", "noun", "mayor"],
    ["debiti", "debito", "noun", "debts"],
    ["ha annunciato", "annunciare", "verb", "has announced"],
    ["stanco", "stanco", "adjective", "tired"],
    ["scarso", "scarso", "adjective", "scarce"],
    ["ancora", "ancora", "adverb", "still"],
    ["di solito", "di solito", "phrase", "usually"],
  ],
  sv: [
    ["bron", "bro", "noun", "the bridge"],
    ["borgmästaren", "borgmästare", "noun", "the mayor"],
    ["skulder", "skuld", "noun", "debts"],
    ["meddelade", "meddela", "verb", "announced"],
    ["trötta", "trött", "adjective", "tired"],
    ["knapp", "knapp", "adjective", "scarce"],
    ["fortfarande", "fortfarande", "adverb", "still"],
    ["tycker om", "tycka om", "phrase", "likes"],
  ],
  nb: [
    ["broen", "bro", "noun", "the bridge"],
    ["ordføreren", "ordfører", "noun", "the mayor"],
    ["gjelden", "gjeld", "noun", "the debt"],
    ["kunngjorde", "kunngjøre", "verb", "announced"],
    ["trøtte", "trøtt", "adjective", "tired"],
    ["knapp", "knapp", "adjective", "scarce"],
    ["fortsatt", "fortsatt", "adverb", "still"],
    ["er glad i", "være glad i", "phrase", "loves"],
  ],
  de: [
    ["Brücken", "Brücke", "noun", "bridges"],
    ["Bürgermeisterin", "Bürgermeisterin", "noun", "the mayor"],
    ["Schulden", "Schuld", "noun", "debts"],
    ["kündigte", "ankündigen", "verb", "announced"],
    ["müden", "müde", "adjective", "tired"],
    ["knapp", "knapp", "adjective", "scarce"],
    ["trotzdem", "trotzdem", "adverb", "still"],
    ["auf jeden Fall", "auf jeden Fall", "phrase", "in any case"],
  ],
};

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.error("ANTHROPIC_API_KEY is not set. Put it in .env (see README).");
  process.exit(1);
}
const code = process.argv[2] ?? "es";
if (!isLangCode(code)) {
  console.error(`Unknown language "${code}". Use ${LANGUAGE_CODES.join(", ")}.`);
  process.exit(1);
}
const level = process.env.LEVEL || "A1";
const native = isNativeCode(process.env.NATIVE) ? process.env.NATIVE : undefined;
const requests = WORDS[code].map(([formSeen, lemma, partOfSpeech, translation]) => ({
  lookup: {
    id: formSeen, at: "", url: "", language: code, formSeen, lemma, partOfSpeech, gender: null, verb: null,
    hintsShown: 3, translation, native: code === "en" ? "es" : "en",
  } satisfies LookupRecord,
  known: "",
  bad: [],
}));
const { texts, usage } = await cardTextsWithClaude(apiKey, LANGUAGES[code], requests, level, native);
console.log(native ? `\nExplanations in ${native}, for a reader at A1\n` : `\nTexts for ${level}\n`);
for (const { lookup } of requests) {
  const t = texts.get(lookup.id);
  console.log(`${lookup.formSeen}  (${lookup.translation})`);
  console.log(t && native ? `  ${t.explanation}\n` : t ? `  explanation: ${t.explanation}\n  synonyms:    ${t.synonyms.join(", ") || "-"}\n  gap:         ${t.gap || "(not usable)"}\n` : "  not usable: in the wrong language, too long, or with the word itself\n");
}
console.log(`${usage.inputTokens} in / ${usage.outputTokens} out, $${costUsd(CARD_MODEL, usage).toFixed(5)}`);
