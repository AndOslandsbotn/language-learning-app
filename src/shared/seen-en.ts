// Which tense an English verb is in, from the words before it: "have been going", "did you
// go". The form alone says little: "gone" is in eight tenses. A pure function.
import { EN_COMPOUND } from "./conjugate.ts";
import type { Place } from "./find-verb.ts";

const words = (s: string) => s.split(" ");
const AUXILIARY = new Set(words("am is are was were be been have has had will would 'd 's"));
/** After these comes the base form of the verb, which has no tense of its own. */
const BEFORE_BASE = new Set(words("to do does did can could may might must shall should let lets"));
const BETWEEN = new Set(words("not never always already just also still ever often usually really only now even soon probably"));
/** Subject pronouns, with their places in the table. */
const SUBJECTS: Record<string, readonly number[]> = { i: [0], you: [1, 4], he: [2], she: [2], it: [2], we: [3], they: [5] };

function tokens(text: string): string[] {
  const plain = text.toLowerCase().normalize("NFC").replace(/’/g, "'")
    .replace(/\bwon't\b/g, "will not").replace(/\b(can't|cannot)\b/g, "can not").replace(/n't\b/g, " not")
    .replace(/'ll\b/g, " will").replace(/'ve\b/g, " have").replace(/'re\b/g, " are").replace(/'m\b/g, " am");
  return plain.match(/'[ds]\b|[\p{L}\p{M}]+|[.,;:!?]/gu) ?? [];
}

const isBetween = (w: string | undefined) => !!w && (BETWEEN.has(w) || /..ly$/.test(w));

/** The auxiliaries before a verb, and the word before those; `subject` when that is a pronoun. */
function before(list: readonly string[], at: number) {
  const chain: string[] = [];
  let i = at - 1;
  for (; i >= 0; i--) {
    const w = list[i]!;
    if (isBetween(w)) continue;
    if (AUXILIARY.has(w)) chain.unshift(w);
    else break;
  }
  const subject = SUBJECTS[list[i] ?? ""];
  // A question: the first auxiliary is before the subject.
  const first = list[i - 1] ?? "";
  if (subject && (!chain.length || chain[0] === "be" || chain[0] === "been" || chain[0] === "have") && (AUXILIARY.has(first) || BEFORE_BASE.has(first))) {
    return AUXILIARY.has(first) ? { chain: [first, ...chain], word: "", subject } : { chain, word: first, subject };
  }
  return { chain, word: list[i] ?? "", subject };
}

/** The places in the table that fit the sentence; none when the verb has no tense there. */
export function seenInEnglish(places: readonly Place[], word: string, sentence: string): Place[] {
  const list = tokens(sentence);
  const own = tokens(word).filter((w) => w !== "not").at(-1);
  const at = own ? list.indexOf(own) : -1;
  const finite = places.filter((p) => p.person !== null);
  /** The subjunctive looks like another tense: it is only named when nothing else fits. */
  const plain = (all: Place[]) => {
    const usual = all.filter((p) => !p.form.startsWith("subj_"));
    return usual.length ? usual : all;
  };
  if (at < 0) return plain(finite);
  const { chain, word: lead, subject } = before(list, at);
  if (BEFORE_BASE.has(lead)) return [];
  if (chain.length) {
    const forms = new Set(places.filter((p) => p.person === null).map((p) => p.form));
    const read = (had: string, has: string) => chain.map((w) => (w === "'d" ? had : w === "'s" ? has : w)).join(" ");
    const ways = new Set([read("had", "has"), read("would", "is")]);
    return Object.entries(EN_COMPOUND).flatMap(([form, [aux, verb]]) => {
      const each = aux.split("|");
      return forms.has(verb) ? [0, 1, 2, 3, 4, 5].filter((i) => ways.has(each[i] ?? each[0]!)).map((person) => ({ form, person })) : [];
    });
  }
  const orders = finite.filter((p) => p.form === "imperative");
  if (orders.length && (!lead || lead === "please" || /[.;:!?]/.test(lead))) return orders;
  if (!subject) return own === "were" && /\b(if|wish|though)\b/i.test(sentence) ? finite : plain(finite);
  // "he put" is past: the present would be "he puts".
  const fits = new Set(finite.filter((p) => p.form !== "imperative" && subject.includes(p.person!)).map((p) => p.form));
  const left = finite.filter((p) => fits.has(p.form));
  return own === "were" && /\b(if|wish|though)\b/i.test(sentence) ? left : plain(left);
}
