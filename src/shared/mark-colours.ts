// How marked words look. Apart from page-marks.ts, so that the script in web pages does not
// carry the languages' tables along. A test keeps static/content.css the same as this.

/** How strongly a word is marked: fainter with every step, as its points go up. First the
 *  words looked up (below 0, 0-2, 3-5, 6-9), then those never looked up (0-2, 3-5, 6-9). */
export const COLOURS = ["word-0", "word-1", "word-2", "word-3", "new-0", "new-1", "new-2"] as const;
/** From this number on: words never looked up. */
export const NEW = 4;

/** The marks as CSS: orange for words looked up, a dotted line for the others. */
export const markStyles = (prefix: string): string => {
  const orange = (back: number, line: number, width: number) =>
    `${back ? `background-color: rgba(255, 178, 40, ${back}); ` : ""}text-decoration: underline ${width}px rgba(200, 120, 0, ${line});`;
  const dotted = (line: number) => `text-decoration: underline dotted 1.5px rgba(95, 95, 95, ${line});`;
  const styles = [orange(0.6, 1, 2.5), orange(0.36, 0.9, 2), orange(0.16, 0.6, 2), orange(0, 0.5, 1.5), dotted(0.95), dotted(0.6), dotted(0.3)];
  return COLOURS.map((name, i) => `::highlight(${prefix}-${name}) { ${styles[i]} }`).join("\n");
};
