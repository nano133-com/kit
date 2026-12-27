// The shop's routes (createShopHandler) on the memory store and on D1: the game starter's paths and answers, who may see an order, test mode, the order
// rules (limits, the person check, one open order per look, three at most), and the payment check route against a mock node. No real money.
import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import { createD1Shop } from "../src/shop/adapters/d1.js";
import { EXAMPLE_ADDRESS, SCAN_GAP_MS, createMemoryShop, createShopHandler, forgetBlocks, forgetNodeHealth, type Fetch, type ShopHandlerOptions, type ShopStore } from "../src/shop/index.js";
import { LOOKS, MockNode, d1Over, hash64, noSqlite, sqlite, testAddress } from "./shop-helpers.js";

const ORIGIN = "https://game.example";
const creator = testAddress();
const node = new MockNode();
before(async () => void (await node.start()));
after(async () => void (await node.stop()));

/** The price feed answers $1 per XNO, unless told otherwise. */
let feedPrice: number | null = 1;
const feed: Fetch = async () => {
  if (feedPrice === null) throw new Error("down");
  return new Response(JSON.stringify({ usd: feedPrice }), { status: 200 });
};
let clock = 1_800_000_000_000;

function shop(o: Partial<ShopHandlerOptions> = {}, store: ShopStore = createMemoryShop()) {
  const errors: unknown[] = [];
  const h = createShopHandler({
    store,
    catalogue: LOOKS,
    payee: creator,
    player: async (req) => req.headers.get("X-Test-Player"),
    nodes: [{ name: "mock", url: node.url }],
    rate: { feeds: [{ name: "Test feed", url: "https://feed.test/", read: (j) => j.usd }], fetch: feed },
    rpc: { timeoutMs: 1000 },
    now: () => clock,
    onError: (e) => errors.push(e),
    ...o,
  });
  return { h, store, errors };
}

async function call(h: ReturnType<typeof createShopHandler>, path: string, o: { player?: string | null; body?: unknown; method?: string; origin?: string | null } = {}) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (o.player) headers.set("X-Test-Player", o.player);
  const origin = o.origin === undefined ? ORIGIN : o.origin;
  if (origin) headers.set("Origin", origin);
  const method = o.method ?? (o.body === undefined ? "GET" : "POST");
  const res = await h.handle(new Request(`${ORIGIN}${path}`, { method, headers, body: method === "GET" ? undefined : typeof o.body === "string" ? o.body : JSON.stringify(o.body ?? {}) }));
  if (!res) return null;
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, res };
}

beforeEach(() => {
  feedPrice = 1;
  clock += 3_600_000 * 10;
  node.sends = [];
  node.mode = "ok";
  forgetNodeHealth();
  forgetBlocks();
});

describe("the routes", () => {
  test("answer only their own paths: POST {base}, GET {base}/{id}, POST {base}/{id}/check; anything else is not the shop's (null)", async () => {
    const { h } = shop();
    assert.equal(h.base, "/api/orders");
    for (const [path, method] of [["/api/orders", "GET"], ["/api/order", "POST"], ["/api/orders/xyz", "GET"], ["/api/orders/" + "a".repeat(24) + "/x", "GET"], ["/api/me", "GET"]]) {
      assert.equal(await call(h, path, { method, player: "p1" }), null, `${method} ${path}`);
    }
    assert.throws(() => createShopHandler({ ...shop().h, store: createMemoryShop(), catalogue: LOOKS, payee: null, player: async () => null, base: "/api/" }), /base/);
  });

  test("a bad looks file throws at once, before any sale", () => {
    assert.throws(() => shop({ catalogue: [{ id: "x", name: "X", priceUsd: 1, change: { body: "#000000" } }] }), /free/);
  });

  test("a visitor who is not signed in gets 401; a POST from another page 403 (before anything else)", async () => {
    const { h } = shop();
    assert.equal((await call(h, "/api/orders", { body: { lookId: "red-coat" } }))!.status, 401);
    assert.deepEqual((await call(h, "/api/orders", { body: { lookId: "red-coat" } }))!.body, { error: "Sign in first." });
    const foreign = await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1", origin: "https://evil.example" });
    assert.deepEqual([foreign!.status, foreign!.body], [403, { error: "This call must come from the game's own page." }]);
    assert.equal((await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1", origin: null }))!.status, 403, "no Origin and no Sec-Fetch-Site");
  });

  test("a new order: 201 and the pay view, with the creator's address and the exact amount in the link; the price is the server's", async () => {
    const { h } = shop();
    const r = await call(h, "/api/orders", { body: { lookId: "red-coat", priceUsd: 0.01, amount: "1" }, player: "p1" });
    assert.equal(r!.status, 201);
    assert.deepEqual(Object.keys(r!.body).sort(), ["address", "amount", "createdAt", "expiresAt", "id", "lookId", "prices", "status", "test", "uri", "usd", "xno"]);
    assert.match(r!.body.id, /^[0-9a-f]{24}$/);
    assert.deepEqual(
      { ...r!.body, id: "-" },
      { id: "-", lookId: "red-coat", usd: "0.25", amount: "250000000000000000000000000000", status: "open", createdAt: clock, expiresAt: clock + 15 * 60_000, xno: "0.25", test: false, address: creator, uri: `nano:${creator}?amount=250000000000000000000000000000`, prices: ["Test feed"] },
    );
    assert.equal(r!.res.headers.get("Cache-Control"), "no-store");
  });

  test("the order's own words for each refusal (the starter's)", async () => {
    const { h, store } = shop();
    const ask = (body: unknown, player = "p1") => call(h, "/api/orders", { body, player });
    assert.deepEqual((await ask({ lookId: "no-such" }))!.body, { error: "That look does not exist." });
    assert.deepEqual((await ask({ lookId: "plain" }))!.body, { error: "That look is free: it is already yours." });
    assert.deepEqual([(await ask("{not json"))!.status, (await ask("{not json"))!.body], [400, { error: "That request is not readable." }]);
    assert.equal((await ask("x".repeat(9000)))!.status, 400, "a body over 8 KB");
    // Owned already.
    const made = await ask({ lookId: "red-coat" });
    const o = (await store.order(made!.body.id))!;
    await store.settle(o, { hash: hash64(), payer: "p1", seenMs: clock }, clock);
    assert.deepEqual([(await ask({ lookId: "red-coat" }))!.status, (await ask({ lookId: "red-coat" }))!.body], [409, { error: "You already own this look." }]);
    // No price (a new store: the price above is kept 5 minutes).
    feedPrice = null;
    const fresh = shop().h;
    const none = await call(fresh, "/api/orders", { body: { lookId: "blue-cap" }, player: "p2" });
    assert.deepEqual([none!.status, none!.body], [503, { error: "Prices are not available now. Try again later." }]);
  });

  test("one waiting order per look comes back with the same amount; three open orders at most", async () => {
    const { h } = shop();
    const a = await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1" });
    const again = await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1" });
    assert.deepEqual([again!.status, again!.body.id, again!.body.amount], [200, a!.body.id, a!.body.amount]);
    await call(h, "/api/orders", { body: { lookId: "blue-cap" }, player: "p1" });
    await call(h, "/api/orders", { body: { lookId: "gold-crown" }, player: "p1" });
    const fourth = await call(h, "/api/orders", { body: { lookId: "wood-spade" }, player: "p1" });
    assert.deepEqual([fourth!.status, fourth!.body], [429, { error: "You have orders waiting. Pay one or wait until it ends." }]);
    // Another player at the same price gets the next free step (0.25 and 0.2501 are p1's red-coat and blue-cap).
    const b = await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p2" });
    assert.equal(b!.body.xno, "0.2502");
  });

  test("the limit counts new orders per visitor, then the person check; the visitor hash is not kept on the order", async () => {
    const seen: string[] = [];
    const { h, store } = shop({
      visitor: async () => "vhash",
      limit: (key) => (seen.push(key), seen.length <= 2),
      personCheck: async (token) => token === "good",
    });
    const bad = await call(h, "/api/orders", { body: { lookId: "red-coat", turnstile: "bad" }, player: "p1" });
    assert.deepEqual([bad!.status, bad!.body], [403, { error: "The person check failed. Try again." }]);
    const ok = await call(h, "/api/orders", { body: { lookId: "red-coat", turnstile: "good" }, player: "p1" });
    assert.equal(ok!.status, 201);
    assert.equal((await store.order(ok!.body.id))!.visitor, null);
    const many = await call(h, "/api/orders", { body: { lookId: "blue-cap", turnstile: "good" }, player: "p1" });
    assert.deepEqual([many!.status, many!.body], [429, { error: "Too many orders. Wait a few minutes." }]);
    assert.deepEqual(seen, ["order|vhash", "order|vhash", "order|vhash"]);
  });

  test("every amount of a price held: 503 with the starter's words", async () => {
    const { h } = shop({ catalogue: [{ id: "free", name: "Free", priceUsd: 0, change: { body: "#ffffff" } }, { id: "tiny", name: "Tiny", priceUsd: 0.01, change: { body: "#000000" } }] });
    // $0.01 at $1 is 100 steps: 11 amounts.
    for (let i = 0; i < 11; i++) assert.equal((await call(h, "/api/orders", { body: { lookId: "tiny" }, player: `p${i}` }))!.status, 201);
    const r = await call(h, "/api/orders", { body: { lookId: "tiny" }, player: "p99" });
    // An amount is held for up to 75 minutes: the words promise no minute.
    assert.deepEqual([r!.status, r!.body], [503, { error: "Many players are paying this price right now. Try again later." }]);
  });

  test("another player's order looks the same as no order at all; a GET of the check route, or a POST of the order, is not allowed", async () => {
    const { h } = shop();
    const made = await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1" });
    const path = `/api/orders/${made!.body.id}`;
    assert.equal((await call(h, path, { player: "p1" }))!.status, 200);
    assert.deepEqual([(await call(h, path, { player: "p2" }))!.status, (await call(h, path, { player: "p2" }))!.body], [404, { error: "No such order." }]);
    assert.equal((await call(h, path, { player: null }))!.status, 401);
    assert.equal((await call(h, `/api/orders/${"f".repeat(24)}`, { player: "p1" }))!.status, 404);
    assert.deepEqual((await call(h, `${path}/check`, { player: "p1" }))!.body, { error: "Not allowed." });
    assert.equal((await call(h, path, { player: "p1", body: {} }))!.status, 405);
  });

  test("the check route scans the creator's address and answers the paid order; the player then owns the look", async () => {
    const { h } = shop();
    const made = await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1" });
    node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: made!.body.amount, seenMs: clock + 1000, confirmed: true });
    clock += SCAN_GAP_MS + 1;
    const r = await call(h, `/api/orders/${made!.body.id}/check`, { player: "p1", body: {} });
    assert.equal(r!.body.status, "paid");
    assert.deepEqual(await h.owned("p1"), ["red-coat"]);
    assert.deepEqual(await h.owned("p2"), []);
  });

  test("one order for several looks: the sum of their prices, one payment, every look owned", async () => {
    const { h } = shop();
    const ask = (body: unknown, player = "p1") => call(h, "/api/orders", { body, player });
    // Refusals write nothing.
    assert.deepEqual((await ask({ lookIds: ["red-coat"], lookId: "red-coat" }))!.body, { error: "Send lookIds alone, with no lookId and no playId." });
    assert.deepEqual([(await ask({ lookIds: [] }))!.status, (await ask({ lookIds: "red-coat" }))!.body], [400, { error: "Send 1 to 8 looks." }]);
    assert.equal((await ask({ lookIds: Array.from({ length: 9 }, () => "red-coat") }))!.status, 400, "more looks than one order sells");
    assert.deepEqual((await ask({ lookIds: ["red-coat", "no-such"] }))!.body, { error: "One of those looks does not exist, or is there twice." });
    assert.deepEqual((await ask({ lookIds: ["red-coat", "red-coat"] }))!.body, { error: "One of those looks does not exist, or is there twice." });
    assert.deepEqual((await ask({ lookIds: ["red-coat", "red-coat+blue-cap"] }))!.status, 400, "a joined id is not a look");
    assert.deepEqual((await ask({ lookIds: ["red-coat", "plain"] }))!.body, { error: "One of those looks is free: it is already yours." });
    assert.equal((await h.handle(new Request(`${ORIGIN}/api/orders/${"f".repeat(24)}`)))!.status, 401);
    // 0.25 + 0.1 + 0.02 = 0.37, the server's own sum (the browser's price is not read).
    const made = await ask({ lookIds: ["wood-spade", "red-coat", "star-charm"], priceUsd: 0.01 });
    assert.equal(made!.status, 201);
    assert.deepEqual(
      { lookId: made!.body.lookId, lookIds: made!.body.lookIds, usd: made!.body.usd, amount: made!.body.amount },
      { lookId: "red-coat+star-charm+wood-spade", lookIds: ["red-coat", "star-charm", "wood-spade"], usd: "0.37", amount: "370000000000000000000000000000" },
    );
    // The same looks in another order: the same open order again. One look less: another order.
    const again = await ask({ lookIds: ["star-charm", "wood-spade", "red-coat"] });
    assert.deepEqual([again!.status, again!.body.id], [200, made!.body.id]);
    assert.equal((await ask({ lookIds: ["red-coat", "star-charm"] }))!.body.usd, "0.27");
    // One payment of the exact amount gives all three.
    node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: made!.body.amount, seenMs: clock + 1000, confirmed: true });
    clock += SCAN_GAP_MS + 1;
    const r = await call(h, `/api/orders/${made!.body.id}/check`, { player: "p1", body: {} });
    assert.deepEqual([r!.body.status, r!.body.lookIds], ["paid", ["red-coat", "star-charm", "wood-spade"]]);
    assert.deepEqual((await h.owned("p1")).sort(), ["red-coat", "star-charm", "wood-spade"]);
    // A new order that holds a look the player owns is refused, alone or with others.
    assert.deepEqual([(await ask({ lookIds: ["blue-cap", "star-charm"] }))!.status, (await ask({ lookIds: ["blue-cap", "star-charm"] }))!.body], [409, { error: "You already own one of these looks." }]);
    assert.equal((await ask({ lookIds: ["blue-cap", "gold-crown"] }))!.body.usd, "1.25");
  });

  test("an open order ends for a player who owns one of its looks meanwhile; a payment of it all the same is named", async () => {
    const { h, errors } = shop();
    const ask = (body: unknown) => call(h, "/api/orders", { body, player: "p1" });
    // The player's first sheet (red-coat) is paid after the second one (red-coat with blue-cap) was made.
    const one = await ask({ lookId: "red-coat" });
    const two = await ask({ lookIds: ["red-coat", "blue-cap"] });
    assert.equal(two!.status, 201);
    assert.equal((await call(h, `/api/orders/${two!.body.id}`, { player: "p1" }))!.body.status, "open");
    node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: one!.body.amount, seenMs: clock + 1000, confirmed: true });
    clock += SCAN_GAP_MS + 1;
    assert.equal((await call(h, `/api/orders/${one!.body.id}/check`, { player: "p1", body: {} }))!.body.status, "paid");
    // The second sheet stops asking: its order is ended for this player, and the look is named.
    const view = await call(h, `/api/orders/${two!.body.id}`, { player: "p1" });
    assert.deepEqual([view!.body.status, view!.body.owned], ["expired", ["red-coat"]]);
    // A payment of it all the same: blue-cap is given, and the game hears which part to send back.
    node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: two!.body.amount, seenMs: clock + 1000, confirmed: true });
    clock += SCAN_GAP_MS + 1;
    const paid = await call(h, `/api/orders/${two!.body.id}/check`, { player: "p1", body: {} });
    assert.deepEqual([paid!.body.status, paid!.body.owned], ["paid", undefined]);
    assert.deepEqual((await h.owned("p1")).sort(), ["blue-cap", "red-coat"]);
    assert.match(String(errors.at(-1)), new RegExp(`order ${two!.body.id} \\(block [0-9A-F]{64}\\) is paid, and its player owned red-coat already`));
  });

  test("an order that another request's scan settles while its view is read says paid, not \"you own it already\"", async () => {
    const store = createMemoryShop();
    const { h } = shop({}, store);
    const made = await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1" });
    // The settle falls between the handler's read of the order and its read of the looks.
    const racing = {
      ...store,
      async owned(player: string) {
        const order = await store.order(made!.body.id);
        if (order!.status === "open") await store.settle(order!, { hash: hash64(), payer: testAddress(), seenMs: clock }, clock);
        return store.owned(player);
      },
    };
    const view = await call(shop({}, racing).h, `/api/orders/${made!.body.id}`, { player: "p1" });
    assert.deepEqual([view!.body.status, view!.body.owned], ["paid", undefined]);
  });

  test("touch: a scan from the game's own route finds a payment with no pay screen and no cron", async () => {
    const store = createMemoryShop();
    const made = await call(shop({}, store).h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1" });
    node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: made!.body.amount, seenMs: clock + 1000, confirmed: true });
    clock += SCAN_GAP_MS + 1;
    // A Worker makes a new shop for each request and gives its ctx: the scan runs after the answer.
    const waited: Promise<unknown>[] = [];
    const h = shop({}, store).h;
    const done = h.touch({ waitUntil: (p) => void waited.push(p) });
    assert.equal(waited.length, 1);
    await done;
    assert.deepEqual(await h.owned("p1"), ["red-coat"]);
  });

  test("a store fault is a plain 500 that shows nothing of it; the game hears it", async () => {
    const broken = { ...createMemoryShop(), owns: async () => Promise.reject(new Error("SECRET-DB-DETAIL")) } as ShopStore;
    const { h, errors } = shop({}, broken);
    const r = await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1" });
    assert.deepEqual([r!.status, r!.body], [500, { error: "Something went wrong. Try again." }]);
    assert.match(String(errors[0]), /SECRET-DB-DETAIL/);
  });
});

describe("test mode", () => {
  for (const [why, o] of [
    ["no address", { payee: null }],
    ["the example address", { payee: EXAMPLE_ADDRESS }],
    ["an address with a wrong checksum", { payee: creator.slice(0, -1) + (creator.endsWith("1") ? "3" : "1") }],
    ["testMode with a real address", { testMode: true }],
  ] as [string, Partial<ShopHandlerOptions>][]) {
    test(`${why}: the pay view has NO address and NO link, and says test`, async () => {
      const { h } = shop(o);
      assert.equal(h.testMode, true);
      const r = await call(h, "/api/orders", { body: { lookId: "red-coat" }, player: "p1" });
      assert.equal(r!.status, 201);
      assert.equal(r!.body.test, true);
      assert.equal(r!.body.address, undefined);
      assert.equal(r!.body.uri, undefined);
      assert.ok(!JSON.stringify(r!.body).includes("nano:") && !JSON.stringify(r!.body).includes("nano_"), JSON.stringify(r!.body));
      const again = await call(h, `/api/orders/${r!.body.id}`, { player: "p1" });
      assert.ok(!JSON.stringify(again!.body).includes("nano_"));
    });
  }
});

/** A look for half a cent: $0.005 at $1 per XNO is 0.005 XNO, 50 steps. */
const HALF_CENT = [{ id: "free", name: "Free", priceUsd: 0, change: { body: "#ffffff" } }, { id: "half", name: "Half", priceUsd: 0.005, change: { body: "#000000" } }];
for (const [kind, make] of [["memory", () => createMemoryShop()], ...(noSqlite ? [] : [["D1", () => createD1Shop(d1Over(sqlite()))]])] as const)
  test(`a fraction of a cent (${kind}): the order keeps "0.005" and asks for 0.005 XNO; only that exact amount pays it, not a whole cent`, async () => {
    const { h, store } = shop({ catalogue: HALF_CENT }, make());
    const a = await call(h, "/api/orders", { body: { lookId: "half" }, player: "p1" });
    assert.equal(a!.status, 201);
    assert.deepEqual([a!.body.usd, a!.body.xno, a!.body.amount], ["0.005", "0.005", "5" + "0".repeat(27)]);
    assert.equal((await store.order(a!.body.id))!.usd, "0.005");
    const b = await call(h, "/api/orders", { body: { lookId: "half" }, player: "p2" });
    assert.equal(b!.body.xno, "0.0051", "the next held order asks for one step more");

    node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: "1" + "0".repeat(28), seenMs: clock + 1000, confirmed: true });
    clock += SCAN_GAP_MS + 1;
    assert.equal((await call(h, `/api/orders/${a!.body.id}/check`, { player: "p1", body: {} }))!.body.status, "open", "a whole cent is not the order's amount");
    node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: a!.body.amount, seenMs: clock + 1000, confirmed: true });
    clock += SCAN_GAP_MS + 1;
    assert.equal((await call(h, `/api/orders/${a!.body.id}/check`, { player: "p1", body: {} }))!.body.status, "paid");
    assert.deepEqual(await h.owned("p1"), ["half"]);
    assert.deepEqual(await h.owned("p2"), []);
  });

if (!noSqlite)
  test("the same routes on the D1 adapter: an order, the same order again, and another player's 404", async () => {
    const { h } = shop({}, createD1Shop(d1Over(sqlite())));
    const a = await call(h, "/api/orders", { body: { lookId: "blue-cap" }, player: "p1" });
    assert.equal(a!.status, 201);
    assert.equal((await call(h, "/api/orders", { body: { lookId: "blue-cap" }, player: "p1" }))!.body.id, a!.body.id);
    assert.equal((await call(h, `/api/orders/${a!.body.id}`, { player: "p2" }))!.status, 404);
  });
