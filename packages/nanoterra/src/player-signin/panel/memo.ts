// What this browser remembers of the player's sign-in, in localStorage (no secret, no address): the ids of the passkeys it made or used (so the device
// refuses a second passkey here, and "Use my passkey" is the main key on the next visit), the ids made here and never opened (their first open is a
// NEW account: the spare key shows then), the way chosen last, and the wallet request that the player opened and that has no answer yet (its id: the
// session still needs the server's starter cookie), so a reload finishes it. A browser that refuses storage remembers nothing, and nothing depends on it.

import type { Way } from "../types.js";

/** A wallet request that the player opened: its link opens it again after a reload, and `until` is when the wallet refuses it. */
export type PendingSignin = { id: string; way: Way; until: number; link: string; walletLink?: string; code?: string };

export type SigninMemo = { ids: string[]; unopened: string[]; last: Way | "passkey" | null; pending?: PendingSignin };

const KEY = (rpId: string) => `n133.player-signin.v1:${rpId}`;
const isId = (x: unknown): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{8,700}$/.test(x);
/** The links the four wallets' requests use. Nothing else goes back into a key's address. */
const isLink = (x: unknown): x is string => typeof x === "string" && x.length <= 2000 && /^(berrypay:|nano:|nanoauth:|https:\/\/nanchat\.com\/)/.test(x);
const LAST = new Set(["passkey", "berry", "nanchat", "nautilus"]);

function pendingOf(x: unknown): PendingSignin | undefined {
  const p = x as Partial<PendingSignin> | null | undefined;
  if (!p || typeof p.id !== "string" || !/^[A-Za-z0-9_-]{8,128}$/.test(p.id)) return undefined;
  if (p.way !== "berry" && p.way !== "nanchat" && p.way !== "nautilus") return undefined;
  if (typeof p.until !== "number" || p.until <= Date.now() || !isLink(p.link)) return undefined;
  const code = typeof p.code === "string" && /^[A-Za-z0-9-]{1,20}$/.test(p.code) ? p.code : undefined;
  return { id: p.id, way: p.way, until: p.until, link: p.link, walletLink: isLink(p.walletLink) ? p.walletLink : undefined, code };
}

export function readMemo(rpId: string): SigninMemo {
  try {
    const m = JSON.parse(globalThis.localStorage?.getItem(KEY(rpId)) ?? "null") as Partial<SigninMemo> | null;
    const ids = Array.isArray(m?.ids) ? m.ids.filter(isId).slice(-8) : [];
    const unopened = Array.isArray(m?.unopened) ? m.unopened.filter((x) => isId(x) && ids.includes(x)) : [];
    const last = typeof m?.last === "string" && LAST.has(m.last) ? (m.last as SigninMemo["last"]) : null;
    const pending = pendingOf(m?.pending);
    return { ids, unopened, last, ...(pending ? { pending } : {}) };
  } catch {
    return { ids: [], unopened: [], last: null };
  }
}

function write(rpId: string, m: SigninMemo): void {
  try {
    globalThis.localStorage?.setItem(KEY(rpId), JSON.stringify(m));
  } catch {
    // Storage refused (a private window): nothing is remembered.
  }
}

/** A passkey was just MADE and not used yet: remember it at once (a closed sheet or a reload between the two steps must not forget it). */
export function rememberMade(rpId: string, id: string): void {
  const m = readMemo(rpId);
  write(rpId, { ...m, ids: [...m.ids.filter((x) => x !== id), id].slice(-8), unopened: [...m.unopened.filter((x) => x !== id), id] });
}

/** A passkey signed the player in. Returns true when it was made here and never opened before: a new account. */
export function rememberOpened(rpId: string, id: string): boolean {
  const m = readMemo(rpId);
  const fresh = m.unopened.includes(id);
  write(rpId, { ids: [...m.ids.filter((x) => x !== id), id].slice(-8), unopened: m.unopened.filter((x) => x !== id), last: "passkey" });
  return fresh;
}

/** The wallet request that waits, or null when none does. */
export function rememberPending(rpId: string, pending: PendingSignin | null): void {
  const { pending: _, ...m } = readMemo(rpId);
  write(rpId, pending ? { ...m, pending } : m);
}

export function rememberLast(rpId: string, last: Way | "passkey"): void {
  write(rpId, { ...readMemo(rpId), last });
}
