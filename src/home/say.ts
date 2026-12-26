// The loudspeaker beside a word on WordRaven's own pages and on the flashcards.
import { noVoice } from "../hint-view.ts";
import { LANGUAGES, type LangCode, uiOf } from "../shared/languages.ts";
import { getSettings } from "../shared/storage.ts";
import { speakButton } from "../speak.ts";
import { make } from "./dom.ts";

export function sayButton(code: LangCode, text: string): HTMLButtonElement {
  const { word, stop } = uiOf(code).listen;
  const button = speakButton({
    text,
    code: () => code,
    label: `${word}: ${text}`,
    stop,
    failed: async () => {
      if (button.nextElementSibling?.matches(".no-voice")) return;
      button.after(make("span", noVoice((await getSettings()).native, code), "hint no-voice"));
    },
  });
  return button;
}
