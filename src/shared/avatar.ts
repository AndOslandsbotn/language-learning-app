// The avatar: a raven for each language, always the same bird as in the logo
// (android/res/drawable/ic_logo.xml, ic_raven.xml), that earns items as the user
// learns words. Pure functions returning SVG text.
import type { LangCode } from "./languages.ts";

/** What a raven earns, named in app-text.ts in this order, and the vocabulary in its language
 *  that takes (vocabularyParts in words.ts). New words get rarer the more one knows, so the steps
 *  hardly grow. Andreas chose the items and decided on one raven per language. Medals are for
 *  verbs only (orders.ts), so none of these is one. */
export const ITEMS = [
  { key: "book", words: 25 },
  { key: "glasses", words: 75 },
  { key: "coffee", words: 150 },
  { key: "bowTie", words: 250 },
  { key: "skates", words: 400 },
  { key: "coat", words: 600 },
  { key: "globe", words: 800 },
  { key: "hat", words: 1000 },
  { key: "quill", words: 1250 },
  { key: "books", words: 1500 },
  { key: "dog", words: 1800 },
  { key: "throne", words: 2100 },
  { key: "sceptre", words: 2400 },
  { key: "cape", words: 2700 },
  { key: "crown", words: 3000 },
] as const;
type ItemKey = (typeof ITEMS)[number]["key"];

/** A new item, for the celebration: how many this language's raven has now, and the vocabulary. */
export interface NewItem {
  language: LangCode;
  earned: number;
  size: number;
}

/** An item is only lost below this share of what it took, so it does not come and go. */
const KEEP = 0.8;

/** How many items the raven has after the vocabulary changed. */
export function earnedAfter(earned: number, size: number): number {
  while (earned < ITEMS.length && size >= ITEMS[earned]!.words) earned++;
  while (earned > 0 && size < ITEMS[earned - 1]!.words * KEEP) earned--;
  return earned;
}

/** The next item and the words it takes; null when all are earned. */
export const nextItem = (earned: number) => ITEMS[earned] ?? null;

const BLACK = "#15171c";
const RED = "#e2434b";
const DARK_RED = "#a82c35";
const AMBER = "#e8a33d";
const DARK_AMBER = "#c47f1e";

const fill = (color: string, d: string) => `<path d="${d}" fill="${color}"/>`;
const line = (color: string, width: number, d: string) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (color: string, x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;

const TAIL = fill("#2c303b", "M66 96l28 15-10-28z");
const FEET = line("#4a5060", 2.6, "M42 109v4M37 113h9M58 109v4M54 113h9");
const BODY = fill(BLACK, "M27 110c-3-30 6-54 23-54s26 24 23 54z");
const BELLY = fill("#2c303b", "M37 110c-2-16 4-28 13-28s15 12 13 28z");

// The head is drawn as in the logo, and moved up to make room for the bow tie and the book.
const HEAD_UP = 9;
const TUFT = fill(BLACK, "M43 19c-2-7 0-12 5-16 0 4 1 6 3 7 2-3 4-4 8-4-3 4-4 8-4 13z");
const eye = (x: number) => dot("#fff", x, 43, 9.5) + dot(BLACK, x, 43, 6) + dot("#fff", x + 1.7, 41.2, 2.1);
const HEAD =
  fill(BLACK, "M50 14c17 0 29 12 29 27 0 3 2 7 6 11l-9 1 1 10-10-2c-4 6-10 10-17 10s-13-4-17-10l-10 2 1-10-9-1c4-4 6-8 6-11 0-15 12-27 29-27z") +
  eye(38) + eye(62) +
  fill(AMBER, "M50 53.5c6 0 9.5 3.5 9 9-1 8-5.5 13.5-9 19.5-3.5-6-8-11.5-9-19.5-.5-5.5 3-9 9-9z") +
  fill(DARK_AMBER, "M41 62c5.5 2.8 12.5 2.8 18 0-.6 7.5-5.5 14-9 20-3.5-6-8.4-12.5-9-20z");

const GLASSES =
  `<g fill="none" stroke="${RED}" stroke-width="2.8"><circle cx="38" cy="43" r="10.8"/><circle cx="62" cy="43" r="10.8"/></g>` +
  line(RED, 2.8, "M48.3 41c1-1 2.4-1 3.4 0");
const HAT =
  fill(DARK_RED, "M31 14v11c10 5.5 28 5.5 38 0v-11z") +
  fill(RED, "M50 -1l34 11.5-34 11.5-34-11.5z") +
  line(AMBER, 3, "M50 10.5l27 4v11") +
  fill(AMBER, "M73.8 24h6.4l1.4 11h-9.2z");
const COAT =
  fill(DARK_RED, "M27 110c-2-24 3-40 15-46l8 16 8-16c12 6 17 22 15 46z") +
  fill("#c9404a", "M42 64l8 16-5 30h-6c-3-15-3-31 3-46z") +
  fill("#c9404a", "M58 64l-8 16 5 30h6c3-15 3-31-3-46z");
const BOW_TIE = fill(AMBER, "M50 79l-12-6.5v13z") + fill(AMBER, "M50 79l12-6.5v13z") + dot(DARK_AMBER, 50, 79, 3.2);
// The cover shows all the way round: without an edge at the top a book looks cut off.
const BOOK =
  fill(DARK_AMBER, "M30 85l20 4.5 20-4.5v23l-20 4.5-20-4.5z") +
  fill("#fff", "M33 88.7l16.3 3.7v16.4l-16.3-3.7z") +
  fill("#ede8db", "M67 88.7l-16.3 3.7v16.4l16.3-3.7z") +
  line("#a9a392", 1.2, "M37 94l8.5 2M37 98l8.5 2M37 102l8.5 2M63 94l-8.5 2M63 98l-8.5 2M63 102l-8.5 2");

const BLUE = "#3f7fbf";
const PAPER = "#ede8db";
// What stands on the ground (y = 119) beside the raven.
const COFFEE =
  line(RED, 2.6, "M1 105c7-1 7 9-1.5 9") + fill(RED, "M-16 101h18l-2 18h-14z") + fill(DARK_RED, "M-16 101h18l-.5 4h-17z") +
  line("#a9a392", 1.6, "M-11 97c-2-3 2-4 0-8M-4 97c-2-3 2-4 0-8");
const skate = (x: number) =>
  fill(RED, `M${x - 6} 98h9v8c5 0 8 2 8 6h-17z`) + fill("#fff", `M${x - 6} 103h9v2.4h-9z`) + fill("#2c303b", `M${x - 7} 112h19v2.4h-19z`) +
  [-4.4, 0.6, 5.6, 10].map((d) => dot(AMBER, x + d, 116.5, 2.5)).join("");
const SKATES = skate(36) + skate(58);
const GLOBE =
  dot(BLUE, 112, 100, 12) + fill("#5aa469", "M104 92c5-4 9-3 10 0s-4 4-4 7-5 3-7 0-1-5 1-7zM115 101c4-2 8 0 8 2-1 4-4 7-6 7-3-2-4-7-2-9z") +
  line(DARK_AMBER, 2, "M112 86a14 14 0 0 1 0 28") + line(DARK_AMBER, 3, "M112 114v3M105 117.5h14");
const BOOKS =
  fill(BLUE, "M96 112h32v7h-32z") + fill(AMBER, "M99 105h28v7h-28z") + fill(DARK_RED, "M97 98h27v7h-27z") +
  fill(PAPER, "M122 114h6v3h-6zM122 107h5v3h-5zM119 100h5v3h-5z");
/** Sitting, with its feet at 0. */
const DOG =
  line("#8a5426", 4, "M13 -6c8 0 10-6 8-12") + fill("#c98a4b", "M-12 0c-2-16 2-28 11-28s15 12 15 28z") + fill("#f3e3cf", "M-5 0c-1-12 1-20 5-20s6 8 5 20z") +
  fill("#c98a4b", "M-14 0c0-4 9-4 9 0zM5 0c0-4 10-4 10 0zM0 -48c9 0 13 6 13 13s-5 13-13 13-13-6-13-13 4-13 13-13z") +
  fill("#8a5426", "M-9 -46c-6-1-10 5-9 17 5 1 8-4 8-10zM9 -46c6-1 10 5 9 17-5 1-8-4-8-10z") + fill("#f3e3cf", "M0 -36c5 0 7 3 7 6s-3 6-7 6-7-3-7-6 2-6 7-6z") +
  dot(BLACK, -5, -39, 2) + dot(BLACK, 5, -39, 2) + fill(BLACK, "M-3 -35h6c0 3-2 4-3 4s-3-1-3-4z") + line(BLACK, 1.2, "M-3 -28c1 1.5 5 1.5 6 0") +
  fill(RED, "M-9 -23c5 3 13 3 18 0v3.5c-5 3-13 3-18 0z") + dot(AMBER, 0, -17, 2.2);
const THRONE =
  fill(DARK_AMBER, "M14 118v-92c0-24 14-40 36-40s36 16 36 40v92h-7v-8h-58v8z") + fill("#2f6f73", "M21 104v-77c0-20 11-33 29-33s29 13 29 33v77z") +
  dot(AMBER, 14, 14, 5) + dot(AMBER, 86, 14, 5) + dot(AMBER, 50, -15, 5.5) + fill(AMBER, "M8 84h10v6h-10zM82 84h10v6h-10z") + fill(DARK_AMBER, "M9 90h6v28h-6zM85 90h6v28h-6z");
const CAPE =
  fill("#6b3fa0", "M34 64c-14 6-22 30-24 52h80c-2-22-10-46-24-52z") + fill("#54307f", "M34 64c-6 10-9 30-10 52h-4c1-22 6-44 14-52zM66 64c6 10 9 30 10 52h4c-1-22-6-44-14-52z") +
  fill("#fff", "M10 110h80l.6 7h-81.200z") + fill(BLACK, "M16 111.5l1.5 4h-3zM27 111.5l1.5 4h-3zM73 111.5l1.5 4h-3zM84 111.5l1.5 4h-3z");

// What the raven wears or holds, drawn with it.
/** A feather to write with, behind the ear. */
const QUILL = fill(PAPER, "M29 34C10 28 1 10 2 -14C18 -5 33 9 34 31z") + fill("#ded6c6", "M29 34C10 28 1 10 2 -14C9 4 18 20 29 34z") + line(DARK_AMBER, 1.8, "M36 45L5 -8");
const FUR = line("#fff", 7, "M43 63c-8 3-13 9-15 18M57 63c8 3 13 9 15 18") + line(BLACK, 1.6, "M38 66v2M31.5 72v2M28.5 79v2M62 66v2M68.5 72v2M71.5 79v2");
const SCEPTRE = line(DARK_AMBER, 3.4, "M80 116l9-72") + line(AMBER, 1.6, "M80 116l9-72") + dot(AMBER, 89.5, 38, 6) + dot(RED, 89.5, 38, 3) + fill(AMBER, "M89.5 25l2.5 5h-5z");
const CROWN =
  fill(AMBER, "M31 20l-5-23 13 10 11-16 11 16 13-10-5 23z") + fill(DARK_AMBER, "M31 20h38l-.9 5c-10 3-26 3-36.200 0z") +
  dot(RED, 50, 14, 3) + dot(BLUE, 38, 15, 2.2) + dot(BLUE, 62, 15, 2.2) + dot(RED, 26, -3, 2.6) + dot(RED, 50, -9, 2.6) + dot(RED, 74, -3, 2.6);

const moved = (x: number, y: number, svg: string, scale = 1) => `<g transform="translate(${x} ${y})${scale === 1 ? "" : ` scale(${scale})`}">${svg}</g>`;

/** The picture's edges: it gets wider as things come to stand beside the raven. */
function box(earned: number): { left: number; top: number; width: number; height: number } {
  const has = (key: ItemKey) => ITEMS.findIndex((i) => i.key === key) < earned;
  const left = has("dog") ? -46 : has("coffee") ? -20 : 0;
  const top = has("crown") ? -31 : has("quill") ? -25 : has("hat") ? -20 : has("skates") ? -16 : -5;
  return { left, top, width: (has("globe") ? 130 : 100) - left, height: 121 - top };
}

/** How wide the picture is beside that of the raven alone, to draw the raven the same size. */
export const avatarWidth = (earned: number): number => box(earned).width / 100;

/** The avatar as SVG text. Without a title it is hidden from screen readers. `roomy`: with room for
 *  every item, so that ravens beside each other are the same size. */
export function avatarSvg(earned: number, title = "", roomy = false): string {
  const has = (key: ItemKey, svg: string, without = "") => (ITEMS.findIndex((i) => i.key === key) < earned ? svg : without);
  const coat = has("coat", "x");
  const hand = coat ? BLACK : "#555d70";
  const label = title ? `role="img" aria-label="${title.replace(/[&<>"]/g, "")}"` : `aria-hidden="true"`;
  // The crown takes the place of the hat, and the dog gets the hat.
  const onHead = has("crown", CROWN, has("hat", HAT));
  const bird =
    TAIL + has("skates", "", FEET) + BODY + (coat ? COAT : BELLY) + has("cape", FUR) + has("bowTie", BOW_TIE) +
    moved(0, -HEAD_UP, has("quill", QUILL) + (onHead ? "" : TUFT) + HEAD + has("glasses", GLASSES) + onHead) +
    has("book", BOOK) +
    line(coat ? DARK_RED : "#3a4050", 8, has("sceptre", "M28 82c-3 6-2 12 5 16M71 82c5 2 9 4 12 8", "M28 82c-3 6-2 12 5 16M72 82c3 6 2 12-5 16")) +
    dot(hand, 34, 99, 4.6) + has("sceptre", SCEPTRE + dot(hand, 83.5, 91, 4.6), dot(hand, 66, 99, 4.6));
  const { left, top, width, height } = box(roomy ? ITEMS.length : earned);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${width} ${height}" ${label}>` +
    has("books", BOOKS) + has("globe", has("books", moved(0, -21, GLOBE), GLOBE)) +
    has("throne", THRONE) + has("cape", CAPE) + has("skates", SKATES + moved(0, -9, bird), moved(0, 5, bird)) +
    has("dog", moved(-12, 119, DOG + has("crown", moved(-17.5, -58, HAT, 0.35)))) +
    has("coffee", has("dog", moved(-34, 47.6, COFFEE, 0.6), COFFEE)) +
    `</svg>`
  );
}

/** The whole book: the one in the raven's hands is low, and by itself looks cut off. */
const OPEN_BOOK =
  fill(DARK_AMBER, "M4 1h23c1.5 0 3 1 3 2 0-1 1.5-2 3-2h23a3 3 0 0 1 3 3v36a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z") +
  fill("#fff", "M5 7c9-3 19-2 24.3 1.5v30c-6-3-15.3-3.5-24.3-1z") + fill(PAPER, "M55 7c-9-3-19-2-24.3 1.5v30c6-3 15.3-3.5 24.3-1z") +
  line("#a9a392", 1.6, "M10 14c5-1 10-.5 15 1.5M10 21c5-1 10-.5 15 1.5M10 28c5-1 10-.5 15 1.5M50 14c-5-1-10-.5-15 1.5M50 21c-5-1-10-.5-15 1.5M50 28c-5-1-10-.5-15 1.5");
/** Each item by itself: its drawing and the box around it. */
const ALONE: Record<ItemKey, [svg: string, box: string]> = {
  book: [OPEN_BOOK, "0 0 60 44"],
  glasses: [GLASSES, "24 26 52 34"],
  coffee: [COFFEE, "-20 86 30 35"],
  bowTie: [BOW_TIE, "35 66 30 26"],
  skates: [SKATES, "27 95 45 27"],
  coat: [COAT, "23 60 54 52"],
  globe: [GLOBE, "94 84 36 37"],
  hat: [HAT, "12 -4 76 44"],
  quill: [QUILL, "-4 -18 44 66"],
  books: [BOOKS, "94 94 36 28"],
  dog: [DOG, "-26 -51 52 53"],
  throne: [THRONE, "2 -23 96 144"],
  sceptre: [SCEPTRE, "46 22 78 97"],
  cape: [CAPE + FUR, "6 56 88 64"],
  crown: [CROWN, "20 -15 60 46"],
};
/** One item as SVG text, by its place in ITEMS. Hidden from screen readers. */
export function itemSvg(at: number): string {
  const [svg, viewBox] = ALONE[ITEMS[at]!.key];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true">${svg}</svg>`;
}

/** The raven's face with the hat, as in ic_raven.xml, for beside the name WordRaven. The W is only in
 *  the app's icon: the name already starts with one. Hidden from screen readers. */
export const faceSvg = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 -2 80 85" aria-hidden="true">` + HEAD + HAT + `</svg>`;
