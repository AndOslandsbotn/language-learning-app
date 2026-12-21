// Conjugation tables. A table holds only the simple forms of a verb, as the
// built-in tables or Claude give them; the compound tenses are built here from
// the auxiliary (haber, avoir, être) and the past participle, so they are
// always regular and cost nothing. Pure functions: tested in test/conjugate.test.ts.
import type { Language, Mood } from "./languages.ts";
import type { VerbDetails } from "./types.ts";

/** Simple forms of one verb. Finite forms have 6 entries, 1st singular to 3rd
 *  plural, with "" where the form does not exist (imperative "yo", impersonal
 *  verbs). Other forms have 1 entry. Pronominal verbs include their reflexive
 *  pronoun (me acuerdo, me rends), except in the participle. */
export interface VerbTable {
  lemma: string;
  forms: Record<string, string[]>;
  /** French only: the auxiliary of compound tenses. Pronominal verbs use être. */
  auxiliary?: "avoir" | "être";
}

/** Compact form used for the built-in tables: each form is "a|b|c|d|e|f". */
export type PackedTable = Record<string, string>;

export function unpack(lemma: string, packed: PackedTable): VerbTable {
  const forms: Record<string, string[]> = {};
  let auxiliary: VerbTable["auxiliary"];
  for (const [code, value] of Object.entries(packed)) {
    if (code === "auxiliary") auxiliary = value === "être" ? "être" : "avoir";
    else forms[code] = value.split("|");
  }
  return auxiliary ? { lemma, forms, auxiliary } : { lemma, forms };
}

export function pack(table: VerbTable): PackedTable {
  const out: PackedTable = {};
  for (const [code, list] of Object.entries(table.forms)) out[code] = list.join("|");
  if (table.auxiliary) out.auxiliary = table.auxiliary;
  return out;
}

// The auxiliaries, written out by hand: every compound tense is built from them.
export const HABER: PackedTable = {
  ind_present: "he|has|ha|hemos|habéis|han",
  ind_preterite: "hube|hubiste|hubo|hubimos|hubisteis|hubieron",
  ind_imperfect: "había|habías|había|habíamos|habíais|habían",
  ind_future: "habré|habrás|habrá|habremos|habréis|habrán",
  ind_conditional: "habría|habrías|habría|habríamos|habríais|habrían",
  subj_present: "haya|hayas|haya|hayamos|hayáis|hayan",
  subj_imperfect: "hubiera|hubieras|hubiera|hubiéramos|hubierais|hubieran",
  subj_future: "hubiere|hubieres|hubiere|hubiéremos|hubiereis|hubieren",
  imperative: "|he|haya|hayamos|habed|hayan",
  infinitive: "haber",
  gerund: "habiendo",
  participle: "habido",
};

export const AVOIR: PackedTable = {
  ind_present: "ai|as|a|avons|avez|ont",
  ind_imperfect: "avais|avais|avait|avions|aviez|avaient",
  ind_preterite: "eus|eus|eut|eûmes|eûtes|eurent",
  ind_future: "aurai|auras|aura|aurons|aurez|auront",
  cond_present: "aurais|aurais|aurait|aurions|auriez|auraient",
  subj_present: "aie|aies|ait|ayons|ayez|aient",
  subj_imperfect: "eusse|eusses|eût|eussions|eussiez|eussent",
  imperative: "|aie||ayons|ayez|",
  infinitive: "avoir",
  present_participle: "ayant",
  past_participle: "eu",
  auxiliary: "avoir",
};

export const ETRE: PackedTable = {
  ind_present: "suis|es|est|sommes|êtes|sont",
  ind_imperfect: "étais|étais|était|étions|étiez|étaient",
  ind_preterite: "fus|fus|fut|fûmes|fûtes|furent",
  ind_future: "serai|seras|sera|serons|serez|seront",
  cond_present: "serais|serais|serait|serions|seriez|seraient",
  subj_present: "sois|sois|soit|soyons|soyez|soient",
  subj_imperfect: "fusse|fusses|fût|fussions|fussiez|fussent",
  imperative: "|sois||soyons|soyez|",
  infinitive: "être",
  present_participle: "étant",
  past_participle: "été",
  auxiliary: "avoir",
};

const REFLEXIVE: Record<string, readonly string[]> = {
  es: ["me", "te", "se", "nos", "os", "se"],
  fr: ["me", "te", "se", "nous", "vous", "se"],
};

/** French verbs whose h blocks elision: "je hais", not "j'hais". */
const H_ASPIRE = new Set([
  "haïr", "hacher", "haleter", "hanter", "harceler", "harasser", "hasarder", "hâter", "hausser", "héler",
  "hennir", "hérisser", "heurter", "hisser", "hocher", "honnir", "huer", "hurler", "houspiller", "hurler",
]);

export function isPronominal(lang: Language, lemma: string): boolean {
  if (lang.code === "en") return false;
  return lang.code === "es" ? /(ar|er|ir|ír)se$/.test(lemma) : /^(se |s')/.test(lemma);
}

/** Joins a short French word to the next one, with elision where French
 *  requires it: je + ai -> j'ai, que + il -> qu'il, se + est -> s'est. */
export function elide(word: string, next: string, blocked = false): string {
  const short = ["je", "me", "te", "se", "que", "ne"].includes(word);
  if (short && !blocked && /^[aeiouyàâäéèêëîïôöûüœæh]/i.test(next)) return `${word.slice(0, -1)}'${next}`;
  return `${word} ${next}`;
}

/** The -se form of a Spanish imperfect subjunctive: dijera -> dijese. */
export function seForm(raForm: string): string | null {
  return /ra(s|mos|is|n)?$/.test(raForm) ? raForm.replace(/ra(s|mos|is|n)?$/, "se$1") : null;
}

/** English compound tenses: the words before the verb, by person where they differ,
 *  and the form of the verb that follows. */
const EN_COMPOUND: Record<string, [aux: string, verb: "infinitive" | "ing_form" | "past_participle"]> = {
  present_continuous: ["am|are|is|are|are|are", "ing_form"],
  present_perfect: ["have|have|has|have|have|have", "past_participle"],
  present_perfect_continuous: ["have been|have been|has been|have been|have been|have been", "ing_form"],
  past_continuous: ["was|were|was|were|were|were", "ing_form"],
  past_perfect: ["had", "past_participle"],
  past_perfect_continuous: ["had been", "ing_form"],
  future: ["will", "infinitive"],
  future_continuous: ["will be", "ing_form"],
  future_perfect: ["will have", "past_participle"],
  future_perfect_continuous: ["will have been", "ing_form"],
  conditional: ["would", "infinitive"],
  conditional_continuous: ["would be", "ing_form"],
  conditional_perfect: ["would have", "past_participle"],
  conditional_perfect_continuous: ["would have been", "ing_form"],
};

const SLOTS = [0, 1, 2, 3, 4, 5];

/** All forms of the verb, compound tenses included, by form code. */
export function fullTable(lang: Language, table: VerbTable): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (lang.code === "en") {
    for (const f of lang.verbForms) {
      const compound = EN_COMPOUND[f.code];
      if (!compound) {
        out[f.code] = table.forms[f.code] ?? [];
        continue;
      }
      const aux = compound[0].split("|");
      const verb = table.forms[compound[1]]?.[0];
      out[f.code] = SLOTS.map((i) => (verb ? `${aux[i] ?? aux[0]} ${verb}` : ""));
    }
    return out;
  }
  const pronominal = isPronominal(lang, table.lemma);
  const aux =
    lang.code === "es"
      ? unpack("haber", HABER)
      : table.auxiliary === "être" || pronominal
        ? unpack("être", ETRE)
        : unpack("avoir", AVOIR);
  const pp = (table.forms[lang.code === "es" ? "participle" : "past_participle"] ?? [""])[0];

  for (const f of lang.verbForms) {
    if (f.madeFrom) {
      const base = table.forms[f.madeFrom.code]?.[0];
      out[f.code] = base ? [f.madeFrom.prefix + base] : [""];
    } else if (f.compoundOf) {
      const auxForms = aux.forms[f.compoundOf] ?? [];
      if (!pp || (lang.code === "fr" && pronominal && f.code === "imperative_past")) {
        out[f.code] = auxForms.map(() => "");
        continue;
      }
      out[f.code] = auxForms.map((a, i) => {
        if (!a) return "";
        const single = auxForms.length === 1;
        if (lang.code === "es") return `${pronominal ? REFLEXIVE.es[i] + " " : ""}${a} ${pp}`;
        const agree = aux.lemma !== "être" ? "" : single || i < 3 ? "(e)" : i === 4 ? "(e)(s)" : "(e)s";
        const withPp = `${a} ${pp}${agree}`;
        if (!pronominal) return withPp;
        return elide(single ? "se" : REFLEXIVE.fr[i], withPp);
      });
    } else {
      const forms = table.forms[f.code] ?? [];
      out[f.code] =
        lang.code === "es" && f.code === "subj_imperfect"
          ? forms.map((ra) => {
              const se = ra && seForm(ra);
              return se ? `${ra} / ${se}` : ra;
            })
          : forms;
    }
  }
  return out;
}

export interface Row {
  /** 0-5 for 1st singular to 3rd plural; null for forms without person. */
  person: number | null;
  text: string;
}

/** The lines shown for one tense: pronoun and form, e.g. "yo digo", "que j'aie dit". */
export function rows(lang: Language, code: string, full: Record<string, string[]>, lemma: string): Row[] {
  const form = lang.verbForms.find((f) => f.code === code);
  const forms = full[code] ?? [];
  if (!form?.finite) return forms[0] ? [{ person: null, text: forms[0] }] : [];
  const imperative = code.startsWith("imperative");
  const aspirated = H_ASPIRE.has(lemma.replace(/^(se |s')/, ""));
  return SLOTS.flatMap((i) => {
    const f = forms[i];
    if (!f) return [];
    if (imperative) {
      const p = lang.imperativePronouns[i];
      return [{ person: i, text: p ? `${f} ${p}` : f }];
    }
    if (lang.code !== "fr") return [{ person: i, text: `${lang.pronouns[i]} ${f}` }];
    const blocked = aspirated && /^h/i.test(f);
    const subject = i === 0 ? elide("je", f, blocked) : `${lang.pronouns[i]} ${f}`;
    return [{ person: i, text: code.startsWith("subj_") ? elide("que", subject) : subject }];
  });
}

/** Position of the form seen in the table (0-5), or null. */
export function personIndex(v: VerbDetails | null): number | null {
  if (!v || v.person === null || v.number === null) return null;
  return (v.number === "plural" ? 3 : 0) + v.person - 1;
}

/** The tense's name inside its mood's tab: "Indicativo pretérito imperfecto"
 *  in the Indicativo tab is "Pretérito imperfecto". */
export function tenseName(lang: Language, mood: Mood, code: string): string {
  const name = lang.verbForms.find((f) => f.code === code)?.name ?? code;
  const rest = name.toLowerCase().startsWith(mood.name.toLowerCase() + " ")
    ? name.slice(mood.name.length + 1)
    : "";
  return rest ? rest[0].toUpperCase() + rest.slice(1) : name;
}

/** The mood (tab) a form belongs to; the first mood if none. */
export function moodOf(lang: Language, code: string | undefined): Mood {
  return lang.moods.find((m) => code && m.forms.includes(code)) ?? lang.moods[0];
}

/** The simple forms a table must have: what Claude is asked for. */
export function simpleForms(lang: Language) {
  return lang.verbForms.filter((f) => !f.compoundOf && !f.madeFrom);
}

/** Checks a table from Claude or storage. Throws if a form is missing. */
export function checkTable(lang: Language, lemma: string, raw: unknown): VerbTable {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object") throw new Error("The conjugation was not an object.");
  const forms: Record<string, string[]> = {};
  for (const f of simpleForms(lang)) {
    const v = r[f.code];
    if (f.finite) {
      if (!Array.isArray(v) || v.length !== 6 || !v.every((x) => typeof x === "string")) {
        throw new Error(`The conjugation of "${f.code}" was not six forms.`);
      }
      forms[f.code] = v.map((x: string) => x.trim());
    } else {
      if (typeof v !== "string") throw new Error(`The conjugation had no "${f.code}".`);
      forms[f.code] = [v.trim()];
    }
  }
  if (!forms.ind_present.some(Boolean)) throw new Error("The conjugation had no present tense.");
  const table: VerbTable = { lemma, forms };
  if (lang.code === "fr") table.auxiliary = r.auxiliary === "être" ? "être" : "avoir";
  return table;
}

/** True if the table has the form the user met, at the place the hint said
 *  (for a compound tense, its auxiliary or participle). A rule-built table that
 *  fails this is not trusted. No details to check against counts as a match. */
export function hasSeenForm(lang: Language, table: VerbTable, seen: VerbDetails | null, word: string): boolean {
  const w = word.trim().toLowerCase();
  const f = seen && lang.verbForms.find((x) => x.code === seen.form);
  if (!f || !w || /\s/.test(w)) return true;
  const full = fullTable(lang, table);
  const i = personIndex(seen);
  const cells = f.finite ? (i === null ? full[f.code] ?? [] : [full[f.code]?.[i] ?? ""]) : full[f.code] ?? [];
  // A cell may hold "dijera / dijese", "me lève", "ai dit", "allé(e)s".
  const parts = cells.flatMap((c) => c.split(/ \/ | /)).map((p) => p.replace(/\(e\).*$|-(toi|nous|vous)$/, ""));
  const strip = (x: string) => x.replace(/^(m'|t'|s')/, "");
  const noAccents = (x: string) => x.normalize("NFD").replace(/[\u0301]/g, "").normalize("NFC");
  if (lang.code === "en") {
    // didn't -> did, they've -> have: only the verb itself is compared.
    const bare = w.replace(/^(ca|wo)n't$/, (_, x: string) => (x === "ca" ? "can" : "will")).replace(/n't$/, "");
    return parts.includes(bare) || /'(s|re|ve|ll|d|m)$/.test(w);
  }
  const target = strip(w);
  return parts.some((p) => {
    const q = strip(p);
    if (q === target) return true;
    // French participles agree: levé -> levée, levés, levées.
    if (lang.code === "fr") return q.length > 2 && target.startsWith(q) && /^(e|s|es)$/.test(target.slice(q.length));
    // Spanish pronouns attached to the verb: cómpralo -> compra, diciéndome -> diciendo.
    const t = noAccents(target);
    const b = noAccents(q);
    return t.startsWith(b) && /^(me|te|se|lo|la|le|nos|os|los|las|les)+$/.test(t.slice(b.length));
  });
}
