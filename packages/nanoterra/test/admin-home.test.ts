// The Home tab (tab id `overview`) in a fake DOM (happy-dom), against the REAL handler and the memory store: the design's two modes (concept C, "Setup,
// then run"; the mocks home-new.html, home-busy.html, home-maint.html). The Home agent of 0.21.0 owns this file: it holds Home's own tests, and Home's
// tests that used to sit in the shell's file (a key of Home that opens another tab). The page is test/admin-panel-harness.ts.
import assert from "node:assert/strict";
import test from "node:test";
// First: it puts the fake page on globalThis before the panel's modules load.
import { $, buttonWith, LOOKS, NOW, ORIGIN, OTHER, OWNER, RAW_02, panel, setup, strip, text, tick, win } from "./admin-panel-harness.js";
import { SETTING_KEYS, createAdminHandler, createMemoryStore, type AdminStatus, type AdminSummary } from "../src/admin/index.js";
import type { Look } from "../src/looks/index.js";
import type { MountOptions } from "../src/admin/panel/index.js";
import { day } from "../src/admin/panel/format.js";
import { bestSellers, homeMode, homeNotes, homeSteps, homeTitle, sendBackTask, sumDecimal } from "../src/admin/panel/overview.js";
import { PASSKEY_PREVIEW_NOTE } from "../src/player-signin/host.js";
import { blockStrip } from "../src/keys/strip.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** An XNO amount ("0.45") as raw units. */
const raw = (xno: string) => {
  const [whole, frac = ""] = xno.split(".");
  return BigInt(whole + frac.padEnd(30, "0")).toString();
};

// The kit's own warning lines (summary.ts KIT_NOTES), and the starter's two lines that every game copied.
const W_TEST = "Test mode is on (TEST_MODE). Pay screens say TEST MODE: DO NOT PAY.";
const W_TURNSTILE = "Turnstile is OFF: sign-in and orders are not checked for bots. Add a free Turnstile widget (see README).";
const W_NODES = "No NODE_API_KEY: payments are checked on public Nano nodes only, which promise no uptime.";
const W_FRIENDS = 'Friends list: add "nanoterraId" to game.config.json (your game\'s id on Nanoterra) after Nanoterra lists your game.';
const W_LATE = '1 payment came late. Send it back by hand from your wallet (see "Paid late").';
const W_ROUNDS = '1 paid round goes back to its payer. Send it back by hand from your wallet (see "To send back").';
const OWN_LINE = "The Shelf has no “off sale” word yet.";

const SHOP_LOOKS: Look[] = [
  ...LOOKS,
  { id: "ember-wings", name: "Ember Wings", priceUsd: 0.5, change: { body: "#ff7a3d" }, slots: { wings: "ember", trail: "#ffcf5a" } },
  { id: "gold-crown", name: "Gold Crown", priceUsd: 1, change: { body: "#7b5cff", hat: "crown", hatColor: "#ffd23f" } },
];
const PLAYS = [{ id: "extra-round", name: "Extra round", priceUsd: 0.25, use: "round" }];

type Row = Parameters<typeof createMemoryStore>[0] extends infer S ? (S extends { orders?: (infer O)[] } ? O : never) : never;
const sale = (id: string, lookId: string, xno: string, paidAt: number, over: Partial<Row> = {}): Row =>
  ({ id, player: OTHER, lookId, usd: "0.25", amountRaw: raw(xno), status: "paid", createdAt: paidAt - 60_000, expiresAt: paidAt + 60_000, paidAt, payer: OTHER, hash: `H${id}`, ...over }) as Row;

/** Seven paid sales: Mint Cap twice (0.2 each), Ember Wings (0.45), Gold Crown (0.9), and the round three times (0.23, 0.23, 0.058). 2.268 XNO, $2.55. */
const SALES: Row[] = [
  sale("o1", "mint-cap", "0.2", NOW - 5 * DAY),
  sale("o2", "mint-cap", "0.2", NOW - 4 * DAY),
  sale("o3", "ember-wings", "0.45", NOW - 3 * DAY, { usd: "0.50" }),
  sale("o4", "gold-crown", "0.9", NOW - 2 * DAY, { usd: "1.00" }),
  sale("o5", "extra-round", "0.23", NOW - DAY, { kind: "play" }),
  sale("o6", "extra-round", "0.23", NOW - 2 * HOUR, { kind: "play" }),
  sale("o7", "extra-round", "0.058", NOW - HOUR, { kind: "play", usd: "0.05" }),
];

type HomeOver = {
  orders?: Row[];
  credits?: Parameters<typeof createMemoryStore>[0] extends infer S ? (S extends { credits?: infer C } ? C : never) : never;
  status?: Partial<AdminStatus>;
  looks?: Look[];
  plays?: unknown;
  /** The paid-round rules are confirmed (a press a day ago). */
  confirmed?: boolean;
  options?: Partial<MountOptions>;
};

/** The panel on the real handler, with the game's own status, looks, plays and orders. */
function home(over: HomeOver = {}) {
  const looks = over.looks ?? SHOP_LOOKS;
  const store = createMemoryStore({ orders: over.orders ?? SALES, owned: [{ player: OTHER, lookId: "mint-cap", at: NOW - 5 * DAY }], credits: over.credits ?? [] });
  if (over.confirmed) store.rows.set(SETTING_KEYS.lawsConfirmedAt, String(NOW - DAY));
  let signedIn = true;
  const handler = createAdminHandler({
    store,
    defaults: { character: "nanoterra", signin: "exchange" },
    owner: OWNER,
    session: async () => (signedIn ? { address: OWNER, createdAt: NOW - 1000, via: "wallet" as const } : null),
    now: () => NOW,
    limit: () => true,
    lookName: (id) => looks.find((l) => l.id === id)?.name,
    status: () => ({ address: OWNER, testMode: false, turnstile: true, warnings: [], ...over.status }),
    ...(over.plays ? { plays: over.plays } : {}),
  });
  const calls: { method: string; path: string; body?: string }[] = [];
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), ORIGIN);
    calls.push({ method: init?.method ?? "GET", path: url.pathname, body: init?.body as string | undefined });
    const headers = new Headers(init?.headers);
    if ((init?.method ?? "GET") === "POST") headers.set("Origin", ORIGIN);
    const res = await handler.handle(new Request(url, { method: init?.method ?? "GET", headers, body: init?.body as string | undefined }));
    return res ?? new Response("{}", { status: 404 });
  }) as typeof fetch;
  const root = win.document.createElement("div") as unknown as HTMLElement;
  win.document.body.append(root as unknown as Node);
  const mounted = panel.mountAdmin(root, { looks, fetch: send, signOut: async () => undefined, signIn: () => undefined, ...(over.plays ? { plays: over.plays } : {}), ...over.options });
  const homeEl = () => $(root, "#n133-panel-overview");
  return { root, mounted, store, calls, send, homeEl, signOut: () => (signedIn = false) };
}

/** Whether `el` and every element around it (up to the panel) is shown. */
const visible = (el: Element | null) => {
  for (let e = el as HTMLElement | null; e; e = e.parentElement) if (e.hidden) return false;
  return el !== null;
};
const rowsOf = (list: Element) => [...list.querySelectorAll("li.adm-row")].map((li) => [text(li.querySelector(".adm-row-main > b")), text(li.querySelector(".adm-row-main > small")), text(li.querySelector(".adm-row-end > b")), text(li.querySelector(".adm-row-end > small"))]);
/** The main keys (the sun) of Home that show, the danger keys aside. */
const suns = (el: Element) => [...el.querySelectorAll(".bk--main:not(.nt-key--danger)")].filter(visible);
/**
 * Asserts that Home shows exactly these main keys. Never give a fake-DOM node to assert.equal or assert.deepEqual: when the check fails, the test
 * runner prints the node, and printing a happy-dom node never ends (the test hangs in place of failing).
 */
const onlySuns = (el: Element, ...keys: Element[]) => {
  const found = suns(el);
  assert.ok(found.length === keys.length && found.every((k, i) => k === keys[i]), `the main keys: ${found.map((k) => text(k)).join(", ") || "none"}`);
};

test("a link from one tab to another: Home's keys open Sales, and a new read keeps the tab", async () => {
  const { root, mounted } = setup();
  await mounted.ready;
  buttonWith($(root, "#n133-panel-overview"), "All sales").click();
  assert.equal($(root, "#n133-panel-orders").hidden, false);
  assert.equal($(root, "#n133-tab-orders").getAttribute("aria-selected"), "true");
  await mounted.reload();
  assert.equal($(root, "#n133-tab-orders").getAttribute("aria-selected"), "true", "a new read keeps the tab");
  root.remove();
});

test("Home runs once the game earns: the money as the title with 4 decimals, its line, the five Latest sales and three Best sellers, and no To do", async () => {
  const { root, mounted, homeEl } = home({ plays: PLAYS, confirmed: true });
  await mounted.ready;
  const el = homeEl();
  assert.equal($(el, ".adm-home-tab").dataset.mode, "run");
  assert.equal(visible($(el, ".adm-first")), false, "no setup steps");
  // The root of the run mode: the title on the ground, then the grid (never the grid around the title).
  const hero = $(el, "header.hm-hero.adm-hero");
  assert.ok(visible(hero));
  assert.equal(hero.nextElementSibling?.className.includes("adm-home"), true);
  assert.equal(text(hero.querySelector("h1.hm-title")), "2.2680 XNO earned");
  assert.deepEqual([...hero.querySelectorAll(".hm-lead.adm-and > span")].map(text), ["≈ $2.55", "7 sales", "1 player"]);

  const latest = $(el, ".adm-latest");
  assert.equal(text(latest.querySelector(".cd-sign")), "Latest sales");
  const rows = rowsOf(latest);
  assert.equal(rows.length, 5, "five rows");
  assert.deepEqual(rows[0], ["Extra round", day(NOW - HOUR), "0.0580 XNO", "≈ $0.05"], "newest first, 4 decimals (D4)");
  assert.deepEqual(rows[2], ["Extra round", day(NOW - DAY), "0.2300 XNO", "≈ $0.25"]);
  assert.equal(rows[3][0], "Gold Crown");
  assert.ok(visible(buttonWith(latest, "All sales")));

  const best = $(el, ".adm-best");
  assert.deepEqual(rowsOf(best).map((r) => [r[0], r[1], r[2], r[3]]), [
    ["Gold Crown", "1 sold", "0.9000 XNO", "≈ $1.00"],
    ["Extra round", "3 sold", "0.5180 XNO", "≈ $0.55"],
    ["Ember Wings", "1 sold", "0.4500 XNO", "≈ $0.50"],
  ]);
  const pics = [...best.querySelectorAll("li.adm-row > .adm-pic")] as HTMLElement[];
  assert.equal(pics.length, 3);
  assert.equal(pics[0].style.getPropertyValue("--look-body"), "#7b5cff", "a look in its own colour (style.setProperty)");
  assert.ok(pics[1].classList.contains("is-item") && pics[1].querySelector("svg.icon-round"), "a round has its use's picture");

  // Nothing to send back, every step done: no To do; the Best sellers take its place.
  assert.equal(visible($(el, ".adm-todo")), false);
  assert.ok($(el, ".adm-home").classList.contains("adm-home--clear"));
  assert.equal(suns(el).length, 0);
  assert.ok(!el.querySelector("style"), "no <style>: a colour or a strip is set with style.setProperty");
  root.remove();
});

test("Best sellers sort (D5): XNO earned, most first, by default; number sold and name; each both ways", async () => {
  const { root, mounted, homeEl } = home({ plays: PLAYS, confirmed: true });
  await mounted.ready;
  const best = $(homeEl(), ".adm-best");
  const names = () => rowsOf(best).map((r) => r[0]);
  const head = best.querySelector(".adm-listhead > .adm-sort")!;
  const select = head.querySelector("select") as HTMLSelectElement;
  const way = head.querySelector("button.adm-sort-dir") as HTMLButtonElement;
  assert.equal(select.getAttribute("aria-label"), "Sort the best sellers");
  assert.deepEqual([...select.options].map((o) => o.textContent), ["XNO earned", "Number sold", "Name"]);
  assert.equal(way.getAttribute("aria-label"), "Sort descending");
  assert.equal(way.getAttribute("aria-pressed"), "true");
  assert.deepEqual(names(), ["Gold Crown", "Extra round", "Ember Wings"]);
  way.click();
  assert.equal(way.getAttribute("aria-label"), "Sort ascending");
  assert.deepEqual(names(), ["Mint Cap", "Ember Wings", "Extra round"], "the least first");
  select.value = "sold";
  select.dispatchEvent(new win.Event("change") as unknown as Event);
  assert.deepEqual(names(), ["Extra round", "Mint Cap", "Gold Crown"], "a new field starts in its own direction (most first); a tie keeps the XNO order");
  select.value = "name";
  select.dispatchEvent(new win.Event("change") as unknown as Event);
  assert.deepEqual(names(), ["Ember Wings", "Extra round", "Gold Crown"]);
  way.click();
  assert.deepEqual(names(), ["Mint Cap", "Gold Crown", "Extra round"]);
  // A new read keeps the owner's order.
  await mounted.reload();
  assert.deepEqual(names(), ["Mint Cap", "Gold Crown", "Extra round"]);
  root.remove();
});

test("the To do: the payments to send back with their reasons, the sun 'Send them back' opens Sales; marked sent, they leave the To do", async () => {
  const late = sale("l1", "gold-crown", "0.9", NOW - DAY, { status: "paid_late", expiresAt: NOW - DAY - 60_000, usd: "1.00" });
  const round = sale("p1", "extra-round", "0.23", NOW - 40 * DAY, { kind: "play" });
  const gone = sale("p2", "extra-round", "0.23", NOW - 3 * DAY, { kind: "play", player: "deleted", payer: OWNER, forgotUnused: NOW - DAY });
  const { root, mounted, homeEl, send, calls } = home({
    plays: PLAYS,
    confirmed: true,
    orders: [...SALES, late, round, gone],
    credits: [{ orderId: "p1", player: OTHER, playId: "extra-round", grantedAt: NOW - 40 * DAY, expiresAt: NOW - 10 * DAY, usedAt: null }],
    status: { warnings: [W_LATE, W_ROUNDS] },
  });
  await mounted.ready;
  const el = homeEl();
  const todo = $(el, ".adm-todo");
  assert.ok(visible(todo));
  assert.equal(text(todo.querySelector(".cd-sign")), "To do");
  const task = todo.querySelector(".adm-task")!;
  assert.equal(text(task.querySelector(".adm-task-main > b")), "3 payments to send back");
  assert.equal(text(task.querySelector(".adm-task-main > small")), "1.3600 XNO ≈ $1.50");
  assert.deepEqual([...task.querySelectorAll(".adm-task-main > small.adm-and > span")].map(text), ["1 paid late", "1 round not used in time", "1 round of a deleted player"]);
  // The starter's lines say the same: they do not show twice.
  assert.ok(!text(el).includes("came late") && !text(el).includes("goes back to its payer"), text(el));
  assert.equal(visible(el.querySelector(".adm-notes")), false, "no notes fold");
  const go = buttonWith(task, "Send them back");
  assert.ok(go.classList.contains("bk") && go.classList.contains("bk--main"), "the one main key");
  assert.equal(strip(go) !== "", true, "a block key with its strip");
  onlySuns(el, go);
  go.click();
  assert.equal($(root, "#n133-tab-orders").getAttribute("aria-selected"), "true", "Sales opens");
  assert.equal($(root, "#n133-panel-orders").hidden, false);

  // "I sent it" for two (Sales' key, here through the route), then a new read: one is left.
  const mark = async (id: string, sent: boolean) => {
    const res = await send("/api/admin/sendback", { method: "POST", body: JSON.stringify({ id, sent }) });
    assert.equal(res.status, 200, await res.clone().text());
  };
  await mark("l1", true);
  await mark("p1", true);
  await mounted.reload();
  assert.equal(text(todo.querySelector(".adm-task-main > b")), "1 payment to send back");
  assert.deepEqual([...todo.querySelectorAll(".adm-task-main > small.adm-and > span")].map(text), ["1 round of a deleted player"]);
  await mark("p2", true);
  await mounted.reload();
  assert.equal(visible(todo), false, "nothing left to do: the To do goes");
  assert.ok($(el, ".adm-home").classList.contains("adm-home--clear"));
  assert.ok(calls.every((c) => c.method === "GET" || c.path === "/api/admin/sendback"), "Home itself posts nothing");
  root.remove();
});

test("setup: a new game gets 'No sales yet', the progress cells and six numbered steps, each Done or with 'How to fix' (the only place of the env names)", async () => {
  const { root, mounted, homeEl, calls } = home({
    orders: [],
    status: { testMode: true, turnstile: false, warnings: [W_TEST, W_TURNSTILE, W_NODES, W_FRIENDS, OWN_LINE] },
    options: { defaultsFile: "game.config.json" },
  });
  await mounted.ready;
  const el = homeEl();
  assert.equal($(el, ".adm-home-tab").dataset.mode, "setup");
  assert.equal(visible($(el, ".adm-home")), false, "no run Home");
  const first = $(el, ".adm-first");
  assert.ok(visible(first));
  assert.equal(text(first.querySelector("header.hm-hero.adm-hero h1.hm-title")), "No sales yet");
  const cells = first.querySelector(".adm-progress")!;
  assert.equal(cells.getAttribute("role"), "img");
  assert.equal(cells.getAttribute("aria-label"), "2 of 6 steps done");
  assert.deepEqual([...cells.querySelectorAll("i")].map((i) => i.classList.contains("is-done")), [true, true, false, false, false, false]);
  assert.equal(text(first.querySelector(".adm-progress-word")), "2 of 6 done");

  const steps = [...first.querySelectorAll(".adm-setup ol.adm-steps > li.adm-step")];
  assert.equal(text(first.querySelector(".adm-setup .cd-sign")), "Setup");
  assert.deepEqual(steps.map((li) => text(li.querySelector(".adm-step-n"))), ["1", "2", "3", "4", "5", "6"]);
  assert.deepEqual(steps.map((li) => text(li.querySelector(".adm-step-body > b"))), ["Owner address", "Looks for sale", "Bot check", "Node keyAdvised", "Go live", "Nanoterra id"]);
  assert.deepEqual(steps.map((li) => li.classList.contains("is-done")), [true, true, false, false, false, false]);
  assert.equal(text(steps[0].querySelector(".adm-step-body > small .nt-mono")), `${OWNER.slice(0, 10)}…${OWNER.slice(-6)}`);
  assert.deepEqual(steps.slice(0, 2).map((li) => text(li.querySelector(".bk-tag.nt-tag--ok.adm-step-end"))), ["Done", "Done"]);
  assert.deepEqual(steps.slice(2).map((li) => text(li.querySelector(".adm-step-body > small"))), ["Bots are not checked.", "Public nodes only.", "Payments are not real.", "After Nanoterra lists your game."]);
  assert.equal(steps[3].querySelector(".adm-step-body > b > .bk-tag")?.className, "bk-tag", "Advised: a plain tag");

  // "How to fix": a fold whose summary is a block key; the first needed step's is the sun, the only one.
  const fixes = steps.slice(2).map((li) => li.querySelector("details.adm-fix > summary.bk.bk--s") as HTMLElement);
  assert.ok(fixes.every(Boolean));
  assert.deepEqual(fixes.map((s) => s.classList.contains("bk--main")), [true, false, false, false]);
  assert.equal(strip(fixes[0]) !== "", true);
  // Each strip is the step's name as it reads, its tag too (the mock's names: "How to fix: Node key Advised").
  assert.deepEqual(
    fixes.map((s) => strip(s)),
    ["Bot check", "Node key Advised", "Go live", "Nanoterra id"].map((name) => blockStrip(`How to fix: ${name}`)),
  );
  onlySuns(el, fixes[0]);
  const bodies = steps.slice(2).map((li) => text(li.querySelector(".adm-fix-body")));
  assert.ok(bodies[0].includes("TURNSTILE_SITE_KEY") && bodies[0].includes("TURNSTILE_SECRET"), bodies[0]);
  assert.ok(bodies[1].includes("NODE_API_KEY"));
  assert.ok(bodies[2].includes("TEST_MODE") && bodies[2].includes("false"));
  assert.ok(bodies[3].includes('"nanoterraId"') && bodies[3].includes("game.config.json"));
  // Outside "How to fix", no env name and none of the kit's lines word for word.
  const bare = el.cloneNode(true) as HTMLElement;
  for (const b of [...bare.querySelectorAll(".adm-fix-body, .adm-notes")]) b.remove();
  for (const word of ["TURNSTILE", "NODE_API_KEY", "TEST_MODE", "nanoterraId", "Turnstile"]) assert.ok(!text(bare).includes(word), word);
  for (const line of [W_TEST, W_TURNSTILE, W_NODES, W_FRIENDS]) assert.ok(!text(el).includes(line), line);

  // The game's own line, word for word, in the closed fold at the end of the Setup panel.
  const notes = first.querySelector(".adm-setup details.adm-notes") as HTMLDetailsElement;
  assert.ok(notes);
  assert.equal(notes.open, false);
  assert.equal(text(notes.querySelector("summary")), "Notes from your game");
  assert.deepEqual([...notes.querySelectorAll(".adm-notes-body > p")].map(text), [OWN_LINE]);

  // An open "How to fix" stays open at a new read.
  (steps[4].querySelector("details.adm-fix") as HTMLDetailsElement).open = true;
  steps[4].querySelector("details.adm-fix")!.dispatchEvent(new win.Event("toggle") as unknown as Event);
  await mounted.reload();
  const again = [...first.querySelectorAll("li.adm-step")];
  assert.equal((again[4].querySelector("details.adm-fix") as HTMLDetailsElement).open, true);
  assert.equal((again[2].querySelector("details.adm-fix") as HTMLDetailsElement).open, false);
  assert.ok(calls.every((c) => c.method === "GET"), "setup posts nothing (no 'Game switches' step)");
  root.remove();
});

test("setup: a game with no priced look gets 'Open Looks', the sun, which opens the Looks tab", async () => {
  const { root, mounted, homeEl } = home({ orders: [], looks: [LOOKS[0]], status: { testMode: true } });
  await mounted.ready;
  const step = [...homeEl().querySelectorAll("li.adm-step")][1];
  assert.equal(text(step.querySelector(".adm-step-body > b")), "Looks for sale");
  assert.equal(text(step.querySelector(".adm-step-body > small")), "No look has a price.");
  const open = buttonWith(step, "Open Looks");
  assert.ok(open.classList.contains("bk--main"));
  onlySuns(homeEl(), open);
  open.click();
  assert.equal($(root, "#n133-tab-cosmetics").getAttribute("aria-selected"), "true");
  root.remove();
});

test("setup: a game that sells rounds has step 7 'Paid round rules' with 'I confirm' (a danger key); a game with every needed step done runs", async () => {
  const { root, mounted, homeEl } = home({ orders: [], plays: PLAYS, status: { testMode: true, turnstile: false } });
  await mounted.ready;
  const steps = [...homeEl().querySelectorAll("li.adm-step")];
  assert.equal(steps.length, 7);
  assert.equal(text(homeEl().querySelector(".adm-progress-word")), "4 of 7 done", "the node key and the Nanoterra id are done: no warning says otherwise");
  assert.equal(text(steps[6].querySelector(".adm-step-body > b")), "Paid round rules");
  assert.equal(text(steps[6].querySelector(".adm-step-body > small")), "Needed before you go live.");
  const confirm = buttonWith(steps[6], "I confirm");
  assert.ok(confirm.classList.contains("nt-key--danger") && confirm.classList.contains("bk--main"));
  root.remove();

  // Live, the bot check on, the rules confirmed, no sale yet: only the advised node key is open, so Home runs ("No sales yet", no money line).
  const ready = home({ orders: [], plays: PLAYS, confirmed: true, status: { warnings: [W_NODES] } });
  await ready.mounted.ready;
  const el = ready.homeEl();
  assert.equal($(el, ".adm-home-tab").dataset.mode, "run");
  assert.equal(text(el.querySelector("header.hm-hero:not([hidden]) .hm-title")), "No sales yet");
  assert.equal(visible(el.querySelector("header.hm-hero:not([hidden]) .hm-lead")), false);
  const tasks = [...el.querySelectorAll(".adm-todo .adm-task")];
  assert.deepEqual(tasks.map((t) => text(t.querySelector(".adm-task-main > b"))), ["Node keyAdvised"]);
  assert.equal(text(el.querySelector(".adm-latest .adm-muted")), "No sale here yet.", "the words of an empty Sales list");
  assert.equal(visible(buttonWith($(el, ".adm-latest"), "All sales")), false);
  assert.equal(visible($(el, ".adm-best")), false);
  ready.root.remove();
});

test("a needed step that is no longer done after the first sale comes back as a To do line, not the whole list of steps", async () => {
  const { root, mounted, homeEl } = home({ status: { turnstile: false, warnings: [W_TURNSTILE, W_NODES] } });
  await mounted.ready;
  const el = homeEl();
  assert.equal($(el, ".adm-home-tab").dataset.mode, "run");
  assert.equal(visible($(el, ".adm-steps")), false);
  const tasks = [...el.querySelectorAll(".adm-todo .adm-task.adm-task--step")];
  assert.deepEqual(tasks.map((t) => text(t.querySelector(".adm-task-main > b"))), ["Bot check", "Node keyAdvised"]);
  assert.equal(text(tasks[0].querySelector(".adm-task-main > small")), "Bots are not checked.");
  const fix = tasks[0].querySelector("details.adm-fix > summary") as HTMLElement;
  assert.ok(fix.classList.contains("bk--main"), "no payment to send back: the needed step's key is the sun");
  onlySuns(el, fix);
  assert.ok(text(tasks[0].querySelector(".adm-fix-body")).includes("TURNSTILE_SECRET"));
  root.remove();
});

test("the paid-round rules: 'I confirm' asks first (the safe answer first and focused); 'Not yet' sends nothing; 'I confirm' saves, and the line goes", async () => {
  const { root, mounted, homeEl, calls, store, signOut } = home({ plays: PLAYS });
  await mounted.ready;
  const el = homeEl();
  const task = [...el.querySelectorAll(".adm-todo .adm-task")].find((t) => text(t.querySelector(".adm-task-main > b")) === "Paid round rules")!;
  assert.ok(task, text(el));
  assert.equal(text(task.querySelector(".adm-task-main > small")), "No player can buy a round now.");
  const ask = buttonWith(task, "I confirm");
  assert.ok(ask.classList.contains("nt-key--danger"));
  const step = task.querySelector(".adm-confirm") as HTMLElement;
  assert.equal(step.hidden, true);
  ask.click();
  assert.equal(step.hidden, false);
  assert.equal(ask.getAttribute("aria-expanded"), "true");
  assert.equal(text(step.querySelector("h3")), "Confirm the rules for paid rounds?");
  assert.ok(text(step.querySelector("p")).includes("You are responsible for the laws where you sell."));
  const keys = [...step.querySelectorAll(".nt-row > button")] as HTMLButtonElement[];
  assert.deepEqual(keys.map((k) => text(k).trim()), ["Not yet", "I confirm"]);
  assert.ok((win.document.activeElement as unknown) === keys[0], "the safe answer has the focus");
  assert.ok(keys[1].classList.contains("nt-key--danger"));
  keys[0].click();
  assert.equal(step.hidden, true);
  assert.equal(calls.filter((c) => c.method === "POST").length, 0, "'Not yet' sends nothing");

  // A refusal shows the server's words, and the line stays.
  signOut();
  ask.click();
  keys[1].click();
  await tick();
  await tick();
  const say = task.querySelector(".adm-say") as HTMLElement;
  assert.equal(say.hidden, false);
  assert.ok(text(say).length > 0);
  assert.equal(store.rows.has(SETTING_KEYS.lawsConfirmedAt), false);
  root.remove();

  const again = home({ plays: PLAYS });
  await again.mounted.ready;
  const t2 = [...again.homeEl().querySelectorAll(".adm-todo .adm-task")].find((t) => text(t.querySelector(".adm-task-main > b")) === "Paid round rules")!;
  buttonWith(t2, "I confirm").click();
  ([...t2.querySelectorAll(".adm-confirm .nt-row > button")][1] as HTMLButtonElement).click();
  await tick();
  await tick();
  const posts = again.calls.filter((c) => c.method === "POST");
  assert.deepEqual(posts.map((c) => [c.path, c.body]), [["/api/admin/game", JSON.stringify({ confirmLaws: true })]]);
  assert.ok(again.store.rows.has(SETTING_KEYS.lawsConfirmedAt));
  assert.ok(!text(again.homeEl()).includes("Paid round rules"), "confirmed: the line goes at once (ctx.setGame)");
  again.root.remove();
});

test("notes: a game's own line stays word for word in the closed fold 'Notes from your game'; the passkey note on a preview address", async () => {
  const { root, mounted, homeEl } = home({ status: { warnings: [W_LATE, OWN_LINE, W_NODES, "Another line of the game."] }, options: { playerPasskeys: true } });
  await mounted.ready;
  const notes = homeEl().querySelector(".adm-todo details.adm-notes") as HTMLDetailsElement;
  assert.ok(visible(notes));
  assert.equal(notes.open, false);
  assert.equal(notes.querySelector("summary")?.getAttribute("data-not-bk") !== null, true, "a text fold, not a key");
  assert.deepEqual([...notes.querySelectorAll(".adm-notes-body > p")].map(text), [OWN_LINE, "Another line of the game."], "this host is not a preview address: no passkey note");
  root.remove();

  const s = { warnings: [W_LATE, OWN_LINE], notes: [{ code: "paid_late" as const, text: W_LATE }, { text: OWN_LINE }] };
  assert.deepEqual(homeNotes(s, true, "hive-run.wes.workers.dev"), [OWN_LINE, PASSKEY_PREVIEW_NOTE]);
  assert.deepEqual(homeNotes(s, true, "hiverun.party"), [OWN_LINE]);
  assert.deepEqual(homeNotes(s, false, "hive-run.wes.workers.dev"), [OWN_LINE]);
  assert.deepEqual(homeNotes({ warnings: [OWN_LINE] }, false, ""), [OWN_LINE], "a summary with no notes: every warning is the game's own");
});

test("homeSteps and homeMode read data, never the words of a warning", () => {
  const summary = (setup: Partial<AdminSummary["setup"]>, notes: AdminSummary["notes"] = []) => ({ address: OWNER, setup: { testMode: false, turnstile: true, nodeKey: true, nanoterraId: true, ...setup }, notes });
  const facts = { looks: SHOP_LOOKS, plays: [], game: null };
  // A game's own line that reads like the kit's changes nothing: only the facts and the codes count.
  const done = homeSteps(summary({}, [{ text: W_TURNSTILE }]), facts);
  assert.deepEqual(done.map((s) => [s.n, s.id, s.done]), [[1, "address", true], [2, "looks", true], [3, "botCheck", true], [4, "nodeKey", true], [5, "goLive", true], [6, "nanoterraId", true]]);
  assert.ok(done.slice(1).every((s) => s.line === undefined && s.fix === undefined && s.act === undefined), "a done step says only Done");
  const noAddress = homeSteps(summary({}, [{ code: "no_address", text: "x" }]), { ...facts, noAddressHelp: "Set RECEIVE_ADDRESS, then deploy again." });
  assert.equal(noAddress[0].done, false);
  assert.deepEqual(noAddress[0].fix, [["Set RECEIVE_ADDRESS, then deploy again."]]);
  // A game of rounds only is not asked for a priced look.
  assert.equal(homeSteps(summary({}), { looks: [LOOKS[0]], plays: PLAYS as never, game: null })[1].done, true);
  assert.equal(homeSteps(summary({}), { looks: [LOOKS[0]], plays: [], game: null })[1].done, false);

  const none = { totals: { paid: { count: 0, xno: "0", usd: "0.00" } }, late: [], sendBack: [] } as unknown as AdminSummary;
  const paid = { ...none, totals: { paid: { count: 1, xno: "0.2", usd: "0.25" } } } as unknown as AdminSummary;
  const open = homeSteps(summary({ turnstile: false }), facts);
  assert.equal(homeMode(none, open), "setup");
  assert.equal(homeMode(paid, open), "run", "after the first sale, a step that is not done is a To do line");
  assert.equal(homeMode(none, homeSteps(summary({ nodeKey: false }), facts)), "run", "the node key is advised: it keeps nothing in setup");
  assert.equal(homeMode({ ...none, late: [{}] } as unknown as AdminSummary, open), "run", "a payment to send back runs Home too");
});

test("homeTitle, sendBackTask, bestSellers and sumDecimal: the money exact, shown with 4 decimals", () => {
  assert.deepEqual(homeTitle({ totals: { paid: { count: 31, xno: "9.725183", usd: "10.31" } }, players: new Array(24) } as never), { title: "9.7252 XNO earned", facts: ["≈ $10.31", "31 sales", "24 players"] });
  assert.deepEqual(homeTitle({ totals: { paid: { count: 1, xno: "0.058", usd: "0.05" } }, players: [{}] } as never).facts, ["≈ $0.05", "1 sale", "1 player"]);
  assert.deepEqual(homeTitle({ totals: { paid: { count: 0, xno: "0", usd: "0.00" } }, players: [] } as never), { title: "No sales yet", facts: [] });

  const item = (why: string, sent = false) => ({ why, sent });
  const task = sendBackTask({ totals: { sendBack: { count: 4, xno: "1.89655", usd: "2.00" } }, late: [item("paid_late"), item("paid_late"), item("paid_late"), item("paid_late", true)], sendBack: [item("not_used_in_time"), item("no_play", true)] } as never);
  assert.deepEqual(task, { title: "4 payments to send back", xno: "1.8966", usd: "$2.00", reasons: ["3 paid late", "1 round not used in time"] });
  assert.deepEqual(sendBackTask({ totals: { sendBack: { count: 2, xno: "0.1", usd: "0.10" } }, late: [], sendBack: [item("no_play"), item("deleted_player")] } as never)!.reasons, ["1 round no longer sold", "1 round of a deleted player"]);
  assert.equal(sendBackTask({ totals: { sendBack: { count: 0, xno: "0", usd: "0.00" } }, late: [], sendBack: [] } as never), null);

  assert.equal(sumDecimal(["0.25", "0.058", "1"]), "1.308");
  assert.equal(sumDecimal(["0.1", "0.2"]), "0.3", "no float");
  assert.equal(sumDecimal(["0.000000000000000000000000000001", "1"]), "1.000000000000000000000000000001");
  assert.equal(sumDecimal([]), "0");

  const order = (lookId: string, look: string, xno: string, status = "paid", kind?: "play") => ({ lookId, look, xno, usd: "0.25", status, ...(kind ? { kind } : {}) });
  const best = bestSellers(
    { orders: [order("a", "A", "0.1"), order("a", "A", "0.2"), order("gone", "Old Hat", "0.3"), order("r", "Extra round", "0.05", "paid", "play"), order("b", "B", "9", "open"), order("b", "B", "9", "paid_late")] } as never,
    [{ id: "a", name: "Alpha", priceUsd: 0.05, change: { body: "#000000" } }],
  );
  assert.deepEqual(best, [
    { id: "a", name: "Alpha", sold: 2, xno: "0.3", usd: "0.50", round: false },
    { id: "gone", name: "Old Hat", sold: 1, xno: "0.3", usd: "0.25", round: false },
    { id: "r", name: "Extra round", sold: 1, xno: "0.05", usd: "0.25", round: true },
  ]);
});

test("maintenance on: Home is the same Home (the header holds the Maintenance line)", async () => {
  const { root, mounted } = setup({ tell: () => ({ ok: true }), maintenance: "told" });
  await mounted.ready;
  const el = $(root, "#n133-panel-overview");
  assert.equal($(el, ".adm-home-tab").dataset.mode, "run");
  assert.equal(text(el.querySelector(".hm-title")), "0.2000 XNO earned");
  assert.ok(!el.querySelector(".adm-state"), "the Maintenance line is the header's, not Home's");
  assert.ok($(root, "header .adm-state"));
  root.remove();
});
