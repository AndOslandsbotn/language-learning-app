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
  /** Text of the button above the page being read, in the user's main language. */
  labels(json: string): void;
  /** Opens a web page (https only) to read, under this one. */
  open(url: string): void;
  /** Colours words on the page being read, if it is on this site: for ainosMarks in reader.ts. */
  marks(host: string, json: string): void;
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
