// "Connect my game" (src/connect/game.ts and the Worker's part of it): the rules that keep a sign-in safe. A pair set by hand wins; a refusal or a
// failed save keeps the old pair; a second press replaces a stored pair; the secret is in no answer, request or log; a database fault leaves the game
// running; and the secret that the database holds signs nobody in by itself. Nanoterra is a stand-in (a fake fetch): no request leaves the computer.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { connectTestAddress, connectTestSecret, tokenAnswer } from "../src/connect/conformance.js";
import { pendingToken, bindOf, readPlayer } from "../src/connect/index.js";
import { createWorkerConnect, createWorkerConnectGame, withNanoterraPair } from "../src/connect/worker.js";
import { createAdminSignin } from "../src/admin-signin/index.js";
import { createD1AdminSignin } from "../src/admin-signin/adapters/d1.js";
import { d1Over, noSqlite, sqlite } from "./shop-helpers.js";

const CLIENT_ID = "ng_00000000000000000001";
const OTHER_ID = "ng_00000000000000000002";
const OWNER = connectTestAddress();
const PLAYER = connectTestAddress();
const FORGER = connectTestAddress();
const GAME = "https://game.test";
const code = () => `nc_${"A".repeat(43)}`;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

type Sent = { url: string; method: string | undefined; headers: Record<string, string>; redirect: string | undefined; body: string };

/** Each game has its own caller: the route's limit is in this process's memory. */
let games = 0;

/** A game with an empty database, and a stand-in Nanoterra that answers each call with the next of `answers`. */
function game(answers: (() => Response | Promise<Response>)[] = []) {
  const raw = sqlite();
  const db = d1Over(raw);
  const caller = `203.0.113.${++games}`;
  const sent: Sent[] = [];
  const lines: string[] = [];
  const nanoterra = (async (url: string, init: RequestInit) => {
    sent.push({ url: String(url), method: init.method, headers: init.headers as Record<string, string>, redirect: init.redirect, body: String(init.body) });
    const next = answers.shift();
    if (!next) throw new TypeError("no answer");
    return next();
  }) as unknown as typeof fetch;
  const env: { NANOTERRA_CLIENT_ID?: string; NANOTERRA_SECRET?: string; DB: typeof db } = { NANOTERRA_CLIENT_ID: "none", DB: db };
  const press = async (o: { env?: typeof env; address?: string | null; enabled?: () => boolean; path?: string; ip?: string } = {}) => {
    const route = createWorkerConnectGame(o.env ?? env, { address: o.address === undefined ? OWNER : o.address, enabled: o.enabled, fetch: nanoterra, log: (m, d) => lines.push(`${m} ${JSON.stringify(d ?? {})}`) });
    const res = await route.handle(new Request(`${GAME}${o.path ?? `/nanoterra/connect?code=${code()}`}`, { headers: { "CF-Connecting-IP": o.ip ?? caller } }));
    assert.ok(res);
    return { status: res.status, text: await res.text(), headers: res.headers };
  };
  const row = () => {
    const r = raw.prepare("SELECT value FROM meta WHERE key = 'nanoterra-pair'").get() as { value: string } | undefined;
    return r ? (JSON.parse(r.value) as { clientId: string; secret: string; at: number }) : null;
  };
  return { raw, db, env, sent, lines, press, row, nanoterra };
}

const taken = (clientId = CLIENT_ID, at = 1000) => () => new Response(JSON.stringify({ clientId, at }), { status: 200, headers: { "Content-Type": "application/json" } });
const status = (n: number) => () => new Response(JSON.stringify({ error: "invalid" }), { status: n });

describe("Connect my game", { skip: noSqlite }, () => {
  it("one press: the hash goes to Nanoterra, the pair is kept and read on the next request", async () => {
    const g = game([taken()]);
    assert.equal((await withNanoterraPair(g.env)).NANOTERRA_SECRET, undefined);
    const r = await g.press();
    assert.deepEqual([r.status, r.text, r.headers.get("Content-Type"), r.headers.get("Cache-Control")], [200, "ok", "text/plain; charset=utf-8", "no-store"]);
    const pair = g.row()!;
    assert.equal(pair.clientId, CLIENT_ID);
    assert.match(pair.secret, /^ns_[A-Za-z0-9_-]{43}$/);
    const [call] = g.sent;
    assert.equal(call!.url, "https://nanoterra.party/api/nanoterra/connect");
    assert.deepEqual([call!.method, call!.redirect, call!.headers.Origin], ["POST", "manual", undefined]);
    assert.deepEqual(JSON.parse(call!.body), { code: code(), hash: sha(pair.secret), origin: GAME, address: OWNER });
    assert.ok(Buffer.byteLength(call!.body) <= 1024);
    const env = await withNanoterraPair(g.env);
    assert.deepEqual([env.NANOTERRA_CLIENT_ID, env.NANOTERRA_SECRET], [CLIENT_ID, pair.secret]);
    // Read twice, it is still the stored pair and not one set by hand.
    assert.equal((await withNanoterraPair(env)).NANOTERRA_SECRET, pair.secret);
    for (const text of [r.text, call!.body, g.lines.join()]) assert.ok(!text.includes(pair.secret.slice(3)));
  });

  it("a second press replaces the stored pair, also when the route gets the filled settings", async () => {
    const g = game([taken(), taken(OTHER_ID, 2000)]);
    await g.press();
    const first = g.row()!.secret;
    const r = await g.press({ env: await withNanoterraPair(g.env) });
    assert.equal(r.text, "ok");
    assert.equal(g.row()!.clientId, OTHER_ID);
    assert.notEqual(g.row()!.secret, first);
    assert.equal((await withNanoterraPair(g.env)).NANOTERRA_SECRET, g.row()!.secret);
  });

  it("a refusal, a fault or a failed save keeps the old pair", async () => {
    const bad = () => new Response("{}", { status: 200 });
    const cases = [
      [status(400), "refused"],
      [status(429), "store-failed"],
      [status(503), "store-failed"],
      [status(403), "store-failed"],
      [bad, "store-failed"],
      [() => new Response(JSON.stringify({ clientId: CLIENT_ID, at: 1, pad: "x".repeat(2000) })), "store-failed"],
      [() => new Response(null, { status: 302, headers: { Location: "https://evil.test/" } }), "store-failed"],
      [() => Promise.reject(new DOMException("late", "TimeoutError")), "store-failed"],
    ] as const;
    const g = game([taken(), ...cases.map((c) => c[0])]);
    await g.press();
    const kept = g.row();
    for (const [i, [, word]] of cases.entries()) {
      assert.equal((await g.press({ ip: `198.51.100.${i}` })).text, word, `case ${i}`);
      assert.deepEqual(g.row(), kept, `case ${i}`);
    }
    // The save itself fails.
    const h = game([taken()]);
    h.raw.exec("CREATE TRIGGER no_pair BEFORE INSERT ON meta BEGIN SELECT RAISE(ABORT, 'disk full'); END");
    assert.equal((await h.press()).text, "store-failed");
    assert.equal(h.row(), null);
    assert.ok(!h.lines.join().includes("disk full"));
  });

  it("a pair set by hand wins: no call, no write, and it is the pair that is read", async () => {
    const hand = connectTestSecret();
    for (const set of [{ NANOTERRA_CLIENT_ID: OTHER_ID, NANOTERRA_SECRET: hand }, { NANOTERRA_CLIENT_ID: "none", NANOTERRA_SECRET: hand }]) {
      const g = game([taken()]);
      assert.equal((await g.press()).text, "ok");
      const stored = g.row();
      const env = { ...g.env, ...set };
      assert.equal((await g.press({ env })).text, "set-by-hand");
      assert.equal(g.sent.length, 1);
      assert.deepEqual(g.row(), stored);
      assert.equal(await withNanoterraPair(env), env);
    }
  });

  it("a client id alone is not a hand setup: the stored pair stays, and a press still works", async () => {
    const g = game([taken(), taken(OTHER_ID, 2000)]);
    await g.press();
    const env = { ...g.env, NANOTERRA_CLIENT_ID: "ng_00000000000000000009" };
    const read = await withNanoterraPair(env);
    assert.deepEqual([read.NANOTERRA_CLIENT_ID, read.NANOTERRA_SECRET], [CLIENT_ID, g.row()!.secret]);
    assert.equal((await g.press({ env })).text, "ok");
    assert.equal((await withNanoterraPair(env)).NANOTERRA_CLIENT_ID, OTHER_ID);
  });

  it("a save that did happen and still reports an error answers ok, so that Nanoterra keeps the new hash", async () => {
    const g = game([taken()]);
    const lost = {
      prepare: (sql: string) => {
        const statement = g.db.prepare(sql);
        if (!sql.startsWith("INSERT INTO meta")) return statement;
        return {
          bind: (...values: unknown[]) => {
            const bound = statement.bind(...values);
            return {
              first: async () => {
                await bound.first();
                throw new Error("the answer was lost");
              },
            };
          },
        };
      },
    } as unknown as typeof g.db;
    assert.equal((await g.press({ env: { ...g.env, DB: lost } })).text, "ok");
    assert.equal(sha(g.row()!.secret), (JSON.parse(g.sent[0]!.body) as { hash: string }).hash);
  });

  it("a save whose result cannot be read back answers with no word, so that Nanoterra drops neither hash", async () => {
    const g = game([taken()]);
    let down = false;
    const gone = {
      prepare: (sql: string) => {
        if (down) throw new Error("D1 is down");
        if (!sql.startsWith("INSERT INTO meta")) return g.db.prepare(sql);
        return {
          bind: () => ({
            first: async () => {
              down = true;
              throw new Error("the answer was lost");
            },
          }),
        };
      },
    } as unknown as typeof g.db;
    const r = await g.press({ env: { ...g.env, DB: gone } });
    assert.deepEqual([r.status, r.text], [500, ""]);
  });

  it("calls nobody without a good code, a pay address or the switch on, and a visitor is limited", async () => {
    const g = game();
    for (const path of ["/nanoterra/connect", "/nanoterra/connect?code=nc_short", `/nanoterra/connect?code=${"A".repeat(46)}`]) assert.equal((await g.press({ path })).status, 400);
    assert.equal((await g.press({ address: null })).text, "set-up-wrong");
    assert.equal((await g.press({ enabled: () => false })).text, "sign-in-off");
    for (let i = 0; i < 8; i++) await g.press({ address: null });
    assert.equal((await g.press()).status, 429);
    assert.equal(g.sent.length, 0);
    const route = createWorkerConnectGame(g.env, { address: OWNER });
    assert.equal(await route.handle(new Request(`${GAME}/nanoterra/start`)), null);
    assert.equal((await route.handle(new Request(`${GAME}/nanoterra/connect?code=${code()}`, { method: "POST" })))!.status, 405);
  });

  it("a database fault means not connected: no throw, the settings as they are, and the word store-failed", async () => {
    const g = game([taken()]);
    const broken = { ...g.env, DB: { prepare: () => { throw new Error("D1 is down"); } } as unknown as typeof g.db };
    assert.equal(await withNanoterraPair(broken), broken);
    assert.equal((await g.press({ env: broken })).text, "store-failed");
    assert.equal(g.sent.length, 0);
    assert.equal(g.row(), null);
    // A row that is not a whole pair is not a pair.
    g.raw.exec("INSERT INTO meta (key, value, at) VALUES ('nanoterra-pair', '{\"clientId\":\"ng_00000000000000000001\",\"secret\":\"short\",\"at\":1}', 1)");
    assert.equal((await withNanoterraPair(g.env)).NANOTERRA_SECRET, undefined);
  });

  it("a copy of the database signs nobody in: confirm takes only a pending cookie that the game made", async () => {
    const g = game([taken()]);
    await g.press();
    const secret = g.row()!.secret;
    const env = await withNanoterraPair(g.env);
    const signedIn: string[] = [];
    const player = tokenAnswer(PLAYER);
    const connect = createWorkerConnect(env, { fetch: (async () => new Response(JSON.stringify(player))) as unknown as typeof fetch, signIn: async (_req, p) => (signedIn.push(p.address), "session=1") });
    const confirm = async (token: string) => {
      const res = await connect.confirm(
        new Request(`${GAME}/nanoterra/confirm`, {
          method: "POST",
          headers: { Origin: GAME, "Sec-Fetch-Site": "same-origin", "Content-Type": "application/x-www-form-urlencoded", Cookie: `__Host-nanoterra-pending=${encodeURIComponent(token)}` },
          body: new URLSearchParams({ bind: await bindOf(token) }),
        }),
      );
      return res.status;
    };
    // Signed with the real secret, for an address of the forger's choice: the signature is good, but this game never made it.
    const forged = await pendingToken(secret, readPlayer(tokenAnswer(FORGER))!, Date.now());
    assert.equal(await confirm(forged), 400);
    assert.equal(await confirm(forged), 400);
    assert.deepEqual(signedIn, []);
    // The game's own cookie still works, once.
    const start = await connect.start(new Request(`${GAME}/nanoterra/start`));
    const state = new URL(start.headers.get("Location")!).searchParams.get("state")!;
    const back = await connect.callback(new Request(`${GAME}/nanoterra/callback?code=${"A".repeat(43)}&state=${state}`, { headers: { Cookie: `__Host-nanoterra-state=${state}` } }));
    const made = decodeURIComponent(/__Host-nanoterra-pending=([^;]+)/.exec(back.headers.getSetCookie().join("\n"))![1]!);
    assert.equal(await confirm(made), 303);
    assert.deepEqual(signedIn, [PLAYER]);
  });

  it("the admin's sign-in from Nanoterra reads the same pair", async () => {
    const g = game([taken()]);
    const way = async () => {
      const env = await withNanoterraPair(g.env);
      return createAdminSignin({ store: createD1AdminSignin(g.db), owner: OWNER, nanoterra: { clientId: env.NANOTERRA_CLIENT_ID, secret: env.NANOTERRA_SECRET } }).nanoterra;
    };
    assert.equal(await way(), false);
    await g.press();
    assert.equal(await way(), true);
  });
});
