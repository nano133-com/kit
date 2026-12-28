// The small part of Sign in from Nanoterra that two sign-ins share: the player's (./core.ts) and the admin's (../admin-signin/nanoterra.ts). The paths, the
// shape of the client id and the secret, the state, and the compare with no early exit. Moved out of ./core.ts (0.27.0) with no change, so that the admin's
// sign-in carries none of the player's screens and lists.

import { siteOf } from "../sites.js";

/** nanoterra.party's authorize route (the start route sends the browser here) and its token route (the server trades the code here). */
export const AUTHORIZE_PATH = "/api/nanoterra/authorize";
export const TOKEN_PATH = "/api/nanoterra/token";
/** The game's four routes. nanoterra.party builds the first two next to the play address (for the usual play address, the root of the game's origin). */
export const CONNECT_PATHS = { start: "/nanoterra/start", callback: "/nanoterra/callback", confirm: "/nanoterra/confirm", cancel: "/nanoterra/cancel" } as const;
/** "Connect my game" (./game.ts, since 0.41.0): the game's route that Nanoterra calls, and Nanoterra's route that the game then calls. */
export const PAIR_PATH = "/nanoterra/connect";
export const REDEEM_PATH = "/api/nanoterra/connect";
/** nanoterra.party's client id (`ng_` and 20 hex digits) and its secret (at most 100 characters): Arcade's. Anything else is "not set up". */
export const CLIENT_ID = /^ng_[0-9a-f]{20}$/;
const SECRET_MAX = 100;
/**
 * The client secret as nanoterra.party makes it (its app/nanoterra/signin/secret.server.ts, `newSecret`: "ns_" and 32 random bytes in base64url, 43
 * characters), at most 100 characters in all (its SECRET_MAX). The secret is also the pending cookie's key (`signingKey` changes that): a short or
 * made-up secret would let anyone sign a pending cookie for any address. So a secret of another shape is a setup error, never "not set up".
 */
const SECRET_SHAPE = /^ns_[A-Za-z0-9_-]{43,97}$/;
/**
 * Placeholders that have the right shape ("ns_" and 43 x's, a word typed again and again) are refused too: 43 random base64url characters hold 16
 * or more different characters in all but about 1 of 10^13 secrets; a typed placeholder holds far fewer.
 */
const SECRET_KINDS = 16;
/** A game's own `signingKey`: at least 32 characters, and 8 or more different ones (32 random hex digits have fewer in about 1 of 3 x 10^7 keys). */
export const SIGNING_KEY_MIN = 32;
const SIGNING_KEY_KINDS = 8;
const kinds = (s: string) => new Set(s).size;
/** True for a client secret of the shape nanoterra.party makes (the rule above). Spaces around it are dropped first, as the setup does. */
export const strongSecret = (secret: string): boolean => {
  const s = secret.trim();
  return SECRET_SHAPE.test(s) && kinds(s.slice(3)) >= SECRET_KINDS;
};
/** True for a pending-cookie key a game may give (`signingKey`): at least 32 characters, 8 or more of them different. */
export const strongSigningKey = (key: string): boolean => typeof key === "string" && key.length >= SIGNING_KEY_MIN && kinds(key) >= SIGNING_KEY_KINDS;
/** A setting that would let someone forge a sign-in: thrown by `createConnect`. Its message names the setting, never its value. */
export class ConnectSetupError extends Error {
  override name = "ConnectSetupError";
}
const WEAK_SECRET =
  'connect: the client secret is not one that Nanoterra made ("ns_" and 43 letters, digits, "-" or "_"). Copy it again from Launch (make a new one if it is lost). For a local dev server only, set `localDevSecret: true`.';
const WEAK_KEY = "connect: `signingKey` must be at least 32 characters of random text (8 or more different characters). For a local dev server only, set `localDevSecret: true`.";
/** What the exchange needs: the client id, the secret and the site to trade with (nanoterra.party, or a local stand-in in a test). */
export type ConnectSetup = { clientId: string; secret: string; site: string };

/** The client id and the secret as nanoterra.party makes them, and the site; null while the game is not set up. */
export function setupOf(clientId: string | undefined, secret: string | undefined, site?: string): ConnectSetup | null {
  const id = (clientId ?? "").trim();
  const s = (secret ?? "").trim();
  const to = siteOf(site);
  return to && CLIENT_ID.test(id) && s && s.length <= SECRET_MAX ? { clientId: id, secret: s, site: to } : null;
}

/**
 * The setting that would let someone forge a sign-in, or null: a client secret that is set but not of nanoterra.party's shape, or a `signingKey` that is
 * not strong. A missing secret is not one of them (the game is "not set up": 503). The message names the setting, never its value.
 */
export function connectSetupProblem(o: { secret: string | undefined; signingKey?: string }): string | null {
  const secret = (o.secret ?? "").trim();
  if (secret && !strongSecret(secret)) return WEAK_SECRET;
  if (o.signingKey !== undefined && !strongSigningKey(o.signingKey)) return WEAK_KEY;
  return null;
}

/**
 * The state's random bytes: 24 (192 bits, 32 base64url characters; Arcade's). The starter made 16 bytes in hex (128 bits, also 32 characters). Both
 * pass nanoterra.party's press probe (at least 128 bits); the stronger one is kept.
 */
const STATE_BYTES = 24;
const text = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
export async function sha256Hex(value: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", text.encode(value)));
}
export function randomHex(bytes: number): string {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)));
}
export const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** A new state: STATE_BYTES random bytes from crypto.getRandomValues, in base64url (Arcade's). */
export const newState = () => b64url(crypto.getRandomValues(new Uint8Array(STATE_BYTES)));

/** True when the two texts are the same: their hashes are compared with no early exit, so the time says nothing about where they differ. */
export async function sameText(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

/** The visitor's IP address as Cloudflare saw it; an IPv6 address by its /64 (one home network). */
export function visitorIp(req: Request): string {
  const ip = req.headers.get("CF-Connecting-IP") ?? "local";
  return ip.includes(":") ? ip.split(":").slice(0, 4).join(":") + "::/64" : ip;
}
