// The admin's shared pieces (src/admin/panel/ui.ts, dom.ts's key and copyKey, adminIcons.ts) in a fake DOM (happy-dom): each one is the markup of the
// design's mocks (nano133-notes/kit-admin-facelift/final), so the panel's stylesheet applies to it, and each one says its state to a screen reader.
import assert from "node:assert/strict";
import test, { before } from "node:test";
import { readFileSync } from "node:fs";
import { Window } from "happy-dom";
import { stripOf } from "../src/keys/strip.js";

let win: Window;
let ui: typeof import("../src/admin/panel/ui.js");
let dom: typeof import("../src/admin/panel/dom.js");
let icons: typeof import("../src/admin/panel/adminIcons.js");
const copied: string[] = [];

before(async () => {
  win = new Window({ url: "https://game.example" });
  Object.assign(globalThis, { document: win.document, window: win, HTMLElement: win.HTMLElement, Node: win.Node, Event: win.Event });
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard: { writeText: async (t: string) => void copied.push(t) } } });
  ui = await import("../src/admin/panel/ui.js");
  dom = await import("../src/admin/panel/dom.js");
  icons = await import("../src/admin/panel/adminIcons.js");
});

const text = (el: Element | null) => el?.textContent ?? "";
const strip = (el: Element) => (el as HTMLElement).style.getPropertyValue("--bk-strip");
const tick = () => new Promise((r) => setTimeout(r, 0));
const key = (el: Element, k: string) => el.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true }) as unknown as Event);
const mount = (...els: Element[]) => {
  const box = win.document.createElement("div") as unknown as HTMLElement;
  win.document.body.append(box as unknown as Node);
  box.append(...els);
  return box;
};

test("key: one block key, its variants as classes, a button of type button, its strip from the label, and a label for an icon key", () => {
  const plain = ui.key("Save");
  assert.equal(plain.tagName, "BUTTON");
  assert.equal(plain.getAttribute("type"), "button");
  assert.equal(plain.className, "bk");
  assert.equal(text(plain), "Save");
  assert.equal(strip(plain), stripOf("Save"));
  assert.equal(plain.hasAttribute("aria-label"), false, "a key with words needs no label");
  assert.equal(plain.getAttribute("style")?.includes("border") ?? false, false);

  assert.equal(ui.key("Close the game", { variant: ["s", "danger"] }).className, "bk bk--s bk--main nt-key--danger");
  assert.equal(ui.key("Go", { variant: "big" }).className, "bk bk--big");
  assert.equal(ui.key("Pick", { variant: "tile", class: "adm-wallet" }).className, "bk bk--tile adm-wallet");

  const icon = ui.key("Copy the block", { variant: "icon", icon: icons.adminIcon("copy", 18) });
  assert.equal(icon.className, "bk bk--icon");
  assert.equal(icon.getAttribute("aria-label"), "Copy the block");
  assert.equal(text(icon), "", "an icon key shows no words");
  assert.equal(icon.firstElementChild?.tagName.toLowerCase(), "svg");

  const back = ui.key("Back to the game", { variant: "s", href: "/", words: [dom.h("span", { class: "adm-hide-s" }, "Back to the game"), dom.h("span", { class: "adm-show-s" }, "Game")], aria: "Back to the game" });
  assert.equal(back.tagName, "A");
  assert.equal(back.getAttribute("href"), "/");
  assert.equal(back.hasAttribute("type"), false);
  assert.equal(back.getAttribute("aria-label"), "Back to the game");

  const pressed = ui.key("Paid 31", { variant: "s", strip: "Paid", pressed: true });
  assert.equal(pressed.getAttribute("aria-pressed"), "true");
  assert.equal(strip(pressed), stripOf("Paid"), "a key whose words change keeps one strip");
  assert.equal(ui.key("Off", { disabled: true }).disabled, true);
});

test("h: a strip prop sets --bk-strip through the CSSOM, never an attribute of its own; the painter is the admin's (ui.ts installs it)", () => {
  const el = dom.h("button", { class: "bk bk--s", strip: "Sign out" }, "Sign out");
  assert.equal(strip(el), stripOf("Sign out"));
  assert.equal(el.hasAttribute("strip"), false);
  assert.equal(el.hasAttribute("style"), true, "a CSSOM write");
  assert.doesNotMatch(readFileSync(new URL("../src/admin/panel/dom.ts", import.meta.url), "utf8"), /^import .*keys\/strip/m, "dom.ts (shared with the shop, the emotes and the sign-in) does not load the strip's hash");
});

test("copyKey: an icon key that copies the exact value, says Copied for a moment, and shows the tick meanwhile", async () => {
  copied.length = 0;
  const raw = "0.241400000000000000000000000001";
  const b = ui.copyIconKey(raw, `Copy the amount: 0.2414 XNO`, "Copy the amount");
  mount(b);
  assert.equal(b.className, "bk bk--icon copy-key");
  assert.equal(b.getAttribute("aria-label"), "Copy the amount: 0.2414 XNO");
  assert.equal(b.title, "Copy the amount: 0.2414 XNO");
  assert.equal(strip(b), stripOf("Copy the amount"));
  assert.ok(b.querySelector("svg.icon-copy"));
  b.click();
  await tick();
  assert.deepEqual(copied, [raw], "the exact value, not the rounded one");
  assert.equal(text(b.querySelector('[role="status"]')), "Copied");
  assert.ok(b.hasAttribute("data-copied"));
  assert.ok(b.querySelector("svg.icon-check"), "the tick shows");
  b.click();
  await tick();
  assert.ok(b.querySelector("svg.icon-check"));
  await new Promise((r) => setTimeout(r, 1600));
  assert.ok(b.querySelector("svg.icon-copy"), "the copy picture comes back, not the tick");
  assert.equal(b.hasAttribute("data-copied"), false);
});

test("dom's copyKey (today's views): an icon block key named by its label, copying the exact value", async () => {
  copied.length = 0;
  const b = dom.copyKey("H1", "Copy the block hash", icons.adminIcon("copy", 14));
  mount(b);
  assert.equal(b.className, "bk bk--icon copy-key");
  assert.equal(b.getAttribute("type"), "button");
  assert.equal(b.getAttribute("aria-label"), "Copy the block hash");
  assert.equal(strip(b), stripOf("Copy the block hash"));
  assert.equal(text(b), "", "no visible word: the hidden line speaks");
  b.click();
  await tick();
  assert.deepEqual(copied, ["H1"]);
  assert.equal(text(b.querySelector('.adm-sr[role="status"]')), "Copied");
});

test("panel: paper or the board, with its title on a hanging sign that names it", () => {
  const p = ui.panel({ id: "sales", title: "Sales", class: "adm-salelist" }, dom.h("p", {}, "Hello"));
  assert.equal(p.el.tagName, "SECTION");
  assert.equal(p.el.className, "cd-panel adm-panel adm-salelist");
  assert.equal(p.el.getAttribute("aria-labelledby"), "n133-h-sales");
  assert.equal(p.body.className, "nt-panel-in");
  assert.equal(p.sign.tagName, "H2");
  assert.equal(p.sign.className, "cd-sign cd-sign--hang");
  assert.equal(p.sign.id, "n133-h-sales");
  assert.equal(text(p.sign), "Sales");
  assert.equal(p.body.lastElementChild?.tagName, "P");
  const board = ui.panel({ id: "once", title: "Set once", board: true, heading: "h1", hang: false });
  assert.equal(board.el.className, "cd-panel cd-panel--board adm-panel");
  assert.equal(board.sign.tagName, "H1");
  assert.equal(board.sign.className, "cd-sign");
});

test("tip: the round ? key says aria-expanded and names its note; a press or a tap opens it, Escape and a press elsewhere close it", () => {
  const [q, note] = ui.tip("maintenance", "On closes the game.");
  const outside = dom.h("button", {}, "Elsewhere");
  const row = mount(dom.h("div", { class: "adm-set" }, dom.h("span", { class: "adm-set-name" }, "Maintenance"), q, note), outside);
  assert.equal(q.className, "adm-q");
  assert.equal(q.getAttribute("type"), "button");
  assert.equal(q.getAttribute("aria-label"), "About maintenance");
  assert.equal(q.hasAttribute("data-not-bk"), true, "not a block key, on purpose");
  assert.equal(text(q), "?");
  assert.equal(q.querySelector("span")?.getAttribute("aria-hidden"), "true");
  assert.equal(note.className, "adm-tip");
  assert.equal(q.getAttribute("aria-controls"), note.id);
  assert.equal(q.nextElementSibling, note, "the note follows the key (the stylesheet shows it by .adm-q[aria-expanded=true] ~ .adm-tip)");
  assert.equal(note.hidden, false, "never [hidden]: the stylesheet shows and hides it");
  assert.equal(q.getAttribute("aria-expanded"), "false");
  q.click();
  assert.equal(q.getAttribute("aria-expanded"), "true");
  q.click();
  assert.equal(q.getAttribute("aria-expanded"), "false", "a second press closes it");
  q.click();
  key(q, "Escape");
  assert.equal(q.getAttribute("aria-expanded"), "false");
  assert.equal(win.document.activeElement, q, "Escape gives the focus back to the key");
  q.click();
  note.dispatchEvent(new win.Event("pointerdown", { bubbles: true }) as unknown as Event);
  assert.equal(q.getAttribute("aria-expanded"), "true", "a press on the note keeps it open");
  outside.dispatchEvent(new win.Event("pointerdown", { bubbles: true }) as unknown as Event);
  assert.equal(q.getAttribute("aria-expanded"), "false", "a press (or a tap) elsewhere closes it");
  const [q2] = ui.tip("passkeys", "Another.");
  assert.notEqual(q2.getAttribute("aria-controls"), q.getAttribute("aria-controls"), "each note has its own id");
  row.remove();
});

test("fold: a board fold with its title, its state tag and the chevron; the tag can change", () => {
  const f = ui.fold({ id: "switches", title: "Game switches", tag: ui.stateTag("ok", "Set here"), open: true }, dom.h("p", { class: "adm-board-note" }, "Each press saves at once."));
  assert.equal(f.el.tagName, "DETAILS");
  assert.equal(f.el.className, "adm-fold");
  assert.equal(f.el.open, true);
  const parts = [...f.summary.children].map((c) => `${c.tagName.toLowerCase()}.${c.getAttribute("class")}`);
  assert.deepEqual(parts, ["h3.null", "span.bk-tag nt-tag--ok", "svg.icon icon-chevron adm-chev"]);
  assert.equal(f.summary.querySelector("h3")!.id, "n133-f-switches");
  assert.ok(f.summary.hasAttribute("data-not-bk"));
  assert.equal(f.body.className, "adm-fold-body");
  f.setTag(ui.stateTag("plain", "2"));
  assert.deepEqual([...f.summary.querySelectorAll(".bk-tag")].map((t) => text(t)), ["2"]);
  assert.equal(f.summary.lastElementChild?.getAttribute("class"), "icon icon-chevron adm-chev", "the chevron stays last");
  f.setTag(null);
  assert.equal(f.summary.querySelector(".bk-tag"), null);
  assert.equal(ui.fold({ id: "x", title: "Closed" }).el.open, false);
});

test("rowFold, cell and listRow: the rows of the mocks' lists", () => {
  const r = ui.rowFold({ cells: [ui.cell("Mint Cap", "Today, 2:40 PM"), ui.cell(null, "nano_3abc…wxyz", "who"), ui.cell("0.2414 XNO", "≈ $0.25", "amt")], more: [dom.h("p", {}, "Block")], three: false });
  assert.equal(r.className, "adm-fold-row");
  const summary = r.querySelector("summary")!;
  assert.deepEqual([...summary.children].map((c) => c.getAttribute("class")), ["adm-cell", "adm-cell adm-cell--who", "adm-cell adm-cell--amt", "icon icon-chevron adm-chev"]);
  assert.equal(summary.querySelector(".adm-cell--who b"), null, "a cell with no main words has only its quiet line");
  // The mocks' amount cell has the exact face, and the address cell is monospace (sales.html): the sheet's rules for them reach these.
  assert.equal(summary.querySelector(".adm-cell--amt > b")?.className, "adm-exact");
  assert.equal(text(summary.querySelector(".adm-cell--amt > b.adm-exact")), "0.2414 XNO");
  assert.equal(summary.querySelector(".adm-cell--who > small")?.className, "nt-mono");
  assert.equal(summary.querySelector(".adm-cell:not(.adm-cell--who):not(.adm-cell--amt) > b")?.hasAttribute("class"), false);
  assert.equal(summary.querySelector(".adm-cell--amt > small")?.hasAttribute("class"), false);
  assert.equal(r.querySelector(".adm-more")?.textContent, "Block");
  assert.equal(ui.rowFold({ cells: [], more: [], three: true }).className, "adm-fold-row adm-fold-row--3");
  const row = ui.listRow({ main: "Today, 2:40 PM", sub: ["United States (US)", "Chrome on macOS"] });
  assert.equal(row.className, "adm-row");
  assert.equal(row.querySelector(".adm-row-main small")?.className, "adm-and");
  assert.deepEqual([...row.querySelectorAll(".adm-and span")].map((s) => text(s)), ["United States (US)", "Chrome on macOS"]);
  const money = ui.listRow({ main: "nano_1abc", mono: true, sub: "Owns 3 looks", end: "0.2414 XNO", endSub: "≈ $0.25", keys: [ui.key("Remove", { variant: ["s", "danger"] })] });
  assert.equal(money.querySelector(".adm-row-main b")?.className, "nt-mono");
  assert.equal(money.querySelector(".adm-row-main small")?.hasAttribute("class"), false);
  assert.equal(text(money.querySelector(".adm-row-end .adm-exact")), "0.2414 XNO");
  assert.ok(money.lastElementChild?.classList.contains("nt-key--danger"));
});

test("copyBox: the exact amount or the full address in monospace, with a Copy key whose label says what it copies", async () => {
  copied.length = 0;
  const amt = ui.copyBox({ kind: "amount", value: "0.2414", usd: "0.25" });
  mount(amt);
  assert.equal(amt.className, "adm-copy adm-copy--amt");
  assert.deepEqual([...amt.children].map((c) => c.getAttribute("class")), ["adm-exact", "adm-usd", "bk bk--icon copy-key"]);
  assert.equal(text(amt.querySelector(".adm-exact")), "0.2414 XNO");
  assert.equal(text(amt.querySelector(".adm-usd")), "≈ $0.25");
  const b = amt.querySelector("button")!;
  assert.equal(b.getAttribute("aria-label"), "Copy the amount: 0.2414 XNO");
  assert.equal(strip(b), stripOf("Copy the amount"));
  b.click();
  await tick();
  assert.deepEqual(copied, ["0.2414"], "the amount alone, as a wallet takes it");
  const exact = "0.241400000000000000000000000001";
  assert.equal(text(ui.copyBox({ kind: "amount", value: exact }).querySelector(".adm-exact")), `${exact} XNO`, "never rounded");
  // Decision D4: fewer than 4 decimals show padded, and the key copies the amount as given.
  const half = ui.copyBox({ kind: "amount", value: "0.5" });
  mount(half);
  assert.equal(text(half.querySelector(".adm-exact")), "0.5000 XNO");
  assert.equal(half.querySelector("button")!.getAttribute("aria-label"), "Copy the amount: 0.5000 XNO");
  half.querySelector("button")!.click();
  await tick();
  assert.equal(copied.at(-1), "0.5");
  const to = ui.copyBox({ kind: "address", value: `nano_1${"a".repeat(59)}` });
  mount(to);
  assert.equal(to.className, "adm-copy adm-copy--to");
  assert.equal(text(to.querySelector(".nt-mono")), `nano_1${"a".repeat(59)}`, "the whole address");
  assert.equal(to.querySelector("button")!.getAttribute("aria-label"), "Copy the address");
  const from = ui.copyBox({ kind: "address", value: "ABC", label: "Copy the address it came from" });
  assert.equal(from.querySelector("button")!.getAttribute("aria-label"), "Copy the address it came from");
  assert.equal(strip(from.querySelector("button")!), stripOf("Copy the address"));
  to.querySelector("button")!.click();
  await tick();
  assert.equal(copied.at(-1), `nano_1${"a".repeat(59)}`);
});

test("stateTag and dangerKey: a tag is a fact with its colour; the danger key is a small main key with the danger face", () => {
  assert.equal(ui.stateTag("ok", "Live").className, "bk-tag nt-tag--ok");
  assert.equal(ui.stateTag("warn", "Test mode").className, "bk-tag nt-tag--warn");
  assert.equal(ui.stateTag("bad", "Maintenance").className, "bk-tag nt-tag--bad");
  assert.equal(ui.stateTag("info", "N").className, "bk-tag nt-tag--info");
  assert.equal(ui.stateTag("plain", "Free").className, "bk-tag");
  assert.equal(ui.stateTag("sun", "25¢", "adm-mark").className, "bk-tag nt-tag--sun adm-mark");
  assert.equal(strip(ui.stateTag("ok", "Live")), "", "a tag has no strip");
  const d = ui.dangerKey("Sign out everywhere", { icon: icons.adminIcon("signOut", 18) });
  assert.equal(d.className, "bk bk--s bk--main nt-key--danger");
  assert.equal(text(d), "Sign out everywhere");
  assert.equal(strip(d), stripOf("Sign out everywhere"));
});

test("switchKey: the block switch with its knob first and the word On or Off; a press asks, set() draws", () => {
  const asked: boolean[] = [];
  const sw = ui.switchKey("Nanoterra emotes", false, (next) => asked.push(next));
  assert.equal(sw.el.className, "bk bk--switch");
  assert.equal(sw.el.getAttribute("role"), "switch");
  assert.equal(sw.el.getAttribute("type"), "button");
  assert.equal(sw.el.getAttribute("aria-label"), "Nanoterra emotes");
  assert.equal(sw.el.getAttribute("aria-checked"), "false");
  assert.equal(strip(sw.el), stripOf("Nanoterra emotes"));
  assert.deepEqual([...sw.el.children].map((c) => c.tagName), ["I", "SPAN"]);
  assert.equal(sw.el.firstElementChild?.getAttribute("aria-hidden"), "true");
  assert.equal(text(sw.el), "Off");
  sw.el.click();
  assert.deepEqual(asked, [true]);
  assert.equal(sw.el.getAttribute("aria-checked"), "false", "nothing changes before the server saved it");
  sw.set(true);
  assert.equal(sw.el.getAttribute("aria-checked"), "true");
  assert.equal(text(sw.el), "On");
  assert.equal(sw.on, true);
  sw.el.click();
  assert.deepEqual(asked, [true, false]);
  const named = ui.switchKey("Maintenance", true, undefined, { labelledBy: "n133-maint-name" });
  assert.equal(named.el.getAttribute("aria-labelledby"), "n133-maint-name");
  assert.equal(named.el.hasAttribute("aria-label"), false);
});

test("filterKeys: keys with counts in one group, the chosen one pressed; the strip is the word alone", () => {
  const seen: string[] = [];
  const f = ui.filterKeys({
    label: "Show sales",
    value: "paid",
    keys: [
      { id: "paid", words: "Paid", count: 31 },
      { id: "paid_late", words: "Paid late", count: 2 },
      { id: "open", words: "Waiting", count: 3 },
      { id: "all", words: "All" },
    ],
    onChange: (id) => seen.push(id),
  });
  mount(f.el);
  assert.equal(f.el.className, "adm-filters");
  assert.equal(f.el.getAttribute("role"), "group");
  assert.equal(f.el.getAttribute("aria-label"), "Show sales");
  const keys = [...f.el.querySelectorAll("button")];
  assert.deepEqual(keys.map((k) => text(k)), ["Paid 31", "Paid late 2", "Waiting 3", "All"]);
  assert.deepEqual(keys.map((k) => k.className), ["bk bk--s", "bk bk--s", "bk bk--s", "bk bk--s"]);
  assert.deepEqual(keys.map((k) => k.getAttribute("aria-pressed")), ["true", "false", "false", "false"]);
  assert.equal(strip(keys[1]), stripOf("Paid late"));
  keys[1].click();
  assert.deepEqual(seen, ["paid_late"]);
  assert.equal(f.value(), "paid_late");
  assert.deepEqual(keys.map((k) => k.getAttribute("aria-pressed")), ["false", "true", "false", "false"]);
  keys[1].click();
  assert.deepEqual(seen, ["paid_late"], "a press on the chosen key changes nothing");
  f.setCounts({ paid: 1200 });
  assert.equal(text(keys[0]), "Paid 1,200");
  assert.equal(strip(keys[0]), stripOf("Paid"), "the strip stays when the count changes");
  f.set("all");
  assert.equal(keys[3].getAttribute("aria-pressed"), "true");
  assert.deepEqual(seen, ["paid_late"], "set() from the code calls nothing");
});

test("sortControl (D5): Sort, a select with its own label, and a direction key: not pressed ascending, pressed descending, its label the order now", () => {
  const seen: [string, string][] = [];
  const s = ui.sortControl({
    label: "Sort the sales",
    fields: [
      { id: "time", words: "Time", dir: "desc" },
      { id: "amount", words: "Amount", dir: "desc" },
      { id: "name", words: "Name", dir: "asc" },
    ],
    field: "time",
    dir: "desc",
    onChange: (f, d) => seen.push([f, d]),
  });
  mount(s.el);
  assert.equal(s.el.tagName, "DIV", "not a label: a key in a label would press with it");
  assert.equal(s.el.className, "adm-sort");
  assert.equal(text(s.el.firstElementChild), "Sort");
  const select = s.el.querySelector("select")!;
  assert.equal(select.getAttribute("aria-label"), "Sort the sales");
  assert.equal(select.className, "nt-field");
  assert.equal(select.parentElement?.className, "adm-select");
  assert.ok(select.parentElement?.querySelector("svg.icon-chevron"), "the inline chevron (no data: picture)");
  assert.deepEqual([...select.options].map((o) => [o.value, text(o)]), [["time", "Time"], ["amount", "Amount"], ["name", "Name"]]);
  const way = s.el.querySelector("button.adm-sort-dir") as HTMLButtonElement;
  assert.equal(way.className, "bk bk--s bk--icon adm-sort-dir");
  assert.equal(strip(way), stripOf("Sort order"));
  assert.ok(way.querySelector("svg.icon-sortAsc"), "one arrow: the stylesheet turns it down while the key is pressed");
  assert.equal(way.getAttribute("aria-pressed"), "true");
  assert.equal(way.getAttribute("aria-label"), "Sort descending");
  way.click();
  assert.equal(way.getAttribute("aria-pressed"), "false");
  assert.equal(way.getAttribute("aria-label"), "Sort ascending");
  assert.deepEqual(seen, [["time", "asc"]]);
  select.value = "name";
  select.dispatchEvent(new win.Event("change") as unknown as Event);
  assert.deepEqual(seen.at(-1), ["name", "asc"], "a new field starts in its own direction");
  select.value = "amount";
  select.dispatchEvent(new win.Event("change") as unknown as Event);
  assert.deepEqual(seen.at(-1), ["amount", "desc"]);
  assert.equal(way.getAttribute("aria-label"), "Sort descending");
  s.set("name", "asc");
  assert.deepEqual([s.field(), s.dir(), select.value, way.getAttribute("aria-pressed")], ["name", "asc", "name", "false"]);
  assert.equal(seen.length, 3, "set() from the code calls nothing");
});

test("sortRows: ascending and descending, stable for equal keys, words as a person reads them, no key last", () => {
  const rows = [
    { n: "Look 10", v: 2, i: 0 },
    { n: "look 2", v: 1, i: 1 },
    { n: "Apple", v: 2, i: 2 },
    { n: "Zed", v: null, i: 3 },
    { n: "Look 2", v: 1, i: 4 },
  ];
  const ids = (r: typeof rows) => r.map((x) => x.i);
  assert.deepEqual(ids(ui.sortRows(rows, (r) => r.n, "asc")), [2, 1, 4, 0, 3], "Look 2 before Look 10; upper or lower case alike, in their order");
  assert.deepEqual(ids(ui.sortRows(rows, (r) => r.n, "desc")), [3, 0, 1, 4, 2]);
  assert.deepEqual(ids(ui.sortRows(rows, (r) => r.v, "asc")), [1, 4, 0, 2, 3], "equal keys keep their order; null last");
  assert.deepEqual(ids(ui.sortRows(rows, (r) => r.v, "desc")), [0, 2, 1, 4, 3], "stable in both directions; null still last");
  assert.deepEqual(ids(rows), [0, 1, 2, 3, 4], "pure: the rows given are not moved");
});

test("sortRows: amounts as decimal text (the summary's xno and usd) by their value, exactly", () => {
  const money = ["0.5", "0.25", "0.058", "1.8658", "0.4712", "12", "0.2414", "0.25"].map((xno, i) => ({ xno, i }));
  const order = (dir: "asc" | "desc") => ui.sortRows(money, (r) => r.xno, dir).map((r) => r.xno);
  assert.deepEqual(order("asc"), ["0.058", "0.2414", "0.25", "0.25", "0.4712", "0.5", "1.8658", "12"]);
  assert.deepEqual(order("desc"), ["12", "1.8658", "0.5", "0.4712", "0.25", "0.25", "0.2414", "0.058"]);
  assert.deepEqual(ui.sortRows(money, (r) => r.xno, "desc").filter((r) => r.xno === "0.25").map((r) => r.i), [1, 7], "equal amounts keep their order");
  // 30 decimals: more than a number holds. The last raw unit still counts.
  const raw = [{ v: "0.241400000000000000000000000002" }, { v: "0.241400000000000000000000000001" }, { v: "0.2414" }];
  assert.deepEqual(ui.sortRows(raw, (r) => r.v, "asc").map((r) => r.v), ["0.2414", "0.241400000000000000000000000001", "0.241400000000000000000000000002"]);
  // Dollars, and an amount beside words: words keep the person's order.
  assert.deepEqual(ui.sortRows([{ u: "10.31" }, { u: "2.00" }, { u: "0.005" }], (r) => r.u, "asc").map((r) => r.u), ["0.005", "2.00", "10.31"]);
  assert.deepEqual(ui.sortRows([{ n: "Look 10" }, { n: "0.5" }, { n: "Look 2" }], (r) => r.n, "asc").map((r) => r.n), ["0.5", "Look 2", "Look 10"]);
});

test("lookPic and roundPic: the mocks' look picture (its colours through the CSSOM) and a round's icon", () => {
  const style = (el: HTMLElement, p: string) => el.style.getPropertyValue(p).trim();
  const shapes = (el: Element) => [...el.querySelectorAll("svg > *")].map((s) => s.getAttribute("class"));
  // An outfit with a cap: the body, the skin, two eyes, then the hat in its colour.
  const cap = ui.lookPic({ id: "mint-cap", name: "Mint Cap", priceUsd: 0.25, change: { body: "#3ddc97", hat: "cap", hatColor: "#1c6e4f" } });
  assert.equal(cap.tagName, "SPAN");
  assert.equal(cap.className, "adm-pic");
  const svg = cap.querySelector("svg")!;
  assert.equal(svg.getAttribute("viewBox"), "0 0 64 64");
  assert.equal(svg.getAttribute("aria-hidden"), "true");
  assert.deepEqual(shapes(cap), ["p-body", "p-skin", "p-eye", "p-eye", "p-hat", "p-hat"]);
  assert.equal(style(cap, "--look-body"), "#3ddc97");
  assert.equal(style(cap, "--look-hat"), "#1c6e4f");
  // The mocks' Ember Wings: wings behind the body, in the colour of its slots; Jade Set: a scarf and a cap.
  const wings = ui.lookPic({ id: "ember-wings", name: "Ember Wings", priceUsd: 0.5, change: { body: "#ff7a3d" }, slots: { wings: "ember", trail: "#ffcf5a" } });
  assert.deepEqual(shapes(wings), ["p-wing", "p-wing", "p-body", "p-skin", "p-eye", "p-eye"]);
  assert.equal(style(wings, "--look-hat"), "#ffcf5a");
  const jade = ui.lookPic({ id: "jade-set", name: "Jade Set", priceUsd: 0.5, change: { body: "#1fae8a", hat: "cap", hatColor: "#0b6a52" }, slots: { scarf: "#0b6a52" } }, { large: true });
  assert.equal(jade.className, "adm-pic adm-pic--l");
  assert.deepEqual(shapes(jade), ["p-body", "p-skin", "p-eye", "p-eye", "p-hat", "p-hat", "p-hat", "p-hat"]);
  // A plain body: no hat colour, so the stylesheet's own.
  assert.equal(style(ui.lookPic({ id: "classic", name: "Classic", priceUsd: 0, change: { body: "#4aa8ff" } }), "--look-hat"), "");
  // An item of another slot: its thing on the paper's shade, no look colours.
  const spade = ui.lookPic({ id: "wood-spade", name: "Wood Spade", priceUsd: 0.1, wear: "spade" });
  assert.equal(spade.className, "adm-pic is-item");
  assert.equal(style(spade, "--look-body"), "");
  assert.ok(shapes(spade).every((c) => c === "p-item"));
  assert.equal(ui.lookPic({ id: "star-charm", name: "Star Charm", priceUsd: 0.02, wear: "charm" }).querySelectorAll("svg > path").length, 1);
  assert.equal(ui.lookPic({ id: "clover-charm", name: "Clover Charm", priceUsd: 0.02, wear: "charm" }).querySelectorAll("svg > circle").length, 3);
  assert.equal(ui.lookPic({ id: "blue-trail", name: "Blue Trail", priceUsd: 0.02, wear: "trail" }).querySelector("svg > .p-item")?.tagName.toLowerCase(), "path");
  // A look that left looks.json, and a colour that is not #rrggbb, never reach the CSSOM.
  assert.equal(ui.lookPic(null).className, "adm-pic is-item");
  const odd = ui.lookPic({ id: "odd", name: "Odd", priceUsd: 0, change: { body: "red; background: url(x)" } } as never);
  assert.equal(style(odd, "--look-body"), "");
  // The game's own picture (the mount option lookPicture) in the same box.
  const own = ui.lookPic({ id: "classic", name: "Classic", priceUsd: 0, change: { body: "#4aa8ff" } }, { draw: () => dom.h("img", { alt: "" }) });
  assert.equal(own.firstElementChild?.tagName, "IMG");
  assert.equal(style(own, "--look-body"), "#4aa8ff");

  // A round: its use's icon, the same in one place for every tab.
  for (const [use, icon] of [["round", "round"], ["level", "level"], ["life", "life"], ["continue", "life"]] as const) {
    const pic = ui.roundPic({ use });
    assert.equal(pic.className, "adm-pic is-item");
    assert.ok(pic.querySelector("svg")?.classList.contains(`icon-${icon}`), use);
    assert.equal(pic.querySelector("svg")?.getAttribute("width"), "26");
    assert.equal(ui.ROUND_ICONS[use], icon);
  }
});

test("confirmStep: the question, one line, the safe answer first and focused, the danger key second; Escape is the safe answer", async () => {
  const trigger = ui.key("Maintenance", { variant: "switch" });
  let safe = 0;
  let danger = 0;
  const c = ui.confirmStep({
    id: "maint-ask",
    question: "Close Hive Run to players?",
    line: "Players see “Back soon” until you turn this off.",
    safe: "Keep it open",
    danger: "Close the game",
    dangerIcon: icons.adminIcon("power", 18),
    trigger,
    onSafe: () => void safe++,
    onDanger: async () => void danger++,
  });
  mount(trigger, c.el);
  assert.equal(c.el.className, "adm-confirm");
  assert.equal(c.el.id, "n133-maint-ask");
  assert.equal(c.el.getAttribute("role"), "group");
  assert.equal(c.el.getAttribute("aria-labelledby"), "n133-maint-ask-q");
  assert.equal(text(c.el.querySelector("h3#n133-maint-ask-q")), "Close Hive Run to players?");
  assert.equal(text(c.el.querySelector("p")), "Players see “Back soon” until you turn this off.");
  const [k1, k2] = [...c.el.querySelectorAll(".nt-row button")] as HTMLButtonElement[];
  assert.deepEqual([k1.className, text(k1)], ["bk bk--s", "Keep it open"]);
  assert.deepEqual([k2.className, text(k2)], ["bk bk--s bk--main nt-key--danger", "Close the game"]);
  assert.ok(k2.querySelector("svg.icon-power"));
  assert.equal(c.el.hidden, true);
  c.open();
  assert.equal(c.isOpen, true);
  assert.equal(win.document.activeElement, k1, "the safe answer has the focus");
  assert.equal(trigger.getAttribute("aria-expanded"), "true");
  assert.equal(trigger.getAttribute("aria-controls"), "n133-maint-ask");
  key(k2, "Escape");
  assert.equal(c.isOpen, false);
  assert.equal(safe, 1);
  assert.equal(danger, 0);
  assert.equal(trigger.getAttribute("aria-expanded"), "false");
  assert.equal(win.document.activeElement, trigger, "the focus goes back to the key that asked");
  c.open();
  k2.click();
  assert.equal(k1.disabled, true, "both answers wait while the danger runs");
  await tick();
  assert.equal(danger, 1);
  assert.equal(c.isOpen, false);
  assert.equal(k1.disabled, false);
  c.open();
  k1.click();
  assert.equal(safe, 2);
  assert.equal(c.isOpen, false);
});

test("adminIcons: every icon of the mocks draws, hidden from screen readers, with the mocks' heavier line", () => {
  for (const name of ["home", "looks", "sales", "players", "settings", "back", "signOut", "copy", "question", "sortAsc", "sortDesc", "chevron", "undo", "check", "plus", "close", "github", "ai", "alert", "power"] as const) assert.ok(icons.ADMIN_ICONS.includes(name), name);
  for (const name of icons.ADMIN_ICONS) {
    const svg = icons.adminIcon(name);
    assert.equal(svg.getAttribute("aria-hidden"), "true", name);
    assert.equal(svg.getAttribute("stroke-width"), "2.4", name);
    assert.equal(svg.getAttribute("width"), "20", name);
    assert.ok(svg.childElementCount > 0, name);
  }
  assert.equal(icons.adminIcon("chevron", 18, "adm-chev").getAttribute("class"), "icon icon-chevron adm-chev");
});

test("searchField and selectBox: a hidden label, the icon and the cel field; a select with the inline chevron", () => {
  const seen: string[] = [];
  const s = ui.searchField({ label: "Find a sale", placeholder: "A look, an address or a block", onInput: (q) => seen.push(q) });
  assert.equal(s.el.tagName, "LABEL");
  assert.equal(s.el.className, "adm-search");
  assert.equal(text(s.el.querySelector(".adm-sr")), "Find a sale");
  assert.equal(s.input.getAttribute("type"), "search");
  assert.equal(s.input.className, "nt-field");
  s.input.value = "mint";
  s.input.dispatchEvent(new win.Event("input") as unknown as Event);
  assert.deepEqual(seen, ["mint"]);
  const box = ui.selectBox(dom.h("select", { "aria-label": "Sort the looks" }));
  assert.equal(box.className, "adm-select");
  assert.equal(box.firstElementChild?.className, "nt-field");
});
