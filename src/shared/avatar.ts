// The avatar: a raven, the same for everyone and the same bird as in the logo
// (android/res/drawable/ic_logo.xml, ic_raven.xml), that earns items as the user
// learns words. Pure functions returning SVG text.

/** What the raven earns (a book, glasses, a bow tie, a coat, a hat: named in
 *  app-text.ts), and how many words learned with WordRaven that takes: words
 *  the user once looked up and now knows. Counted over all languages, since a CEFR
 *  level differs per language. Words marked as known in bulk do not count. */
export const ITEMS = [
  { words: 10 },
  { words: 50 },
  { words: 150 },
  { words: 400 },
  { words: 1000 },
] as const;

/** An item is only lost below this share of what it took, so it does not come and go. */
const KEEP = 0.8;

/** How many items the raven has after the number of learned words changed. */
export function earnedAfter(earned: number, learned: number): number {
  while (earned < ITEMS.length && learned >= ITEMS[earned]!.words) earned++;
  while (earned > 0 && learned < ITEMS[earned - 1]!.words * KEEP) earned--;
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
const BOOK =
  fill(DARK_AMBER, "M32 88l18 4 18-4v19l-18 4-18-4z") +
  fill("#fff", "M35 87l15 4v17l-15-4z") +
  fill("#ede8db", "M65 87l-15 4v17l15-4z") +
  line("#a9a392", 1.2, "M38 93l9 2.4M38 98l9 2.4M62 93l-9 2.4M62 98l-9 2.4");

/** The avatar as SVG text. Without a title it is hidden from screen readers. */
export function avatarSvg(earned: number, title = ""): string {
  const [book, glasses, bowTie, coat, hat] = ITEMS.map((_, i) => earned > i);
  const arm = coat ? DARK_RED : "#3a4050";
  const hand = coat ? BLACK : "#555d70";
  const label = title ? `role="img" aria-label="${title.replace(/[&<>"]/g, "")}"` : `aria-hidden="true"`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -11 100 126" ${label}>` +
    TAIL + FEET + BODY +
    (coat ? COAT : BELLY) +
    (bowTie ? BOW_TIE : "") +
    `<g transform="translate(0 -${HEAD_UP})">` + (hat ? "" : TUFT) + HEAD + (glasses ? GLASSES : "") + (hat ? HAT : "") + `</g>` +
    (book ? BOOK : "") +
    line(arm, 8, "M28 82c-3 6-2 12 5 16M72 82c3 6 2 12-5 16") +
    dot(hand, 34, 99, 4.6) + dot(hand, 66, 99, 4.6) +
    `</svg>`
  );
}

/** The logo, the raven on a W, as in ic_logo.xml. Hidden from screen readers: the name is beside it. */
export const logoSvg = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -1 100 105" aria-hidden="true">` +
  fill(BLACK, "M0 42H21L33 79 50 59.5 67 79 79 42H100L78 103H60L50 88 40 103H22z") +
  `<g transform="translate(16 1) scale(.68)">` + HEAD + HAT + `</g></svg>`;
