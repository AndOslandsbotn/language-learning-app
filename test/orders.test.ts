import { test } from "node:test";
import assert from "node:assert/strict";
import { countedMoods, isPart, type Drills, type VerbDrills } from "../src/shared/drill.ts";
import { LANGUAGE_CODES, LANGUAGES, type LangCode } from "../src/shared/languages.ts";
import { earnedOrders, grandStandings, IRREGULAR, orderMedal, ordersOf, risen, standings, titleOf } from "../src/shared/orders.ts";
import { verbsOfApp } from "../src/shared/verbs/all.ts";
import { grandMedal } from "../src/shared/orders.ts";

const full = (...parts: string[]): VerbDrills => ({ parts: Object.fromEntries(parts.map((p) => [p, { days: [], written: "2026-12-01" }])) });
const drills = (code: LangCode, lemmas: readonly string[], ...parts: string[]): Drills => Object.fromEntries(lemmas.map((l) => [`${code}:${l}`, full(...parts)]));
const regular = (n: number) => Array.from({ length: n }, (_, i) => `verbo${i}`);
const of = (d: Drills, key: string, code: LangCode = "es") => standings(d, code).find((s) => s.order.key === key)!;

test("every tense that counts is in one order, and every order has its own symbol and medal", () => {
  for (const code of LANGUAGE_CODES) {
    const counted = countedMoods(LANGUAGES[code]).flatMap((m) => m.forms);
    const orders = ordersOf(code);
    assert.deepEqual(orders.flatMap((o) => o.tenses).sort(), [...counted].sort(), code);
    for (const part of ["key", "name", "symbol"] as const) assert.equal(new Set(orders.map((o) => o[part])).size, orders.length, `${code} ${part}`);
    const verbs = verbsOfApp(code);
    assert.equal(new Set(IRREGULAR[code]).size, 10);
    for (const v of IRREGULAR[code]) assert.ok(verbs[v], `${code} ${v}`);
  }
});

test("5, 15 and 40 verbs give the third, second and first degree", () => {
  const at = (n: number) => of(drills("es", regular(n), "ind_present"), "ind_present");
  assert.deepEqual([0, 4, 5, 14, 15].map((n) => [at(n).degree, at(n).next]), [[0, 5], [0, 5], [1, 15], [1, 15], [2, 40]]);
  // Forty, but no irregular ones.
  assert.deepEqual([at(40).degree, at(40).missing.length], [2, 10]);
  const all = of(drills("es", [...IRREGULAR.es, ...regular(30)], "ind_present"), "ind_present");
  assert.deepEqual([all.degree, all.next, all.missing], [3, null, []]);
});

test("half a tense does not count, nor another language", () => {
  const half: Drills = Object.fromEntries(regular(5).map((l) => [`es:${l}`, { parts: { ind_present: { days: ["2026-12-01"] } } }]));
  assert.equal(of(half, "ind_present").verbs, 0);
  assert.equal(of(drills("fr", regular(5), "ind_present"), "ind_present").verbs, 0);
});

test("a participle gives the compound tenses as one order, once their auxiliary is known", () => {
  const verbs = drills("es", regular(5), "participle");
  assert.equal(of(verbs, "compound").verbs, 0);
  const now = { ...verbs, "es:haber": full("ind_present", "ind_imperfect") };
  assert.deepEqual([of(now, "compound").verbs, of(now, "compound").degree], [5, 1]);
  assert.deepEqual(risen(verbs, now, "es").map((s) => s.order.key), ["compound"]);
  assert.ok(isPart(LANGUAGES.es, "participle"));
});

test("the title is the one chosen while it is earned, or else the best; all firsts of a mood give a grand one", () => {
  assert.equal(titleOf({}, "es"), null);
  const d = { ...drills("es", regular(15), "ind_future"), ...drills("es", regular(5), "ind_future", "ind_present") };
  assert.deepEqual(titleOf(d, "es"), { key: "ind_future", name: "Orden del Futuro simple", degree: "segundo grado" });
  assert.equal(titleOf(d, "es", "ind_present")!.degree, "tercer grado");
  assert.equal(titleOf(d, "es", "imperative")!.key, "ind_future");
  assert.deepEqual(earnedOrders(standings(d, "es")).map((s) => s.order.key), ["ind_future", "ind_present"]);
  const subj = drills("es", [...IRREGULAR.es, ...regular(30)], "subj_present", "subj_imperfect");
  assert.deepEqual(grandStandings(standings(subj, "es"), "es").map((g) => [g.done, g.of]), [[0, 5], [2, 2]]);
  assert.equal(titleOf(subj, "es")!.name, "Gran Maestría del Subjuntivo");
});

test("medals have only the tags that a page's script can draw", () => {
  const all = LANGUAGE_CODES.flatMap((c) => ordersOf(c).flatMap((o) => ([0, 1, 2, 3] as const).map((d) => orderMedal(o, d))));
  for (const svg of [...all, grandMedal({ key: "x", name: "x", ribbon: "red" }, true)]) assert.equal(svg.replace(/<\/?(svg|g|path|circle)\b((?: [\w-]+="[^"<>]*")*)\/?>/g, ""), "");
});
