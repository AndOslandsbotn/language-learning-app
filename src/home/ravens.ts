// The ravens, one for each language being learned: all of them on the front page, each with its
// title, its medals and the way to its next item; the same, small, at the top of the language's page; and
// the raven's own page (#es/raven) with all its items and orders.
import { avatarSvg, avatarWidth, ITEMS, itemSvg, nextItem } from "../shared/avatar.ts";
import { APP_TEXT, listOf, type AppText } from "../shared/app-text.ts";
import type { Drills } from "../shared/drill.ts";
import { appCode, LANGUAGES, type LangCode, type NativeCode } from "../shared/languages.ts";
import { degreeName, earnedOrders, grandMedal, grandStandings, orderMedal, standings, titleOf, type Title } from "../shared/orders.ts";
import { getDrills, getSettings, saveSettings } from "../shared/storage.ts";
import { $, drawing, flag, make } from "./dom.ts";

/** Medals in a row: more don't fit on a phone. */
const MEDALS_SHOWN = 6;

/** A bar that fills up from the last item to the next one. */
function wayBar(earned: number, size: number): HTMLElement {
  const from = ITEMS[earned - 1]?.words ?? 0;
  const next = nextItem(earned);
  const bar = make("div", "", "bar");
  const fill = make("div");
  fill.style.width = `${next ? Math.min(1, Math.max(0, (size - from) / (next.words - from))) * 100 : 100}%`;
  bar.append(fill);
  return bar;
}

const spoken = (text: string) => make("span", text, "unseen");

/** The earned medals, very small, the best first; "+3" for those beyond `most`. */
function medalRow(code: LangCode, drills: Drills, t: AppText, most = Infinity): HTMLElement[] {
  const medals = earnedOrders(standings(drills, code));
  if (!medals.length) return [];
  const shown = medals.length > most ? medals.slice(0, most - 1) : medals;
  const row = [spoken(t.orders.medals(medals.length)), ...shown.map((s) => drawing(orderMedal(s.order, s.degree)) as HTMLElement)];
  if (shown.length < medals.length) {
    const more = make("span", `+${medals.length - shown.length}`);
    more.setAttribute("aria-hidden", "true");
    row.push(more);
  }
  return row;
}

/** Fills in the title, in the language learned; empty without one. */
function writeTitle(p: HTMLElement, code: LangCode, title: Title | null) {
  p.lang = code;
  p.replaceChildren(...(title ? [title.name, ...(title.degree ? [make("br"), title.degree] : [])] : []));
}

export interface Raven {
  code: LangCode;
  level: string;
  size: number;
  earned: number;
  /** The chosen title (LanguageProfile). */
  title?: string | undefined;
}

/** A language on the front page: a link to its own page. */
export function ravenCard({ code, level, size, earned, title: chosen }: Raven, drills: Drills, t: AppText, native: NativeCode): HTMLElement {
  const number = (n: number) => n.toLocaleString(native);
  const card = make("a", "", "raven-card");
  card.href = `#${code}`;
  const head = make("p", "", "lang-head");
  const name = make("span", LANGUAGES[code].name);
  name.lang = code;
  head.append(flag(code), name, make("span", level, "level"));
  const picture = make("div", "", "raven");
  picture.append(drawing(avatarSvg(earned, t.avatarLabel(listOf(native, t.items.slice(0, earned))), true)));
  card.append(head, picture);

  const medals = make("p", "", "medals");
  medals.append(...medalRow(code, drills, t, MEDALS_SHOWN));
  const title = make("p", "", "raven-title");
  writeTitle(title, code, titleOf(drills, code, chosen));
  card.append(medals, title);

  const vocabulary = make("p", `${t.vocabularyIs} `, "vocabulary-is");
  vocabulary.append(make("strong", number(size)));
  const next = nextItem(earned);
  const foot = make("div", "", "raven-foot");
  foot.append(vocabulary, wayBar(earned, size), make("p", next ? t.toItem(number(Math.max(1, next.words - size)), t.items[earned]!) : t.allItems, "hint"));
  card.append(foot);
  return card;
}

/** An item: earned, the next one as a grey shape with the way there, or a later one, hidden. */
function itemCell(at: number, earned: number, size: number, t: AppText, native: NativeCode): HTMLElement {
  const number = (n: number) => n.toLocaleString(native);
  const { words } = ITEMS[at]!;
  const kind = at < earned ? "have" : at === earned ? "next" : "later";
  const el = make("span", "", `item ${kind}`);
  if (kind === "later") {
    const mark = make("span", "?", "picture");
    mark.setAttribute("aria-hidden", "true");
    el.append(mark, spoken(t.surprise), make("span", number(words), "at"));
    return el;
  }
  const picture = make("span", "", "picture");
  picture.append(drawing(itemSvg(at)));
  el.append(picture, make("span", t.items[at]!, "what"));
  if (kind === "have") el.append(make("span", `✓ ${number(words)}`, "at"));
  else {
    const bar = make("span", "", "way");
    const fill = make("span");
    fill.style.width = `${Math.min(1, size / words) * 100}%`;
    bar.append(fill);
    el.append(bar, make("span", t.wayTo(number(size), number(words)), "at"));
  }
  return el;
}

/** What both pages below say: the raven in words, and what is left to its next item. */
function wordsOf(code: LangCode, earned: number, size: number) {
  const native = appCode(code);
  const t = APP_TEXT[native];
  const next = nextItem(earned);
  return {
    native,
    t,
    svg: avatarSvg(earned, t.avatarLabel(listOf(native, t.items.slice(0, earned)))),
    left: next ? t.toItem(Math.max(1, next.words - size).toLocaleString(native), t.items[earned]!) : t.allItems,
  };
}

/** The raven at the top of its language's page: small, since it is on all parts of that page
 *  (Andreas wanted it calmer). All of it leads to the raven's own page, with everything it earns. */
export function drawRaven({ code, size, earned, title }: Omit<Raven, "level">, drills: Drills) {
  const { native, t, svg, left } = wordsOf(code, earned, size);
  $<HTMLAnchorElement>("raven").href = `#${code}/raven`;
  $("avatar").replaceChildren(drawing(svg));
  $("raven-medals").replaceChildren(...medalRow(code, drills, t, MEDALS_SHOWN));
  writeTitle($("raven-called"), code, titleOf(drills, code, title));
  $("raven-rewards").textContent = t.page.rewards;
  $("raven-size").replaceChildren(`${t.vocabularyIs} `, make("strong", size.toLocaleString(native)));
  $("outfit").textContent = left;
}

/** The raven's own page: large, with all items and all orders. */
export async function drawRavenPage(code: LangCode, earned: number, size: number) {
  const { native, t, svg, left } = wordsOf(code, earned, size);
  const back = $<HTMLAnchorElement>("raven-back");
  back.href = `#${code}`;
  back.lang = code;
  back.replaceChildren("‹ ", flag(code), ` ${LANGUAGES[code].name}`);
  const close = $<HTMLAnchorElement>("raven-close");
  close.href = `#${code}`;
  close.textContent = `✕ ${t.app.close}`;
  $("raven-big").replaceChildren(drawing(svg));
  $("raven-big").style.setProperty("--wide", String(avatarWidth(earned)));
  $("items-title").textContent = `${t.page.rewards} (${earned}/${ITEMS.length})`;
  $("items-next").textContent = left;
  $("items-all").replaceChildren(...ITEMS.map((_, at) => itemCell(at, earned, size, t, native)));
  await drawOrders(code);
}

/** The orders of a language, earned or not. An earned one can be made the raven's title. */
async function drawOrders(code: LangCode) {
  const drills = await getDrills();
  const t = APP_TEXT[appCode(code)].orders;
  const all = standings(drills, code);
  const title = titleOf(drills, code, (await getSettings()).languages[code]?.title);
  $("orders-title").textContent = `${t.title} (${earnedOrders(all).length}/${all.length})`;
  $("orders-note").textContent = t.note;
  writeTitle($("raven-name"), code, title);

  const row = (key: string, name: string, medal: string, earned: boolean, line: string, share: number | null) => {
    const li = make("li", "", earned ? "order" : "order no");
    const text = make("div");
    const label = make("b", name);
    label.lang = code;
    text.append(label, make("p", line, "hint"));
    if (share !== null) {
      const bar = make("div", "", "bar");
      const fill = make("div");
      fill.style.width = `${share * 100}%`;
      bar.append(fill);
      text.append(bar);
    }
    li.append(drawing(medal), text);
    if (title?.key === key) li.append(make("span", t.shown, "order-shown"));
    else if (earned) {
      const use = make("button", t.choose);
      use.type = "button";
      use.setAttribute("aria-label", `${t.choose}: ${name}`);
      use.addEventListener("click", async () => {
        const { languages } = await getSettings();
        const own = languages[code];
        if (own) await saveSettings({ languages: { ...languages, [code]: { ...own, title: key } } });
        await drawOrders(code);
      });
      li.append(use);
    }
    return li;
  };
  $("orders-list").replaceChildren(
    ...all.map(({ order, degree, verbs, next, missing }) => {
      const parts = [degreeName(code, degree), missing.length ? t.missing(missing.join(", ")) : t.verbs(verbs, next)];
      return row(order.key, order.name, orderMedal(order, degree), degree > 0, parts.filter(Boolean).join(" · "), next === null || missing.length ? null : verbs / next);
    }),
    ...grandStandings(all, code).map(({ grand, done, of }) => row(grand.key, grand.name, grandMedal(grand, done === of), done === of, t.grand(done, of), done === of ? null : done / of)),
  );
}
