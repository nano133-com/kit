// The payment match against a mock Nano node (the game starter's test/sweep.test.ts): the exact amount, after the order time, exactly once, and late
// payments. It runs on the D1 adapter (SQLite) and on the Firestore adapter (the fake). No real network: the node runs on 127.0.0.1 in this test.
import assert from "node:assert/strict";
import test, { after, before, beforeEach, describe } from "node:test";
import { createD1Shop } from "../src/shop/adapters/d1.js";
import { createFirestoreShop } from "../src/shop/adapters/firestore.js";
import { CLOCK_SLACK_MS, SCAN_GAP_MS, SECOND_NODE_MS, candidates, checkSend, forgetBlocks, forgetNodeHealth, priceRaw, reserveOrder, scanPayments, type ShopOrder, type ShopStore } from "../src/shop/index.js";
import { d1Over, fakeFirestore, hash64, MockNode, noSqlite, sqlite, testAddress, type Send } from "./shop-helpers.js";

const node = new MockNode();
const creator = testAddress();
const buyer = testAddress();
before(async () => void (await node.start()));
after(async () => void (await node.stop()));

const stores: [string, () => { store: ShopStore; owned: () => Promise<{ player: string; lookId: string; orderId: string }[]> }][] = [
  [
    "D1",
    () => {
      const db = sqlite();
      const store = createD1Shop(d1Over(db));
      return { store, owned: async () => (db.prepare("SELECT player, look_id AS lookId, order_id AS orderId FROM owned").all() as { player: string; lookId: string; orderId: string }[]).map((r) => ({ ...r })) };
    },
  ],
  [
    "Firestore",
    () => {
      const f = fakeFirestore();
      return { store: createFirestoreShop(f.db), owned: async () => [...f.col("owned").values()].map((d) => ({ player: d.data.player as string, lookId: d.data.lookId as string, orderId: d.data.orderId as string })) };
    },
  ],
];

for (const [name, make] of stores) {
  if (name === "D1" && noSqlite) continue;
  describe(`the payment match (${name})`, () => {
    let store: ShopStore;
    let owned: () => Promise<{ player: string; lookId: string; orderId: string }[]>;
    let clock = 1_800_000_000_000;
    beforeEach(() => {
      ({ store, owned } = make());
      node.sends = [];
      node.mode = "ok";
      node.noPages = false;
      node.maxCount = Infinity;
      node.failPages = false;
      forgetNodeHealth();
      forgetBlocks();
      clock += 3_600_000 * 10;
    });

    const price = priceRaw(0.25, 1)!;
    const newOrder = (player = buyer, lookId = "red-coat") => reserveOrder(store, { player, lookId, usd: "0.25", rate: 1, price, visitor: null, now: clock });
    /** One scan, a little later each time (the scan gap). */
    const scan = () => {
      clock += SCAN_GAP_MS + 1;
      return scanPayments(store, { address: creator, at: clock, nodes: [{ name: "mock", url: node.url }], rpc: { timeoutMs: 1000 } });
    };
    const pay = (o: ShopOrder, extra: Partial<Send> = {}) => {
      const s: Send = { hash: hash64(), from: buyer, to: creator, amount: o.amount, seenMs: clock + 1000, confirmed: true, ...extra };
      node.sends.push(s);
      return s;
    };

    test("an exact payment after the order pays it and gives the look", async () => {
      const o = await newOrder();
      const s = pay(o);
      const r = await scan();
      assert.deepEqual(r.settled, [{ id: o.id, status: "paid" }]);
      assert.deepEqual(await store.order(o.id), { ...o, status: "paid", hash: s.hash, payer: buyer, paidAt: Math.floor(s.seenMs / 1000) * 1000, amountLock: null });
      assert.deepEqual(await owned(), [{ player: buyer, lookId: "red-coat", orderId: o.id }]);
    });

    test("a payment of another amount, to another address, or not a send, pays nothing", async () => {
      const o = await newOrder();
      pay(o, { amount: (BigInt(o.amount) + 1n).toString() }); // one raw more
      pay(o, { amount: (BigInt(o.amount) - 10n ** 26n).toString() }); // one step less
      pay(o, { to: testAddress() }); // someone else's address
      await scan();
      assert.equal((await store.order(o.id))!.status, "open");
      assert.deepEqual(await owned(), []);
      assert.equal(checkSend({ subtype: "receive", amount: o.amount, contents: { link_as_account: creator }, local_timestamp: "2000000000", confirmed: "true" }, creator, o.amount, 0).kind, "wrong");
    });

    test("a payment the node saw before the order (less the clock allowance) never counts", async () => {
      const o = await newOrder();
      pay(o, { seenMs: o.createdAt - CLOCK_SLACK_MS - 1000 });
      await scan();
      assert.equal((await store.order(o.id))!.status, "open");
      assert.equal(checkSend({ subtype: "send", amount: o.amount, contents: { link_as_account: creator }, local_timestamp: "0", confirmed: "true" }, creator, o.amount, o.createdAt).kind, "early");
    });

    test("an unconfirmed payment waits, and counts once it is confirmed", async () => {
      const o = await newOrder();
      const s = pay(o, { confirmed: false });
      await scan();
      assert.equal((await store.order(o.id))!.status, "open");
      s.confirmed = true;
      await scan();
      assert.equal((await store.order(o.id))!.status, "paid");
    });

    test("finds a payment the creator's wallet already received (the history)", async () => {
      const o = await newOrder();
      pay(o, { received: true });
      await scan();
      assert.equal((await store.order(o.id))!.status, "paid");
    });

    test("exactly once: more scans and a second settle give nothing more", async () => {
      const o = await newOrder();
      const s = pay(o);
      await scan();
      await scan();
      await scan();
      assert.equal((await owned()).length, 1);
      assert.equal(await store.settle(o, { hash: s.hash, payer: buyer, seenMs: s.seenMs }, clock), "taken");
      assert.equal((await owned()).length, 1);
    });

    test("one payment never pays a second order, even one that gets the same amount later", async () => {
      const first = await newOrder();
      pay(first);
      await scan();
      const second = await newOrder(testAddress());
      assert.equal(second.amount, first.amount);
      await scan();
      assert.equal((await store.order(second.id))!.status, "open");
      const hash = (await store.order(first.id))!.hash!;
      assert.equal(await store.settle(second, { hash, payer: buyer, seenMs: clock }, clock), "used");
      assert.equal((await store.order(second.id))!.status, "open");
    });

    test("two scans at the same instant ask the node once", async () => {
      await newOrder();
      clock += SCAN_GAP_MS + 1;
      node.calls = [];
      const both = await Promise.all([1, 2].map(() => scanPayments(store, { address: creator, at: clock, nodes: [{ name: "mock", url: node.url }] })));
      assert.equal(both.filter((b) => b.scanned).length, 1);
      assert.equal(node.calls.filter((c) => c.action === "receivable").length, 1);
    });

    test("a payment after the expiry is recorded as paid late, and gives no look", async () => {
      const o = await newOrder();
      clock = o.expiresAt + 10 * 60_000;
      const s = pay(o, { seenMs: clock - 1000 });
      const r = await scan();
      assert.deepEqual(r.settled, [{ id: o.id, status: "paid_late" }]);
      const after = await store.order(o.id);
      assert.equal(after?.status, "paid_late");
      assert.equal(after?.hash, s.hash);
      assert.equal(after?.amountLock, null);
      assert.deepEqual(await owned(), []);
    });

    test("a payment sent in time but found after the expiry still pays the order", async () => {
      const o = await newOrder();
      pay(o, { seenMs: o.expiresAt - 30_000 });
      clock = o.expiresAt + 20 * 60_000; // the player closed the page; the cron finds it later
      await scan();
      assert.equal((await store.order(o.id))!.status, "paid");
      assert.equal((await owned()).length, 1);
    });

    test("after the hold ends, nothing is matched to the old order any more (the node is not even asked)", async () => {
      const o = await newOrder();
      clock = o.holdUntil + 60_000;
      pay(o, { seenMs: clock - 1000 });
      const r = await scan();
      assert.equal(r.scanned, false);
      assert.equal((await store.order(o.id))!.status, "expired");
    });

    test("with no address (test mode with none set) there is no scan", async () => {
      const o = await newOrder();
      pay(o);
      const r = await scanPayments(store, { address: null, at: clock + SCAN_GAP_MS + 1, nodes: [{ name: "mock", url: node.url }] });
      assert.deepEqual(r, { scanned: false, settled: [] });
    });

    /** `n` sends that wait on the creator's address, each of an amount at or above the order's, with hashes that sort before any payment's ("F..."). */
    const waiting = (o: ShopOrder, n: number) => {
      for (let i = 0; i < n; i++) node.sends.push({ hash: i.toString(16).toUpperCase().padStart(4, "0") + "A".repeat(60), from: testAddress(), to: creator, amount: (BigInt(o.amount) + 10n ** 26n * BigInt(i + 1)).toString(), seenMs: clock - 86_400_000, confirmed: true });
    };

    test("a payment behind 60 waiting payments is found: the node lists them by hash, not newest first", async () => {
      const o = await newOrder();
      waiting(o, 60);
      pay(o, { hash: "F".repeat(64) });
      node.calls = [];
      const r = await scan();
      assert.deepEqual(r, { scanned: true, settled: [{ id: o.id, status: "paid" }] });
      assert.equal((await store.order(o.id))!.status, "paid");
      // The first read is the old one (50, no page); the pages start again at the top, by amount.
      const reads = node.calls.filter((c) => c.action === "receivable").map((c) => [c.body.count, c.body.sorting, c.body.offset]);
      assert.deepEqual(reads, [["50", undefined, undefined], ["250", "true", undefined], ["250", "true", "61"]]);
    });

    test("more waiting payments than one scan reads: the result says full", async () => {
      const o = await newOrder();
      waiting(o, 1010);
      const r = await scan();
      assert.equal(r.scanned, true);
      assert.equal(r.full, "waiting");
    });

    test("a later page that no node answers takes nothing away: the first read's payment pays the order, and the result names the cut list", async () => {
      const o = await newOrder();
      await newOrder(testAddress()); // still unpaid after the first read, so the scan reads on
      waiting(o, 60);
      pay(o, { hash: "0".repeat(63) + "1" }); // among the first 50 by hash: the first read holds it, as before 0.33.0
      node.failPages = true;
      const r = await scan();
      assert.deepEqual(r, { scanned: true, settled: [{ id: o.id, status: "paid" }], full: "waiting" });
      assert.equal((await store.order(o.id))!.status, "paid");
    });

    test("a node with no pages gives the same entries again: the scan says full, and credits only what it read", async () => {
      const o = await newOrder();
      waiting(o, 60);
      pay(o, { hash: "F".repeat(64) });
      node.noPages = true;
      node.maxCount = 50; // a proxy that also cuts every answer to 50: the payment (the 61st by hash) is never listed
      const r = await scan();
      assert.deepEqual(r, { scanned: true, settled: [], full: "waiting" });
      assert.equal((await store.order(o.id))!.status, "open");
      // Without the cut, the larger read holds the payment; the node still cannot show the list's end, so it stays "full".
      node.maxCount = Infinity;
      const again = await scan();
      assert.deepEqual(again, { scanned: true, settled: [{ id: o.id, status: "paid" }], full: "waiting" });
    });

    test("a proxy that gives 100 at most is read to its end, page by page", async () => {
      const o = await newOrder();
      waiting(o, 320);
      pay(o, { hash: "F".repeat(64) });
      node.maxCount = 100;
      const r = await scan();
      assert.deepEqual(r, { scanned: true, settled: [{ id: o.id, status: "paid" }] });
    });

    test("a payment the wallet received with many others is found: the history is read on, page by page, back to the order's start", async () => {
      const o = await newOrder();
      const other = (i: number) => (BigInt(o.amount) + 10n ** 26n * BigInt(i + 1)).toString();
      // 320 receives that are newer in the history than the payment's (the list is newest first), each of another amount. The payment and they are
      // inside the clock allowance before the order's start: the read must not stop at them.
      for (let i = 0; i < 320; i++) node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: other(i % 90), seenMs: o.createdAt - 50_000, confirmed: true, received: true });
      pay(o, { received: true, seenMs: o.createdAt - 60_000 });
      // Older receives, from before the order: the read stops at the first of them.
      for (let i = 0; i < 300; i++) node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: other(95), seenMs: o.createdAt - 3_600_000, confirmed: true, received: true });
      node.calls = [];
      const r = await scan();
      assert.deepEqual(r, { scanned: true, settled: [{ id: o.id, status: "paid" }] });
      // The payment is entry 321: the third read holds it, and only a read that starts where the one before ended (`head`) gets there.
      assert.deepEqual(node.calls.filter((c) => c.action === "account_history").map((c) => c.body.count), ["50", "250", "250"]);
    });

    test("the history is read back to the OLDEST waiting order's start: a newer order does not end the read early", async () => {
      const old = await newOrder();
      clock += 10 * 60_000;
      await newOrder(testAddress());
      // 60 receives newer than the old order's payment, of other amounts. The older ones are from before the newer order's start.
      for (let i = 0; i < 60; i++) node.sends.push({ hash: hash64(), from: testAddress(), to: creator, amount: (BigInt(old.amount) + 10n ** 26n * BigInt(i + 5)).toString(), seenMs: old.createdAt + (60 - i) * 9000, confirmed: true, received: true });
      pay(old, { received: true, seenMs: old.createdAt + 1000 });
      const r = await scan();
      assert.deepEqual(r, { scanned: true, settled: [{ id: old.id, status: "paid" }] });
    });

    test("a node that is behind hides a payment only until the minute's next start: a second node is asked there", async () => {
      const fresh = await new MockNode().start();
      try {
        const o = await newOrder();
        // The first node of the list answers, but knows nothing of the payment (it is behind). The second one has it. Both have one name (two
        // addresses on one host): the second node is the other ADDRESS.
        fresh.sends.push({ hash: hash64(), from: buyer, to: creator, amount: o.amount, seenMs: clock + 1000, confirmed: true });
        const nodes = [{ name: "node", url: node.url }, { name: "node", url: fresh.url }];
        const minute = Math.ceil((clock + 60_000) / 60_000) * 60_000;
        // Outside the minute's first seconds: only the first node is asked, and it finds nothing.
        const before = await scanPayments(store, { address: creator, at: minute - 20_000, nodes, rpc: { timeoutMs: 1000 } });
        assert.deepEqual(before, { scanned: true, settled: [] });
        assert.equal(fresh.calls.length, 0);
        const r = await scanPayments(store, { address: creator, at: minute + SECOND_NODE_MS - 1, nodes, rpc: { timeoutMs: 1000 } });
        assert.deepEqual(r, { scanned: true, settled: [{ id: o.id, status: "paid" }] });
        assert.equal((await store.order(o.id))!.status, "paid");
        assert.equal((await owned()).length, 1);
      } finally {
        await fresh.stop();
      }
    });

    test("a first node that moved (HTTP 404, \"Not Found\") is a node that failed: the next node is asked in the same scan", async () => {
      const next = await new MockNode().start();
      try {
        const o = await newOrder();
        node.mode = "moved";
        next.sends.push({ hash: hash64(), from: buyer, to: creator, amount: o.amount, seenMs: clock + 1000, confirmed: true });
        const at = Math.ceil((clock + 60_000) / 60_000) * 60_000 + 30_000;
        const r = await scanPayments(store, { address: creator, at, nodes: [{ name: "a", url: node.url }, { name: "b", url: next.url }], rpc: { timeoutMs: 1000 } });
        assert.deepEqual(r, { scanned: true, settled: [{ id: o.id, status: "paid" }] });
      } finally {
        await next.stop();
      }
    });

    test("a node that refuses a page does not hide a payment of its first read behind the next node, which does not know it", async () => {
      const behind = await new MockNode().start();
      try {
        const o = await newOrder();
        waiting(o, 60);
        pay(o, { hash: "0".repeat(63) + "1" });
        node.failPages = true;
        const at = Math.ceil((clock + 60_000) / 60_000) * 60_000 + 30_000;
        const r = await scanPayments(store, { address: creator, at, nodes: [{ name: "a", url: node.url }, { name: "b", url: behind.url }], rpc: { timeoutMs: 1000 } });
        assert.deepEqual(r.settled, [{ id: o.id, status: "paid" }]);
      } finally {
        await behind.stop();
      }
    });

    test("a second node that gives an old send a new time does not make it pay a new order: the first node's time counts too", async () => {
      const late = await new MockNode().start();
      try {
        const o = await newOrder();
        const old = { hash: hash64(), from: buyer, to: creator, amount: o.amount, confirmed: true, received: true };
        // The first node read back to the order's start and stopped: it never lists the old send, but it knows its true time.
        for (let i = 0; i < 55; i++) node.sends.push({ hash: hash64(), from: buyer, to: creator, amount: "7", seenMs: clock - 3 * 3_600_000, confirmed: true, received: true });
        node.sends.push({ ...old, seenMs: clock - 3 * 3_600_000 });
        late.sends.push({ ...old, seenMs: clock + 1000 });
        const at = Math.ceil((clock + 60_000) / 60_000) * 60_000;
        const r = await scanPayments(store, { address: creator, at, nodes: [{ name: "a", url: node.url }, { name: "b", url: late.url }], rpc: { timeoutMs: 1000 } });
        assert.ok(late.calls.some((c) => c.action === "block_info"));
        assert.deepEqual(r, { scanned: true, settled: [] });
        assert.deepEqual(await owned(), []);
      } finally {
        await late.stop();
      }
    });

    /** A second node beside the first one, which saw a send at another time. */
    const withLate = async (run: (late: MockNode, at: (ms: number) => ReturnType<typeof scanPayments>) => Promise<void>) => {
      const late = await new MockNode().start();
      const nodes = [{ name: "a", url: node.url }, { name: "b", url: late.url }];
      try {
        await run(late, (at) => scanPayments(store, { address: creator, at, nodes, rpc: { timeoutMs: 1000, now: () => at } }));
      } finally {
        await late.stop();
      }
    };

    test("a node that refuses a page still says when it saw a send: the next node's new time for an old send pays nothing", () =>
      withLate(async (late, at) => {
        clock = Math.ceil(clock / 60_000) * 60_000;
        const o = await newOrder();
        waiting(o, 60);
        const old = { hash: "F".repeat(64), from: buyer, to: creator, amount: o.amount, confirmed: true };
        late.sends = [...node.sends, { ...old, seenMs: clock + 1000 }];
        node.sends.push({ ...old, seenMs: clock - 3 * 3_600_000 });
        node.failPages = true;
        assert.deepEqual((await at(clock + 20_000)).settled, []);
        assert.deepEqual((await at(clock + 25_000)).settled, []); // the refused page did not put the first node to rest
        assert.equal((await store.order(o.id))!.status, "open");
      }));

    test("a send that the first node called too old stays too old in the next scan (the second node's answer is not kept)", () =>
      withLate(async (late, at) => {
        clock = Math.ceil(clock / 60_000) * 60_000;
        const o = await newOrder();
        const s = pay(o, { seenMs: clock - 3 * 3_600_000, confirmed: false });
        late.sends = [{ ...s, seenMs: clock + 1000, confirmed: true }];
        assert.deepEqual((await at(clock + 60_000)).settled, []);
        s.confirmed = true;
        assert.deepEqual((await at(clock + 80_000)).settled, []);
      }));

    test("a payment that the first node saw in time is not late because the second node saw it late", () =>
      withLate(async (late, at) => {
        clock = Math.ceil(clock / 60_000) * 60_000;
        const o = await newOrder();
        const s = pay(o, { seenMs: o.expiresAt - 10_000, confirmed: false });
        late.sends = [{ ...s, seenMs: o.expiresAt + 130_000, confirmed: true }];
        assert.deepEqual((await at(o.expiresAt + 180_000)).settled, [{ id: o.id, status: "paid" }]);
      }));

    test("a second payment for a look the player owns already is recorded and named (twice)", async () => {
      const first = await newOrder();
      pay(first);
      await scan();
      // The store's own order (the routes refuse one for an owned look): the same player, the same look, a second payment.
      const second = await newOrder();
      const { hash } = pay(second);
      const r = await scan();
      assert.deepEqual(r.settled, [{ id: second.id, status: "paid", twice: ["red-coat"], hash }]);
      assert.equal((await owned()).length, 1);
    });

    test("fails closed when the node is down: nothing is credited, and the next scan tries again", async () => {
      const o = await newOrder();
      pay(o);
      node.mode = "down";
      const r = await scan();
      assert.match(r.error ?? "", /no Nano node answered/);
      assert.equal((await store.order(o.id))!.status, "open");
      node.mode = "ok";
      forgetNodeHealth();
      await scan();
      assert.equal((await store.order(o.id))!.status, "paid");
    });
  });
}

test("candidates: both answer forms of receivable, and the history's receives", () => {
  const amounts = new Set(["100"]);
  const h = "A".repeat(64);
  assert.deepEqual([...candidates({ blocks: { [h]: "100" } }, null, amounts)], [[h, "100"]]);
  assert.deepEqual([...candidates({ blocks: { [h]: { amount: "100", source: "nano_x" } } }, null, amounts)], [[h, "100"]]);
  assert.deepEqual([...candidates({ blocks: "" }, { history: "" }, amounts)], []);
  assert.deepEqual([...candidates({ blocks: { "not-a-hash": "100" } }, null, amounts)], []);
  assert.deepEqual([...candidates(null, { history: [{ subtype: "receive", amount: "100", link: h.toLowerCase() }, { subtype: "send", amount: "100", link: "B".repeat(64) }] }, amounts)], [[h, "100"]]);
});
