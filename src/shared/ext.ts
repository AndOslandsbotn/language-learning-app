// One handle for the WebExtension API in both browsers. Firefox exposes the
// promise-based `browser` namespace; Chrome's `chrome` returns promises in MV3.
// We only use calls that exist with the same shape in both.
const g = globalThis as unknown as { browser?: typeof chrome; chrome?: typeof chrome };
export const ext: typeof chrome = (g.browser ?? g.chrome)!;
