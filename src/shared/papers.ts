// The newspapers on the phone app's home page, and what is typed in its search bar.
// Pure functions: easy to test.
import type { LangCode } from "./languages.ts";
import type { LookupRecord } from "./types.ts";

export interface Paper {
  /** Address without "https://www.": also covers every page below it. */
  key: string;
  name: string;
  url: string;
  lang?: LangCode;
}

/** Suggestions, and the names of sites whose address is not their name. */
export const PAPERS: readonly Paper[] = [
  { key: "elpais.com", name: "El País", url: "https://elpais.com/", lang: "es" },
  { key: "elmundo.es", name: "El Mundo", url: "https://www.elmundo.es/", lang: "es" },
  { key: "bbc.com/mundo", name: "BBC Mundo", url: "https://www.bbc.com/mundo", lang: "es" },
  { key: "lemonde.fr", name: "Le Monde", url: "https://www.lemonde.fr/", lang: "fr" },
  { key: "lefigaro.fr", name: "Le Figaro", url: "https://www.lefigaro.fr/", lang: "fr" },
  { key: "francetvinfo.fr", name: "franceinfo", url: "https://www.francetvinfo.fr/", lang: "fr" },
  { key: "bbc.com", name: "BBC News", url: "https://www.bbc.com/news", lang: "en" },
  { key: "theguardian.com", name: "The Guardian", url: "https://www.theguardian.com/", lang: "en" },
];

/** The site's name in its address: "www.elpais.com" -> "elpais.com". */
export const siteName = (host: string) => host.replace(/^(www|m|amp)\./, "");

/** The newspaper a page belongs to; any other site counts as one of its own. */
export function paperOf(address: string): Paper | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  const site = siteName(url.hostname);
  const place = `${site}${url.pathname}`;
  const known = PAPERS.filter((p) => place === p.key || place.startsWith(`${p.key}/`));
  if (known.length) return known.reduce((a, b) => (b.key.length > a.key.length ? b : a));
  return { key: site, name: site, url: `https://${url.host}/` };
}

/** The sites where words were looked up, the latest first. `removed` has the time each one
 *  was taken off the list: a later lookup brings it back. */
export function visitedPapers(lookups: readonly LookupRecord[], removed: Record<string, string>): Paper[] {
  const latest = new Map<string, { paper: Paper; at: string }>();
  for (const l of lookups) {
    if (l.card) continue; // a flashcard repeats the address of the word's lookup
    const paper = paperOf(l.url);
    if (!paper) continue;
    const seen = latest.get(paper.key);
    if (!seen || l.at > seen.at) latest.set(paper.key, { paper, at: l.at });
  }
  return [...latest.values()]
    .filter(({ paper, at }) => at > (removed[paper.key] ?? ""))
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(({ paper }) => paper);
}

/** What was typed in the search bar: a web address, or else words to search for. */
export function toAddress(typed: string): string | null {
  const text = typed.trim();
  if (!text) return null;
  if (/^https?:\/\/\S+$/i.test(text)) return text.replace(/^https?/i, "https");
  if (/^[^\s/:@]+\.[^\s/:@.]{2,}(\/\S*)?$/.test(text)) return `https://${text}`;
  return `https://www.google.com/search?q=${encodeURIComponent(text)}`;
}
