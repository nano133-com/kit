// The admin's sign-in panel in a fake DOM (happy-dom), inside the REAL admin panel (mountAdmin), against the REAL routes (the admin's sign-in, the
// player's, the admin handler) on the memory store: the gate draws the design's sign-in (gate.html: the wallet tiles as block keys, the foot line); a
// wallet's step (a QR code and one line on a computer, one key on a phone, Back); a wallet signs, "Signed in", the panel opens; NanChat only when it is
// on, its warning behind a "?"; the owner only. The gate agent of 0.21.0 owns this file; the passkey is admin-signin-passkey-panel.test.ts.
import assert from "node:assert/strict";
import test, { before } from "node:test";
import { Window } from "happy-dom";
import { NANCHAT_REFUSAL } from "../src/admin-signin/index.js";
import type { Look } from "../src/looks/index.js";
import { stripOf } from "../src/keys/strip.js";
import { ORIGIN, OWNER, STRANGER, makeGame, type Account } from "./admin-signin-helpers.js";

const LOOKS: Look[] = [{ id: "classic", name: "Classic", priceUsd: 0, change: { body: "#4aa8ff" } }];

let win: Window;
let panel: typeof import("../src/admin-signin/panel/index.js");
let adminPanel: typeof import("../src/admin/panel/index.js");
before(async () => {
  win = new Window({ url: ORIGIN });
  for (const [k, v] of Object.entries({ document: win.document, window: win, location: win.location, localStorage: win.localStorage, HTMLElement: win.HTMLElement, Node: win.Node, Event: win.Event, KeyboardEvent: win.KeyboardEvent }))
    Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: v });
  panel = await import("../src/admin-signin/panel/index.js");
  adminPanel = await import("../src/admin/panel/index.js");
});

const settle = async (n = 40) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0));
};
const text = (el: Element | null | undefined) => el?.textContent ?? "";
const byText = (root: Element, words: string) => Array.from(root.querySelectorAll("button, a")).find((b) => text(b).trim() === words) as HTMLElement | undefined;
const strip = (el: Element) => (el as HTMLElement).style.getPropertyValue("--bk-strip");
/** "tag.class" of each child: the order of a step's parts. */
const parts = (el: Element) => [...el.children].map((c) => `${c.tagName.toLowerCase()}.${c.getAttribute("class") ?? ""}`);
const area = (view: Element) => view.querySelector(".n133s-area")!;

/** A page of the game: its cookies, and a fetch that runs the real routes. `signAs`: the wallet signs right after the start, as `signAs` (no 2-second wait). */
function page(o: { nanchat?: boolean; panelNanchat?: boolean; signAs?: Account | null } = {}) {
  const g = makeGame("memory", { admin: { nanchat: o.nanchat === true } });
  // The page's clock is the real one: the panel compares a request's end with Date.now().
  g.clock.now = Date.now();
  const jar = new Map<string, string>();
  const calls: string[] = [];
  const send = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), ORIGIN);
    calls.push(url.pathname);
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
    if (url.pathname.endsWith("/start") && res.ok && o.signAs !== null) {
      const body = await res.clone().json();
      await g.answer(body.way, body, o.signAs ?? OWNER);
    }
    return res;
  }) as typeof fetch;
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  return { g, jar, calls, send, root, nanchat: o.panelNanchat ?? o.nanchat };
}

test("in mountAdmin: the gate draws the design's sign-in (the wallet tiles, Berry first, no NanChat; the foot line) as block keys, off the player's sheet; a wallet signs and the admin opens", async () => {
  const p = page();
  const mounted = adminPanel.mountAdmin(p.root, { looks: LOOKS, fetch: p.send, signIn: panel.adminSignIn({ fetch: p.send, touch: false }), signOut: panel.adminSignOut({ fetch: p.send }) });
  await mounted.ready;
  await settle();
  const view = p.root.querySelector("#n133-gate .gate-signin > .n133-admin-signin")!;
  assert.ok(view, "the gate's .gate-signin holds the admin's sign-in");
  // The player's sheet (admin-signin/style.css) and a game's own .n133-signin rules must not reach the gate's block keys.
  assert.equal(view.className, "n133s-view n133-admin-signin");
  assert.equal(p.root.querySelector(".n133-signin"), null);
  // gate.html's order: the step, the person check, the status line, the foot line.
  assert.deepEqual(parts(view), ["div.n133s-area", "div.n133s-check", "p.n133s-status", "p.nt-note"]);
  assert.equal(view.querySelector(".n133s-status")!.getAttribute("role"), "status");
  assert.equal(text(view.lastElementChild), "No password and no payment: your wallet signs a short message. Sign only what you started here.");
  assert.equal(panel.ADMIN_SIGNIN_INTRO, text(view.lastElementChild));
  // No passkeys on this game: no passkey key and no "or a wallet": the wallets alone.
  assert.deepEqual(parts(area(view)), ["div.adm-wallets n133s-tiles"]);
  assert.equal(view.querySelector('[data-way="passkey"]'), null);
  const tiles = Array.from(view.querySelectorAll<HTMLElement>(".n133s-tile"));
  assert.deepEqual(tiles.map((t) => t.getAttribute("data-way")), ["berry", "nautilus"]);
  assert.equal(view.querySelector(".n133s-tiles")!.getAttribute("data-count"), "2");
  const [berry, nautilus] = tiles;
  assert.equal(berry.className, "bk bk--tile adm-wallet n133s-tile");
  assert.equal(berry.getAttribute("type"), "button");
  assert.deepEqual(parts(berry), ["span.bk-tag nt-tag--sun adm-mark", "b."]);
  assert.equal(berry.querySelector(".adm-mark")!.getAttribute("aria-hidden"), "true", "the letter is a picture: the name says it");
  assert.equal(text(berry), "BBerry Wallet");
  assert.equal(text(berry.querySelector("b")), "Berry Wallet");
  assert.equal(nautilus.querySelector(".adm-mark")!.className, "bk-tag nt-tag--info adm-mark");
  assert.equal(text(nautilus.querySelector("b")), "Nautilus");
  // Inside mountAdmin the admin's painter draws each key's strip, named by its words.
  assert.equal(strip(berry), stripOf("Berry Wallet"));
  assert.equal(strip(nautilus), stripOf("Nautilus"));
  assert.equal(p.root.querySelectorAll("#n133-gate .bk--main").length, 0, "no sun: nothing on this screen is the one main thing");

  berry.click();
  await settle();
  assert.deepEqual(p.calls.slice(0, 3), ["/api/admin/summary", "/api/admin-signin/start", "/api/admin-signin/check"]);
  assert.ok(p.jar.has("admin"), "the admin cookie is set");
  await settle();
  assert.equal((p.root.querySelector("#n133-data") as HTMLElement).hidden, false, "the admin opened");
  assert.ok(p.calls.filter((c) => c === "/api/admin/summary").length >= 2);
  // Sign out: the admin login only.
  const out = Array.from(p.root.querySelectorAll("button")).find((b) => text(b).trim() === "Sign out") as HTMLElement;
  out.click();
  await settle();
  assert.ok(p.calls.includes("/api/admin-signin/signout"));
  assert.equal(p.jar.has("admin"), false);
  assert.ok(p.root.querySelector("#n133-gate .n133-admin-signin .n133s-tile"), "the gate shows the sign-in again, at the tiles");
  mounted.destroy();
});

test("a wallet's step on a computer: Back, the wallet's name, its QR code, one line and the swap key (Nautilus's code too); Back gives the tiles again with the focus on the first", async () => {
  const p = page({ signAs: null });
  const v = panel.adminSigninView({ fetch: p.send, touch: false });
  p.root.append(v.node);
  (v.node.querySelector('[data-way="berry"]') as HTMLElement).click();
  await settle();
  const step = area(v.node);
  assert.deepEqual(parts(step), ["div.adm-sumline", "div.n133s-qr", "p.", "div.nt-row adm-swap"]);
  assert.deepEqual(parts(step.firstElementChild!), ["button.bk bk--s", "h3.n133s-step"], "Back and the wallet's name on one line");
  const back = step.firstElementChild!.firstElementChild as HTMLButtonElement;
  assert.equal(text(back), "Back");
  assert.ok(back.querySelector("svg.icon-back"));
  assert.equal(text(step.querySelector(".adm-sumline > h3.n133s-step")), "Berry Wallet");
  assert.equal(step.querySelector(".adm-q"), null, "Berry Wallet's step has no \"?\"");
  assert.ok(step.querySelector(".n133s-qr svg"), "a QR code");
  assert.equal(step.querySelector(".n133s-qr svg")!.getAttribute("aria-label"), "QR code to sign in with Berry Wallet");
  assert.equal(text(step.querySelector(":scope > p")), "Scan this with Berry Wallet on your phone, then approve the sign-in.", "one line");
  assert.equal(byText(step, "Open on this device")!.className, "bk bk--s n133s-swap", "the swap key: a small block key, never a second sun");
  assert.equal(text(v.node.querySelector(".n133s-status")), "Waiting for Berry Wallet…");
  assert.doesNotMatch(text(v.node), /Only approve|On this computer/, "the foot line says what to sign; the step says one thing");
  assert.ok(text(v.node).includes("Sign only what you started here."), "the foot stays under every step");
  assert.equal(document.activeElement, back, "the focus goes to the step");
  // The swap key: the key that opens the wallet on this computer, for the SAME request (no second start), and the focus stays on the swap key.
  const starts = p.calls.filter((c) => c.endsWith("/start")).length;
  byText(step, "Open on this device")!.click();
  assert.ok(byText(v.node, "Open Berry Wallet"), "the key that opens the wallet");
  assert.equal(v.node.querySelector(".n133s-qr"), null);
  assert.equal(text(document.activeElement), "Show a QR code", "the swap key keeps the focus, with its new words");
  assert.equal(p.calls.filter((c) => c.endsWith("/start")).length, starts, "the same request");
  byText(v.node, "Back")!.click();
  assert.equal(text(v.node.querySelector(".n133s-status")), "", "Back at the tiles, nothing waits on the screen");
  assert.deepEqual(parts(area(v.node)), ["div.adm-wallets n133s-tiles"]);
  assert.equal(document.activeElement, v.node.querySelector('[data-way="berry"]'), "back at the tiles, the focus on the first");

  (v.node.querySelector('[data-way="nautilus"]') as HTMLElement).click();
  await settle();
  assert.ok(v.node.querySelector(".n133s-qr svg"), "Nautilus's QR code (its admin link is about 540 bytes: level L since 0.17.1)");
  assert.ok(text(v.node).includes("Scan this with Nautilus on your phone, then approve the sign-in."));
  const code = [...area(v.node).querySelectorAll("p")].find((x) => text(x).startsWith("Check that Nautilus shows the code "))!;
  assert.ok(code, "Nautilus's code to check");
  assert.match(text(code.querySelector("strong")), /\S/);
  assert.doesNotMatch(text(v.node), /qrModules|longer|more than a QR/);
  v.stop();
  // A game's qr hook that throws: the sheet's own words and the link, never the hook's message.
  const thrower = panel.adminSigninView({ fetch: p.send, touch: false, qr: () => { throw new Error("qrModules: the text is longer than this QR code holds"); } });
  p.root.append(thrower.node);
  (thrower.node.querySelector('[data-way="nautilus"]') as HTMLElement).click();
  await settle();
  assert.ok(byText(thrower.node, "open Nautilus on this computer"), "the link in place of the code");
  assert.doesNotMatch(text(thrower.node), /qrModules|longer|more than a QR/);
  thrower.stop();
});

test("a wallet's step on a phone: one sun that opens the wallet (Berry Wallet: and Another wallet), the line to come back, and the swap key to a QR code for a wallet on another device", async () => {
  const p = page({ signAs: null });
  const phone = panel.adminSigninView({ fetch: p.send, touch: true });
  p.root.append(phone.node);
  (phone.node.querySelector('[data-way="berry"]') as HTMLElement).click();
  await settle();
  const open = byText(phone.node, "Open Berry Wallet") as HTMLAnchorElement;
  assert.equal(open.tagName, "A");
  assert.equal(open.className, "bk bk--main", "the sun: the one thing to do");
  assert.match(open.getAttribute("href") ?? "", /\S/);
  const other = byText(phone.node, "Another wallet") as HTMLAnchorElement;
  assert.equal(other.className, "bk");
  assert.equal(open.parentElement, other.parentElement);
  assert.equal(open.parentElement!.className, "nt-row");
  assert.equal(phone.node.querySelectorAll(".bk--main").length, 1);
  assert.equal(phone.node.querySelector(".n133s-qr"), null, "no QR code on a phone");
  assert.ok(text(phone.node).includes("Approve the sign-in in your wallet, then come back to this page."));
  // A tablet whose wallet is on a phone: "Show a QR code" gives the code of the same request, and Back starts at the key again.
  byText(phone.node, "Show a QR code")!.click();
  assert.ok(phone.node.querySelector(".n133s-qr svg"), "the QR code on a touch screen");
  assert.equal(byText(phone.node, "Open Berry Wallet"), undefined);
  assert.ok(text(phone.node).includes("Scan this with Berry Wallet on another device, then approve the sign-in."));
  assert.equal(text(phone.node.querySelector(".n133s-status")), "Waiting for Berry Wallet…");
  byText(phone.node, "Back")!.click();
  const checks = () => p.calls.filter((c) => c.endsWith("/check")).length;
  const checked = checks();
  (phone.node.querySelector('[data-way="berry"]') as HTMLElement).click();
  await settle();
  assert.equal(phone.node.querySelector(".n133s-qr"), null, "a step opened again starts at the device's own side");
  assert.equal(p.calls.filter((c) => c.endsWith("/start")).length, 1, "the same request");
  assert.equal(checks(), checked + 1, "and the page asks the game again: Back stopped the checks (before 0.26.0 the step then waited for ever)");
  byText(phone.node, "Back")!.click();
  (phone.node.querySelector('[data-way="nautilus"]') as HTMLElement).click();
  await settle();
  const nautilus = byText(phone.node, "Open Nautilus") as HTMLAnchorElement;
  assert.ok(nautilus?.getAttribute("href")?.startsWith("nanoauth:"));
  assert.equal(nautilus.className, "bk bk--main");
  assert.equal(nautilus.getAttribute("target"), null, "it opens the app, not a new tab");
  assert.ok(text(phone.node).includes("Check that Nautilus shows the code "));
  assert.ok(text(phone.node).includes("Approve the sign-in in Nautilus, then come back to this page."));
  phone.stop();
});

test("a wallet that signs: \"Signed in\" for the moment before the admin draws, and the hook hears the address", async () => {
  const p = page();
  const heard: string[] = [];
  const v = panel.adminSigninView({ fetch: p.send, touch: false, onSignedIn: (a) => heard.push(a) });
  p.root.append(v.node);
  (v.node.querySelector('[data-way="berry"]') as HTMLElement).click();
  await settle();
  assert.deepEqual(heard, [OWNER.address]);
  const done = area(v.node).querySelector("p.n133s-done")!;
  assert.equal(text(done), "Signed in");
  assert.ok(done.querySelector("svg.icon-check"));
  assert.equal(text(v.node.querySelector(".n133s-status")), "", "nothing else to say");
  v.stop();
});

test("NanChat ON (server and panel): three tiles, Berry Wallet first; its step's \"?\" says that its text cannot say ADMIN; it signs in", async () => {
  const p = page({ nanchat: true });
  let done = 0;
  const signIn = panel.adminSignIn({ fetch: p.send, touch: true, nanchat: true });
  signIn(p.root, () => done++);
  const tiles = Array.from(p.root.querySelectorAll(".n133s-tile"));
  assert.deepEqual(tiles.map((t) => t.getAttribute("data-way")), ["berry", "nautilus", "nanchat"]);
  assert.equal(p.root.querySelector(".n133s-tiles")!.getAttribute("data-count"), "3");
  assert.equal(text(tiles[2].querySelector(".adm-mark")), "NC");
  (p.root.querySelector('[data-way="nanchat"]') as HTMLElement).click();
  await settle();
  assert.equal(done, 1, JSON.stringify(text(p.root)));
  assert.ok(p.jar.has("admin"));
  // While it waits: the warning sits behind the "?" beside NanChat's name (the decision record: signin-nanchat-note MOVED to a tip).
  const q = page({ nanchat: true, signAs: null });
  const v = panel.adminSigninView({ fetch: q.send, touch: false, nanchat: true });
  q.root.append(v.node);
  (v.node.querySelector('[data-way="nanchat"]') as HTMLElement).click();
  await settle();
  const head = area(v.node).querySelector(".adm-sumline")!;
  assert.deepEqual(parts(head), ["button.bk bk--s", "h3.n133s-step", "button.adm-q", "p.adm-tip"]);
  const ask = head.querySelector("button.adm-q") as HTMLButtonElement;
  const note = head.querySelector("p.adm-tip")!;
  assert.equal(ask.getAttribute("type"), "button");
  assert.equal(ask.getAttribute("aria-label"), "About NanChat's sign-in");
  assert.equal(ask.getAttribute("aria-controls"), note.id);
  assert.equal(text(note), panel.ADMIN_NANCHAT_NOTE);
  assert.equal(ask.getAttribute("aria-expanded"), "false");
  ask.click();
  assert.equal(ask.getAttribute("aria-expanded"), "true");
  ask.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }) as unknown as Event);
  assert.equal(ask.getAttribute("aria-expanded"), "false", "Escape closes it");
  assert.ok(text(v.node).includes("Scan this with your phone's camera, then approve the sign-in in NanChat."));
  v.stop();
  // On a phone NanChat opens in a new tab.
  const r = page({ nanchat: true, signAs: null });
  const phone = panel.adminSigninView({ fetch: r.send, touch: true, nanchat: true });
  r.root.append(phone.node);
  (phone.node.querySelector('[data-way="nanchat"]') as HTMLElement).click();
  await settle();
  const open = byText(phone.node, "Open NanChat") as HTMLAnchorElement;
  assert.equal(open.className, "bk bk--main");
  assert.equal(open.getAttribute("target"), "_blank");
  phone.stop();
});

test("NanChat off on the server: a panel that offers it shows the server's refusal and the tiles again", async () => {
  const p = page({ nanchat: false, panelNanchat: true, signAs: null });
  const v = panel.adminSigninView({ fetch: p.send, touch: true, nanchat: true });
  p.root.append(v.node);
  (v.node.querySelector('[data-way="nanchat"]') as HTMLElement).click();
  await settle();
  assert.equal(text(v.node.querySelector(".n133s-status")), NANCHAT_REFUSAL);
  assert.equal(v.node.querySelectorAll(".n133s-tile").length, 3);
  assert.ok([...v.node.querySelectorAll<HTMLButtonElement>(".n133s-tile")].every((b) => !b.disabled), "the tiles work again");
  v.stop();
});

test("another wallet than the game's: the panel says so and offers Try again (the sun) and Choose another wallet; no admin cookie", async () => {
  const p = page({ signAs: STRANGER });
  let done = 0;
  panel.adminSignIn({ fetch: p.send, touch: true })(p.root, () => done++);
  (p.root.querySelector('[data-way="berry"]') as HTMLElement).click();
  await settle();
  assert.equal(done, 0);
  assert.equal(text(p.root.querySelector(".n133s-status")), "That wallet is not this game's address. Choose the wallet that holds it.");
  const again = byText(p.root, "Try again")!;
  const other = byText(p.root, "Choose another wallet")!;
  assert.equal(again.className, "bk bk--main");
  assert.equal(other.className, "bk");
  assert.equal(again.parentElement!.className, "nt-row");
  assert.equal(p.jar.has("admin"), false);
  other.click();
  assert.ok(p.root.querySelector(".n133s-tiles"));
  assert.equal(document.activeElement, p.root.querySelector('[data-way="berry"]'));
});

test("a second call of the hook (the gate shows again) stops the first view's waiting", async () => {
  const p = page({ signAs: null });
  const signIn = panel.adminSignIn({ fetch: p.send, touch: true });
  const first = document.createElement("div");
  signIn(first, () => undefined);
  (first.querySelector('[data-way="berry"]') as HTMLElement).click();
  await settle();
  const checks = p.calls.filter((c) => c.endsWith("/check")).length;
  signIn(document.createElement("div"), () => undefined);
  await new Promise((r) => setTimeout(r, 2200));
  assert.equal(p.calls.filter((c) => c.endsWith("/check")).length, checks, "the first view stopped asking");
});

// The address's words (since 0.28.0): the page starts a sign-in by itself only once, only from Nanoterra's Admin key, and only while the game offers it. A
// second start by itself would be a loop between two sites, or a sign-in right after "Sign out".
test("#from=nanoterra starts Continue with Nanoterra once, with the address clean first; a fault, a game that has it off, a sign-out and an owner who is signed in start nothing", async () => {
  const went: string[] = [];
  const real = globalThis.location;
  const at = (hash: string) => win.history.replaceState(null, "", `/admin${hash}`);
  Object.defineProperty(globalThis, "location", { configurable: true, value: { get hash() { return win.location.hash; }, get pathname() { return win.location.pathname; }, get search() { return win.location.search; }, assign: (u: string) => went.push(`assign ${u}`), replace: (u: string) => went.push(`replace ${u}`) } });
  Object.defineProperty(globalThis, "history", { configurable: true, value: win.history });
  try {
    const open = async (hash: string, on: boolean, o: { jar?: Map<string, string> } = {}) => {
      at(hash);
      went.length = 0;
      const p = page();
      for (const [k, v] of o.jar ?? []) p.jar.set(k, v);
      const starts: { body: unknown; hash: string }[] = [];
      const send = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
        if (!String(input).endsWith("/api/admin-signin/nanoterra")) return p.send(input, init);
        starts.push({ body: JSON.parse(String(init.body)), hash: win.location.hash });
        return new Response(JSON.stringify({ url: "https://nanoterra.test/authorize" }), { headers: { "Content-Type": "application/json" } });
      }) as typeof fetch;
      const mounted = adminPanel.mountAdmin(p.root, { looks: LOOKS, fetch: send, signIn: panel.adminSignIn({ fetch: send, touch: false, nanoterra: Promise.resolve(on) }), signOut: panel.adminSignOut({ fetch: send }) });
      await mounted.ready;
      await settle();
      return { ...p, mounted, starts, status: () => text(p.root.querySelector(".n133s-status")) };
    };
    const sent = await open("#from=nanoterra", true);
    assert.deepEqual(sent.starts, [{ body: {}, hash: "" }], "one start, and the address was clean before it");
    assert.deepEqual(went, ["replace https://nanoterra.test/authorize"]);
    await sent.mounted.reload();
    await settle();
    assert.equal(sent.starts.length, 1, "the gate again: no second start");
    for (const [hash, on] of [["#from=nanoterra", false], ["#nanoterra=not_owner", true], ["#nanoterra=from", true], ["#from=nanoterra&x", true], ["#from=elsewhere", true], ["", true]] as const) {
      const p = await open(hash, on);
      assert.deepEqual([p.starts.length, went.length], [0, 0], hash);
    }
    // Signed in already: the admin opens and the word is gone, so the gate after "Sign out" starts nothing.
    const first = await open("", true);
    (first.root.querySelector('[data-way="berry"]') as HTMLElement).click();
    await settle();
    at("#from=nanoterra");
    await first.mounted.reload();
    assert.equal(win.location.hash, "");
    byText(first.root, "Sign out")!.click();
    await settle();
    assert.ok(first.root.querySelector("#n133-gate .n133s-tile"), "the gate");
    assert.equal(first.starts.length, 0);
  } finally {
    Object.defineProperty(globalThis, "location", { configurable: true, value: real });
    at("");
  }
});
