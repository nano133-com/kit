// The Sales tab (id "orders") in a fake DOM (happy-dom), against the REAL handler and the memory store: "Send back" (each payment with its exact amount
// and address in copy boxes, "I sent it" and its Undo through POST /sendback, the "Sent back" fold, the sort), "Sales" (the filters with their counts, the
// find, the sort, the rows that fold open, "Show 25 more", "Check payments"), and the tab's links (TabView.focus). "Payment with no sale" is
// admin-unmatched.test.ts. The mock is the design's final/sales.html.
import { $, LOOKS, NOW, ORIGIN, OTHER, OWNER, panel, text, tick, win } from "./admin-panel-harness.js";
import assert from "node:assert/strict";
import test from "node:test";
import { createAdminHandler, createMemoryStore, type AdminSummary, type AdminStore } from "../src/admin/index.js";
import type { CreditRow, OrderRow } from "../src/admin/summary.js";
import { FORGOTTEN } from "../src/shop/store.js";
import type { PanelCtx } from "../src/admin/panel/context.js";
import { dayTime } from "../src/admin/panel/format.js";
import { exactText, orderMatches } from "../src/admin/panel/orders.js";
import { salesView } from "../src/admin/panel/views/sales.js";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const THIRD = `nano_1${"c".repeat(59)}`;
/** "0.2414" XNO in raw. */
const raw = (xno: string) => {
  const [whole, frac = ""] = xno.split(".");
  return (BigInt(whole) * 10n ** 30n + BigInt(frac.padEnd(30, "0"))).toString();
};
const PLAYS = [{ id: "extra-round", name: "Extra round", priceUsd: 0.05, use: "round" }];

const order = (id: string, over: Partial<OrderRow> = {}): OrderRow => ({
  id,
  player: OTHER,
  lookId: "mint-cap",
  usd: "0.25",
  amountRaw: raw("0.2414"),
  status: "paid",
  createdAt: NOW - 2 * DAY,
  expiresAt: NOW - 2 * DAY + 900_000,
  paidAt: NOW - 2 * DAY + 60_000,
  payer: OTHER,
  hash: `HASH-${id}`,
  ...over,
});

/**
 * The game of these tests: 4 paid (one a round that left 1 ready, one paid by another wallet than the player's, one a round not used in time), 2 paid
 * late (a look yesterday, a round 3 days ago), 1 waiting, 1 expired. To send back: the two late payments and the round not used in time.
 */
function orders(): { orders: OrderRow[]; credits: CreditRow[] } {
  return {
    orders: [
      order("S1", { createdAt: NOW - HOUR - 60_000, paidAt: NOW - HOUR }),
      order("S2", { player: THIRD, payer: THIRD, lookId: "extra-round", kind: "play", usd: "0.05", amountRaw: raw("0.058"), createdAt: NOW - 3 * HOUR, paidAt: NOW - 3 * HOUR + 60_000 }),
      order("S3", { payer: THIRD, amountRaw: raw("0.2417"), createdAt: NOW - 2 * DAY, paidAt: NOW - 2 * DAY + 60_000 }),
      order("R1", { lookId: "extra-round", kind: "play", usd: "0.05", amountRaw: raw("0.0471"), createdAt: NOW - 40 * DAY, paidAt: NOW - 40 * DAY + 60_000 }),
      order("L1", { status: "paid_late", amountRaw: raw("0.2444"), createdAt: NOW - DAY - 60 * 60_000, expiresAt: NOW - DAY - 45 * 60_000, paidAt: NOW - DAY }),
      order("L2", { status: "paid_late", lookId: "extra-round", kind: "play", usd: "0.05", amountRaw: raw("0.0612"), payer: THIRD, player: THIRD, createdAt: NOW - 3 * DAY - HOUR, expiresAt: NOW - 3 * DAY - 45 * 60_000, paidAt: NOW - 3 * DAY }),
      order("W1", { status: "open", createdAt: NOW - 5 * 60_000, expiresAt: NOW + 10 * 60_000, paidAt: null, payer: null, hash: null }),
      order("E1", { status: "expired", createdAt: NOW - 9 * DAY, expiresAt: NOW - 9 * DAY + 900_000, paidAt: null, payer: null, hash: null }),
    ],
    credits: [
      { orderId: "S2", player: THIRD, playId: "extra-round", grantedAt: NOW - 3 * HOUR, expiresAt: NOW + 27 * DAY, usedAt: null },
      { orderId: "R1", player: OTHER, playId: "extra-round", grantedAt: NOW - 40 * DAY, expiresAt: NOW - 10 * DAY, usedAt: null },
    ],
  };
}

type Over = { orders?: OrderRow[]; credits?: CreditRow[]; check?: boolean; marks?: boolean; answer?: (path: string) => Response | null };

function make(over: Over = {}) {
  const data = orders();
  const memory = createMemoryStore({ orders: over.orders ?? data.orders, credits: over.credits ?? (over.orders ? [] : data.credits) });
  // A store that keeps no marks: no /sendback route, so no "I sent it".
  const store: AdminStore = over.marks === false ? { readSettings: memory.readSettings, saveSettings: memory.saveSettings, summary: memory.summary } : memory;
  const handler = createAdminHandler({
    store,
    defaults: { character: "nanoterra", signin: "exchange" },
    owner: OWNER,
    session: async () => ({ address: OWNER, createdAt: NOW - 1000, via: "wallet" }),
    now: () => NOW,
    limit: () => true,
    lookName: (id) => LOOKS.find((l) => l.id === id)?.name,
    plays: PLAYS,
    ...(over.check === false ? {} : { check: async () => ({ scanned: true, settled: [{ id: "S1" }] }) }),
  });
  const calls: { method: string; path: string; body?: unknown }[] = [];
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), ORIGIN);
    const method = init?.method ?? "GET";
    calls.push({ method, path: url.pathname, ...(init?.body ? { body: JSON.parse(String(init.body)) } : {}) });
    const forced = over.answer?.(url.pathname);
    if (forced) return forced;
    const headers = new Headers(init?.headers);
    if (method === "POST") headers.set("Origin", ORIGIN);
    return (await handler.handle(new Request(url, { method, headers, body: init?.body as string | undefined }))) ?? new Response("{}", { status: 404 });
  }) as typeof globalThis.fetch;
  return { memory, handler, calls, fetch };
}

/** The whole panel on the page, on the Sales tab. */
async function mount(over: Over = {}) {
  const m = make(over);
  const root = win.document.createElement("div") as unknown as HTMLElement;
  win.document.body.append(root as unknown as Node);
  const mounted = panel.mountAdmin(root, { looks: LOOKS, plays: PLAYS, fetch: m.fetch, signIn: () => undefined, signOut: async () => undefined });
  await mounted.ready;
  ($(root, "#n133-tab-orders") as HTMLButtonElement).click();
  const tab = $(root, "#n133-panel-orders");
  return { ...m, root, mounted, tab, back: $(tab, ".adm-sendback"), list: $(tab, ".adm-salelist") };
}

const words = (el: Element | null) => text(el).replace(/\s+/g, " ").trim();
const all = (el: Element, sel: string) => [...el.querySelectorAll(sel)] as HTMLElement[];
const sendRows = (back: Element) => all(back, ".adm-list > li.adm-sb");
const saleRows = (list: Element) => all(list, ".adm-list > li > details.adm-fold-row");
const looksOf = (list: Element) => saleRows(list).map((d) => words(d.querySelector(".adm-cell:not(.adm-cell--who):not(.adm-cell--amt) > b")));
const pressed = (list: Element) => all(list, ".adm-filters .bk[aria-pressed='true']").map(words);
const choose = (select: HTMLSelectElement, value: string) => {
  select.value = value;
  select.dispatchEvent(new win.Event("change", { bubbles: true }) as unknown as Event);
};
const typeInto = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new win.Event("input", { bubbles: true }) as unknown as Event);
};
/** Every text a Copy key put on the clipboard. */
const copied: string[] = [];
Object.defineProperty(globalThis.navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => void copied.push(t) } });

test("Sales: the design's root (a hidden h1, then Send back, Sales and Payment with no sale), each a paper panel with its sign", async () => {
  const { tab, mounted } = await mount();
  const root = tab.firstElementChild as HTMLElement;
  assert.equal(root.className, "", "the tab's root carries no class of another layout");
  assert.equal(words(root.querySelector(":scope > h1.adm-sr")), "Sales");
  const grid = root.querySelector(":scope > div.adm-sales") as HTMLElement;
  assert.deepEqual(
    [...grid.children].map((c) => c.className),
    ["cd-panel adm-panel adm-sendback", "cd-panel adm-panel adm-salelist", "cd-panel adm-panel adm-stray"],
  );
  assert.deepEqual([...grid.querySelectorAll(".cd-sign.cd-sign--hang")].map(words), ["Send back", "Sales", "Payment with no sale"]);
  for (const p of grid.children) assert.equal(p.getAttribute("aria-labelledby"), p.querySelector(".cd-sign")!.id);
  // A game with no read of the payments with no sale: the sales take the whole width.
  assert.equal((grid.querySelector(".adm-stray") as HTMLElement).hidden, true);
  assert.ok(grid.classList.contains("adm-sales--wide"));
  // Every key is a block key with a strip; the word "credit" is nowhere (decision D3).
  for (const b of all(grid, "button:not([data-not-bk])")) assert.ok(b.classList.contains("bk") && b.style.getPropertyValue("--bk-strip"), words(b) || b.getAttribute("aria-label")!);
  assert.doesNotMatch(text(grid), /credit/i);
  mounted.destroy();
});

test("Send back: one row per payment not sent (the late payments and the round not used in time), newest payment first, each with its tag, its day, the exact amount and the full address in copy boxes, and I sent it", async () => {
  const { back, mounted } = await mount();
  assert.equal(back.hidden, false);
  assert.deepEqual(all(back, ".adm-sumline > p > span").map(words), ["3 payments", "0.3527 XNO ≈ $0.35"]);
  assert.equal(words(back.querySelector(".adm-sumline b")), "0.3527 XNO");
  // The "?" tip: the one place that says the game holds no key.
  assert.equal(back.querySelector(".adm-q")!.getAttribute("aria-label"), "About sending back");
  assert.equal(
    words(back.querySelector(".adm-tip")),
    "The game holds no key, so it cannot send money. Send each amount from your own wallet to its address. Then press “I sent it”. The row moves to “Sent back”, where you can undo it.",
  );
  const rows = sendRows(back);
  assert.deepEqual(
    rows.map((r) => r.getAttribute("data-id")),
    ["L1", "L2", "R1"],
  );
  const heads = rows.map((r) => [words(r.querySelector(".adm-sb-head > b")), r.querySelector(".adm-sb-head > .bk-tag")!.className, words(r.querySelector(".adm-sb-head > .bk-tag")), words(r.querySelector(".adm-sb-head > small"))]);
  assert.deepEqual(heads, [
    ["Mint Cap", "bk-tag nt-tag--bad", "Paid late", `Paid ${dayTime(NOW - DAY, { mid: true })}`],
    ["Extra round", "bk-tag nt-tag--bad", "Paid late", `Paid ${dayTime(NOW - 3 * DAY, { mid: true })}`],
    ["Extra round", "bk-tag nt-tag--warn", "Not used in time", `Paid ${dayTime(NOW - 40 * DAY + 60_000, { mid: true })}`],
  ]);
  const first = rows[0];
  assert.equal(words(first.querySelector(".adm-copy--amt > .adm-exact")), "0.2444 XNO");
  assert.equal(words(first.querySelector(".adm-copy--amt > .adm-usd")), "≈ $0.25");
  const amountKey = first.querySelector(".adm-copy--amt > .bk.bk--icon.copy-key") as HTMLButtonElement;
  assert.equal(amountKey.getAttribute("aria-label"), "Copy the amount: 0.2444 XNO");
  assert.equal(amountKey.style.getPropertyValue("--bk-strip") !== "", true);
  assert.equal(words(first.querySelector(".adm-copy--to > .nt-mono")), OTHER, "the full address");
  assert.equal(first.querySelector(".adm-copy--to > .copy-key")!.getAttribute("aria-label"), "Copy the address");
  const done = first.querySelector(".bk.bk--s.adm-sb-done") as HTMLButtonElement;
  assert.equal(words(done), "I sent it");
  assert.equal(done.getAttribute("aria-label"), "I sent it: Mint Cap, 0.2444 XNO", "its name starts with its words");
  // A Copy key copies the summary's exact text.
  copied.length = 0;
  amountKey.click();
  (first.querySelector(".adm-copy--to > .copy-key") as HTMLButtonElement).click();
  await tick();
  assert.deepEqual(copied, ["0.2444", OTHER]);
  // Nothing is sent back yet: no "Sent back" fold.
  assert.equal(($(back, "details.adm-sent") as HTMLElement).hidden, true);
  mounted.destroy();
});

test("Send back: a copy box shows the exact amount padded to 4 decimals and copies it as the summary gives it; a row shows 4 decimals (decision D4)", async () => {
  assert.equal(exactText("0.5"), "0.5000");
  assert.equal(exactText("0.2414"), "0.2414");
  assert.equal(exactText("2"), "2.0000");
  assert.equal(exactText("0.24137"), "0.24137", "never rounded");
  assert.equal(exactText("0.000000000000000000000000000001"), "0.000000000000000000000000000001");
  const { back, list, mounted } = await mount({ orders: [order("L9", { status: "paid_late", amountRaw: raw("0.5"), usd: "0.5" }), order("S9", { amountRaw: raw("0.058"), usd: "0.05" })] });
  const row = sendRows(back)[0];
  assert.equal(words(row.querySelector(".adm-copy--amt > .adm-exact")), "0.5000 XNO");
  assert.equal(words(row.querySelector(".adm-copy--amt > .adm-usd")), "≈ $0.50");
  copied.length = 0;
  (row.querySelector(".adm-copy--amt > .copy-key") as HTMLButtonElement).click();
  await tick();
  assert.deepEqual(copied, ["0.5"]);
  assert.equal(words(saleRows(list)[0].querySelector(".adm-cell--amt > b.adm-exact")), "0.0580 XNO");
  assert.equal(words(saleRows(list)[0].querySelector(".adm-cell--amt > small")), "≈ $0.05");
  mounted.destroy();
});

test("Send back: \"I sent it\" posts the mark, draws the answer everywhere, moves the row to \"Sent back\" with Undo, and gives the focus to the next row; Undo brings it back", async () => {
  const { root, back, memory, calls, mounted } = await mount();
  const header = () => words(root.querySelector(".adm-top"));
  const before = header();
  const done = sendRows(back)[0].querySelector(".adm-sb-done") as HTMLButtonElement;
  done.click();
  await tick();
  const posts = calls.filter((c) => c.method === "POST");
  assert.deepEqual(posts, [{ method: "POST", path: "/api/admin/sendback", body: { id: "L1", sent: true } }]);
  assert.equal(calls.filter((c) => c.path.endsWith("/summary")).length, 1, "the answer's summary is drawn: no new read");
  assert.deepEqual(memory.marks.get("L1"), { id: "L1", sent: true, at: NOW, by: "owner" });
  assert.deepEqual(sendRows(back).map((r) => r.getAttribute("data-id")), ["L2", "R1"]);
  assert.deepEqual(all(back, ".adm-sumline > p > span").map(words), ["2 payments", "0.1083 XNO ≈ $0.10"]);
  assert.equal(win.document.activeElement, sendRows(back)[0].querySelector(".adm-sb-done"), "the focus goes to the next row's key");
  assert.equal(header(), before, "the header still reads the same summary");
  const fold = $(back, "details.adm-sent") as HTMLDetailsElement;
  assert.equal(fold.hidden, false);
  assert.equal(fold.open, false, "closed to its count");
  assert.equal(words(fold.querySelector("summary")), "Sent back1");
  const sentRow = fold.querySelector(".adm-list > li.adm-row") as HTMLElement;
  assert.equal(words(sentRow.querySelector(".adm-row-main > b")), "Mint Cap");
  assert.equal(words(sentRow.querySelector(".adm-row-main > small")), `Sent back ${dayTime(NOW, { mid: true })}`);
  assert.equal(words(sentRow.querySelector(".adm-row-end > b")), "0.2444 XNO");
  const undo = sentRow.querySelector(".bk.bk--s") as HTMLButtonElement;
  assert.equal(words(undo), "Undo");
  assert.equal(undo.getAttribute("aria-label"), "Undo: Mint Cap, 0.2444 XNO");
  undo.click();
  await tick();
  assert.deepEqual(calls.filter((c) => c.method === "POST").at(-1), { method: "POST", path: "/api/admin/sendback", body: { id: "L1", sent: false } });
  assert.equal(memory.marks.get("L1")?.sent, false, "the owner's Undo is kept");
  assert.deepEqual(sendRows(back).map((r) => r.getAttribute("data-id")), ["L1", "L2", "R1"]);
  assert.equal(fold.hidden, true, "nothing sent back now");
  mounted.destroy();
});

test("Send back: after the owner sends back the last one, the panel stays for its Undo; on a new page it is still there with the closed Sent back fold and Undo, and a game with nothing sent or to send back has no panel", async () => {
  const only = [order("L1", { status: "paid_late", paidAt: NOW - DAY })];
  const first = await mount({ orders: only });
  assert.equal(sendRows(first.back).length, 1);
  assert.equal(first.back.querySelector(".adm-listhead > .adm-sort")!.hasAttribute("hidden"), true, "one payment: no sort");
  (sendRows(first.back)[0].querySelector(".adm-sb-done") as HTMLButtonElement).click();
  await tick();
  assert.equal(first.back.hidden, false);
  assert.deepEqual(all(first.back, ".adm-sumline > p > span").map(words), ["Nothing left to send back"]);
  assert.equal(win.document.activeElement, first.back.querySelector("details.adm-sent > summary"), "the focus goes to Sent back");
  await first.mounted.reload();
  assert.equal(first.back.hidden, false, "a new read on the same page keeps it");
  first.mounted.destroy();
  // A new page: the mark is kept by the store, nothing is left to send back.
  const m = make({ orders: only });
  await m.memory.markSentBack({ id: "L1", sent: true, at: NOW, by: "owner" });
  const root = win.document.createElement("div") as unknown as HTMLElement;
  win.document.body.append(root as unknown as Node);
  const again = panel.mountAdmin(root, { looks: LOOKS, fetch: m.fetch, signIn: () => undefined, signOut: async () => undefined });
  await again.ready;
  // Every payment sent back keeps its Undo (D2), after a reload too: the panel says nothing is left, over the closed fold.
  const back = $(root, ".adm-sendback");
  assert.equal(back.hidden, false, "the panel stays for the Undo");
  assert.deepEqual(all(back, ".adm-sumline > p > span").map(words), ["Nothing left to send back"]);
  assert.equal(sendRows(back).length, 0);
  assert.equal((back.querySelector(".adm-list") as HTMLElement).hidden, true, "no payment to send back");
  assert.equal(back.querySelector(".adm-listhead > .adm-sort")!.hasAttribute("hidden"), true, "nothing to sort");
  const fold = $(back, "details.adm-sent") as HTMLDetailsElement;
  assert.deepEqual([fold.hidden, fold.open, words(fold.querySelector("summary"))], [false, false, "Sent back1"]);
  const undo = fold.querySelector(".adm-row .bk.bk--s") as HTMLButtonElement;
  assert.equal(words(undo), "Undo");
  undo.click();
  await tick();
  assert.equal(m.memory.marks.get("L1")?.sent, false, "the Undo of a mark made on another page");
  assert.deepEqual(sendRows(back).map((r) => r.getAttribute("data-id")), ["L1"]);
  assert.equal(fold.hidden, true);
  again.destroy();
  const none = await mount({ orders: [order("S1")] });
  assert.equal(none.back.hidden, true);
  none.mounted.destroy();
});

test("Send back: a refused press says the server's words in its row and keeps the row; a store that keeps no marks has no I sent it and no Undo", async () => {
  const { back, memory, mounted } = await mount();
  // The payment left the list since the page drew it (another page sold it, a new deploy): the server says 404.
  memory.orders.splice(memory.orders.findIndex((o) => o.id === "L1"), 1);
  const row = sendRows(back)[0];
  const done = row.querySelector(".adm-sb-done") as HTMLButtonElement;
  done.click();
  await tick();
  const say = row.querySelector(".adm-sb-say") as HTMLElement;
  assert.equal(say.hidden, false);
  assert.equal(words(say), "No payment to send back has this id. Reload the page.");
  assert.equal(say.getAttribute("role"), "status");
  assert.equal(done.disabled, false);
  assert.ok(row.isConnected, "the row stays");
  mounted.destroy();
  const plain = await mount({ marks: false });
  assert.equal(sendRows(plain.back).length, 3);
  assert.equal(plain.back.querySelector(".adm-sb-done"), null);
  assert.equal(
    words(plain.back.querySelector(".adm-tip")),
    "The game holds no key, so it cannot send money. Send each amount from your own wallet to its address.",
    "no words about a key that is not there",
  );
  plain.mounted.destroy();
});

test("Send back: a round no longer sold and the unused round of a player who deleted their data each have their tag; that player's sale names no address and has no Copy", async () => {
  const { back, list, mounted } = await mount({
    orders: [
      order("G1", { lookId: "gone-round", kind: "play", usd: "0.05", amountRaw: raw("0.0473"), createdAt: NOW - 5 * DAY, paidAt: NOW - 5 * DAY + 60_000 }),
      order("D1", { lookId: "extra-round", kind: "play", usd: "0.05", amountRaw: raw("0.0474"), player: FORGOTTEN, payer: THIRD, forgotUnused: NOW - DAY, createdAt: NOW - 2 * HOUR, paidAt: NOW - 2 * HOUR + 60_000 }),
    ],
    credits: [{ orderId: "G1", player: OTHER, playId: "gone-round", grantedAt: NOW - 5 * DAY, expiresAt: NOW + 20 * DAY, usedAt: null }],
  });
  const tags = sendRows(back).map((r) => [r.getAttribute("data-id"), r.querySelector(".adm-sb-head > .bk-tag")!.className, words(r.querySelector(".adm-sb-head > .bk-tag"))]);
  assert.deepEqual(tags, [
    ["D1", "bk-tag nt-tag--warn", "Player deleted their data"],
    ["G1", "bk-tag nt-tag--warn", "No longer sold"],
  ]);
  assert.equal(words(sendRows(back)[0].querySelector(".adm-copy--to > .nt-mono")), THIRD, "the payer's address: the payment goes back there");
  const gone = saleRows(list).find((r) => words(r.querySelector(".adm-cell > b")) === "Extra round")!;
  const who = gone.querySelector(".adm-cell--who > small") as HTMLElement;
  assert.equal(words(who), "Player deleted their data");
  assert.equal(who.classList.contains("nt-mono"), false, "words, not an address");
  const lines = all(gone, ".adm-more > p").map((p) => [words(p.querySelector(".adm-k")), words(p.querySelector(".adm-k + span")), p.querySelector(".copy-key")?.getAttribute("aria-label") ?? null]);
  assert.deepEqual(lines, [
    ["Player", "Player deleted their data", null],
    ["Paid from", THIRD, "Copy the address it came from"],
    ["Block", "HASH-D1", "Copy the block"],
  ]);
  assert.doesNotMatch(text(list), /deleted…/, "never a short address of the stand-in word");
  mounted.destroy();
});

test("Send back, decision D5: by the day paid (newest first, the default) or by the amount, in both directions", async () => {
  const { back, mounted } = await mount();
  const ids = () => sendRows(back).map((r) => r.getAttribute("data-id"));
  const select = back.querySelector(".adm-listhead .adm-sort select") as HTMLSelectElement;
  const way = back.querySelector(".adm-listhead .adm-sort .adm-sort-dir") as HTMLButtonElement;
  assert.equal(select.getAttribute("aria-label"), "Sort the payments to send back");
  assert.deepEqual([...select.options].map((o) => o.textContent), ["Date paid", "Amount"]);
  assert.equal(way.getAttribute("aria-label"), "Sort descending");
  assert.deepEqual(ids(), ["L1", "L2", "R1"]);
  way.click();
  assert.equal(way.getAttribute("aria-pressed"), "false");
  assert.deepEqual(ids(), ["R1", "L2", "L1"], "oldest first");
  choose(select, "amount");
  assert.deepEqual(ids(), ["L1", "L2", "R1"], "the largest first: 0.2444, 0.0612, 0.0471");
  way.click();
  assert.deepEqual(ids(), ["R1", "L2", "L1"]);
  // A new summary keeps the order the owner picked.
  await mounted.reload();
  assert.deepEqual(ids(), ["R1", "L2", "L1"]);
  mounted.destroy();
});

test("Sales: the filters (Paid, Paid late, Waiting, Expired) with their counts, Paid first; newest sale first and open; each row folds open to the player, the block and the rounds ready", async () => {
  const { list, mounted } = await mount();
  const filters = list.querySelector(".adm-listhead > .adm-filters") as HTMLElement;
  assert.equal(filters.getAttribute("role"), "group");
  assert.equal(filters.getAttribute("aria-label"), "Show sales");
  assert.deepEqual(all(filters, ".bk.bk--s").map(words), ["Paid 4", "Paid late 2", "Waiting 1", "Expired 1"]);
  assert.deepEqual(pressed(list), ["Paid 4"]);
  const search = list.querySelector("label.adm-search input.nt-field[type='search']") as HTMLInputElement;
  assert.equal(search.placeholder, "A look, an address or a block");
  assert.equal(words(list.querySelector("label.adm-search > .adm-sr")), "Find a sale");
  assert.deepEqual(looksOf(list), ["Mint Cap", "Extra round", "Mint Cap", "Extra round"]);
  const rows = saleRows(list);
  assert.deepEqual(rows.map((r) => r.open), [true, false, false, false], "the newest is open, as the design draws it");
  // A row: the look and its time, the player short, the amount with 4 decimals and its dollars.
  assert.equal(words(rows[0].querySelector(".adm-cell > small")), dayTime(NOW - HOUR));
  assert.equal(words(rows[0].querySelector(".adm-cell--who > small.nt-mono")), "nano_3bbbb…bbbbbb");
  assert.equal(words(rows[0].querySelector(".adm-cell--amt > b.adm-exact")), "0.2414 XNO");
  assert.equal(words(rows[0].querySelector(".adm-cell--amt > small")), "≈ $0.25");
  const detail = (r: Element) => all(r, ".adm-more > p").map((p) => [words(p.querySelector(".adm-k")), words(p.querySelector(".adm-k + span")), p.querySelector(".copy-key")?.getAttribute("aria-label") ?? null]);
  assert.deepEqual(detail(rows[0]), [
    ["Player", OTHER, "Copy the player's address"],
    ["Block", "HASH-S1", "Copy the block"],
  ]);
  assert.deepEqual(detail(rows[1]), [
    ["Player", THIRD, "Copy the player's address"],
    ["Block", "HASH-S2", "Copy the block"],
    ["Round", "1 ready", null],
  ]);
  assert.deepEqual(detail(rows[2])[1], ["Paid from", THIRD, "Copy the address it came from"], "paid from another wallet");
  // An open row stays open after a new read; the others stay closed.
  rows[1].open = true;
  rows[1].dispatchEvent(new win.Event("toggle") as unknown as Event);
  await mounted.reload();
  assert.deepEqual(saleRows(list).map((r) => r.open), [true, true, false, false]);
  // The other filters.
  (filters.querySelector("[data-filter='paid_late']") as HTMLButtonElement).click();
  assert.deepEqual(pressed(list), ["Paid late 2"]);
  assert.deepEqual(looksOf(list), ["Mint Cap", "Extra round"]);
  (filters.querySelector("[data-filter='open']") as HTMLButtonElement).click();
  assert.deepEqual(looksOf(list), ["Mint Cap"]);
  assert.deepEqual(all(saleRows(list)[0], ".adm-more > p .adm-k").map(words), ["Player"], "a waiting sale has no block yet");
  (filters.querySelector("[data-filter='expired']") as HTMLButtonElement).click();
  assert.equal(saleRows(list).length, 1);
  assert.equal(list.querySelector("button[data-filter='all']"), null, "no All key: the design has none");
  mounted.destroy();
});

test("Sales: find a look, an address or a block; it says how many match, or that none does; an empty filter says No sale here yet. The Sort shows only over 2 sales or more.", async () => {
  const { list, mounted } = await mount();
  const search = list.querySelector("input[type='search']") as HTMLInputElement;
  const found = list.querySelector(".adm-found") as HTMLElement;
  const none = list.querySelector(".adm-none") as HTMLElement;
  const sortHidden = (l: Element) => (l.querySelector(".adm-listhead > .adm-sort") as HTMLElement).hidden;
  assert.equal(found.hidden, true);
  assert.equal(sortHidden(list), false);
  typeInto(search, "EXTRA");
  assert.deepEqual(looksOf(list), ["Extra round", "Extra round"]);
  assert.equal(words(found), "2 of 4 match “EXTRA”.");
  assert.equal(found.getAttribute("role"), "status");
  assert.equal(sortHidden(list), false, "two sales: an order to choose");
  typeInto(search, THIRD.slice(0, 14));
  assert.deepEqual(looksOf(list), ["Extra round", "Mint Cap"], "the player's or the payer's address");
  typeInto(search, "hash-s3");
  assert.deepEqual(looksOf(list), ["Mint Cap"], "a block");
  assert.equal(sortHidden(list), true, "one sale: no sort, as Send back's");
  typeInto(search, "nothing-like-this");
  assert.equal(saleRows(list).length, 0);
  assert.equal(words(found), "No sale matches your search.");
  assert.equal(none.hidden, true);
  assert.equal(sortHidden(list), true, "no sale: no sort over the empty list");
  typeInto(search, "");
  assert.equal(found.hidden, true);
  assert.equal(saleRows(list).length, 4);
  assert.equal(sortHidden(list), false);
  mounted.destroy();
  const empty = await mount({ orders: [] });
  assert.equal(words(empty.list.querySelector(".adm-none")), "No sale here yet.");
  assert.equal((empty.list.querySelector(".adm-none") as HTMLElement).hidden, false);
  assert.equal((empty.list.querySelector(".adm-list") as HTMLElement).hidden, true);
  assert.equal(sortHidden(empty.list), true, "a game with no sale: no sort");
  empty.mounted.destroy();
});

test("orderMatches: a look's name or id, the player's or the payer's address, a block; upper or lower case does not matter; an empty search matches all", () => {
  const o = { id: "o", player: OTHER, lookId: "mint-cap", look: "Mint Cap", usd: "0.25", xno: "0.2", status: "paid", createdAt: 0, expiresAt: 0, paidAt: 0, payer: THIRD, hash: "ABC" };
  assert.ok(orderMatches(o, "MINT"));
  assert.ok(orderMatches(o, "mint-cap"));
  assert.ok(orderMatches(o, "abc"));
  assert.ok(orderMatches(o, OTHER.slice(0, 12).toUpperCase()));
  assert.ok(orderMatches(o, THIRD.slice(-8)));
  assert.ok(orderMatches(o, "  "));
  assert.ok(!orderMatches(o, "crown"));
  assert.ok(!orderMatches({ ...o, payer: null, hash: null }, "abc"));
});

test("Sales, decision D5: by time (newest first, the default), by amount, by name, in both directions", async () => {
  const { list, mounted } = await mount();
  const sort = list.querySelector(".adm-listhead > .adm-sort") as HTMLElement;
  const select = sort.querySelector("select") as HTMLSelectElement;
  const way = sort.querySelector(".adm-sort-dir") as HTMLButtonElement;
  assert.equal(select.getAttribute("aria-label"), "Sort the sales");
  assert.deepEqual([...select.options].map((o) => o.textContent), ["Time", "Amount", "Name"]);
  assert.equal(way.getAttribute("aria-pressed"), "true");
  const amounts = () => saleRows(list).map((r) => words(r.querySelector(".adm-cell--amt > b")));
  assert.deepEqual(amounts(), ["0.2414 XNO", "0.0580 XNO", "0.2417 XNO", "0.0471 XNO"]);
  way.click();
  assert.equal(way.getAttribute("aria-label"), "Sort ascending");
  assert.deepEqual(amounts(), ["0.0471 XNO", "0.2417 XNO", "0.0580 XNO", "0.2414 XNO"], "oldest first");
  choose(select, "amount");
  assert.equal(way.getAttribute("aria-label"), "Sort descending", "an amount starts with the largest");
  assert.deepEqual(amounts(), ["0.2417 XNO", "0.2414 XNO", "0.0580 XNO", "0.0471 XNO"]);
  choose(select, "name");
  assert.equal(way.getAttribute("aria-label"), "Sort ascending", "a name starts at A");
  assert.deepEqual(looksOf(list), ["Extra round", "Extra round", "Mint Cap", "Mint Cap"]);
  way.click();
  assert.deepEqual(looksOf(list), ["Mint Cap", "Mint Cap", "Extra round", "Extra round"]);
  mounted.destroy();
});

test("Sales: 6 rows first, then \"Show 25 more\" adds 25 at a time; a new filter starts again from 6", async () => {
  const many = Array.from({ length: 40 }, (_, i) => order(`P${String(i).padStart(2, "0")}`, { createdAt: NOW - (i + 1) * HOUR, paidAt: NOW - (i + 1) * HOUR + 60_000 }));
  const { list, mounted } = await mount({ orders: [...many, order("L1", { status: "paid_late" })] });
  const more = list.querySelector(".adm-foot > .bk") as HTMLButtonElement;
  assert.equal(saleRows(list).length, 6);
  assert.equal(words(more), "Show 25 more");
  assert.ok(more.style.getPropertyValue("--bk-strip"));
  more.click();
  assert.equal(saleRows(list).length, 31);
  assert.equal(words(more), "Show 9 more");
  more.click();
  assert.equal(saleRows(list).length, 40);
  assert.equal(more.hidden, true);
  (list.querySelector("[data-filter='paid_late']") as HTMLButtonElement).click();
  (list.querySelector("[data-filter='paid']") as HTMLButtonElement).click();
  assert.equal(saleRows(list).length, 6);
  mounted.destroy();
});

test("Sales: \"Check payments\" in the foot asks the game's check, says what it found and draws the answer's summary; the filter and the find stay; no check, no key", async () => {
  const { list, calls, mounted } = await mount();
  const check = [...list.querySelectorAll(".adm-foot > .bk")].find((b) => words(b) === "Check payments") as HTMLButtonElement;
  assert.ok(check && !check.hidden);
  assert.ok(check.querySelector("svg.icon-refresh"));
  (list.querySelector("[data-filter='paid_late']") as HTMLButtonElement).click();
  typeInto(list.querySelector("input[type='search']") as HTMLInputElement, "mint");
  check.click();
  await tick();
  assert.ok(calls.some((c) => c.method === "POST" && c.path === "/api/admin/check"));
  assert.equal(words(list.querySelector(".adm-said")), "Checked: 1 payment found.");
  assert.deepEqual(pressed(list), ["Paid late 2"]);
  assert.deepEqual(looksOf(list), ["Mint Cap"]);
  mounted.destroy();
  const none = await mount({ check: false });
  assert.equal([...none.list.querySelectorAll(".adm-foot > .bk")].find((b) => words(b) === "Check payments")?.hidden, true);
  none.mounted.destroy();
});

test("the tab's links (TabView.focus): sendback brings Send back into view; a state shows only it, clears the find, and lands on the list; all is the Paid list; another part is not the tab's", async () => {
  const m = make();
  const api = panel.createApi("/api/admin", m.fetch);
  let view: ReturnType<typeof salesView>;
  const ctx = { api, draw: (s: AdminSummary) => view.update(s), reload: async () => view.update(await api.get<AdminSummary>("/summary")) } as unknown as PanelCtx;
  view = salesView(ctx);
  win.document.body.append(view.el as unknown as Node);
  view.update(await api.get<AdminSummary>("/summary"));
  const list = view.el.querySelector(".adm-salelist") as HTMLElement;
  const back = view.el.querySelector(".adm-sendback") as HTMLElement;
  assert.equal(view.focus!("sendback"), true);
  assert.equal(win.document.activeElement, back, "the panel takes the focus (tabindex -1)");
  assert.equal(back.tabIndex, -1);
  typeInto(list.querySelector("input[type='search']") as HTMLInputElement, "nothing");
  assert.equal(view.focus!("paid_late"), true);
  assert.deepEqual(pressed(list), ["Paid late 2"]);
  assert.equal((list.querySelector("input[type='search']") as HTMLInputElement).value, "", "the find is cleared");
  assert.equal(saleRows(list).length, 2);
  assert.equal(win.document.activeElement, list);
  assert.equal(view.focus!("waiting"), true);
  assert.deepEqual(pressed(list), ["Waiting 1"]);
  assert.equal(view.focus!("open"), true);
  assert.deepEqual(pressed(list), ["Waiting 1"]);
  assert.equal(view.focus!("expired"), true);
  assert.deepEqual(pressed(list), ["Expired 1"]);
  assert.equal(view.focus!("all"), true);
  assert.deepEqual(pressed(list), ["Paid 4"]);
  assert.equal(view.focus!("n133-h-sales-list"), false, "an element's id: the shell finds it");
  view.el.remove();
});
