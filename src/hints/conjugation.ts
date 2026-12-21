// Prompt and reply format for a verb's conjugation table. Claude gives only the
// simple forms; src/shared/conjugate.ts builds the compound tenses. No SDK here.
import type { Language } from "../shared/languages.ts";
import { simpleForms } from "../shared/conjugate.ts";

export function conjugationPrompt(lang: Language): string {
  const finite = simpleForms(lang).filter((f) => f.finite);
  const other = simpleForms(lang).filter((f) => !f.finite);
  const list = (fs: typeof finite) => fs.map((f) => `  ${f.code}: ${f.name}`).join("\n");
  const L = lang.englishName;
  const notes =
    lang.code === "en"
      ? `- ind_present and ind_past: British spelling where it differs.
- imperative: "" for every person but the 2nd singular.
- infinitive: without "to".`
      : lang.code === "es"
      ? `- Standard Spanish of Spain: the 2nd person plural is vosotros; usted and ustedes are the 3rd person.
- subj_imperfect: the -ra form only (dijera), never the -se form.
- imperative: affirmative forms; "" for the 1st person singular.
- Pronominal verbs (ending in -se) include the reflexive pronoun in every form: me acuerdo, acuérdate, acordándose, acordarse. The participle has no pronoun: acordado.`
      : `- imperative: affirmative forms for tu, nous and vous; "" for the 1st and 3rd persons.
- Pronominal verbs (se rendre, s'appeler) include the reflexive pronoun, elided where French requires it: me rends, m'appelle, rends-toi, se rendant. The past participle has no pronoun: rendu.
- past_participle: masculine singular.
- auxiliary: the auxiliary of the compound tenses, avoir or être. Pronominal verbs: être.`;
  return `Conjugate a ${L} verb. Give only the simple forms listed below; the compound tenses are built elsewhere.

Forms with person: an array of exactly 6 strings, in this order: 1st person singular, 2nd singular, 3rd singular, 1st plural, 2nd plural, 3rd plural. No subject pronouns. Use "" where the form does not exist, for example the unused persons of an impersonal verb.
${list(finite)}

Forms without person: one string each.
${list(other)}

${notes}

If the verb has more than one accepted form, give the most common one. Write every form in lowercase, with correct accents.`;
}

export function conjugationSchema(lang: Language) {
  const properties: Record<string, object> = {};
  for (const f of simpleForms(lang)) {
    properties[f.code] = f.finite ? { type: "array", items: { type: "string" } } : { type: "string" };
  }
  if (lang.code === "fr") properties.auxiliary = { type: "string", enum: ["avoir", "être"] };
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  } as const;
}
