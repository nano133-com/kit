// The Maintenance row of /admin (Settings > Sometimes, first: src/admin/panel/maintenanceCard.ts) in a fake DOM (happy-dom), against the REAL handler and the
// memory store, with a stand-in for nanoterra.party: On asks first (the confirm of the design's settings-confirm.html), Off saves at once, the header's
// Maintenance line follows the row and the row follows the header's "Turn off" (ctx.onGame), and what the row says while Nanoterra is not told. The Settings
// agent of 0.21.0 owns this file.
import { $, KINDS, LOOKS, ORIGIN, buttonWith, key, panel, setup, text, tick, win } from "./admin-panel-harness.js";
import assert from "node:assert/strict";
import test from "node:test";
import { MAINTENANCE_CARD, createAdminHandler, createMemoryStore } from "../src/admin/index.js";
import { MAINTENANCE_ROW } from "../src/admin/panel/settingsWords.js";

const HEADER = { header: { name: "Hive Run", back: "/" } };

/** The page's parts: the row, its switch, its confirm step, the header's Maintenance line. */
function parts(root: HTMLElement) {
  const row = $(root, "#n133-panel-settings .adm-maint");
  return {
    row,
    sw: row?.querySelector(".bk--switch") as HTMLButtonElement,
    ask: row?.querySelector(".adm-confirm") as HTMLElement,
    why: row?.querySelector(".adm-maint-why") as HTMLElement,
    line: $(root, "header .adm-state"),
  };
}
const posts = (calls: { method: string; path: string }[]) => calls.filter((c) => c.method === "POST" && c.path === "/api/admin/game").length;

test("the Maintenance row comes first in Sometimes; On asks first (Keep it open first, with the focus); Close the game turns it on and tells Nanoterra; Off saves at once", async () => {
  const { root, mounted, store, told, calls } = setup({ tell: () => ({ ok: true }), options: HEADER });
  await mounted.ready;
  const sometimes = $(root, "#n133-panel-settings .adm-settings > .cd-panel:not(.cd-panel--board) > .nt-panel-in");
  assert.equal(sometimes.children[1], parts(root).row, "the row is first under the sign");
  const { row, sw, ask, line } = parts(root);
  assert.equal(text(row.querySelector(".adm-set-name")), "Maintenance");
  assert.deepEqual([sw.getAttribute("role"), sw.getAttribute("aria-label"), sw.getAttribute("aria-checked"), text(sw)], ["switch", "Maintenance", "false", "Off"]);
  // The On words are in the "?" tip (README section 4: maint-switch).
  const q = row.querySelector(".adm-q") as HTMLButtonElement;
  assert.equal(q.getAttribute("aria-label"), "About maintenance");
  assert.equal(text(win.document.getElementById(q.getAttribute("aria-controls")!) as unknown as Element), MAINTENANCE_ROW.tip);
  assert.equal(line.hidden, true, "no Maintenance line in the header while it is off");
  // On asks first: nothing is sent.
  sw.click();
  assert.equal(ask.hidden, false);
  assert.deepEqual([sw.getAttribute("aria-expanded"), sw.getAttribute("aria-controls")], ["true", ask.id]);
  assert.equal(text(ask.querySelector("h3")), "Close Hive Run to players?");
  assert.equal(text(ask.querySelector("p")), "Players see “Back soon” until you turn this off.");
  const [safe, danger] = [...ask.querySelectorAll("button")] as HTMLButtonElement[];
  assert.deepEqual([text(safe), text(danger)], ["Keep it open", "Close the game"]);
  assert.equal(win.document.activeElement, safe as unknown, "the safe answer has the focus");
  assert.ok(danger.classList.contains("bk--main") && danger.classList.contains("nt-key--danger"), "the danger key");
  assert.ok(danger.querySelector("svg.icon-power"));
  assert.equal(posts(calls), 0);
  // "Keep it open": closed, nothing sent, the focus back on the switch.
  safe.click();
  assert.equal(ask.hidden, true);
  assert.equal(sw.getAttribute("aria-expanded"), "false");
  assert.equal(win.document.activeElement, sw as unknown);
  // Escape is the safe answer too.
  sw.click();
  key(ask, "Escape");
  assert.equal(ask.hidden, true);
  assert.equal(posts(calls), 0);
  assert.notEqual(store.rows.get("setting:maintenance"), "on");
  // "Close the game": on, Nanoterra told, the header's line.
  sw.click();
  danger.click();
  await tick();
  assert.deepEqual([sw.getAttribute("aria-checked"), text(sw)], ["true", "On"]);
  assert.equal(ask.hidden, true);
  assert.equal(text(row.querySelector(".adm-set-say")), "Saved.");
  assert.equal(store.rows.get("setting:maintenance"), "on");
  assert.deepEqual(told, [true]);
  assert.equal(line.hidden, false);
  assert.ok(text(line).includes(MAINTENANCE_CARD.told));
  // Off saves at once: no question.
  sw.click();
  assert.equal(ask.hidden, true);
  await tick();
  assert.equal(sw.getAttribute("aria-checked"), "false");
  assert.equal(store.rows.get("setting:maintenance"), "off");
  assert.equal(line.hidden, true);
  assert.deepEqual(told, [true, false]);
  root.remove();
});

test("the row follows the header's Turn off, and the header's line follows the row, both ways", async () => {
  const { root, mounted, store } = setup({ tell: () => ({ ok: true }), maintenance: "told", options: HEADER });
  await mounted.ready;
  const { sw, ask, line } = parts(root);
  assert.equal(sw.getAttribute("aria-checked"), "true", "on when the page opens");
  assert.equal(line.hidden, false);
  // The header turns it off: the row follows.
  (line.querySelector('[aria-label="Turn off maintenance"]') as HTMLButtonElement).click();
  await tick();
  assert.equal(store.rows.get("setting:maintenance"), "off");
  assert.equal(line.hidden, true);
  assert.deepEqual([sw.getAttribute("aria-checked"), text(sw)], ["false", "Off"]);
  // The row turns it on: the header's line comes back.
  sw.click();
  (ask.querySelector(".nt-key--danger") as HTMLButtonElement).click();
  await tick();
  assert.equal(line.hidden, false);
  assert.ok(text(line).includes("Players see “Back soon”."));
  assert.equal(sw.getAttribute("aria-checked"), "true");
  root.remove();
});

test("Nanoterra did not answer: the header says not told yet, the row says why; the header's Tell again tells it, and the row follows", async () => {
  let ok = false;
  const { root, mounted, told } = setup({ tell: () => (ok ? { ok: true } : { ok: false, error: "Nanoterra did not answer." }), options: HEADER });
  await mounted.ready;
  const { sw, ask, why, line } = parts(root);
  sw.click();
  (ask.querySelector(".nt-key--danger") as HTMLButtonElement).click();
  await tick();
  assert.equal(sw.getAttribute("aria-checked"), "true", "on all the same: the game's own site follows it");
  assert.ok(text(line).includes(MAINTENANCE_CARD.notTold));
  assert.equal(text(why), "Nanoterra did not answer.");
  assert.equal(why.hidden, false);
  const again = buttonWith(line, "Tell again");
  assert.equal(again.hidden, false);
  ok = true;
  again.click();
  await tick();
  assert.ok(text(line).includes(MAINTENANCE_CARD.told));
  assert.equal(again.hidden, true);
  assert.equal(why.hidden, true, "the row follows: nothing to say");
  assert.deepEqual(told, [true, true]);
  root.remove();
});

test("a game that did not give the maintenance option has no Maintenance row and no Maintenance line; the Game switches still show", async () => {
  const { root, mounted } = setup();
  await mounted.ready;
  assert.equal(parts(root).row, null);
  assert.ok(root.querySelector('#n133-panel-settings [data-switch="character"]'));
  assert.equal(parts(root).line.hidden, true);
  root.remove();
});

test("a game with no Nanoterra secret: the row says Nanoterra is not told and why, and the header has no Tell again", async () => {
  const { root, mounted } = setup({ tell: "none" });
  await mounted.ready;
  const { sw, ask, why, line } = parts(root);
  sw.click();
  (ask.querySelector(".nt-key--danger") as HTMLButtonElement).click();
  await tick();
  assert.equal(text(why), MAINTENANCE_CARD.cannotTell);
  assert.equal(why.hidden, false);
  assert.equal(buttonWith(line, "Tell again")?.hidden ?? true, true);
  root.remove();
});

test("a stale tab never turns a newer press back: its Tell again reads the server first, and its row draws the newer state", async () => {
  // Two tabs of /admin on one game (a laptop and a phone). Tab A turns maintenance on while Nanoterra does not answer; tab B, opened later, turns it off
  // while Nanoterra answers. Tab A still shows "on, not told": its retry must not press "on" again.
  const store = createMemoryStore();
  let ok = false;
  const told: boolean[] = [];
  const handler = createAdminHandler({
    store,
    defaults: { character: "nanoterra", signin: "exchange" },
    owner: KINDS.owner.address,
    session: async () => KINDS.owner,
    limit: () => true,
    maintenance: { tell: async ({ on }) => (told.push(on), ok ? { ok: true } : { ok: false, error: "Nanoterra did not answer." }) },
  });
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if ((init?.method ?? "GET") === "POST") headers.set("Origin", ORIGIN);
    return (await handler.handle(new Request(new URL(String(input), ORIGIN), { method: init?.method ?? "GET", headers, body: init?.body as string | undefined }))) ?? new Response("{}", { status: 404 });
  }) as typeof fetch;
  const tab = async () => {
    const root = win.document.createElement("div") as unknown as HTMLElement;
    win.document.body.append(root as unknown as Node);
    const mounted = panel.mountAdmin(root, { looks: LOOKS, fetch: send, signOut: async () => undefined, signIn: () => undefined });
    await mounted.ready;
    return root;
  };
  const a = await tab();
  const A = parts(a);
  A.sw.click();
  (A.ask.querySelector(".nt-key--danger") as HTMLButtonElement).click();
  await tick();
  assert.ok(text(A.line).includes(MAINTENANCE_CARD.notTold));
  const b = await tab();
  const B = parts(b);
  ok = true;
  B.sw.click();
  await tick();
  assert.equal(store.rows.get("setting:maintenance"), "off");
  buttonWith(A.line, "Tell again").click();
  await tick();
  assert.equal(store.rows.get("setting:maintenance"), "off", "the stale tab pressed its old state again");
  assert.deepEqual(told, [true, false]);
  assert.equal(A.sw.getAttribute("aria-checked"), "false", "tab A's row draws the newer state");
  assert.equal(A.line.hidden, true);
  a.remove();
  b.remove();
});
