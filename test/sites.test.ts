import { test } from "node:test";
import assert from "node:assert/strict";
import { pageOrigins, patternFor, sameSite, siteOf, siteOfPattern, sitesFromOrigins } from "../src/shared/sites.ts";

test("a page's site is its hostname without www", () => {
  assert.equal(siteOf("https://elpais.com/espana/2026-12-20/x.html"), "elpais.com");
  assert.equal(siteOf("https://www.bbc.com/mundo"), "bbc.com");
  assert.equal(siteOf("http://blog.example.es/post?id=1"), "blog.example.es");
});

test("pages that cannot be turned on have no site", () => {
  assert.equal(siteOf("chrome://extensions"), null);
  assert.equal(siteOf("chrome-extension://abc/home.html"), null);
  assert.equal(siteOf("file:///C:/doc.html"), null);
  assert.equal(siteOf("http://192.168.1.1/"), null);
  assert.equal(siteOf("not a url"), null);
});

test("a site's pattern covers its subdomains and comes back to the same site", () => {
  assert.equal(patternFor("elpais.com"), "*://*.elpais.com/*");
  assert.equal(siteOfPattern(patternFor("elpais.com")), "elpais.com");
});

test("only patterns made per site count as turned-on sites", () => {
  const origins = ["https://api.anthropic.com/*", "*://*.elpais.com/*", "*://*.bbc.com/*", "<all_urls>"];
  assert.deepEqual(sitesFromOrigins(origins), ["bbc.com", "elpais.com"]);
});

test("the content script runs on every granted page origin, never the APIs'", () => {
  const origins = ["https://api.anthropic.com/*", "https://*.supabase.co/*", "*://*.elpais.com/*", "https://example.org/*"];
  assert.deepEqual(pageOrigins(origins), ["*://*.elpais.com/*", "https://example.org/*"]);
});

test("parts of one site belong together, other sites do not", () => {
  for (const [a, b] of [["www.lefigaro.fr", "sport.lefigaro.fr"], ["elpais.com", "www.elpais.com"], ["www.bbc.co.uk", "news.bbc.co.uk"]]) assert.ok(sameSite(a!, b!), `${a} ${b}`);
  for (const [a, b] of [["elpais.com", "elmundo.com"], ["a.co.uk", "b.co.uk"], ["notelpais.com", "elpais.com"], ["10.0.0.1", "11.0.0.1"]]) assert.ok(!sameSite(a!, b!), `${a} ${b}`);
});
