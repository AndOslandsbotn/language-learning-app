// English verbs: the irregular ones by hand, all others by the spelling rules.
// A table holds the simple forms; src/shared/conjugate.ts builds the 14 compound tenses.
import type { PackedTable } from "../conjugate.ts";

/** Irregular verbs: base, past, past participle. "a/b" gives two accepted forms. */
const IRREGULAR = `
arise arose arisen; awake awoke awoken; bear bore borne; beat beat beaten; become became become;
befall befell befallen; begin began begun; bend bent bent; bet bet bet; bid bid bid; bind bound bound; bite bit bitten;
bleed bled bled; blow blew blown; break broke broken; breed bred bred; bring brought brought;
broadcast broadcast broadcast; build built built; burn burned/burnt burned/burnt; burst burst burst; buy bought bought;
cast cast cast; catch caught caught; choose chose chosen; cling clung clung; come came come; cost cost cost;
creep crept crept; cut cut cut; deal dealt dealt; dig dug dug; dive dived/dove dived; draw drew drawn;
dream dreamed/dreamt dreamed/dreamt; drink drank drunk; drive drove driven; dwell dwelt/dwelled dwelt/dwelled;
eat ate eaten; fall fell fallen; feed fed fed; feel felt felt; fight fought fought; find found found; fit fitted/fit fitted/fit;
flee fled fled; fling flung flung; fly flew flown; forbid forbade forbidden; forecast forecast forecast;
foresee foresaw foreseen; forget forgot forgotten; forgive forgave forgiven; forgo forwent forgone; freeze froze frozen;
get got got/gotten; give gave given; go went gone; grind ground ground; grow grew grown; hang hung/hanged hung/hanged;
hear heard heard; hide hid hidden; hit hit hit; hold held held; hurt hurt hurt; keep kept kept;
kneel knelt/kneeled knelt/kneeled; know knew known; lay laid laid; lead led led; lean leaned/leant leaned/leant;
leap leaped/leapt leaped/leapt; learn learned/learnt learned/learnt; leave left left; lend lent lent; let let let;
light lit/lighted lit/lighted; lose lost lost; make made made; mean meant meant; meet met met; mislead misled misled;
mistake mistook mistaken; misunderstand misunderstood misunderstood; mow mowed mown/mowed; outdo outdid outdone;
outgrow outgrew outgrown; overcome overcame overcome; overdo overdid overdone; overhear overheard overheard;
override overrode overridden; oversee oversaw overseen; overtake overtook overtaken; overthrow overthrew overthrown;
pay paid paid; prove proved proved/proven; put put put; quit quit quit; read read read; rebuild rebuilt rebuilt;
redo redid redone; repay repaid repaid; rethink rethought rethought; rewrite rewrote rewritten; rid rid rid;
ride rode ridden; ring rang rung; rise rose risen; run ran run; saw sawed sawn/sawed; say said said; see saw seen;
seek sought sought; sell sold sold; send sent sent; set set set; sew sewed sewn/sewed; shake shook shaken;
shed shed shed; shine shone/shined shone/shined; shoot shot shot; show showed shown; shrink shrank shrunk; shut shut shut;
sing sang sung; sink sank sunk; sit sat sat; sleep slept slept; slide slid slid; sling slung slung; slit slit slit;
smell smelled/smelt smelled/smelt; sow sowed sown/sowed; speak spoke spoken; speed sped/speeded sped/speeded;
spell spelled/spelt spelled/spelt; spend spent spent; spill spilled/spilt spilled/spilt; spin spun spun; spit spat spat;
split split split; spoil spoiled/spoilt spoiled/spoilt; spread spread spread; spring sprang sprung; stand stood stood;
steal stole stolen; stick stuck stuck; sting stung stung; stink stank stunk; stride strode stridden; strike struck struck;
string strung strung; strive strove striven; swear swore sworn; sweep swept swept; swell swelled swollen; swim swam swum;
swing swung swung; take took taken; teach taught taught; tear tore torn; tell told told; think thought thought;
throw threw thrown; thrust thrust thrust; tread trod trodden; undergo underwent undergone;
understand understood understood; undertake undertook undertaken; undo undid undone; uphold upheld upheld;
upset upset upset; wake woke woken; wear wore worn; weave wove woven; weep wept wept; wet wet/wetted wet/wetted;
win won won; wind wound wound; withdraw withdrew withdrawn; withhold withheld withheld; withstand withstood withstood;
wring wrung wrung; write wrote written`;

/** Verbs of more than one syllable, stressed on the last, that double the final letter. */
const DOUBLE = new Set(
  ("abet abhor acquit admit allot begin commit compel concur confer control defer deter dispel equip excel expel extol " +
    "forbid forget impel incur infer kidnap occur offset omit patrol permit prefer propel rebel recur refer regret remit " +
    "repel reset submit transfer transmit upset").split(" "),
);
/** These double the l in British spelling only: travelled, traveled. */
const L_BOTH = new Set(
  "cancel channel counsel dial duel fuel label level marvel model quarrel rival shovel signal total travel tunnel".split(" "),
);

const six = (f: string) => Array(6).fill(f).join("|");
const both = (forms: string) => forms.split("/").join(" / ");

function doubles(base: string): boolean {
  return DOUBLE.has(base) || /^(?:[^aeiou]*|[^aeiou]*qu)[aeiou][bcdfghjklmnpqrstvz]$/.test(base);
}

/** The he/she/it form: goes, watches, tries. */
export function sForm(base: string): string {
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ies`;
  return /(s|x|z|ch|sh|[^aeiou]o)$/.test(base) ? `${base}es` : `${base}s`;
}

function ingForm(base: string): string {
  if (/ie$/.test(base)) return `${base.slice(0, -2)}ying`;
  if (/[^eoy]e$/.test(base) && base.length > 2) return `${base.slice(0, -1)}ing`;
  if (/ic$/.test(base)) return `${base}king`;
  if (L_BOTH.has(base)) return `${base}ling / ${base}ing`;
  return doubles(base) ? `${base}${base.at(-1)}ing` : `${base}ing`;
}

function edForm(base: string): string {
  if (/e$/.test(base)) return `${base}d`;
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ied`;
  if (/ic$/.test(base)) return `${base}ked`;
  if (L_BOTH.has(base)) return `${base}led / ${base}ed`;
  return doubles(base) ? `${base}${base.at(-1)}ed` : `${base}ed`;
}

/** The table of a verb, regular unless its past forms are given. */
export function enVerb(base: string, past = edForm(base), participle = past): PackedTable {
  return {
    ind_present: `${base}|${base}|${sForm(base)}|${base}|${base}|${base}`,
    ind_past: six(past),
    imperative: `|${base}||||`,
    infinitive: base,
    ing_form: ingForm(base),
    past_participle: participle,
  };
}

/** A modal verb: the same form for every person, and nothing else. */
const modal = (present: string, past = ""): PackedTable => ({
  ind_present: six(present),
  ind_past: past ? six(past) : "|||||",
  imperative: "|||||",
  infinitive: "",
  ing_form: "",
  past_participle: "",
});

export const EN_VERBS: Record<string, PackedTable> = {
  ...Object.fromEntries(
    IRREGULAR.trim().split(/;\s*/).map((line) => {
      const [base, past, participle] = line.split(" ") as [string, string, string];
      return [base, enVerb(base, both(past), both(participle))];
    }),
  ),
  be: {
    ind_present: "am|are|is|are|are|are",
    ind_past: "was|were|was|were|were|were",
    imperative: "|be||||",
    infinitive: "be",
    ing_form: "being",
    past_participle: "been",
  },
  have: { ...enVerb("have", "had"), ind_present: "have|have|has|have|have|have" },
  do: enVerb("do", "did", "done"),
  can: modal("can", "could"),
  may: modal("may", "might"),
  will: modal("will", "would"),
  shall: modal("shall", "should"),
  must: modal("must"),
  should: modal("should"),
  ought: modal("ought"),
};
