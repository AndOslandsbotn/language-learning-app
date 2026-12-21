import { test } from "node:test";
import assert from "node:assert/strict";
import { ruleTable } from "../src/shared/rules.ts";
import { fullTable, hasSeenForm, unpack } from "../src/shared/conjugate.ts";
import { LANGUAGES } from "../src/shared/languages.ts";
import { ES_VERBS } from "../src/shared/verbs/es.ts";
import { FR_VERBS } from "../src/shared/verbs/fr.ts";

test("where the rules call a built-in verb regular, they give exactly its table", () => {
  for (const [lang, verbs] of [["es", ES_VERBS], ["fr", FR_VERBS]] as const) {
    let used = 0;
    for (const [verb, table] of Object.entries(verbs)) {
      const ruled = ruleTable(lang, verb);
      if (!ruled) continue;
      used++;
      assert.deepEqual(ruled, table, `${lang} ${verb}`);
    }
    assert.ok(used >= 35, `${lang}: rules used for only ${used} built-in verbs`);
  }
});

test("irregular and stem-changing verbs are left to the built-in tables or Claude", () => {
  for (const v of ["pensar", "contar", "pedir", "jugar", "enviar", "continuar", "construir", "obtener", "satisfacer", "reír", "averiguar", "acordarse"]) {
    assert.equal(ruleTable("es", v), null, v);
  }
  for (const v of ["aller", "envoyer", "partir", "venir", "obtenir", "ouvrir", "pouvoir", "prendre", "peindre", "boire", "se souvenir"]) {
    assert.equal(ruleTable("fr", v), null, v);
  }
});

const forms = (lang: "es" | "fr", verb: string) => fullTable(LANGUAGES[lang], unpack(verb, ruleTable(lang, verb)!));

test("Spanish rules for verbs that are not built in", () => {
  assert.equal(forms("es", "vencer").ind_present[0], "venzo");
  assert.equal(forms("es", "lucir").subj_present[0], "luzca");
  assert.equal(forms("es", "traducir").ind_preterite[2], "tradujo");
  assert.equal(forms("es", "escoger").ind_present[0], "escojo");
  assert.equal(forms("es", "describir").participle[0], "descrito");
  assert.equal(forms("es", "romper").participle[0], "roto");
});

test("French rules for verbs that are not built in", () => {
  assert.equal(forms("fr", "lever").ind_present[0], "lève");
  assert.equal(forms("fr", "lever").ind_future[0], "lèverai");
  assert.equal(forms("fr", "céder").ind_present[5], "cèdent");
  assert.equal(forms("fr", "céder").ind_future[0], "céderai");
  assert.equal(forms("fr", "inquiéter").ind_present[0], "inquiète");
  assert.equal(forms("fr", "jeter").ind_present[0], "jette");
  assert.equal(forms("fr", "geler").ind_present[0], "gèle");
  assert.equal(forms("fr", "employer").ind_future[0], "emploierai");
  assert.equal(forms("fr", "protéger").ind_present[3], "protégeons");
  assert.equal(forms("fr", "célébrer").ind_present[0], "célèbre");
  assert.equal(forms("fr", "réussir").ind_present[3], "réussissons");
  assert.equal(forms("fr", "vendre").past_participle[0], "vendu");
  assert.equal(forms("fr", "descendre").ind_present_perfect[0], "suis descendu(e)");
});

test("French pronominal verbs get their pronouns", () => {
  assert.equal(forms("fr", "se lever").ind_present[0], "me lève");
  assert.equal(forms("fr", "s'habiller").ind_present[2], "s'habille");
  assert.equal(forms("fr", "s'habiller").ind_present_perfect[1], "t'es habillé(e)");
  assert.equal(forms("fr", "se hâter").ind_present[0], "me hâte");
  assert.equal(forms("fr", "se lever").imperative[1], "lève-toi");
  assert.equal(forms("fr", "se lever").gerund[0], "en se levant");
});

test("a rule-built table must contain the form actually seen", () => {
  const es = LANGUAGES.es;
  const fr = LANGUAGES.fr;
  const t = (lang: "es" | "fr", v: string) => unpack(v, ruleTable(lang, v)!);
  const at = (form: string, person: 1 | 2 | 3 | null, number: "singular" | "plural" | null) => ({ form, person, number });
  assert.ok(hasSeenForm(es, t("es", "trabajar"), at("ind_preterite", 1, "singular"), "trabajé"));
  assert.ok(hasSeenForm(es, t("es", "trabajar"), at("subj_imperfect", 3, "plural"), "trabajasen"));
  assert.ok(hasSeenForm(es, t("es", "comprar"), at("imperative", 2, "singular"), "Cómpralo"));
  assert.ok(hasSeenForm(es, t("es", "terminar"), at("ind_pluperfect", 3, "singular"), "terminado"));
  // A stem-changing verb the lists missed would show here: "despierta" is not "desperta".
  assert.equal(hasSeenForm(es, unpack("despertar", ruleTable("es", "trabajar")!), at("ind_present", 3, "singular"), "despierta"), false);
  assert.ok(hasSeenForm(fr, t("fr", "s'habiller"), at("ind_present", 1, "singular"), "m'habille"));
  assert.ok(hasSeenForm(fr, t("fr", "arriver"), at("ind_present_perfect", 3, "plural"), "arrivées"));
  assert.ok(hasSeenForm(fr, t("fr", "parler"), null, "parlons"));
});
