// "Continue with Nanoterra" for the ADMIN (since 0.27.0): the game's side of Nanoterra's code exchange, for the game's creator only. It is not the
// player's sign-in from Nanoterra ("../connect"): another start, another cookie, another question to Nanoterra (`for: "admin"`), and an answer that is
// never a player's. The route, the cookie and the session are ./handler.ts's.
//
// What the answer proves: Nanoterra says that the person in this browser is signed in there as the creator of THIS game, and that the game's own address
// is one of that creator's (an account's linked wallets count: each proved its key there). It proves no key to the game, and no money can move with it.
// A game that turns it on trusts Nanoterra with its /admin: whoever can make Nanoterra say so opens it. The owner of the package chose that (Wes,
// 2026-12-16), because a creator whose Nanoterra account is a passkey has no wallet app that holds the game's address.

import { NANOTERRA_OLD_SITE } from "../sites.js";
import { AUTHORIZE_PATH, TOKEN_PATH, connectSetupProblem, setupOf, type ConnectSetup } from "../connect/setup.js";

/** The game's client id and client secret at Nanoterra: the same two as for the player's sign-in from Nanoterra ("@nano133/nanoterra/connect"). */
export type AdminNanoterraOptions = {
  clientId: string | undefined;
  /** The client secret (`ns_...`). A secret: it stays on the server. */
  secret: string | undefined;
  /** Leave it out: nanoterra.party. A test or a local dev server: a stand-in on this computer. */
  site?: string;
  fetch?: typeof fetch;
};

/**
 * What Nanoterra sends back to the admin's callback when it makes no code, and the word for every other fault. The admin page says each in plain words.
 * "not_owner": nobody is signed in there, or another account is (one word, so a game never learns which). "by_link": the creator's account, but a sign-in
 * that was agreed to in a wallet app from a request; anyone can send such a request, so it opens no admin.
 */
export const ADMIN_NANOTERRA_FAULTS = ["not_owner", "by_link", "failed"] as const;
export type AdminNanoterraFault = (typeof ADMIN_NANOTERRA_FAULTS)[number];
export const faultOf = (v: string | null): AdminNanoterraFault => ADMIN_NANOTERRA_FAULTS.find((f) => f === v) ?? "failed";

/** "none", "skip", "off" and "-" mean "not set", as in the connect's Worker adapter (the Deploy to Cloudflare page wants a value in every field). */
const set = (v?: string) => (v && !/^\s*(none|skip|off|-)?\s*$/i.test(v) ? v : undefined);

/** The client id, the secret and the site when all three are well formed; null otherwise: then there is no route and no session of this way. */
export function adminNanoterraSetup(o: AdminNanoterraOptions | undefined): ConnectSetup | null {
  if (!o) return null;
  const secret = set(o.secret);
  const setup = connectSetupProblem({ secret }) ? null : setupOf(set(o.clientId), secret, set(o.site));
  // Nanoterra's site before 2026-12 does not know the question, so its answer would always be a fault: no way there.
  return setup?.site === NANOTERRA_OLD_SITE ? null : setup;
}

/** Nanoterra's authorize address for an ADMIN sign-in with this state. */
export function adminAuthorizeUrl(setup: ConnectSetup, state: string): string {
  const to = new URL(AUTHORIZE_PATH, setup.site);
  to.search = new URLSearchParams({ client_id: setup.clientId, state, for: "admin" }).toString();
  return to.toString();
}

/**
 * Trades the code: one call from this server, with the client secret and the game's own address. True only for the answer `{ admin: true, address }` with
 * exactly that address. A player's answer (an older Nanoterra, or a code that was made for a player) has no `admin` and is false, as every refusal and fault.
 */
export async function adminExchange(setup: ConnectSetup, code: string, state: string, owner: string, fetcher: typeof fetch): Promise<boolean> {
  const res = await fetcher(`${setup.site}${TOKEN_PATH}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ client_id: setup.clientId, client_secret: setup.secret, code, state, for: "admin", owner }),
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
  });
  if (res.status !== 200) {
    await res.body?.cancel().catch(() => undefined);
    return false;
  }
  const answer = (await res.json()) as { admin?: unknown; address?: unknown } | null;
  return answer?.admin === true && answer.address === owner;
}
