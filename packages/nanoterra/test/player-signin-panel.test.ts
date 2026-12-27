// The player's sign-in sheet in a fake DOM (happy-dom), against the REAL handler and the memory store: the first screen's one wallet key (a request made
// when the screen shows, checked only after the press, finished after a reload), the passkey path end to end with a stand-in device (its PRF answer is a
// fixed vector, so the address is known), the spare key, the "no PRF" fault, the other wallets, and the sheet's open/close.
import assert from "node:assert/strict";
import test, { afterEach, before, beforeEach } from "node:test";
import { Window } from "happy-dom";
import { nanoSigninMessage, type NanoSigninRequest } from "@nano133/signin";
import { createMemoryPlayerSignin, createPlayerSignin, type PasskeyScheme, type PlayerSignin } from "../src/player-signin/index.js";
import { account, sha256, signBytes } from "./player-signin-keys.js";

const ORIGIN = "https://game.example";
const SAMPLE: PasskeyScheme = { input: "game.example player v1", salt: "game.example", info: "game.example player seed v1", versionByte: 1 };
const PRF = Uint8Array.from({ length: 32 }, (_, i) => i + 1);

let panel: typeof import("../src/player-signin/panel/index.js");
let schemeVector: typeof import("../src/player-signin/index.js").schemeVector;
let win: Window;
let signin: PlayerSignin;
let jar = new Map<string, string>();
/** The page's calls, in order: "start", "check", "passkey". */
let calls: string[] = [];
/** The views and sheets of a test: all stopped after it (a shown first screen holds a timer). */
const made: { stop?(): void; destroy?(): void }[] = [];

/** The page's fetch: the real handler, with the game's Origin and this browser's cookies. */
const fakeFetch = (async (input: string, init: RequestInit = {}) => {
  calls.push(input.replace("/api/signin/", ""));
  const headers = new Headers(init.headers);
  headers.set("Origin", ORIGIN);
  if (jar.size) headers.set("Cookie", [...jar].map(([k, v]) => `${k}=${v}`).join("; "));
  const res = (await signin.handle(new Request(`${ORIGIN}${input}`, { ...init, headers }))) ?? new Response("{}", { status: 404 });
  for (const line of res.headers.getSetCookie()) {
    const [pair] = line.split(";");
    const i = pair.indexOf("=");
    jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
  return res;
}) as unknown as typeof fetch;

/** `flags`: the flags byte of the authenticator data at a use (0x08 "may be backed up", 0x10 "is backed up now"); none: the device does not say. */
type Device = { prf: "yes" | "no"; created: string[]; gets: number; answer: Uint8Array | null; flags?: number };
let device: Device;

/** A stand-in for the device's passkeys: it makes one, and at each use answers the PRF with `device.answer`. */
function installDevice() {
  const rawId = new Uint8Array(16).fill(7).buffer;
  const cred = (results?: unknown) => ({
    rawId,
    response: {
      userHandle: Uint8Array.from([SAMPLE.versionByte, ...new Uint8Array(31).fill(9)]).buffer,
      ...(device.flags === undefined ? {} : { authenticatorData: Uint8Array.from({ length: 37 }, (_, i) => (i === 32 ? device.flags! : 0)).buffer }),
    },
    getClientExtensionResults: () => ({ prf: results === undefined ? { enabled: true } : { results: { first: results } } }),
  });
  Object.assign(win, {
    PublicKeyCredential: class {
      static async getClientCapabilities() {
        return { "extension:prf": device.prf === "yes" };
      }
    },
  });
  Object.defineProperty(globalThis.navigator, "credentials", {
    configurable: true,
    value: {
      async create(o: { publicKey: { user: { name: string } } }) {
        device.created.push(o.publicKey.user.name);
        return cred();
      },
      async get() {
        device.gets += 1;
        return cred(device.answer ? device.answer.slice().buffer : undefined);
      },
    },
  });
}

before(async () => {
  win = new Window({ url: ORIGIN });
  for (const [k, v] of Object.entries({ document: win.document, window: win, location: win.location, localStorage: win.localStorage, HTMLElement: win.HTMLElement, Node: win.Node, Event: win.Event, KeyboardEvent: win.KeyboardEvent }))
    Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: v });
  panel = await import("../src/player-signin/panel/index.js");
  ({ schemeVector } = await import("../src/player-signin/index.js"));
});

beforeEach(() => {
  // No limit here: its own tests are the handler's, and the default limiter is one for the whole process.
  signin = createPlayerSignin({ store: createMemoryPlayerSignin(), limit: () => true });
  jar = new Map();
  calls = [];
  win.localStorage.clear();
  device = { prf: "yes", created: [], gets: 0, answer: PRF };
  installDevice();
  document.body.replaceChildren();
});

afterEach(() => {
  for (const m of made.splice(0)) (m.destroy ?? m.stop)!.call(m);
});

const settle = async (n = 20) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0));
};
const click = (el: Element | null | undefined) => {
  assert.ok(el, "the key is there");
  // A phone opens the wallet and stays on the page; the fake DOM would leave for the link's address.
  if (el.tagName === "A") el.addEventListener("click", (e) => e.preventDefault(), { once: true });
  (el as HTMLElement).click();
};
const byText = (root: Element, text: string) => Array.from(root.querySelectorAll("button, a")).find((b) => b.textContent?.trim() === text);
const view = (extra: Partial<import("../src/player-signin/panel/index.js").PlayerSigninViewOptions> = {}) => {
  const signed: unknown[] = [];
  const v = panel.signInView({ name: "Game Example", scheme: SAMPLE, fetch: fakeFetch, onSignedIn: (p) => signed.push(p), ...extra });
  document.body.append(v.node);
  made.push(v);
  return { v, signed };
};
type View = ReturnType<typeof view>["v"];
/** A view as a sheet shows it: the first screen's request is made. */
const shown = async (extra: Parameters<typeof view>[0] = {}) => {
  const out = view(extra);
  out.v.reset();
  await settle(30);
  return out;
};
const other = (v: View) => click(byText(v.node, "Other ways"));
const mainKey = (v: View) => v.node.querySelector(".n133s-main") as HTMLAnchorElement;
const sessionOf = () => signin.player(new Request(`${ORIGIN}/api/me`, { headers: { Cookie: [...jar].map(([k, x]) => `${k}=${x}`).join("; ") } }));
/** Berry Wallet on a phone: reads the request of a `berrypay:` link and signs it. No cookie and no Origin, as the app sends none. */
const approve = async (link: string, who = account("berry player")) => {
  const uri = new URL(link).searchParams.get("request_uri")!;
  const read = (await (await signin.handle(new Request(uri)))!.json()) as NanoSigninRequest;
  const message = nanoSigninMessage(read, who.address);
  const body = { protocol: "nano-signin-v1", requestId: read.requestId, address: who.address, signatureType: "nano-ed25519-blake2b-sha256", message, signature: signBytes(who.privateKey, sha256(message)) };
  const res = (await signin.handle(new Request(uri, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })))!;
  assert.equal(res.status, 204, "the wallet's answer is taken");
  return who;
};

test("the first screen: one key that is the link of a request made when the screen shows; no check before the press; the signed request signs in", async () => {
  const { v, signed } = await shown({ touch: true });
  assert.deepEqual(calls, ["start"]);
  const key = mainKey(v);
  assert.equal(key.textContent, "BSign in with Berry Wallet");
  assert.match(key.getAttribute("href")!, /^berrypay:\/\/signin\?request_uri=https%3A%2F%2Fgame\.example%2Fapi%2Fsignin%2Fnano%2F[0-9a-f]{32}$/);
  assert.equal(v.node.querySelector(".n133s-pk"), null, "the passkey is under Other ways");
  click(key);
  assert.equal(mainKey(v), key, "the pressed link stays in the page, so the browser follows it");
  assert.equal(key.textContent, "Waiting for Berry Wallet…");
  await settle(30);
  assert.deepEqual(calls, ["start", "check"]);
  const who = await approve(key.getAttribute("href")!);
  await new Promise((r) => setTimeout(r, 2100));
  await settle(30);
  assert.deepEqual(signed, [{ address: who.address, via: "wallet" }]);
  assert.equal(await sessionOf(), who.address);
});

test("a young request is kept over a close; another wallet's request takes its cookie, so the first screen makes a new one", async () => {
  const { v } = await shown({ touch: true });
  const first = mainKey(v).getAttribute("href");
  v.stop();
  v.reset();
  await settle(30);
  assert.equal(mainKey(v).getAttribute("href"), first);
  assert.deepEqual(calls, ["start"], "one request for two looks at the screen");
  other(v);
  assert.equal(v.node.querySelector('[data-way="nanchat"]'), null, "no NanChat tile for a game that names no wallet app");
  click(v.node.querySelector('[data-way="nautilus"]'));
  await settle(30);
  click(v.node.querySelector(".n133s-back"));
  click(v.node.querySelector(".n133s-back"));
  await settle(30);
  assert.notEqual(mainKey(v).getAttribute("href"), first, "the first request's cookie is gone: its link is not offered");
  assert.equal(calls.filter((c) => c === "start").length, 3);
});

test("Another wallet: Berry Wallet's request as a nano: link, and it signs in", async () => {
  const { v, signed } = await shown({ touch: true });
  other(v);
  click(byText(v.node, "Another wallet"));
  await settle(30);
  const open = byText(v.node, "Open a wallet") as HTMLAnchorElement;
  assert.match(open.getAttribute("href")!, /^nano:\/\/signin\?request_uri=/);
  assert.equal(calls.filter((c) => c === "start").length, 1, "the same request");
  const who = await approve(open.getAttribute("href")!);
  await new Promise((r) => setTimeout(r, 2100));
  await settle(30);
  assert.deepEqual(signed, [{ address: who.address, via: "wallet" }]);
});

test("a reload during the wallet visit: the next page finishes the request that was opened, one time only", async () => {
  const before = await shown({ touch: true });
  click(mainKey(before.v));
  const link = mainKey(before.v).getAttribute("href")!;
  await settle(30); // the first check: nothing yet
  before.v.stop(); // the phone dropped the page
  const who = await approve(link);
  const after = view();
  assert.deepEqual(await after.v.resume(), { address: who.address, via: "wallet" });
  assert.equal(await sessionOf(), who.address);
  const later = view();
  calls = [];
  assert.equal(await later.v.resume(), null);
  assert.deepEqual(calls, [], "nothing waits any more");
});

test("a request that was only shown is not remembered: a reload finishes nothing", async () => {
  await shown({ touch: true });
  calls = [];
  assert.equal(await view().v.resume(), null);
  assert.deepEqual(calls, []);
});

test("no PRF: the passkey goes last, 'Not on this browser'; its press says so in plain words and offers the wallet apps", async () => {
  device.prf = "no";
  const { v } = view();
  await settle();
  other(v);
  const pk = v.node.querySelector(".n133s-pk")!;
  assert.match(pk.textContent!, /Not on this browser/);
  assert.ok(v.node.querySelector(".n133s-tile")!.compareDocumentPosition(pk) & 4, "the wallets come first");
  click(pk);
  await settle();
  assert.equal(v.node.querySelector(".n133s-step")?.textContent, "Not on this device yet");
  assert.equal(v.node.querySelector(".n133s-fault")?.getAttribute("data-fault"), "no-prf");
  assert.equal(v.node.querySelectorAll(".n133s-tile").length, 2, "both wallet apps after a passkey's fault");
  assert.equal(device.gets + device.created.length, 0, "the device was never asked");
});

test("Use my passkey: the device's PRF answer becomes the scheme's address, and the real handler signs it in", async () => {
  const { v, signed } = view();
  await settle();
  other(v);
  click(v.node.querySelector(".n133s-pk"));
  click(byText(v.node, "Use my passkey"));
  await settle(60);
  const want = await schemeVector(SAMPLE, Buffer.from(PRF).toString("hex"));
  assert.deepEqual(signed, [{ address: want.address, via: "passkey" }]);
  assert.match(v.node.textContent!, /Signed in as nano_/);
  // The server keeps a session for that address; the browser kept no seed.
  assert.equal(await signin.player(new Request(`${ORIGIN}/api/me`, { headers: { Cookie: [...jar].map(([k, x]) => `${k}=${x}`).join("; ") } })), want.address);
  assert.doesNotMatch(JSON.stringify({ ...win.localStorage }), new RegExp(want.seed, "i"));
});

test("Make a passkey: made, then used; the spare key shows its code only at the press, then the player is signed in", async () => {
  const { v, signed } = view();
  await settle();
  other(v);
  click(v.node.querySelector(".n133s-pk"));
  // A browser that remembers no passkey may still have a synced one: "Use" leads, so that nobody makes a second account by the main key.
  assert.equal(byText(v.node, "Use my passkey")?.className.includes("n133s-primary"), true);
  assert.equal(byText(v.node, "Make a passkey")?.className.includes("n133s-primary"), false);
  assert.match(v.node.textContent!, /It starts a new account/);
  click(byText(v.node, "Make a passkey"));
  await settle(60);
  assert.match(device.created[0], /^Game Example · \d{1,2} [A-Z][a-z]{2} \d{4}$/);
  assert.equal(v.node.querySelector(".n133s-step")?.textContent, "Keep a spare key");
  const code = v.node.querySelector(".n133s-code")!;
  assert.equal(code.textContent, "", "no code before the press");
  click(byText(v.node, "Show my code"));
  const want = await schemeVector(SAMPLE, Buffer.from(PRF).toString("hex"));
  assert.equal(code.textContent!.replace(/\n/g, ""), want.seed);
  assert.equal(signed.length, 0, "not signed in before Continue");
  click(byText(v.node, "Continue"));
  await settle(60);
  assert.deepEqual(signed, [{ address: want.address, via: "passkey" }]);
  // Next visit: "Use my passkey" is the main key, and no spare key shows for an account opened before.
  const again = view();
  await settle();
  other(again.v);
  click(again.v.node.querySelector(".n133s-pk"));
  assert.equal(byText(again.v.node, "Use my passkey")?.className.includes("n133s-primary"), true);
  assert.doesNotMatch(again.v.node.textContent!, /It starts a new account/, "a browser with a passkey does not warn");
});

test("a passkey with no copy (a security key): the spare key cannot be skipped, Continue comes only with the code, and another browser asks once more", async () => {
  device.flags = 0x05;
  const { v, signed } = view();
  await settle();
  other(v);
  click(v.node.querySelector(".n133s-pk"));
  click(byText(v.node, "Make a passkey"));
  await settle(60);
  assert.equal(v.node.querySelector(".n133s-step")?.textContent, "Keep a spare key");
  assert.match(v.node.querySelector(".n133s-text")!.textContent!, /has no copy/);
  assert.equal(byText(v.node, "Later"), undefined, "no way past the code");
  assert.equal(byText(v.node, "Continue"), undefined);
  click(byText(v.node, "Show my code"));
  assert.equal(signed.length, 0);
  click(byText(v.node, "Continue"));
  await settle(60);
  assert.equal(signed.length, 1);
  // The same passkey in a browser that never signed in with it (no memo): the step shows at Use my passkey, with no Later.
  win.localStorage.clear();
  const elsewhere = view();
  await settle();
  other(elsewhere.v);
  click(elsewhere.v.node.querySelector(".n133s-pk"));
  click(byText(elsewhere.v.node, "Use my passkey"));
  await settle(60);
  assert.equal(elsewhere.v.node.querySelector(".n133s-step")?.textContent, "Keep a spare key");
  assert.equal(byText(elsewhere.v.node, "Later"), undefined);
  assert.equal(elsewhere.signed.length, 0);
  // ...and a passkey WITH a copy that this browser never saw signs in with no step, as before.
  win.localStorage.clear();
  device.flags = 0x1d;
  const synced = view();
  await settle();
  other(synced.v);
  click(synced.v.node.querySelector(".n133s-pk"));
  click(byText(synced.v.node, "Use my passkey"));
  await settle(60);
  assert.equal(synced.signed.length, 1);
});

test("a passkey that gives no PRF answer at use: the plain 'no PRF' words, and no sign-in", async () => {
  device.answer = null;
  const { v, signed } = view();
  await settle();
  other(v);
  click(v.node.querySelector(".n133s-pk"));
  click(byText(v.node, "Use my passkey"));
  await settle(40);
  assert.equal(v.node.querySelector(".n133s-fault")?.getAttribute("data-fault"), "no-prf");
  assert.equal(signed.length, 0);
});

test("the first screen with a mouse is the QR code of Berry's link; Nautilus under Other ways keeps its code and its link", async () => {
  const drawn: string[] = [];
  const qr = (text: string) => (drawn.push(text), document.createElement("canvas"));
  const { v } = await shown({ touch: false, qr });
  assert.match(drawn.at(-1)!, /^berrypay:\/\/signin\?request_uri=/);
  assert.deepEqual(calls, ["start", "check"], "a code that shows is checked");
  v.stop();

  const touch = view({ touch: true });
  await settle();
  other(touch.v);
  click(touch.v.node.querySelector('[data-way="nautilus"]'));
  await settle(30);
  const open = byText(touch.v.node, "Open Nautilus") as HTMLAnchorElement;
  assert.match(open.getAttribute("href")!, /^nanoauth:/);
  assert.match(touch.v.node.textContent!, /Check that Nautilus shows this code: [A-Z2-9]{4}-[A-Z2-9]{4}/);
  assert.equal(byText(touch.v.node, "Show a QR code"), undefined, "no qr hook: a touch screen offers no QR code");
  touch.v.stop();

  // A tablet whose wallet is on a phone: "QR code" draws the same request's link.
  const tablet = await shown({ touch: true, qr });
  const link = mainKey(tablet.v).getAttribute("href");
  click(tablet.v.node.querySelector(".n133s-qrkey"));
  await settle(30);
  assert.equal(drawn.at(-1), link);
  assert.match(tablet.v.node.textContent!, /Scan with Berry Wallet.*Scan only if you opened this page\./);
  click(tablet.v.node.querySelector(".n133s-back"));
  assert.equal(mainKey(tablet.v).getAttribute("href"), link);
});

test("a wallet on a computer: Nautilus's sign-in link (about 480 bytes) is a QR code that jsQR reads back; a qr hook that throws gives the sheet's own words, never its message", async () => {
  const { qrModules, qrSvg } = await import("../src/shop/panel/qr.js");
  const { default: jsQR } = await import("jsqr");
  // A game that still names NanChat, on the server and on the panel: it gets the other two, and no NanChat choice.
  signin = createPlayerSignin({ store: createMemoryPlayerSignin(), limit: () => true, ways: ["berry", "nanchat", "nautilus"] });
  for (const way of ["berry", "nautilus"] as const) {
    const links: string[] = [];
    const { v } = await shown({ ways: ["berry", "nanchat", "nautilus"], touch: false, qr: (text) => (links.push(text), qrSvg(text, "QR") as unknown as HTMLElement) });
    if (way !== "berry") {
      links.length = 0;
      other(v);
      assert.equal(v.node.querySelector('[data-way="nanchat"]'), null, "no NanChat tile, also for a game that names it");
      click(v.node.querySelector(`[data-way="${way}"]`));
      await settle(30);
    }
    const svg = v.node.querySelector(".n133s-qr svg");
    assert.ok(svg, `${way}: a QR code`);
    assert.doesNotMatch(v.node.textContent!, /qrModules|longer than|more than a QR/, `${way}: no encoder text`);
    // The SVG's path, read back as modules (one "M x y h1v1h-1z" a dark module, a quiet zone of 4), drawn 3 px a module and decoded.
    const n = Number(svg.getAttribute("viewBox")!.split(" ")[2]);
    assert.equal((svg as SVGElement).style.getPropertyValue("--n133-qr-modules"), String(n), "the module count for the sheet's whole-pixel size");
    // The quiet zone (review of 2026-11-15, F2): 4 light modules on each side, so the first dark module (the top-left finder's corner) is at (4, 4).
    assert.equal(n, qrModules(links[0]).length + 8, `${way}: the code and a quiet zone of 4 modules on each side`);
    assert.ok(svg.querySelector("path")!.getAttribute("d")!.startsWith("M4 4h1v1h-1z"), `${way}: the first dark module is at (4, 4)`);
    const px = 3;
    const rgba = new Uint8ClampedArray(n * px * n * px * 4).fill(255);
    for (const [, x, y] of svg.querySelector("path")!.getAttribute("d")!.matchAll(/M(\d+) (\d+)h1v1h-1z/g))
      for (let dy = 0; dy < px; dy++) for (let dx = 0; dx < px; dx++) rgba.fill(0, ((Number(y) * px + dy) * n * px + Number(x) * px + dx) * 4, ((Number(y) * px + dy) * n * px + Number(x) * px + dx) * 4 + 3);
    const read = jsQR(rgba, n * px, n * px);
    assert.equal(read?.data, links[0], `${way}: jsQR reads the link (${new TextEncoder().encode(links[0]).length} bytes)`);
    if (way === "nautilus") assert.ok(links[0].length > 213, "Nautilus's link is longer than the 0.17.0 code held");
    v.stop();
  }
  // A game's qr hook that throws (an old encoder, a text too long for any code): the sheet's own words for a phone, the steps go on.
  const { v } = view({ touch: false, qr: () => { throw new Error("qrModules: the text is longer than this QR code holds (213 bytes)"); } });
  await settle();
  other(v);
  click(v.node.querySelector('[data-way="nautilus"]'));
  await settle(30);
  assert.equal(v.node.querySelector(".n133s-step")?.textContent, "Nautilus");
  assert.ok(v.node.querySelector(".n133s-qr-none"), "the words in place of the code");
  assert.match(v.node.textContent!, /Open this page on your phone to use Nautilus\./);
  assert.match(v.node.textContent!, /Check that Nautilus shows this code/);
  assert.doesNotMatch(v.node.textContent!, /qrModules|213 bytes/);
  assert.match(v.node.querySelector(".n133s-status")!.textContent!, /Waiting for Nautilus/);
  v.stop();
});

test("the sheet: open() resolves with the player after a sign-in, null after Escape; it is a modal dialog", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const sheet = panel.mountPlayerSignin(host, { name: "Game Example", scheme: SAMPLE, fetch: fakeFetch, closeAfterMs: 0 });
  made.push(sheet);
  const dialog = host.querySelector("[role=dialog]")!;
  assert.equal(dialog.getAttribute("aria-modal"), "true");
  assert.equal(sheet.isOpen, false);
  const first = sheet.open();
  assert.equal(sheet.isOpen, true);
  host.querySelector(".n133s-sheet")!.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }) as unknown as Event);
  assert.equal(await first, null);
  assert.equal(sheet.isOpen, false);

  const second = sheet.open();
  await settle();
  click(byText(host, "Other ways"));
  click(host.querySelector(".n133s-pk"));
  click(byText(host, "Use my passkey"));
  const player = await second;
  assert.equal(player?.via, "passkey");
  await settle();
  assert.equal(sheet.isOpen, false, "it closed after the sign-in");
  sheet.destroy();
  assert.equal(host.children.length, 0);
});

test("hostFits: the passkey's id on its own host and subdomains only, never an IP address", () => {
  assert.equal(panel.hostFits("game.example", "game.example"), true);
  assert.equal(panel.hostFits("www.game.example", "game.example"), true);
  assert.equal(panel.hostFits("evilgame.example", "game.example"), false);
  assert.equal(panel.hostFits("127.0.0.1", "127.0.0.1"), false);
  assert.equal(panel.faultWords("wrong-host", "game.example").text, "Passkeys for this game work only on game.example.");
});

test("previewHost: no passkey by default on *.workers.dev, where a passkey would be lost at the move to the game's own domain", () => {
  assert.equal(panel.previewHost("my-game.me.workers.dev"), true);
  assert.equal(panel.previewHost("MY-GAME.workers.dev."), true);
  assert.equal(panel.previewHost("game.example"), false);
  assert.equal(panel.previewHost("notworkers.dev"), false);
  for (const [passkey, shown] of [[undefined, false], [true, true]] as const) {
    const screen = panel.signInView({ name: "My Game", scheme: SAMPLE, rpId: "my-game.me.workers.dev", passkey, fetch: fakeFetch });
    click(byText(screen.node, "Other ways"));
    assert.equal(screen.node.querySelector(".n133s-pk") !== null, shown, `passkey ${passkey}`);
    screen.stop();
  }
});

test("a reload before the wallet has signed: the next sheet offers the same request, and its approval signs in", async () => {
  const gone = await shown({ touch: true });
  click(mainKey(gone.v));
  const link = mainKey(gone.v).getAttribute("href")!;
  await settle(30);
  gone.v.stop(); // the phone dropped the page
  calls = [];
  const { v, signed } = await shown({ touch: true });
  assert.equal(mainKey(v).getAttribute("href"), link);
  assert.equal(calls.includes("start"), false, "a new request would take the cookie of the one that waits");
  const who = await approve(link);
  await new Promise((r) => setTimeout(r, 2100));
  await settle(30);
  assert.deepEqual(signed, [{ address: who.address, via: "wallet" }]);
});

test("an answer that comes after the player moved on still signs in: the server made the session with it", async () => {
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  const slow = (async (input: string, init?: RequestInit) => {
    const res = await fakeFetch(input, init);
    if (input.endsWith("/check")) await held;
    return res;
  }) as typeof fetch;
  const { v, signed } = await shown({ touch: true, fetch: slow });
  const who = await approve(mainKey(v).getAttribute("href")!);
  click(mainKey(v));
  await settle(30);
  other(v);
  release();
  await settle(30);
  assert.deepEqual(signed, [{ address: who.address, via: "wallet" }]);
});

test("after a sign-in that a reload finished, the key makes a new request again (a sign-out needs no reload)", async () => {
  const gone = await shown({ touch: true });
  click(mainKey(gone.v));
  const link = mainKey(gone.v).getAttribute("href")!;
  await settle(30);
  gone.v.stop();
  await approve(link);
  const { v } = view({ touch: true });
  assert.ok(await v.resume());
  calls = [];
  v.reset();
  await settle(30);
  assert.deepEqual(calls, ["start"]);
  assert.notEqual(mainKey(v).getAttribute("href"), link);
});
