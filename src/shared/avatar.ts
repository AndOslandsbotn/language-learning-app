// The user's avatar: an animal from the fables that earns items as the user
// learns words. Pure functions returning SVG text. All animals share one body
// and the same eye positions, so every item fits every animal.

export const AVATARS = ["fox", "owl", "tortoise", "crow"] as const;
export type AvatarId = (typeof AVATARS)[number];

export const AVATAR_NAMES: Record<AvatarId, string> = { fox: "Fox", owl: "Owl", tortoise: "Tortoise", crow: "Crow" };

export const isAvatarId = (v: unknown): v is AvatarId => AVATARS.includes(v as AvatarId);

/** What the animal earns, and how many words learned with Ainos that takes: words
 *  the user once looked up and now knows. Counted over all languages, since a CEFR
 *  level differs per language. Words marked as known in bulk do not count. */
export const ITEMS = [
  { words: 10, item: "a book" },
  { words: 50, item: "glasses" },
  { words: 150, item: "a bow tie" },
  { words: 400, item: "a scholar's coat" },
  { words: 1000, item: "a graduation hat" },
] as const;

/** An item is only lost below this share of what it took, so it does not come and go. */
const KEEP = 0.8;

/** How many items the animal has after the number of learned words changed. */
export function earnedAfter(earned: number, learned: number): number {
  while (earned < ITEMS.length && learned >= ITEMS[earned]!.words) earned++;
  while (earned > 0 && learned < ITEMS[earned - 1]!.words * KEEP) earned--;
  return earned;
}

/** The items earned, first one first. */
export const itemsFor = (earned: number): string[] => ITEMS.slice(0, earned).map((i) => i.item);

/** The next item and the words it takes; null when all are earned. */
export const nextItem = (earned: number) => ITEMS[earned] ?? null;

const eye = (x: number) => `<circle cx="${x}" cy="44" r="3.6" fill="#26221f"/><circle cx="${x + 1.2}" cy="42.8" r="1.1" fill="#fff"/>`;
const EYES = eye(38) + eye(62);

interface Animal {
  /** Behind the body: a tail or a shell. */
  back: string;
  body: string;
  belly: string;
  paw: string;
  head: string;
}

const ANIMALS: Record<AvatarId, Animal> = {
  fox: {
    back: `<path d="M70 108c22 2 26-18 18-32-2 12-10 14-20 16z" fill="#d8622f"/><path d="M88 76c4 7 5 14 2 20-5-3-6-9-5-14z" fill="#fbeee6"/>`,
    body: "#d8622f",
    belly: "#fbeee6",
    paw: "#7a3216",
    head:
      `<path d="M22 8l18 14-16 16z" fill="#d8622f"/><path d="M78 8L60 22l16 16z" fill="#d8622f"/>` +
      `<path d="M26 16l9 8-8 7z" fill="#7a3216"/><path d="M74 16l-9 8 8 7z" fill="#7a3216"/>` +
      `<path d="M50 20c18 0 29 10 29 22 0 10-14 24-29 28C35 66 21 52 21 42c0-12 11-22 29-22z" fill="#d8622f"/>` +
      `<path d="M21 43c9 1 16 4 20 9 3 4 6 5 9 5s6-1 9-5c4-5 11-8 20-9 0 9-14 23-29 27-15-4-29-18-29-27z" fill="#fbeee6"/>` +
      EYES +
      `<ellipse cx="50" cy="62" rx="4.4" ry="3.4" fill="#26221f"/>`,
  },
  owl: {
    back: "",
    body: "#6b5bb5",
    belly: "#d9d3f2",
    paw: "#46398a",
    head:
      `<path d="M24 12c6 5 12 8 26 8s20-3 26-8c3 10 5 20 5 28 0 18-14 28-31 28S19 58 19 40c0-8 2-18 5-28z" fill="#6b5bb5"/>` +
      `<circle cx="38" cy="44" r="13" fill="#efecfb"/><circle cx="62" cy="44" r="13" fill="#efecfb"/>` +
      EYES +
      `<path d="M45 52h10l-5 9z" fill="#f0a02c"/>`,
  },
  tortoise: {
    back: `<path d="M12 110c-2-30 14-48 38-48s40 18 38 48z" fill="#4c6b2a"/><path d="M12 110c0-6 0-10 2-16h72c2 6 2 10 2 16z" fill="#6d9440"/>`,
    body: "#a5c86c",
    belly: "#e9efc6",
    paw: "#7fa548",
    head:
      `<path d="M50 16c17 0 27 12 27 27S66 69 50 69 23 58 23 43s10-27 27-27z" fill="#a5c86c"/>` +
      `<path d="M40 19c3-2 7-3 10-3s7 1 10 3c-2 5-6 7-10 7s-8-2-10-7z" fill="#7fa548"/>` +
      EYES +
      `<circle cx="47" cy="53" r="1" fill="#4c6b2a"/><circle cx="53" cy="53" r="1" fill="#4c6b2a"/>` +
      `<path d="M41 59c5 5 13 5 18 0" fill="none" stroke="#4c6b2a" stroke-width="2" stroke-linecap="round"/>`,
  },
  crow: {
    back: `<path d="M66 100l24 12-10-24z" fill="#23272f"/>`,
    body: "#3a404c",
    belly: "#59616f",
    paw: "#23272f",
    head:
      `<path d="M44 18c0-6 4-10 9-12-1 4 0 6 2 8 2-2 5-3 8-3-2 3-3 5-3 8z" fill="#3a404c"/>` +
      `<circle cx="50" cy="43" r="27" fill="#3a404c"/>` +
      `<circle cx="38" cy="44" r="8" fill="#eceef2"/><circle cx="62" cy="44" r="8" fill="#eceef2"/>` +
      EYES +
      `<path d="M41 53c6-3 12-3 18 0l-9 16z" fill="#f0a02c"/><path d="M42 55.500h16" stroke="#b87312" stroke-width="1.500"/>`,
  },
};

const COAT =
  `<path d="M28 110c-2-22 2-36 14-42l8 14 8-14c12 6 16 20 14 42z" fill="#24406b"/>` +
  `<path d="M42 68l8 14-5 28h-6c-3-14-3-28 3-42z" fill="#345a94"/><path d="M58 68l-8 14 5 28h6c3-14 3-28-3-42z" fill="#345a94"/>`;
const BOW_TIE = `<path d="M50 74l-11-6v12z" fill="#b3263a"/><path d="M50 74l11-6v12z" fill="#b3263a"/><circle cx="50" cy="74" r="3" fill="#7d1525"/>`;
const GLASSES =
  `<g fill="#fff" fill-opacity=".25" stroke="#26221f" stroke-width="2.4"><circle cx="38" cy="44" r="9.500"/><circle cx="62" cy="44" r="9.500"/></g>` +
  `<path d="M47.500 43c1.500-1.500 3.500-1.500 5 0" fill="none" stroke="#26221f" stroke-width="2.4"/>`;
const BOOK =
  `<path d="M32 88l18 4 18-4v19l-18 4-18-4z" fill="#8c3b2a"/>` +
  `<path d="M35 87l15 4v17l-15-4z" fill="#fdf8ec"/><path d="M65 87l-15 4v17l15-4z" fill="#f1e8d2"/>` +
  `<path d="M38 93l9 2.400M38 98l9 2.400M62 93l-9 2.400M62 98l-9 2.400" stroke="#b5a98c" stroke-width="1.200"/>`;
const HAT =
  `<path d="M34 16v9c9 5 23 5 32 0v-9z" fill="#1d2433"/><path d="M50 3l30 10-30 10-30-10z" fill="#2e384f"/>` +
  `<path d="M50 13l24 4v11" fill="none" stroke="#e0ab2b" stroke-width="2"/><path d="M71.500 27h5l1 8h-7z" fill="#e0ab2b"/>`;

/** The avatar as SVG text. Without a title it is hidden from screen readers. */
export function avatarSvg(id: AvatarId, earned: number, title = ""): string {
  const a = ANIMALS[id];
  const [book, glasses, bowTie, coat, hat] = ITEMS.map((_, i) => earned > i);
  const arm = coat ? "#24406b" : a.body;
  const label = title ? `role="img" aria-label="${title.replace(/[&<>"]/g, "")}"` : `aria-hidden="true"`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 114" ${label}>` +
    a.back +
    `<path d="M28 110c-3-26 6-46 22-46s25 20 22 46z" fill="${a.body}"/>` +
    `<path d="M37 110c-2-18 4-34 13-34s15 16 13 34z" fill="${a.belly}"/>` +
    (coat ? COAT : "") +
    a.head +
    (bowTie ? BOW_TIE : "") +
    (glasses ? GLASSES : "") +
    (hat ? HAT : "") +
    (book ? BOOK : "") +
    `<path d="M29 82c-3 6-2 12 4 16" fill="none" stroke="${arm}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M71 82c3 6 2 12-4 16" fill="none" stroke="${arm}" stroke-width="7" stroke-linecap="round"/>` +
    `<circle cx="33" cy="99" r="4.500" fill="${a.paw}"/><circle cx="67" cy="99" r="4.500" fill="${a.paw}"/>` +
    `</svg>`
  );
}
