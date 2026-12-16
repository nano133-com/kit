// The ADMIN's sign-in in the browser (/admin), with Berry Wallet or Nautilus (and NanChat only when the game turned it on), and the owner's linked passkey.
// It draws into the admin's gate (mountAdmin's `signIn(into, done)`: the "Sign in" panel of ../../admin/panel/views/gate.ts) as the design's gate draws it
// (nano133-notes/kit-admin-facelift/final/gate.html): the main key "Use my passkey" (it opens the device's prompt at once) with its "?", the divider "or a
// wallet", the wallet tiles (Berry Wallet first), and the foot line. For the chosen wallet: one key that opens it (a touch screen) or a QR code to scan
// with it (a computer), with one line and Back; a small key swaps the two ("Show a QR code", "Open on this device": the wallet of a person at a tablet
// is often on their phone). The page asks the game every 2 seconds until the wallet has signed. It makes the ADMIN login (its own cookie, on the fixed
// route "/api/admin-signin"), so the game and /admin can have different people signed in at once.
//
// Plain DOM, no framework, no package. The tiles show letters, not logos: no wallet's licence clearly allows its logo. Every key is a Nanoterra block key
// (`bk`, styled by the admin's sheet, "@nano133/nanoterra/admin/style.css", under .n133-admin): its strip is drawn by the admin's painter (../../admin/panel/
// ui.ts installs it; this bundle carries no strip hash, so a view drawn outside mountAdmin has keys with no strip). The root has no .n133-signin: the
// player's sign-in sheet (admin-signin/style.css) and a game's own .n133-signin rules do not reach the gate. The n133s-* classes stay as hooks.
//
// With `passkeys: true` (and the game's frozen `scheme` and `name`), "Use my passkey" comes first: a passkey that the owner linked in Settings ("Passkeys",
// ./passkeys.ts) opens /admin. A passkey that is not linked is refused by the server, and the gate says so.
//
// With `nanoterra`, "Continue with Nanoterra" stands before the wallets too (since 0.27.0): the page goes to Nanoterra and comes back signed in, or to
// "#nanoterra=<fault>", which the gate says in words once.

import type { PasskeyScheme } from "@nano133/signin/passkey";
import { ApiError, createApi } from "../../admin/panel/api.js";
import { h } from "../../admin/panel/dom.js";
import { icon } from "../../admin/panel/icons.js";
import { checkScheme } from "../../player-signin/scheme-check.js";
import { qrSvg } from "../../shop/panel/qr.js";
import { ADMIN_SIGNIN_BASE, type AdminWay } from "../types.js";
import { passkeyAdminSignIn, passkeyFaultText } from "./passkeys.js";

export type AdminSigninViewOptions = {
  /** Where the sign-in's routes are. Default "/api/admin-signin" (ADMIN_SIGNIN_BASE). */
  base?: string;
  /**
   * Offer NanChat too (the server's `nanchat: true`). Default false. NanChat's text cannot name the ADMIN ("Login to <host>"), so the owner cannot tell an
   * admin sign-in from a game sign-in in it: it is off unless the game turns it on on the server and here.
   */
  nanchat?: boolean;
  /**
   * Offer the owner's linked passkeys (the server's `passkeys: true`): the main key "Use my passkey" before the wallets. Default false. Needs `scheme` and
   * `name`. Only a passkey that the owner linked in Settings while signed in with the wallet opens /admin.
   */
  passkeys?: boolean;
  /** The game's FROZEN passkey scheme: the same one the player sheet takes. Needed with `passkeys`. */
  scheme?: PasskeyScheme;
  /** The game's name (the device shows it with the passkey). Needed with `passkeys`. */
  name?: string;
  /** The passkeys' relying party id: the game's domain. Default: the page's host name. */
  rpId?: string;
  /**
   * Offer "Continue with Nanoterra" (the server's `nanoterra`), for a creator with no wallet app. Default false. Give what the server says
   * (`AdminSignin.nanoterra`), or a promise of it: the key shows when it is true.
   */
  nanoterra?: boolean | Promise<boolean>;
  /** The person check (Turnstile): fills `box` and gives its token, before a start. No hook: no check. */
  personCheck?: (box: HTMLElement) => Promise<string | null | undefined>;
  /** Draws a QR code of `text` (a wallet's link). Default: the package's own QR code; a link too long for it is shown as a link. */
  qr?: (text: string) => HTMLElement | SVGElement;
  /** A touch screen (first the key that opens the app) or not (first the QR code). The person can swap the two. Default: `(pointer: coarse)`. */
  touch?: boolean;
  /** The `fetch` to use (default: the page's). */
  fetch?: typeof fetch;
  /** The owner signed in (the address that signed). */
  onSignedIn?: (address: string) => void;
};

export type AdminSigninView = {
  node: HTMLElement;
  /** Ends the waiting (the gate closed). */
  stop(): void;
  /** Starts again at the tiles. */
  reset(): void;
};

type Start = { way: AdminWay; id: string; link: string; walletLink?: string; code?: string; expiresAt: number };

/** The wallets, in every list's order: Berry Wallet first. `tag`: the face of its letter mark (the sun, the sky, green). */
const WALLETS: { way: AdminWay; name: string; mark: string; tag: string }[] = [
  { way: "berry", name: "Berry Wallet", mark: "B", tag: "sun" },
  { way: "nautilus", name: "Nautilus", mark: "N", tag: "info" },
  { way: "nanchat", name: "NanChat", mark: "NC", tag: "ok" },
];
const nameOf = (way: AdminWay) => WALLETS.find((w) => w.way === way)!.name;

/** The gate's foot line, under every step: what a wallet signs, and the warning. */
export const ADMIN_SIGNIN_INTRO = "No password and no payment: your wallet signs a short message. Sign only what you started here.";
/** What NanChat's sign-in says, when it is on (the "?" of its step): its text cannot say "admin". */
export const ADMIN_NANCHAT_NOTE = "NanChat shows a plain sign-in to this game: its text cannot say ADMIN. Sign only a request that you started here, just now.";

/** What the gate says when the owner comes back from Nanoterra with no sign-in ("#nanoterra=<fault>"). */
const NANOTERRA_FAULTS: Record<string, string> = {
  not_owner: "Sign in at nanoterra.party as this game's creator, then try again.",
  by_link: "You signed in to Nanoterra with a wallet app. Sign in there with a passkey, or use your wallet here.",
  failed: "Nanoterra did not open the admin. Try again.",
};

let tips = 0;
/** The round "?" key and its note, the markup of the admin's tip (../../admin/panel/ui.ts, which this bundle cannot carry): the sheet shows the note while
 *  the key says aria-expanded="true". A press opens or closes it; Escape closes it. Like ui.ts's, it is marked data-not-bk: a round key, not a block key. */
function tip(about: string, words: string): Node[] {
  const id = `n133-signin-tip-${++tips}`;
  const set = (open: boolean): void => q.setAttribute("aria-expanded", String(open));
  const q: HTMLButtonElement = h(
    "button",
    { type: "button", class: "adm-q", "aria-expanded": "false", "aria-controls": id, "aria-label": `About ${about}`, "data-not-bk": true, onclick: () => set(q.getAttribute("aria-expanded") != "true"), onkeydown: (e) => (e as KeyboardEvent).key == "Escape" && set(false) },
    h("span", { "aria-hidden": "true" }, "?"),
  );
  return [q, h("p", { class: "adm-tip", id }, words)];
}

export function adminSigninView(options: AdminSigninViewOptions = {}): AdminSigninView {
  const base = options.base ?? ADMIN_SIGNIN_BASE;
  const api = createApi(base, options.fetch ?? ((...a) => fetch(...a)));
  const wallets = WALLETS.filter((w) => w.way !== "nanchat" || options.nanchat === true);
  const passkeysOn = options.passkeys === true;
  if (passkeysOn) {
    checkScheme(options.scheme as PasskeyScheme);
    if (typeof options.name !== "string" || !options.name.trim()) throw new Error("passkeys: true needs the game's name");
  }
  let prompt: AbortController | null = null;
  const touch = () => options.touch ?? (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** The request that is waiting. Back keeps it: the person may have approved it already. */
  let current: Start | null = null;
  /** The side of the wallet's step that the person asked for with the swap key, or null: the device's own (the key on a touch screen, the QR code on a
   *  computer). "Try again" keeps it; the tiles start at the device's own side again. */
  let side: "qr" | "key" | null = null;
  /** A check of the waiting request is under way: its answer starts the next one, so Back and the same wallet again must not start a second loop. */
  let checking = false;

  // An empty status line and an empty person check take no room (the gate's sheet); the status line stays in the page, so a screen reader hears it.
  const status = h("p", { class: "n133s-status", role: "status" });
  const check = h("div", { class: "n133s-check" });
  const area = h("div", { class: "n133s-area" });
  const node = h("div", { class: "n133s-view n133-admin-signin" }, area, check, status, h("p", { class: "nt-note" }, ADMIN_SIGNIN_INTRO));

  // The row and the line under it live as long as the view: the server's answer may show them while the tiles stand.
  const nanoterra = h(
    "div",
    { class: "adm-passrow" },
    h("button", { class: "bk adm-wide", type: "button", "data-way": "nanoterra", strip: "Continue with Nanoterra", onclick: () => void useNanoterra() }, "Continue with Nanoterra"),
    ...tip("Nanoterra", "For this game's creator on Nanoterra. You go there and come back signed in."),
  );
  const or = h("p", { class: "adm-or n133s-or" }, "or a wallet");
  const showNanoterra = (on: boolean) => {
    nanoterra.hidden = !on;
    or.hidden = !on && !passkeysOn;
  };
  showNanoterra(options.nanoterra === true);
  if (options.nanoterra) void Promise.resolve(options.nanoterra).then((on) => showNanoterra(on === true), () => {});

  const say = (text: string) => (status.textContent = text);
  /** A block key: the sun (one a screen), or a plain one. */
  const key = (text: string, onclick: () => void, main?: boolean) => h("button", { class: main ? "bk bk--main" : "bk", type: "button", strip: text, onclick }, text);
  const focusFirst = () => (area.querySelector<HTMLElement>("h3, button:not([disabled])") ?? area).focus?.({ preventScroll: true });
  const disable = () => area.querySelectorAll("button").forEach((b) => (b.disabled = true));
  /** Back to the first step, with the keyboard's focus on its first key. */
  const back = () => {
    showTiles();
    say("");
    focusFirst();
  };

  function stopWaiting() {
    if (timer) clearTimeout(timer);
    timer = undefined;
    prompt?.abort();
    prompt = null;
  }

  function showTiles() {
    stopWaiting();
    side = null;
    nanoterra.querySelectorAll("button").forEach((b) => (b.disabled = false));
    const tiles = wallets.map((w) =>
      h("button", { class: "bk bk--tile adm-wallet n133s-tile", type: "button", "data-way": w.way, strip: w.name, onclick: () => void choose(w.way) }, h("span", { class: `bk-tag nt-tag--${w.tag} adm-mark`, "aria-hidden": "true" }, w.mark), h("b", {}, w.name)),
    );
    area.replaceChildren(
      // The owner's linked passkey first, as the main key: a wallet makes the first admin login (and links a passkey in Settings), the passkey every one after.
      ...(passkeysOn
        ? [
            h(
              "div",
              { class: "adm-passrow" },
              h("button", { class: "bk bk--main adm-wide", type: "button", "data-way": "passkey", strip: "Use my passkey", onclick: () => void usePasskey() }, icon("key", 20), "Use my passkey"),
              ...tip("passkeys", "Your device asks for Face ID, Touch ID or its PIN. No passkey yet? Sign in with a wallet, then add one in Settings."),
            ),
          ]
        : []),
      ...(options.nanoterra ? [nanoterra] : []),
      ...(options.nanoterra || passkeysOn ? [or] : []),
      h("div", { class: "adm-wallets n133s-tiles", "data-count": String(tiles.length) }, ...tiles),
    );
  }

  /** "Signed in", for the moment before the admin draws. */
  function signedIn(address: string) {
    current = null;
    area.replaceChildren(h("p", { class: "n133s-done" }, icon("check", 22), "Signed in"));
    say("");
    options.onSignedIn?.(address);
  }

  // ---- the owner's linked passkey: the device's prompt at once ----

  async function usePasskey() {
    stopWaiting();
    current = null;
    disable();
    say("Waiting for your passkey…");
    prompt = new AbortController();
    try {
      const turnstile = options.personCheck ? await options.personCheck(check) : undefined;
      const r = await passkeyAdminSignIn({ scheme: options.scheme!, name: options.name!, rpId: options.rpId, base, fetch: options.fetch, turnstile, signal: prompt.signal });
      if (!stopped) signedIn(r.address);
    } catch (e) {
      if (stopped) return;
      back();
      say(e instanceof ApiError ? e.message : passkeyFaultText(e));
    }
  }

  // ---- the owner's Nanoterra account: the page goes there and comes back ----

  /** `sent`: the page starts it by itself, so it takes this page's place in the tab's history (Back must not land on a page that starts again). */
  async function useNanoterra(sent?: boolean) {
    stopWaiting();
    current = null;
    disable();
    say("Going to Nanoterra…");
    try {
      const turnstile = options.personCheck ? await options.personCheck(check) : undefined;
      const { url } = await api.post<{ url: string }>("/nanoterra", turnstile ? { turnstile } : {});
      if (!stopped) location[sent ? "replace" : "assign"](url);
    } catch (e) {
      if (stopped) return;
      back();
      say(e instanceof ApiError ? e.message : NANOTERRA_FAULTS.failed);
    }
  }

  // ---- a wallet ----

  async function choose(way: AdminWay) {
    if (current?.way === way && Date.now() < current.expiresAt) {
      // The request that waited through Back: its step again, and its checks again (Back stopped the timer between two checks).
      showWallet(current);
      if (!timer && !checking) void poll(current);
      return;
    }
    stopWaiting();
    current = null;
    disable();
    say("Starting…");
    try {
      const turnstile = options.personCheck ? await options.personCheck(check) : undefined;
      const s = await api.post<Start>("/start", { way, ...(turnstile ? { turnstile } : {}) });
      if (stopped) return;
      current = s;
      showWallet(s);
      void poll(s);
    } catch (e) {
      showTiles();
      say(e instanceof Error && e.message ? e.message : "Sign-in did not start. Try again.");
    }
  }

  function showWallet(s: Start) {
    const name = nameOf(s.way);
    area.replaceChildren(
      // Back and the wallet's name on one line; NanChat's warning sits behind the "?" after its name.
      h(
        "div",
        { class: "adm-sumline" },
        h("button", { class: "bk bk--s", type: "button", strip: "Back", onclick: back }, icon("back", 18), "Back"),
        h("h3", { class: "n133s-step", tabindex: "-1" }, name),
        ...(s.way === "nanchat" ? tip("NanChat's sign-in", ADMIN_NANCHAT_NOTE) : []),
      ),
      ...walletSteps(s, name),
    );
    say(`Waiting for ${name}…`);
    focusFirst();
  }

  /** A QR code of the link, or the link alone when the code cannot hold it (a game's own `qr` hook may hold less than Nautilus's link). */
  function qrOf(text: string, name: string): HTMLElement {
    try {
      const code = options.qr ? options.qr(text) : qrSvg(text, `QR code to sign in with ${name}`);
      code.setAttribute("aria-label", `QR code to sign in with ${name}`);
      return h("div", { class: "n133s-qr" }, code);
    } catch {
      return h("p", {}, `Open this page on your phone to sign in with ${name}, or `, h("a", { href: text }, `open ${name} on this ${touch() ? "device" : "computer"}`), ".");
    }
  }

  /**
   * What the person does with the wallet: one key that opens it on this device, or a QR code for a wallet on another device. A touch screen shows the
   * key first and a computer the QR code; the small key under the step swaps them, and the same request goes on.
   */
  function walletSteps(s: Start, name: string): Node[] {
    // NanChat opens in a new tab: a browser gives a target="_blank" link no opener (rel="noopener" is the default since 2021; this bundle has no room).
    const open = (href: string, newTab?: boolean, other?: boolean) => {
      const text = other ? "Another wallet" : `Open ${name}`;
      return h("a", { class: other ? "bk" : "bk bk--main", href, strip: text, target: newTab ? "_blank" : undefined }, text);
    };
    const onTouch = touch();
    const qrSide = side ? side === "qr" : !onTouch;
    const swapText = qrSide ? "Open on this device" : "Show a QR code";
    const swap = h("div", { class: "nt-row adm-swap" }, h("button", { class: "bk bk--s n133s-swap", type: "button", strip: swapText, onclick: () => swapSide(s, qrSide ? "key" : "qr") }, swapText));
    const code = s.way === "nautilus" ? [h("p", {}, "Check that Nautilus shows the code ", h("strong", {}, s.code ?? ""), ".")] : [];
    if (qrSide) {
      // The scanner is a phone's camera for NanChat's link, and the wallet's own scanner for the two others. At a touch screen the wallet is on another device.
      const how = s.way === "nanchat" ? "your phone's camera" : `${name} on ${onTouch ? "another device" : "your phone"}`;
      return [qrOf(s.link, name), h("p", {}, `Scan this with ${how}, then approve the sign-in${s.way === "nanchat" ? " in NanChat" : ""}.`), ...code, swap];
    }
    const comeBack = h("p", { class: "nt-note" }, `Approve the sign-in in ${s.way === "berry" ? "your wallet" : name}, then come back to this page.`);
    const keys = s.way === "berry" ? [open(s.link), open(s.walletLink ?? s.link, false, true)] : [open(s.link, s.way === "nanchat")];
    return [...code, h("div", { class: "nt-row" }, ...keys), comeBack, swap];
  }

  /** The other side of the wallet's step, for the same request; the focus stays on the swap key. */
  function swapSide(s: Start, to: "qr" | "key") {
    side = to;
    showWallet(s);
    area.querySelector<HTMLElement>(".n133s-swap")?.focus({ preventScroll: true });
  }

  /** The request ended without a sign-in: say why, and offer a new one. */
  function again(s: Start, words: string) {
    current = null;
    area.replaceChildren(h("div", { class: "nt-row" }, key("Try again", () => void choose(s.way), true), key("Choose another wallet", back)));
    say(words);
  }

  async function poll(s: Start) {
    timer = undefined;
    if (stopped || current !== s) return;
    if (Date.now() > s.expiresAt + 5000) return again(s, "This sign-in expired.");
    checking = true;
    try {
      const r = await api.post<{ status: string; address?: string }>("/check", { id: s.id, way: s.way });
      if (stopped || current !== s) return;
      if (r.status === "signedin" && r.address) return signedIn(r.address);
      if (r.status === "elsewhere" || r.status === "used") return again(s, "This sign-in was used in another browser. Start again.");
      if (r.status === "not_owner") return again(s, "That wallet is not this game's address. Choose the wallet that holds it.");
      if (r.status === "expired") return again(s, "This sign-in expired.");
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) say("Too many checks. Waiting a moment…");
    } finally {
      checking = false;
    }
    timer = setTimeout(() => void poll(s), 2000);
  }

  showTiles();
  // What Nanoterra put after the address, read once: the address loses it BEFORE anything starts, so a reload, Back or a sign-out starts nothing.
  // "#nanoterra=<fault>": back with no sign-in; its words, and never a second try. "#from=nanoterra" (since 0.28.0): the creator pressed this game's Admin
  // key there, so the page presses "Continue with Nanoterra" for them. It is the key's own POST and nothing more: the link carries no proof, and a
  // stranger's link with it can only send the owner's own browser to ask Nanoterra who the owner is.
  const [, from, fault] = (typeof location === "object" && /^#(?:(from=nanoterra)|nanoterra=(\w+))$/.exec(location.hash)) || [];
  if (from || fault) history.replaceState(null, "", location.pathname + location.search);
  if (fault) say(NANOTERRA_FAULTS[fault] ?? NANOTERRA_FAULTS.failed);
  // An empty status line: the person chose no other way while the game's answer came.
  if (from && options.nanoterra) void Promise.resolve(options.nanoterra).then((on) => on === true && !stopped && !status.textContent && void useNanoterra(true), () => {});
  return {
    node,
    stop() {
      stopped = true;
      stopWaiting();
    },
    reset() {
      stopped = false;
      current = null;
      showTiles();
      say("");
    },
  };
}

/**
 * The admin's sign-in for `mountAdmin`'s `signIn(into, done)` hook: it draws the view into `into` (the gate's "Sign in" panel) and calls `done()` once the
 * owner has signed in. A new call (the gate shows again) stops the view that was drawn before.
 *
 *   mountAdmin(el, { looks, signIn: adminSignIn(), signOut: adminSignOut() });
 */
export function adminSignIn(options: AdminSigninViewOptions = {}): (into: HTMLElement, done: () => void) => void {
  let last: AdminSigninView | null = null;
  return (into, done) => {
    last?.stop();
    const view = adminSigninView({
      ...options,
      onSignedIn(address) {
        options.onSignedIn?.(address);
        done();
      },
    });
    last = view;
    into.append(view.node);
  };
}

/** `mountAdmin`'s `signOut`: ends the ADMIN login only (`POST {base}/signout`); the game's own login, another person's perhaps, stays. */
export function adminSignOut(options: Pick<AdminSigninViewOptions, "base" | "fetch"> = {}): () => Promise<unknown> {
  return () => createApi(options.base ?? ADMIN_SIGNIN_BASE, options.fetch ?? ((...a) => fetch(...a))).post("/signout", {});
}
