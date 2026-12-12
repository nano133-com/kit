// The owner's passkeys card in Settings (ownerPasskeys of src/admin-signin/panel/passkeys.ts), in a fake DOM (happy-dom), inside the REAL admin panel
// (mountAdmin) against the REAL routes on the memory store, with a stand-in device (its PRF answer is fixed, so the passkey's address is known): the card
// as the "Passkeys" fold of Set once (after the Sign-ins), Add only with the wallet, the list (each passkey named by the date it was added), a passkey's
// session that can add and remove nothing, Remove behind its confirm ("Keep it" first), and the card hidden when the game has no passkeys. The Settings
// agent of 0.21.0 owns this file. It signs in through the routes, not through the gate's screens (those are the gate's tests:
// admin-signin-passkey-panel.test.ts), so a new gate never breaks it.
import assert from "node:assert/strict";
import test, { before, beforeEach } from "node:test";
import { Window } from "happy-dom";
import type { Look } from "../src/looks/index.js";
import type { PasskeyScheme } from "../src/player-signin/index.js";
import { ORIGIN, OWNER, makeGame } from "./admin-signin-helpers.js";

const LOOKS: Look[] = [{ id: "classic", name: "Classic", priceUsd: 0, change: { body: "#4aa8ff" } }];
const SCHEME: PasskeyScheme = { input: "game.test player v1", salt: "game.test", info: "game.test player seed v1", versionByte: 1 };
const PRF = Uint8Array.from({ length: 32 }, (_, i) => 200 - i);
const prfHex = Buffer.from(PRF).toString("hex");

let win: Window;
let panel: typeof import("../src/admin-signin/panel/index.js");
let adminPanel: typeof import("../src/admin/panel/index.js");
let passkeyAddress = "";
type Device = { created: string[]; gets: number };
let device: Device;

/** A stand-in for the device's passkeys: it makes one, and at each use answers the PRF with PRF. */
function installDevice() {
  const rawId = new Uint8Array(16).fill(5).buffer;
  const cred = (results?: unknown) => ({
    rawId,
    response: { userHandle: Uint8Array.from([SCHEME.versionByte, ...new Uint8Array(31).fill(3)]).buffer },
    getClientExtensionResults: () => ({ prf: results === undefined ? { enabled: true } : { results: { first: results } } }),
  });
  Object.assign(win, { PublicKeyCredential: class {} });
  Object.defineProperty(globalThis.navigator, "credentials", {
    configurable: true,
    value: {
      async create(o: { publicKey: { user: { name: string } } }) {
        device.created.push(o.publicKey.user.name);
        return cred();
      },
      async get() {
        device.gets += 1;
        return cred(PRF.slice().buffer);
      },
    },
  });
}

before(async () => {
  win = new Window({ url: ORIGIN });
  for (const [k, v] of Object.entries({ document: win.document, window: win, location: win.location, localStorage: win.localStorage, HTMLElement: win.HTMLElement, Node: win.Node, Event: win.Event, KeyboardEvent: win.KeyboardEvent }))
    Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: v });
  panel = await import("../src/admin-signin/panel/index.js");
  adminPanel = await import("../src/admin/panel/index.js");
  const { schemeVector } = await import("../src/player-signin/index.js");
  passkeyAddress = (await schemeVector(SCHEME, prfHex)).address;
});

beforeEach(() => {
  device = { created: [], gets: 0 };
  installDevice();
});

const settle = async (n = 60) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0));
};
const text = (el: Element | null | undefined) => el?.textContent ?? "";
const byText = (root: Element, words: string) => Array.from(root.querySelectorAll("button, a")).find((b) => text(b).trim() === words) as HTMLElement | undefined;
function click(el: Element | undefined) {
  assert.ok(el, "the key is there");
  (el as HTMLElement).click();
}

/** A page of the game: its cookies, and a fetch that runs the real routes; a wallet's start is signed at once by the owner. */
function page(passkeys = true) {
  const g = makeGame("memory", { admin: { passkeys } });
  g.clock.now = Date.now();
  const jar = new Map<string, string>();
  const calls: string[] = [];
  const send = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), ORIGIN);
    calls.push(url.pathname);
    g.clock.now = Date.now();
    const headers = new Headers(init.headers);
    headers.set("Origin", ORIGIN);
    if (jar.size) headers.set("Cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
    const res = await g.route(new Request(url, { method: init.method ?? "GET", headers, body: init.body as string | undefined }));
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(";");
      const i = pair.indexOf("=");
      if (/Max-Age=0/.test(line)) jar.delete(pair.slice(0, i));
      else jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
    if (url.pathname.endsWith("/start") && res.ok) {
      const body = await res.clone().json();
      await g.answer(body.way, body, OWNER);
    }
    return res;
  }) as typeof fetch;
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  return { g, jar, calls, send, root };
}

const JSON_POST = { method: "POST", headers: { "Content-Type": "application/json" } };

/** The owner signs in with a wallet through the routes (the page's fetch answers each start as the owner's wallet at once). */
async function walletSignIn(p: ReturnType<typeof page>) {
  const start = await (await p.send("/api/admin-signin/start", { ...JSON_POST, body: JSON.stringify({ way: "berry" }) })).json();
  const check = await (await p.send("/api/admin-signin/check", { ...JSON_POST, body: JSON.stringify({ id: start.id, way: "berry" }) })).json();
  assert.equal(check.status, "signedin");
}

/** mountAdmin with the card, and a sign-in of the test's own: `open()` tells the panel that the owner signed in (the routes did it). */
function mount(p: ReturnType<typeof page>, card: ReturnType<typeof panel.ownerPasskeys>) {
  let done: (() => void) | null = null;
  const mounted = adminPanel.mountAdmin(p.root, { looks: LOOKS, fetch: p.send, signIn: (_into, d) => void (done = d), signOut: panel.adminSignOut({ fetch: p.send }), cards: [card] });
  return {
    mounted,
    async open() {
      assert.ok(done, "the gate asked for a sign-in");
      done!();
      await settle();
    },
    async signOut() {
      click(p.root.querySelector("header .adm-out") ?? undefined);
      await settle();
    },
  };
}
const data = (p: ReturnType<typeof page>) => p.root.querySelector("#n133-data") as HTMLElement;

test("the card in Settings: after the Sign-ins; the wallet adds a passkey; the passkey's own session adds and removes nothing; the wallet removes it", async () => {
  const p = page();
  const card = panel.ownerPasskeys({ scheme: SCHEME, name: "Game Test", fetch: p.send });
  const m = mount(p, card);
  await m.mounted.ready;
  await settle();
  await walletSignIn(p);
  await m.open();
  assert.equal(data(p).hidden, false, "the wallet opened the admin");

  // Settings: the card is the "Passkeys" fold of the board, after the Sign-ins, with nothing linked yet.
  assert.equal(card.el.hidden, false);
  const fold = card.el.closest("details.adm-fold") as HTMLDetailsElement;
  assert.ok(fold && fold.closest(".cd-panel--board"), "the card is a fold of Set once");
  assert.equal(text(fold.querySelector("summary h3")), "Passkeys");
  assert.equal((card.el.querySelector("h2") as HTMLElement).hidden, true, "the fold's head says the title");
  assert.equal(fold.querySelector("summary .bk-tag"), null, "no passkey: no count");
  const signins = p.root.querySelector(".adm-signins");
  assert.ok(signins && card.el.compareDocumentPosition(signins) & 2, "the card comes after the Sign-ins");
  assert.ok(text(card.el).includes("Sign in with Face ID, Touch ID or your device PIN. A passkey cannot move money."));
  assert.ok(text(card.el).includes("No passkey is linked yet."));
  const add = byText(card.el, "Add a passkey")!;
  assert.ok(add.classList.contains("bk") && !add.classList.contains("bk--main"), "a plain block key");
  click(add);
  assert.ok(byText(card.el, "Use a passkey I have") && byText(card.el, "Cancel"));
  click(byText(card.el, "Make a new passkey"));
  await settle();
  assert.equal(device.created.length, 1);
  assert.match(device.created[0], /^Game Test admin · /);
  assert.equal(text(card.el.querySelector(".passkey-status")), "Passkey added. It opens this admin page from now on.");
  const day = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const added = `Added ${day}`;
  assert.deepEqual([...card.el.querySelectorAll(".adm-list > li.adm-row.passkey-row")].map((li) => text(li.querySelector(".adm-row-main b"))), [added], "named by the date it was added");
  assert.equal(text(fold.querySelector("summary .bk-tag")), "1", "the fold's count follows");
  assert.deepEqual((await p.g.adminStore.passkeys!(OWNER.address)).map((x) => x.address), [passkeyAddress], "the server holds the link");

  // Sign out; the passkey signs in (through the route): its session adds and removes nothing.
  await m.signOut();
  assert.equal(data(p).hidden, true);
  await panel.passkeyAdminSignIn({ scheme: SCHEME, name: "Game Test", fetch: p.send });
  await m.open();
  assert.equal(data(p).hidden, false, "the linked passkey opened the admin");
  assert.ok(text(card.el).includes("This passkey"));
  assert.equal(byText(card.el, "Add a passkey"), undefined, "a passkey's session adds nothing");
  assert.equal(byText(card.el, "Remove"), undefined, "nor removes");
  assert.ok(text(card.el).includes("Sign in with your wallet to add or remove a passkey."));

  // The wallet again: Remove, a danger key that asks first.
  await m.signOut();
  await walletSignIn(p);
  await m.open();
  const remove = byText(card.el, "Remove")!;
  assert.ok(remove.classList.contains("bk--main") && remove.classList.contains("nt-key--danger"), "the danger key");
  assert.equal(remove.getAttribute("aria-label"), `Remove the passkey added ${day}`, "its name says which passkey");
  click(remove);
  const ask = () => card.el.querySelector(".adm-confirm") as HTMLElement | null;
  assert.equal(text(ask()!.querySelector("h3")), "Remove this passkey?");
  const keys = () => [...ask()!.querySelectorAll("button")].map((b) => text(b));
  assert.deepEqual(keys(), ["Keep it", "Remove"]);
  assert.equal(document.activeElement, ask()!.querySelector("button"), "the safe answer has the focus");
  click(byText(ask()!, "Keep it"));
  assert.equal(ask(), null);
  assert.equal(remove.hidden, false);
  assert.equal(document.activeElement, remove, "the focus goes back to Remove");
  click(remove);
  click(ask()!.querySelector(".nt-key--danger") ?? undefined);
  await settle();
  assert.equal(text(card.el.querySelector(".passkey-status")), "Passkey removed.");
  assert.ok(text(card.el).includes("No passkey is linked yet."));
  assert.deepEqual(await p.g.adminStore.passkeys!(OWNER.address), [], "the server let it go");

  // The removed passkey opens nothing (what the gate says then is the gate's test).
  await m.signOut();
  await assert.rejects(panel.passkeyAdminSignIn({ scheme: SCHEME, name: "Game Test", fetch: p.send }));
  assert.equal(p.jar.has("admin"), false);
  m.mounted.destroy();
});

test("passkeys off on the game: the Owner passkeys card does not show", async () => {
  const p = page(false);
  const card = panel.ownerPasskeys({ scheme: SCHEME, name: "Game Test", fetch: p.send });
  const m = mount(p, card);
  await m.mounted.ready;
  await settle();
  await walletSignIn(p);
  await m.open();
  assert.equal(data(p).hidden, false);
  assert.equal(card.el.hidden, true);
  m.mounted.destroy();
});
