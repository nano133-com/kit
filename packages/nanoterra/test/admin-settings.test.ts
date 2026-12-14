// The Settings tab (src/admin/panel/views/settings.ts and its parts: gameCard.ts, legalCard.ts, signins.ts, settingsTheme.ts, settingsEditor.ts) in a fake
// DOM (happy-dom), against the REAL handler and the memory store: "Sometimes" on paper (Sign-ins, Theme, the main key), "Set once" on the board (Game
// switches, Paid rounds, the game's own cards, Game details), and the theme editor. The Settings agent of 0.21.0 owns this file. The Maintenance row is
// test/maintenance-panel.test.ts, the Owner passkeys card test/admin-passkeys-card.test.ts, the friends choice test/admin-game-card.test.ts.
import { $, KINDS, LOOKS, NOW, ORIGIN, OTHER, OWNER, RAW_02, buttonWith, key, panel, shown, strip, text, tick, win } from "./admin-panel-harness.js";
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { LEGAL_WORDS, createAdminHandler, createMemoryStore, type AdminStatus } from "../src/admin/index.js";
import type { MemoryStore } from "../src/admin/memory.js";
import type { AdminCard, MountOptions } from "../src/admin/panel/index.js";
import { DEFAULT_LOGINS_NOTE } from "../src/admin/panel/signins.js";
import { EDITOR_WORDS, ROUNDS_WORDS, SWITCH_WORDS, THEME_WORDS } from "../src/admin/panel/settingsWords.js";
import { OWN_THEME_KEY, MAIN_KEY_KEY, THEME_COLOURS, THEME_KEY, THEMES, checkTheme, type OwnTheme } from "../src/admin/panel/theme.js";

const DAY = 86_400_000;

type Over = { store?: MemoryStore; plays?: unknown; status?: (at: number) => AdminStatus; options?: Partial<MountOptions> };

/** The panel on a new element, signed in as the owner; a store with one paid sale of Mint Cap (0.2 XNO) unless the test gives its own. */
function mount(over: Over = {}) {
  const store =
    over.store ??
    createMemoryStore({
      orders: [{ id: "o1", player: OTHER, lookId: "mint-cap", usd: "0.25", amountRaw: RAW_02, status: "paid", createdAt: NOW - 100, expiresAt: NOW + 100, paidAt: NOW - 50, payer: OTHER, hash: "H1" }],
      owned: [{ player: OTHER, lookId: "mint-cap", at: NOW - 40 }],
    });
  const handler = createAdminHandler({
    store,
    defaults: { character: "nanoterra", signin: "exchange" },
    owner: OWNER,
    session: async () => KINDS.owner,
    now: () => NOW,
    limit: () => true,
    lookName: (id) => LOOKS.find((l) => l.id === id)?.name,
    ...(over.plays ? { plays: over.plays } : {}),
    ...(over.status ? { status: over.status } : {}),
  });
  const calls: { method: string; path: string }[] = [];
  const send = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), ORIGIN);
    calls.push({ method: init?.method ?? "GET", path: url.pathname });
    const headers = new Headers(init?.headers);
    if ((init?.method ?? "GET") === "POST") headers.set("Origin", ORIGIN);
    return (await handler.handle(new Request(url, { method: init?.method ?? "GET", headers, body: init?.body as string | undefined }))) ?? new Response("{}", { status: 404 });
  }) as typeof fetch;
  const root = win.document.createElement("div") as unknown as HTMLElement;
  win.document.body.append(root as unknown as Node);
  const mounted = panel.mountAdmin(root, {
    looks: LOOKS,
    fetch: send,
    signOut: async () => undefined,
    signIn: () => undefined,
    defaultsFile: "game.config.json",
    ...(over.plays ? { plays: over.plays as MountOptions["plays"] } : {}),
    ...over.options,
  });
  // The owner opens Settings as soon as the panel is drawn: this runs before a test's own `await mounted.ready` goes on.
  void mounted.ready.then(() => ($(root, "#n133-tab-settings") as HTMLButtonElement).click());
  const tab = () => $(root, "#n133-panel-settings");
  return { store, root, mounted, calls, tab };
}

/** A store that lists six admin sign-ins (one with no country) and can sign out everywhere. */
function withLogins() {
  const store = createMemoryStore({ logins: true });
  store.logins.push(
    { at: NOW - 60_000, country: "US", browser: "Chrome on macOS" },
    { at: NOW - 3_600_000, country: null, browser: "Safari on iOS" },
    { at: NOW - DAY, country: "DE", browser: "Firefox on Linux" },
    { at: NOW - 2 * DAY, country: "CA", browser: "Firefox on Windows" },
    { at: NOW - 3 * DAY, country: "US", browser: "Safari on iOS" },
    { at: NOW - 4 * DAY, country: "FR", browser: "Chrome on Android" },
  );
  store.adminSessions = 2;
  return store;
}

const PLAYS = [
  { id: "extra-round", name: "Extra round", priceUsd: 0.05, use: "round" },
  { id: "extra-life", name: "Extra life", priceUsd: 0.02, use: "life" },
];
const RAW_005 = (5n * 10n ** 28n).toString(); // 0.05 XNO

/** A game that sells rounds: a paid round with a credit ready (the data's word), and a paid look. `plays` [] = a game that took its rounds out of plays.json. */
function playsSetup(testMode = true, plays: unknown = PLAYS) {
  const store = createMemoryStore({
    orders: [
      { id: "p1", player: OTHER, lookId: "extra-round", kind: "play", usd: "0.05", amountRaw: RAW_005, status: "paid", createdAt: NOW - 100, expiresAt: NOW + 100, paidAt: NOW - 50, payer: OTHER, hash: "Hp1" },
      { id: "o1", player: OTHER, lookId: "mint-cap", usd: "0.25", amountRaw: RAW_02, status: "paid", createdAt: NOW - 200, expiresAt: NOW + 100, paidAt: NOW - 150, payer: OTHER, hash: "H1" },
    ],
    owned: [{ player: OTHER, lookId: "mint-cap", at: NOW - 40 }],
    credits: [{ orderId: "p1", player: OTHER, playId: "extra-round", grantedAt: NOW - DAY, expiresAt: NOW + 29 * DAY, usedAt: null }],
  });
  return mount({ store, plays, status: () => ({ address: OWNER, testMode, warnings: [] }) });
}

const folds = (tab: HTMLElement) => [...tab.querySelectorAll(".cd-panel--board details.adm-fold")].filter((f) => shown(f)) as HTMLDetailsElement[];
const foldOf = (tab: HTMLElement, title: string) => folds(tab).find((f) => text(f.querySelector("summary h3")) === title)!;
const tagOf = (f: Element) => f.querySelector("summary .bk-tag") as HTMLElement | null;
const typeInto = (input: Element, value: string, event: "input" | "change" = "input") => {
  (input as HTMLInputElement).value = value;
  input.dispatchEvent(new win.Event(event, { bubbles: true }) as unknown as Event);
};
let copied: string[] = [];

beforeEach(() => {
  win.localStorage.clear();
  copied = [];
  Object.defineProperty(globalThis.navigator, "clipboard", { configurable: true, value: { writeText: async (t: string) => void copied.push(t) } });
});

// ---- the tab ----

test("the tab is div.adm-settings: Sometimes on paper (Sign-ins, Theme), then Set once on the board (folds that close to a state tag)", async () => {
  const { root, mounted, tab } = mount({ store: withLogins() });
  await mounted.ready;
  const t = tab();
  assert.equal(text(t.querySelector("h1.adm-sr")), "Settings");
  assert.equal(t.querySelector(".settings-grid"), null, "0.20's grid is gone");
  const [sometimes, once] = [...t.querySelectorAll(".adm-settings > section.cd-panel")] as HTMLElement[];
  assert.equal(text(sometimes.querySelector("h2.cd-sign")), "Sometimes");
  assert.equal(sometimes.classList.contains("cd-panel--board"), false, "Sometimes is paper");
  assert.equal(text(once.querySelector("h2.cd-sign")), "Set once");
  assert.ok(once.classList.contains("cd-panel--board"), "Set once is the board");
  // Sometimes: (no maintenance option here) Sign-ins, then Theme with the main key under its tiles.
  const blocks = [...sometimes.querySelectorAll(".nt-panel-in > .adm-block")].map((b) => text(b.querySelector(".adm-set-name")));
  assert.deepEqual(blocks, ["Sign-ins", "Theme"]);
  assert.ok(sometimes.querySelector(".adm-theme-block .adm-themes + .adm-colour.adm-mainkey"), "the main key row is under the tiles");
  // Set once: the folds, Game switches open, the others closed; no game sells rounds here, so no Paid rounds.
  assert.deepEqual(folds(t).map((f) => [text(f.querySelector("summary h3")), f.open]), [
    ["Game switches", true],
    ["Game details", false],
  ]);
  // Every key is a block key with a strip; the "?" tips and the fold heads are not keys, on purpose (data-not-bk).
  for (const b of t.querySelectorAll("button")) {
    if (b.hasAttribute("data-not-bk")) continue;
    assert.ok(b.classList.contains("bk"), `a block key: ${text(b)}`);
    assert.ok(strip(b), `a strip: ${text(b) || b.getAttribute("aria-label")}`);
  }
  // One main key (sun) at most on the screen: Settings has none (the danger keys aside).
  assert.equal([...t.querySelectorAll(".bk--main:not(.nt-key--danger)")].filter((k) => shown(k)).length, 0);
  assert.doesNotMatch(text(t), /credit/i, "the word is round (D3)");
  root.remove();
});

// ---- Game switches ----

test("Game switches: four switches and the friends choice, each with a short title and its tip; the tag is From defaults until a press", async () => {
  const { root, mounted, tab, calls } = mount();
  await mounted.ready;
  const f = foldOf(tab(), SWITCH_WORDS.title);
  assert.equal(text(f.querySelector(".adm-board-note")), "Each press saves at once.");
  const switches = [...f.querySelectorAll(".bk--switch")] as HTMLButtonElement[];
  assert.deepEqual(
    switches.map((s) => s.getAttribute("aria-label")),
    ["Nanoterra character", "Nanoterra sign-in", "Nanoterra emotes", "Free play"],
  );
  assert.deepEqual(switches.map((s) => [s.getAttribute("aria-checked"), text(s)]), Array(4).fill(["true", "On"]));
  assert.deepEqual(
    [...f.querySelectorAll(".adm-set > .adm-q")].map((q) => q.getAttribute("aria-label")),
    ["About Nanoterra character", "About Nanoterra sign-in", "About Nanoterra emotes", "About Free play", "About the friends list"],
  );
  // The review note moved into the sign-in's tip (README section 4: review-note).
  const q = f.querySelector('[data-switch="signin"] .adm-q') as HTMLButtonElement;
  assert.equal(text(win.document.getElementById(q.getAttribute("aria-controls")!) as unknown as Element), SWITCH_WORDS.signin.tip);
  q.click();
  assert.equal(q.getAttribute("aria-expanded"), "true");
  assert.equal(text(tagOf(f)), "From defaults");
  assert.equal(tagOf(f)!.className, "bk-tag");
  assert.equal(tagOf(f)!.title, "The switches start from game.config.json. A press here wins.");
  assert.ok(!calls.some((c) => c.method === "POST"), "nothing is posted before a press");
  root.remove();
});

test("Game switches: a press saves at once, says Saved. on its row, and the tag turns to Set here", async () => {
  const { root, mounted, tab, store, calls } = mount();
  await mounted.ready;
  const f = foldOf(tab(), SWITCH_WORDS.title);
  const sw = (id: string) => f.querySelector(`[data-switch="${id}"] .bk--switch`) as HTMLButtonElement;
  const said = (id: string) => text(f.querySelector(`[data-switch="${id}"] .adm-set-say`));
  sw("signin").click();
  await tick();
  assert.equal(sw("signin").getAttribute("aria-checked"), "false");
  assert.equal(text(sw("signin")), "Off");
  assert.equal(said("signin"), "Saved.");
  assert.equal(store.rows.get("setting:signin"), "none");
  assert.equal(text(tagOf(f)), "Set here");
  assert.ok(tagOf(f)!.classList.contains("nt-tag--ok"));
  for (const [id, row, value] of [
    ["character", "setting:character", "own"],
    ["emotes", "setting:emotes", "off"],
    ["freePlay", "setting:freePlay", "off"],
  ]) {
    sw(id).click();
    await tick();
    assert.equal(sw(id).getAttribute("aria-checked"), "false", id);
    assert.equal(store.rows.get(row), value, id);
  }
  assert.deepEqual(calls.filter((c) => c.method === "POST").map((c) => c.path), Array(4).fill("/api/admin/game"));
  root.remove();
});

test("Game switches: a press that the server refuses shows the server's words on its row, and the switch stays", async () => {
  const store = createMemoryStore();
  const { root, mounted, tab } = mount({ store });
  await mounted.ready;
  store.saveSettings = async () => {
    throw new Error("SECRET DETAIL");
  };
  const row = tab().querySelector('[data-switch="signin"]') as HTMLElement;
  (row.querySelector(".bk--switch") as HTMLButtonElement).click();
  await tick();
  assert.equal(row.querySelector(".bk--switch")!.getAttribute("aria-checked"), "true");
  assert.match(text(row.querySelector(".adm-set-say")), /could not do that/);
  assert.doesNotMatch(text(tab()), /SECRET/);
  assert.equal((row.querySelector(".bk--switch") as HTMLButtonElement).disabled, false);
  root.remove();
});

test("a fault in reading the game's settings leaves out the parts that read them; the rest of Settings still shows", async () => {
  const store = createMemoryStore();
  store.readSettings = async () => {
    throw new Error("down");
  };
  const { root, mounted, tab } = mount({ store });
  await mounted.ready;
  assert.equal(tab().querySelector("[data-switch]"), null);
  assert.deepEqual(folds(tab()).map((f) => text(f.querySelector("summary h3"))), ["Game details"]);
  assert.ok(tab().querySelector(".adm-theme-block"), "the theme still shows");
  root.remove();
});

// ---- Sign-ins ----

test("Sign-ins: three, newest first, each with the country (or Country unknown) and the browser; Show 3 more; the sort turns the order; the tip says what is kept", async () => {
  const { root, mounted, tab } = mount({ store: withLogins() });
  await mounted.ready;
  const block = tab().querySelector(".adm-signins") as HTMLElement;
  const rows = () => [...block.querySelectorAll(".adm-list > li.adm-row")].map((li) => [text(li.querySelector("b")), [...li.querySelectorAll("small.adm-and > span")].map(text)]);
  assert.equal(rows().length, 3);
  assert.deepEqual(rows()[0][1], ["United States", "Chrome on macOS"]);
  assert.deepEqual(rows()[1][1], ["Country unknown", "Safari on iOS"]);
  assert.deepEqual(rows()[2][1], ["Germany", "Firefox on Linux"]);
  // NOW is the real clock (the harness), so one hour ago is "Today" except in the first hour of a day: then it is "Yesterday". The test said
  // "Today" alone until 0.22.0, and the CI run of 2026-12-14, 00:26 UTC failed on it.
  const hourAgoIsToday = new Date(NOW - 3_600_000).toDateString() === new Date(NOW).toDateString();
  assert.match(rows()[1][0] as string, hourAgoIsToday ? /^Today, / : /^Yesterday, /);
  assert.match(rows()[2][0] as string, /^Yesterday, /);
  const more = buttonWith(block, "Show 3 more");
  assert.equal(more.getAttribute("aria-label"), "Show 3 more sign-ins");
  more.click();
  assert.equal(rows().length, 6);
  assert.equal(more.hidden, true);
  // The sort (decision D5): by time, newest first; the direction key turns it.
  const dir = block.querySelector(".adm-sort .adm-sort-dir") as HTMLButtonElement;
  assert.deepEqual([dir.getAttribute("aria-pressed"), dir.getAttribute("aria-label")], ["true", "Sort descending"]);
  dir.click();
  assert.deepEqual([dir.getAttribute("aria-pressed"), dir.getAttribute("aria-label")], ["false", "Sort ascending"]);
  assert.deepEqual(rows()[0][1], ["France", "Chrome on Android"]);
  // The tip, word for word (README section 4: signins-note).
  const q = block.querySelector(".adm-q") as HTMLButtonElement;
  assert.equal(q.getAttribute("aria-label"), "About sign-ins");
  assert.equal(text(win.document.getElementById(q.getAttribute("aria-controls")!) as unknown as Element), DEFAULT_LOGINS_NOTE);
  root.remove();
});

test("Sign-ins: the game's own words about what it keeps (loginsNote) are the tip's", async () => {
  const { root, mounted, tab } = mount({ store: withLogins(), options: { loginsNote: "This game keeps them for 30 days." } });
  await mounted.ready;
  const q = tab().querySelector(".adm-signins .adm-q")!;
  assert.equal(text(win.document.getElementById(q.getAttribute("aria-controls")!) as unknown as Element), "This game keeps them for 30 days.");
  root.remove();
});

test("Sign out everywhere: a danger key that asks first; Stay signed in (first, with the focus) sends nothing; the danger key signs out and the panel reads again", async () => {
  const store = withLogins();
  const { root, mounted, tab, calls } = mount({ store });
  await mounted.ready;
  const block = tab().querySelector(".adm-signins") as HTMLElement;
  const out = block.querySelector(".adm-foot .nt-key--danger") as HTMLButtonElement;
  assert.equal(text(out), "Sign out everywhere");
  assert.ok(out.classList.contains("bk--main"), "the danger face");
  const ask = block.querySelector(".adm-confirm") as HTMLElement;
  assert.equal(ask.hidden, true);
  out.click();
  assert.equal(ask.hidden, false);
  assert.equal(out.getAttribute("aria-expanded"), "true");
  assert.equal(text(ask.querySelector("h3")), "Sign out everywhere?");
  assert.equal(text(ask.querySelector("p")), "This ends every admin sign-in, in every browser, this one too. You will sign in again.");
  const [safe, danger] = [...ask.querySelectorAll("button")] as HTMLButtonElement[];
  assert.deepEqual([text(safe), text(danger)], ["Stay signed in", "Sign out everywhere"]);
  assert.equal(win.document.activeElement, safe as unknown, "the safe answer has the focus");
  assert.ok(danger.classList.contains("nt-key--danger"));
  safe.click();
  assert.equal(ask.hidden, true);
  assert.equal(win.document.activeElement, out as unknown, "the focus goes back to the key");
  // Escape is the safe answer too.
  out.click();
  key(ask, "Escape");
  assert.equal(ask.hidden, true);
  assert.ok(!calls.some((c) => c.path.endsWith("/signout-all")), "nothing was sent by the safe answer");
  out.click();
  const summaries = calls.filter((c) => c.path.endsWith("/summary")).length;
  danger.click();
  await tick();
  assert.ok(calls.some((c) => c.method === "POST" && c.path === "/api/admin/signout-all"));
  assert.equal(store.adminSessions, 0);
  assert.equal(calls.filter((c) => c.path.endsWith("/summary")).length, summaries + 1, "the panel read the summary again");
  root.remove();
});

test("Sign out everywhere: a refused sign-out shows the server's words and leaves the keys usable", async () => {
  const store = withLogins();
  store.signOutEverywhere = async () => {
    throw new Error("SECRET_DETAIL");
  };
  const { root, mounted, tab } = mount({ store });
  await mounted.ready;
  const block = tab().querySelector(".adm-signins") as HTMLElement;
  const out = block.querySelector(".adm-foot .nt-key--danger") as HTMLButtonElement;
  out.click();
  const danger = block.querySelector(".adm-confirm .nt-key--danger") as HTMLButtonElement;
  danger.click();
  await tick();
  assert.match(text(block), /could not do that/);
  assert.doesNotMatch(text(block), /SECRET_DETAIL/);
  assert.equal(out.disabled, false);
  assert.equal(danger.disabled, false);
  root.remove();
});

test("Sign-ins: a store that lists none and cannot sign out everywhere has no Sign-ins block", async () => {
  const { root, mounted, tab } = mount();
  await mounted.ready;
  assert.equal(tab().querySelector(".adm-signins"), null);
  root.remove();
});

// ---- Theme ----

const GAME_THEME = { id: "hive-run", name: "Hive Run", base: "nanoterra" as const, colours: { mainKey: "#ffb51f" } };

test("Theme: one tile per theme, the game's own first, then the ten, each a choice with a small picture in its colours; a press picks it for this browser", async () => {
  const { root, mounted, tab } = mount({ options: { theme: { themes: [GAME_THEME] } } });
  await mounted.ready;
  const block = tab().querySelector(".adm-theme-block") as HTMLElement;
  assert.equal(text(block.querySelector("h3#n133-h-theme")), "Theme");
  const group = block.querySelector(".adm-themes") as HTMLElement;
  assert.deepEqual([group.getAttribute("role"), group.getAttribute("aria-labelledby")], ["radiogroup", "n133-h-theme"]);
  const tiles = [...group.querySelectorAll("label.bk.bk--tile.adm-theme")] as HTMLElement[];
  assert.deepEqual(
    tiles.map((t) => text(t)),
    ["Hive Run", ...THEMES.map((x) => x.name)],
  );
  for (const t of tiles) {
    assert.ok(t.querySelector('input[type="radio"]'), "a choice");
    assert.ok(t.querySelector(".adm-pv > .adm-pv-paper > .adm-pv-main") && t.querySelector(".adm-pv > .adm-pv-board"), "the small picture");
    assert.equal(strip(t) !== "", true);
  }
  // The ten draw their own blocks; a game's theme is drawn from its colours (style.setProperty, never a style attribute's text).
  assert.equal(tiles[1].querySelector(".adm-pv")!.getAttribute("data-theme"), "nanoterra");
  const gamePv = tiles[0].querySelector(".adm-pv") as HTMLElement;
  assert.equal(gamePv.getAttribute("data-theme"), "own");
  assert.equal(gamePv.style.getPropertyValue("--adm-own-main"), "#ffb51f");
  const on = () => tiles.filter((t) => t.classList.contains("is-on")).map((t) => t.getAttribute("data-theme-id"));
  assert.deepEqual(on(), ["nanoterra"]);
  const frost = tiles.find((t) => t.getAttribute("data-theme-id") === "frost")!.querySelector("input") as HTMLInputElement;
  frost.checked = true;
  frost.dispatchEvent(new win.Event("change", { bubbles: true }) as unknown as Event);
  assert.equal(root.getAttribute("data-theme"), "frost");
  assert.equal(win.localStorage.getItem(THEME_KEY), "frost");
  assert.deepEqual(on(), ["frost"]);
  assert.equal(mounted.theme.choice(), "frost");
  // The game's own theme is a choice like the others.
  const game = tiles[0].querySelector("input") as HTMLInputElement;
  game.checked = true;
  game.dispatchEvent(new win.Event("change", { bubbles: true }) as unknown as Event);
  assert.equal(mounted.theme.choice(), "hive-run");
  assert.deepEqual(on(), ["hive-run"]);
  root.remove();
});

test("Main key (D1): the colour field takes hex or RGB; a faint colour, or one near the paper, is used all the same and says so; a word that is no colour is named; Reset goes back", async () => {
  const { root, mounted, tab } = mount();
  await mounted.ready;
  const row = tab().querySelector(".adm-colour.adm-mainkey") as HTMLElement;
  const pick = row.querySelector('input[type="color"].adm-pick') as HTMLInputElement;
  const field = row.querySelector('input[type="text"].nt-field') as HTMLInputElement;
  const reset = row.querySelector(".adm-mainkey-reset") as HTMLButtonElement;
  const lines = () => [...row.querySelectorAll(".adm-mainkey-says > .adm-colour-say")].map((p) => [text(p.querySelector(".bk-tag")), text(p.querySelector(".adm-colour-why"))]);
  assert.equal(pick.getAttribute("aria-label"), "Main key: pick a colour");
  assert.equal(field.getAttribute("aria-label"), "Main key colour");
  assert.equal(text(row.querySelector(".adm-colour-name")), "Main key");
  assert.equal(row.querySelector(".adm-q")!.getAttribute("aria-label"), "About the main key");
  assert.deepEqual([field.value, pick.value], [THEME_COLOURS.nanoterra.mainKey, THEME_COLOURS.nanoterra.mainKey]);
  assert.equal(reset.disabled, true, "nothing to reset yet");
  assert.deepEqual(lines(), []);
  // RGB, as the owner types it: the panel takes it at once.
  typeInto(field, "rgb(255, 0, 0)");
  assert.equal(root.style.getPropertyValue("--dlg-accent"), "#ff0000");
  assert.equal(win.localStorage.getItem(MAIN_KEY_KEY), "#ff0000");
  assert.equal(reset.disabled, false);
  // A grey that reads on the ground but not on the board: used all the same, and one line says what the panel does about it.
  typeInto(field, "6e6e6e", "change");
  assert.equal(field.value, "#6e6e6e");
  assert.equal(root.style.getPropertyValue("--dlg-accent"), "#6e6e6e");
  assert.deepEqual(lines(), [["2.3:1", THEME_WORDS.faintOnBoard]]);
  assert.equal(row.querySelector(".adm-mainkey-says .bk-tag")!.className, "bk-tag nt-tag--warn");
  // A colour near the paper: it shows on the ground and the board, but a picked key looks like a plain key. One line, with words for its tag.
  typeInto(field, "#fff6dc", "change");
  assert.equal(root.style.getPropertyValue("--dlg-accent"), "#fff6dc");
  assert.deepEqual(lines(), [[THEME_WORDS.likePaper, THEME_WORDS.likePaperWhy]]);
  assert.deepEqual([THEME_WORDS.likePaper, THEME_WORDS.likePaperWhy], ["Like the paper", "The main key and a picked key look like plain keys."]);
  assert.equal(row.querySelector(".adm-mainkey-says .bk-tag")!.className, "bk-tag nt-tag--warn");
  // A colour too faint on the ground too: two lines.
  typeInto(field, "#1b2a3a", "change");
  assert.deepEqual(
    lines().map(([, why]) => why),
    [THEME_WORDS.faint, THEME_WORDS.faintOnBoard],
  );
  // Words that are no colour: one line, and the colour stays.
  typeInto(field, "sunny", "change");
  assert.equal(shown(row.querySelector('[role="alert"]')), true);
  assert.equal(text(row.querySelector('[role="alert"]')), "Not a colour. Write #ffd34d, ffd34d or rgb(255, 211, 77).");
  assert.equal(mounted.theme.choice(), "nanoterra");
  assert.equal(root.style.getPropertyValue("--dlg-accent"), "#1b2a3a");
  // The colour wheel.
  pick.value = "#00a0ff";
  pick.dispatchEvent(new win.Event("input", { bubbles: true }) as unknown as Event);
  assert.equal(root.style.getPropertyValue("--dlg-accent"), "#00a0ff");
  reset.click();
  assert.equal(root.style.getPropertyValue("--dlg-accent"), "");
  assert.equal(win.localStorage.getItem(MAIN_KEY_KEY), null);
  assert.equal(field.value, THEME_COLOURS.nanoterra.mainKey);
  assert.equal(reset.disabled, true);
  assert.deepEqual(lines(), []);
  root.remove();
});

test("Main key: a theme's own main key draws no warning, even where it is faint on its own light ground", async () => {
  const { root, mounted, tab } = mount();
  await mounted.ready;
  for (const id of THEMES.map((x) => x.id)) {
    mounted.theme.set(id);
    const row = tab().querySelector(".adm-colour.adm-mainkey") as HTMLElement;
    assert.equal(row.querySelectorAll(".adm-mainkey-says > *").length, 0, id);
    assert.equal((row.querySelector('input[type="text"]') as HTMLInputElement).value, THEME_COLOURS[id].mainKey, id);
  }
  root.remove();
});

test("Make my own: the editor takes the tab's place; a colour too faint shows its ratio, one sentence and Fix; Use this theme waits, then keeps and picks the theme", async () => {
  const { root, mounted, tab } = mount({ options: { header: { name: "Hive Run" } } });
  await mounted.ready;
  const t = tab();
  const make = buttonWith(t, "Make my own");
  assert.equal(strip(make) !== "", true);
  make.click();
  const ed = t.querySelector(".adm-ted") as HTMLElement;
  assert.equal(shown(ed), true);
  assert.equal((t.querySelector(".adm-settings") as HTMLElement).hidden, true, "the editor takes the tab's place");
  assert.equal(text(t.querySelector("h1.adm-sr")), "Make a theme");
  assert.equal(text(ed.querySelector("h2.cd-sign")), "Your theme");
  const [name, start] = [ed.querySelector(".adm-ted-two input") as HTMLInputElement, ed.querySelector(".adm-ted-two select") as HTMLSelectElement];
  assert.equal(win.document.activeElement, name as unknown, "the focus is on the name");
  assert.equal(name.value, EDITOR_WORDS.newName);
  // The six colours, then "More colours" (six more and the title font), closed.
  assert.deepEqual(
    [...ed.querySelectorAll(":scope .adm-colours > li.adm-colour")].slice(0, 6).map((li) => text(li.querySelector(".adm-colour-name"))),
    ["Ground", "Words", "Panel", "Ink", "Board", "Main key"],
  );
  const more = ed.querySelector("details.adm-more-colours") as HTMLDetailsElement;
  assert.deepEqual([more.open, text(more.querySelector("summary .bk-tag"))], [false, "7"]);
  typeInto(name, "Hive Run night");
  start.value = "kiln";
  start.dispatchEvent(new win.Event("change", { bubbles: true }) as unknown as Event);
  const words = ed.querySelector('[data-colour="words"]') as HTMLElement;
  assert.equal((words.querySelector('input[type="text"]') as HTMLInputElement).value, THEME_COLOURS.kiln.words, "Start from fills every colour");
  // Words too faint on the ground: its row says it, with Fix; the sum says what to fix; "Use this theme" waits.
  typeInto(words.querySelector('input[type="text"]')!, "#7d6a3c");
  const say = words.querySelector(".adm-colour-say") as HTMLElement;
  assert.ok(say, "the row says it");
  assert.match(text(say.querySelector(".bk-tag.nt-tag--bad")), /^\d\.\d:1$/);
  const failure = checkTheme({ format: "n133-admin-theme/1", name: "x", base: "kiln", titleFont: "bungee", colours: { ...THEME_COLOURS.kiln, words: "#7d6a3c" } } as OwnTheme).find((f) => f.colour === "words")!;
  assert.equal(text(say.querySelector(".adm-colour-why")), failure.line);
  const fix = buttonWith(say, "Fix");
  assert.equal(fix.getAttribute("aria-label"), "Fix Words");
  assert.deepEqual([text(ed.querySelector(".adm-ted-sum .bk-tag")), text(ed.querySelector(".adm-ted-sum > span:last-child"))], ["1 to fix", "Fix Words, then use the theme."]);
  const use = buttonWith(ed, "Use this theme");
  assert.ok(use.classList.contains("bk--main"), "the screen's one main key");
  assert.equal(use.getAttribute("aria-disabled"), "true");
  use.click();
  assert.equal(win.localStorage.getItem(OWN_THEME_KEY), null, "a theme that fails is never used");
  assert.equal(win.document.activeElement, fix as unknown, "the focus goes to what to fix");
  // The preview draws the theme as it is: the owner's colours on data-theme="own".
  const pv = ed.querySelector('.adm-ted-pv[data-theme="own"]') as HTMLElement;
  assert.equal(pv.style.getPropertyValue("--adm-own-words"), "#7d6a3c");
  assert.equal(text(pv.querySelector(".adm-pv-title")), "0.2000 XNO earned", "the summary's money, with 4 decimals (D4)");
  assert.equal(text(pv.querySelector(".cd-sign")), "Hive Run");
  fix.click();
  assert.equal(ed.querySelector('[data-colour="words"] .adm-colour-say'), null);
  assert.equal((ed.querySelector(".adm-ted-sum") as HTMLElement).hidden, true);
  assert.equal(use.getAttribute("aria-disabled"), "false");
  // Copy as JSON: the theme as theme-format.md writes it.
  buttonWith(ed, "Copy as JSON").click();
  await tick();
  const json = JSON.parse(copied[0]);
  assert.deepEqual([json.format, json.name, json.base, Object.keys(json.colours).length], ["n133-admin-theme/1", "Hive Run night", "kiln", 12]);
  // Use this theme: kept, picked, and the Settings come back with its tile.
  use.click();
  assert.equal(JSON.parse(win.localStorage.getItem(OWN_THEME_KEY)!).name, "Hive Run night");
  assert.equal(mounted.theme.choice(), "own");
  assert.equal(root.getAttribute("data-theme"), "own");
  assert.equal(ed.hidden, true);
  assert.equal(text(t.querySelector("h1.adm-sr")), "Settings");
  const own = t.querySelector('.adm-theme[data-theme-id="own"]') as HTMLElement;
  assert.equal(text(own), "Hive Run night");
  assert.ok(own.classList.contains("is-on"));
  const change = buttonWith(t, "Change my theme");
  assert.ok(change, "Make my own becomes Change my theme");
  assert.equal(win.document.activeElement, change as unknown);
  // Open again: the owner's theme; Close gives the Settings back.
  change.click();
  assert.equal(name.value, "Hive Run night");
  buttonWith(ed, "Close").click();
  assert.equal(ed.hidden, true);
  assert.equal((t.querySelector(".adm-settings") as HTMLElement).hidden, false);
  root.remove();
});

// ---- Paid rounds ----

test("Paid rounds shows only for a game that sells rounds: none with no play, one with plays.json's, and one while the store has rounds' orders", async () => {
  const none = mount();
  await none.mounted.ready;
  assert.equal(foldOf(none.tab(), ROUNDS_WORDS.title), undefined);
  assert.ok(foldOf(none.tab(), SWITCH_WORDS.title), "the Game switches still show");
  const sells = playsSetup();
  await sells.mounted.ready;
  assert.ok(foldOf(sells.tab(), ROUNDS_WORDS.title));
  assert.deepEqual(folds(sells.tab()).map((f) => text(f.querySelector("summary h3"))), ["Game switches", "Paid rounds", "Game details"]);
  const left = playsSetup(true, []);
  await left.mounted.ready;
  assert.ok(foldOf(left.tab(), ROUNDS_WORDS.title), "the store's round orders keep the fold");
  for (const m of [none, sells, left]) m.root.remove();
});

test("Paid rounds: the two switches saved at once, the refund rule with Players read and Save, the fixed words (round, D3), and I confirm behind its confirm step", async () => {
  const { root, mounted, tab, store, calls } = playsSetup();
  await mounted.ready;
  const f = foldOf(tab(), ROUNDS_WORDS.title);
  assert.equal(f.open, false);
  assert.deepEqual([text(tagOf(f)), tagOf(f)!.className], ["Not confirmed", "bk-tag nt-tag--warn"]);
  const switches = [...f.querySelectorAll(".bk--switch")] as HTMLButtonElement[];
  assert.deepEqual(switches.map((s) => [s.getAttribute("aria-label"), s.getAttribute("aria-checked")]), [
    ["18+ only", "true"],
    ["Sell lives and continues", "false"],
  ]);
  assert.deepEqual([...f.querySelectorAll(".adm-set > .adm-q")].map((q) => q.getAttribute("aria-label")), ["About 18+ only", "About Sell lives and continues"]);
  switches[1].click();
  await tick();
  assert.equal(switches[1].getAttribute("aria-checked"), "true");
  assert.equal(store.rows.get("setting:sellLives"), "on");
  // The refund rule: "Players read:" fills in the days; a switch press keeps what is being typed; Save sends what changed.
  const days = f.querySelector("#legal-refund-days") as HTMLInputElement;
  const words = f.querySelector("#legal-refund-words") as HTMLTextAreaElement;
  assert.deepEqual([days.value, words.value], ["14", "Not used? Ask for your money back within {days} days. Write to the game's owner."]);
  assert.equal(text(f.querySelector(".legal-preview")), "Not used? Ask for your money back within 14 days. Write to the game's owner.");
  assert.match(text(f.querySelector(".legal-preview")!.parentElement), /^Players read: /);
  typeInto(days, "7");
  typeInto(words, "Ask me within {days} days.");
  assert.equal(text(f.querySelector(".legal-preview")), "Ask me within 7 days.");
  switches[0].click();
  await tick();
  assert.equal(words.value, "Ask me within {days} days.");
  const save = buttonWith(f, "Save");
  assert.equal(save.getAttribute("aria-label"), "Save the refund rule");
  save.click();
  await tick();
  assert.deepEqual([store.rows.get("setting:refundDays"), store.rows.get("setting:refundWords"), store.rows.get("setting:adultsOnly")], ["7", "Ask me within {days} days.", "off"]);
  typeInto(words, "<b>bold</b>");
  save.click();
  await tick();
  assert.match(text(f), /no "<" or ">"/);
  assert.equal(store.rows.get("setting:refundWords"), "Ask me within {days} days.");
  // The fixed line at the end of the fold, with the new words of D3.
  const fixed = [...f.querySelectorAll(".adm-fold-body > p.adm-board-note")].at(-1)!;
  assert.equal(text(fixed), "You are responsible for the laws where you sell. Fixed in the kit: No cash prize. No prize of value. Nothing random is bought. No round is converted or moved.");
  assert.deepEqual(LEGAL_WORDS.fixed.at(-1), "No round is converted or moved");
  assert.doesNotMatch(text(f), /credit/i);
  // I confirm: one way, so it asks first ("Not now" first, with the focus).
  const confirm = buttonWith(f, "I confirm");
  confirm.click();
  const ask = f.querySelector("#n133-laws-ask") as HTMLElement;
  assert.equal(ask.hidden, false);
  const [notNow, yes] = [...ask.querySelectorAll("button")] as HTMLButtonElement[];
  assert.deepEqual([text(notNow), text(yes)], ["Not now", "I confirm"]);
  assert.equal(win.document.activeElement, notNow as unknown);
  assert.ok(yes.classList.contains("nt-key--danger"));
  notNow.click();
  assert.equal(store.rows.get("setting:lawsConfirmedAt"), undefined);
  confirm.click();
  yes.click();
  await tick();
  assert.equal(store.rows.get("setting:lawsConfirmedAt"), String(NOW));
  assert.deepEqual([text(tagOf(f)), tagOf(f)!.className], ["Confirmed today", "bk-tag nt-tag--ok"]);
  assert.equal(shown(confirm), false, "confirmed once: the key goes");
  assert.ok(calls.every((c) => c.method === "GET" || c.path === "/api/admin/game"), "the fold writes only through the settings press");
  root.remove();
});

test("Paid rounds: a live game with rounds and no confirmation says that no player can buy a round now, with a red tag", async () => {
  const { root, mounted, tab } = playsSetup(false);
  await mounted.ready;
  const f = foldOf(tab(), ROUNDS_WORDS.title);
  assert.deepEqual([text(tagOf(f)), tagOf(f)!.className], ["Not confirmed", "bk-tag nt-tag--bad"]);
  assert.equal(text(f.querySelector(".legal-confirm > p")), LEGAL_WORDS.confirmLive);
  root.remove();
});

// ---- the game's own cards and Game details ----

/** A card of a game's own: a heading, two rows; its `refresh` runs at each sign-in. */
function webhooksCard(rows = 2): AdminCard & { refreshed: number } {
  const el = win.document.createElement("section") as unknown as HTMLElement;
  const h = win.document.createElement("h2") as unknown as HTMLElement;
  h.textContent = "Webhooks";
  const ul = win.document.createElement("ul") as unknown as HTMLElement;
  ul.className = "adm-list";
  for (let i = 0; i < rows; i++) {
    const li = win.document.createElement("li") as unknown as HTMLElement;
    li.className = "adm-row";
    li.textContent = `Hook ${i + 1}`;
    ul.append(li);
  }
  el.append(h, ul);
  const card = {
    el,
    refreshed: 0,
    async refresh() {
      card.refreshed++;
    },
  };
  return card;
}

test("Set once: a game's own card is a fold named by its heading with the count of its rows; Game details gives the owner address with Copy, the nodes and the price", async () => {
  const card = webhooksCard();
  const store = createMemoryStore({ rate: { usd: 1.08, sources: ["CoinGecko", "Kraken"], at: NOW - 60_000 } });
  const { root, mounted, tab } = mount({ store, status: () => ({ address: OWNER, testMode: false, warnings: [], nodes: ["Nanswap Nodes", "rpc.nano.to"] }), options: { cards: [card] } });
  await mounted.ready;
  const f = foldOf(tab(), "Webhooks");
  assert.ok(f, "the card is a fold");
  assert.ok(f.contains(card.el));
  assert.equal((card.el.querySelector("h2") as HTMLElement).hidden, true, "the fold's head says the title");
  assert.deepEqual([text(tagOf(f)), tagOf(f)!.className], ["2", "bk-tag"]);
  assert.deepEqual(folds(tab()).map((x) => text(x.querySelector("summary h3"))), ["Game switches", "Webhooks", "Game details"]);
  // The card draws itself: the fold follows (its own observer), and a hidden card hides its fold.
  card.el.querySelector("ul")!.append(Object.assign(win.document.createElement("li") as unknown as HTMLElement, { className: "adm-row" }));
  await tick();
  assert.equal(text(tagOf(f)), "3");
  card.el.hidden = true;
  await tick();
  assert.equal(f.hidden, true);
  // Game details.
  const d = foldOf(tab(), "Game details");
  const facts = [...d.querySelectorAll(".adm-dl > div")].map((x) => [text(x.querySelector("dt")), text(x.querySelector("dd"))]);
  assert.deepEqual(facts[0], ["Owner address", OWNER]);
  assert.deepEqual(facts[1], ["Payments checked on", "Nanswap Nodes, rpc.nano.to"]);
  assert.equal(facts[2][0], "Price");
  assert.match(facts[2][1], /^\$1\.08 per XNO, from CoinGecko and Kraken, \d{1,2}:\d\d [AP]M$/);
  const copy = d.querySelector(".adm-dl button") as HTMLButtonElement;
  assert.equal(copy.getAttribute("aria-label"), "Copy the owner address");
  assert.ok(copy.classList.contains("bk--icon"));
  copy.click();
  await tick();
  assert.deepEqual(copied, [OWNER], "the exact address");
  root.remove();
});
