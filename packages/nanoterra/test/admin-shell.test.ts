// The admin panel's shell in a fake DOM (happy-dom), against the REAL handler and the memory store: the root and its frame, the header (with and without
// the mount option `header`), the Maintenance line, the five tabs, signing out and in, the theme and MountedAdmin. Each tab's own markup is its own file's
// (test/admin-home.test.ts, admin-gate.test.ts, ...): this file reads only the shell's parts (the header, the tabs, #n133-gate, #n133-data and the tab
// panels), so a tab's rewrite never breaks it. The page is test/admin-panel-harness.ts.
import assert from "node:assert/strict";
import test from "node:test";
// First: it puts the fake page on globalThis before the panel's modules load.
import { $, NOW, TAB_IDS, buttonWith, key, setup, shown, strip, text, tick, win } from "./admin-panel-harness.js";
import { MAINTENANCE_CARD } from "../src/admin/index.js";
import type { AdminCard } from "../src/admin/panel/index.js";
import { stripOf } from "../src/keys/strip.js";
import { time } from "../src/admin/panel/format.js";
import { onSince } from "../src/admin/panel/header.js";

test("the root: the panel's page and frame, the gate and the data; the calls go to /api/admin by default", async () => {
  const { root, mounted, calls } = setup();
  await mounted.ready;
  for (const c of ["n133-admin", "nt-page", "adm"]) assert.ok(root.classList.contains(c), c);
  const frame = root.firstElementChild as HTMLElement;
  assert.equal(root.childElementCount, 1);
  assert.equal(frame.className, "adm-frame");
  assert.deepEqual([...frame.children].map((c) => `${c.tagName.toLowerCase()}${c.id ? `#${c.id}` : ""}.${c.className}`), ["header.adm-top", "section#n133-gate.adm-gate", "section#n133-data.adm-frame"]);
  assert.equal($(root, "#n133-gate").hidden, true);
  assert.equal($(root, "#n133-data").hidden, false);
  assert.deepEqual([...$(root, "#n133-data").children].map((c) => c.id || c.className), ["adm-tabs", ...TAB_IDS.map((id) => `n133-panel-${id}`)]);
  assert.deepEqual(calls.map((c) => c.path), ["/api/admin/summary", "/api/admin/game"]);
  for (const el of root.querySelectorAll("[style]")) assert.match(el.getAttribute("style")!, /^(\s*--[\w-]+:[^;]+;?)+\s*$/, "only custom properties, set through the CSSOM");
  root.remove();
});

test("another api path: every call goes there", async () => {
  const { mounted, calls, root } = setup({ options: { api: "/api/kit-admin" } });
  await mounted.ready;
  assert.ok(calls.every((c) => c.path.startsWith("/api/kit-admin/")), JSON.stringify(calls));
  root.remove();
});

test("the header with the option: the game's sign and Live at the left; Back to the game (Game on a phone) and Sign out at the right", async () => {
  const { root, mounted } = setup({ options: { header: { name: "<b>Hive Run</b>", back: "/play" } } });
  await mounted.ready;
  const top = $(root, "header.adm-top");
  assert.equal(top.hidden, false);
  const id = top.querySelector(".adm-id")!;
  const sign = id.querySelector("p.cd-sign")!;
  assert.equal(text(sign), "<b>Hive Run</b>", "the game's name is text, never markup");
  assert.equal(sign.getAttribute("translate"), "no");
  const tag = id.querySelector(".bk-tag") as HTMLElement;
  assert.deepEqual([tag.className, text(tag), tag.hidden], ["bk-tag nt-tag--ok", "Live", false]);
  assert.equal(shown(top.querySelector(".adm-state")), false, "no Maintenance line while it is off");
  const nav = top.querySelector("nav.adm-top-keys")!;
  assert.equal(nav.getAttribute("aria-label"), "Leave the admin");
  const [back, out] = [...nav.children] as HTMLElement[];
  assert.equal(back.tagName, "A");
  assert.equal(back.className, "bk bk--s");
  assert.equal(back.getAttribute("href"), "/play");
  assert.equal(back.getAttribute("aria-label"), "Back to the game");
  assert.equal(strip(back), stripOf("Back to the game"));
  assert.ok(back.querySelector("svg.icon-back"));
  assert.equal(text(back.querySelector(".adm-hide-s")), "Back to the game");
  assert.equal(text(back.querySelector(".adm-show-s")), "Game");
  assert.equal(out.tagName, "BUTTON");
  assert.equal(out.className, "bk bk--s adm-out");
  assert.equal(out.getAttribute("aria-label"), "Sign out");
  assert.equal(strip(out), stripOf("Sign out"));
  assert.ok(out.querySelector("svg.icon-signOut"));
  assert.equal(text(out.querySelector(".adm-hide-s")), "Sign out");
  root.remove();
});

test("the header on the gate: only the sign and Back to the game; Back goes to / when the option names no address", async () => {
  const { root, mounted } = setup({ kind: null, options: { header: { name: "Hive Run" } } });
  await mounted.ready;
  const top = $(root, "header.adm-top");
  assert.equal(top.hidden, false);
  assert.equal(text(top.querySelector(".cd-sign")), "Hive Run");
  assert.equal(shown(top.querySelector(".adm-id .bk-tag")), false, "no mode tag before the owner is signed in");
  assert.equal(shown(top.querySelector(".adm-out")), false, "no Sign out: nobody is signed in");
  assert.equal(top.querySelector("a.bk")!.getAttribute("href"), "/");
  assert.equal(shown(top.querySelector("a.bk")), true);
  root.remove();
});

test("the header without the option: no sign and no Back; the mode tag, the Maintenance line and Sign out stay; nothing on the gate", async () => {
  const { root, mounted, setKind } = setup({ testMode: true });
  await mounted.ready;
  const top = $(root, "header.adm-top");
  assert.equal(top.querySelector(".cd-sign"), null);
  assert.equal(top.querySelector("a"), null, "no Back to the game");
  const tag = top.querySelector(".adm-id .bk-tag") as HTMLElement;
  assert.deepEqual([tag.className, text(tag), shown(tag)], ["bk-tag nt-tag--warn", "Test mode", true]);
  assert.ok(top.querySelector(".adm-state"), "the Maintenance line is there, for when it is on");
  const out = top.querySelector(".adm-out") as HTMLButtonElement;
  assert.equal(shown(out), true);
  setKind(null);
  out.click();
  await tick();
  assert.equal(top.hidden, true, "the gate of an admin.html with its own heading draws no header");
  root.remove();
});

test("the Maintenance line: on every tab while it is on, in place of the mode tag; Turn off saves at once", async () => {
  const { root, mounted, store, told, calls } = setup({ tell: () => ({ ok: true }), maintenance: "told", options: { header: { name: "Hive Run" } } });
  await mounted.ready;
  const top = $(root, "header.adm-top");
  const line = top.querySelector("section.cd-panel.adm-state") as HTMLElement;
  assert.equal(line.getAttribute("aria-label"), "Maintenance");
  assert.equal(shown(line), true);
  assert.equal(shown(top.querySelector(".adm-id .bk-tag")), false, "the line takes the mode tag's place");
  assert.equal(text(line.querySelector(".bk-tag.nt-tag--bad")), "Maintenance");
  assert.equal(text(line.querySelector(".adm-state-words b")), "Players see “Back soon”.");
  const facts = [...line.querySelectorAll(".adm-state-words small.adm-and > span")].filter((s) => shown(s)).map((s) => text(s));
  assert.deepEqual(facts, [`On since ${time(NOW - 60_000)}`, MAINTENANCE_CARD.told]);
  assert.equal(shown(buttonWith(line, "Tell again")), false, "Nanoterra is told: no Tell again");
  const off = buttonWith(line, "Turn off");
  assert.equal(off.className, "bk bk--s", "a plain key: a sun here would make two on each page");
  assert.equal(off.getAttribute("aria-label"), "Turn off maintenance");
  assert.equal(strip(off), stripOf("Turn off maintenance"));
  assert.ok(off.querySelector("svg.icon-power"));
  // On every tab: the line is in the header, not in a tab.
  for (const id of TAB_IDS) {
    $(root, `#n133-tab-${id}`).click();
    assert.equal(shown(line), true, id);
  }
  off.click();
  await tick();
  assert.equal(store.rows.get("setting:maintenance"), "off");
  assert.deepEqual(told, [false]);
  assert.deepEqual(calls.filter((c) => c.method === "POST").map((c) => c.path), ["/api/admin/game"]);
  assert.equal(shown(line), false);
  assert.equal(shown(top.querySelector(".adm-id .bk-tag")), true, "the mode tag is back");
  root.remove();
});

test("the Maintenance line: Nanoterra not told yet, with Tell again (its name is its words); a press tells it again", async () => {
  const { root, mounted, told } = setup({ tell: () => ({ ok: true }), maintenance: "not-told" });
  await mounted.ready;
  const line = $(root, "header .adm-state");
  assert.equal(shown(line), true);
  assert.ok([...line.querySelectorAll(".adm-and > span")].some((s) => text(s) === MAINTENANCE_CARD.notTold));
  const again = buttonWith(line, "Tell again");
  assert.equal(shown(again), true);
  assert.equal(again.className, "bk bk--s");
  // WCAG 2.5.3 (label in name): the name a voice user says is the words on the key.
  assert.equal(again.hasAttribute("aria-label"), false, "no other name than its words");
  assert.equal(text(again).trim(), "Tell again");
  assert.equal(strip(again), stripOf("Tell again"));
  again.click();
  await tick();
  assert.deepEqual(told, [true], "it reads the state first, then tells the state the game has");
  assert.ok([...line.querySelectorAll(".adm-and > span")].some((s) => text(s) === MAINTENANCE_CARD.told));
  assert.equal(shown(again), false);
  root.remove();
});

test("the Maintenance line: a game with no teller shows no Tell again", async () => {
  const { root, mounted } = setup({ tell: "none", maintenance: "not-told" });
  await mounted.ready;
  const line = $(root, "header .adm-state");
  assert.equal(shown(line), true);
  assert.equal(shown(buttonWith(line, "Tell again")), false);
  root.remove();
});

test("the Maintenance line: a refused Turn off says the server's words and keeps the line", async () => {
  const s = setup({ tell: () => ({ ok: true }), maintenance: "told" });
  await s.mounted.ready;
  s.store.saveSettings = async () => {
    throw new Error("SECRET");
  };
  const line = $(s.root, "header .adm-state");
  buttonWith(line, "Turn off").click();
  await tick();
  assert.equal(shown(line), true);
  assert.ok(text(line).includes("could not do that"), text(line));
  assert.ok(!text(line).includes("SECRET"));
  assert.equal(buttonWith(line, "Turn off").disabled, false);
  s.root.remove();
});

test("onSince: the time today, the day and time before", () => {
  const AT = { now: Date.UTC(2026, 11, 11, 21, 0), timeZone: "America/Chicago" };
  assert.equal(onSince(Date.UTC(2026, 11, 11, 20, 20), AT), "On since 2:20 PM");
  assert.equal(onSince(Date.UTC(2026, 11, 10, 18, 2), AT), "On since yesterday, 12:02 PM");
  assert.equal(onSince(Date.UTC(2026, 11, 9, 21, 15), AT), "On since Dec 9, 3:15 PM");
  assert.equal(onSince(null, AT), "On");
});

test("the tabs: five block keys with an icon and a word, the ids of 0.20, no sixth tab and no count", async () => {
  const { root, mounted } = setup();
  await mounted.ready;
  const bar = $(root, "nav.adm-tabs");
  assert.equal(bar.getAttribute("role"), "tablist");
  assert.equal(bar.getAttribute("aria-label"), "Admin");
  const tabs = [...root.querySelectorAll('[role="tab"]')] as HTMLButtonElement[];
  assert.equal(tabs.length, 5, "no sixth tab");
  assert.deepEqual(tabs.map((t) => t.id), TAB_IDS.map((id) => `n133-tab-${id}`));
  assert.deepEqual(tabs.map((t) => text(t)), ["Home", "Looks", "Sales", "Players", "Settings"], "the word alone: no count");
  for (const [i, t] of tabs.entries()) {
    assert.equal(t.className, "bk bk--s adm-tab");
    assert.equal(t.getAttribute("type"), "button");
    assert.equal(t.getAttribute("aria-controls"), `n133-panel-${TAB_IDS[i]}`);
    assert.equal(strip(t), stripOf(text(t)));
    assert.ok(t.querySelector(`svg.icon-${["home", "looks", "sales", "players", "settings"][i]}`));
    const panel = $(root, `#n133-panel-${TAB_IDS[i]}`);
    assert.equal(panel.getAttribute("role"), "tabpanel");
    assert.equal(panel.getAttribute("aria-labelledby"), t.id);
    assert.equal(panel.getAttribute("tabindex"), "0");
  }
  assert.deepEqual(tabs.map((t) => t.getAttribute("aria-selected")), ["true", "false", "false", "false", "false"]);
  assert.deepEqual(tabs.map((t) => t.tabIndex), [0, -1, -1, -1, -1], "only the chosen tab is in the Tab order");
  root.remove();
});

test("the tabs: a press or an arrow key, Home and End change the tab, and only its panel shows", async () => {
  const { root, mounted } = setup();
  await mounted.ready;
  const tab = (id: string) => $(root, `#n133-tab-${id}`);
  const open = () => TAB_IDS.filter((id) => !$(root, `#n133-panel-${id}`).hidden);
  assert.deepEqual(open(), ["overview"]);
  tab("orders").click();
  assert.deepEqual(open(), ["orders"]);
  assert.equal(tab("orders").getAttribute("aria-selected"), "true");
  key(tab("orders"), "ArrowRight");
  assert.deepEqual(open(), ["players"]);
  assert.equal(win.document.activeElement, tab("players"), "an arrow key moves the focus too");
  key(tab("players"), "ArrowLeft");
  assert.deepEqual(open(), ["orders"]);
  key(tab("orders"), "End");
  assert.deepEqual(open(), ["settings"]);
  key(tab("settings"), "ArrowRight");
  assert.deepEqual(open(), ["overview"], "after the last tab comes the first");
  key(tab("overview"), "ArrowLeft");
  assert.deepEqual(open(), ["settings"], "before the first comes the last");
  key(tab("settings"), "Home");
  assert.deepEqual(open(), ["overview"]);
  key(tab("overview"), "a");
  assert.deepEqual(open(), ["overview"], "another key does nothing");
  root.remove();
});

test("a new read keeps the tab; ctx.go (a link from one tab to another) is Home's test (admin-home.test.ts)", async () => {
  const { root, mounted } = setup();
  await mounted.ready;
  $(root, "#n133-tab-orders").click();
  await mounted.reload();
  assert.equal($(root, "#n133-tab-orders").getAttribute("aria-selected"), "true", "a new read keeps the tab");
  assert.equal($(root, "#n133-panel-orders").hidden, false);
  root.remove();
});

test("signing out from the header takes the data away; signing in again opens Home and asks the game's cards to read again", async () => {
  let refreshed = 0;
  const card: AdminCard = { el: win.document.createElement("section") as unknown as HTMLElement, refresh: () => void refreshed++ };
  card.el.className = "my-card";
  card.el.textContent = "My own card";
  const { root, mounted, signIns, setKind } = setup({ options: { cards: [card], header: { name: "Hive Run" } } });
  await mounted.ready;
  assert.equal(refreshed, 1);
  assert.ok($(root, "#n133-panel-orders").childElementCount > 0, "the Sales tab holds its view");
  $(root, "#n133-tab-settings").click();
  assert.ok($(root, "#n133-panel-settings").contains(card.el));
  (root.querySelector("header .adm-out") as HTMLButtonElement).click();
  await tick();
  assert.equal(text($(root, "#n133-gate h1")), "Sign in");
  assert.equal($(root, "#n133-data").childElementCount, 0, "a signed-out page holds no tab");
  assert.equal(root.querySelector("#n133-panel-orders"), null, "and no sale");
  assert.ok(!text(root).includes("Mint Cap"));
  assert.ok(!root.contains(card.el));
  setKind("owner");
  signIns.at(-1)!.done();
  await tick();
  assert.equal(refreshed, 2, "each sign-in");
  assert.equal($(root, "#n133-tab-overview").getAttribute("aria-selected"), "true", "a new sign-in opens Home");
  assert.ok(root.contains(card.el), "the same card, kept for the life of the page");
  root.remove();
});

test("MountedAdmin: ready resolves after the first draw; reload reads the summary again", async () => {
  const { root, mounted, calls } = setup();
  await mounted.ready;
  assert.ok(text(root).includes("Mint Cap"));
  const before = calls.filter((c) => c.path.endsWith("/summary")).length;
  await mounted.reload();
  assert.equal(calls.filter((c) => c.path.endsWith("/summary")).length, before + 1);
  assert.equal(calls.filter((c) => c.path.endsWith("/game")).length, 1, "the settings are read once, then kept");
  root.remove();
});

test("the theme: drawn on the panel and on the page's <html> while mounted; MountedAdmin.theme picks one; destroy takes it off", async () => {
  win.localStorage.clear();
  const { root, mounted } = setup();
  await mounted.ready;
  assert.equal(root.getAttribute("data-theme"), "nanoterra", "Nanoterra by default");
  assert.equal(mounted.theme.choice(), "nanoterra");
  assert.equal(win.document.documentElement.getAttribute("data-n133-theme"), "dark");
  const heard: string[] = [];
  const stop = mounted.theme.onChange(() => heard.push(String(mounted.theme.choice())));
  mounted.theme.set("sunroom");
  assert.equal(root.getAttribute("data-theme"), "sunroom");
  assert.equal(mounted.theme.resolved(), "light");
  assert.equal(win.document.documentElement.getAttribute("data-n133-theme"), "light");
  stop();
  mounted.theme.set("coal");
  assert.deepEqual(heard, ["sunroom"]);
  assert.equal(win.document.documentElement.getAttribute("data-n133-theme"), "dark");
  mounted.theme.set("nanoterra");
  mounted.destroy();
  assert.equal(win.document.documentElement.hasAttribute("data-n133-theme"), false);
  root.remove();
});

test("the theme: the game's own default (mount option theme) shows until the owner picks one", async () => {
  win.localStorage.clear();
  const { root, mounted } = setup({ kind: null, options: { theme: "frost" } });
  await mounted.ready;
  assert.equal(root.getAttribute("data-theme"), "frost", "the gate is drawn in it too");
  mounted.destroy();
  root.remove();
});

test("the theme: the documented mount option (theme-format.md, section 7) draws the game's own theme, a pick of its own", async () => {
  win.localStorage.clear();
  const theme = {
    default: "hive-run",
    themes: [{ id: "hive-run", name: "Hive Run", base: "kiln" as const, titleFont: "bungee" as const, colours: { ground: "#1f1405", words: "#e8d6a8", panel: "#fff3d1", ink: "#2a1a03", board: "#4a3208", mainKey: "#ffb51f" } }],
  };
  const { root, mounted } = setup({ options: { header: { name: "Hive Run", back: "/" }, theme } });
  await mounted.ready;
  assert.equal(mounted.theme.choice(), "hive-run");
  assert.equal(root.getAttribute("data-theme"), "own");
  assert.equal(root.style.getPropertyValue("--adm-own-ground"), "#1f1405");
  mounted.theme.set("coal");
  assert.equal(root.style.getPropertyValue("--adm-own-ground"), "");
  mounted.theme.set("hive-run");
  assert.equal(win.localStorage.getItem("n133-admin-theme"), "hive-run");
  mounted.destroy();
  root.remove();
  win.localStorage.clear();
});
