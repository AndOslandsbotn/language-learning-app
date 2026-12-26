// What the Android side offers to WordRaven's own page (MainActivity.java, class Own).
// Web pages opened in the app never get this object.
export interface Native {
  /** Stored data, one JSON text per key. */
  get(key: string): string | null;
  set(key: string, json: string): void;
  remove(key: string): void;
  /** Height of the panel at the bottom in CSS pixels; 0 hides it, -1 fills the screen. */
  height(px: number): void;
  /** The languages of a text as JSON, found on the phone itself; null if it cannot tell. */
  detect(text: string): string | null;
  /** Texts of the buttons above the page being read, in the user's main language. Without one
   *  for the search there is no such button. */
  labels(json: string): void;
  /** Fetches a web page (https only) as the page being read would, with its cookies, for a
   *  headline. It stays on this site (as siteBase in sites.ts), also when sent on. The page comes to
   *  ainosApp.fetched with the same id, empty when it could not be had. */
  fetch(id: string, url: string, site: string): void;
  /** Opens a web page (https only) to read, under this one. */
  open(url: string): void;
  /** Colours words on the page being read, if it is on this site: for ainosMarks in reader.ts. */
  marks(host: string, json: string): void;
  /** Speaks these texts (a JSON list) one after the other in a language ("es-es"). How it ended
   *  comes to ainosApp.spoke with the same id, and which one begins to ainosApp.speaking.
   *  `pause`: silence between them in milliseconds. */
  speak(id: string, json: string, language: string, rate: number, pause: number): void;
  /** Stops speaking; nothing is told back. */
  hush(): void;
  /** Shows the phone's keyboard for the field that has the focus. */
  keyboard(): void;
  /** Goes a page back, as the phone's back button does while reading. */
  pageBack(): void;
  /** Leaves the app, as the phone's back button does. */
  exit(): void;
  /** Opens an address in the phone's own browser, for signing in; false if there is none. */
  browse(url: string): boolean;
  /** WordRaven's page is ready for calls. */
  ready(): void;
}

export const native = (globalThis as unknown as { AinosNative: Native }).AinosNative;
