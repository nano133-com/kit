// The owner's passkey at the gate, in a fake DOM (happy-dom), inside the REAL admin panel (mountAdmin) against the REAL routes on the memory store, with a
// stand-in device (its PRF answer is fixed, so the passkey's address is known): "Use my passkey" is the gate's main key, before "or a wallet" and the
// wallets (gate.html), and it opens the device's prompt at once; a passkey that is not linked opens nothing and says so, a linked one opens the admin, and
// the game with no passkeys shows no passkey key. The gate agent of 0.21.0 owns this file. The Passkeys card in Settings (Add, the list, Remove) is
// test/admin-passkeys-card.test.ts (the Settings agent's).
import assert from "node:assert/strict";
import test, { before, beforeEach } from "node:test";
import { Window } from "happy-dom";
import type { Look } from "../src/looks/index.js";
import type { PasskeyScheme } from "../src/player-signin/index.js";
import { stripOf } from "../src/keys/strip.js";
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


const strip = (el: Element) => (el as HTMLElement).style.getPropertyValue("--bk-strip");
const TIP = "Your device asks for Face ID, Touch ID or its PIN. No passkey yet? Sign in with a wallet, then add one in Settings.";

test("the gate in mountAdmin: \"Use my passkey\" is the one sun, with its \"?\", then \"or a wallet\" and the wallets; a passkey that is not linked opens nothing; a linked one opens the admin", async () => {
  const p = page();
  const mounted = adminPanel.mountAdmin(p.root, {
    looks: LOOKS,
    fetch: p.send,
    signIn: panel.adminSignIn({ fetch: p.send, touch: true, passkeys: true, scheme: SCHEME, name: "Game Test" }),
    signOut: panel.adminSignOut({ fetch: p.send }),
  });
  await mounted.ready;
  await settle();
  // gate.html: the passkey row, the divider, the wallets.
  const area = p.root.querySelector("#n133-gate .n133-admin-signin .n133s-area")!;
  assert.deepEqual([...area.children].map((c) => `${c.tagName.toLowerCase()}.${c.className}`), ["div.adm-passrow", "p.adm-or n133s-or", "div.adm-wallets n133s-tiles"]);
  const row = area.querySelector(".adm-passrow")!;
  const key = row.firstElementChild as HTMLButtonElement;
  assert.equal(key.className, "bk bk--main adm-wide");
  assert.equal(key.getAttribute("type"), "button");
  assert.equal(key.getAttribute("data-way"), "passkey");
  assert.equal(text(key), "Use my passkey");
  assert.ok(key.querySelector("svg.icon-key"));
  assert.equal(strip(key), stripOf("Use my passkey"));
  assert.equal(p.root.querySelectorAll("#n133-gate .bk--main").length, 1, "one sun on the screen");
  // Every key of the gate is a block key with its strip; the "?" alone is a round key, marked so.
  const keys = [...p.root.querySelectorAll<HTMLElement>("#n133-gate button, #n133-gate a")];
  assert.equal(keys.length, 4, "the passkey, its \"?\", two wallets");
  for (const b of keys.filter((k) => !k.hasAttribute("data-not-bk"))) assert.ok(b.classList.contains("bk") && strip(b), text(b));
  // Its "?": the round tip key, then its note ("Add one in Settings" is said there, not on the screen).
  const ask = key.nextElementSibling as HTMLButtonElement;
  const note = ask.nextElementSibling!;
  assert.equal(ask.className, "adm-q");
  assert.ok(ask.hasAttribute("data-not-bk"), "a round key, not a block key: marked as ui.ts's tip and the mock's are");
  assert.equal(ask.getAttribute("aria-label"), "About passkeys");
  assert.equal(ask.getAttribute("aria-controls"), note.id);
  assert.equal(text(ask), "?");
  assert.equal(ask.querySelector("span")!.getAttribute("aria-hidden"), "true");
  assert.equal(note.className, "adm-tip");
  assert.equal(text(note), TIP);
  assert.equal(ask.getAttribute("aria-expanded"), "false");
  ask.click();
  assert.equal(ask.getAttribute("aria-expanded"), "true");
  ask.click();
  assert.equal(ask.getAttribute("aria-expanded"), "false");
  assert.equal(text(area.querySelector(".adm-or")), "or a wallet");
  assert.deepEqual(Array.from(area.querySelectorAll(".n133s-tile")).map((t) => t.getAttribute("data-way")), ["berry", "nautilus"], "the wallets: the passkey is not a tile");
  assert.equal(area.querySelector(".n133s-tiles")!.getAttribute("data-count"), "2");

  // A passkey with no link: one press opens the device's prompt at once (no middle step); the gate says what to do, and opens nothing.
  key.click();
  await settle();
  assert.equal(device.gets, 1, "the device's prompt, at once");
  assert.equal(text(p.root.querySelector(".n133s-status")), "This passkey is not linked to the game's address. Sign in with your wallet, then add this passkey in Settings.");
  assert.equal((p.root.querySelector("#n133-data") as HTMLElement).hidden, true);
  assert.equal(p.jar.has("admin"), false);
  const again = p.root.querySelector('[data-way="passkey"]') as HTMLButtonElement;
  assert.equal(again.disabled, false, "the keys work again");
  assert.equal(document.activeElement, again, "the focus is back on the passkey key");

  // The owner links it through the routes (Settings' card does this on screen: admin-passkeys-card.test.ts): the wallet's session and the passkey's
  // own signature. Then the passkey opens the admin.
  const JSON_POST = { method: "POST", headers: { "Content-Type": "application/json" } };
  const start = await (await p.send("/api/admin-signin/start", { ...JSON_POST, body: JSON.stringify({ way: "berry" }) })).json();
  await p.send("/api/admin-signin/check", { ...JSON_POST, body: JSON.stringify({ id: start.id, way: "berry" }) });
  const { schemeVector } = await import("../src/player-signin/index.js");
  const { signinBody } = await import("@nano133/signin/purse");
  const { adminLinkDomain } = await import("../src/admin-signin/types.js");
  const linked = await p.send("/api/admin-signin/passkey/link", { ...JSON_POST, body: JSON.stringify(signinBody(adminLinkDomain(location.host), (await schemeVector(SCHEME, prfHex)).seed)) });
  assert.equal(linked.status, 200);
  assert.deepEqual((await p.g.adminStore.passkeys!(OWNER.address)).map((x) => x.address), [passkeyAddress]);
  await panel.adminSignOut({ fetch: p.send })();
  await mounted.reload();
  await settle();
  click(p.root.querySelector('[data-way="passkey"]') ?? undefined);
  await settle();
  assert.equal((p.root.querySelector("#n133-data") as HTMLElement).hidden, false, "the linked passkey opened the admin");
  assert.ok(p.calls.includes("/api/admin-signin/passkey"));
  mounted.destroy();
});

test("passkeys off on the game: no passkey key and no \"or a wallet\"; a wallet opens the admin (the card's own test is admin-passkeys-card.test.ts)", async () => {
  const p = page(false);
  const mounted = adminPanel.mountAdmin(p.root, { looks: LOOKS, fetch: p.send, signIn: panel.adminSignIn({ fetch: p.send, touch: true }), signOut: panel.adminSignOut({ fetch: p.send }) });
  await mounted.ready;
  await settle();
  assert.equal(p.root.querySelector('[data-way="passkey"]'), null);
  assert.equal(p.root.querySelector(".adm-or"), null);
  assert.equal(p.root.querySelector(".adm-q"), null);
  assert.deepEqual(Array.from(p.root.querySelectorAll(".n133s-tile")).map((t) => t.getAttribute("data-way")), ["berry", "nautilus"]);
  click(p.root.querySelector('[data-way="berry"]') ?? undefined);
  await settle();
  assert.equal((p.root.querySelector("#n133-data") as HTMLElement).hidden, false);
  mounted.destroy();
});

test("while the device asks, the keys wait and the gate says so; a prompt the owner closes says so in plain words; the view needs the scheme and the name", async () => {
  const p = page();
  let refuse: (e: Error) => void = () => undefined;
  Object.defineProperty(globalThis.navigator, "credentials", { configurable: true, value: { get: () => new Promise((_, no) => (refuse = no)) } });
  const v = panel.adminSigninView({ fetch: p.send, touch: true, passkeys: true, scheme: SCHEME, name: "Game Test" });
  p.root.append(v.node);
  click(v.node.querySelector('[data-way="passkey"]') ?? undefined);
  await settle();
  assert.equal(text(v.node.querySelector(".n133s-status")), "Waiting for your passkey…");
  assert.ok([...v.node.querySelectorAll<HTMLButtonElement>(".n133s-area button")].every((b) => b.disabled), "no second press while the device asks");
  refuse(Object.assign(new Error("closed"), { name: "NotAllowedError" }));
  await settle();
  assert.equal(text(v.node.querySelector(".n133s-status")), "The passkey was closed. Try again.");
  assert.equal((v.node.querySelector('[data-way="passkey"]') as HTMLButtonElement).disabled, false);
  assert.equal(p.jar.has("admin"), false);
  v.stop();
  assert.throws(() => panel.adminSigninView({ passkeys: true, name: "Game Test" }));
  assert.throws(() => panel.adminSigninView({ passkeys: true, scheme: SCHEME }));
  assert.throws(() => panel.ownerPasskeys({ scheme: { ...SCHEME, versionByte: 0 }, name: "x" }));
});

test("a linked passkey outside mountAdmin: \"Signed in\" for a moment, and the hook hears the passkey's address", async () => {
  const p = page();
  const heard: string[] = [];
  const v = panel.adminSigninView({ fetch: p.send, touch: true, passkeys: true, scheme: SCHEME, name: "Game Test", onSignedIn: (a) => heard.push(a) });
  p.root.append(v.node);
  // Link the device's passkey through the routes first.
  const JSON_POST = { method: "POST", headers: { "Content-Type": "application/json" } };
  const start = await (await p.send("/api/admin-signin/start", { ...JSON_POST, body: JSON.stringify({ way: "berry" }) })).json();
  await p.send("/api/admin-signin/check", { ...JSON_POST, body: JSON.stringify({ id: start.id, way: "berry" }) });
  const { schemeVector } = await import("../src/player-signin/index.js");
  const { signinBody } = await import("@nano133/signin/purse");
  const { adminLinkDomain } = await import("../src/admin-signin/types.js");
  await p.send("/api/admin-signin/passkey/link", { ...JSON_POST, body: JSON.stringify(signinBody(adminLinkDomain(location.host), (await schemeVector(SCHEME, prfHex)).seed)) });
  click(v.node.querySelector('[data-way="passkey"]') ?? undefined);
  await settle();
  assert.equal(heard.length, 1);
  assert.equal(text(v.node.querySelector(".n133s-done")), "Signed in");
  v.stop();
});
