// Flashcards. The user sees synonyms, a sentence with a gap or an explanation and chooses
// the word, or sees the word and chooses its explanation (src/shared/quiz.ts); with too few
// other words, the card shows the word's own hints one at a time.
// The results are recorded like those of a lookup, so a card gives a word points, or takes them
// (src/shared/strength.ts). Starting a round asks the background for the card
// texts of the words that have none for the user's level: one call to Claude. The cards still
// to come use them as soon as they are there.
import { textCode, uiOf, type Language, type NativeCode } from "../shared/languages.ts";
import type { AppText } from "../shared/app-text.ts";
import { errorText, type KnewReply, type CardTextsReply } from "../shared/messages.ts";
import type { LookupRecord } from "../shared/types.ts";
import { hintsOf, type Card, type SavedHint } from "../shared/cards.ts";
import { easiest, GAP, makeQuiz, type Quiz } from "../shared/quiz.ts";
import { getLookups } from "../shared/storage.ts";
import { $, ask, make } from "./dom.ts";
import { sayButton } from "./say.ts";
import { celebrate } from "../party.ts";
import { itemParty } from "../shared/item-party.ts";

/** The meanings of a dictionary entry, numbered; one without this hint keeps its number. */
function meanings(list: readonly string[]): HTMLElement {
  const ol = make("ol");
  list.forEach((text, i) => {
    if (!text) return;
    const li = make("li", text);
    li.value = i + 1;
    ol.append(li);
  });
  return ol;
}

/** A saved hint with its label. */
export function hintBlock(lang: Language, hint: SavedHint): HTMLElement {
  const block = make("div", "", "saved-hint");
  const ui = uiOf(lang.code);
  const label = hint.kind === "translation" || hint.kind === "gloss" ? ui[hint.kind][hint.native ?? "en"] : ui[hint.kind];
  block.append(make("div", label, "label"), ...(hint.easy ? [make("div", hint.easy, "easy")] : []), hint.list ? meanings(hint.list) : make("div", hint.text));
  return block;
}

/** Opens the dialog and goes through the cards. `records` are all lookups: the wrong
 *  choices come from the other words. `level` is the user's level in the language,
 *  `native` their main language and `t` the text in it. */
export function startCards(lang: Language, deck: Card[], records: LookupRecord[], level: string, t: AppText, native: NativeCode) {
  const ui = uiOf(lang.code);
  const dialog = $<HTMLDialogElement>("cards");
  dialog.lang = lang.code;
  const textLang = textCode(lang.code);
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-label", ui.cards.title);
  let at = 0;
  let right = 0;
  /** The word on the card is an old one (makeDeck), and the answer was wrong. */
  let forgot = false;

  // Nothing waits for the new texts: until they are there, cards use the saved hints. Only at
  // A1 a card waits when its saved hints are in the language learned: see `card`.
  let textsError = "";
  let waiting = true;
  const texts = ask<CardTextsReply>({ type: "cardTexts", lookupIds: deck.map((c) => c.lookup.id) })
    .then(async (reply) => {
      if (!reply.ok) textsError = errorText(t, reply);
      else if (reply.added) records = await getLookups();
    })
    .catch(() => {})
    .finally(() => (waiting = false));

  const button = (text: string, onClick: () => void, cls = "") => {
    const b = make("button", text, cls);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  };
  /** Draws a card. The last button gets the focus, unless `focus` is false: then a
   *  stray Enter answers nothing. */
  const show = (progress: string, content: HTMLElement[], buttons: HTMLElement[], focus = true) => {
    const head = make("div", "", "cards-head");
    const close = button("×", () => dialog.close(), "close");
    close.setAttribute("aria-label", ui.many.close);
    head.append(make("span", ui.cards.title), make("span", progress, "hint"), close);
    const row = make("div", "", "cards-row");
    row.append(...buttons);
    head.lang = row.lang = textLang;
    const old = deck[at]?.old ? [make("p", forgot ? ui.cards.oldAgain : ui.cards.old, "cards-old")] : [];
    if (old[0]) old[0].lang = textLang;
    dialog.replaceChildren(head, ...old, ...content, row);
    if (!dialog.open) dialog.showModal();
    (focus ? buttons.at(-1) : dialog)?.focus();
  };
  const progress = () => `${at + 1} / ${deck.length}`;
  const next = () => {
    at++;
    forgot = false;
    card();
  };
  const save = async (r: LookupRecord, depth: LookupRecord["hintsShown"], choice: boolean, onFail: () => void) => {
    const reply = await ask<KnewReply>({ type: "review", lookupId: r.id, depth, choice }).catch((): KnewReply => ({ ok: false }));
    if (!reply.ok) onFail();
    else if (reply.item) celebrate(itemParty(native, reply.item), true);
    return reply;
  };
  const failure = () => make("p", t.notSaved, "cards-error");

  /** A word on a card, with a loudspeaker. */
  const wordFace = (word: string) => {
    const el = make("div", word, "cards-word");
    el.append(" ", sayButton(lang.code, word));
    return el;
  };

  /** What the card shows; once answered, a sentence with the word in its gap. The answer can
   *  be heard only then. */
  const face = (quiz: Quiz, done: boolean) => {
    if (quiz.kind === "explanation") return wordFace(quiz.shown);
    const el = make("div", "", quiz.kind === "synonyms" ? "cards-text cards-synonyms" : "cards-text");
    const [before, after] = quiz.shown.split(GAP);
    if (quiz.kind !== "gap" || !done) el.textContent = quiz.shown;
    else el.append(before!, make("strong", quiz.word), after ?? "");
    if (done) el.append(" ", sayButton(lang.code, quiz.kind === "gap" ? `${before}${quiz.word}${after ?? ""}` : quiz.word));
    return el;
  };

  /** Something about a word, and choices. */
  const choose = (r: LookupRecord, quiz: Quiz) => {
    let picked: number | null = null; // -1 for "I don't know"
    let failed = false;
    let flagged = false;
    const answer = (i: number) => {
      picked = i;
      const isRight = quiz.options[i]?.right ?? false;
      if (isRight) right++;
      forgot = !isRight;
      void save(r, isRight ? 0 : 3, true, () => {
        failed = true;
        draw();
      });
      draw();
    };
    const draw = () => {
      if (deck[at]?.lookup !== r) return; // the next card is already up
      const done = picked !== null;
      const list = make("div", "", quiz.kind === "explanation" ? "cards-options" : "cards-options words");
      list.append(
        ...quiz.options.map((o, i) => {
          const b = button(o.text, () => answer(i));
          if (quiz.native) b.lang = quiz.native;
          if (!done) return b;
          b.disabled = true;
          b.className = o.right ? "right" : i === picked ? "wrong" : "";
          if (o.right || i === picked) b.prepend(make("span", o.right ? "✓ " : "✗ "));
          return b;
        }),
      );
      const content: HTMLElement[] = [face(quiz, done)];
      if (!done) {
        content.push(make("p", ui.cards.question[quiz.kind], "cards-question"), list);
        show(progress(), content, [button(ui.cards.dontKnow, () => answer(-1))], false);
        return;
      }
      const isRight = quiz.options[picked!]?.right ?? false;
      const verdict = make("p", isRight ? ui.cards.right : picked === -1 ? "" : ui.cards.wrong, `cards-question ${isRight ? "good" : "bad"}`);
      verdict.setAttribute("role", "status");
      // The rest of what is known about the word, without what the card already shows.
      const seen = quiz.kind === "synonyms" ? "synonyms" : quiz.kind === "gap" ? null : quiz.native ? "gloss" : "hint";
      content.push(verdict, list, ...hintsOf(easiest(r, records, level, native), level).filter((h) => h.kind !== seen).map((h) => hintBlock(lang, h)));
      if (failed) content.push(failure());
      const flag = flagged
        ? make("span", ui.cards.badDone, "hint")
        : button(`⚑ ${ui.cards.bad}`, () => {
            flagged = true;
            void ask({ type: "badPista", lookupId: r.id, text: quiz.text });
            draw();
          }, "flag-pista");
      show(progress(), content, [flag, button(ui.cards.next, next, "primary")]);
    };
    draw();
  };

  /** A word and its own hints, judged by the user: for a vocabulary still too small. */
  const recall = (r: LookupRecord) => {
    const hints = hintsOf(easiest(r, records, level, native), level);
    let shown = 0;
    let saved: Promise<KnewReply> | null = null;
    let knew = false;
    let failed = false;
    const fail = () => {
      failed = true;
      draw();
    };
    const draw = () => {
      if (deck[at]?.lookup !== r) return; // the next card is already up
      const visible = saved ? hints : hints.slice(0, shown);
      const content = [wordFace(r.formSeen), ...visible.map((h) => hintBlock(lang, h))];
      if (failed) content.push(failure());
      const buttons: HTMLButtonElement[] = [];
      if (!saved) {
        buttons.push(
          button(shown ? ui.more : ui.marked.hints, () => {
            shown++;
            // Having seen the last hint is the answer: nothing is left to know.
            if (shown === hints.length) {
              forgot = true;
              saved = save(r, 3, false, fail);
            }
            draw();
          }),
          button(`✓ ${ui.marked.know}`, () => {
            knew = true;
            forgot = shown > 0;
            saved = save(r, shown ? hints[shown - 1]!.depth : 0, false, fail);
            draw();
          }, "primary"),
        );
      } else {
        if (knew) {
          const id = saved;
          buttons.push(
            button(ui.marked.oops, () => {
              knew = false;
              forgot = true;
              void id
                .then((reply) => (reply.ok ? ask({ type: "hintDepth", id: reply.id, depth: 3 }) : undefined))
                .catch(fail);
              draw();
            }),
          );
        }
        buttons.push(
          button(ui.cards.next, () => {
            if (knew && !shown) right++;
            next();
          }, "primary"),
        );
      }
      show(progress(), content, buttons);
    };
    draw();
  };

  const card = () => {
    const current = deck[at];
    if (!current) {
      const content = [make("p", ui.cards.done(deck.length, right), "cards-done")];
      if (textsError) content.push(make("p", t.noNewPistas(textsError), "hint"));
      show("", content, [button(ui.many.close, () => dialog.close(), "primary")]);
      return;
    }
    const r = current.lookup;
    const quiz = makeQuiz(r, current.points, records, level, Math.random, native);
    if (waiting && level === "A1" && !quiz?.native) {
      const mine = at;
      show(progress(), [make("p", ui.cards.loading, "cards-question")], [], false);
      void texts.then(() => {
        if (dialog.open && at === mine) card();
      });
      return;
    }
    if (quiz) choose(r, quiz);
    else recall(r);
  };
  card();
}
