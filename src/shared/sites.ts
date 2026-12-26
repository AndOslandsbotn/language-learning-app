// Which sites the extension may work on. Chrome enforces it: the extension holds
// no access to any web page until the user turns a site on, and then only to
// that site. Pure functions here; the browser calls live in background/popup.

/** The site a page belongs to, as shown to the user: hostname without "www.". */
export function siteOf(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (!u.hostname || /^[\d.]+$/.test(u.hostname) || u.hostname.includes(":")) return null; // no IPs
  return u.hostname.replace(/^www\./, "");
}

/** What a site's parts have in common: "sport.elmundo.es" -> "elmundo.es". */
export function siteBase(host: string): string {
  const parts = host.toLowerCase().split(".");
  if (/^[\d.]+$/.test(host)) return host;
  const long = parts.length > 2 && parts.at(-1)!.length === 2 && /^(com?|org|net|gob|gov|edu|ac)$/.test(parts.at(-2)!);
  return parts.slice(long ? -3 : -2).join(".");
}
export const sameSite = (a: string, b: string): boolean => siteBase(a) === siteBase(b);

/** Match pattern for a site and all its subdomains, over http and https.
 *  "*.elpais.com" also matches elpais.com itself. */
export function patternFor(site: string): string {
  return `*://*.${site}/*`;
}

/** The site a match pattern was made for, or null for patterns we did not make. */
export function siteOfPattern(pattern: string): string | null {
  const m = /^\*:\/\/\*\.([^/*]+)\/\*$/.exec(pattern);
  return m ? m[1] : null;
}

/** Sites the user has turned on, from the origins Chrome has granted. */
export function sitesFromOrigins(origins: readonly string[]): string[] {
  const sites = origins.map(siteOfPattern).filter((s): s is string => s !== null);
  return [...new Set(sites)].sort();
}

/** Origins granted for web pages: everything except the APIs WordRaven itself uses. These are
 *  the pages the content script runs on, including any the user granted through
 *  Chrome's own site-access menu. */
export function pageOrigins(origins: readonly string[]): string[] {
  return origins.filter((o) => !/^https:\/\/(api\.anthropic\.com|\*\.supabase\.co)\//.test(o));
}
