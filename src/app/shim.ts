// Gives the extension's code the browser API it expects (src/shared/ext.ts), made of
// what the app has. Only the calls the code uses. Must be imported before anything else.
import { native } from "./native.ts";

type Listener = (...args: any[]) => unknown;
const event = () => {
  const listeners: Listener[] = [];
  return { listeners, addListener: (f: Listener) => void listeners.push(f) };
};
const none = event();
const changed = event();
const message = event();
const alarm = event();
export const installed = event();

const read = (key: string): unknown => {
  const json = native.get(key);
  return json === null || json === undefined ? undefined : JSON.parse(json);
};

function tell(changes: Record<string, { newValue?: unknown }>) {
  // Later, as in a browser: never inside the write that caused it.
  setTimeout(() => changed.listeners.forEach((f) => f(changes, "local")));
}

const local = {
  async get(keys: string | string[]) {
    const out: Record<string, unknown> = {};
    for (const key of typeof keys === "string" ? [keys] : keys) {
      const value = read(key);
      if (value !== undefined) out[key] = value;
    }
    return out;
  },
  async set(items: Record<string, unknown>) {
    const changes: Record<string, { newValue?: unknown }> = {};
    for (const [key, value] of Object.entries(items)) {
      if (value === undefined) continue;
      native.set(key, JSON.stringify(value));
      changes[key] = { newValue: value };
    }
    tell(changes);
  },
  async remove(keys: string | string[]) {
    const all = typeof keys === "string" ? [keys] : keys;
    all.forEach((key) => native.remove(key));
    tell(Object.fromEntries(all.map((key) => [key, {}])));
  },
};

/** Signing in runs in the phone's own browser, which Google requires and where the user is
 *  often signed in already. This waits for the browser to come back to the app. */
let login: { resolve: (url: string) => void; reject: (err: Error) => void } | null = null;
export const REDIRECT_URL = "app.ainos://signed-in";

/** The browser came back. False when nobody waits: Android closed the app in the meantime,
 *  or the user looked in here before finishing. */
export function loginReturned(url: string): boolean {
  login?.resolve(url);
  const waited = login !== null;
  login = null;
  return waited;
}
/** The user came back without signing in. */
export function loginLeft() {
  login?.reject(new Error("Sign-in was cancelled."));
  login = null;
}

const getURL = (path: string) => `${location.origin}/${path}`;

/** The background script runs in this same page: hand it the message directly. */
function sendMessage(msg: unknown): Promise<unknown> {
  return new Promise((resolve) => {
    const sender = { url: getURL("home.html") };
    const copy = structuredClone(msg);
    const waits = message.listeners.map((f) => f(copy, sender, resolve)).some((r) => r === true);
    if (!waits) resolve(undefined);
  });
}

(globalThis as unknown as { browser: unknown }).browser = {
  storage: { local, onChanged: changed },
  runtime: { id: "app", getURL, sendMessage, onMessage: message, onInstalled: installed, onStartup: none },
  i18n: {
    getUILanguage: () => navigator.language,
    detectLanguage: async (text: string) => {
      const found = native.detect(text);
      if (!found) throw new Error("The phone cannot tell the language.");
      return JSON.parse(found);
    },
  },
  // The user opens each page in the app: there are no sites to turn on.
  permissions: {
    contains: async () => true,
    getAll: async () => ({ origins: [] }),
    remove: async () => true,
    onAdded: none,
    onRemoved: none,
  },
  scripting: { getRegisteredContentScripts: async () => [] },
  tabs: { query: async () => [], create: async () => undefined },
  alarms: {
    create: (name: string, { periodInMinutes }: { periodInMinutes: number }) =>
      void setInterval(() => alarm.listeners.forEach((f) => f({ name })), periodInMinutes * 60_000),
    onAlarm: alarm,
  },
  identity: {
    getRedirectURL: () => REDIRECT_URL,
    launchWebAuthFlow: ({ url }: { url: string }) =>
      new Promise<string>((resolve, reject) => {
        loginLeft();
        login = { resolve, reject };
        if (!native.browse(url)) {
          login = null;
          reject(new Error("There is no browser on this phone."));
        }
      }),
  },
};
