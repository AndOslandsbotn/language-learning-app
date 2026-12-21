// Flashcards: a word in the sentence it was met in, with its saved hints one at a
// time. Free: nothing is sent to Claude. The hints needed are recorded like those
// of a lookup, so cards move a word's strength by the same rules as reading.
import type { Language } from "../shared/languages.ts";
import type { KnewReply } from "../shared/messages.ts";
import type { LookupRecord } from "../shared/types.ts";
import { aroundWord, hintsOf, type SavedHint } from "../shared/cards.ts";
import { $, ask, make } from "./dom.ts";

/** A saved hint with its label, in the language of the word. */
export function hintBlock(lang: Language, hint: SavedHint): HTMLElement {
  const block = make("div", "", "saved-hint");
  block.append(make("div", lang.ui[hint.kind], "label"), make("div", hint.text));
  return block;
}

/** The sentence a word was met in, with the word marked. */
export function sentenceLine(r: LookupRecord): HTMLElement {
  const line = make("p", "", "met-in");
  const parts = aroundWord(r.sentence, r.formSeen);
  if (parts) line.append(parts[0], make("mark", parts[1]), parts[2]);
  else line.append(r.sentence);
  return line;
}

/** Opens the dialog and goes through the cards. */
export function startCards(lang: Language, deck: LookupRecord[]) {
  const ui = lang.ui;
  const dialog = $<HTMLDialogElement>("cards");
  dialog.lang = lang.code;
  dialog.setAttribute("aria-label", ui.cards.title);
  let at = 0;
  let clean = 0; // cards known without any hint

  const button = (text: string, onClick: () => void, cls = "") => {
    const b = make("button", text, cls);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  };
  const show = (progress: string, content: HTMLElement[], buttons: HTMLButtonElement[]) => {
    const head = make("div", "", "cards-head");
    const close = button("×", () => dialog.close(), "close");
    close.setAttribute("aria-label", ui.many.close);
    head.append(make("span", ui.cards.title), make("span", progress, "hint"), close);
    const row = make("div", "", "cards-row");
    row.append(...buttons);
    dialog.replaceChildren(head, ...content, row);
    buttons.at(-1)?.focus();
  };

  const card = () => {
    const r = deck[at];
    if (!r) {
      show("", [make("p", ui.cards.done(deck.length, clean), "cards-done")], [button(ui.many.close, () => dialog.close(), "primary")]);
      return;
    }
    const hints = hintsOf(r);
    let shown = 0;
    let saved: Promise<KnewReply> | null = null;
    let knew = false;
    let failed = false;
    const failure = () => {
      failed = true;
      draw();
    };
    const save = (depth: LookupRecord["hintsShown"]) => {
      saved = ask<KnewReply>({ type: "review", lookupId: r.id, depth }).catch((): KnewReply => ({ ok: false }));
      void saved.then((reply) => {
        if (!reply.ok) failure();
      });
    };
    const next = () => {
      if (knew && !shown) clean++;
      at++;
      card();
    };
    const draw = () => {
      if (deck[at] !== r) return; // the next card is already up
      const visible = saved ? hints : hints.slice(0, shown);
      const content = [make("div", r.formSeen, "cards-word"), sentenceLine(r), ...visible.map((h) => hintBlock(lang, h))];
      if (failed) content.push(make("p", "Could not save this result.", "cards-error"));
      const buttons: HTMLButtonElement[] = [];
      if (!saved) {
        buttons.push(
          button(shown ? ui.more : ui.marked.hints, () => {
            shown++;
            // Having seen the last hint is the answer: nothing is left to know.
            if (shown === hints.length) save(3);
            draw();
          }),
          button(`✓ ${ui.marked.know}`, () => {
            knew = true;
            save(shown ? hints[shown - 1]!.depth : 0);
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
                .catch(failure);
              draw();
            }),
          );
        }
        buttons.push(button(ui.cards.next, next, "primary"));
      }
      show(`${at + 1} / ${deck.length}`, content, buttons);
    };
    draw();
  };
  card();
  if (!dialog.open) dialog.showModal();
  dialog.querySelector<HTMLButtonElement>(".cards-row button:last-child")?.focus();
}
