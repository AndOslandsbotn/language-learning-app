// What the Android side offers to Ainos's own page (MainActivity.java, class Own).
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
  /** Texts for the bar at the top, in the user's main language. */
  labels(json: string): void;
  /** Ainos's page is ready for calls. */
  ready(): void;
}

export const native = (globalThis as unknown as { AinosNative: Native }).AinosNative;
