// The Players tab (tab id `players`) in a fake DOM (happy-dom), against the REAL handler and the memory store. The Players agent of 0.21.0 owns this
// file: the tab's markup (players.html of the design: the panel, "Find a player", the filter keys, the sort of decision D5, the rows in two columns,
// "Show 12 more", the empty line) and its pure parts (playerMatches, playerFilter, playerSort). The page is test/admin-panel-harness.ts.
import assert from "node:assert/strict";
import test from "node:test";
// First: it puts the fake page on globalThis before the panel's modules load.
import { $, KINDS, NOW, ORIGIN, OTHER, OWNER, buttonWith, json, setup, shown, strip, text, tick, win } from "./admin-panel-harness.js";
import { createAdminHandler, createMemoryStore } from "../src/admin/index.js";
import { playerFilter, playerMatches, playerSort, PLAYERS_PAGE } from "../src/admin/panel/players.js";
import type { AdminPlayer } from "../src/admin/store.js";
import type { Look } from "../src/looks/index.js";
import { stripOf } from "../src/keys/strip.js";

const DAY = 86_400_000;
const LOOKS: Look[] = [
  { id: "classic", name: "Classic", priceUsd: 0, change: { body: "#4aa8ff" } },
  { id: "mint-cap", name: "Mint Cap", priceUsd: 0.25, change: { body: "#3ddc97", hat: "cap", hatColor: "#1c6e4f" } },
  { id: "ember-wings", name: "Ember Wings", priceUsd: 0.25, change: { body: "#ff7a3d" }, slots: { wings: "ember" } },
  { id: "gold-crown", name: "Gold Crown", priceUsd: 1, change: { body: "#ffd34d", hat: "crown", hatColor: "#c9a227" } },
];
const PLAYS = [
  { id: "extra-round", name: "Extra round", priceUsd: 0.05, use: "round" },
  { id: "bonus-level", name: "Bonus level", priceUsd: 0.05, use: "level" },
];

/** A full address (65 characters) that starts with `head` and ends with its own six letters, so each short address differs. */
const addr = (head: string) => `nano_${head}${"x".repeat(54 - head.length)}${head.padEnd(6, "z").slice(0, 6)}`;
const short = (a: string) => `${a.slice(0, 10)}…${a.slice(-6)}`;
// Code point order: "13moq" before "1bom6" (a reader's numeric order would put "1bom6" first).
const HEADS = ["13moq", "15t5k", "1bom6", "1d7nq", "1eopj", "1sycw", "1tyf7", "31r97", "37bez", "37ef9", "37eit", "399by", "3abcd", "3efgh", "3ijkl"];
const P = HEADS.map(addr);

/**
 * 15 players: 13 own a look (P[1] owns three, P[2] two, the rest one), P[13] and P[14] have only rounds ready, and P[0] owns Mint Cap and has a round
 * ready. With `none`: nobody.
 */
function busy(none = false) {
  const owned = none
    ? []
    : P.slice(0, 13).flatMap((player, i) =>
        (i === 1 ? ["mint-cap", "ember-wings", "gold-crown"] : i === 2 ? ["ember-wings", "gold-crown"] : [i % 2 ? "ember-wings" : "mint-cap"]).map((lookId, n) => ({ player, lookId, at: NOW - (20 - i) * DAY + n })),
      );
  const credit = (n: number, player: string, playId: string) => ({ orderId: `c${n}`, player, playId, grantedAt: NOW - DAY, expiresAt: NOW + 29 * DAY, usedAt: null });
  const credits = none ? [] : [credit(1, P[0], "extra-round"), credit(2, P[13], "extra-round"), credit(3, P[14], "extra-round"), credit(4, P[14], "extra-round"), credit(5, P[14], "bonus-level")];
  const store = createMemoryStore({ orders: [], owned, credits });
  const handler = createAdminHandler({
    store,
    defaults: { character: "nanoterra", signin: "exchange" },
    owner: OWNER,
    session: async () => KINDS.owner,
    now: () => NOW,
    limit: () => true,
    lookName: (id) => LOOKS.find((l) => l.id === id)?.name,
    plays: PLAYS,
  });
  return setup({ options: { looks: LOOKS, plays: PLAYS }, answer: async (path) => (await handler.handle(new Request(new URL(path, ORIGIN)))) ?? json(404, {}) });
}

const tab = (root: Element) => $(root, "#n133-panel-players");
/** Waits for the first read, then opens the Players tab (the shell opens Home). */
const open = async (m: { root: HTMLElement; mounted: { ready: Promise<unknown> } }) => {
  await m.mounted.ready;
  $(m.root, "#n133-tab-players").click();
  assert.equal(tab(m.root).hidden, false);
};
const rows = (root: Element) => [...tab(root).querySelectorAll("ul.adm-list.adm-players > li.adm-row")] as HTMLElement[];
const addresses = (root: Element) => rows(root).map((r) => text(r.querySelector(".adm-row-main > b.nt-mono")));
const filterKeys = (root: Element) => [...tab(root).querySelectorAll(".adm-listhead .adm-filters > button")] as HTMLButtonElement[];
const pressFilter = (root: Element, id: string) => (tab(root).querySelector(`[data-filter="${id}"]`) as HTMLButtonElement).click();
const search = (root: Element, q: string) => {
  const input = tab(root).querySelector(".adm-search input") as HTMLInputElement;
  input.value = q;
  input.dispatchEvent(new win.Event("input") as unknown as Event);
};
const sortBy = (root: Element, field: string) => {
  const select = tab(root).querySelector(".adm-sort select") as HTMLSelectElement;
  select.value = field;
  select.dispatchEvent(new win.Event("change") as unknown as Event);
};
const dirKey = (root: Element) => tab(root).querySelector(".adm-sort .adm-sort-dir") as HTMLButtonElement;

test("players: the design's panel: the sign, Find a player, the filter keys with counts and the sort on one line, twelve rows in address order", async () => {
  const page = busy();
  const { root, mounted } = page;
  await open(page);
  const t = tab(root);
  // h1.adm-sr "Players", then one panel with the hanging sign.
  const h1 = t.querySelector("h1.adm-sr");
  assert.equal(text(h1), "Players");
  const panel = t.querySelector("section.cd-panel.adm-panel") as HTMLElement;
  assert.equal(panel.getAttribute("aria-labelledby"), "n133-h-players");
  assert.equal(text(panel.querySelector("h2.cd-sign.cd-sign--hang#n133-h-players")), "Players");
  // Find a player: the hidden label, the icon, the field and its hint.
  const find = panel.querySelector("label.adm-search") as HTMLElement;
  assert.equal(text(find.querySelector(".adm-sr")), "Find a player");
  assert.equal(find.querySelector("input.nt-field")?.getAttribute("type"), "search");
  assert.equal(find.querySelector("input")?.getAttribute("placeholder"), "An address or a look");
  // The filter keys, then the sort, in the line over the list (decision D5).
  const head = panel.querySelector(".adm-listhead") as HTMLElement;
  assert.deepEqual([...head.children].map((c) => c.className), ["adm-filters", "adm-sort"]);
  assert.equal(head.querySelector(".adm-filters")?.getAttribute("aria-label"), "Show players");
  assert.deepEqual(filterKeys(root).map((b) => [text(b), b.getAttribute("aria-pressed")]), [
    ["All 15", "true"],
    ["Own a look 13", "false"],
    ["Round ready 3", "false"],
  ]);
  assert.ok(filterKeys(root).every((b) => b.className === "bk bk--s" && strip(b)), "block keys with a strip");
  const select = head.querySelector(".adm-sort select") as HTMLSelectElement;
  assert.equal(select.getAttribute("aria-label"), "Sort the players");
  assert.deepEqual([...select.options].map((o) => [o.value, text(o)]), [
    ["looks", "Looks owned"],
    ["address", "Address"],
  ]);
  assert.equal(select.value, "address", "the mock's order: the address, ascending");
  assert.equal(dirKey(root).getAttribute("aria-label"), "Sort ascending");
  assert.equal(dirKey(root).getAttribute("aria-pressed"), "false");
  // Twelve rows, in the summary's order (the address, code point by code point), then "Show 3 more".
  assert.equal(PLAYERS_PAGE, 12);
  assert.deepEqual(addresses(root), P.slice(0, 12).map(short));
  const more = buttonWith(t, "Show 3 more");
  assert.ok(more && shown(more), "Show 3 more");
  assert.equal(more.className, "bk bk--s");
  assert.equal(strip(more), stripOf("Show 12 more"));
  assert.ok(more.parentElement?.classList.contains("adm-foot"));
  assert.ok(!shown(t.querySelector("p.nt-note")), "no empty line");
  root.remove();
});

test("players: a row is the short address in monospace, the looks by name or a tag per round ready, and a Copy key that copies the full address", async () => {
  const copied: string[] = [];
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard: { writeText: async (t: string) => void copied.push(t) } } });
  const page = busy();
  const { root, mounted } = page;
  await open(page);
  const [first, second, third] = rows(root);
  // P[0]: a look and a round ready: both.
  assert.equal(text(first.querySelector(".adm-row-main > b.nt-mono")), short(P[0]));
  assert.equal(text(first.querySelector(".adm-row-main > small")), "Mint Cap");
  assert.deepEqual([...first.querySelectorAll(".adm-row-main > .adm-owns > .bk-tag")].map((t) => [t.className, text(t)]), [["bk-tag", "1 Extra round ready"]]);
  // P[1]: three looks, by name, in the order they were bought.
  assert.equal(text(second.querySelector("small")), "Mint Cap, Ember Wings, Gold Crown");
  assert.equal(second.querySelector(".adm-owns"), null);
  assert.equal(text(third.querySelector("small")), "Ember Wings, Gold Crown");
  // The Copy key: an icon block key whose name says the full address; its strip is the fixed "Copy the address".
  const copy = first.querySelector(":scope > button") as HTMLButtonElement;
  assert.equal(copy.className, "bk bk--icon copy-key");
  assert.equal(copy.getAttribute("aria-label"), `Copy ${P[0]}`);
  assert.equal(copy.title, `Copy ${P[0]}`);
  assert.equal(strip(copy), stripOf("Copy the address"));
  copy.click();
  await tick();
  assert.deepEqual(copied, [P[0]], "the full address, exactly");
  assert.equal(text(copy.querySelector("[role=status]")), "Copied");
  // A player with only rounds ready: no line of looks, a tag per round ("2 Extra round ready", "1 Bonus level ready").
  pressFilter(root, "ready");
  const last = rows(root).at(-1)!;
  assert.equal(text(last.querySelector("b")), short(P[14]));
  assert.equal(last.querySelector("small"), null);
  assert.deepEqual([...last.querySelectorAll(".adm-owns .bk-tag")].map((t) => text(t)), ["1 Bonus level ready", "2 Extra round ready"]);
  root.remove();
});

test("players: the filter keys, Find a player and the sort (D5) each start again at twelve rows; a search with no player says so", async () => {
  const page = busy();
  const { root, mounted } = page;
  await open(page);
  const t = tab(root);
  pressFilter(root, "own");
  assert.deepEqual(filterKeys(root).map((b) => b.getAttribute("aria-pressed")), ["false", "true", "false"]);
  assert.equal(rows(root).length, 12);
  assert.ok(buttonWith(t, "Show 1 more"));
  pressFilter(root, "ready");
  assert.deepEqual(addresses(root), [P[0], P[13], P[14]].map(short));
  assert.ok(!shown(buttonWith(t, "Show")), "no more to show");
  pressFilter(root, "all");
  // A look's name, a part of an address (upper or lower case), a round's name.
  search(root, "gold");
  assert.deepEqual(addresses(root), [P[1], P[2]].map(short));
  search(root, P[7].slice(0, 9).toUpperCase());
  assert.deepEqual(addresses(root), [short(P[7])]);
  search(root, "bonus level");
  assert.deepEqual(addresses(root), [short(P[14])]);
  search(root, "sunny");
  assert.equal(rows(root).length, 0);
  assert.ok(!shown(t.querySelector("ul.adm-players")), "no empty list");
  assert.equal(text(t.querySelector("p.nt-note")), "No player matches your search.");
  assert.ok(shown(t.querySelector("p.nt-note")));
  search(root, "");
  assert.equal(rows(root).length, 12);
  // Looks owned: the most first; a press on the direction key turns it (stable: equal counts keep the address order).
  sortBy(root, "looks");
  assert.equal(dirKey(root).getAttribute("aria-label"), "Sort descending");
  assert.equal(dirKey(root).getAttribute("aria-pressed"), "true");
  assert.deepEqual(addresses(root).slice(0, 4), [P[1], P[2], P[0], P[3]].map(short));
  dirKey(root).click();
  assert.equal(dirKey(root).getAttribute("aria-label"), "Sort ascending");
  assert.deepEqual(addresses(root).slice(0, 4), [P[13], P[14], P[0], P[3]].map(short));
  // The address, descending: the summary's order turned.
  sortBy(root, "address");
  dirKey(root).click();
  assert.deepEqual(addresses(root), [...P].reverse().slice(0, 12).map(short));
  root.remove();
});

test("players: Show 3 more adds the last rows and gives the focus to the first new row's Copy key; a new read keeps the rows, the search and the sort", async () => {
  const page = busy();
  const { root, mounted } = page;
  await open(page);
  const t = tab(root);
  const more = buttonWith(t, "Show 3 more");
  const top = rows(root)[0];
  more.focus();
  more.click();
  assert.deepEqual(addresses(root), P.map(short));
  assert.equal(rows(root)[0], top, "the rows shown before stay (a Copy key keeps its tick)");
  assert.ok(!shown(more), "every row shows: the key goes");
  assert.equal(win.document.activeElement, rows(root)[12].querySelector(".copy-key"));
  await mounted.reload();
  assert.equal(rows(root).length, 15, "a new read keeps the rows shown");
  assert.equal(rows(root)[0], top, "a new read with the same players draws no row again");
  sortBy(root, "looks");
  search(root, "ember");
  pressFilter(root, "own");
  const before = addresses(root);
  await mounted.reload();
  assert.deepEqual(addresses(root), before);
  assert.equal((t.querySelector(".adm-search input") as HTMLInputElement).value, "ember");
  assert.equal((t.querySelector(".adm-sort select") as HTMLSelectElement).value, "looks");
  assert.equal(t.querySelector('[data-filter="own"]')?.getAttribute("aria-pressed"), "true");
  root.remove();
});

test("players: nobody yet says 'Nobody owns a paid look yet.' with no field, keys or list; one player shows with no field and no keys", async () => {
  const empty = busy(true);
  await open(empty);
  const t = tab(empty.root);
  assert.equal(text(t.querySelector("h2")), "Players");
  assert.equal(text(t.querySelector("p.nt-note")), "Nobody owns a paid look yet.");
  assert.ok(shown(t.querySelector("p.nt-note")));
  for (const part of [".adm-search", ".adm-listhead", "ul.adm-players", ".adm-foot"]) assert.ok(!shown(t.querySelector(part)), part);
  empty.root.remove();
  // The harness's game: one player (Mint Cap) and no round. Nothing to find or sort; no "Round ready" key.
  const one = setup();
  await open(one);
  const o = tab(one.root);
  assert.deepEqual(addresses(one.root), [short(OTHER)]);
  assert.equal(text(o.querySelector("li small")), "Mint Cap");
  assert.ok(!shown(o.querySelector(".adm-search")) && !shown(o.querySelector(".adm-listhead")));
  assert.ok(!shown(o.querySelector('[data-filter="ready"]')), "a game with no round has no Round ready key");
  assert.ok(!shown(o.querySelector("p.nt-note")));
  one.root.remove();
});

test("playerMatches, playerFilter and playerSort are pure: upper or lower case does not matter, an empty search matches all, equal keys keep their order", () => {
  const p: AdminPlayer = { player: OTHER, looks: [{ id: "mint-cap", name: "Mint Cap", at: 0 }] };
  const r: AdminPlayer = { player: OWNER, looks: [], ready: [{ id: "extra-round", name: "Extra round", ready: 2 }] };
  assert.ok(playerMatches(p, "mint cap"));
  assert.ok(playerMatches(p, "MINT-CAP"));
  assert.ok(playerMatches(p, OTHER.slice(0, 12).toUpperCase()));
  assert.ok(playerMatches(p, "  "));
  assert.ok(!playerMatches(p, "crown"));
  assert.ok(playerMatches(r, "extra"));
  assert.deepEqual([playerFilter(p, "all"), playerFilter(p, "own"), playerFilter(p, "ready")], [true, true, false]);
  assert.deepEqual([playerFilter(r, "all"), playerFilter(r, "own"), playerFilter(r, "ready")], [true, false, true]);
  assert.equal(playerFilter({ player: OWNER, looks: [], ready: [{ id: "x", name: "X", ready: 0 }] }, "ready"), false);
  const list: AdminPlayer[] = [addr("1bom6"), addr("3abcd"), addr("13moq"), addr("15t5k")].map((player, i) => ({ player, looks: Array.from({ length: i % 2 }, () => ({ id: "mint-cap", name: "Mint Cap", at: 0 })) }));
  const heads = (ps: AdminPlayer[]) => ps.map((x) => x.player.slice(5, 10));
  assert.deepEqual(heads(playerSort(list, "address", "asc")), ["13moq", "15t5k", "1bom6", "3abcd"]);
  assert.deepEqual(heads(playerSort(list, "address", "desc")), ["3abcd", "1bom6", "15t5k", "13moq"]);
  assert.deepEqual(heads(playerSort(list, "looks", "desc")), ["15t5k", "3abcd", "13moq", "1bom6"]);
  assert.deepEqual(heads(playerSort(list, "looks", "asc")), ["13moq", "1bom6", "15t5k", "3abcd"]);
  assert.deepEqual(heads(list), ["1bom6", "3abcd", "13moq", "15t5k"], "the input is not changed");
});
