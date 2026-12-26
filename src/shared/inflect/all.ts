// The languages whose word forms are made by one set of rules, for the search as well as for finding
// words on a page. (Spanish, French and English have two: word-forms.ts and forms.ts.)
import type { LangCode } from "../languages.ts";
import type { Gender } from "../types.ts";
import type { WordForm } from "../word-forms.ts";
import { deForms } from "./de.ts";
import { itForms } from "./it.ts";
import { nbForms } from "./nb.ts";
import { svForms } from "./sv.ts";

/** `feminine`: whether a noun has a form for women; null when it is not known. */
type Inflect = (lemma: string, noun: boolean, gender: Gender | null, feminine: boolean | null) => WordForm[];

export const INFLECT: Partial<Record<LangCode, Inflect>> = { it: itForms, sv: svForms, nb: nbForms, de: deForms };
