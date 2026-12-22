import { test } from "node:test";
import assert from "node:assert/strict";
import { paperOf, toAddress, visitedPapers } from "../src/shared/papers.ts";
import type { LookupRecord } from "../src/shared/types.ts";

const at = (day: number, url: string, more: Partial<LookupRecord> = {}) =>
  ({ url, at: `2026-12-${String(day).padStart(2, "0")}T12:00:00.000Z`, hintsShown: 1, ...more }) as LookupRecord;

test("a page belongs to its newspaper", () => {
  assert.equal(paperOf("https://elpais.com/internacional/2026/a.html")?.name, "El País");
  assert.equal(paperOf("https://www.bbc.com/mundo/articles/x")?.name, "BBC Mundo");
  assert.equal(paperOf("https://www.bbc.com/news/articles/x")?.name, "BBC News");
  assert.equal(paperOf("https://www.bbc.com/mundos")?.name, "BBC News");
  assert.deepEqual(paperOf("http://www.lavanguardia.com/a?b=1"), {
    key: "lavanguardia.com",
    name: "lavanguardia.com",
    url: "https://www.lavanguardia.com/",
  });
  for (const bad of ["", "app", "file:///a.html", "javascript:alert(1)"]) assert.equal(paperOf(bad), null, bad);
});

test("visited newspapers: once each, the latest first, without flashcards", () => {
  const lookups = [
    at(1, "https://elpais.com/a"),
    at(2, "https://www.lemonde.fr/b"),
    at(3, "https://elpais.com/c"),
    at(4, "https://www.lemonde.fr/b", { card: true }),
  ];
  assert.deepEqual(visitedPapers(lookups, {}).map((p) => p.name), ["El País", "Le Monde"]);
});

test("a removed newspaper comes back with a later lookup", () => {
  const removed = { "elpais.com": "2026-12-05T00:00:00.000Z" };
  assert.deepEqual(visitedPapers([at(4, "https://elpais.com/a")], removed), []);
  assert.equal(visitedPapers([at(4, "https://elpais.com/a"), at(6, "https://elpais.com/b")], removed).length, 1);
});

test("the search bar takes an address or words", () => {
  assert.equal(toAddress(" elpais.com "), "https://elpais.com");
  assert.equal(toAddress("http://elpais.com/a?b=c"), "https://elpais.com/a?b=c");
  assert.equal(toAddress("HTTPS://elpais.com"), "https://elpais.com");
  assert.equal(toAddress("lemonde.fr/politique"), "https://lemonde.fr/politique");
  assert.equal(toAddress("elecciones en Chile"), "https://www.google.com/search?q=elecciones%20en%20Chile");
  assert.equal(toAddress("¿qué pasa?"), "https://www.google.com/search?q=%C2%BFqu%C3%A9%20pasa%3F");
  for (const odd of ["javascript:alert(1)", "file:///etc/hosts", "intent://x.y/z"]) {
    assert.ok(toAddress(odd)!.startsWith("https://www.google.com/search?q="), odd);
  }
  assert.equal(toAddress("  "), null);
});
