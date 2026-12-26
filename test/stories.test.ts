import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { allowedAt, checkScene, checkStory, checkText, frenchForms, RULES, sentencesOf, spanishForms } from "../scripts/story-check.ts";
import { indexOf, pageOf, readLine, readShelves, sceneSvg, translationsFor, wordsOf } from "../scripts/story-files.ts";
import { addressOf, filterStories, hintsFrom, inOrder, NO_FILTER, progressOf, storyAt, storyUrl, storyView, tappedWord, textToOpen, wordIn, type StoryIndex, type StoryWords } from "../src/shared/story.ts";
import { articleId } from "../src/shared/reading.ts";

const shelves = readShelves();
const es = shelves.find((s) => s.language === "es")!;
const french = shelves.find((s) => s.language === "fr")!;
const sagrada = es.stories.find((s) => s.file.id === "sagrada-familia")!;
const [a1, a2] = sagrada.texts;

test("the verb forms in sentences with a known answer", () => {
  const forms = (s: string) => spanishForms(s).map((f) => `${f.text}: ${f.forms.sort().join("/")}${f.maybeNot ? " (or no verb)" : ""}`).join("; ");
  // What looks like a compound and is none.
  assert.equal(forms("Voy a Madrid."), "Voy: ind_present");
  assert.equal(forms("Vamos a la iglesia."), "Vamos: ind_present");
  assert.equal(forms("Mi abuelo está cansado."), "está: ind_present");
  // What is one.
  assert.equal(forms("Hoy voy a comer con Ana."), "voy a comer: ir_a_infinitive");
  assert.equal(forms("Ana ha comido una manzana."), "ha comido: ind_present_perfect");
  assert.equal(forms("Lucía me ha dicho la verdad."), "ha dicho: ind_present_perfect");
  assert.equal(forms("El tren había salido."), "había salido: ind_pluperfect");
  assert.equal(forms("Ana está comiendo."), "está comiendo: estar_gerund; está: ind_present");
  // One form with two meanings.
  assert.equal(forms("Nosotros hablamos mucho."), "hablamos: ind_present/ind_preterite");
  assert.equal(forms("Ella hablaba mucho."), "hablaba: ind_imperfect");
  assert.equal(forms("Ella busca un libro."), "busca: ind_present");
  // Not at A1 and A2.
  assert.equal(forms("Mañana comeré con ella."), "comeré: ind_future");
  assert.equal(forms("Quiero que vengas."), "Quiero: ind_present; vengas: subj_present");
  assert.equal(forms("Ana compraría un coche."), "compraría: ind_conditional");
  // Small words that look like a verb, and one that may be one.
  assert.equal(forms("Es para ti, como siempre."), "Es: ind_present");
  assert.match(forms("La visita es larga."), /^visita: .*\(or no verb\); es: ind_present$/);
});

test("the grammar of each level builds on the one before", () => {
  const rules = RULES.es!;
  assert.ok(allowedAt(rules, "A0").has("ind_present"));
  assert.ok(!allowedAt(rules, "A0").has("ir_a_infinitive"));
  assert.ok(!allowedAt(rules, "A1").has("ind_preterite"));
  assert.ok(allowedAt(rules, "A2").has("ind_preterite"));
  for (const form of ["ind_future", "subj_present", "ind_pluperfect", "ind_conditional"]) {
    assert.ok(!allowedAt(rules, "A2").has(form), form);
    assert.ok(allowedAt(rules, "B1").has(form), form);
  }
  assert.ok(!allowedAt(rules, "B1").has("subj_imperfect"));
});

test("sentences, also in a conversation", () => {
  assert.deepEqual(sentencesOf("—¿Te gusta? —pregunta el abuelo. —Sí."), ["—¿Te gusta? —pregunta el abuelo.", "—Sí."]);
  assert.deepEqual(sentencesOf("Un día dijo: «Mi cliente no tiene prisa». Su cliente era Dios."), ["Un día dijo: «Mi cliente no tiene prisa».", "Su cliente era Dios."]);
  assert.deepEqual(sentencesOf("—¿Una tortuga? ¿En una iglesia?"), ["—¿Una tortuga?", "¿En una iglesia?"]);
});

test("all stories pass the checks", () => {
  for (const shelf of shelves) {
    for (const story of shelf.stories) {
      const size = (file: string) => (existsSync(join(story.dir, file)) ? statSync(join(story.dir, file)).size : null);
      assert.deepEqual(checkStory(story, shelf.language, size).fails, [], story.file.id);
      for (const { level, text, words } of story.texts) assert.deepEqual(checkText(shelf, story.file, level, text, words, sceneSvg(story, text)).fails, [], `${story.file.id} ${level}`);
    }
  }
});

test("the checks find what is wrong", () => {
  const fails = (change: Partial<typeof a1.text>, words = a1!.words) => checkText(es, sagrada.file, "A1", { ...a1!.text, ...change }, words).fails.join("\n");
  const swap = (from: string, to: string) => ({ paragraphs: a1!.text.paragraphs.map((p) => p.replace(from, to)) });
  assert.equal(fails({}), "");
  assert.match(fails({ sources: [] }), /no sources/);
  assert.match(fails({ storyId: "x" }), /storyId/);
  assert.match(fails({ paragraphs: a1!.text.paragraphs.slice(0, 4), focusSpans: [] }), /words; 80 to 150/);
  assert.match(fails(swap("Visitan la Sagrada Familia.", "Visitaron la Sagrada Familia.")), /ind_preterite is not for A1/);
  assert.match(fails(swap("Es una iglesia", "Es, ahora, una iglesia")), /no hint for: ahora/);
  assert.match(fails({ grammarFocus: { ...a1!.text.grammarFocus, example: "Aquí vive un gato." } }), /no sentence of the text/);
  assert.match(fails({ focusSpans: [{ paragraph: 0, start: 0, end: 5, text: "tiene" }] }), /focusSpans/);
  assert.match(fails({}, { ...a1!.words, perro: "perro noun | dog | hund | chien" }), /"perro" is not about anything/);
  assert.match(fails({}, { ...a1!.words, busca: "buscar verb ind_imperfect 3s | a | b | c" }), /is not the ind_imperfect of buscar/);
  const photo = (change: object) => checkStory({ dir: sagrada.dir, file: { ...sagrada.file, images: [{ ...sagrada.file.images[0]!, ...change }] } }, "es", () => 1000).fails.join();
  assert.equal(photo({}), "");
  assert.match(photo({ author: "" }), /no author/);
  assert.match(photo({ licence: "CC BY-NC 2.0" }), /licence/);
  assert.equal(photo({ own: true, author: undefined, licence: undefined, sourceUrl: undefined, licenceUrl: undefined }), "");
});

test("a contrast needs both of its sides", () => {
  const { file, texts } = es.stories.find((s) => s.file.id === "lost-phone")!;
  const a2 = texts.find((t) => t.text.level === "A2");
  const warnings = (text: typeof a2) => checkText(es, file, "A2", text!.text, text!.words).warnings.join("\n");
  assert.doesNotMatch(warnings(a2), /of each/);
  const short = { ...a2!, text: { ...a2!.text, paragraphs: a2!.text.paragraphs.slice(0, 1), focusSpans: a2!.text.focusSpans.filter((x) => x.paragraph === 0) } };
  assert.match(warnings(short), /0 times ind_preterite; at least 5 wanted of each/);
});

test("no thing in a picture lies under a later one, where a finger would tap it", () => {
  for (const { file, texts } of [...es.stories, ...french.stories])
    for (const { text } of texts) {
      const words = text.scene?.words ?? [];
      words.forEach(({ word, box: [x, y, w, h] }, i) => {
        const over = words.slice(i + 1).filter(({ box: [l, t, a, b] }) => x + w / 2 > l && x + w / 2 < l + a && y + h / 2 > t && y + h / 2 < t + b);
        assert.deepEqual(over.map((o) => o.word), [], `${file.id}: ${word}`);
      });
    }
});

test("a drawing of our own has no credit under it", () => {
  const own = es.stories.find((s) => s.file.id === "market")!;
  assert.doesNotMatch(pageOf(own, own.texts[0]!.text, true), /figcaption/);
  assert.match(pageOf(sagrada, a2!.text, true), /figcaption/);
});

test("a text at A0 has a picture to tap", () => {
  const market = es.stories.find((s) => s.file.id === "market")!;
  const [a0, next] = market.texts;
  assert.equal(a0!.level, "A0");
  const scene = a0!.text.scene!;
  const svg = sceneSvg(market, a0!.text)!;
  const fails = (words: typeof scene.words, drawing: string | null = svg) => checkScene(es, { ...scene, words }, a0!.words, drawing).join("\n");
  const [apple] = scene.words;
  assert.equal(fails(scene.words), "");
  assert.match(fails(scene.words, null), /not there/);
  assert.match(fails([{ ...apple!, objectId: "fish" }]), /"fish" is not in/);
  assert.match(fails([{ ...apple!, article: "el" }]), /wrong article/);
  assert.match(fails([{ ...apple!, word: "pez" }]), /no hint for "pez"/);
  // French: l' before a vowel, and no Spanish word in the drawing.
  const marche = french.stories.find((s) => s.file.id === "market")!;
  const things = marche.texts[0]!.text.scene!;
  const orange = things.words.find((w) => w.word === "orange")!;
  const inFrench = (words: typeof things.words) => checkScene(french, { ...things, words }, marche.texts[0]!.words, sceneSvg(marche, marche.texts[0]!.text)!).join("\n");
  assert.equal(inFrench(things.words), "");
  assert.match(inFrench([{ ...orange, article: "la" }]), /wrong article/);
  const cafe = french.stories.find((s) => s.file.id === "cafe")!;
  assert.match(sceneSvg(cafe, cafe.texts[0]!.text)!, />lait</);
  assert.match(fails([{ ...apple!, box: [700, 100, 200, 200] }]), /outside/);
  assert.match(fails([{ ...apple!, box: [100, 100, 60, 200] }]), /too small/);
  assert.match(checkText(es, market.file, "A0", { ...a0!.text, scene: undefined }, a0!.words).fails.join(), /has a picture to tap/);
  assert.match(checkText(es, market.file, "A1", { ...next!.text, scene }, next!.words, svg).fails.join(), /no other has/);

  const place = { language: "es", id: "market", level: "A0" as const };
  assert.deepEqual(storyAt(storyUrl(place)), place);
  const view = storyView(ready(), place, new Set(["es/market/a0"]))!;
  assert.equal(view.scene!.words[0]!.name, "la manzana");
  assert.ok(view.scene!.words.every((w) => w.translation && w.box.every((x) => x >= 0 && x <= 100)));
  assert.equal(view.next[0]!.href, "a1.html");
  assert.equal(storyView(ready(), { ...place, level: "A1" }, new Set())!.scene, null);
  assert.match(pageOf(market, a0!.text, true), /<img src="scene-1.svg"[^>]*><div id="story-scene">/);
  assert.doesNotMatch(pageOf(market, next!.text, true), /story-scene/);
});

test("the hints of a word depend on where it is", () => {
  const words = wordsOf(es, a1!.words);
  const [first] = a1!.text.paragraphs;
  assert.equal(wordIn(words, "tiene", first!)?.translation.en, "has; (with age) is");
  const last = a1!.text.paragraphs.at(-1)!;
  assert.match(wordIn(words, "tiene", last)!.translation.en!, /in a hurry/);
  assert.equal(wordIn(words, "tiene prisa", last)?.partOfSpeech, "phrase");
  const turtle = a1!.text.paragraphs[5]!;
  // "de" twice in one paragraph: the place tells which.
  assert.equal(wordIn(words, "de", turtle, turtle.indexOf("de piedra"))?.translation.en, "made of");
  assert.match(wordIn(words, "de", turtle, turtle.indexOf("de una"))!.translation.en!, /under/);
  assert.equal(wordIn(words, "Marta", first!)?.name, true);
  assert.equal(wordIn(words, "tiene nueve años", first!), null);
  const tiene = wordIn(words, "Tiene", first!)!;
  assert.deepEqual(tiene.verb, { form: "ind_present", person: 3, number: "singular" });
  assert.deepEqual(hintsFrom(tiene, "nb", { explanation: false, synonyms: false }), { hint1: "", hint2: [], hint3: "har; (om alder) er", lemma: "tener", partOfSpeech: "verb", gender: null, verb: tiene.verb });
  assert.equal(hintsFrom(tiene, "es", { explanation: true, synonyms: true }), null);
  assert.equal(readLine("tener verb | has", "es"), null);
  assert.deepEqual(translationsFor("es"), ["en", "nb", "fr"]);
});

test("a story has one address, in the app and in the extension", async () => {
  const place = { language: "es", id: "sagrada-familia", level: "A1" as const };
  const url = storyUrl(place);
  assert.equal(url, "https://stories.wordraven.invalid/es/sagrada-familia/a1.html");
  assert.deepEqual(storyAt(url), place);
  assert.equal(storyAt("https://elpais.com/es/sagrada-familia/a1.html"), null);
  assert.equal(storyAt("http://stories.wordraven.invalid/es/x/a1.html"), null);
  const own = new URL("chrome-extension://abc/stories/es/sagrada-familia/a1.html");
  assert.equal(addressOf(own), url);
  assert.equal(addressOf(new URL("https://elpais.com/stories/es/sagrada-familia/a1.html")), "https://elpais.com/stories/es/sagrada-familia/a1.html");
  assert.equal(addressOf(new URL("chrome-extension://abc/home.html")), "chrome-extension://abc/home.html");
  assert.ok(await articleId(url));
  assert.notEqual(await articleId(url), await articleId(storyUrl({ ...place, level: "A2" })));
  // The same story in two languages is finished in each by itself.
  assert.notEqual(await articleId(storyUrl({ ...place, id: "market" })), await articleId(storyUrl({ ...place, language: "fr", id: "market" })));
});

const ready = (): StoryIndex => indexOf([{ ...es, stories: es.stories.map((s) => ({ ...s, texts: s.texts.map((t) => ({ ...t, text: { ...t.text, status: "checked" as const } })) })) }]);

test("a draft is not in the app", () => {
  const drafts = es.stories.map((s) => ({ ...s, texts: s.texts.map((t) => ({ ...t, text: { ...t.text, status: "draft" as const } })) }));
  assert.deepEqual(indexOf([{ ...es, stories: drafts }]).stories, []);
  assert.deepEqual(ready().stories.find((s) => s.id === "sagrada-familia")!.texts.map((t) => t.level), ["A1", "A2", "B1", "B2"]);
});

test("what a story's page shows", () => {
  const index = ready();
  const place = { language: "es", id: "sagrada-familia", level: "A1" as const };
  const fresh = storyView(index, place, new Set())!;
  assert.equal(fresh.focus, "Presente");
  assert.equal(fresh.finished, "");
  assert.deepEqual(fresh.next, []);
  assert.deepEqual(fresh.levels.map((l) => [l.level, l.here, l.done, l.href]), [["A1", true, false, "a1.html"], ["A2", false, false, "a2.html"], ["B1", false, false, "b1.html"], ["B2", false, false, "b2.html"]]);
  const done = storyView(index, place, new Set(["es/sagrada-familia/a1"]))!;
  assert.ok(done.finished);
  assert.equal(done.next[0]!.href, "a2.html");
  assert.equal(done.next[0]!.detail, "Pretérito indefinido");
  // Another story at the same level, once there is one that is not finished.
  const own = index.stories.find((s) => s.id === "sagrada-familia")!;
  const two = { ...index, stories: [own, { ...own, id: "sevilla", texts: [{ ...own.texts[0]!, title: "Sevilla" }] }] };
  assert.equal(storyView(two, place, new Set(["es/sagrada-familia/a1"]))!.next[1]!.href, "../sevilla/a1.html");
  assert.equal(storyView(two, place, new Set(["es/sagrada-familia/a1", "es/sevilla/a1"]))!.next.length, 1);
  assert.equal(storyView(index, { ...place, id: "nothing" }, new Set()), null);
});

test("the list of stories: filters, progress, and what a card opens", () => {
  const sagrada = ready().stories.find((s) => s.id === "sagrada-familia");
  const [first, second] = sagrada!.texts;
  const plans = { ...sagrada!, id: "madrid", category: "plans" as const, texts: [{ ...first!, focus: "ir-a", group: "future" as const }] };
  const all = [sagrada!, plans];
  const ids = (change: object) => filterStories(all, { ...NO_FILTER, ...change }).map((s) => [s.id, ...s.texts.map((x) => x.level)].join(" "));
  assert.deepEqual(ids({}), ["sagrada-familia A1 A2 B1 B2", "madrid A1"]);
  assert.deepEqual(ids({ level: "A2" }), ["sagrada-familia A2"]);
  assert.deepEqual(ids({ category: "plans" }), ["madrid A1"]);
  assert.deepEqual(ids({ group: "present" }), ["sagrada-familia A1"]);
  assert.deepEqual(ids({ group: "present", level: "A2" }), []);
  const done = new Set(["es/sagrada-familia/a1"]);
  assert.deepEqual(progressOf(all, done), [{ level: "A1", done: 1, all: 2 }, { level: "A2", done: 0, all: 1 }, { level: "B1", done: 0, all: 1 }, { level: "B2", done: 0, all: 1 }]);
  assert.equal(textToOpen(sagrada!, "A1", new Set()), first);
  assert.equal(textToOpen(sagrada!, "A2", new Set()), second);
  assert.equal(textToOpen(sagrada!, "A1", done), second);
  // Nothing at the reader's level: the nearest one, never the picture of A0 for somebody who reads well.
  const market = ready().stories.find((s) => s.id === "market")!;
  const opens = (story: typeof market, level: string, finished: string[] = []) => textToOpen(story, level, new Set(finished.map((l) => `es/${story.id}/${l}`))).level;
  assert.equal(opens(sagrada!, "B1"), "B1");
  assert.equal(opens(sagrada!, "C1"), "B2");
  assert.equal(opens(market, "A1"), "A1");
  assert.equal(opens(market, "C2"), "B1");
  assert.equal(opens(market, "A1", ["a1"]), "A2");
  assert.equal(opens(market, "B1", ["b1"]), "A2");
  assert.equal(opens(market, "B1", ["a0", "a1", "a2", "b1"]), "B1");
  const order = (level: string, finished: string[]) => inOrder([plans, sagrada!], level, new Set(finished)).map((s) => s.id);
  assert.deepEqual(order("A1", []), ["madrid", "sagrada-familia"]);
  assert.deepEqual(order("A2", []), ["sagrada-familia", "madrid"]);
  assert.deepEqual(order("A1", ["es/madrid/a1"]), ["sagrada-familia", "madrid"]);
});

test("the page has the text as it is, and the credit of the picture", () => {
  const page = pageOf(sagrada, a2!.text, true);
  for (const p of a2!.text.paragraphs) assert.ok(page.includes(`<p>${p}</p>`));
  assert.match(page, /Craig Sunter<\/a> · <a href="https:\/\/creativecommons.org\/licenses\/by\/2.0\/"/);
  assert.match(page, /<script src="..\/..\/story.js">/);
  assert.doesNotMatch(pageOf(sagrada, a2!.text, false), /<script/);
});

test("French verb forms are found, those of two words as one", () => {
  const forms = (x: string) => frenchForms(x).map((f) => `${f.text}: ${f.forms.sort().join("/")}`).join("; ");
  assert.equal(forms("Paul a mangé une pomme."), "a mangé: ind_present_perfect");
  assert.equal(forms("Elle n’a pas encore fini."), "a pas encore fini: ind_present_perfect");
  assert.equal(forms("A-t-il trouvé la rue ?"), "A-t-il trouvé: ind_present_perfect");
  assert.equal(forms("Elle est partie hier."), "est partie: ind_present_perfect");
  assert.equal(forms("Ils se sont levés."), "sont levés: ind_present_perfect");
  assert.equal(forms("Je me suis trompé."), "suis trompé: ind_present_perfect");
  assert.equal(forms("Il était déjà arrivé."), "était déjà arrivé: ind_pluperfect");
  // A state or a passive is no compound tense.
  assert.equal(forms("Il est fermé."), "est: ind_present");
  assert.equal(forms("Le pont a été construit ici."), "a été: ind_present_perfect");
  assert.equal(forms("Nous allons visiter Lyon."), "allons visiter: near_future");
  assert.equal(forms("Il ne va pas le prendre."), "va pas le prendre: near_future");
  assert.equal(forms("Tu vas t’arrêter ?"), "vas t’arrêter: near_future");
  assert.equal(forms("Il va au marché."), "va: ind_present");
  assert.equal(forms("Elle chante en marchant."), "chante: ind_present; marchant: gerund");
  assert.equal(forms("Si j’avais su, je serais venu."), "avais su: ind_pluperfect; serais venu: cond_past");
  assert.equal(forms("Il faut que tu viennes."), "faut: ind_present; viennes: subj_present");
  assert.equal(forms("Quand tu arriveras, il aura fini."), "arriveras: ind_future; aura fini: ind_future_perfect");
  // Small words are no verbs: entre, sous, sur.
  assert.equal(forms("Il est entre le chat et la table."), "est: ind_present");
  const told = () => ({ partOfSpeech: "noun", lemma: "été", form: null });
  assert.deepEqual(frenchForms("été", told), []);
});

test("sentences of a French text, with its spaces", () => {
  const n = "\u00a0";
  const t = "\u202f";
  assert.deepEqual(sentencesOf(`—${n}Ça va${t}? demande Paul. —${n}Oui${t}!`), [`—${n}Ça va${t}? demande Paul.`, `—${n}Oui${t}!`]);
  assert.deepEqual(sentencesOf(`Il dit${n}: «${n}Viens${t}!${n}» Elle vient.`), [`Il dit${n}: «${n}Viens${t}!${n}»`, "Elle vient."]);
  assert.deepEqual(sentencesOf(`«${n}Où vas-tu${t}?${n}» demande sa mère.`), [`«${n}Où vas-tu${t}?${n}» demande sa mère.`]);
  assert.deepEqual(sentencesOf("Elle part… Puis elle revient."), ["Elle part…", "Puis elle revient."]);
});

test("a tap on a French word with an apostrophe or a hyphen", () => {
  const word = (lemma: string) => ({ lemma, partOfSpeech: "noun", gender: null, verb: null, easy: "", synonyms: [], translation: { en: lemma } }) as unknown as StoryWords[string];
  const words: StoryWords = Object.fromEntries(["homme", "l", "a", "il", "peut-être", "peut", "aujourd'hui", "s'appelle", "est", "ce", "donnez", "qu'est-ce que"].map((w) => [w, word(w)]));
  words["l @ l'aime"] = word("l (pronoun)");
  words.aime = word("aime");
  const text = "L’homme s’appelle Luc. A-t-il faim aujourd’hui\u202f? Peut-être. Il peut. Qu’est-ce que c’est\u202f? Donnez-le-moi, dit l'homme. Elle l’aime.";
  const tap = (selected: string, nth = 0) => {
    let at = -1;
    for (let i = 0; i <= nth; i++) at = text.indexOf(selected, at + 1);
    assert.ok(at >= 0, selected);
    const got = tappedWord(words, "fr", selected, text, at);
    return got && `${got.word} = ${got.hints.lemma}`;
  };
  // The app sends all that is joined; the word to learn is the word alone.
  assert.equal(tap("L’homme"), "homme = homme");
  assert.equal(tap("l'homme"), "homme = homme");
  assert.equal(tap("homme"), "homme = homme");
  assert.equal(tap("s’appelle"), "s'appelle = s'appelle");
  assert.equal(tap("appelle"), "s'appelle = s'appelle");
  assert.equal(tap("A-t-il"), "a = a");
  assert.equal(tap("aujourd"), "aujourd'hui = aujourd'hui");
  assert.equal(tap("hui"), "aujourd'hui = aujourd'hui");
  assert.equal(tap("Peut"), "peut-être = peut-être");
  assert.equal(tap("Peut-être"), "peut-être = peut-être");
  assert.equal(tap("peut"), "peut = peut");
  assert.equal(tap("Qu’est-ce"), "est = est");
  assert.equal(tap("Qu’est-ce que"), "Qu’est-ce que = qu'est-ce que");
  assert.equal(tap("Donnez-le-moi"), "donnez = donnez");
  // "l'" is an article before a noun and a pronoun before a verb.
  assert.equal(tap("L"), "L = l");
  assert.equal(tap("l’aime"), "aime = aime");
  assert.equal(tappedWord(words, "fr", "l", text, text.indexOf("l’aime"))?.hints.lemma, "l (pronoun)");
  assert.equal(tappedWord(words, "fr", "homme", text)?.word, "homme");
  assert.equal(tappedWord(words, "es", "l'homme", text), null);
  // A double click stops at the hyphen: "Qu'est" is a piece of "Qu'est-ce".
  words["qu'est-ce"] = word("qu'est-ce que");
  assert.equal(tap("Qu’est"), "qu'est-ce = qu'est-ce que");
  assert.equal(tap("est", 0), "qu'est-ce = qu'est-ce que");
});
