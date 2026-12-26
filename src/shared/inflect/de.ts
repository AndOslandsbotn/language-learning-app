// German nouns and adjectives with their endings: Haus, Häuser, Hauses, Häusern; groß, große,
// größer. Where a word can go two ways both forms are made: these are only for finding words.
import type { Gender } from "../types.ts";
import type { FormKind, WordForm } from "../word-forms.ts";

const words = (s: string) => new Set(s.trim().split(/\s+/));

/** Haus: Häus; Apfel: Äpfel. The last a, o or u that isn't in the ending -e?. */
export const umlaut = (s: string): string =>
  s.replace(/(au|a|o|u)(?=[^aouäöü]*$)/i, (v) => ({ au: "äu", a: "ä", o: "ö", u: "ü", Au: "Äu", A: "Ä", O: "Ö", U: "Ü" })[v] ?? v);

// The plural of nouns that go their own way, also of words that end in one: Krankenhaus.
/** Hand, Hände. */
const UMLAUT_E = words(`
  Hand Wand Stadt Nacht Macht Kraft Kuh Maus Haut Nuss Angst Frucht Wurst Faust Kunst Ankunft Herkunft Zukunft Luft Brust Lust Schnur Not Braut Bank Axt Gans Laus
  Strand Stand Baum Raum Traum Zaun Bach Fluss Schluss Kuss Fuß Gruß Pass Anlass Zug Flug Krug Zahn Sohn Lohn Kopf Topf Knopf Hof Wolf Kampf Krampf Dampf Ball Fall Stall Saal Kanal Platz Satz Schatz
  Ansatz Schwanz Tanz Kranz Arzt Markt Bart Gast Palast Ast Hut Sturm Turm Wurm Sprung Stuhl Schrank Schlag Vertrag Auftrag Antrag Betrag Gang Anfang Empfang Zusammenhang Vorhang Hang Klang Gesang Rang
  Fuchs Hals Stoß Sturz Wunsch Bauch Brauch Gebrauch Schlauch Rock Block Stock Frosch Kauf Einkauf Verkauf Lauf Sarg Zwang Ton Plan Schwamm Stamm Damm Kamm Grund Rat Ausdruck Eindruck Witzbold
  Bischof Zustand Abstand Umstand Gegenstand Aufstand Geruch Bruch Spruch Korb Bahnhof Hahn Saft Koch Sack Diebstahl Anwalt Stab Spaß Strom Vorrat Duft Gebrauch Genuss
`);
/** Land, Länder; Bild, Bilder. */
const ER = words(`
  Land Haus Buch Blatt Rad Bad Glas Gras Grab Dach Fach Dorf Loch Schloss Volk Wort Huhn Tal Holz Lamm Amt Kalb Tuch Band Horn Schwert Kind Bild Lied Glied Kleid Feld Geld Ei Licht Gesicht Brett Schild Rind Nest Gespenst Gehalt
  Wald Mann Rand Mund Gott Geist Strauch Reichtum Wurm Irrtum
`);
/** The same with an umlaut, or only the plural's -n: Vater, Väter. */
const UMLAUT_ONLY = words("Vater Mutter Tochter Bruder Apfel Garten Vogel Mantel Nagel Hafen Ofen Laden Boden Schaden Faden Hammer Mangel Kloster Magen Graben Kasten Schwager Sattel");
/** Bett, Betten, though not feminine. */
const EN = words("Bett Hemd Ohr Verb Insekt Staat See Schmerz Muskel Stachel Typ Zeh Nerv Strahl Fleck Museum Zins Vetter Bauer Nachbar Ungar Pantoffel Ende Auge Interesse Statistik");
/** With -en in every form but the first: Mensch, Student. */
const WEAK = words(`
  Mensch Held Bär Prinz Fotograf Kamerad Architekt Idiot Pilot Soldat Planet Elefant Präsident Student Patient Assistent Herr Nachbar Bauer Tourist Polizist Journalist Christ Graf Chirurg Philosoph
  Demokrat Diplomat Kandidat Automat Athlet Poet Prophet Komponist Artist Zeuge
`);
const WEAK_END = /(ist|ent|ant|oge|graf|krat)$/;
const NOT_WEAK = words("Moment Kontinent Akzent Prozent Kontent Mist Zwist Advent Dienst");
/** English and other words with -s. */
const S = words(`
  Job Trend Chef Park Streik Test Link Cousin Opa Papa Oma Mama Schal Kaffee Tee Stau Team Hotel Restaurant Interview T-Shirt Ticket Baby Handy Party Show App E-Mail Website Uni Detail Niveau Menü Dessert Bonbon Genie Café
  Avocado Kamera Paprika Sofa Saison Balkon Club Ski Song Laptop Shop Star Hobby Blog Service
`);
const PLURALS = new Map(`
  Antwort Antworten | Kaffee Kaffees | Nachbar Nachbarn | Diebstahl Diebstähle | Brauch Bräuche | Pflicht Pflichten | Bar Bars | Geschmack Geschmäcker | Charakter Charaktere | Phänomen Phänomene | Feuerwehrmann Feuerwehrmänner/Feuerwehrleute | Schlacht Schlachten | Firma Firmen | Thema Themen | Schema Schemata/Schemas/Schemen | Klima Klimata/Klimas | Drama Dramen | Skala Skalen/Skalas | Villa Villen | Konto Konten | Risiko Risiken | Praxis Praxen | Basis Basen | Virus Viren | Rhythmus Rhythmen
  | Zirkus Zirkusse | Bus Busse | Kurs Kurse | Datum Daten | Fakt Fakten | Material Materialien | Prinzip Prinzipien | Mineral Mineralien | Museum Museen | Zeugnis Zeugnisse | Herz Herzen | Name Namen | Gedanke Gedanken | Glaube Glauben
  | Buchstabe Buchstaben | Wille Willen | Käse Käse | Knie Knie | Ski Ski/Skier | Dieb Diebe | Pilz Pilze | Koffer Koffer | Seemann Seeleute | Kaufmann Kaufleute | Balkon Balkone/Balkons | Park Parks/Parke | Test Tests/Teste
  | Wort Worte/Wörter | Bank Banken/Bänke | Mutter Mütter | Mais - | Reis - | Ingenieur Ingenieure | Profit Profite | Kredit Kredite | Sache Sachen | Tee Tees | See Seen | Schnee - | Allee Alleen | Idee Ideen | Armee Armeen | Fee Feen
  | Motor Motoren | Stadion Stadien | Studio Studios | Lexikon Lexika | Komma Kommas | Bau Bauten | Rat Räte | Vorschlag Vorschläge | Leute - | Eltern - | Großeltern - | Ferien - | Kosten - | Jeans - | USA - | Jura - | Mal Male | Merkmal Merkmale
  | Monat Monate | Salat Salate | Zitat Zitate | Quadrat Quadrate | Grad Grade | Kamerad Kameraden | Resultat Resultate | Ton Töne | Polizei - | Partei Parteien | Datei Dateien | Bäckerei Bäckereien | Europa - | Material Materialien
  | Ball Bälle | Verlust Verluste | August - | Ankunft Ankünfte | Papier Papiere | Heimat - | Urteil Urteile | Teil Teile | Metall Metalle | Lineal Lineale | Kristall Kristalle | Hund Hunde | Mond Monde | Freund Freunde | Brand Brände
`.split("|").map((x) => x.trim().split(" ") as [string, string]));

/** Only one form, so that Dank isn't "danke" and Kohl isn't "Kohle". */
const NO_PLURAL = words(`
  Dank Hass Schlaf Rauch Durst Hunger Müll Kohl Ausland Deutschland England Frankreich Spanien Italien Norwegen Schutz Stress Schlamm Staub Blut Obst Mehl Mut Zorn Stolz Wachstum Verkehr Stahl Gold Silber Sand Publikum
  Internet Tennis Armut Vernunft Wut Scham Furcht Eifersucht Geduld Neugier Unsinn Wahnsinn Milch Butter Honig Knoblauch Gepäck Lärm Fleisch Eis Erdöl Benzin Schweiß Jugend Tod Verstand Glück Gehör Nudeln Lächeln
  Gegenwart Mathematik Physik Musik Tourismus Justiz Umwelt Unterricht Eigentum Heimat Zutritt
`);

/** The word itself or the last part of it is in the list. Short ones only as a real part: Ei. */
function entry<T>(w: string, has: (x: string) => T | undefined): { found: T; front: string } | null {
  const whole = has(w);
  if (whole !== undefined) return { found: whole, front: "" };
  for (let i = 2; i <= w.length - 3; i++) {
    if (i === 2 && !/^(Un|Ab|An|Um|Zu|Be|Ge|Ur|Ei|Öl)/.test(w)) continue; // not Kr-Eis, St-Rand
    const found = has(w[i]!.toUpperCase() + w.slice(i + 1));
    if (found !== undefined) return { found, front: w.slice(0, i) };
  }
  return null;
}
const inList = (list: ReadonlySet<string>, w: string) => entry(w, (x) => (list.has(x) ? true : undefined)) !== null;

function pluralsOf(w: string, gender: Gender | null): string[] {
  if (!PLURALS.has(w) && entry(w, (x) => (NO_PLURAL.has(x) && (x === w || x.length > 3) ? true : undefined))) return [];
  const own = entry(w, (x) => PLURALS.get(x));
  if (own) return own.found === "-" ? [] : own.found.split("/").map((p) => (own.front ? own.front + p.toLowerCase() : p));
  if (inList(UMLAUT_ONLY, w)) return [umlaut(w)];
  if (S.has(w)) return [`${w}s`];
  if (WEAK.has(w)) return [/(er|ar)$/.test(w) ? `${w}n` : w.endsWith("e") ? `${w}n` : `${w}en`];
  if (inList(ER, w)) return [`${umlaut(w)}er`];
  if (inList(UMLAUT_E, w)) return [`${umlaut(w)}e`];
  if (inList(EN, w)) return [/(e|el|er)$/.test(w) ? `${w}n` : `${w}en`];
  if (/nis$/.test(w)) return [`${w}se`];
  if (/(eum|ium|uum)$/.test(w)) return [w.replace(/um$/, "en")];
  if (/[^aeiou]um$/.test(w) && w.length > 5 && !/(tum|baum|raum)$/.test(w)) return [w.replace(/um$/, "en")];
  if (/ismus$/.test(w)) return [w.replace(/us$/, "en")];
  if (gender === "feminine") {
    if (/in$/.test(w) && w.length > 4 && !/(medizin)$/i.test(w)) return [`${w}nen`];
    if (/[aoiy]$/.test(w)) return [`${w}s`];
    if (/(e|el|er|ie)$/.test(w)) return [`${w}n`];
    return [`${w}en`];
  }
  if (/[aouiy]$/.test(w) && !/(ei|ai|au|eu)$/.test(w)) return [`${w}s`];
  // Tier, Spiel, Meer; but Spanier
  if (/([^e]ier|iel|eer)$/.test(w) && !/(Span|Belg|Austral|Brasil|Ind|Argentin)ier$/.test(w)) return [`${w}e`];
  if (gender === "neuter") {
    if (/^Ge.*e$/.test(w) || /(chen|lein|er|el|en)$/.test(w)) return [w];
    if (/e$/.test(w)) return [`${w}n`];
    return [`${w}e`];
  }
  if (/e$/.test(w)) return [`${w}n`];
  if (WEAK_END.test(w) && !NOT_WEAK.has(w)) return [`${w}en`];
  if (/(er|el|en)$/.test(w)) return [w];
  if (/or$/.test(w)) return [`${w}en`];
  return [`${w}e`];
}

function noun(w: string, gender: Gender | null, woman: boolean | null): WordForm[] {
  const out: WordForm[] = [];
  const add = (form: string, kind: FormKind) => void out.push({ form, kind });
  if (gender === "both") {
    // der Fremde, ein Fremder, die Fremden
    add(`${w}n`, "plural");
    add(`${w}r`, "inflected");
    return out;
  }
  const plurals = pluralsOf(w, gender);
  for (const p of plurals) add(p, "plural");
  for (const p of plurals) if (!/[ns]$/.test(p)) add(`${p}n`, "inflected"); // den Häusern
  if (gender === "masculine" || gender === "neuter") {
    const weak = gender === "masculine" && (WEAK.has(w) || (/e$/.test(w) && !/(ee|Käse|Charme|Service)$/.test(w)) || (WEAK_END.test(w) && !NOT_WEAK.has(w)));
    if (weak) {
      add(w === "Herr" ? "Herrn" : /(e|er|ar)$/.test(w) ? `${w}n` : `${w}en`, "inflected");
      if (/^(Name|Gedanke|Glaube|Buchstabe|Wille)$/.test(w) || /name$/.test(w)) add(`${w}ns`, "genitive");
    } else if (/nis$/.test(w)) add(`${w}ses`, "genitive");
    else if (/[^b]us$|ismus$/.test(w)) add(w, "genitive");
    else {
      if (!/(s|ß|x|z)$/.test(w)) add(`${w}s`, "genitive");
      if (!/(er|el|en|chen|[aeiouy])$/.test(w)) add(w === "Bus" ? "Busses" : `${w}es`, "genitive");
    }
    if (/(^|[a-z])(haus|Haus)$/.test(w)) add(`${w}e`, "inflected"); // zu Hause
  }
  if (woman) {
    // Freund, Freundin; Kollege, Kollegin; Arzt, Ärztin
    const stem = w.replace(/e$/, "");
    const f = `${/^(Koch|Bauer|Anwalt|Arzt|Franzose)$/.test(w) ? umlaut(stem) : stem}in`;
    add(f, "feminine");
    add(`${f}nen`, "femininePlural");
  }
  return out;
}

const COMPARED = new Map(("gut:besser:best hoch:höher:höchst nah:näher:nächst viel:mehr:meist groß:größer:größt").split(" ").map((x) => x.split(":")).map(([w, ...r]) => [w!, r as [string, string]]));
const UMLAUT = words("alt jung lang kurz warm kalt stark schwach klug dumm hart scharf arm krank schwarz rot gesund grob");
const SAME = words("rosa lila orange extra prima allein egal mehr weniger beige klasse super gratis pleite");

function adjective(w: string): WordForm[] {
  const out: WordForm[] = [];
  if (/^(besser|größer|kleiner|schlechter|schlimmer|höher|älter|jünger)$/.test(w)) return ["e", "en", "er", "es", "em"].map((e) => ({ form: w + e, kind: "inflected" }));
  if (SAME.has(w) || /[^a-zäöüß]/.test(w) || /(er|e)$/.test(w) && /^(anderer|erste|zweite|dritte|letzte|nächste|folgende|andere|einzige|gleiche|obere|untere|mittlere|mehrere|rechte|linke|\w*ste)$/.test(w)) {
    if (/e$/.test(w) && !SAME.has(w)) for (const e of ["n", "r", "s", "m"]) out.push({ form: w + e, kind: "inflected" });
    return out;
  }
  const add = (stem: string, kind: FormKind) => ["e", "en", "er", "es", "em"].forEach((e) => out.push({ form: stem + e, kind }));
  // dunkel, dunkle; teuer, teure; müde, müden; hoch, hohe
  const stem = w === "hoch" ? "hoh" : /el$/.test(w) && !/(iel|ell)$/.test(w) ? `${w.slice(0, -2)}l` : /(eu|au)er$/.test(w) ? `${w.slice(0, -2)}r` : w.replace(/e$/, "");
  const [more, most] = COMPARED.get(w) ?? [`${UMLAUT.has(w) ? umlaut(stem) : stem}er`, `${UMLAUT.has(w) ? umlaut(w) : w.replace(/e$/, "")}${/(d|t|s|ß|z|sch|x)e?$/.test(w) && !/(end|isch)$/.test(w) ? "e" : ""}st`];
  out.push({ form: more, kind: "comparative" });
  add(stem, "inflected");
  if (more !== "mehr") add(more, "comparative");
  add(most, "superlative");
  if (/^(neu|frei|genau)$/.test(w)) add(`${w}est`, "superlative");
  return out;
}

export function deForms(w: string, isNoun: boolean, gender: Gender | null, feminine: boolean | null): WordForm[] {
  if (/\s/.test(w)) return [];
  return isNoun ? noun(w[0]!.toUpperCase() + w.slice(1), gender, feminine) : adjective(w.toLowerCase());
}
