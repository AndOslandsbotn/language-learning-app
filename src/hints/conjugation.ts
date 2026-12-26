// Prompt and reply format for a verb's conjugation table. Claude gives only the
// simple forms; src/shared/conjugate.ts builds the compound tenses. No SDK here.
import type { Language } from "../shared/languages.ts";
import { auxiliariesOf, simpleForms } from "../shared/conjugate.ts";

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
      : lang.code === "it"
      ? `- imperative: affirmative forms for tu, Lei, noi, voi and Loro; "" for the 1st person singular.
- Pronominal verbs (ending in -si) include the reflexive pronoun in every form: mi accorgo, accorgiti, accorgendosi, accorgersi. The participle has no pronoun: accorto.
- past_participle: masculine singular.
- auxiliary: the auxiliary of the compound tenses, avere or essere. Pronominal verbs: essere.`
      : lang.code === "sv"
      ? `- The verb has one form for all persons. Give "" for a form that does not exist, such as the passive of a verb without one.
- supine: the form after "har" (skrivit). past_participle: the three forms with " / " between them (skriven / skrivet / skrivna).
- pass_ forms: the passive with -s (skrivs, skrevs, skrivits).
- Verbs with "sig" include it in every form, as "sig" (bryr sig, brydde sig), but "dig" in the imperative; no participles and no passive.`
      : lang.code === "nb"
      ? `- The verb has one form for all persons. Give "" for a form that does not exist, such as the passive of a verb without one.
- ind_past, past_participle: with " / " between them where both -et and -a are correct (kastet / kasta).
- pass_present, pass_infinitive: the passive with -s (skrives).
- Verbs with "seg" include it in every form, as "seg" (skynder seg, skyndet seg), but "deg" in the imperative; no participle in -ende and no passive.`
      : lang.code === "de"
      ? `- ind_present, ind_preterite, subj_present and subj_past are written as in a main clause: a separable prefix comes last, after a space (rufe an, rufst an), and so does the pronoun of a verb with "sich", before the prefix (stelle mich vor).
- subj_present: Konjunktiv I (er gehe). subj_past: Konjunktiv II in one word (ginge), never with "würde".
- imperative: for du, ihr and Sie only, the last one with "Sie" (geh, geht, gehen Sie); "" for the other persons.
- infinitive and participles in one word (anrufen, anrufend, angerufen), without an ending; "sich" only in the infinitive.
- auxiliary: the auxiliary of the Perfekt, haben or sein. Verbs with "sich": haben.`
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
  const two = auxiliariesOf(lang.code);
  if (two) properties.auxiliary = { type: "string", enum: [...two] };
  return {
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  } as const;
}
