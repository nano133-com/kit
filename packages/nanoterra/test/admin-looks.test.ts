// The Looks tab (tab id `cosmetics`) in a fake DOM (happy-dom), against the REAL handler and the memory store. The Looks agent of 0.21.0 owns this file:
// the tab's markup (looks.html and look-edit.html of the design: the sign, the filter keys with counts, the sort of decision D5, the look tiles with their
// tags on the top edge, "Add a look", the dashed "Removed" tile, the look sheet with no edit mode, the Rounds panel on the same screen, the one Draft bar)
// and its pure parts (shelfFilter, shelfSort, lookSort). The tab sends NO request: the new looks.json and plays.json are text to copy. The page is
// test/admin-panel-harness.ts.
import assert from "node:assert/strict";
import test from "node:test";
// First: it puts the fake page on globalThis before the panel's modules load.
import { $, KINDS, NOW, ORIGIN, OTHER, OWNER, RAW_02, json, key, setup, shown, strip, text, tick, win } from "./admin-panel-harness.js";
import { SETTING_KEYS, createAdminHandler, createMemoryStore } from "../src/admin/index.js";
import { looksJson, type Look } from "../src/looks/index.js";
import type { Play } from "../src/looks/play.js";
import { playsJson } from "../src/admin/panel/rounds.js";
import { lookSort, shelfFilter, shelfSort, shopView } from "../src/admin/panel/shelf.js";
import { stripOf } from "../src/keys/strip.js";

const DAY = 86_400_000;
const RAW_005 = (5n * 10n ** 28n).toString(); // 0.05 XNO
const LOOKS: Look[] = [
  { id: "classic", name: "Classic", priceUsd: 0, change: { body: "#4aa8ff" } },
  { id: "mint-cap", name: "Mint Cap", priceUsd: 0.25, change: { body: "#3ddc97", hat: "cap", hatColor: "#1c6e4f" } },
  { id: "ember-wings", name: "Ember Wings", priceUsd: 0.25, change: { body: "#ff7a3d" }, slots: { wings: "ember", trail: "#ffcf5a" } },
];
/** The same game with no look that has slots: the sheet has no Slots fold. */
const PLAIN = LOOKS.map((l) => (l.id === "ember-wings" ? { id: l.id, name: l.name, priceUsd: l.priceUsd, change: { body: "#ff7a3d" } } : l));
const PLAYS: Play[] = [
  { id: "extra-round", name: "Extra round", priceUsd: 0.05, use: "round" },
  { id: "extra-life", name: "Extra life", priceUsd: 0.02, use: "life" },
];
const MINT_SOLD = { id: "o1", player: OTHER, lookId: "mint-cap", usd: "0.25", amountRaw: RAW_02, status: "paid", createdAt: NOW - 100, expiresAt: NOW + 100, paidAt: NOW - 50, payer: OTHER, hash: "H1" };

type StoreInit = NonNullable<Parameters<typeof createMemoryStore>[0]>;

/**
 * A game on the Looks tab: its looks (and plays), a store (default: one paid Mint Cap, owned by OTHER), the settings kept before the page opens, and the
 * repository the status names. The page reads the real handler through the harness's `answer` (every call is a GET: the tab never posts).
 */
async function game(o: { looks?: Look[]; plays?: Play[]; store?: StoreInit; settings?: Record<string, string>; repo?: string; picture?: (l: Look) => Element } = {}) {
  const looks = o.looks ?? LOOKS;
  const store = createMemoryStore(o.store ?? { orders: [MINT_SOLD], owned: [{ player: OTHER, lookId: "mint-cap", at: NOW - 40 }] });
  for (const [k, v] of Object.entries(o.settings ?? {})) store.rows.set(k, v);
  const handler = createAdminHandler({
    store,
    defaults: { character: "nanoterra", signin: "exchange" },
    owner: OWNER,
    session: async () => KINDS.owner,
    now: () => NOW,
    limit: () => true,
    lookName: (id) => [...looks, ...(o.plays ?? [])].find((l) => l.id === id)?.name,
    ...(o.plays ? { plays: o.plays } : {}),
    ...(o.repo ? { status: () => ({ address: OWNER, testMode: false, warnings: [], repo: o.repo }) } : {}),
  });
  const m = setup({
    options: { looks, ...(o.plays ? { plays: o.plays } : {}), ...(o.picture ? { lookPicture: o.picture } : {}) },
    answer: async (path) => (await handler.handle(new Request(new URL(path, ORIGIN)))) ?? json(404, {}),
  });
  await m.mounted.ready;
  $(m.root, "#n133-tab-cosmetics").click();
  assert.equal(tab(m.root).hidden, false);
  return { ...m, store };
}

/** A game that sells rounds: 3 paid rounds of Extra round (one ready, one not used in time, one of a player who left), and a paid Mint Cap. */
const playsGame = (over: { settings?: Record<string, string>; repo?: string } = {}) => {
  const play = (id: string, extra: Record<string, unknown> = {}) => ({ id, player: OTHER, lookId: "extra-round", kind: "play", usd: "0.05", amountRaw: RAW_005, status: "paid", createdAt: NOW - 100, expiresAt: NOW + 100, paidAt: NOW - 50, payer: OTHER, hash: `H${id}`, ...extra });
  return game({
    plays: PLAYS,
    ...over,
    store: {
      orders: [play("p1"), play("p2", { paidAt: NOW - 40 * DAY, createdAt: NOW - 40 * DAY }), play("p3", { player: "deleted", payer: OWNER, forgotUnused: NOW - 10 }), MINT_SOLD],
      owned: [{ player: OTHER, lookId: "mint-cap", at: NOW - 40 }],
      credits: [
        { orderId: "p1", player: OTHER, playId: "extra-round", grantedAt: NOW - DAY, expiresAt: NOW + 29 * DAY, usedAt: null },
        { orderId: "p2", player: OTHER, playId: "extra-round", grantedAt: NOW - 40 * DAY, expiresAt: NOW - 10 * DAY, usedAt: null },
      ],
    } as StoreInit,
  });
};

const tab = (root: Element) => $(root, "#n133-panel-cosmetics");
const tiles = (root: Element) => [...tab(root).querySelectorAll(".adm-looks > button.adm-look:not(.is-add)")] as HTMLButtonElement[];
const names = (root: Element) => tiles(root).map((t) => text(t.querySelector(":scope > b")));
const tileOf = (root: Element, name: string) => tiles(root).find((t) => text(t.querySelector(":scope > b")) === name) as HTMLButtonElement;
const marks = (tile: Element | undefined) => [...(tile?.querySelectorAll(".adm-look-marks > .adm-look-mark") ?? [])].map((m) => text(m));
const sheet = (root: Element) => $(tab(root), "section.adm-edit");
const bar = (root: Element) => $(tab(root), "section.adm-draft");
const barRow = (root: Element) => bar(root).querySelector(".nt-row") as HTMLElement;
const barKeys = (root: Element) => [...barRow(root).children].map((k) => text(k).trim());
const barKey = (root: Element, words: string) => [...barRow(root).children].find((k) => text(k).trim() === words) as HTMLButtonElement;
const sheetKey = (root: Element, words: string) => [...sheet(root).querySelectorAll(".nt-panel-in > .nt-row > .bk")].find((k) => text(k).trim() === words) as HTMLButtonElement;
const filterKey = (root: Element, id: string) => tab(root).querySelector(`.adm-shop-head .adm-filters [data-filter="${id}"]`) as HTMLButtonElement;
const sortSelect = (root: Element) => tab(root).querySelector('.adm-shop-head .adm-sort select[aria-label="Sort the looks"]') as HTMLSelectElement;
const sortDir = (root: Element) => tab(root).querySelector(".adm-shop-head .adm-sort .adm-sort-dir") as HTMLButtonElement;
const choose = (select: HTMLSelectElement, value: string) => {
  select.value = value;
  select.dispatchEvent(new win.Event("change") as unknown as Event);
};
const typeInto = (input: Element, value: string) => {
  (input as HTMLInputElement).value = value;
  input.dispatchEvent(new win.Event("input", { bubbles: true }) as unknown as Event);
};
/** Presses a radio drawn as a block key (a rung of the price ladder, a hat): the label's own input. `root` is the page, or a view's own element. */
const pick = (root: Element, row: string, words: string) => {
  const within = (root.querySelector("section.adm-edit") ?? root) as HTMLElement;
  const label = [...within.querySelectorAll(`${row} label`)].find((l) => text(l).trim() === words) as HTMLLabelElement;
  assert.ok(label, `${row}: ${words}`);
  const input = label.querySelector("input") as HTMLInputElement;
  input.checked = true;
  input.dispatchEvent(new win.Event("change", { bubbles: true }) as unknown as Event);
};
const rungs = (root: Element) => [...sheet(root).querySelectorAll(".adm-ladder > label")].map((l) => text(l).trim());
const rungOn = (root: Element) => [...sheet(root).querySelectorAll(".adm-ladder > label.is-on")].map((l) => text(l).trim());
const words = (root: Element) => text(bar(root).querySelector(".adm-draft-words"));
const roundRows = (root: Element) => [...tab(root).querySelectorAll(".adm-rounds .adm-list > li")] as HTMLElement[];
const roundRow = (root: Element, id: string) => tab(root).querySelector(`.adm-rounds li[data-play="${id}"]`) as HTMLElement;
const changeKey = (row: Element) => [...row.querySelectorAll("button.bk")].find((b) => text(b).trim() === "Change") as HTMLButtonElement;
const active = () => win.document.activeElement as unknown as HTMLElement | null;
// assert.equal on an element prints the whole fake page when it fails (it never ends): elements are compared as booleans.
const isNone = (el: unknown, message?: string) => assert.ok(el === null || el === undefined, message ?? "no such element");
const isSame = (a: unknown, b: unknown, message?: string) => assert.ok(a === b, message ?? "not the same element");

/** Every text a Copy key put on the clipboard. */
const copied: string[] = [];
Object.defineProperty(globalThis.navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => void copied.push(t) } });
const copyOf = async (root: Element, words: string) => {
  copied.length = 0;
  barKey(root, words).click();
  await tick();
  assert.equal(copied.length, 1, `${words} copied one text`);
  return copied[0];
};

test("the Looks tab: the sign, the filter keys with counts, the Sort with its direction key, a tile for each look in the best-selling order, then Add a look; with an empty plays.json, the Rounds panel says so and offers Add a round", async () => {
  const { root } = await game({ plays: [] });
  assert.equal(text($(tab(root), "h1.adm-sr")), "Looks");
  const shop = $(tab(root), "div.adm-shop");
  assert.ok(shop && !shop.classList.contains("is-open"), "no sheet open: no edit mode to enter");
  assert.equal(text(shop.querySelector(".adm-shop-head > h2.cd-sign")), "Looks");
  isNone(tab(root).querySelector(".cosmetics-kind"), "Looks and Rounds are on one screen: no switch");
  // A game whose plays.json is empty: the Rounds panel says so, and "Add a round" starts its first one (README section 4, rounds-empty).
  const rounds = $(tab(root), ".adm-shop > section.cd-panel.adm-panel.adm-rounds");
  assert.equal(shown(rounds), true, "a game with an empty plays.json has the Rounds panel");
  assert.equal(text(rounds.querySelector(".nt-panel-in > h2.cd-sign")), "Rounds");
  assert.equal(text(rounds.querySelector("p.adm-rounds-none")), "Your game sells no rounds.");
  isNone(rounds.querySelector(".adm-list"), "no row");
  const addRound = [...rounds.querySelectorAll(".adm-foot > button")] as HTMLButtonElement[];
  assert.deepEqual(addRound.map((k) => text(k).trim()), ["Add a round"]);
  assert.ok(addRound[0].matches(".bk.bk--s") && strip(addRound[0]) === stripOf("Add a round"), "a block key with its strip");
  // The filters, with en-US counts; the strip is the word alone (it stays when the count changes).
  const keys = [...tab(root).querySelectorAll(".adm-shop-head .adm-filters > button")] as HTMLButtonElement[];
  assert.deepEqual(keys.map((k) => text(k)), ["All 3", "For sale 2", "Free 1", "Not sold yet 1"]);
  assert.deepEqual(keys.map((k) => k.getAttribute("aria-pressed")), ["true", "false", "false", "false"]);
  assert.ok(keys.every((k) => k.classList.contains("bk") && k.classList.contains("bk--s") && strip(k)));
  // The sort (D5): Best selling first, descending.
  assert.deepEqual([...sortSelect(root).options].map((o) => [o.value, text(o)]), [["best", "Best selling"], ["price", "Price"], ["name", "Name"], ["newest", "Newest"]]);
  assert.equal(sortSelect(root).value, "best");
  assert.deepEqual([sortDir(root).getAttribute("aria-pressed"), sortDir(root).getAttribute("aria-label")], ["true", "Sort descending"]);
  // The tiles: the money first (Mint Cap sold), then a look for sale before a free one.
  assert.deepEqual(names(root), ["Mint Cap", "Ember Wings", "Classic"]);
  const grid = $(tab(root), ".adm-looks");
  assert.equal(grid.getAttribute("role"), "group");
  assert.equal(grid.getAttribute("aria-labelledby"), shop.querySelector(".adm-shop-head > h2")!.id);
  const add = grid.lastElementChild as HTMLButtonElement;
  assert.ok(add.matches("button.bk.bk--tile.adm-look.is-add") && text(add).trim() === "Add a look" && strip(add) === stripOf("Add a look"));
});

test("a look's tile is one block key: the game's picture on its field, the name, the price tag and '1 sold' (or 'Not sold yet', or 'Free')", async () => {
  const { root } = await game();
  const mint = tileOf(root, "Mint Cap");
  assert.ok(mint.matches("button.bk.bk--tile.adm-look[aria-pressed=false]"));
  assert.equal(strip(mint), stripOf("Mint Cap"));
  const pic = mint.querySelector(":scope > .adm-pic") as HTMLElement;
  assert.ok(pic.querySelector("svg .p-body") && pic.querySelector("svg .p-hat"), "an outfit drawn with its hat");
  assert.deepEqual([pic.style.getPropertyValue("--look-body"), pic.style.getPropertyValue("--look-hat")], ["#3ddc97", "#1c6e4f"]);
  assert.deepEqual([...mint.querySelectorAll(".adm-look-line > *")].map((e) => [e.className, text(e)]), [["bk-tag nt-tag--sun", "25¢"], ["", "1 sold"]]);
  assert.equal(mint.getAttribute("aria-label"), "Mint Cap, 25¢, 1 sold");
  assert.equal(text(tileOf(root, "Ember Wings").querySelector(".adm-look-line")), "25¢Not sold yet");
  const classic = tileOf(root, "Classic");
  assert.deepEqual([...classic.querySelectorAll(".adm-look-line > *")].map((e) => [e.className, text(e)]), [["bk-tag", "Free"]]);
  assert.equal(classic.getAttribute("aria-label"), "Classic, Free");
  assert.deepEqual(marks(mint), [], "no tag at rest");
  // An item of another wear slot draws its thing (a spade), not a body.
  const item = await game({ looks: [...LOOKS, { id: "toy-spade", name: "Toy Spade", priceUsd: 0.1, wear: "shovel" }] });
  const spade = tileOf(item.root, "Toy Spade").querySelector(":scope > .adm-pic") as HTMLElement;
  assert.ok(spade.classList.contains("is-item") && spade.querySelector(".p-item") && !spade.querySelector(".p-body"));
});

test("the game's own picture (lookPicture) is drawn in the tile's field and in the sheet, once for each look, and kept when the tiles are drawn again", async () => {
  const drawn: string[] = [];
  const picture = (l: Look) => {
    drawn.push(l.id);
    return win.document.createElement("canvas") as unknown as Element;
  };
  const { root } = await game({ picture });
  assert.ok(tiles(root).every((t) => t.querySelector(":scope > .adm-pic > canvas") && !t.querySelector(":scope > .adm-pic > svg")));
  const first = drawn.length;
  filterKey(root, "free").click();
  filterKey(root, "all").click();
  assert.equal(drawn.length, first, "a new draw of the tiles puts the same pictures back");
  tileOf(root, "Mint Cap").click();
  assert.ok(sheet(root).querySelector(".adm-edit-head > .adm-pic.adm-pic--l > canvas"), "the sheet's large picture is the game's too");
});

test("the filter keys show For sale, Free and Not sold yet; a filter with no look says 'No look here.'", async () => {
  const { root } = await game();
  filterKey(root, "free").click();
  assert.deepEqual(names(root), ["Classic"]);
  assert.equal(filterKey(root, "free").getAttribute("aria-pressed"), "true");
  filterKey(root, "unsold").click();
  assert.deepEqual(names(root), ["Ember Wings"]);
  filterKey(root, "sale").click();
  assert.deepEqual(names(root), ["Mint Cap", "Ember Wings"]);
  filterKey(root, "all").click();
  assert.deepEqual(names(root), ["Mint Cap", "Ember Wings", "Classic"]);
  // A game whose looks for sale all sold.
  const sold = await game({ looks: LOOKS.slice(0, 2) });
  assert.equal(text(filterKey(sold.root, "unsold")), "Not sold yet 0");
  filterKey(sold.root, "unsold").click();
  assert.deepEqual(names(sold.root), []);
  assert.equal(text($(tab(sold.root), ".adm-looks > p.adm-looks-empty")), "No look here.");
  assert.ok($(tab(sold.root), ".adm-looks > .is-add"), "Add a look stays");
});

test("the sort (D5): best selling, price, name and newest, each ascending or descending with the direction key", async () => {
  const { root } = await game();
  choose(sortSelect(root), "name");
  assert.deepEqual([sortDir(root).getAttribute("aria-pressed"), sortDir(root).getAttribute("aria-label")], ["false", "Sort ascending"], "a name starts ascending");
  assert.deepEqual(names(root), ["Classic", "Ember Wings", "Mint Cap"]);
  sortDir(root).click();
  assert.equal(sortDir(root).getAttribute("aria-label"), "Sort descending");
  assert.deepEqual(names(root), ["Mint Cap", "Ember Wings", "Classic"]);
  choose(sortSelect(root), "price");
  assert.deepEqual(names(root), ["Mint Cap", "Ember Wings", "Classic"], "a price starts descending; equal prices keep the file's order");
  sortDir(root).click();
  assert.deepEqual(names(root), ["Classic", "Mint Cap", "Ember Wings"]);
  choose(sortSelect(root), "newest");
  assert.deepEqual(names(root), ["Ember Wings", "Mint Cap", "Classic"], "the last look of looks.json first");
  // A look added in the draft is the newest of all.
  $(tab(root), ".adm-looks > .is-add").click();
  assert.equal(names(root)[0], "New look");
  // The filter and the sort hold together.
  filterKey(root, "sale").click();
  sortDir(root).click();
  assert.deepEqual(names(root), ["Mint Cap", "Ember Wings", "New look"]);
});

test("a press on a tile opens its sheet beside the grid: the name, the ladder with its tip, Body colour, Hat, Worn as locked, Owned by 1 player, Done, Duplicate, Remove disabled", async () => {
  const { root } = await game({ looks: PLAIN });
  assert.equal(sheet(root).hidden, true);
  tileOf(root, "Mint Cap").click();
  const shop = $(tab(root), ".adm-shop");
  assert.ok(shop.classList.contains("is-open"));
  assert.equal(sheet(root).hidden, false);
  assert.ok(sheet(root).matches("section.cd-panel.adm-panel.adm-edit"));
  assert.equal(tileOf(root, "Mint Cap").getAttribute("aria-pressed"), "true");
  assert.deepEqual(marks(tileOf(root, "Mint Cap")), ["Owned"], "a picked look that players own says so on its edge");
  const sign = sheet(root).querySelector(".adm-edit-top > h2.cd-sign.cd-sign--hang") as HTMLElement;
  assert.equal(text(sign), "Mint Cap");
  assert.equal(sheet(root).getAttribute("aria-labelledby"), sign.id);
  isSame(active(), sign, "the focus goes to the sheet's sign");
  const close = sheet(root).querySelector(".adm-edit-top > button.bk.bk--icon.adm-close") as HTMLButtonElement;
  assert.equal(close.getAttribute("aria-label"), "Close");
  // The head: the large picture, the money it earned (D4: 4 decimals) and "≈ $".
  assert.ok(sheet(root).querySelector(".adm-edit-head > .adm-pic.adm-pic--l"));
  assert.equal(text(sheet(root).querySelector(".adm-edit-head b.adm-exact")), "0.2000 XNO earned");
  assert.equal(text(sheet(root).querySelector(".adm-edit-head small.adm-usd")), "≈ $0.25");
  assert.equal((sheet(root).querySelector('input[data-k="name"]') as HTMLInputElement).value, "Mint Cap");
  // The price ladder; its "?" says what each rung is for.
  assert.deepEqual(rungs(root), ["Free", "1¢", "2¢", "5¢", "25¢", "50¢", "$1", "Other"]);
  assert.deepEqual(rungOn(root), ["25¢"]);
  assert.ok([...sheet(root).querySelectorAll(".adm-ladder > label")].every((l) => l.classList.contains("bk") && l.classList.contains("bk--s") && strip(l)));
  const q = sheet(root).querySelector('.adm-field-head > button.adm-q[aria-label="About the prices"]') as HTMLButtonElement;
  const note = win.document.getElementById(q.getAttribute("aria-controls")!) as unknown as HTMLElement;
  assert.ok(text(note).startsWith("1¢ a colour. 2¢ a small mark or a badge.") && text(note).endsWith("$1 a whole look."), text(note));
  // Body colour (the game's own colours first), the hat and the hat's colour.
  const pressed = (what: string) => [...sheet(root).querySelectorAll(`button.adm-swatch[aria-label^="${what} "]`)].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("aria-label"));
  assert.deepEqual(pressed("Body colour"), ["Body colour #3ddc97"]);
  assert.deepEqual(pressed("Hat colour"), ["Hat colour #1c6e4f"]);
  assert.deepEqual([...sheet(root).querySelectorAll(".adm-choices > label")].map((l) => [text(l).trim(), l.classList.contains("is-on")]), [["No hat", false], ["Cap", true], ["Beanie", false], ["Crown", false], ["Top hat", false]]);
  // Worn as: locked while players own the look.
  const wear = sheet(root).querySelector('select[data-k="wear"]') as HTMLSelectElement;
  assert.ok(wear.disabled && wear.title === "Players own it, so it stays." && wear.value === "outfit");
  isNone(sheet(root).querySelector(".adm-slots"), "a game with no slots has no Slots fold");
  assert.equal(text(sheet(root).querySelector("details.adm-owners > summary")).trim(), "Owned by 1 player");
  assert.ok(text(sheet(root).querySelector("details.adm-owners .adm-list")).includes("nano_3bbbb…bbbbbb"));
  // The keys: plain keys (the page's one sun is the Draft bar's), Remove disabled with its reason.
  assert.deepEqual([...sheet(root).querySelectorAll(".nt-panel-in > .nt-row > .bk")].map((k) => text(k).trim()), ["Done", "Duplicate", "Remove"]);
  isNone(sheet(root).querySelector(".bk--main"));
  const remove = sheetKey(root, "Remove");
  assert.deepEqual([remove.getAttribute("aria-disabled"), remove.title], ["true", "Players own it, so it stays."]);
  remove.click();
  assert.ok(tileOf(root, "Mint Cap"), "an owned look stays");
  assert.equal(bar(root).hidden, true);
  // A free outfit, the last one: it stays too (every player starts with it).
  tileOf(root, "Classic").click();
  assert.equal(text(sheet(root).querySelector(".adm-edit-head")), "FreeEvery player starts with it");
  assert.equal(sheetKey(root, "Remove").title, "Keep one free outfit: every player starts with it.");
  assert.deepEqual(rungOn(root), ["Free"]);
  // A look for sale that sold nothing.
  tileOf(root, "Ember Wings").click();
  assert.equal(text(sheet(root).querySelector(".adm-edit-head")), "Not sold yet");
  isNone(sheetKey(root, "Remove").getAttribute("aria-disabled"));
});

test("one sheet at a time; Done, Close, Escape and a second press on the tile close it, and the focus goes back to the tile", async () => {
  const { root } = await game();
  tileOf(root, "Classic").click();
  tileOf(root, "Mint Cap").click();
  assert.deepEqual(tiles(root).filter((t) => t.getAttribute("aria-pressed") === "true").map((t) => text(t.querySelector("b"))), ["Mint Cap"]);
  assert.equal(text(sheet(root).querySelector("h2")), "Mint Cap");
  sheetKey(root, "Done").click();
  assert.equal(sheet(root).hidden, true);
  assert.ok(!$(tab(root), ".adm-shop").classList.contains("is-open"));
  isSame(active(), tileOf(root, "Mint Cap"));
  tileOf(root, "Mint Cap").click();
  (sheet(root).querySelector(".adm-close") as HTMLButtonElement).click();
  assert.equal(sheet(root).hidden, true);
  isSame(active(), tileOf(root, "Mint Cap"));
  tileOf(root, "Ember Wings").click();
  key(sheet(root).querySelector('input[data-k="name"]')!, "Escape");
  assert.equal(sheet(root).hidden, true);
  isSame(active(), tileOf(root, "Ember Wings"));
  tileOf(root, "Classic").click();
  tileOf(root, "Classic").click();
  assert.equal(sheet(root).hidden, true, "a second press on the open tile closes it");
});

test("a change goes into the draft at once: the tile hangs 'Changed', the Draft bar says '1 change · Mint Cap: 25¢ to 50¢', and Copy looks.json is the sun, last", async () => {
  const { root } = await game();
  assert.equal(bar(root).hidden, true, "no Draft bar while the draft is the game's own");
  tileOf(root, "Mint Cap").click();
  pick(root, ".adm-ladder", "50¢");
  assert.deepEqual(rungOn(root), ["50¢"]);
  assert.deepEqual(marks(tileOf(root, "Mint Cap")), ["Changed"]);
  assert.ok(tileOf(root, "Mint Cap").querySelector(".adm-look-marks > .bk-tag.nt-tag--warn.adm-look-mark"));
  assert.equal(text(tileOf(root, "Mint Cap").querySelector(".adm-look-line .bk-tag")), "50¢");
  assert.equal(bar(root).hidden, false);
  assert.ok(bar(root).matches('section.adm-draft[aria-label="Draft"]'));
  assert.equal(text(bar(root).querySelector(":scope > .bk-tag.nt-tag--warn")), "Draft");
  assert.equal(text(bar(root).querySelector(".adm-draft-words > b")), "1 change");
  assert.equal(text(bar(root).querySelector(".adm-draft-words > span")), "Mint Cap: 25¢ to 50¢");
  // No repository: no "Open on GitHub"; the "?" says how to give one.
  assert.deepEqual(barKeys(root), ["Start over", "Copy for my AI", "Copy looks.json"]);
  assert.ok(barKey(root, "Start over").matches(".bk.bk--s.bk--main.nt-key--danger"));
  assert.ok(barKey(root, "Copy looks.json").matches(".bk.bk--s.bk--main:not(.nt-key--danger)"));
  assert.equal(tab(root).querySelectorAll(".bk--main:not(.nt-key--danger)").length, 1, "one sun on the screen");
  assert.ok([...barRow(root).children].every((k) => strip(k)));
  const q = bar(root).querySelector('button.adm-q[aria-label="About the draft"]') as HTMLButtonElement;
  const note = text(win.document.getElementById(q.getAttribute("aria-controls")!) as unknown as Element);
  assert.ok(note.startsWith("The draft lives in this page only, and it is lost when you leave. Copy looks.json, paste it over the file in your repo, then push."), note);
  assert.ok(note.includes("give the admin your repository"), note);
  // The file: byte for byte the kit's looks.json of the same looks.
  const copyKey = barKey(root, "Copy looks.json");
  const file = await copyOf(root, "Copy looks.json");
  assert.equal(file, looksJson(LOOKS.map((l) => (l.id === "mint-cap" ? { ...l, priceUsd: 0.5 } : l))));
  assert.equal(text(copyKey.querySelector("span")), "Copied", "the key says it for a moment");
  assert.equal(text(copyKey.querySelector("span.adm-sr[role=status]")), "Copied", "and so does a hidden line");
  const prompt = await copyOf(root, "Copy for my AI");
  assert.ok(prompt.startsWith("Replace looks.json at the top of this game") && prompt.includes(file.trimEnd()) && prompt.includes('"mint-cap"'));
  // "Other": a typed price; back to 25¢: no change, and the bar goes.
  pick(root, ".adm-ladder", "Other");
  const typed = sheet(root).querySelector("input.adm-price-other") as HTMLInputElement;
  assert.equal(typed.hidden, false);
  typeInto(typed, "0.3");
  assert.equal(text(bar(root).querySelector(".adm-draft-words > span")), "Mint Cap: 25¢ to 30¢");
  assert.deepEqual(rungOn(root), ["Other"]);
  pick(root, ".adm-ladder", "25¢");
  assert.equal(typed.hidden, true);
  assert.equal(bar(root).hidden, true);
  assert.deepEqual(marks(tileOf(root, "Mint Cap")), ["Owned"]);
});

test("the tab sends no request: opening looks, changing them, copying looks.json and plays.json, Start over", async () => {
  const { root, calls } = await playsGame();
  const before = calls.length;
  tileOf(root, "Classic").click();
  typeInto(sheet(root).querySelector('input[data-k="name"]')!, "Classic Blue");
  (sheet(root).querySelector('button.adm-swatch[aria-label="Body colour #ff7a3d"]') as HTMLButtonElement).click();
  pick(root, ".adm-choices", "Crown");
  assert.equal(words(root), "1 changeClassic Blue: renamed from “Classic”, body colour, no hat to Crown");
  changeKey(roundRow(root, "extra-life")).click();
  pick(root, ".adm-ladder", "5¢");
  await copyOf(root, "Copy looks.json");
  await copyOf(root, "Copy plays.json");
  await copyOf(root, "Copy for my AI");
  $(tab(root), ".adm-looks > .is-add").click();
  barKey(root, "Start over").click();
  [...bar(root).querySelectorAll(".adm-confirm .bk")].find((b) => text(b).trim() === "Start over")!.dispatchEvent(new win.Event("click") as unknown as Event);
  await tick();
  assert.equal(calls.length, before, "no request while the draft is changed");
  for (const c of calls) assert.ok(c.method === "GET" && /^\/api\/admin\/(summary|game)$/.test(c.path), `${c.method} ${c.path}`);
});

test("Start over asks first: 'Keep my changes' comes first, has the focus and keeps the draft; 'Start over' brings the game's looks and rounds back", async () => {
  const { root } = await playsGame();
  tileOf(root, "Mint Cap").click();
  pick(root, ".adm-ladder", "50¢");
  const start = barKey(root, "Start over");
  start.click();
  const step = bar(root).querySelector(":scope > .adm-confirm") as HTMLElement;
  assert.equal(step.hidden, false);
  assert.equal(text(step.querySelector("h3")), "Start over?");
  assert.equal(text(step.querySelector("p")), "Every change in this draft goes. Nothing in your game changes.");
  const answers = [...step.querySelectorAll(".nt-row > .bk")] as HTMLButtonElement[];
  assert.deepEqual(answers.map((b) => text(b).trim()), ["Keep my changes", "Start over"]);
  assert.ok(answers[1].matches(".nt-key--danger") && !answers[0].matches(".bk--main"));
  isSame(active(), answers[0], "the safe answer has the focus");
  assert.deepEqual([start.getAttribute("aria-expanded"), start.getAttribute("aria-controls")], ["true", step.id]);
  answers[0].click();
  assert.equal(step.hidden, true);
  assert.equal(start.getAttribute("aria-expanded"), "false");
  assert.equal(words(root), "1 changeMint Cap: 25¢ to 50¢", "the draft is kept");
  // Escape is the safe answer too.
  start.click();
  key(step, "Escape");
  assert.equal(step.hidden, true);
  assert.equal(bar(root).hidden, false);
  // The danger answer: the game's own looks, no sheet, no bar.
  changeKey(roundRow(root, "extra-life")).click();
  pick(root, ".adm-ladder", "5¢");
  assert.equal(text(bar(root).querySelector(".adm-draft-words > b")), "2 changes");
  barKey(root, "Start over").click();
  (bar(root).querySelectorAll(":scope > .adm-confirm .nt-row > .bk")[1] as HTMLButtonElement).click();
  await tick();
  assert.equal(bar(root).hidden, true);
  assert.equal(sheet(root).hidden, true);
  assert.deepEqual(marks(tileOf(root, "Mint Cap")), []);
  assert.equal(text(tileOf(root, "Mint Cap").querySelector(".adm-look-line .bk-tag")), "25¢");
  isNone(roundRow(root, "extra-life").querySelector(".nt-tag--warn"));
});

test("Remove does not ask: the look leaves a dashed 'Removed' tile with 'Put back', which brings it back in its place", async () => {
  const { root } = await game();
  tileOf(root, "Ember Wings").click();
  sheetKey(root, "Remove").click();
  assert.equal(sheet(root).hidden, true);
  assert.deepEqual(names(root), ["Mint Cap", "Classic"]);
  const ghost = $(tab(root), ".adm-looks > div.adm-look.adm-look--gone");
  assert.equal(ghost.getAttribute("aria-label"), "Ember Wings, removed");
  assert.deepEqual(marks(ghost), ["Removed"]);
  assert.equal(text(ghost.querySelector(":scope > b")), "Ember Wings");
  const back = ghost.querySelector("button.bk.bk--s") as HTMLButtonElement;
  assert.deepEqual([text(back), back.getAttribute("aria-label"), strip(back)], ["Put back", "Put back Ember Wings", stripOf("Put back")]);
  isSame(active(), back, "the focus goes to Put back");
  assert.equal(words(root), "1 changeRemoved: Ember Wings");
  assert.deepEqual(
    [...tab(root).querySelectorAll(".adm-shop-head .adm-filters > button")].map((k) => text(k)),
    ["All 2", "For sale 1", "Free 1", "Not sold yet 0"],
  );
  const file = await copyOf(root, "Copy looks.json");
  assert.equal(file, looksJson(LOOKS.filter((l) => l.id !== "ember-wings")));
  back.click();
  isNone(tab(root).querySelector(".adm-look--gone"));
  assert.deepEqual(names(root), ["Mint Cap", "Ember Wings", "Classic"]);
  assert.equal(bar(root).hidden, true, "put back as it was: no change");
  isSame(active(), tileOf(root, "Ember Wings"));
});

test("Add a look and Duplicate: the new look opens in the sheet with 'New' on its tile; an id that a player owns is never given to it", async () => {
  // "mint-cap" is owned by a player but the game's looks do not have it now: a new look named "Mint cap" must not take its id.
  const { root } = await game({ looks: LOOKS.filter((l) => l.id !== "mint-cap") });
  $(tab(root), ".adm-looks > .is-add").click();
  assert.equal(text(sheet(root).querySelector("h2")), "New look");
  const name = sheet(root).querySelector('input[data-k="name"]') as HTMLInputElement;
  isSame(active(), name, "the name has the focus");
  assert.equal(text(sheet(root).querySelector(".adm-edit-head")), "NewNot in your game yet");
  assert.deepEqual(marks(tileOf(root, "New look")), ["New"]);
  assert.ok(tileOf(root, "New look").querySelector(".adm-look-mark.nt-tag--info"));
  assert.deepEqual(rungOn(root), ["5¢"]);
  typeInto(name, "Mint cap");
  assert.equal(text(sheet(root).querySelector("h2")), "Mint cap", "the sign follows the name");
  assert.equal(words(root), "1 changeNew: Mint cap");
  const file = await copyOf(root, "Copy looks.json");
  assert.doesNotMatch(file, /"id": "mint-cap"/);
  assert.match(file, /"id": "mint-cap-2"/);
  // Duplicate: a copy with the same slots, after its look in the file.
  tileOf(root, "Ember Wings").click();
  sheetKey(root, "Duplicate").click();
  assert.equal(text(sheet(root).querySelector("h2")), "Ember Wings copy");
  const copy = JSON.parse(await copyOf(root, "Copy looks.json")) as Look[];
  assert.deepEqual(copy.map((l) => l.id), ["classic", "ember-wings", "ember-wings-copy", "mint-cap-2"]);
  assert.deepEqual(copy[2].slots, { wings: "ember", trail: "#ffcf5a" });
});

test("slots: only for a game with slots; rows for a look nobody owns, the change listed and in looks.json; a name twice and bad values stop the copy keys; at most 8", async () => {
  const { root } = await game();
  tileOf(root, "Ember Wings").click();
  const fold = () => sheet(root).querySelector("details.adm-owners.adm-slots") as HTMLDetailsElement;
  assert.equal(fold().open, false, "a closed fold");
  assert.equal(text(fold().querySelector("summary")).trim(), "Slots2 of 8");
  const inputs = () => [...fold().querySelectorAll(".adm-slot > input")] as HTMLInputElement[];
  assert.deepEqual(inputs().map((i) => i.value), ["wings", "ember", "trail", "#ffcf5a"]);
  // A look with no slot in a game with slots: Add a slot.
  tileOf(root, "Classic").click();
  const add = () => [...fold().querySelectorAll("button.bk")].find((b) => text(b).trim() === "Add a slot") as HTMLButtonElement;
  assert.equal(text(fold().querySelector("summary")).trim(), "Slots0 of 8");
  add().click();
  assert.equal(fold().open, true, "the fold stays open while its rows change");
  assert.deepEqual(inputs().map((i) => i.value), ["slot-1", ""], "a new row has a name and no value");
  assert.ok(text(bar(root)).includes("Fix these first"), "an empty value is a mistake");
  assert.deepEqual(marks(tileOf(root, "Classic")), ["Changed", "1 problem"], "the tile hangs its problems");
  assert.equal(barKey(root, "Copy looks.json").disabled, true);
  typeInto(inputs()[0], "wings");
  typeInto(inputs()[1], "ember");
  isNone(bar(root).querySelector(".adm-draft-fix"));
  assert.equal(words(root), "1 changeClassic: slots (wings)");
  assert.equal(barKey(root, "Copy looks.json").disabled, false);
  assert.ok((await copyOf(root, "Copy looks.json")).includes('"slots": { "wings": "ember" }'), "looks.json has the slot on the look's own line");
  // A name twice, a bad name, a bad value: each named, and the copy keys wait.
  add().click();
  typeInto(inputs()[2], "wings");
  typeInto(inputs()[3], "flame");
  assert.ok(text(bar(root).querySelector(".adm-draft-fix")).includes('the slot name "wings" is used twice'));
  assert.equal(fold().querySelectorAll(".adm-slot .bk-tag.nt-tag--bad:not([hidden])").length, 1, "the row says Used twice");
  assert.ok(barKey(root, "Copy looks.json").disabled && barKey(root, "Copy for my AI").disabled);
  typeInto(inputs()[2], "Trail");
  assert.ok(text(bar(root)).includes('the slot name "Trail" must be 1 to 24 lowercase letters'));
  typeInto(inputs()[2], "trail");
  typeInto(inputs()[3], "Flame!");
  assert.ok(text(bar(root)).includes('"slots.trail" must be a word'));
  typeInto(inputs()[3], "#ffcf5a");
  isNone(bar(root).querySelector(".adm-draft-fix"));
  for (let i = 0; i < 6; i++) add().click();
  assert.equal(inputs().length, 16);
  assert.equal(add().disabled, true);
  assert.equal(text(fold().querySelector("summary")).trim(), "Slots8 of 8");
  // Remove a row.
  ([...fold().querySelectorAll(".adm-slot > button.bk")].at(-1) as HTMLButtonElement).click();
  assert.equal(inputs().length, 14);
});

test("slots: a look that players own keeps its slots (the rows and Add a slot are held); its price, name and colours may still change", async () => {
  const looks = LOOKS.map((l) => (l.id === "mint-cap" ? { ...l, slots: { scarf: "#1c6e4f" } } : l));
  const { root } = await game({ looks });
  tileOf(root, "Mint Cap").click();
  const fold = sheet(root).querySelector("details.adm-slots") as HTMLDetailsElement;
  assert.ok([...fold.querySelectorAll(".adm-slot > input")].every((i) => (i as HTMLInputElement).disabled));
  assert.ok([...fold.querySelectorAll("button.bk")].every((b) => (b as HTMLButtonElement).disabled));
  assert.ok(text(fold).includes("Players own it, so its slots stay."));
  pick(root, ".adm-ladder", "50¢");
  typeInto(sheet(root).querySelector('input[data-k="name"]')!, "Mint Cap Two");
  isNone(bar(root).querySelector(".adm-draft-fix"));
  assert.equal(words(root), "1 changeMint Cap Two: renamed from “Mint Cap”, 25¢ to 50¢");
  assert.equal(barKey(root, "Copy looks.json").disabled, false);
});

test("wear: an item has no Body colour or Hat; Worn as may change while nobody owns it, and is locked once a player does", async () => {
  const looks: Look[] = [...LOOKS, { id: "toy-spade", name: "Toy Spade", priceUsd: 0.1, wear: "shovel" }, { id: "echo-bat", name: "Echo Bat", priceUsd: 1, wear: "pinger" }];
  const { root } = await game({ looks, store: { orders: [], owned: [{ player: OTHER, lookId: "echo-bat", at: NOW - 40 }] } });
  tileOf(root, "Echo Bat").click();
  assert.equal((sheet(root).querySelector('select[data-k="wear"]') as HTMLSelectElement).disabled, true, "an owned item stays in its slot");
  tileOf(root, "Toy Spade").click();
  assert.ok(!text(sheet(root)).includes("Body colour") && !sheet(root).querySelector(".adm-choices"), "an item has no body colour or hat");
  const wear = sheet(root).querySelector('select[data-k="wear"]') as HTMLSelectElement;
  assert.deepEqual([...wear.options].map((o) => [o.value, text(o)]), [["outfit", "Outfit"], ["pinger", "pinger"], ["shovel", "shovel"], ["", "A new slot…"]]);
  assert.equal(wear.value, "shovel");
  choose(wear, "pinger");
  assert.equal(words(root), "1 changeToy Spade: worn as shovel to pinger");
  assert.ok((await copyOf(root, "Copy looks.json")).includes('"wear": "pinger"'), "looks.json has the new slot on the item's line");
  // A new wear slot, typed.
  choose(sheet(root).querySelector('select[data-k="wear"]') as HTMLSelectElement, "");
  const fresh = sheet(root).querySelector('input[data-k="wear-new"]') as HTMLInputElement;
  assert.equal(fresh.hidden, false);
  fresh.value = "charm";
  fresh.dispatchEvent(new win.Event("change") as unknown as Event);
  assert.equal(words(root), "1 changeToy Spade: worn as shovel to charm");
  tileOf(root, "Classic").click();
  assert.ok(text(sheet(root)).includes("Body colour"), "an outfit keeps its body colour and hat");
});

test("the Rounds on the same screen: a row for each round with its price tag, '3 sold · 1 ready' and Change; 'Not on sale' with its '?' while lives are off", async () => {
  const { root } = await playsGame();
  isNone(tab(root).querySelector(".cosmetics-kind"));
  const panel = $(tab(root), ".adm-shop > section.cd-panel.adm-panel.adm-rounds");
  assert.equal(text(panel.querySelector(".nt-panel-in > h2.cd-sign.cd-sign--hang")), "Rounds");
  assert.deepEqual(roundRows(root).map((r) => r.dataset.play), ["extra-round", "extra-life"]);
  const round = roundRow(root, "extra-round");
  assert.ok(round.matches("li.adm-row") && round.querySelector(":scope > .adm-pic.is-item svg.icon-round"));
  assert.deepEqual([...round.querySelectorAll(".adm-row-main > b > .bk-tag")].map((t) => [t.className, text(t)]), [["bk-tag nt-tag--sun", "5¢"]]);
  assert.deepEqual([...round.querySelectorAll(".adm-row-main > small.adm-and > span")].map((s) => text(s)), ["3 sold", "1 ready"]);
  const change = changeKey(round);
  assert.deepEqual([change.getAttribute("aria-label"), strip(change)], ["Change Extra round", stripOf("Change Extra round")]);
  const life = roundRow(root, "extra-life");
  assert.ok(life.querySelector(":scope > .adm-pic svg.icon-life"));
  assert.deepEqual([...life.querySelectorAll(".adm-row-main > b > .bk-tag")].map((t) => text(t)), ["2¢", "Not on sale"]);
  const q = life.querySelector('button.adm-q[aria-label="About Not on sale"]') as HTMLButtonElement;
  assert.equal(text(win.document.getElementById(q.getAttribute("aria-controls")!) as unknown as Element), "“Sell lives and continues” is off in Settings, Paid rounds. A life a player paid for stays usable.");
  assert.deepEqual([...panel.querySelectorAll(".adm-foot > .bk")].map((k) => text(k).trim()), ["Add a round"]);
  // D3: the word is "round", never "credit".
  assert.doesNotMatch(text(tab(root)), /credit/i);
});

test("a round opens in the same sheet: no Free rung, What it buys (no life while lives are off, but a life keeps its own), Use within; the Draft bar copies plays.json", async () => {
  const { root } = await playsGame();
  changeKey(roundRow(root, "extra-life")).click();
  assert.equal(text(sheet(root).querySelector("h2")), "Extra life");
  assert.ok(sheet(root).querySelector(".adm-edit-head > .adm-pic.adm-pic--l svg.icon-life"));
  assert.equal(text(sheet(root).querySelector(".adm-edit-head")), "Not sold yet");
  assert.deepEqual(rungs(root), ["1¢", "2¢", "5¢", "25¢", "50¢", "$1", "Other"]);
  assert.deepEqual(rungOn(root), ["2¢"]);
  const uses = () => [...sheet(root).querySelectorAll('select[data-k="use"] option')].map((o) => (o as HTMLOptionElement).value);
  assert.deepEqual(uses(), ["round", "level", "life"], "its own use stays offered");
  assert.equal((sheet(root).querySelector('select[data-k="use"]') as HTMLSelectElement).value, "life");
  assert.ok([...sheet(root).querySelectorAll(".adm-field-head")].some((f) => text(f).includes("Not on sale") && f.querySelector('button.adm-q[aria-label="About Not on sale"]')));
  assert.equal((sheet(root).querySelector('input[data-k="days"]') as HTMLInputElement).value, "30");
  assert.deepEqual([...sheet(root).querySelectorAll(".nt-panel-in > .nt-row > .bk")].map((k) => text(k).trim()), ["Done", "Remove"]);
  changeKey(roundRow(root, "extra-round")).click();
  assert.deepEqual(uses(), ["round", "level"]);
  assert.equal(text(sheet(root).querySelector(".adm-edit-head .adm-exact")), "0.1500 XNO earned");
  // A price: the row says Changed, the bar says it, and plays.json is the only file: its key is the sun.
  changeKey(roundRow(root, "extra-life")).click();
  pick(root, ".adm-ladder", "5¢");
  assert.deepEqual([...roundRow(root, "extra-life").querySelectorAll(".bk-tag")].map((t) => text(t)), ["5¢", "Not on sale", "Changed"]);
  assert.equal(words(root), "1 changeExtra life: 2¢ to 5¢");
  assert.deepEqual(barKeys(root), ["Start over", "Copy for my AI", "Copy plays.json"]);
  assert.ok(barKey(root, "Copy plays.json").matches(".bk--main"));
  const file = await copyOf(root, "Copy plays.json");
  assert.equal(file, playsJson([PLAYS[0], { ...PLAYS[1], priceUsd: 0.05 }]));
  assert.deepEqual(JSON.parse(file), [PLAYS[0], { ...PLAYS[1], priceUsd: 0.05 }]);
  // Use within: a day count other than 30 is written; the row says it.
  typeInto(sheet(root).querySelector('input[data-k="days"]')!, "14");
  assert.ok(roundRow(root, "extra-life").textContent!.includes("use within 14 days"));
  assert.deepEqual(JSON.parse(await copyOf(root, "Copy plays.json"))[1], { ...PLAYS[1], priceUsd: 0.05, useWithinDays: 14 });
  // A look changes too: both files, Copy looks.json is the one sun, last.
  tileOf(root, "Mint Cap").click();
  pick(root, ".adm-ladder", "50¢");
  assert.deepEqual(barKeys(root), ["Start over", "Copy for my AI", "Copy plays.json", "Copy looks.json"]);
  assert.ok(!barKey(root, "Copy plays.json").matches(".bk--main") && barKey(root, "Copy looks.json").matches(".bk--main"));
  const prompt = await copyOf(root, "Copy for my AI");
  assert.ok(prompt.includes("Replace looks.json") && prompt.includes("Replace plays.json"), "one message for both files");
});

test("rounds: removing a round with a round ready is a problem (D3 words); a removed round keeps 'Put back'; Add a round opens 'Extra round' with a free id", async () => {
  const { root } = await playsGame();
  changeKey(roundRow(root, "extra-round")).click();
  sheetKey(root, "Remove").click();
  assert.equal(sheet(root).hidden, true);
  const gone = roundRow(root, "extra-round");
  assert.ok(gone.classList.contains("adm-gone"));
  assert.ok(text(gone).includes("Removed"));
  const back = [...gone.querySelectorAll("button.bk")].find((b) => text(b).trim() === "Put back") as HTMLButtonElement;
  isSame(active(), back);
  const fix = bar(root).querySelector(".adm-draft-fix[role=alert]") as HTMLElement;
  assert.equal(text(fix.querySelector("b")), "Fix these first");
  assert.deepEqual([...fix.querySelectorAll("li")].map((li) => text(li)), ["Extra round: 1 paid round is ready. Keep it until it is used."]);
  assert.equal(barKey(root, "Copy plays.json").disabled, true);
  assert.doesNotMatch(text(tab(root)), /credit/i);
  back.click();
  assert.equal(bar(root).hidden, true);
  assert.deepEqual(roundRows(root).map((r) => r.dataset.play), ["extra-round", "extra-life"], "back in its place");
  // Add a round: the default name, a free id, New on its row, opened in the sheet.
  $(tab(root), ".adm-rounds .adm-foot > .bk").click();
  assert.equal(text(sheet(root).querySelector("h2")), "Extra round");
  assert.deepEqual(roundRows(root).map((r) => r.dataset.play), ["extra-round", "extra-life", "extra-round-2"]);
  assert.deepEqual([...roundRow(root, "extra-round-2").querySelectorAll(".bk-tag")].map((t) => text(t)), ["5¢", "New"]);
  assert.equal(words(root), "1 changeNew: Extra round");
});

test("a life or a continue is offered only while Sell lives and continues is on: the tab reads the game's settings, and follows them with the draft kept", async () => {
  const on = await playsGame({ settings: { [SETTING_KEYS.sellLives]: "on" } });
  assert.deepEqual([...roundRow(on.root, "extra-life").querySelectorAll(".bk-tag")].map((t) => text(t)), ["2¢"], "no Not on sale");
  changeKey(roundRow(on.root, "extra-round")).click();
  assert.deepEqual([...sheet(on.root).querySelectorAll('select[data-k="use"] option')].map((o) => (o as HTMLOptionElement).value), ["round", "level", "life", "continue"]);
  // The view alone: a switch of Settings (setSellLives) redraws the rows and the open sheet, and keeps the draft.
  const shop = shopView({ looks: LOOKS, plays: PLAYS, rounds: true });
  shop.update({ orders: [], players: [], repo: null, plays: [] });
  win.document.body.append(shop.el as unknown as Node);
  assert.equal(shop.focus("extra-round"), true, "a round opens by its id");
  const uses = () => [...shop.el.querySelectorAll('.adm-edit select[data-k="use"] option')].map((o) => (o as HTMLOptionElement).value);
  assert.deepEqual(uses(), ["round", "level"]);
  pick(shop.el, ".adm-ladder", "25¢");
  shop.setSellLives(true);
  assert.deepEqual(uses(), ["round", "level", "life", "continue"]);
  isNone(shop.el.querySelector('.adm-rounds li[data-play="extra-life"] .bk-tag:nth-child(2)'));
  shop.setSellLives(false);
  assert.deepEqual(uses(), ["round", "level"]);
  assert.ok(text(shop.el.querySelector(".adm-draft-words")).includes("Extra round: 5¢ to 25¢"), "the draft is kept");
  assert.equal(shop.focus("mint-cap"), true, "a look opens by its id");
  assert.equal(text(shop.el.querySelector(".adm-edit h2")), "Mint Cap");
  assert.equal(shop.focus("no-such-id"), false);
  shop.el.remove();
});

test("Open on GitHub: with the game's repository, a link to the file that changed", async () => {
  const { root } = await playsGame({ repo: "hive-studio/hive-run" });
  changeKey(roundRow(root, "extra-life")).click();
  pick(root, ".adm-ladder", "5¢");
  const link = () => [...barRow(root).children].find((k) => text(k).trim() === "Open on GitHub") as HTMLAnchorElement;
  assert.ok(link().matches("a.bk.bk--s"));
  assert.deepEqual([link().getAttribute("href"), link().getAttribute("target"), link().getAttribute("rel")], ["https://github.com/hive-studio/hive-run/edit/main/plays.json", "_blank", "noopener noreferrer"]);
  tileOf(root, "Mint Cap").click();
  pick(root, ".adm-ladder", "50¢");
  assert.equal(link().getAttribute("href"), "https://github.com/hive-studio/hive-run/edit/main/looks.json");
  assert.deepEqual(barKeys(root), ["Start over", "Copy for my AI", "Open on GitHub", "Copy plays.json", "Copy looks.json"]);
  const q = bar(root).querySelector('button.adm-q[aria-label="About the draft"]') as HTMLButtonElement;
  const note = text(win.document.getElementById(q.getAttribute("aria-controls")!) as unknown as Element);
  assert.ok(note.includes("Copy looks.json and plays.json, paste each over its file in your repo") && !note.includes("give the admin your repository"), note);
});

test("the draft, the open sheet, the filter and the sort stay when the owner goes to another tab and back, and after a new read", async () => {
  const { root, mounted } = await game();
  filterKey(root, "sale").click();
  choose(sortSelect(root), "name");
  tileOf(root, "Mint Cap").click();
  pick(root, ".adm-ladder", "50¢");
  $(root, "#n133-tab-orders").click();
  $(root, "#n133-tab-cosmetics").click();
  assert.deepEqual(rungOn(root), ["50¢"]);
  await mounted.reload();
  assert.equal($(root, "#n133-tab-cosmetics").getAttribute("aria-selected"), "true", "a new read keeps the tab");
  assert.equal(sheet(root).hidden, false);
  assert.equal(text(sheet(root).querySelector("h2")), "Mint Cap");
  assert.deepEqual(rungOn(root), ["50¢"]);
  assert.equal(words(root), "1 changeMint Cap: 25¢ to 50¢");
  assert.equal(filterKey(root, "sale").getAttribute("aria-pressed"), "true");
  assert.equal(sortSelect(root).value, "name");
  assert.deepEqual(names(root), ["Ember Wings", "Mint Cap"]);
});

test("shelfFilter, shelfSort and lookSort are pure; equal looks keep their order in both directions", () => {
  const stats = new Map([
    ["mint-cap", { owners: 1, paid: 1, paidCents: 25, late: 0 }],
    ["ember-wings", { owners: 2, paid: 0, paidCents: 0, late: 0 }],
  ]);
  assert.deepEqual(LOOKS.filter((l) => shelfFilter(l, "unsold", stats.get(l.id))).map((l) => l.id), [], "a look with owners is sold");
  assert.deepEqual(LOOKS.filter((l) => shelfFilter(l, "unsold", undefined)).map((l) => l.id), ["mint-cap", "ember-wings"]);
  assert.deepEqual(LOOKS.filter((l) => shelfFilter(l, "free", undefined)).map((l) => l.id), ["classic"]);
  // The 0.20 sorts (exported): kept.
  assert.deepEqual(shelfSort(LOOKS, "best", stats).map((l) => l.id), ["mint-cap", "ember-wings", "classic"]);
  assert.deepEqual(shelfSort(LOOKS, "price-desc", stats).map((l) => l.id), ["mint-cap", "ember-wings", "classic"]);
  assert.deepEqual(shelfSort(LOOKS, "file", stats).map((l) => l.id), LOOKS.map((l) => l.id));
  // The tab's sort (D5).
  const ids = (ls: Look[]) => ls.map((l) => l.id);
  assert.deepEqual(ids(lookSort(LOOKS, "best", "desc", stats)), ["mint-cap", "ember-wings", "classic"], "money, then owners");
  assert.deepEqual(ids(lookSort(LOOKS, "best", "asc", stats)), ["classic", "ember-wings", "mint-cap"]);
  assert.deepEqual(ids(lookSort(LOOKS, "price", "desc", stats)), ["mint-cap", "ember-wings", "classic"]);
  assert.deepEqual(ids(lookSort(LOOKS, "price", "asc", stats)), ["classic", "mint-cap", "ember-wings"]);
  assert.deepEqual(ids(lookSort(LOOKS, "name", "asc", stats)), ["classic", "ember-wings", "mint-cap"]);
  assert.deepEqual(ids(lookSort(LOOKS, "newest", "desc", stats)), ["ember-wings", "mint-cap", "classic"]);
  assert.deepEqual(ids(lookSort(LOOKS, "newest", "asc", stats, (l) => (l.id === "classic" ? 9 : 0))), ["mint-cap", "ember-wings", "classic"]);
  const looks = [2, 10, 1].map((n): Look => ({ id: `look-${n}`, name: `Look ${n}`, priceUsd: 0.05, change: { body: "#336699" } }));
  assert.deepEqual(ids(lookSort(looks, "name", "asc", new Map())), ["look-1", "look-2", "look-10"], "Look 2 before Look 10");
  assert.deepEqual(LOOKS.map((l) => l.id), ["classic", "mint-cap", "ember-wings"], "the input is not changed");
});

test("the Looks tab: a game that passes no plays sells no rounds, and has no Rounds panel (as in 0.20)", async () => {
  const { root } = await game();
  isNone(tab(root).querySelector(".adm-rounds"), "no Rounds panel");
  isNone(tab(root).querySelector("p.adm-rounds-none"), "no 'Your game sells no rounds.'");
  assert.ok(!text(tab(root)).includes("Add a round"), "no Add a round");
});
