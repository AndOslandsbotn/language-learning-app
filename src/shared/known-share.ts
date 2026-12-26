// How many of an article's words the user knows. Free: worked out on the device. Pure functions.
// Apart from article.ts, which also runs in pages: the word list is too big for those.
import type { KnownShare } from "./article.ts";
import { partsOf } from "./compounds.ts";
import type { LangCode } from "./languages.ts";
import { formsOf, MAX_POINTS, type Item } from "./strength.ts";
import { wordForms } from "./word-forms.ts";
import { wordsLike } from "./word-list.ts";

/** Every form the user knows: of words known by their points, marked as known in bulk (`known`)
 *  or known from reading alone (`read`). One known form of a noun or adjective is enough for
 *  all of them, when the app's list has the word: gata, gatos. A form also of a word that is
 *  still being learned is not known, as in the marks on the page. */
export function knownForms(items: Iterable<Item>, code: LangCode, known: Iterable<string>, read: ReadonlyMap<string, number>): Set<string> {
  const mine = [...items].filter((i) => i.language === code);
  const forms = new Set(known);
  for (const [form, points] of read) if (points >= MAX_POINTS) forms.add(form);
  for (const item of mine) if (item.known) for (const f of formsOf(item)) forms.add(f);
  for (const form of [...forms]) {
    for (const { word } of wordsLike(code, form)) {
      if (word.partOfSpeech !== "noun" && word.partOfSpeech !== "adjective") continue;
      forms.add(word.lemma.toLowerCase());
      for (const f of wordForms(code, word.lemma, word.partOfSpeech, word.feminine, word.gender)) forms.add(f.form.toLowerCase());
    }
  }
  for (const item of mine) if (!item.known) for (const f of formsOf(item)) forms.delete(f);
  return forms;
}

/** A word made of words the user knows counts as known: skolbuss, with skola and buss. */
export function knownShare(words: Iterable<readonly [form: string, times: number]>, known: ReadonlySet<string>, code: LangCode): KnownShare {
  const made = (form: string) => partsOf(code, form)?.every((w) => known.has(w.lemma.toLowerCase())) ?? false;
  const share = { known: 0, total: 0 };
  for (const [form, times] of words) {
    share.total += times;
    if (known.has(form) || (known.size && made(form))) share.known += times;
  }
  return share;
}
