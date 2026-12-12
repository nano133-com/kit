// The gate (#n133-gate: views/gate.ts) in a fake DOM (happy-dom), against the REAL handler and the memory store: the Sign in panel of the design's gate.html
// (the hanging sign, the game's looks on its top edge, the line, the game's own sign-in), an expired sign-in, the other screens (another wallet, a Nanoterra
// sign-in, no owner address, a closed page, an error), and the line when the server does not answer. The gate agent of 0.21.0 owns this file (the passkey,
// the wallet tiles and the wallet steps are test/admin-signin-panel.test.ts and admin-signin-passkey-panel.test.ts). The page is test/admin-panel-harness.ts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
// First: it puts the fake page on globalThis before the panel's modules load.
import { $, OTHER, buttonWith, json, setup, strip, text, tick } from "./admin-panel-harness.js";
import type { Look } from "../src/looks/index.js";
import { stripOf } from "../src/keys/strip.js";
import { gateCrowd } from "../src/admin/panel/views/gate.js";

test("the gate: a visitor who is signed out gets the Sign in panel (the sign, the game's looks on its top edge, the line, the game's sign-in); no data; done opens Home", async () => {
  const { root, mounted, signIns, setKind } = setup({ kind: null, options: { header: { name: "Hive Run", back: "/play" } } });
  await mounted.ready;
  const gate = $(root, "#n133-gate");
  assert.equal(gate.hidden, false);
  assert.equal(gate.getAttribute("aria-live"), "polite");
  assert.equal(gate.className, "adm-gate");
  const panel = gate.querySelector(":scope > section.cd-panel.adm-panel") as HTMLElement;
  assert.equal(panel.getAttribute("aria-labelledby"), "n133-h-gate");
  // gate.html: the crowd first (it stands on the panel's top edge), then the panel's inside.
  assert.deepEqual([...panel.children].map((c) => c.className), ["adm-crowd", "nt-panel-in"]);
  const crowd = panel.querySelector(".adm-crowd") as HTMLElement;
  assert.equal(crowd.getAttribute("aria-hidden"), "true", "a picture with no words");
  const pics = [...crowd.querySelectorAll(":scope > span.adm-pic")] as HTMLElement[];
  assert.equal(pics.length, 2, "the game's two looks (both outfits)");
  assert.deepEqual(pics.map((p) => p.style.getPropertyValue("--look-body")), ["#3ddc97", "#4aa8ff"], "Mint Cap (a hat) first, then Classic");
  assert.equal(pics[0].style.getPropertyValue("--look-hat"), "#1c6e4f");
  assert.ok(pics.every((p) => p.querySelector("svg .p-body")), "drawn flat, as the mock's");
  const inside = panel.querySelector(".nt-panel-in") as HTMLElement;
  assert.deepEqual([...inside.children].map((c) => `${c.tagName.toLowerCase()}${c.id ? `#${c.id}` : ""}.${c.className}`), ["h1#n133-h-gate.cd-sign cd-sign--hang", "p.", "div.gate-signin"]);
  assert.equal(text(inside.querySelector("h1")), "Sign in");
  assert.equal(text(inside.querySelector("p")), "Only the owner of this game's Nano address can sign in.");
  assert.equal(panel.querySelector(".nt-note"), null, "the plain 401 line is the lead's: not said twice");
  assert.equal(signIns.length, 1);
  assert.equal(signIns[0].into, inside.querySelector(".gate-signin"), "the game's sign-in draws in .gate-signin, in the panel");
  assert.equal($(root, "#n133-data").hidden, true);
  assert.equal($(root, "#n133-data").childElementCount, 0, "a visitor's page holds no data");
  assert.ok(!text(root).includes("Mint Cap"));
  setKind("owner");
  signIns[0].done();
  await tick();
  assert.equal(gate.hidden, true);
  assert.equal(gate.childElementCount, 0);
  assert.equal($(root, "#n133-data").hidden, false);
  assert.equal($(root, "#n133-tab-overview").getAttribute("aria-selected"), "true");
  root.remove();
});

test("the gate's crowd: three outfits at most, those with a hat first, in looks.json's order; an item never stands there; a game with no outfit has none; a light theme's outline carries every look", async () => {
  const outfit = (id: string, hat?: "cap" | "crown"): Look => ({ id, name: id, priceUsd: 0, change: { body: "#4aa8ff", ...(hat ? { hat, hatColor: "#abcdef" } : {}) } });
  const item: Look = { id: "wood-spade", name: "Wood Spade", priceUsd: 0.1, wear: "spade" };
  assert.deepEqual(gateCrowd([outfit("a"), item, outfit("b", "cap"), outfit("c"), outfit("d", "crown"), outfit("e", "cap")]).map((l) => l.id), ["b", "d", "e"]);
  assert.deepEqual(gateCrowd([outfit("a"), outfit("b", "cap"), item]).map((l) => l.id), ["b", "a"]);
  assert.deepEqual(gateCrowd([item]), []);
  assert.deepEqual(gateCrowd([]), []);
  // Where the ink outline does not show on the ground (a dark theme), a body that would vanish there (under 2:1) stays off.
  const dark: Look = { id: "night", name: "Night Beanie", priceUsd: 0.05, change: { body: "#2b2d42", hat: "beanie", hatColor: "#9b6bff" } };
  const snow: Look = { id: "snow", name: "Plain Snow", priceUsd: 0, change: { body: "#f4f1ea" } };
  assert.deepEqual(gateCrowd([dark, outfit("b", "cap"), snow], "#0c1424", "#1b1c3d").map((l) => l.id), ["b", "snow"], "Nanoterra's night ground and ink");
  assert.deepEqual(gateCrowd([dark, outfit("b", "cap"), snow], "#0c1424").map((l) => l.id), ["b", "snow"], "no ink to read: the body decides");
  assert.deepEqual(gateCrowd([dark, outfit("b", "cap"), snow], " #eef3fb").map((l) => l.id), ["night", "b"], "a light ground (Frost's), as the browser gives it, no ink");
  // Where the outline shows (a light theme's dark ink, 3:1 or more), it carries every look, as the design draws them: a pale body stands too.
  assert.deepEqual(gateCrowd([dark, outfit("b", "cap"), snow], "#efe1c6", " #2b1a0e").map((l) => l.id), ["night", "b", "snow"], "Sunroom's ground and ink");
  assert.deepEqual(gateCrowd([snow, dark], "#e7e5df", "#161616").map((l) => l.id), ["night", "snow"], "Newsprint's");
  // With no ground to read (a page with no sheet), every outfit may stand.
  assert.deepEqual(gateCrowd([dark, snow], "").map((l) => l.id), ["night", "snow"]);
  assert.deepEqual(gateCrowd([dark, snow], "color-mix(in srgb, red, blue)").map((l) => l.id), ["night", "snow"], "a ground that is not a plain colour filters nothing");

  const items = setup({ kind: null, options: { looks: [item] } });
  await items.mounted.ready;
  assert.equal(items.root.querySelector("#n133-gate .adm-crowd"), null, "no outfit: no crowd");
  assert.equal(text(items.root.querySelector("#n133-gate h1")), "Sign in");
  items.root.remove();
});

test("the gate: an expired sign-in says the server's line under the lead", async () => {
  const { root, mounted } = setup({ answer: () => json(401, { error: "Sign in again: an admin sign-in counts for one day." }) });
  await mounted.ready;
  const note = $(root, "#n133-gate .nt-note");
  assert.equal(text(note), "Sign in again: an admin sign-in counts for one day.");
  assert.equal(note.previousElementSibling?.textContent, "Only the owner of this game's Nano address can sign in.");
  assert.equal(note.nextElementSibling?.className, "gate-signin");
  root.remove();
});

test("the gate's screens: another wallet, a Nanoterra sign-in, no owner address, a closed page and an error each have their words and their one key, and no data", async () => {
  const wrong = setup({ kind: "other_wallet" });
  await wrong.mounted.ready;
  const g = $(wrong.root, "#n133-gate");
  assert.equal(text(g.querySelector("h1.cd-sign.cd-sign--hang#n133-h-gate")), "This wallet is not the owner");
  assert.equal(text(g.querySelector("h1 + p")), "You are signed in as nano_3bbbb…bbbbbb.", "who is signed in, shortened");
  assert.equal(text(g.querySelector("h1 + p .nt-mono")), "nano_3bbbb…bbbbbb");
  assert.ok(!text(wrong.root).includes(OTHER), "and never the whole address");
  assert.equal(g.querySelector(".adm-crowd"), null, "the looks stand only on Sign in");
  assert.equal($(wrong.root, "#n133-data").childElementCount, 0);
  const out = buttonWith(g, "Sign out");
  assert.equal(out.className, "bk bk--s");
  assert.equal(strip(out), stripOf("Sign out"));
  assert.ok(out.querySelector("svg.icon-signOut"));
  out.click();
  await tick();
  assert.equal(wrong.signOuts.length, 1, "it signs out of the ADMIN login only (the game gives the function)");
  assert.equal(text(g.querySelector("h1")), "Sign in");
  wrong.root.remove();

  const nt = setup({ kind: "nanoterra_login" });
  await nt.mounted.ready;
  const n0 = $(nt.root, "#n133-gate");
  assert.equal(text(n0.querySelector("h1")), "Use your wallet");
  assert.equal(text(n0.querySelector("h1 + p")), "A Nanoterra sign-in cannot open the admin.");
  assert.ok(buttonWith(n0, "Sign out"));
  nt.root.remove();

  const none = setup({ owner: null, options: { noAddressHelp: "Put your address in wrangler.toml, then deploy." } });
  await none.mounted.ready;
  const n = $(none.root, "#n133-gate");
  assert.equal(text(n.querySelector("h1")), "No owner address yet");
  assert.equal(text(n.querySelector("h1 + p")), "Put your address in wrangler.toml, then deploy.", "the game's help line");
  assert.ok(!text(n).includes("Set the game's own Nano address first"), "the guard's line says what the heading says: not drawn");
  assert.equal(n.querySelector("button"), null, "nothing to press: the owner sets the address and deploys");
  none.root.remove();
  const plain = setup({ owner: null });
  await plain.mounted.ready;
  assert.equal(text($(plain.root, "#n133-gate h1 + p")), "Set the game's owner address, then deploy again.", "the default help line");
  plain.root.remove();

  const closed = setup({ answer: () => json(403, { error: "This call must come from the game's own page." }) });
  await closed.mounted.ready;
  const c = $(closed.root, "#n133-gate");
  assert.equal(text(c.querySelector("h1")), "This page is closed to you");
  assert.equal(text(c.querySelector("h1 + p")), "This call must come from the game's own page.");
  assert.ok(buttonWith(c, "Sign out"));
  closed.root.remove();

  const broken = setup({ answer: () => json(500, { error: "Something went wrong. Try again." }) });
  await broken.mounted.ready;
  const b = $(broken.root, "#n133-gate");
  assert.equal(text(b.querySelector("h1")), "Something went wrong");
  assert.equal(text(b.querySelector("h1 + p")), "Something went wrong. Try again.");
  const again = buttonWith(b, "Try again");
  assert.equal(again.className, "bk bk--s");
  assert.equal(strip(again), stripOf("Try again"));
  const before = broken.calls.length;
  again.click();
  await tick();
  assert.equal(broken.calls.length, before + 1, "Try again reads the summary again");
  broken.root.remove();
});

test("no answer: one paper line with Try again; the data drawn before stays under it", async () => {
  const s = setup();
  await s.mounted.ready;
  s.setAnswer(() => Promise.reject(new TypeError("Failed to fetch")));
  await s.mounted.reload();
  const gate = $(s.root, "#n133-gate");
  assert.equal(gate.hidden, false);
  assert.equal(gate.className, "adm-gate adm-gate--line");
  assert.deepEqual([...gate.children].map((c) => c.className), ["cd-panel"], "a line, not a panel with a sign");
  const line = gate.firstElementChild!;
  assert.equal(text(line.querySelector('p[role="alert"]')), "The game's server did not answer. Try again.");
  assert.equal(line.querySelector("h1"), null);
  assert.equal($(s.root, "#n133-data").hidden, false, "the data stays");
  assert.ok(text(s.root).includes("Mint Cap"));
  s.setAnswer(undefined);
  buttonWith(gate, "Try again").click();
  await tick();
  assert.equal(gate.hidden, true);
  assert.equal(gate.classList.contains("adm-gate--line"), false);
  assert.equal(gate.childElementCount, 0);
  s.root.remove();

  // No answer at the first read: the line alone (no data was drawn).
  const first = setup({ answer: () => Promise.reject(new TypeError("Failed to fetch")) });
  await first.mounted.ready;
  assert.ok($(first.root, "#n133-gate").classList.contains("adm-gate--line"));
  assert.equal($(first.root, "#n133-data").hidden, true);
  first.root.remove();
});

test("90-gate.css: the gate's sign-in holder and the no-answer line have their rules; an empty status line takes no room but stays in the page", () => {
  const css = readFileSync(new URL("../src/admin/panel/css/90-gate.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (sel: string) => new RegExp(`(?:^|[},])\\s*[^{}]*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^{}]*\\{([^}]*)\\}`).exec(css)?.[1] ?? null;
  assert.match(rule(".n133-admin .gate-signin") ?? "", /display:\s*grid/);
  assert.match(rule(".n133-admin .gate-signin") ?? "", /gap:\s*16px/, "the panel's own gap");
  assert.match(rule(".n133-admin .adm-gate.adm-gate--line") ?? "", /padding-top:\s*0/);
  assert.match(rule(".n133-admin .adm-gate--line > .cd-panel") ?? "", /display:\s*flex/);
  const empty = rule(".n133-admin :is(.n133s-status, .n133s-check):empty") ?? "";
  assert.match(empty, /position:\s*absolute/);
  assert.doesNotMatch(empty, /display:\s*none/, "a status line with display: none is not heard when its words come");
  // The shared key icon turns to stand as the mock's does, only in the admin's sign-in (the player's sign-in keeps its own).
  assert.match(rule(".n133-admin .n133s-view .icon-key") ?? "", /transform:\s*rotate\(-45deg\)/);
  assert.doesNotMatch(css, /(?:^|[},])\s*\.n133-signin/, "no rule of this file reaches the player's sign-in");
});
