// What the celebration of a new item says and shows. Apart from party.ts, which also runs in
// the pages of the app and knows nothing about the user.
import { APP_TEXT } from "./app-text.ts";
import { avatarSvg, ITEMS, type NewItem } from "./avatar.ts";
import { LANGUAGES, type NativeCode } from "./languages.ts";

/** A title, a line and maybe a picture (SVG text). */
export type Party = [title: string, line: string, picture?: string];

export function itemParty(language: NativeCode, item: NewItem): Party {
  const t = APP_TEXT[language];
  const { earned, size } = item;
  return [t.newItem(t.items[Math.min(earned, ITEMS.length) - 1] ?? ""), `${LANGUAGES[item.language].name}: ${size.toLocaleString(language)} ${t.words(size)}`, avatarSvg(earned)];
}
