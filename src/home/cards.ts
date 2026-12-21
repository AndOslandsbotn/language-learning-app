// Flashcards. The user sees a word and chooses its explanation among those of other
// words; with too few other words, the card shows the word's own hints one at a time.
// The results are recorded like those of a lookup, so cards move a word's strength
// (src/shared/strength.ts). Starting a round asks the background for one more
// explanation for the words that have fewer than three for the user's level: one call to Claude, for use
// from the next round on.
import type { Language } from "../shared/languages.ts";
import type { AppText } from "../shared/app-text.ts";
import { errorText, type KnewReply, type PistasReply } from "../shared/messages.ts";
import type { LookupRecord } from "../shared/types.ts";
import { hintsOf, type SavedHint } from "../shared/cards.ts";
import { atLevel, makeQuiz, type Quiz } from "../shared/quiz.ts";
import { $, ask, make } from "./dom.ts";

/** A saved hint with its label, in the language of the word. */
export function hintBlock(lang: Language, hint: SavedHint): HTMLElement {
  const block = make("div", "", "saved-hint");
  block.append(make("div", hint.kind === "translation" ? lang.ui.translation[hint.native ?? "en"] : lang.ui[hint.kind], "label"), make("div", hint.text));
  return block;
}

/** Opens the dialog and goes through the cards. `records` are all lookups: the wrong
 *  choices come from the other words. `level` is the user's level in the language,
 *  `t` the text in their main language. */
export function startCards(lang: Language, deck: LookupRecord[], records: LookupRecord[], level: string, t: AppText) {
  const ui = lang.ui;
  const dialog = $<HTMLDialogElement>("cards");
  dialog.lang = lang.code;
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-label", ui.cards.title);
  const quizzes = deck.map((r) => makeQuiz(r, records, level));
  let at = 0;
  let right = 0;

  // The new explanations are for the next round, so nothing waits for them.
  let pistasError = "";
  const lookupIds = deck.filter((_, i) => quizzes[i]).map((r) => r.id);
  if (lookupIds.length) {
    void ask<PistasReply>({ type: "morePistas", lookupIds })
      .then((reply) => {
        if (!reply.ok) pistasError = errorText(t, reply);
      })
      .catch(() => {});
  }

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
    dialog.replaceChildren(head, ...content, row);
    if (!dialog.open) dialog.showModal();
    (focus ? buttons.at(-1) : dialog)?.focus();
  };
  const progress = () => `${at + 1} / ${deck.length}`;
  const next = () => {
    at++;
    card();
  };
  const save = async (r: LookupRecord, depth: LookupRecord["hintsShown"], choice: boolean, onFail: () => void) => {
    const reply = await ask<KnewReply>({ type: "review", lookupId: r.id, depth, choice }).catch((): KnewReply => ({ ok: false }));
    if (!reply.ok) onFail();
    return reply;
  };
  const failure = () => make("p", t.notSaved, "cards-error");

  /** A word and explanations to choose from. */
  const choose = (r: LookupRecord, quiz: Quiz) => {
    let picked: number | null = null; // -1 for "I don't know"
    let failed = false;
    let flagged = false;
    const answer = (i: number) => {
      picked = i;
      const isRight = quiz.options[i]?.right ?? false;
      if (isRight) right++;
      void save(r, isRight ? 0 : 3, true, () => {
        failed = true;
        draw();
      });
      draw();
    };
    const draw = () => {
      if (deck[at] !== r) return; // the next card is already up
      const done = picked !== null;
      const list = make("div", "", "cards-options");
      list.append(
        ...quiz.options.map((o, i) => {
          const b = button(o.text, () => answer(i));
          if (!done) return b;
          b.disabled = true;
          b.className = o.right ? "right" : i === picked ? "wrong" : "";
          if (o.right || i === picked) b.prepend(make("span", o.right ? "✓ " : "✗ "));
          return b;
        }),
      );
      const content: HTMLElement[] = [make("div", r.formSeen, "cards-word")];
      if (!done) {
        content.push(make("p", ui.cards.question, "cards-question"), list);
        show(progress(), content, [button(ui.cards.dontKnow, () => answer(-1))], false);
        return;
      }
      const isRight = quiz.options[picked!]?.right ?? false;
      const verdict = make("p", isRight ? ui.cards.right : picked === -1 ? "" : ui.cards.wrong, `cards-question ${isRight ? "good" : "bad"}`);
      verdict.setAttribute("role", "status");
      content.push(verdict, list, ...hintsOf(r).filter((h) => h.kind !== "hint").map((h) => hintBlock(lang, h)));
      if (failed) content.push(failure());
      const flag = flagged
        ? make("span", ui.cards.badDone, "hint")
        : button(`⚑ ${ui.cards.bad}`, () => {
            flagged = true;
            void ask({ type: "badPista", lookupId: r.id, text: quiz.options.find((o) => o.right)!.text });
            draw();
          }, "flag-pista");
      show(progress(), content, [flag, button(ui.cards.next, next, "primary")]);
    };
    draw();
  };

  /** A word and its own hints, judged by the user: for a vocabulary still too small. */
  const recall = (r: LookupRecord) => {
    const hints = hintsOf(atLevel(r, records, level));
    let shown = 0;
    let saved: Promise<KnewReply> | null = null;
    let knew = false;
    let failed = false;
    const fail = () => {
      failed = true;
      draw();
    };
    const draw = () => {
      if (deck[at] !== r) return; // the next card is already up
      const visible = saved ? hints : hints.slice(0, shown);
      const content = [make("div", r.formSeen, "cards-word"), ...visible.map((h) => hintBlock(lang, h))];
      if (failed) content.push(failure());
      const buttons: HTMLButtonElement[] = [];
      if (!saved) {
        buttons.push(
          button(shown ? ui.more : ui.marked.hints, () => {
            shown++;
            // Having seen the last hint is the answer: nothing is left to know.
            if (shown === hints.length) saved = save(r, 3, false, fail);
            draw();
          }),
          button(`✓ ${ui.marked.know}`, () => {
            knew = true;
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
    const r = deck[at];
    if (!r) {
      const content = [make("p", ui.cards.done(deck.length, right), "cards-done")];
      if (pistasError) content.push(make("p", t.noNewPistas(pistasError), "hint"));
      show("", content, [button(ui.many.close, () => dialog.close(), "primary")]);
      return;
    }
    const quiz = quizzes[at];
    if (quiz) choose(r, quiz);
    else recall(r);
  };
  card();
}
