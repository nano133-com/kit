// "Connect my game" (since 0.41.0): the game's side of the button on nanoterra.party that gives a game its client secret. The creator copies nothing
// and needs no terminal.
//
//   1. Nanoterra's SERVER calls GET <game>/nanoterra/connect?code=nc_... with a code that works once, for 60 seconds. Only Nanoterra can check it.
//   2. While that call is open, the game makes a new secret and sends nanoterra.party only its SHA-256, with the code, the game's own origin and the
//      pay address of its nano-game.json. Nanoterra checks the code and both against the listing, and answers with the client id.
//   3. Only then does the game keep the pair, and it answers one word. Nanoterra turns the new secret on for "ok", or at its first use.
//
// So the secret is made in the game and never leaves it, and a stranger who calls the route has no code that Nanoterra takes. A pair set by hand
// (NANOTERRA_CLIENT_ID, NANOTERRA_SECRET) always wins: the button then changes nothing. The route is off until the game's code calls it.
//
// DO NOT CHANGE: never log the code, the secret or its hash; never put the secret in an answer; take the client id only from the site's answer.

import { siteOf } from "../sites.js";
import { consoleLog, memoryLimit, type ConnectLog } from "./core.js";
import { CLIENT_ID, PAIR_PATH, REDEEM_PATH, b64url, sha256Hex, visitorIp } from "./setup.js";

/** A code of nanoterra.party: "nc_" and 32 random bytes in base64url. */
const PAIR_CODE = /^nc_[A-Za-z0-9_-]{43}$/;
/** The redeem answer is `{ clientId, at }`: read with a bound. */
const REDEEM_MAX = 1024;
/** Calls of the route that one visitor may make in a minute. */
export const PAIR_LIMIT = { limit: 10, windowMs: 60_000 };

/** The client id that Nanoterra gave, the secret that the game made, and Nanoterra's time of the press. */
export type Pair = { clientId: string; secret: string; at: number };
/** The one word that the route answers Nanoterra with (nanoterra.party says it to the creator in plain words). */
export type PairAnswer = "ok" | "set-by-hand" | "set-up-wrong" | "sign-in-off" | "refused" | "store-failed";

export type ConnectGameOptions = {
  /** True when NANOTERRA_SECRET is set by hand: the route answers "set-by-hand" and calls nobody. */
  byHand: boolean;
  /** The pay address that the game's nano-game.json names, in the lowercase "nano_" form; null when the game has none. */
  address: string | null;
  /**
   * Keeps the pair in the one place that the game reads on each request. Null: the game has nowhere to keep it. It throws when it could not. An
   * error named "PairUnknown" says that it cannot tell what it keeps: the route then answers 500 with no word, and Nanoterra drops no secret.
   */
  save: ((pair: Pair) => Promise<void>) | null;
  /** The game's switch "Players can sign in with Nanoterra", when the game reads it. */
  enabled?: () => boolean | Promise<boolean>;
  /** The game's public origin ("https://game.example"). Default: the request's, which is right on a Worker. Behind a proxy, set it: never use the Host header. */
  origin?: string;
  /** Nanoterra's site. Leave it out: nanoterra.party. A test or a local dev server only: a stand-in on this computer. */
  site?: string;
  /** True to go on. Default: 10 a minute for a visitor, in this process's memory. */
  limit?: (req: Request) => boolean | Promise<boolean>;
  fetch?: typeof fetch;
  log?: ConnectLog;
};

const word = (w: PairAnswer) => new Response(w, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
const no = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** Step 2: the code and the secret's hash to Nanoterra, once. "refused" is its 400 and nothing else; every other fault is "store-failed". */
async function redeem(site: string, sent: { code: string; hash: string; origin: string; address: string }, fetcher: typeof fetch, log: ConnectLog): Promise<{ clientId: string; at: number } | PairAnswer> {
  try {
    const res = await fetcher(`${site}${REDEEM_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(sent),
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    const reader = res.status === 200 ? res.body?.getReader() : undefined;
    if (!reader) {
      await res.body?.cancel().catch(() => undefined);
      log("Connect my game was not taken", { status: res.status });
      return res.status === 400 ? "refused" : "store-failed";
    }
    const decoder = new TextDecoder();
    let text = "";
    for (let size = 0; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > REDEEM_MAX) {
        await reader.cancel().catch(() => undefined);
        return "store-failed";
      }
      text += decoder.decode(value, { stream: true });
    }
    const v = JSON.parse(text + decoder.decode()) as { clientId?: unknown; at?: unknown } | null;
    return v && typeof v.clientId === "string" && CLIENT_ID.test(v.clientId) && Number.isSafeInteger(v.at) ? { clientId: v.clientId, at: v.at as number } : "store-failed";
  } catch (e) {
    log("Connect my game got no answer", { error: e instanceof Error && /^[A-Za-z]{1,40}$/.test(e.name) ? e.name : "error" });
    return "store-failed";
  }
}

/** The route `GET /nanoterra/connect`: its answer, or null for any other path. */
export async function answerConnectGame(req: Request, o: ConnectGameOptions): Promise<Response | null> {
  const url = new URL(req.url);
  if (url.pathname !== PAIR_PATH) return null;
  if (req.method !== "GET") return no(405);
  const code = url.searchParams.get("code") ?? "";
  if (!PAIR_CODE.test(code)) return no(400);
  const log = o.log ?? consoleLog;
  const limit = o.limit ?? ((r: Request) => memoryLimit(`nanoterra-connect|${visitorIp(r)}`, PAIR_LIMIT.limit, PAIR_LIMIT.windowMs));
  try {
    if (!(await limit(req))) return no(429);
    if (o.byHand) return word("set-by-hand");
    const site = siteOf(o.site);
    if (!o.address || !o.save || !site) return word("set-up-wrong");
    if (o.enabled && !(await o.enabled())) return word("sign-in-off");
    const secret = `ns_${b64url(crypto.getRandomValues(new Uint8Array(32)))}`;
    const got = await redeem(site, { code, hash: await sha256Hex(secret), origin: o.origin ?? url.origin, address: o.address }, o.fetch ?? ((i, x) => fetch(i, x)), log);
    if (typeof got === "string") return word(got);
    await o.save({ clientId: got.clientId, secret, at: got.at });
    return word("ok");
  } catch (e) {
    // The database: at the limit, the switch or the save. Its message may name a value, so it is not logged.
    log("Connect my game could not be kept");
    return e instanceof Error && e.name === "PairUnknown" ? no(500) : word("store-failed");
  }
}
