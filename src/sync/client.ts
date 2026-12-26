// Sign-in and sync with Supabase. Runs only in the background script, so one
// browser has one session; the home page asks through messages.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ext } from "../shared/ext.ts";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "../shared/config.ts";
import { clearDirty, getDirty, getSyncedData, markDirty, mergeRemote } from "../shared/storage.ts";
import { allKeys, newestTime, rowFor, type SyncRow } from "../shared/sync.ts";

export const syncConfigured = () => Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

/** Keeps the sign-in session in extension storage (a service worker has no localStorage). */
const sessionStorage = {
  getItem: async (key: string) => ((await ext.storage.local.get(key))[key] as string | undefined) ?? null,
  setItem: async (key: string, value: string) => ext.storage.local.set({ [key]: value }),
  removeItem: async (key: string) => ext.storage.local.remove(key),
};

const SESSION_KEY = "syncSession";

let client: SupabaseClient | null = null;
function db(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage: sessionStorage,
      storageKey: SESSION_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      // PKCE: the code Google's window sends back is useless without the secret
      // this device keeps, so no other site or extension can use it.
      flowType: "pkce",
    },
  });
  return client;
}

interface SyncState {
  /** Server time of the newest record pulled: the next pull starts there. */
  cursor: string | null;
  lastSync: string | null;
  lastError: string | null;
}

async function getState(): Promise<SyncState> {
  const { syncState } = (await ext.storage.local.get("syncState")) as { syncState?: SyncState };
  return syncState ?? { cursor: null, lastSync: null, lastError: null };
}
async function setState(patch: Partial<SyncState>): Promise<void> {
  await ext.storage.local.set({ syncState: { ...(await getState()), ...patch } });
}

export interface SyncStatus {
  configured: boolean;
  /** Must be allowed in Supabase: Authentication -> URL Configuration -> Redirect URLs. */
  redirectUrl: string;
  email: string | null;
  /** First name from Google, for the greeting. */
  firstName: string | null;
  lastSync: string | null;
  lastError: string | null;
  /** Changes on this device not yet sent. */
  pending: number;
}

export async function syncStatus(): Promise<SyncStatus> {
  const state = await getState();
  const pending = (await getDirty()).length;
  const base = { redirectUrl: redirectUrl(), pending };
  if (!syncConfigured()) return { ...base, configured: false, email: null, firstName: null, lastSync: null, lastError: null };
  const { data } = await db().auth.getSession();
  const user = data.session?.user;
  const name: unknown = user?.user_metadata.full_name ?? user?.user_metadata.name;
  const firstName = typeof name === "string" ? (name.trim().split(/\s+/)[0] ?? null) : null;
  return { ...base, configured: true, email: user?.email ?? null, firstName: firstName || null, ...state };
}

/** Where Google's sign-in window returns to: a URL only this extension receives.
 *  Chrome: https://<extension id>.chromiumapp.org/, Firefox: https://<id>.extensions.allizom.org/,
 *  the Android app: app.ainos://signed-in */
export const redirectUrl = () => ext.identity.getRedirectURL();

/** Whether a sign-in was begun on this device and its code not used yet. */
export const signInBegun = async () => (await sessionStorage.getItem(`${SESSION_KEY}-code-verifier`)) !== null;

/** Opens Google's sign-in window. WordRaven never sees the Google password. */
export async function signInWithGoogle(): Promise<void> {
  const { data, error } = await db().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: redirectUrl(), skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) throw new Error(error?.message ?? "Could not start Google sign-in.");
  let back: string | undefined;
  try {
    back = await ext.identity.launchWebAuthFlow({ url: data.url, interactive: true });
  } catch (err) {
    const text = err instanceof Error ? err.message : String(err);
    throw new Error(/cancel|closed|did not approve/i.test(text) ? "Sign-in was cancelled." : text);
  }
  if (!back) throw new Error("Sign-in was cancelled.");
  await finishSignIn(back);
}

/** The second half of signing in, with the address Google's window returned to. Works only
 *  on the device that began it, which keeps the secret that belongs to the code. */
export async function finishSignIn(back: string): Promise<void> {
  const url = new URL(back);
  const params = new URLSearchParams(url.hash.slice(1));
  url.searchParams.forEach((v, k) => params.set(k, v));
  const failed = params.get("error_description") ?? params.get("error");
  if (failed) throw new Error(failed);
  const code = params.get("code");
  if (!code) throw new Error("Google sign-in returned no code. Is the redirect URL allowed in Supabase?");
  const { error: exchangeError } = await db().auth.exchangeCodeForSession(code);
  if (exchangeError) throw new Error(exchangeError.message);
  await afterSignIn();
}

async function afterSignIn(): Promise<void> {
  // First sign-in on this device: send everything it has, and fetch everything.
  // Settings wait for the first pull: an account's settings win over a new device's,
  // also when they were changed here before signing in (to enter the API key, say).
  await clearDirty(["settings:settings"]);
  await markDirty(allKeys(await getSyncedData()).filter((k) => k !== "settings:settings"));
  await setState({ cursor: null, lastError: null });
  void syncNow();
}

/** Signs out on this device. Its data stays here. */
export async function signOut(): Promise<void> {
  await db().auth.signOut({ scope: "local" });
  await setState({ cursor: null, lastSync: null, lastError: null });
}

/** Deletes the account and everything synced. Data on this device stays. */
export async function deleteAccount(): Promise<void> {
  const { error } = await db().rpc("delete_my_account");
  if (error) throw new Error(error.message);
  await signOut();
}

const PAGE = 1000;
/** Pulls overlap by a few minutes, so a change saved while a pull ran is not missed. */
const OVERLAP_MS = 5 * 60_000;

let running: Promise<void> | null = null;

/** Sends this device's changes, then fetches everyone else's. One at a time. */
export function syncNow(): Promise<void> {
  running ??= runSync().finally(() => (running = null));
  return running;
}

async function runSync(): Promise<void> {
  if (!syncConfigured()) return;
  const { data } = await db().auth.getSession();
  const user = data.session?.user;
  if (!user) return;
  try {
    // 1. Push: changed records, in batches.
    // Kinds of records added later go last, each by itself: a database set up before
    // they existed refuses them, and that must not hold back everything else.
    const all = await getDirty();
    const isKnown = (k: string) => k.startsWith("known:");
    const isRead = (k: string) => k.startsWith("read:") || k.startsWith("article:");
    const isDrill = (k: string) => k.startsWith("drill:");
    const isLevel = (k: string) => k.startsWith("level:");
    const isNew = (k: string) => isKnown(k) || isRead(k) || isDrill(k) || isLevel(k);
    const batches: string[][] = [];
    for (const group of [all.filter((k) => !isNew(k)), all.filter(isKnown), all.filter(isRead), all.filter(isDrill), all.filter(isLevel)]) {
      for (let i = 0; i < group.length; i += 500) batches.push(group.slice(i, i + 500));
    }
    let refused: string | null = null;
    const local = await getSyncedData();
    for (const keys of batches) {
      const rows = keys
        .map((k) => rowFor(local, k))
        .filter((r): r is SyncRow => r !== null)
        .map((r) => ({ user_id: user.id, kind: r.kind, id: r.id, data: r.data, deleted: r.deleted }));
      if (rows.length) {
        const { error } = await db().from("records").upsert(rows, { onConflict: "user_id,kind,id" });
        if (error?.code === "23514" && isNew(keys[0]!)) {
          refused = `The database doesn't accept ${isLevel(keys[0]!) ? "article levels" : isDrill(keys[0]!) ? "conjugation scores" : isRead(keys[0]!) ? "checked paragraphs" : "known words"} yet. Run supabase/schema.sql in Supabase again.`;
          continue;
        }
        if (error) throw new Error(error.message);
      }
      await clearDirty(keys, local);
    }

    // 2. Pull: everything changed since the last pull.
    const state = await getState();
    const since = state.cursor ? new Date(Date.parse(state.cursor) - OVERLAP_MS).toISOString() : null;
    const rows: SyncRow[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = db()
        .from("records")
        .select("kind,id,data,deleted,updated_at")
        .order("updated_at")
        .order("kind")
        .order("id")
        .range(from, from + PAGE - 1);
      if (since) q = q.gt("updated_at", since);
      const { data: page, error } = await q;
      if (error) throw new Error(error.message);
      rows.push(...(page as SyncRow[]));
      if (page.length < PAGE) break;
    }
    if (rows.length) await mergeRemote(rows);
    await setState({ cursor: newestTime(rows, state.cursor), lastSync: new Date().toISOString(), lastError: refused });
    // A new account has no settings yet: this device's become the account's.
    if (!since && !rows.some((r) => r.kind === "settings")) await markDirty(["settings:settings"]);
  } catch (err) {
    await setState({ lastError: err instanceof Error ? err.message : String(err) });
  }
}

/** Sync soon after a change, but not on every single write. */
let timer: ReturnType<typeof setTimeout> | null = null;
export function syncSoon(delayMs = 15_000): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, delayMs);
}
