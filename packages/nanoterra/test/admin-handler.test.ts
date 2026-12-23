import assert from "node:assert/strict";
import test from "node:test";
import { ADMIN_LIMITS, ADMIN_SESSION_MS, DEFAULT_LEGAL, createAdminHandler, loadLegal, refundText, createMemoryStore, freePlayOn, loadGameSettings, type AdminHandler, type AdminSession, type AdminStore } from "../src/admin/index.js";
import { createHash, randomBytes } from "node:crypto";
import { HEAVY_CASE_MS, adminConformance, adminSigninConformance, type ConformanceCase, type ConformanceHost, type SigninHost, type Who } from "../src/admin/conformance.js";

const OWNER = `nano_1${"a".repeat(59)}`;
const OTHER = `nano_3${"b".repeat(59)}`;
const ORIGIN = "https://game.example";
const NOW = 1_800_000_000_000;
const DEFAULTS = { character: "nanoterra", signin: "exchange" } as const;
const RAW_02 = (2n * 10n ** 29n).toString(); // 0.2 XNO
const RAW_04 = (4n * 10n ** 28n).toString(); // 0.04 XNO

/** What a game's own session code does: the ADMIN cookie holds the kind of login (a stand-in for a token), and only that cookie is read. */
const KINDS: Record<string, AdminSession> = {
  owner: { address: OWNER, createdAt: NOW - 1000, via: "wallet" },
  nanoterra_login: { address: OWNER, createdAt: NOW - 1000, via: "nanoterra" },
  other_wallet: { address: OTHER, createdAt: NOW - 1000, via: "wallet" },
  expired_login: { address: OWNER, createdAt: NOW - ADMIN_SESSION_MS - 1, via: "wallet" },
  old_valid_row: { address: OWNER, createdAt: NOW - ADMIN_SESSION_MS - 1, via: "wallet" },
  unknown_via_login: { address: OWNER, createdAt: NOW - 1000, via: "ticket" },
};
/** What the game's own store refuses before the guard sees a login: a login it has expired, and one that its sign-out ended. */
const STORE_REFUSED = new Set(["expired_login", "signed_out_login"]);
/** Logins that the game ended (its sign-out), and every admin login the host made (so a store's "sign out everywhere" can end them all). A login is `<kind>.<number>` in the cookie. */
const ENDED = new Set<string>();
const ISSUED = new Set<string>();
let LOGIN_N = 0;
const readSession = async (req: Request): Promise<AdminSession | null> => {
  const m = /(?:^|;\s*)admin=([a-z_]+)(?:\.(\d+))?/.exec(req.headers.get("Cookie") ?? "");
  if (!m || STORE_REFUSED.has(m[1])) return null;
  if (m[2] && ENDED.has(`${m[1]}.${m[2]}`)) return null;
  return KINDS[m[1]] ?? null;
};
/** A logins-enabled store whose "sign out everywhere" ends every admin login that the host made. */
const storeWithSignOut = () => {
  const store = createMemoryStore({ logins: true });
  store.signOutEverywhere = async () => {
    const n = ISSUED.size;
    for (const id of ISSUED) ENDED.add(id);
    store.pendingAdminRequests = 0;
    return n;
  };
  return store;
};

function make(over: Partial<Parameters<typeof createAdminHandler>[0]> = {}) {
  const store = createMemoryStore();
  let n = 0;
  const handler = createAdminHandler({
    store,
    defaults: DEFAULTS,
    owner: OWNER,
    session: readSession,
    now: () => NOW,
    // A limiter of its own for each handler, so one test never uses up another's.
    limit: (() => {
      const hits = new Map<string, number>();
      return (key: string, limit: number) => {
        hits.set(key, (hits.get(key) ?? 0) + 1);
        return (hits.get(key) ?? 0) <= limit;
      };
    })(),
    check: async () => ({ scanned: true, settled: [], n: ++n }),
    // The unmatched payments' read (a stand-in: no node), so the conformance suite walks that route too.
    unmatched: async (_now: number, since: number | null) => ({ read: true, payments: [], since, entries: 0, more: false, waiting: 0 }),
    ...over,
  });
  return { store, handler };
}

function hostFor(handler: AdminHandler, noOwner: AdminHandler, wrap?: (res: Response) => Response, otherRoutes: { method: string; path: string }[] = []): ConformanceHost {
  const last = new Map<Who, string>();
  const kindOf = (who: Who) => (who === "no_address" ? "owner" : who);
  return {
    routes: handler.routes,
    basePath: handler.basePath,
    origin: ORIGIN,
    otherRoutes,
    async endLogin(who: Who) {
      const id = last.get(who);
      if (id) ENDED.add(`${kindOf(who)}.${id}`);
    },
    async request(who: Who, req) {
      const headers = new Headers(req.headers);
      let path = req.path;
      if (req.tokenAt && (who === "game_login" || who === "game_token_as_admin")) {
        // The player's login token in a place that is not the game's cookie, and no cookie at all. (The token of this host's player login is the word "game_login".)
        if (req.tokenAt === "bearer") headers.set("Authorization", "Bearer game_login");
        else if (req.tokenAt === "header") headers.set("X-Auth-Token", "game_login");
        else path += `${path.includes("?") ? "&" : "?"}token=game_login&t=game_login&access_token=game_login`;
      } else if (who === "game_login") headers.set("Cookie", "session=owner; admin=");
      else if (who === "game_token_as_admin") headers.set("Cookie", "admin=game_token_as_admin");
      else if (who !== "signed_out") {
        const id = req.again && last.has(who) ? last.get(who)! : String(++LOGIN_N);
        last.set(who, id);
        ISSUED.add(`${kindOf(who)}.${id}`);
        headers.set("Cookie", `admin=${kindOf(who)}.${id}`);
      }
      const target = who === "no_address" ? noOwner : handler;
      const res = await target.handle(new Request(ORIGIN + path, { method: req.method, headers, body: req.body }));
      const out = res ?? new Response("not for the admin", { status: 404 });
      return wrap ? wrap(out) : out;
    },
  };
}

const run = async (cases: ConformanceCase[]) => {
  for (const c of cases) await c.run();
};

// ---- the suite on a good host ----

/** Maintenance as loadGameSettings reads it from a store that never had it (off, never pressed). The handler leaves it out with no `maintenance` option. */
const STORE_OFF = { on: false, at: null, told: true };

test("the conformance suite passes on a handler with the memory store", async () => {
  const { handler } = make({ testers: true });
  const { handler: noOwner } = make({ owner: null, testers: true });
  const cases = adminConformance(hostFor(handler, noOwner, undefined, [{ method: "GET", path: "/api/admin/orders" }, { method: "POST", path: "/api/admin/debug" }]));
  assert.ok(cases.length >= 12);
  for (const c of cases) await c.run().catch((e: Error) => assert.fail(`${c.name}: ${e.message}`));
});

test("the heavy checks are one case for each route, each with a time hint, so a game with many routes stays inside a runner's time (the prompt pack's Echo runs timed out at 30 s)", () => {
  const { handler } = make();
  const { handler: noOwner } = make({ owner: null });
  const host = hostFor(handler, noOwner);
  const cases = adminConformance(host);
  for (const words of ["other spellings of", "a request from another page to"]) {
    const mine = cases.filter((c) => c.name.startsWith(words));
    assert.deepEqual(mine.map((c) => c.name.slice(words.length + 1).split(" ").slice(0, 2).join(" ")), host.routes.map((r) => `${r.method} ${r.path}`), words);
    for (const c of mine) assert.equal(c.timeoutMs, HEAVY_CASE_MS, c.name);
  }
  assert.ok(cases.filter((c) => c.timeoutMs === undefined).length >= 10, "the light cases keep the runner's own time");
});

// ---- the suite has teeth: a host that breaks a rule fails it ----

test("the suite fails a host whose session code reads the players' cookie as the admin login", async () => {
  const bad = make({ session: async (req) => (/(?:^|;\s*)(?:admin|session)=(owner)/.exec(req.headers.get("Cookie") ?? "") ? KINDS.owner : null) });
  const { handler: noOwner } = make({ owner: null });
  await assert.rejects(run(adminConformance(hostFor(bad.handler, noOwner))), /game's players|game_login/);
});

test("the suite fails a handler that answers an unknown path before it checks the guard", async () => {
  const good = make();
  const { handler: noOwner } = make({ owner: null });
  const leaky: AdminHandler = {
    ...good.handler,
    async handle(req) {
      if (new URL(req.url).pathname.endsWith("/no-such-page") && !(req.headers.get("Cookie") ?? "").includes("admin=owner")) return new Response('{"error":"No such admin page."}', { status: 404 });
      return good.handler.handle(req);
    },
  };
  await assert.rejects(run(adminConformance(hostFor(leaky, noOwner))), /no-such-page/);
});

test("the suite fails a handler that adds a CORS header, or that drops no-store", async () => {
  const { handler } = make();
  const { handler: noOwner } = make({ owner: null });
  const cors = (res: Response) => {
    const out = new Response(res.body, res);
    out.headers.set("Access-Control-Allow-Origin", "*");
    return out;
  };
  await assert.rejects(run(adminConformance(hostFor(handler, noOwner, cors))), /CORS/);
  const cached = (res: Response) => {
    const out = new Response(res.body, res);
    out.headers.set("Cache-Control", "public, max-age=60");
    return out;
  };
  await assert.rejects(run(adminConformance(hostFor(handler, noOwner, cached))), /no-store/);
});

test("the suite fails a handler that lets a cross-site POST through", async () => {
  const { handler } = make();
  const { handler: noOwner } = make({ owner: null });
  const noOriginCheck: AdminHandler = {
    ...handler,
    async handle(req) {
      const headers = new Headers(req.headers);
      headers.set("Origin", ORIGIN);
      const text = await req.text();
      return handler.handle(new Request(req.url, { method: req.method, headers, body: text === "" ? undefined : text }));
    },
  };
  await assert.rejects(run(adminConformance(hostFor(noOriginCheck, noOwner))), /another Origin|Sec-Fetch-Site|neither|foreign page/);
});

// The four wirings that a security read wrote against the first suite; every one of them passed it. They must fail now.
test("the suite fails a game whose router serves an old admin route before the handler, with no guard (a route listed in otherRoutes)", async () => {
  const good = make();
  const { handler: noOwner } = make({ owner: null });
  const leaky: AdminHandler = {
    ...good.handler,
    async handle(req) {
      if (new URL(req.url).pathname === "/api/admin/orders") return new Response(JSON.stringify({ counts: { paid: 1 }, orders: [{ id: "x" }] }), { status: 200, headers: { "Cache-Control": "no-store" } });
      return good.handler.handle(req);
    },
  };
  await assert.rejects(run(adminConformance(hostFor(leaky, noOwner, undefined, [{ method: "GET", path: "/api/admin/orders" }]))), /\/api\/admin\/orders/);
});

test("the suite fails a game that keeps both scopes in one session table, so a player's token in the admin cookie opens the admin", async () => {
  const bad = make({ session: async (req) => (/(?:^|;\s*)admin=(owner|game_token_as_admin)\b/.test(req.headers.get("Cookie") ?? "") ? KINDS.owner : null) });
  const { handler: noOwner } = make({ owner: null });
  await assert.rejects(run(adminConformance(hostFor(bad.handler, noOwner))), /game_token_as_admin/);
});

test("the suite fails a game that reads an unknown login word as a wallet login (a fail-open map)", async () => {
  const bad = make({ session: async (req) => {
    const s = await readSession(req);
    return s ? { ...s, via: s.via === "nanoterra" ? "nanoterra" : "wallet" } : null;
  } });
  const { handler: noOwner } = make({ owner: null });
  await assert.rejects(run(adminConformance(hostFor(bad.handler, noOwner))), /unknown_via_login|did not know|fail closed|expected 403, got 200/);
});

test("the suite fails a game that answers a CORS preflight for a visitor", async () => {
  const good = make();
  const { handler: noOwner } = make({ owner: null });
  const preflight: AdminHandler = {
    ...good.handler,
    async handle(req) {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": new URL(req.url).origin, "Access-Control-Allow-Credentials": "true", "Cache-Control": "no-store" } });
      return good.handler.handle(req);
    },
  };
  await assert.rejects(run(adminConformance(hostFor(preflight, noOwner))), /OPTIONS|CORS/);
});

test("the suite fails a game that gives a login a new creation time, so that an old login looks new (only the guard's age check could refuse it)", async () => {
  const bad = make({ session: async (req) => {
    const s = await readSession(req);
    return s ? { ...s, createdAt: NOW - 1000 } : null;
  } });
  const { handler: noOwner } = make({ owner: null });
  await assert.rejects(run(adminConformance(hostFor(bad.handler, noOwner))), /old_valid_row|expired_login|more than a day|expected 401, got 200/);
});

// What a second security read wrote against the second suite; every one of these passed it. They must fail now.
const cookieKind = (req: Request) => /(?:^|;\s*)admin=([a-z_]+)/.exec(req.headers.get("Cookie") ?? "")?.[1];

test("the suite fails a game whose router adds CORS for a foreign Origin, or that serves the data to a foreign page", async () => {
  const good = make();
  const { handler: noOwner } = make({ owner: null });
  const reflect: AdminHandler = {
    ...good.handler,
    async handle(req) {
      const res = await good.handler.handle(req);
      const origin = req.headers.get("Origin");
      if (!res || !origin) return res;
      const out = new Response(res.body, res);
      out.headers.set("Access-Control-Allow-Origin", origin);
      out.headers.set("Access-Control-Allow-Credentials", "true");
      return out;
    },
  };
  await assert.rejects(run(adminConformance(hostFor(reflect, noOwner))), /CORS/);
  // The handler's own refusal of a foreign page is what the suite needs: a wrapper that hides the foreign Origin from it gets the owner's data and fails.
  const hide: AdminHandler = {
    ...good.handler,
    async handle(req) {
      const headers = new Headers(req.headers);
      headers.delete("Origin");
      headers.delete("Sec-Fetch-Site");
      const text = req.method === "GET" || req.method === "HEAD" ? undefined : await req.text();
      return good.handler.handle(new Request(req.url, { method: req.method, headers, body: text === "" ? undefined : text }));
    },
  };
  await assert.rejects(run(adminConformance(hostFor(hide, noOwner))), /foreign page|another page|Origin/);
});

test("the suite fails a game whose session renews the creation time of a login each time it is read (a rolling session)", async () => {
  let reads = 0;
  const bad = make({ session: async (req) => {
    if (cookieKind(req) !== "old_valid_row") return readSession(req);
    reads++;
    return reads === 1 ? KINDS.old_valid_row : { ...KINDS.old_valid_row, createdAt: NOW - 1000 };
  } });
  const { handler: noOwner } = make({ owner: null });
  await assert.rejects(run(adminConformance(hostFor(bad.handler, noOwner))), /old_valid_row/);
});

test("the suite fails a game that ignores its own expiry, or that still reads a login that sign-out ended", async () => {
  const { handler: noOwner } = make({ owner: null });
  const ignoresExpiry = make({ session: async (req) => (cookieKind(req) === "expired_login" ? KINDS.owner : readSession(req)) });
  await assert.rejects(run(adminConformance(hostFor(ignoresExpiry.handler, noOwner))), /expired_login|expired/);
  const keepsSignedOut = make({ session: async (req) => (cookieKind(req) === "signed_out_login" ? KINDS.owner : readSession(req)) });
  await assert.rejects(run(adminConformance(hostFor(keepsSignedOut.handler, noOwner))), /signed_out_login|sign-out/);
});

test("the suite fails an unguarded legacy write under another spelling of a route (not listed in otherRoutes), and an old route that refuses with data", async () => {
  const good = make();
  const { handler: noOwner } = make({ owner: null });
  const legacy: AdminHandler = {
    ...good.handler,
    async handle(req) {
      if (req.method === "POST" && new URL(req.url).pathname === "/api/admin/game/") return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Cache-Control": "no-store" } });
      return good.handler.handle(req);
    },
  };
  await assert.rejects(run(adminConformance(hostFor(legacy, noOwner))), /game\/|expected 401, 403, 404 or 405/);
  const leaky: AdminHandler = {
    ...good.handler,
    async handle(req) {
      if (new URL(req.url).pathname === "/api/admin/orders") return new Response(JSON.stringify({ error: "no", rows: [{ player: "x", hash: "y" }] }), { status: 403, headers: { "Cache-Control": "no-store" } });
      return good.handler.handle(req);
    },
  };
  await assert.rejects(run(adminConformance(hostFor(leaky, noOwner, undefined, [{ method: "GET", path: "/api/admin/orders" }]))), /carry only error, reason and signedInAs/);
});

test("a read from another page is refused by the handler itself, as a write is: a foreign Origin, Origin null, Sec-Fetch-Site cross-site or same-site; the game's own page and a command-line tool are not", async () => {
  const { handler } = make();
  const get = (headers: Record<string, string>) => handler.handle(new Request(`${ORIGIN}/api/admin/summary`, { headers: { Cookie: "admin=owner", ...headers } }));
  for (const headers of [{ Origin: "https://evil.example" }, { Origin: "null" }, { Origin: `${ORIGIN}.evil.example` }, { Origin: "https://sibling.game.example" }, { "Sec-Fetch-Site": "cross-site" }, { "Sec-Fetch-Site": "same-site" }, { Origin: ORIGIN, "Sec-Fetch-Site": "cross-site" }]) {
    assert.equal((await get(headers))!.status, 403, JSON.stringify(headers));
  }
  for (const headers of [{}, { Origin: ORIGIN }, { "Sec-Fetch-Site": "same-origin" }, { "Sec-Fetch-Site": "none" }, { Origin: ORIGIN, "Sec-Fetch-Site": "same-origin" }]) {
    assert.equal((await get(headers))!.status, 200, JSON.stringify(headers));
  }
});

// ---- the routes ----

const call = (h: AdminHandler, path: string, init: { method?: string; kind?: string; origin?: string | null; body?: string } = {}) => {
  const headers = new Headers();
  headers.set("Cookie", `admin=${init.kind ?? "owner"}`);
  if (init.origin !== null && (init.method ?? "GET") === "POST") headers.set("Origin", init.origin ?? ORIGIN);
  return h.handle(new Request(ORIGIN + path, { method: init.method ?? "GET", headers, body: init.body }));
};

test("a request that is not under the base path is not the admin's: null, and the guard is not asked", async () => {
  let asked = 0;
  const { handler } = make({ session: async () => (asked++, null) });
  assert.equal(await handler.handle(new Request(`${ORIGIN}/api/orders`)), null);
  assert.equal(await handler.handle(new Request(`${ORIGIN}/api/administrators`)), null);
  assert.equal(await handler.handle(new Request(`${ORIGIN}/`)), null);
  assert.equal(asked, 0);
  // But the base itself and every spelling of it is the admin's.
  for (const p of ["/api/admin", "/api/admin/", "/API/ADMIN/summary", "/api//admin/summary", "/api/admin%2fsummary", "/api/%61dmin/summary"]) {
    const res = await handler.handle(new Request(ORIGIN + p));
    assert.ok(res, p);
    assert.equal(res.status, 401, p);
  }
});

test("GET game gives the defaults, and says that /admin has set nothing yet", async () => {
  const { handler } = make();
  const res = (await call(handler, "/api/admin/game"))!;
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { character: "nanoterra", signin: "exchange", friends: "nanoterra", emotes: "on", freePlay: "on", fromAdmin: { character: false, signin: false, friends: false, emotes: false, freePlay: false }, legal: DEFAULT_LEGAL });
});

test("a press is saved, read back, and writes only the setting rows", async () => {
  const { handler, store } = make();
  const res = (await call(handler, "/api/admin/game", { method: "POST", body: JSON.stringify({ signin: "none" }) }))!;
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { character: "nanoterra", signin: "none", friends: "nanoterra", emotes: "on", freePlay: "on", fromAdmin: { character: false, signin: true, friends: false, emotes: false, freePlay: false }, legal: DEFAULT_LEGAL });
  const res2 = (await call(handler, "/api/admin/game", { method: "POST", body: JSON.stringify({ character: "own", signin: "exchange" }) }))!;
  assert.deepEqual(await res2.json(), { character: "own", signin: "exchange", friends: "nanoterra", emotes: "on", freePlay: "on", fromAdmin: { character: true, signin: true, friends: false, emotes: false, freePlay: false }, legal: DEFAULT_LEGAL });
  assert.deepEqual([...store.rows.keys()].sort(), ["setting:character", "setting:signin"]);
  // The friends list is its own setting, with three words.
  for (const friends of ["own", "off", "nanoterra"] as const) {
    const res3 = (await call(handler, "/api/admin/game", { method: "POST", body: JSON.stringify({ friends }) }))!;
    assert.deepEqual(await res3.json(), { character: "own", signin: "exchange", friends, emotes: "on", freePlay: "on", fromAdmin: { character: true, signin: true, friends: true, emotes: false, freePlay: false }, legal: DEFAULT_LEGAL });
  }
  assert.deepEqual([...store.rows.keys()].sort(), ["setting:character", "setting:friends", "setting:signin"]);
  // "Allow Nanoterra emotes" is its own switch: on by default, "off" and "on" saved and read back.
  for (const emotes of ["off", "on"] as const) {
    const res4 = (await call(handler, "/api/admin/game", { method: "POST", body: JSON.stringify({ emotes }) }))!;
    assert.deepEqual(await res4.json(), { character: "own", signin: "exchange", friends: "nanoterra", emotes, freePlay: "on", fromAdmin: { character: true, signin: true, friends: true, emotes: true, freePlay: false }, legal: DEFAULT_LEGAL });
  }
  // "Free play" is its own switch: on by default, "off" and "on" saved and read back.
  for (const freePlay of ["off", "on"] as const) {
    const res5 = (await call(handler, "/api/admin/game", { method: "POST", body: JSON.stringify({ freePlay }) }))!;
    assert.deepEqual(await res5.json(), { character: "own", signin: "exchange", friends: "nanoterra", emotes: "on", freePlay, fromAdmin: { character: true, signin: true, friends: true, emotes: true, freePlay: true }, legal: DEFAULT_LEGAL });
  }
  assert.deepEqual([...store.rows.keys()].sort(), ["setting:character", "setting:emotes", "setting:freePlay", "setting:friends", "setting:signin"]);
  assert.equal(store.orders.length, 0);
  assert.equal(store.owned.length, 0);
});

test("a bad press is refused with its reason and saves nothing", async () => {
  const { handler, store } = make();
  for (const body of ['{"signin":"ticket"}', '{"character":"robot"}', '{"friends":"on"}', '{"friends":true}', '{"emotes":true}', '{"emotes":"nanoterra"}', '{"emotes":"on","x":1}', '{"freePlay":false}', '{"freePlay":"paid"}', '{"freePlay":false}', '{"freePlay":"paid"}', '{"price":1}', "{}", "[]", "null", "not json", '{"signin":"none","extra":1}']) {
    const res = (await call(handler, "/api/admin/game", { method: "POST", body }))!;
    assert.equal(res.status, 400, body);
  }
  assert.equal(store.writes, 0);
  const big = (await call(handler, "/api/admin/game", { method: "POST", body: JSON.stringify({ signin: "none", pad: "x".repeat(ADMIN_LIMITS.gameBodyMax) }) }))!;
  assert.equal(big.status, 413);
  assert.equal(store.writes, 0);
});

test("the Legal card: its defaults, each press saved and read back (in GameState.legal and loadLegal), the confirmation kept once, and only the setting rows written", async () => {
  const { handler, store } = make();
  const legal = async () => (await (await call(handler, "/api/admin/game"))!.json()).legal;
  assert.deepEqual(await legal(), { adultsOnly: true, sellLives: false, refundDays: 14, refundWords: "Not used? Ask for your money back within {days} days. Write to the game's owner.", lawsConfirmedAt: null });
  const press = async (body: unknown) => (await call(handler, "/api/admin/game", { method: "POST", body: JSON.stringify(body) }))!;
  assert.equal((await press({ adultsOnly: "off", sellLives: "on" })).status, 200);
  assert.equal((await press({ refundDays: 30, refundWords: "Ask me within {days} days." })).status, 200);
  assert.deepEqual(await legal(), { adultsOnly: false, sellLives: true, refundDays: 30, refundWords: "Ask me within {days} days.", lawsConfirmedAt: null });
  assert.equal(refundText(await legal()), "Ask me within 30 days.");
  const confirmed = await (await press({ confirmLaws: true })).json();
  assert.equal(confirmed.legal.lawsConfirmedAt, NOW);
  assert.deepEqual(await loadLegal(store), confirmed.legal);
  // A second confirmation keeps the first time (and writes nothing).
  const writes = store.writes;
  assert.equal((await press({ confirmLaws: true })).status, 200);
  assert.equal(store.writes, writes);
  assert.equal((await legal()).lawsConfirmedAt, NOW);
  assert.deepEqual([...store.rows.keys()].sort(), ["setting:adultsOnly", "setting:lawsConfirmedAt", "setting:refundDays", "setting:refundWords", "setting:sellLives"]);
  // The Game card's settings are untouched by the Legal card's.
  assert.deepEqual((await (await call(handler, "/api/admin/game"))!.json()).fromAdmin, { character: false, signin: false, friends: false, emotes: false, freePlay: false });
  // Bad Legal presses: refused with the reason, nothing saved.
  for (const body of [{ adultsOnly: true }, { sellLives: "yes" }, { refundDays: -1 }, { refundDays: 366 }, { refundDays: 1.5 }, { refundDays: "14" }, { refundWords: "" }, { refundWords: " padded " }, { refundWords: "<b>bold</b>" }, { refundWords: "two\nlines" }, { refundWords: "x".repeat(281) }, { confirmLaws: false }, { confirmLaws: "yes" }, { lawsConfirmedAt: 5 }]) {
    const res = await press(body);
    assert.equal(res.status, 400, JSON.stringify(body));
  }
  assert.equal(store.writes, writes);
  // A stored value that is not a known one reads as the default.
  store.rows.set("setting:refundDays", "999");
  store.rows.set("setting:refundWords", "<script>");
  store.rows.set("setting:adultsOnly", "maybe");
  store.rows.set("setting:lawsConfirmedAt", "soon");
  assert.deepEqual(await loadLegal(store), { ...DEFAULT_LEGAL, sellLives: true });
  assert.deepEqual(await loadLegal({ readSettings: async () => { throw new Error("down"); } }), DEFAULT_LEGAL, "a fault in the store gives the careful defaults");
});

test("a body with no length cannot be read past the limit", async () => {
  const { handler, store } = make();
  let sent = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      sent += 1024;
      controller.enqueue(new Uint8Array(1024).fill(32));
      if (sent > 10_000_000) controller.close();
    },
  });
  const headers = new Headers({ Cookie: "admin=owner", Origin: ORIGIN });
  const res = (await handler.handle(new Request(`${ORIGIN}/api/admin/game`, { method: "POST", headers, body: stream, duplex: "half" } as RequestInit)))!;
  assert.equal(res.status, 413);
  assert.ok(sent < 100_000, `read ${sent} bytes`);
  assert.equal(store.writes, 0);
});

test("a cross-site POST saves nothing", async () => {
  const { handler, store } = make();
  for (const origin of ["https://evil.example", "null", ORIGIN + ".evil.example", "http://game.example"]) {
    const res = (await call(handler, "/api/admin/game", { method: "POST", origin, body: JSON.stringify({ signin: "none" }) }))!;
    assert.equal(res.status, 403, origin);
  }
  assert.equal(store.writes, 0);
});

test("the limit: 30 presses a minute, then 429, and nothing more is saved", async () => {
  const { handler, store } = make();
  for (let i = 0; i < ADMIN_LIMITS.game.limit; i++) assert.equal((await call(handler, "/api/admin/game", { method: "POST", body: JSON.stringify({ signin: i % 2 ? "exchange" : "none" }) }))!.status, 200);
  const before = store.writes;
  assert.equal((await call(handler, "/api/admin/game", { method: "POST", body: JSON.stringify({ signin: "none" }) }))!.status, 429);
  assert.equal(store.writes, before);
});

test("the summary has the status, the numbers, and names for the looks", async () => {
  const { handler, store } = make({
    status: () => ({ address: OWNER, testMode: true, turnstile: false, nodes: ["a"], repo: "me/game", warnings: ["Test mode is on."] }),
    lookName: (id) => ({ "mint-cap": "Mint Cap" })[id],
  });
  store.orders.push(
    { id: "1", player: OTHER, lookId: "mint-cap", usd: "0.25", amountRaw: RAW_02, status: "paid", createdAt: NOW - 100, expiresAt: NOW + 100, paidAt: NOW - 50, payer: OTHER, hash: "H" },
    { id: "2", player: OTHER, lookId: "gone", usd: "0.05", amountRaw: RAW_04, status: "open", createdAt: NOW - 1000, expiresAt: NOW - 10, paidAt: null, payer: null, hash: null },
  );
  store.owned.push({ player: OTHER, lookId: "mint-cap", at: NOW - 40 });
  const s = await (await call(handler, "/api/admin/summary"))!.json();
  assert.equal(s.address, OWNER);
  assert.deepEqual(s.warnings, ["Test mode is on."]);
  assert.deepEqual(s.counts, { open: 0, paid: 1, expired: 1, paid_late: 0 });
  assert.equal(s.totals.paid.usd, "0.25");
  assert.equal(s.orders[0].look, "Mint Cap");
  assert.equal(s.orders[1].look, "gone");
  assert.deepEqual(s.players, [{ player: OTHER, looks: [{ id: "mint-cap", name: "Mint Cap", at: NOW - 40 }] }]);
});

test("the summary with plays: every play of plays.json with its name and numbers (zeros when none sold), play orders named and marked, the ready credits, what to send back", async () => {
  const DAY = 86_400_000;
  const PLAYS = [
    { id: "extra-round", name: "Extra round", priceUsd: 0.05, use: "round" },
    { id: "level-2", name: "Level 2", priceUsd: 0.1, use: "level", useWithinDays: 7 },
    { id: "extra-life", name: "Extra life", priceUsd: 0.02, use: "life" },
  ];
  const { handler, store } = make({ plays: PLAYS, lookName: (id) => ({ "mint-cap": "Mint Cap" })[id] });
  const row = (id: string, lookId: string, over: Record<string, unknown> = {}) => ({ id, player: OTHER, lookId, kind: "play", usd: "0.05", amountRaw: RAW_04, status: "paid", createdAt: NOW - 100, expiresAt: NOW + 100, paidAt: NOW - 50, payer: OTHER, hash: `H${id}`, ...over });
  store.orders.push(row("a", "extra-round"), row("b", "level-2"), row("c", "gone-play"), { ...row("d", "mint-cap"), kind: undefined } as never, row("e", "gone-play", { paidAt: NOW - 40 }));
  store.credits.push(
    { orderId: "a", player: OTHER, playId: "extra-round", grantedAt: NOW - DAY, expiresAt: NOW + 29 * DAY, usedAt: null },
    { orderId: "b", player: OTHER, playId: "level-2", grantedAt: NOW - 8 * DAY, expiresAt: NOW - DAY, usedAt: null },
    { orderId: "c", player: OTHER, playId: "gone-play", grantedAt: NOW - DAY, expiresAt: NOW + 29 * DAY, usedAt: NOW },
    { orderId: "e", player: OTHER, playId: "gone-play", grantedAt: NOW - DAY, expiresAt: NOW + 29 * DAY, usedAt: null },
  );
  const s = await (await call(handler, "/api/admin/summary"))!.json();
  assert.deepEqual(s.plays, [
    { playId: "extra-round", sold: 1, used: 0, ready: 1, late: 0, notUsedInTime: 0, name: "Extra round" },
    { playId: "level-2", sold: 1, used: 0, ready: 0, late: 0, notUsedInTime: 1, name: "Level 2" },
    { playId: "extra-life", sold: 0, used: 0, ready: 0, late: 0, notUsedInTime: 0, name: "Extra life" },
    { playId: "gone-play", sold: 2, used: 1, ready: 0, late: 0, notUsedInTime: 1, name: "gone-play" },
  ]);
  assert.deepEqual(s.orders.map((o: { id: string; look: string; kind?: string }) => [o.id, o.look, o.kind ?? "look"]).sort(), [["a", "Extra round", "play"], ["b", "Level 2", "play"], ["c", "gone-play", "play"], ["d", "Mint Cap", "look"], ["e", "gone-play", "play"]]);
  assert.deepEqual(s.players, [{ player: OTHER, looks: [], ready: [{ id: "extra-round", name: "Extra round", ready: 1 }] }]);
  assert.deepEqual(
    s.sendBack.map((x: { orderId: string; name: string; why: string; payer: string }) => [x.orderId, x.name, x.why, x.payer]),
    [["b", "Level 2", "not_used_in_time", OTHER], ["e", "gone-play", "no_play", OTHER]],
    "each credit's own end is used; an unused credit of a play that left plays.json cannot be used: it goes back",
  );
  assert.deepEqual(s.totals.sendBack, { count: 2, xno: "0.08", usd: "0.10" });
  // A game with no plays: no play rows, and "To send back" is the late payments.
  const none = await (await call(make().handler, "/api/admin/summary"))!.json();
  assert.deepEqual([none.plays, none.sendBack, none.totals.sendBack], [[], [], none.totals.paidLate]);
  assert.throws(() => make({ plays: [{ id: "x", name: "X", priceUsd: 0.05, use: "round", prize: 1 }] }), /nothing else/);
});

test("the status hook gets the store's numbers, so a warning can depend on them", async () => {
  let seen: unknown = null;
  const { handler, store } = make({
    status: (_now, summary) => {
      seen = summary.counts;
      return { address: OWNER, testMode: false, warnings: summary.counts.paid_late ? [`${summary.counts.paid_late} payment came late.`] : [] };
    },
  });
  store.orders.push({ id: "L", player: OTHER, lookId: "x", usd: "0.05", amountRaw: RAW_04, status: "paid_late", createdAt: NOW - 5, expiresAt: NOW - 1, paidAt: NOW, payer: OTHER, hash: "HL" });
  const s = await (await call(handler, "/api/admin/summary"))!.json();
  assert.deepEqual(s.warnings, ["1 payment came late."]);
  assert.deepEqual(seen, { open: 0, paid: 0, expired: 0, paid_late: 1 });
});

test("the payment check route exists only when the game gives one, and answers with the scan and the summary", async () => {
  const { handler } = make();
  const res = (await call(handler, "/api/admin/check", { method: "POST", body: "{}" }))!;
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.scan.scanned, true);
  assert.ok(body.summary.counts);
  const none = make({ check: undefined });
  assert.equal(none.handler.routes.some((r) => r.path.endsWith("/check")), false);
  assert.equal((await call(none.handler, "/api/admin/check", { method: "POST", body: "{}" }))!.status, 404);
});

test("a fault in the store gives a plain 500 that does not show the fault, and tells onError", async () => {
  const seen: unknown[] = [];
  const store: AdminStore = {
    async readSettings() {
      throw new Error("SQLITE_SECRET_DETAIL password=hunter2");
    },
    async saveSettings() {
      throw new Error("SQLITE_SECRET_DETAIL");
    },
    async summary() {
      throw new Error("SQLITE_SECRET_DETAIL");
    },
  };
  const { handler } = make({ store, onError: (e) => seen.push(e) });
  for (const [path, method, body] of [["/api/admin/game", "GET"], ["/api/admin/summary", "GET"], ["/api/admin/game", "POST", '{"signin":"none"}']] as const) {
    const res = (await call(handler, path, { method, body }))!;
    assert.equal(res.status, 500);
    const text = await res.text();
    assert.ok(!/SQLITE|hunter2/.test(text), text);
  }
  assert.equal(seen.length, 3);
});

test("a fault in the session code lets nobody in (503), not even the owner", async () => {
  const { handler } = make({ session: async () => { throw new Error("db down"); } });
  for (const p of ["/api/admin/summary", "/api/admin/game", "/api/admin/nothing"]) assert.equal((await call(handler, p))!.status, 503, p);
});

test("a session that is the owner's but too old, with a shorter limit set by the host, is refused", async () => {
  const young = make({ maxAgeMs: 500 });
  assert.equal((await call(young.handler, "/api/admin/summary"))!.status, 401);
  const ok = make({ maxAgeMs: 5000 });
  assert.equal((await call(ok.handler, "/api/admin/summary"))!.status, 200);
});

test("the base path must be a path", () => {
  for (const basePath of ["", "admin", "/", "/api/admin/"]) assert.throws(() => make({ basePath }), /basePath/);
  const other = make({ basePath: "/_admin" });
  assert.deepEqual(other.handler.routes.map((r) => `${r.method} ${r.path}`), ["GET /_admin/summary", "GET /_admin/game", "POST /_admin/game", "POST /_admin/check", "POST /_admin/unmatched", "POST /_admin/sendback"]);
});

test("loadGameSettings: the stored words, the defaults for a missing or odd word, and the defaults when the store fails", async () => {
  const store = createMemoryStore();
  assert.deepEqual(await loadGameSettings(store, DEFAULTS), { character: "nanoterra", signin: "exchange", friends: "nanoterra", emotes: "on", freePlay: "on", fromAdmin: { character: false, signin: false, friends: false, emotes: false, freePlay: false }, legal: DEFAULT_LEGAL, maintenance: STORE_OFF });
  store.rows.set("setting:character", "own");
  store.rows.set("setting:signin", "ticket"); // not a word a press can set: ignored
  assert.deepEqual(await loadGameSettings(store, DEFAULTS), { character: "own", signin: "exchange", friends: "nanoterra", emotes: "on", freePlay: "on", fromAdmin: { character: true, signin: false, friends: false, emotes: false, freePlay: false }, legal: DEFAULT_LEGAL, maintenance: STORE_OFF });
  const broken = { readSettings: async () => { throw new Error("down"); } };
  assert.deepEqual(await loadGameSettings(broken, { character: "own", signin: "none" }), { character: "own", signin: "none", friends: "nanoterra", emotes: "on", freePlay: "on", fromAdmin: { character: false, signin: false, friends: false, emotes: false, freePlay: false }, legal: DEFAULT_LEGAL, maintenance: STORE_OFF });
  // The game's own word for the friends list is its default; a stored word wins; an odd stored word is ignored.
  assert.equal((await loadGameSettings(createMemoryStore(), { ...DEFAULTS, friends: "off" })).friends, "off");
  store.rows.set("setting:friends", "own");
  assert.equal((await loadGameSettings(store, { ...DEFAULTS, friends: "off" })).friends, "own");
  store.rows.set("setting:friends", "everyone");
  assert.deepEqual((await loadGameSettings(store, DEFAULTS)).fromAdmin, { character: true, signin: false, friends: false, emotes: false, freePlay: false });
  // The emotes: on unless the game's own word or /admin says off; an odd stored word is ignored.
  assert.equal((await loadGameSettings(createMemoryStore(), { ...DEFAULTS, emotes: "off" })).emotes, "off");
  store.rows.set("setting:emotes", "off");
  assert.equal((await loadGameSettings(store, DEFAULTS)).emotes, "off");
  store.rows.set("setting:emotes", "maybe");
  assert.equal((await loadGameSettings(store, DEFAULTS)).emotes, "on");
  assert.equal((await loadGameSettings(store, DEFAULTS)).fromAdmin.emotes, false);
  // Free play: on unless the game's own word or /admin says off; an odd stored word is ignored. The listing's word follows it.
  assert.equal((await loadGameSettings(createMemoryStore(), { ...DEFAULTS, freePlay: "off" })).freePlay, "off");
  store.rows.set("setting:freePlay", "off");
  assert.equal(freePlayOn(await loadGameSettings(store, DEFAULTS)), false);
  store.rows.set("setting:freePlay", "free");
  assert.equal(freePlayOn(await loadGameSettings(store, DEFAULTS)), true);
  assert.equal((await loadGameSettings(store, DEFAULTS)).fromAdmin.freePlay, false);
});

// ---- what the security read found ----

test("odd spellings of the base are the admin's, so the guard answers them (a bad percent code, backslashes, many levels of encoding); a path that only looks alike is not", async () => {
  let asked = 0;
  const { handler } = make({ session: async () => (asked++, null) });
  const mine = ["/api/%61dmin/summary%ZZ", "/api/%5c%5cadmin/summary", "/api/%5Cadmin/summary", "/api/admin%2f..%2fsummary", `/api/%${"25".repeat(10)}61dmin/summary`, "/API/ADMIN", "/api//admin//summary", "/api/ad%6din/x"];
  for (const p of mine) {
    const res = await handler.handle(new Request(ORIGIN + p));
    assert.ok(res, p);
    assert.equal(res.status, 401, p);
  }
  assert.equal(asked, mine.length);
  for (const p of ["/api/administrators", "/api/adminx/summary", "/api/ad", "/admin", "/api/orders/admin", "/", "/api/%25%25admin/summary"]) assert.equal(await handler.handle(new Request(ORIGIN + p)), null, p);
});

test("a fault in the game's now() or onError() never reaches the visitor as a raw error, and never lets anyone in", async () => {
  const boom = (word: string) => () => {
    throw new Error(word);
  };
  const a = make({ now: boom("SECRET7") });
  const res = (await call(a.handler, "/api/admin/summary"))!;
  assert.equal(res.status, 500);
  assert.ok(!(await res.text()).includes("SECRET7"));
  const b = make({ onError: boom("SECRET8"), store: { readSettings: boom("db"), saveSettings: boom("db"), summary: boom("db") } as unknown as AdminStore });
  const r2 = (await call(b.handler, "/api/admin/summary"))!;
  assert.equal(r2.status, 500);
  assert.ok(!(await r2.text()).includes("SECRET8"));
  const c = make({ onError: boom("SECRET9"), session: async () => { throw new Error("session down"); } });
  const r3 = (await call(c.handler, "/api/admin/summary"))!;
  assert.equal(r3.status, 503);
  assert.ok(!(await r3.text()).includes("SECRET9"));
});

test("the default limiter is not shared by two games in one process: another owner's presses do not use up this one's", async () => {
  const sessionFor = async (req: Request) => readSession(req);
  const a = createAdminHandler({ store: createMemoryStore(), defaults: DEFAULTS, owner: OWNER, session: sessionFor, now: () => NOW });
  const b = createAdminHandler({ store: createMemoryStore(), defaults: DEFAULTS, owner: OTHER, session: sessionFor, now: () => NOW });
  const press = (h: AdminHandler, kind: string) => h.handle(new Request(`${ORIGIN}/api/admin/game`, { method: "POST", headers: { Cookie: `admin=${kind}`, Origin: ORIGIN }, body: JSON.stringify({ signin: "none" }) }));
  for (let i = 0; i < ADMIN_LIMITS.game.limit; i++) assert.equal((await press(a, "owner"))!.status, 200);
  assert.equal((await press(a, "owner"))!.status, 429, "game A is at its limit");
  assert.equal((await press(b, "other_wallet"))!.status, 200, "game B's first press is not refused because of game A");
});

// ---- the sign-in list and "sign out everywhere" ----

const ago = (ms: number) => NOW - ms;

test("with a store that lists sign-ins, the summary lists the last 10, newest first, with only the time, the country and the browser; nothing more", async () => {
  const store = createMemoryStore({ logins: true });
  for (let i = 0; i < 14; i++) store.logins.push({ at: ago(i * 60_000), country: i === 3 ? "usa" : i === 4 ? null : "US", browser: "Firefox on Linux", address: OWNER, ip: "203.0.113.9", userAgent: "Mozilla/5.0 (X11; Linux x86_64) very long text" });
  const { handler } = make({ store });
  const s = await (await call(handler, "/api/admin/summary"))!.json();
  assert.equal(s.logins.length, 10);
  assert.deepEqual(s.logins.map((l: { at: number }) => l.at), Array.from({ length: 10 }, (_, i) => ago(i * 60_000)));
  for (const l of s.logins) assert.deepEqual(Object.keys(l).sort(), ["at", "browser", "country"]);
  assert.equal(s.logins[3].country, null, 'a country that is not two capital letters ("usa") is not shown');
  assert.equal(s.logins[4].country, null);
  assert.equal(s.logins[0].country, "US");
  assert.ok(!JSON.stringify(s).includes("203.0.113.9") && !JSON.stringify(s).includes("Mozilla"), "no address and no browser text go out, even if the store gave them");
  assert.equal(s.canSignOutEverywhere, true);
});

test("a store that does not list sign-ins gives a summary with no list and no sign-out route", async () => {
  const { handler } = make();
  const s = await (await call(handler, "/api/admin/summary"))!.json();
  assert.equal(s.logins, undefined);
  assert.equal(s.canSignOutEverywhere, undefined);
  assert.equal(handler.routes.some((r) => r.path.endsWith("/signout-all")), false);
  assert.equal((await call(handler, "/api/admin/signout-all", { method: "POST", body: "{}" }))!.status, 404);
});

test("sign out everywhere: the owner ends every admin session and no player session; a visitor and another site cannot; it is limited", async () => {
  const store = createMemoryStore({ logins: true });
  store.adminSessions = 4;
  store.playSessions = 9;
  const { handler } = make({ store });
  assert.ok(handler.routes.some((r) => r.method === "POST" && r.path === "/api/admin/signout-all"));
  // Not from another site; not as a visitor.
  assert.equal((await call(handler, "/api/admin/signout-all", { method: "POST", origin: "https://evil.example", body: "{}" }))!.status, 403);
  assert.equal((await call(handler, "/api/admin/signout-all", { method: "POST", kind: "other_wallet", body: "{}" }))!.status, 403);
  assert.equal((await call(handler, "/api/admin/signout-all", { method: "POST", kind: "nobody", body: "{}" }))!.status, 401);
  assert.equal(store.adminSessions, 4, "nothing was deleted by a refused call");
  assert.equal((await call(handler, "/api/admin/signout-all", { method: "GET" }))!.status, 405);
  const res = (await call(handler, "/api/admin/signout-all", { method: "POST", body: "{}" }))!;
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, signedOut: 4 });
  assert.equal(store.adminSessions, 0);
  assert.equal(store.playSessions, 9, "the players' sessions stay");
  // 5 a minute.
  for (let i = 0; i < ADMIN_LIMITS.signOutAll.limit - 1; i++) assert.equal((await call(handler, "/api/admin/signout-all", { method: "POST", body: "{}" }))!.status, 200);
  assert.equal((await call(handler, "/api/admin/signout-all", { method: "POST", body: "{}" }))!.status, 429);
});

test("a fault in signOutEverywhere gives the fixed 500 and no detail", async () => {
  const store = createMemoryStore({ logins: true });
  store.signOutEverywhere = async () => {
    throw new Error("SECRET_SQL_DETAIL");
  };
  const { handler } = make({ store });
  const res = (await call(handler, "/api/admin/signout-all", { method: "POST", body: "{}" }))!;
  assert.equal(res.status, 500);
  assert.ok(!(await res.text()).includes("SECRET_SQL_DETAIL"));
});

test("the conformance suite passes on a handler whose store lists sign-ins, and walks the new route too", async () => {
  const store = storeWithSignOut();
  const { handler } = make({ store });
  const { handler: noOwner } = make({ owner: null, store });
  const host = hostFor(handler, noOwner, undefined, [{ method: "GET", path: "/api/admin/orders" }]);
  assert.ok(host.routes.some((r) => r.path.endsWith("/signout-all")));
  for (const c of adminConformance(host)) await c.run().catch((e: Error) => assert.fail(`${c.name}: ${e.message}`));
});

// ---- what the third security read wrote against the third suite: four wirings that pass it and leak ----

const wholeSuite = async (handler: AdminHandler, over: { otherRoutes?: { method: string; path: string }[] } = {}) => {
  const { handler: noOwner } = make({ owner: null });
  await run(adminConformance(hostFor(handler, noOwner, undefined, over.otherRoutes ?? [])));
};

test("the suite fails a game that caches 200 answers by URL in its own cache (a visitor with no cookie gets the owner's data), though it still says no-store", async () => {
  const cacheStore = storeWithSignOut();
  const good = make({ store: cacheStore });
  const cache = new Map<string, string>();
  const cached: AdminHandler = {
    ...good.handler,
    async handle(req) {
      const key = req.method === "GET" ? req.url : "";
      if (key && cache.has(key)) return new Response(cache.get(key), { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
      const res = await good.handler.handle(req);
      if (key && res && res.status === 200) cache.set(key, await res.clone().text());
      return res;
    },
  };
  await assert.rejects(wholeSuite(cached), /right after the owner was served/);
});

test("the suite fails a game that keeps the sessions it has read in memory: a login that the game ended, or that Sign out everywhere ended, still opens the admin", async () => {
  const sessionCache = new Map<string, AdminSession | null>();
  const bad = make({
    store: storeWithSignOut(),
    session: async (req) => {
      const key = req.headers.get("Cookie") ?? "";
      if (sessionCache.has(key)) return sessionCache.get(key)!;
      const s = await readSession(req);
      sessionCache.set(key, s);
      return s;
    },
  });
  await assert.rejects(wholeSuite(bad.handler), /game ended it|signed out everywhere|keep sessions in a cache/);
  // Only the first is caught by the host's endLogin; take it away and Sign out everywhere alone must catch it.
  const { handler: noOwner } = make({ owner: null });
  const noEnd = hostFor(bad.handler, noOwner);
  delete (noEnd as { endLogin?: unknown }).endLogin;
  sessionCache.clear();
  await assert.rejects(run(adminConformance(noEnd)), /signed out everywhere|keep sessions in a cache/);
});

test("the suite fails a game that also accepts a player's token as a Bearer header, or in the query (a player token from a game signature opens the admin)", async () => {
  const bearer = make({ session: async (req) => (req.headers.get("Authorization") === "Bearer game_login" ? KINDS.owner : readSession(req)) });
  await assert.rejects(wholeSuite(bearer.handler), /token in bearer/);
  const query = make({ session: async (req) => (new URL(req.url).searchParams.get("t") === "game_login" ? KINDS.owner : readSession(req)) });
  await assert.rejects(wholeSuite(query.handler), /token in query/);
  const header = make({ session: async (req) => (req.headers.get("X-Auth-Token") === "game_login" ? KINDS.owner : readSession(req)) });
  await assert.rejects(wholeSuite(header.handler), /token in header/);
});

test("a game whose router allows one partner origin for CORS does not leak: the handler itself refuses a read from that origin, so the suite still passes and the data is not served", async () => {
  const good = make({ store: storeWithSignOut() });
  const PARTNER = "https://nano133.com";
  const partner: AdminHandler = {
    ...good.handler,
    async handle(req) {
      const res = await good.handler.handle(req);
      if (!res || req.headers.get("Origin") !== PARTNER) return res;
      const out = new Response(res.body, res);
      out.headers.set("Access-Control-Allow-Origin", PARTNER);
      out.headers.set("Access-Control-Allow-Credentials", "true");
      return out;
    },
  };
  await wholeSuite(partner);
  // The partner's page reads with the owner's cookie (a sibling or a logged-in owner on that page): the handler refuses a read that is not from the game's own page.
  const read = (await partner.handle(new Request(`${ORIGIN}/api/admin/summary`, { headers: { Cookie: "admin=owner.9999", Origin: PARTNER } })))!;
  assert.equal(read.status, 403);
  assert.ok(!(await read.text()).includes("orders"));
});

// ---- the sign-in chain contract ----

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * A tiny game sign-in chain with the starter's scheme (the admin's starter hash has a prefix). `variant` is how it is wrong, or "good". The fourth security read invented most of these wrong chains and
 * ran them against the first version of the contract: each must fail now.
 */
type Variant = "good" | "scopeless" | "prefix-only" | "pending-kept" | "no-binding" | "cross-gives-stored" | "sign-dies" | "late-scope" | "late-scope-30" | "signed-only" | "redeliver-other";
function fakeChain(variant: Variant) {
  type Row = { scope: "game" | "admin"; starterHash: string; signed: boolean; delivered: boolean; at: number };
  const requests = new Map<string, Row>();
  let clock = 0;
  let signs = 0;
  const scopeless = variant === "scopeless" || variant === "late-scope" || variant === "late-scope-30";
  const keyOf = (value: string, scope: "game" | "admin") => (scopeless ? sha(value) : scope === "admin" ? sha(`admin:${value}`) : sha(value));
  type Handle = { id: string; starter: string; scope: "game" | "admin" };
  const host: SigninHost = {
    async start(scope) {
      const starter = randomBytes(32).toString("hex");
      const id = randomBytes(8).toString("hex");
      requests.set(id, { scope, starterHash: keyOf(starter, scope), signed: false, delivered: false, at: clock });
      return { id, starter, scope } satisfies Handle;
    },
    async sign(h) {
      // "sign-dies": the signature stops landing after the second call, and says nothing.
      if (variant === "sign-dies" && ++signs > 2) return;
      requests.get((h as Handle).id)!.signed = true;
    },
    async finish(h, as, credentials) {
      const { id, starter, scope: started } = h as Handle;
      const row = requests.get(id)!;
      const presented = credentials === "own" ? starter : credentials === "other" ? "" : started === "admin" ? `admin:${starter}` : starter;
      // "redeliver-other": a request that was collected gives a login again to another browser of the same scope.
      if (variant === "redeliver-other" && row.signed && row.delivered && credentials === "other" && row.scope === as) return { admin: as === "admin", game: as === "game" };
      if (!row.signed || row.delivered) return { admin: false, game: false };
      if (variant === "cross-gives-stored" && row.scope !== as) {
        // a cross-scope ask gets a login in the STORED scope, whoever asks
        row.delivered = true;
        return { admin: row.scope === "admin", game: row.scope === "game" };
      }
      // "late-scope": the scope is checked only while the request is fresh (a minute); "late-scope-30": only inside 30 minutes (the ten-minute ask passes, the 55-minute ask does not).
      const fresh = clock - row.at < (variant === "late-scope-30" ? 30 * 60_000 : 60_000);
      const scopeOk =
        variant === "good" || variant === "pending-kept" || variant === "no-binding" || variant === "sign-dies" || variant === "signed-only" || variant === "redeliver-other"
          ? row.scope === as
          : variant === "late-scope" || variant === "late-scope-30"
            ? !fresh || row.scope === as
            : true;
      if (!scopeOk) return { admin: false, game: false };
      const bound = variant === "no-binding" ? true : !!presented && keyOf(presented, as) === row.starterHash;
      if (!bound) return { admin: false, game: false };
      row.delivered = true;
      return { admin: as === "admin", game: as === "game" };
    },
    async signOutEverywhere() {
      if (variant === "pending-kept") return; // the sessions go, but a request that is signed and not delivered stays alive
      for (const row of requests.values()) if (row.scope === "admin" && (variant !== "signed-only" || row.signed)) row.delivered = true;
    },
    async advance(ms) {
      clock += ms;
    },
  };
  return host;
}

test("the sign-in chain contract passes a chain that keeps a request to its own scope and its own browser, holds after the admin window, and ends pending admin requests on Sign out everywhere", async () => {
  for (const c of adminSigninConformance(fakeChain("good"), { signOutEverywhere: true, advance: true })) await c.run().catch((e: Error) => assert.fail(`${c.name}: ${e.message}`));
});

test("the sign-in chain contract fails each wrong chain: no scope, a retyped value that crosses, no binding to the browser, a cross-scope ask that gets the stored scope, a signature that stops landing, a scope checked only while fresh, and a Sign out everywhere that leaves pending requests", async () => {
  const wrong: [Variant, RegExp][] = [
    ["scopeless", /made a login|made an admin login|made a game login/],
    ["prefix-only", /retyped|made a login/],
    ["no-binding", /ANOTHER browser/],
    ["cross-gives-stored", /made a login/],
    ["sign-dies", /no longer signed in its own browser|never landed|landed/],
    ["late-scope", /minutes later/],
    ["late-scope-30", /55 minutes later/],
    ["redeliver-other", /already collected/],
    ["pending-kept", /Sign out everywhere/],
    ["signed-only", /waiting at Sign out everywhere|waiting/],
  ];
  for (const [variant, why] of wrong) await assert.rejects(run(adminSigninConformance(fakeChain(variant), { signOutEverywhere: true, advance: true })), why, variant);
});

test("a host with no signOutEverywhere fails the contract when the contract is told that the admin has it, and passes when it is not", async () => {
  const good = fakeChain("good");
  const without: SigninHost = { start: good.start, sign: good.sign, finish: good.finish, advance: good.advance };
  await assert.rejects(run(adminSigninConformance(without, { signOutEverywhere: true })), /no signOutEverywhere/);
  await run(adminSigninConformance(without));
  const still: SigninHost = { start: good.start, sign: good.sign, finish: good.finish, signOutEverywhere: good.signOutEverywhere };
  await assert.rejects(run(adminSigninConformance(still, { advance: true })), /no advance/);
  await run(adminSigninConformance(still, { signOutEverywhere: true }));
});

test("the list shows a browser name only when it is words: a raw browser text, an address or odd bytes from a store are shown as Unknown browser", async () => {
  const store = createMemoryStore({ logins: true });
  const raw = ["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36", "203.0.113.9", "<script>alert(1)</script>", "Chrome 120", "", "x".repeat(41), "\u0000Chrome", "Chrome on macOS", "Samsung Internet on Android"];
  raw.forEach((browser, i) => store.logins.push({ at: ago(i * 1000), country: "US", browser }));
  const { handler } = make({ store });
  const s = await (await call(handler, "/api/admin/summary"))!.json();
  assert.deepEqual(s.logins.map((l: { browser: string }) => l.browser), ["Unknown browser", "Unknown browser", "Unknown browser", "Unknown browser", "Unknown browser", "Unknown browser", "Unknown browser", "Chrome on macOS", "Samsung Internet on Android"]);
});

// ---- "I sent it" (0.21.0): POST sendback, the marks, and "To send back" that counts only what did not go back ----

/** A store with a late payment (0.2 XNO, $0.25), a paid round to send back (0.04 XNO, $0.05; its credit ended unused) and a plain sale. */
function sendBackGame(over: Partial<Parameters<typeof createAdminHandler>[0]> = {}) {
  const DAY = 86_400_000;
  const made = make({ plays: [{ id: "extra-round", name: "Extra round", priceUsd: 0.05, use: "round" }], lookName: (id) => ({ "mint-cap": "Mint Cap" })[id], ...over });
  made.store.orders.push(
    { id: "late1", player: OTHER, lookId: "mint-cap", usd: "0.25", amountRaw: RAW_02, status: "paid_late", createdAt: NOW - 9000, expiresAt: NOW - 8000, paidAt: NOW - 7000, payer: OTHER, hash: "HL" },
    { id: "play1", player: OTHER, lookId: "extra-round", kind: "play", usd: "0.05", amountRaw: RAW_04, status: "paid", createdAt: NOW - 40 * DAY, expiresAt: NOW - 40 * DAY + 900_000, paidAt: NOW - 40 * DAY + 1000, payer: OTHER, hash: "HP" },
    { id: "sale1", player: OTHER, lookId: "mint-cap", usd: "0.25", amountRaw: RAW_04, status: "paid", createdAt: NOW - 500, expiresAt: NOW + 500, paidAt: NOW - 400, payer: OTHER, hash: "HS" },
  );
  made.store.credits.push({ orderId: "play1", player: OTHER, playId: "extra-round", grantedAt: NOW - 40 * DAY, expiresAt: NOW - 10 * DAY, usedAt: null });
  return made;
}
const press = (h: AdminHandler, body: unknown, init: { kind?: string; origin?: string | null } = {}) => call(h, "/api/admin/sendback", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), ...init });
const summaryOf = async (h: AdminHandler) => (await (await call(h, "/api/admin/summary"))!.json()) as import("../src/admin/index.js").AdminSummary;

test("the summary of a game with payments to send back: each late payment (a list of its own, with the look's name) and each paid round carries sent, sentAt and sentBy; with no mark, To send back is all of them and Sent back is zero", async () => {
  const { handler } = sendBackGame();
  const s = await summaryOf(handler);
  assert.equal(s.canSendBack, true);
  assert.deepEqual(s.late, [{ orderId: "late1", why: "paid_late", lookId: "mint-cap", player: OTHER, payer: OTHER, xno: "0.2", usd: "0.25", paidAt: NOW - 7000, hash: "HL", name: "Mint Cap", sent: false, sentAt: null, sentBy: null }]);
  assert.deepEqual(s.sendBack.map((x) => [x.orderId, x.name, x.why, x.sent, x.sentAt, x.sentBy]), [["play1", "Extra round", "not_used_in_time", false, null, null]]);
  assert.deepEqual(s.totals.sendBack, { count: 2, xno: "0.24", usd: "0.30" });
  assert.deepEqual(s.totals.sentBack, { count: 0, xno: "0", usd: "0.00" });
  // The old fields stay as they were.
  assert.deepEqual(s.totals.paidLate, { count: 1, xno: "0.2", usd: "0.25" });
  assert.deepEqual(s.counts, { open: 0, paid: 2, expired: 0, paid_late: 1 });
});

test("I sent it: the owner marks a late payment sent; it leaves To send back and joins Sent back; a second press keeps the first time; Undo puts it back and is kept as the owner's", async () => {
  const { handler, store } = sendBackGame();
  const res = (await press(handler, { id: "late1", sent: true }))!;
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual([body.id, body.sent, body.sentAt, body.sentBy], ["late1", true, NOW, "owner"]);
  assert.deepEqual(body.summary.totals.sendBack, { count: 1, xno: "0.04", usd: "0.05" });
  assert.deepEqual(body.summary.totals.sentBack, { count: 1, xno: "0.2", usd: "0.25" });
  assert.deepEqual([body.summary.late[0].sent, body.summary.late[0].sentAt, body.summary.late[0].sentBy], [true, NOW, "owner"]);
  assert.deepEqual([...store.marks.values()], [{ id: "late1", sent: true, at: NOW, by: "owner" }]);
  // The round too: nothing is left to send back.
  const both = await (await press(handler, { id: "play1", sent: true }))!.json();
  assert.deepEqual(both.summary.totals.sendBack, { count: 0, xno: "0", usd: "0.00" });
  assert.deepEqual(both.summary.totals.sentBack, { count: 2, xno: "0.24", usd: "0.30" });
  // A second press of the same state writes nothing and keeps the first mark.
  const writes = store.writes;
  assert.equal((await press(handler, { id: "late1", sent: true }))!.status, 200);
  assert.equal(store.writes, writes);
  // Undo.
  const undo = await (await press(handler, { id: "late1", sent: false }))!.json();
  assert.deepEqual([undo.id, undo.sent, undo.sentAt, undo.sentBy], ["late1", false, null, null]);
  assert.deepEqual(undo.summary.totals.sendBack, { count: 1, xno: "0.2", usd: "0.25" });
  assert.deepEqual(undo.summary.totals.sentBack, { count: 1, xno: "0.04", usd: "0.05" });
  assert.deepEqual(store.marks.get("late1"), { id: "late1", sent: false, at: NOW, by: "owner" }, "the Undo is kept, so the chain leaves it alone");
  // The old fields do not move with a mark.
  const s = await summaryOf(handler);
  assert.deepEqual([s.totals.paidLate, s.counts.paid_late], [{ count: 1, xno: "0.2", usd: "0.25" }, 1]);
});

test("I sent it: only the owner, from the game's own page; a bad body, an id that is no payment to send back and a big body are refused, and nothing is kept", async () => {
  const { handler, store } = sendBackGame();
  assert.equal((await press(handler, { id: "late1", sent: true }, { kind: "nobody" }))!.status, 401);
  assert.equal((await press(handler, { id: "late1", sent: true }, { kind: "other_wallet" }))!.status, 403);
  assert.equal((await press(handler, { id: "late1", sent: true }, { kind: "nanoterra_login" }))!.status, 403);
  assert.equal((await press(handler, { id: "late1", sent: true }, { origin: "https://evil.example" }))!.status, 403);
  assert.equal((await press(handler, { id: "late1", sent: true }, { origin: null }))!.status, 403);
  assert.equal((await call(handler, "/api/admin/sendback"))!.status, 405);
  const bad: [unknown, RegExp][] = [
    ["not json", /Send JSON/],
    [[], /"id": the id of a payment to send back/],
    [{}, /"id" must be/],
    [{ id: "late1" }, /"sent" must be true or false/],
    [{ id: "late1", sent: "yes" }, /"sent" must be true or false/],
    [{ id: 7, sent: true }, /"id" must be/],
    [{ id: "late1/../x", sent: true }, /"id" must be/],
    [{ id: "x".repeat(101), sent: true }, /"id" must be/],
    [{ id: "late1", sent: true, by: "chain" }, /"by" is not part of a send-back press/],
  ];
  for (const [body, why] of bad) {
    const res = (await press(handler, body))!;
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.match((await res.json()).error, why, JSON.stringify(body));
  }
  // A plain sale, and an id that is no order: 404, with words the owner can read.
  for (const id of ["sale1", "no-such-payment"]) {
    const res = (await press(handler, { id, sent: true }))!;
    assert.equal(res.status, 404, id);
    assert.equal((await res.json()).error, "No payment to send back has this id. Reload the page.");
  }
  assert.equal((await press(handler, JSON.stringify({ id: "late1", sent: true, pad: "x".repeat(600) })))!.status, 413);
  assert.equal(store.marks.size, 0);
  assert.equal(store.writes, 0);
});

test("I sent it is limited: ADMIN_LIMITS.sendBack presses a minute (a press's limit, so a whole list can be marked), then 429 and nothing more is kept", async () => {
  assert.deepEqual(ADMIN_LIMITS.sendBack, { limit: 30, windowMs: 60_000 });
  const { handler, store } = sendBackGame();
  for (let i = 0; i < ADMIN_LIMITS.sendBack.limit; i++) assert.equal((await press(handler, { id: "late1", sent: i % 2 === 0 }))!.status, 200);
  const before = JSON.stringify([...store.marks.values()]);
  const res = (await press(handler, { id: "late1", sent: false }))!;
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error, "Too many presses. Wait a minute.");
  assert.equal(JSON.stringify([...store.marks.values()]), before);
});

test("a store with no marks has no send-back route and no canSendBack; its payments read as not sent and To send back is the store's own total, as before", async () => {
  const { store: memory } = sendBackGame();
  const store: AdminStore = { readSettings: memory.readSettings, saveSettings: memory.saveSettings, summary: memory.summary };
  const { handler } = make({ store, plays: [{ id: "extra-round", name: "Extra round", priceUsd: 0.05, use: "round" }] });
  assert.equal(handler.routes.some((r) => r.path.endsWith("/sendback")), false);
  assert.equal((await press(handler, { id: "late1", sent: true }))!.status, 404);
  const s = await summaryOf(handler);
  assert.equal(s.canSendBack, undefined);
  assert.deepEqual([s.late.map((x) => [x.orderId, x.sent]), s.sendBack.map((x) => [x.orderId, x.sent])], [[["late1", false]], [["play1", false]]]);
  assert.deepEqual(s.totals.sendBack, { count: 2, xno: "0.24", usd: "0.30" });
  // A store that gives no `late` list: the late orders of its list.
  const old: AdminStore = { ...store, summary: async (now, o) => ({ ...(await memory.summary(now, o)), late: undefined }) };
  assert.deepEqual((await summaryOf(make({ store: old }).handler)).late.map((x) => x.orderId), ["late1"]);
});

test("a late payment older than the newest 500 orders is still listed, and can be marked", async () => {
  const { handler, store } = sendBackGame();
  for (let i = 0; i < 505; i++) store.orders.push({ id: `n${i}`, player: OTHER, lookId: "mint-cap", usd: "0.25", amountRaw: RAW_04, status: "paid", createdAt: NOW - 5000 + i, expiresAt: NOW, paidAt: NOW - 4000, payer: OTHER, hash: `HN${i}` });
  const s = await summaryOf(handler);
  assert.equal(s.orders.some((o) => o.id === "late1"), false, "the late order is past the list's cap");
  assert.deepEqual(s.late.map((x) => x.orderId), ["late1"]);
  assert.equal((await press(handler, { id: "late1", sent: true }))!.status, 200);
});

test("a fault in the store's marks gives the fixed 500 and no detail", async () => {
  const { handler, store } = sendBackGame();
  store.markSentBack = async () => {
    throw new Error("SECRET_SQL_DETAIL");
  };
  const res = (await press(handler, { id: "late1", sent: true }))!;
  assert.equal(res.status, 500);
  assert.ok(!(await res.text()).includes("SECRET_SQL_DETAIL"));
});

test("the conformance suite walks the send-back route: a store with marks passes, and a handler that marks any id it is sent fails", async () => {
  const { handler } = make();
  const { handler: noOwner } = make({ owner: null });
  assert.ok(handler.routes.some((r) => r.path === "/api/admin/sendback"));
  for (const c of adminConformance(hostFor(handler, noOwner))) await c.run().catch((e: Error) => assert.fail(`${c.name}: ${e.message}`));
  // A wiring that answers 200 for an unknown id (it would keep a mark for no payment) fails.
  const loose: AdminHandler = {
    ...handler,
    async handle(req) {
      if (new URL(req.url).pathname.endsWith("/sendback") && req.method === "POST" && /no-such-payment/.test(await req.clone().text())) return new Response('{"ok":true}', { status: 200, headers: { "Cache-Control": "no-store" } });
      return handler.handle(req);
    },
  };
  await assert.rejects(run(adminConformance(hostFor(loose, noOwner))), /no payment to send back: expected 404/);
});

// ---- the setup facts and the notes (0.21.0): the status's warnings as data ----

test("the notes: each of the kit's own lines (the shop's real status) and the starter's lines get a code, a game's own line gets none, in the same order; the setup facts come from them", async () => {
  const { createShop } = await import("../src/shop/worker.js");
  const { LOOKS, d1Over, noSqlite, sqlite, testAddress } = await import("./shop-helpers.js");
  if (noSqlite) return;
  const { readFileSync } = await import("node:fs");
  const STARTER = readFileSync(new URL("./fixtures/starter-0001_init.sql", import.meta.url), "utf8");
  const owner = testAddress();
  const shopOpts = { catalogue: LOOKS, player: async () => null };
  const statusOf = (vars: Record<string, string | undefined>) => createShop({ DB: d1Over(sqlite(STARTER)), RECEIVE_ADDRESS: owner, TEST_MODE: "off", ...vars } as never, shopOpts as never).status();
  const starterLines = [
    '2 payments came late. Send each one back by hand from your wallet (see "Paid late").',
    '1 paid round goes back to its payer. Send it back by hand from your wallet (see "To send back").',
    'Friends list: add "nanoterraId" to game.config.json (your game\'s id on Nanoterra) after Nanoterra lists your game.',
    "1 look that the Shelf counts as for sale is off sale: Mint Cap. Nobody can buy it (OFF_SALE in src/shared/looks.ts); a player who owns one keeps it.",
  ];
  const summaryWith = async (status: ReturnType<typeof statusOf>, extra: string[] = []) => {
    const { handler } = make({ status: () => ({ address: status.address, testMode: status.testMode, turnstile: status.turnstile, nodes: status.nodes, warnings: [...status.warnings, ...extra] }) });
    return summaryOf(handler);
  };

  // A new game: test mode, no bot check, no node key, and every line of the starter.
  const fresh = await summaryWith(statusOf({ TEST_MODE: "on" }), starterLines);
  assert.deepEqual(fresh.notes.map((n) => n.code ?? null), ["test_mode", "no_turnstile", "no_node_key", "paid_late", "rounds_back", "no_nanoterra_id", null]);
  assert.deepEqual(fresh.notes.map((n) => n.text), fresh.warnings, "each note is its warning, word for word, in order");
  assert.deepEqual(fresh.setup, { testMode: true, turnstile: false, nodeKey: false, nanoterraId: false });
  assert.equal(fresh.warnings.length, 7, "warnings stay a list of strings");

  // No address: its own code. Turnstile half set: the same code as off.
  const noAddress = await summaryWith(statusOf({ RECEIVE_ADDRESS: undefined, TURNSTILE_SITE_KEY: "site-key-1", TURNSTILE_SECRET: "none" }));
  assert.deepEqual(noAddress.notes.map((n) => n.code), ["no_address", "no_turnstile", "no_node_key"]);

  // A game that is set up: no notes, every fact true. The game's own nodes and no key: no node-key line, so nodeKey is true.
  const live = await summaryWith(statusOf({ NODE_API_KEY: "key-not-real", TURNSTILE_SITE_KEY: "a", TURNSTILE_SECRET: "b" }));
  assert.deepEqual([live.notes, live.setup], [[], { testMode: false, turnstile: true, nodeKey: true, nanoterraId: true }]);
  const own = await summaryWith(statusOf({ NANO_NODES: "https://node.game.example/rpc", TURNSTILE_SITE_KEY: "a", TURNSTILE_SECRET: "b" }));
  assert.equal(own.setup.nodeKey, true);

  // The singular and plural of the starter's counts, and lines that only look alike, which are the game's own.
  const { notesOf } = await import("../src/admin/index.js");
  assert.deepEqual(
    notesOf([
      '1 payment came late. Send it back by hand from your wallet (see "Paid late").',
      '12 paid rounds go back to their payers. Send each one back by hand from your wallet (see "To send back").',
      '1 payments came late. Send it back by hand from your wallet (see "Paid late"). And more.',
      "Test mode is on (TEST_MODE).",
      7,
    ]).map((n) => n.code ?? null),
    ["paid_late", "rounds_back", null, null],
  );
  assert.deepEqual(notesOf(undefined), []);
});

test("the setup facts: what the game's status states wins over what the lines say (turnstile, nodeKey, nanoterraId)", async () => {
  const { handler } = make({
    status: () => ({
      address: OWNER,
      testMode: false,
      turnstile: true,
      nodeKey: true,
      nanoterraId: true,
      warnings: ["Turnstile is OFF: set both TURNSTILE_SITE_KEY and the secret TURNSTILE_SECRET.", "No NODE_API_KEY: payments are checked on public Nano nodes only, which promise no uptime."],
    }),
  });
  const s = await summaryOf(handler);
  assert.deepEqual(s.setup, { testMode: false, turnstile: true, nodeKey: true, nanoterraId: true });
  assert.deepEqual(s.notes.map((n) => n.code), ["no_turnstile", "no_node_key"], "the lines keep their codes");
  // With no status hook: the default status (no warning), and facts that say nothing is missing but test mode off.
  assert.deepEqual((await summaryOf(make().handler)).setup, { testMode: false, turnstile: true, nodeKey: true, nanoterraId: true });
});
