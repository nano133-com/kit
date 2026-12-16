// The owner's sign-in from Nanoterra (createAdminSignin({ nanoterra }), since 0.27.0) beside the player's connect, as a game's router has them: one
// callback address, two starts. A stand-in for Nanoterra answers the token call. A sign-in boundary: each case is a way in that must stay shut.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { ADMIN_SESSION_MS, adminKey } from "../src/admin-signin/index.js";
import { createConnect, createMemoryOnce } from "../src/connect/index.js";
import { Browser, OWNER, STRANGER, makeGame, noSqlite, type Kind } from "./admin-signin-helpers.js";

const KINDS: Kind[] = noSqlite ? ["memory"] : ["memory", "d1"];
const CLIENT = `ng_${"0123456789".repeat(2)}`;
const SECRET = `ns_${randomBytes(32).toString("base64url")}`;
const SITE = "http://localhost:9";
const CODE = randomBytes(32).toString("base64url");
const START = "/api/admin-signin/nanoterra";
const PLAYER = { username: "Ann", address: OWNER.address, playerId: OWNER.address, character: { v: 1, look: { skin: "#ffffff", hair: "#ffffff", shirt: "#ffffff", pants: "#ffffff", shoes: "#ffffff" }, record: null, items: [] } };

/** `answer`: what Nanoterra's token route says (the body of the call is kept in `asked`). */
function game(kind: Kind, o: { answer?: unknown; status?: number; secret?: string; owner?: string | null } = {}) {
  const asked: Record<string, unknown>[] = [];
  const says = { answer: "answer" in o ? o.answer : { admin: true, address: OWNER.address }, status: o.status ?? 200 };
  const fetcher = (async (_url: string, init: RequestInit) => {
    asked.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify(says.answer), { status: says.status });
  }) as unknown as typeof fetch;
  const secret = o.secret ?? SECRET;
  const g = makeGame(kind, { owner: o.owner, admin: { passkeys: true, nanoterra: { clientId: CLIENT, secret, site: SITE, fetch: fetcher } } });
  // The player's connect after the admin's sign-in, as a router has them; its sign-in makes a PLAYER session of the same address.
  const connect = createConnect({ clientId: CLIENT, secret: SECRET, site: SITE, once: createMemoryOnce(), fetch: fetcher, limit: () => true, log: () => {}, session: async () => null, signIn: (req, p) => g.player.signIn(req, p.address, "nanoterra") });
  const go = async (b: Browser, path: string) => {
    const req = b.request(path);
    const res = (await g.admin.handle(req)) ?? (await connect.handle(req))!;
    b.keep(res);
    return res;
  };
  /** A press on the key: the state that went to Nanoterra. */
  const press = async (b: Browser) => {
    const r = await g.call(b, START, {});
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const url = new URL(r.body!.url);
    assert.equal(url.origin + url.pathname, `${SITE}/api/nanoterra/authorize`);
    assert.deepEqual([url.searchParams.get("client_id"), url.searchParams.get("for")], [CLIENT, "admin"]);
    return url.searchParams.get("state")!;
  };
  const back = (b: Browser, state: string, rest = `code=${CODE}`) => go(b, `/nanoterra/callback?${rest}&state=${state}`);
  const summary = async (b: Browser) => (await g.call(b, "/api/admin/summary")).status;
  return { ...g, asked, says, go, press, back, summary };
}
const to = (res: Response) => [res.status, res.headers.get("Location")];

for (const kind of KINDS) {
  test(`[${kind}] the owner comes back from Nanoterra: an admin session of one day, /admin opens, it links no passkey, and "Sign out everywhere" ends it`, async () => {
    const g = game(kind);
    const b = new Browser();
    const state = await g.press(b);
    assert.equal(await g.summary(b), 401, "the press alone opens nothing");
    assert.deepEqual(to(await g.back(b, state)), [303, "/admin"]);
    assert.deepEqual(g.asked, [{ client_id: CLIENT, client_secret: SECRET, code: CODE, state, for: "admin", owner: OWNER.address }]);
    assert.equal(await g.summary(b), 200);
    const list = await g.call(b, "/api/admin-signin/passkeys", {});
    assert.deepEqual([list.status, list.body!.canChange], [200, false]);
    for (const path of ["link", "unlink"]) assert.equal((await g.call(b, `/api/admin-signin/passkey/${path}`, { address: STRANGER.address })).body!.reason, "wallet_only");
    assert.equal((await g.admin.recentLogins(5)).length, 1);
    const day = g.clock.now;
    g.clock.now = day + ADMIN_SESSION_MS + 1;
    assert.equal(await g.summary(b), 401, "one day");
    g.clock.now = day;
    assert.equal(await g.admin.signOutEverywhere(), 1);
    assert.equal(await g.summary(b), 401);
  });

  test(`[${kind}] a game that turned it off, or that has another owner now, ends the session at the next request`, async () => {
    const g = game(kind);
    const other = game(kind, { secret: "none" });
    assert.equal(other.admin.nanoterra, false);
    assert.equal(await other.admin.handle(new Browser().request(START, {})), null, "no route while it is off");
    const token = randomBytes(32).toString("hex");
    const row = async (x: typeof g, address: string, via: string) => {
      const idHash = await adminKey(token);
      await x.adminStore.endSession(idHash);
      await x.adminStore.createSession!({ idHash, address, createdAt: x.clock.now, expiresAt: x.clock.now + ADMIN_SESSION_MS, via });
      const b = new Browser();
      b.jar.set("admin", token);
      return x.summary(b);
    };
    assert.equal(await row(g, OWNER.address, "nanoterra-admin"), 200);
    assert.equal(await row(g, STRANGER.address, "nanoterra-admin"), 403, "an address that is not the owner now");
    assert.equal(await row(g, OWNER.address, "nanoterra"), 403, "a player's word");
    assert.equal(await row(other, OWNER.address, "nanoterra-admin"), 401, "turned off");
  });
}

test("only the browser that pressed: a link with someone else's state, a second use and a press that was never made open nothing", async () => {
  const g = game("memory");
  const thief = new Browser();
  const state = await g.press(thief);
  const owner = new Browser();
  assert.equal((await g.back(owner, state)).status, 400, "no cookie here: the player's connect refuses it");
  await g.press(owner);
  assert.equal((await g.back(owner, state)).status, 400, "another state than this browser's");
  assert.equal(g.asked.length, 0, "nothing was traded");
  assert.equal(await g.summary(owner), 401);
  assert.equal((await g.back(thief, state)).status, 303);
  assert.equal((await g.back(thief, state)).status, 400, "the state works once");
  assert.equal(g.asked.length, 1);
  // Another site cannot press.
  const foreign = new Browser(undefined, { Origin: "https://evil.test" });
  assert.equal((await g.call(foreign, START, {})).status, 403);
});

test("an answer that is not an admin's for exactly this owner opens nothing: a player's answer, another address, a refusal, a fault", async () => {
  const bad: [unknown, number?][] = [[PLAYER], [{ ...PLAYER, admin: "true" }], [{ admin: true, address: STRANGER.address }], [{ admin: true }], [null], [{ admin: true, address: OWNER.address }, 400]];
  for (const [answer, status] of bad) {
    const g = game("memory", { answer, status });
    const b = new Browser();
    assert.deepEqual(to(await g.back(b, await g.press(b))), [303, "/admin#nanoterra=failed"], JSON.stringify(answer));
    assert.equal(await g.summary(b), 401);
    assert.equal(b.jar.has("admin"), false);
  }
  const g = game("memory");
  const b = new Browser();
  assert.deepEqual(to(await g.back(b, await g.press(b), "error=not_owner")), [303, "/admin#nanoterra=not_owner"]);
  assert.deepEqual(to(await g.back(b, await g.press(b), "error=%0d%0aSet-Cookie")), [303, "/admin#nanoterra=failed"]);
  assert.equal(g.asked.length, 0);
});

test("a PLAYER's sign-in from Nanoterra, the owner's own too, stays a player's: its start is the connect's, and it opens no admin", async () => {
  const g = game("memory", { answer: PLAYER });
  const b = new Browser();
  await g.press(b);
  const start = await g.go(b, "/nanoterra/start");
  const state = new URL(start.headers.get("Location")!).searchParams.get("state")!;
  const res = await g.back(b, state);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Sign in as Ann\?/);
  assert.equal(g.asked[0].for, undefined);
  assert.equal(await g.summary(b), 401);
  // No owner address: no way at all.
  assert.equal(game("memory", { owner: null }).admin.nanoterra, false);
});
