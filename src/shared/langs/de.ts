// German: the names of its forms, the texts of its pages and the notes for the prompt.
import type { Language } from "../languages.ts";

export const de: Language = {
  code: "de",
  name: "Deutsch",
  colour: "#44403c",
  englishName: "German",
  examples: {
    easy: [["Boot", "Ein Ding. Es fährt auf dem Wasser."], ["Obst", "Süßes Essen. Es kommt von Bäumen."], ["laufen", "Sehr schnell gehen, mit den Beinen."]],
    gap: { word: "Strand", good: "Wir baden im Meer und liegen in der Sonne am ___.", bad: "Wir gehen zum ___." },
  },
  verbForms: [
    { code: "ind_present", name: "Präsens", finite: true },
    { code: "ind_present_perfect", name: "Perfekt", finite: true, compoundOf: "ind_present" },
    { code: "ind_preterite", name: "Präteritum", finite: true },
    { code: "ind_pluperfect", name: "Plusquamperfekt", finite: true, compoundOf: "ind_preterite" },
    // The future and "würde" are made with werden: see DE_WERDEN in conjugate.ts.
    { code: "ind_future", name: "Futur I", finite: true, compoundOf: "ind_present" },
    { code: "ind_future_perfect", name: "Futur II", finite: true, compoundOf: "ind_present" },
    { code: "subj_present", name: "Konjunktiv I", finite: true },
    { code: "subj_present_perfect", name: "Konjunktiv I Perfekt", finite: true, compoundOf: "subj_present" },
    { code: "subj_past", name: "Konjunktiv II", finite: true },
    { code: "subj_past_perfect", name: "Konjunktiv II Vergangenheit", finite: true, compoundOf: "subj_past" },
    { code: "conditional", name: "Konjunktiv II mit würde", finite: true, compoundOf: "subj_past" },
    { code: "imperative", name: "Imperativ", finite: true },
    { code: "infinitive", name: "Infinitiv", finite: false },
    { code: "present_participle", name: "Partizip I", finite: false },
    { code: "past_participle", name: "Partizip II", finite: false },
  ],
  moods: [
    { name: "Indikativ", forms: ["ind_present", "ind_present_perfect", "ind_preterite", "ind_pluperfect", "ind_future", "ind_future_perfect"] },
    { name: "Konjunktiv", forms: ["subj_present", "subj_present_perfect", "subj_past", "subj_past_perfect", "conditional"] },
    { name: "Imperativ", forms: ["imperative"] },
  ],
  nonFinite: { name: "Infinite Formen", forms: ["infinitive", "present_participle", "past_participle"] },
  pronouns: ["ich", "du", "er/sie/es", "wir", "ihr", "sie/Sie"],
  imperativePronouns: ["", "(du)", "", "", "(ihr)", ""],
  genders: ["masculine", "feminine", "neuter"],
  partOfSpeech: {
    noun: "Substantiv", verb: "Verb", adjective: "Adjektiv", adverb: "Adverb", pronoun: "Pronomen", preposition: "Präposition",
    conjunction: "Konjunktion", determiner: "Artikelwort", interjection: "Interjektion", phrase: "Ausdruck", other: "anderes",
  },
  noun: { masculine: "Substantiv, maskulin", feminine: "Substantiv, feminin", both: "Substantiv, maskulin und feminin", neuter: "Substantiv, neutral", common: "Substantiv, maskulin und feminin" },
  person: (p, n) => {
    const who = { singular: { 1: "ich", 2: "du", 3: "er, sie, es" }, plural: { 1: "wir", 2: "ihr", 3: "sie, Sie" } }[n][p];
    return `${p}. Person ${n === "singular" ? "Singular" : "Plural"} (${who})`;
  },
  ui: {
    hint: "Hinweis",
    synonyms: "Synonyme",
    translation: { en: "Englisch", es: "Spanisch", fr: "Französisch", nb: "Norwegisch" },
    gloss: { en: "Erklärung auf Englisch", es: "Erklärung auf Spanisch", fr: "Erklärung auf Französisch", nb: "Erklärung auf Norwegisch" },
    more: "Mehr",
    less: "Weniger",
    conjugation: "Konjugation",
    allTenses: "Alle Zeitformen",
    loading: "Die Konjugation wird geladen…",
    flag: {
      button: "Ein Problem mit diesen Hinweisen melden",
      reasons: { gives_away: "Verrät die Antwort", wrong_meaning: "Falsche Bedeutung", wrong_grammar: "Falsche Grammatik", other: "Anderes" },
      note: "Kommentar (freiwillig)",
      save: "Speichern",
      cancel: "Abbrechen",
      saved: "Gespeichert. Danke!",
    },
    marked: { know: "Das kenne ich", hints: "Hinweise zeigen", oops: "Ups, das kannte ich nicht" },
    many: {
      these: (n) => (n === 1 ? "Ich kenne dieses Wort" : `Ich kenne diese ${n} Wörter`),
      saved: (n) => (n === 1 ? "1 Wort als bekannt markiert" : `${n} Wörter als bekannt markiert`),
      undo: "Rückgängig",
      close: "Schließen",
    },
    drill: {
      quiz: "Die Konjugation üben",
      title: "Konjugation",
      whichVerb: "Welches Verb möchtest du üben?",
      whichTense: (w) => `„${w}“: Welche Zeitform ist das?`,
      whichPerson: (w) => `„${w}“: Welche Person ist das?`,
      place: "Setze die Formen an ihren Platz",
      whichOne: "Welche ist richtig?",
      writeForms: "Schreibe die Formen",
      write: "Lieber schreiben",
      choose: "Lieber auswählen",
      check: "Prüfen",
      next: "Weiter",
      again: "Noch einmal",
      done: "Fertig",
      practise: "Üben",
      right: "Richtig.",
      also: (x) => `Es kann auch das sein: ${x}.`,
      itIs: (x) => `Richtig ist: ${x}.`,
      all: "Alles richtig!",
      some: (n, of) => `${n} von ${of} richtig.`,
      almost: "Fast: Achte auf ä, ö, ü und ß.",
      tenseKnown: (x) => `Diese Zeitform kannst du: ${x}.`,
      tomorrow: "Die Punkte für heute sind hier schon gezählt. Übe an einem anderen Tag oder schreibe die Formen, um 10 zu erreichen.",
      known: (n, of) => `${n} von ${of} Zeitformen bekannt`,
      pick: "Wähle eine Zeitform, um sie zu üben.",
      note: "Tippe beim Lesen auf das Q neben einem Verb oder wähle hier eines zum Üben.",
      half: "zur Hälfte",
      full: "bekannt",
      verb: "Verb",
      showAll: (n) => `Alle ${n} Verben zeigen`,
      showFewer: "Weniger zeigen",
      allMoods: "Alle",
    },
    listen: { word: "Anhören", paragraph: "Den Absatz anhören", selection: "Die Auswahl anhören", stop: "Stopp" },
    article: { known: (n, of, p) => `Bekannte Wörter: ${n} von ${of} (${p} %)`, percent: (p) => `${p} %`, check: "Niveau prüfen", level: (l) => `Niveau ${l} (Claude)` },
    summary: { show: "Zusammenfassung des Absatzes", many: "Zusammenfassung der letzten % Absätze", hide: "Zusammenfassung schließen" },
    check: {
      one: "Absatz gelesen und verstanden",
      rest: (n) => (n === 1 ? "Den letzten Absatz abhaken" : `Die übrigen ${n} Absätze abhaken`),
      saved: (n) => (n === 1 ? "1 Absatz abgehakt" : `${n} Absätze abgehakt`),
      goal: { title: "Leseziel für heute erreicht!", line: (n, days) => `${n} Wörter gelesen${days > 1 ? ` · ${days} Tage in Folge` : ""}` },
    },
    parts: { read: "Lesen", practice: "Üben", progress: "Fortschritt" },
    level: {
      label: "Dein Niveau",
      names: { A1: "Anfänger", A2: "Grundkenntnisse", B1: "Mittelstufe", B2: "obere Mittelstufe", C1: "fortgeschritten", C2: "fast muttersprachlich" },
      note: "Neue Hinweise werden für dieses Niveau geschrieben.",
    },
    cards: {
      title: "Karteikarten",
      make: (n) => (n ? `Karten erstellen (${n})` : "Karten erstellen"),
      none: "Zu diesen Wörtern sind noch keine Hinweise gespeichert. Schlage sie auf einer Seite noch einmal nach.",
      question: { synonyms: "Welches Wort bedeutet das Gleiche?", gap: "Welches Wort fehlt?", word: "Welches Wort ist es?", explanation: "Was bedeutet es?" },
      dontKnow: "Ich weiß es nicht",
      loading: "Die Karten werden vorbereitet…",
      right: "Richtig",
      wrong: "Das nicht",
      old: "Kennst du dieses Wort noch?",
      oldAgain: "Das Wort kommt wieder zu denen, die du gerade lernst.",
      bad: "Schlechter Hinweis",
      badDone: "Danke, er kommt nicht wieder.",
      next: "Weiter",
      done: (n, k) => `Du hast ${n} ${n === 1 ? "Karte" : "Karten"} durchgesehen, ${k} richtig.`,
    },
    thisWeek: "Diese Woche",
    weekSummary: (n, k) => `${n} ${n === 1 ? "Wort" : "Wörter"} nachgeschlagen; bei ${k} reichte der erste Hinweis.`,
    learnedThisWeek: (n) => `${n} ${n === 1 ? "Wort" : "Wörter"} gelernt.`,
    vocabulary: {
      title: "Wortschatz",
      words: (n) => (n === 1 ? "Wort" : "Wörter"),
      toGo: (n, m) => `noch ${n} bis ${m}`,
      read: "Gelesene Wörter",
      known: "Bekannte Wörter",
      learned: "Mit WordRaven gelernt",
      total: "Gesamt",
      lastWeek: "7 Tage",
      growth: "Entwicklung",
      about: "Über den Wortschatz",
      note: [
        "Gelesene Wörter: alle verschiedenen Wörter in den abgehakten Absätzen und die Wörter, die du als bekannt markiert oder nachgeschlagen hast.",
        "Bekannte Wörter: die mit 10 Punkten. Das ist dein Wortschatz. Ein Wort kommt auf 10, wenn du es als bekannt markierst oder nach zwei Artikeln ohne Hinweis. Brauchst du wieder einen Hinweis, fällt es heraus, bis es erneut 10 Punkte hat.",
        "Mit WordRaven gelernt: bekannte Wörter, für die du früher einen Hinweis gebraucht hast.",
        "Es zählen nur Wörter, die WordRaven gesehen hat. Du kennst sicher noch mehr.",
      ],
    },
    learningWords: "Wörter, die du gerade lernst",
    knownWords: "Gelernte Wörter",
    groups: { verb: "Verben", noun: "Substantive", adjective: "Adjektive", adverb: "Adverbien", phrase: "Ausdrücke", other: "Andere Wörter" },
    noLookups: "Noch nichts nachgeschlagen.",
    noneLearning: "Du lernst gerade keine Wörter.",
    filter: {
      points: "Punkte",
      all: "Alle",
      shown: (n, step) => {
        const w = n === 1 ? "Wort" : "Wörter";
        return step === null ? (n === 1 ? "1 Wort wird gezeigt." : `Alle ${n} Wörter werden gezeigt.`) : `${n} ${w} mit ${step.replace("<", "unter")} Punkten.`;
      },
    },
    getConjugation: {
      note: "Die Konjugation dieses Verbs ist nicht dabei. Claude danach zu fragen kostet weniger als $0.01, nur ein Mal.",
      button: "Konjugation holen",
    },
    columns: { word: "Wort", lookups: "Nachgeschlagen", status: "Stand" },
    status: { new: "neu", learning: "wird gelernt", known: "bekannt" },
  },
  promptNotes: `German rules:
- Nouns: the lemma is the nominative singular with its capital letter (Häusern -> Haus, des Mannes -> Mann). gender: masculine for "der", feminine for "die", neuter for "das". A noun made from an adjective or participle keeps the ending -e (der Angestellte, ein Angestellter -> Angestellte), gender both.
- Adjectives: the lemma is the form without an ending (großen, größer, am größten -> groß).
- Verbs: the lemma is the infinitive (ging -> gehen). A verb with a separable prefix has its lemma in one word, also when the prefix is at the end of the clause: "ruft ... an" -> anrufen, "stellte ... fest" -> feststellen. Look for the prefix before you choose the lemma, and explain the whole verb. If the word selected is the prefix itself, the lemma is the whole verb too.
- Verbs with "sich": lemma with "sich" in front (freut sich -> sich freuen) when it is used with it in that meaning.
- haben or sein + participle is ind_present_perfect (hat gesagt, ist gegangen) or ind_pluperfect (hatte gesagt); werden + infinitive is ind_future; würde + infinitive is conditional; hätte or wäre + participle is subj_past_perfect. The auxiliary alone, when selected, keeps its own lemma but gets the code of the whole tense.
- Passive (wird gebaut, wurde gebaut): the participle is past_participle, the lemma is the main verb.
- Reported speech: er sagte, er sei krank -> subj_present; sei gewesen, habe gesagt -> subj_present_perfect. Where the form is the same as the indicative and nothing shows a subjunctive, give the indicative.
- "Sie" (formal) is the 3rd person plural. ihr is the 2nd person plural.
- A participle or adjective before a noun is an adjective unless its meaning as a verb is clear.
- Compounds are one word: the lemma is the whole compound (Krankenhäuser -> Krankenhaus), and the explanation is about the whole word.
- Prepositions joined to an article keep that form (im, zum, ans).
- Examples of fixed expressions: zum Beispiel, auf jeden Fall, es gibt, im Laufe, in Bezug auf, Bescheid sagen.`,
};
