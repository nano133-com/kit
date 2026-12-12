// "Unmatched payments" in the admin: the route (POST unmatched, only when the game gives the read; the owner only, from the game's own page, limited; the
// oldest order's time as `since`; the chain's mark of a payment sent back, only when the read's sends make it safe) and the Sales tab's "Payment with no
// sale" (hidden until the game gives the read; it asks nothing until "Check the address"; it draws text only; "Could not read" when the read failed; a
// chain's mark reads the summary again). The panel runs in a fake DOM (happy-dom) against the REAL handler and the memory store.
import assert from "node:assert/strict";
import test, { before } from "node:test";
import { Window } from "happy-dom";
import { ADMIN_LIMITS, createAdminHandler, createMemoryStore, type AdminSession } from "../src/admin/index.js";
import type { OrderRow } from "../src/admin/summary.js";
import type { UnmatchedResult } from "../src/shop/unmatched.js";
import { timeAgo } from "../src/admin/panel/format.js";

const OWNER = `nano_1${"a".repeat(59)}`;
const OTHER = `nano_3${"b".repeat(59)}`;
const ORIGIN = "https://game.example";
const NOW = 1_800_000_000_000;
const RAW_02 = (2n * 10n ** 29n).toString();
const KINDS: Record<string, AdminSession> = {
  owner: { address: OWNER, createdAt: NOW - 1000, via: "wallet" },
  nanoterra_login: { address: OWNER, createdAt: NOW - 1000, via: "nanoterra" },
  other_wallet: { address: OTHER, createdAt: NOW - 1000, via: "wallet" },
};
const order = (id: string, createdAt: number, status = "paid"): OrderRow => ({ id, player: OTHER, lookId: "mint-cap", usd: "0.25", amountRaw: RAW_02, status, createdAt, expiresAt: createdAt + 900_000, paidAt: createdAt + 1000, payer: OTHER, hash: `H${id}` });
const HASH = "A".repeat(64);
const LISTED: UnmatchedResult = { read: true, payments: [{ hash: HASH, sender: OTHER, amountRaw: RAW_02, xno: "0.2", at: NOW - 60_000, sentBack: false }], since: NOW - 5000, entries: 12, more: false, waiting: 1 };

function make(over: { unmatched?: ((now: number, since: number | null) => Promise<unknown>) | null; orders?: OrderRow[]; limit?: boolean } = {}) {
  const calls: (number | null)[] = [];
  const store = createMemoryStore({ orders: over.orders ?? [order("o1", NOW - 5000), order("o2", NOW - 9000, "paid_late"), order("o3", NOW - 100, "open")] });
  const unmatched = over.unmatched === null ? undefined : (over.unmatched ?? (async (_now: number, since: number | null) => (calls.push(since), LISTED)));
  const handler = createAdminHandler({
    store,
    defaults: { character: "nanoterra", signin: "exchange" },
    owner: OWNER,
    session: async (req) => KINDS[/admin=([a-z_]+)/.exec(req.headers.get("Cookie") ?? "")?.[1] ?? ""] ?? null,
    now: () => NOW,
    ...(over.limit ? {} : { limit: () => true }),
    ...(unmatched ? { unmatched } : {}),
  });
  const post = (who: string | null, headers: Record<string, string> = { Origin: ORIGIN }, method = "POST") =>
    handler.handle(new Request(`${ORIGIN}/api/admin/unmatched`, { method, headers: { ...headers, ...(who ? { Cookie: `admin=${who}` } : {}) }, body: method === "POST" ? "{}" : undefined }));
  return { handler, calls, post, store };
}

test("the route exists only when the game gives the read; the summary says so", async () => {
  const none = make({ unmatched: null });
  assert.equal(none.handler.routes.some((r) => r.path.endsWith("/unmatched")), false);
  assert.equal((await none.post("owner"))!.status, 404);
  const s1 = await (await none.handler.handle(new Request(`${ORIGIN}/api/admin/summary`, { headers: { Cookie: "admin=owner" } })))!.json();
  assert.equal(s1.canListUnmatched, undefined);
  const { handler } = make();
  assert.deepEqual(handler.routes.filter((r) => r.path.endsWith("/unmatched")), [{ method: "POST", path: "/api/admin/unmatched" }]);
  const s2 = await (await handler.handle(new Request(`${ORIGIN}/api/admin/summary`, { headers: { Cookie: "admin=owner" } })))!.json();
  assert.equal(s2.canListUnmatched, true);
});

test("the owner's POST from the game's page gets the list, with the oldest order's time as `since` (null with no order)", async () => {
  const { post, calls } = make();
  const res = (await post("owner"))!;
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { unmatched: LISTED });
  assert.deepEqual(calls, [NOW - 9000]);
  const empty = make({ orders: [] });
  assert.equal((await empty.post("owner"))!.status, 200);
  assert.deepEqual(empty.calls, [null]);
});

test("a visitor who is not the owner, a GET, another page and a missing Origin are refused, and the nodes are never asked", async () => {
  const { post, calls } = make();
  assert.equal((await post(null))!.status, 401);
  assert.equal((await post("other_wallet"))!.status, 403);
  assert.equal((await post("nanoterra_login"))!.status, 403);
  assert.equal((await post("owner", { Origin: ORIGIN }, "GET"))!.status, 405);
  assert.equal((await post("owner", { Origin: "https://evil.example" }))!.status, 403);
  assert.equal((await post("owner", { "Sec-Fetch-Site": "cross-site" }))!.status, 403);
  assert.equal((await post("owner", {}))!.status, 403);
  assert.deepEqual(calls, []);
});

test("the read is limited: after ADMIN_LIMITS.unmatched.limit in a minute, 429 and no more reads", async () => {
  const { post, calls } = make({ limit: true });
  for (let i = 0; i < ADMIN_LIMITS.unmatched.limit; i++) assert.equal((await post("owner"))!.status, 200);
  assert.equal((await post("owner"))!.status, 429);
  assert.equal(calls.length, ADMIN_LIMITS.unmatched.limit);
});

test("a fault in the game's read gives the plain 500", async () => {
  const { post } = make({ unmatched: async () => Promise.reject(new Error("SECRET detail")) });
  const res = (await post("owner"))!;
  assert.equal(res.status, 500);
  assert.doesNotMatch(await res.text(), /SECRET/);
});

// ---- the automatic mark (0.21.0): the read's own sends mark a payment to send back as sent by "chain", only when that is safe ----

const THIRD = `nano_1${"c".repeat(59)}`;
const RAW_03 = (3n * 10n ** 29n).toString();
/** A read that saw these sends from the game's address (the shop's read gives `sends` once it is asked to; see W/impl/CONTRACT-server.md). */
const readWith = (sends: unknown[]) => async (_now: number, since: number | null) => ({ ...LISTED, since, sends });
const late = (id: string, over: Partial<OrderRow> = {}): OrderRow => ({ ...order(id, NOW - 9000, "paid_late"), paidAt: NOW - 8000, ...over });
const summaryOf = async (handler: ReturnType<typeof make>["handler"]) => (await (await handler.handle(new Request(`${ORIGIN}/api/admin/summary`, { headers: { Cookie: "admin=owner" } })))!.json()) as import("../src/admin/index.js").AdminSummary;

test("the chain's mark: the owner's send to the payer, of exactly the amount, after the payment, marks that late payment sent by chain at the send's time; the answer says which and carries no sends", async () => {
  const { post, store, handler } = make({ orders: [late("L1")], unmatched: readWith([{ to: OTHER, amountRaw: RAW_02, at: NOW - 3000, paired: false, hash: "S".repeat(64) }]) });
  const res = (await post("owner"))!;
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.marked, ["L1"]);
  assert.equal("sends" in body.unmatched, false, "the panel gets the list as before, without the owner's sends");
  assert.deepEqual(body.unmatched.payments, LISTED.read ? LISTED.payments : []);
  assert.deepEqual(store.marks.get("L1"), { id: "L1", sent: true, at: NOW - 3000, by: "chain" });
  const s = await summaryOf(handler);
  assert.deepEqual([s.late[0].sent, s.late[0].sentAt, s.late[0].sentBy], [true, NOW - 3000, "chain"]);
  assert.equal(s.totals.sendBack.count, 0);
  // A second read marks nothing new.
  assert.equal("marked" in (await (await post("owner"))!.json()), false);
});

test("the chain's mark is skipped whenever the data is not safe: another amount, another address, a send before the payment, a send with no time, a send the read paired with an unmatched payment", async () => {
  const sends = [
    { to: OTHER, amountRaw: RAW_03, at: NOW - 3000 },
    { to: THIRD, amountRaw: RAW_02, at: NOW - 3000 },
    { to: OTHER, amountRaw: RAW_02, at: NOW - 8001 },
    { to: OTHER, amountRaw: RAW_02, at: null },
    { to: OTHER, amountRaw: RAW_02, at: NOW - 3000, paired: true },
    { to: "nano_bad", amountRaw: RAW_02, at: NOW - 3000 },
    { to: OTHER, amountRaw: "0", at: NOW - 3000 },
    "junk",
  ];
  const { post, store } = make({ orders: [late("L1")], unmatched: readWith(sends) });
  const body = await (await post("owner"))!.json();
  assert.equal(body.marked, undefined);
  assert.equal(store.marks.size, 0);
});

test("the chain never marks two payments from one send: two late payments of one amount by one payer, or a late payment and a sale of that amount, are left to the owner's key", async () => {
  const send = { to: OTHER, amountRaw: RAW_02, at: NOW - 100 };
  const two = make({ orders: [late("L1"), late("L2", { paidAt: NOW - 7000, hash: "HL2" })], unmatched: readWith([send, send]) });
  assert.equal((await (await two.post("owner"))!.json()).marked, undefined);
  assert.equal(two.store.marks.size, 0);
  // The sale may be the one the owner refunded: the send is ambiguous.
  const sale = make({ orders: [late("L1"), order("S1", NOW - 6000)], unmatched: readWith([send]) });
  assert.equal((await (await sale.post("owner"))!.json()).marked, undefined);
  // Another payer's late payment of the same amount is no reason to skip: each payer is a group of its own.
  const apart = make({ orders: [late("L1"), late("L3", { payer: THIRD, player: THIRD, hash: "HL3" })], unmatched: readWith([send]) });
  assert.deepEqual((await (await apart.post("owner"))!.json()).marked, ["L1"]);
});

test("the chain never changes the owner's word: a payment the owner marked keeps its mark, and one the owner undid stays not sent", async () => {
  const send = { to: OTHER, amountRaw: RAW_02, at: NOW - 100 };
  const undone = make({ orders: [late("L1")], unmatched: readWith([send]) });
  await undone.store.markSentBack({ id: "L1", sent: false, at: NOW - 50, by: "owner" });
  assert.equal((await (await undone.post("owner"))!.json()).marked, undefined);
  assert.deepEqual(undone.store.marks.get("L1"), { id: "L1", sent: false, at: NOW - 50, by: "owner" });
  const marked = make({ orders: [late("L1")], unmatched: readWith([send]) });
  await marked.store.markSentBack({ id: "L1", sent: true, at: NOW - 60, by: "owner" });
  assert.equal((await (await marked.post("owner"))!.json()).marked, undefined);
  assert.deepEqual(marked.store.marks.get("L1"), { id: "L1", sent: true, at: NOW - 60, by: "owner" });
});

test("no chain mark without the data: a read with no sends answers exactly as before, a read that failed marks nothing, and a store with no marks is never asked to write", async () => {
  const plain = make({ orders: [late("L1")] });
  assert.deepEqual(await (await plain.post("owner"))!.json(), { unmatched: LISTED });
  const failed = make({ orders: [late("L1")], unmatched: async () => ({ read: false, error: "No node answered.", sends: [{ to: OTHER, amountRaw: RAW_02, at: NOW - 100 }] }) });
  assert.equal((await (await failed.post("owner"))!.json()).marked, undefined);
  assert.equal(failed.store.marks.size, 0);
  const memory = createMemoryStore({ orders: [late("L1")] });
  const store = { readSettings: memory.readSettings, saveSettings: memory.saveSettings, summary: memory.summary };
  const handler = createAdminHandler({ store, defaults: { character: "nanoterra", signin: "exchange" }, owner: OWNER, session: async () => KINDS.owner, now: () => NOW, limit: () => true, unmatched: readWith([{ to: OTHER, amountRaw: RAW_02, at: NOW - 100 }]) });
  const res = await (await handler.handle(new Request(`${ORIGIN}/api/admin/unmatched`, { method: "POST", headers: { Origin: ORIGIN }, body: "{}" })))!.json();
  assert.equal(res.marked, undefined);
  assert.equal("sends" in res.unmatched, false);
});

// ---- the panel: "Payment with no sale" in the Sales tab (0.21.0; the Overview's "Unmatched payments" before) ----

let mountAdmin: typeof import("../src/admin/panel/index.js").mountAdmin;
let win: Window;
before(async () => {
  win = new Window({ url: ORIGIN });
  Object.assign(globalThis, { document: win.document, window: win, HTMLElement: win.HTMLElement, Node: win.Node, Event: win.Event });
  ({ mountAdmin } = await import("../src/admin/panel/index.js"));
});

function mount(over: Parameters<typeof make>[0] = {}) {
  const { handler, store } = make(over);
  const sent: { method: string; path: string }[] = [];
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), ORIGIN);
    sent.push({ method: init?.method ?? "GET", path: url.pathname });
    const headers = new Headers(init?.headers);
    headers.set("Cookie", "admin=owner");
    if ((init?.method ?? "GET") === "POST") headers.set("Origin", ORIGIN);
    return (await handler.handle(new Request(url, { method: init?.method ?? "GET", headers, body: init?.body as string | undefined }))) ?? new Response("{}", { status: 404 });
  }) as typeof globalThis.fetch;
  const root = win.document.createElement("div") as unknown as HTMLElement;
  win.document.body.append(root as unknown as Node);
  const mounted = mountAdmin(root, { looks: [], fetch, signIn: () => undefined, signOut: async () => undefined });
  return { root, mounted, sent, store };
}
const tick = () => new Promise((r) => setTimeout(r, 10));
const words = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const card = (root: Element) => root.querySelector(".adm-stray") as HTMLElement;
const checkKey = (root: Element) => card(root).querySelector(".adm-foot .bk") as HTMLButtonElement;

test("panel: \"Payment with no sale\" sits in the Sales tab; it reads nothing until \"Check the address\", then lists each payment as a row that folds open, as text", async () => {
  const { root, mounted, sent } = mount();
  await mounted.ready;
  const el = card(root);
  assert.ok(el && !el.hidden);
  assert.ok((root.querySelector("#n133-panel-orders") as HTMLElement).contains(el), "in the Sales tab");
  assert.equal(root.querySelectorAll('[role="tab"]').length, 5, "no sixth tab");
  assert.equal(words(el.querySelector(".cd-sign")), "Payment with no sale");
  assert.equal(el.getAttribute("aria-labelledby"), el.querySelector(".cd-sign")!.id);
  assert.equal(words(el.querySelector(".adm-sumline > p")), "Not checked yet");
  // The why sits behind the "?" tip, word for word.
  assert.equal(el.querySelector(".adm-q")!.getAttribute("aria-label"), "About a payment with no sale");
  assert.match(words(el.querySelector(".adm-tip")), /^A payment to your address that matches no sale\. Check it before you send it back\. The check reads the last 200 entries of your address, since the first sale\.$/);
  assert.equal(words(checkKey(root)), "Check the address");
  assert.ok(!sent.some((c) => c.path.endsWith("/unmatched")), "the normal load asks no node");
  checkKey(root).click();
  await tick();
  assert.deepEqual(sent.filter((c) => c.path.endsWith("/unmatched")), [{ method: "POST", path: "/api/admin/unmatched" }]);
  assert.equal(words(checkKey(root)), "Check again", "after a read the key says Check again");
  assert.equal(checkKey(root).style.getPropertyValue("--bk-strip") !== "", true, "a block key with its strip");
  // The sum line: what was found, and what a waiting sale may still take.
  assert.deepEqual([...el.querySelectorAll(".adm-sumline > p > span")].map(words), ["1 found", "1 may still pay a waiting sale"]);
  assert.match(words(el.querySelector(".adm-tip")), /the last 12 entries of your address/);
  const rows = el.querySelectorAll(".adm-list > li");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].getAttribute("data-hash"), HASH);
  const fold = rows[0].querySelector("details.adm-fold-row.adm-fold-row--3") as HTMLDetailsElement;
  assert.ok(fold.open, "the first payment is open, as the design draws it");
  // The row: the amount with 4 decimals (decision D4), when, and the sender short.
  assert.equal(words(fold.querySelector(".adm-cell--amt > b.adm-exact")), "0.2000 XNO");
  assert.equal(words(fold.querySelector(".adm-cell--amt > small")), timeAgo(NOW - 60_000), "when (the browser's clock)");
  assert.equal(words(fold.querySelector(".adm-cell--who > small.nt-mono")), "nano_3bbbb…bbbbbb");
  // Open: From and Block in full, each with its Copy key.
  const more = [...fold.querySelectorAll(".adm-more > p")];
  assert.deepEqual(more.map((p) => words(p.querySelector(".adm-k"))), ["From", "Block"]);
  assert.equal(words(more[0].querySelector(".nt-mono")), OTHER);
  assert.equal(more[0].querySelector(".copy-key")!.getAttribute("aria-label"), "Copy the address it came from");
  assert.equal(words(more[1].querySelector(".nt-mono")), HASH);
  assert.equal(more[1].querySelector(".copy-key")!.getAttribute("aria-label"), "Copy the block");
  assert.equal(el.querySelector(".nt-tag--ok"), null, "not sent back");
  mounted.destroy();
});

test("panel: a payment that a send of its amount to its sender followed has the tag \"Sent back\"; none found and no sale yet say so", async () => {
  let answer: unknown = { ...LISTED, payments: [{ ...LISTED.payments[0], sentBack: true }], waiting: 0 };
  const { root, mounted } = mount({ unmatched: async () => answer });
  await mounted.ready;
  checkKey(root).click();
  await tick();
  assert.equal(words(card(root).querySelector(".adm-cell--amt > small .bk-tag.nt-tag--ok")), "Sent back");
  assert.deepEqual([...card(root).querySelectorAll(".adm-sumline > p > span")].map(words), ["1 found"], "no waiting sale: no second fact");
  answer = { ...LISTED, payments: [], waiting: 0, more: true };
  checkKey(root).click();
  await tick();
  assert.deepEqual([...card(root).querySelectorAll(".adm-sumline > p > span")].map(words), ["None found", "Older entries were not read"]);
  assert.ok((card(root).querySelector(".adm-list") as HTMLElement).hidden);
  answer = { ...LISTED, payments: [], since: null };
  checkKey(root).click();
  await tick();
  assert.equal(words(card(root).querySelector(".adm-sumline > p")), "No sale yet, so no payment can be compared with one.");
  mounted.destroy();
});

test("panel: a read that failed says \"Could not read\" and lists nothing; data is drawn as text, never as HTML", async () => {
  let answer: unknown = { read: false, error: "no Nano node answered" };
  const { root, mounted } = mount({ unmatched: async () => answer });
  await mounted.ready;
  checkKey(root).click();
  await tick();
  assert.match(words(card(root)), /Could not read your address\. Nothing is listed\./);
  assert.equal(card(root).querySelectorAll(".adm-list > li").length, 0);
  answer = { ...LISTED, payments: [{ ...LISTED.payments[0], xno: "<img src=x onerror=alert(1)>", hash: "<b>bold</b>" }] };
  checkKey(root).click();
  await tick();
  assert.equal(card(root).querySelectorAll("img, .adm-list b:not(.adm-exact)").length, 0);
  assert.match(words(card(root)), /<img src=x onerror=alert\(1\)> XNO/);
  assert.match(words(card(root)), /<b>bold<\/b>/);
  mounted.destroy();
});

test("panel: too many checks says the server's words; a game that gives no read has no panel, and the sales take the whole width", async () => {
  const limited = mount({ limit: true });
  await limited.mounted.ready;
  for (let i = 0; i <= ADMIN_LIMITS.unmatched.limit; i++) {
    checkKey(limited.root).click();
    await tick();
  }
  assert.equal(words(card(limited.root).querySelector(".adm-sumline > p")), "Too many checks. Wait a minute.");
  limited.mounted.destroy();
  const { root, mounted } = mount({ unmatched: null });
  await mounted.ready;
  assert.ok(card(root).hidden);
  assert.ok(root.querySelector(".adm-sales")!.classList.contains("adm-sales--wide"));
  mounted.destroy();
});

test("panel: when the read marks a payment to send back as sent (the chain's mark), the summary is read again and Send back follows", async () => {
  const THIRD_PAYER = `nano_1${"d".repeat(59)}`;
  const { root, mounted, sent } = mount({
    orders: [late("L1"), late("L2", { payer: THIRD_PAYER, player: THIRD_PAYER, amountRaw: RAW_03, hash: "HL2" })],
    unmatched: readWith([{ to: OTHER, amountRaw: RAW_02, at: NOW - 3000, paired: false }]),
  });
  await mounted.ready;
  const back = root.querySelector(".adm-sendback") as HTMLElement;
  assert.equal(back.querySelectorAll(".adm-sb").length, 2);
  const reads = () => sent.filter((c) => c.path.endsWith("/summary")).length;
  const before = reads();
  checkKey(root).click();
  await tick();
  await tick();
  assert.equal(reads(), before + 1, "one new read of the summary");
  assert.deepEqual([...back.querySelectorAll(".adm-sb")].map((li) => li.getAttribute("data-id")), ["L2"]);
  const fold = back.querySelector("details.adm-sent") as HTMLElement;
  assert.equal(fold.hidden, false);
  assert.match(words(fold.querySelector(".adm-row")), /Seen on the chain/);
  // A read that marks nothing reads nothing more.
  const after = reads();
  checkKey(root).click();
  await tick();
  await tick();
  assert.equal(reads(), after);
  mounted.destroy();
});

test("panel: the chain's mark of the only payment to send back keeps Send back on the page with its Undo; the Undo is the owner's word, kept by the store", async () => {
  const { root, mounted, sent, store } = mount({ orders: [late("L1")], unmatched: readWith([{ to: OTHER, amountRaw: RAW_02, at: NOW - 3000, paired: false }]) });
  await mounted.ready;
  const back = root.querySelector(".adm-sendback") as HTMLElement;
  assert.equal(back.querySelectorAll(".adm-sb").length, 1);
  checkKey(root).click();
  await tick();
  await tick();
  assert.deepEqual(store.marks.get("L1"), { id: "L1", sent: true, at: NOW - 3000, by: "chain" });
  // Nothing is left to send back, and the panel stays: the chain's mark can be wrong, so its Undo stays at hand (D2), after the reload it caused.
  assert.equal(back.hidden, false);
  assert.equal(back.querySelectorAll(".adm-sb").length, 0);
  assert.equal(words(back.querySelector(".adm-sumline > p")), "Nothing left to send back");
  const fold = back.querySelector("details.adm-sent") as HTMLDetailsElement;
  assert.deepEqual([fold.hidden, fold.open], [false, false]);
  assert.match(words(fold.querySelector(".adm-row")), /Seen on the chain/);
  const undo = fold.querySelector(".adm-row .bk") as HTMLButtonElement;
  assert.equal(words(undo), "Undo");
  undo.click();
  await tick();
  assert.deepEqual(sent.filter((c) => c.method === "POST").map((c) => c.path), ["/api/admin/unmatched", "/api/admin/sendback"]);
  assert.deepEqual(store.marks.get("L1"), { id: "L1", sent: false, at: NOW, by: "owner" }, "the owner's Undo replaces the chain's mark");
  assert.deepEqual([...back.querySelectorAll(".adm-sb")].map((li) => li.getAttribute("data-id")), ["L1"]);
  assert.equal(fold.hidden, true);
  // The chain never marks it again: the owner's key decides now.
  checkKey(root).click();
  await tick();
  await tick();
  assert.equal(store.marks.get("L1")?.sent, false);
  assert.equal(back.querySelectorAll(".adm-sb").length, 1);
  mounted.destroy();
});
