// The player's sign-in, ready to put in a sheet: `signInView(options)` gives { node, stop, reset }. Plain DOM, no framework, no browser dialog.
//
//   1. The first screen: ONE key, "Sign in with Berry Wallet", then "QR code", "Other ways" and "Get Berry Wallet". The wallet's request is made when the
//      screen shows (`reset()`), so the key is the wallet's own link and one press opens the app. The page asks the server only after that press, or
//      while the QR code shows. With a mouse (and the game's `qr` hook) the first screen is the QR code. A game whose `ways` leave out Berry Wallet gets
//      the older first screen: the passkey, then the wallet apps as tiles.
//   2. "Other ways": the passkey ("Use a passkey": Face ID, Touch ID or the device PIN), the other wallet apps as tiles, and "Another wallet" (any wallet
//      that opens a nano: link). A browser that reports no passkey PRF shows the passkey last, with "Not on this browser".
//   3. The passkey: "Use my passkey" (always the main key, since 0.37.0) and "Make a passkey". A browser that remembers no passkey says that a new one
//      starts a new account: a second passkey has none of the first one's looks. A new passkey is made,
//      then used at once (its seed comes from a USE, never from the answer at create: @nano133/signin/passkey); where the browser allows one prompt
//      per press, one key "Open my passkey" finishes it. A NEW account then shows "Keep a spare key" (it can be skipped, not missed; a passkey with no copy cannot skip it). The purse signs
//      the game's sign-in text in the page (@nano133/signin/purse, loaded only then) and the server checks it ({base}/passkey).
//   4. A wallet app from "Other ways": on a touch screen one key that opens the app; with a mouse its QR code (the game's `qr` hook) for the phone. On a
//      touch screen a small key swaps the two ("Show a QR code", "Open on this device": the wallet of a player at a tablet is often on their phone).
//      The page asks every 2 seconds until the wallet has signed (5 minutes at most).
//
// A phone can drop the page while the wallet app is in front. The page remembers the request that was opened (./memo.ts), and `resume()` finishes it
// after the reload.
//
// The seed lives in local variables of one sign-in only: never in storage, a log, an error text or an address. The page remembers only the passkeys'
// ids, the last way and the request that waits (./memo.ts).
//
// `words` changes any word of the sheet (./words.ts: PLAYER_SIGNIN_WORDS are the defaults), for a game's own words or language.

import { firstUse, makePasskey, openPasskey, PasskeyError, passkeyFault, passkeySupport, type NewPasskey, type PasskeyScheme, type PasskeySetup } from "@nano133/signin/passkey";
import { ApiError, createApi, faultText, saidByServer } from "../../admin/panel/api.js";
import { h, shortAddress } from "../../admin/panel/dom.js";
import { icon } from "../../admin/panel/icons.js";
import { berryGet } from "../../wallet-get.js";
import { checkScheme } from "../scheme-check.js";
import { previewHost } from "../host.js";
import { DEFAULT_WAYS, WAYS, type Way } from "../types.js";
import { readMemo, rememberLast, rememberMade, rememberOpened, rememberPending } from "./memo.js";
import { faultWords, playerSigninWords, type AnyWalletWords, type PlayerSigninWordsOption } from "./words.js";

export type SignedIn = { address: string; via: "wallet" | "passkey" };

export type PlayerSigninViewOptions = {
  /** The game's name: the device shows it next to the passkey ("Coin Bees · 1 Nov 2026"). */
  name: string;
  /** The game's FROZEN passkey scheme (see "/player-signin": checkScheme, schemeVector). Needed while the passkey is offered. */
  scheme?: PasskeyScheme;
  /** Offer the passkey. Default: on, except on a preview address (`*.workers.dev`, see `previewHost`): a passkey made there is lost when the game
   *  moves to its own domain. `true` offers it there too. */
  passkey?: boolean;
  /** The passkeys' relying party id: the game's domain. Default: the page's host name. The passkey is offered on this host and its subdomains only. */
  rpId?: string;
  /** The wallet apps, in the sheet's order. Default: Berry Wallet, Nautilus. "nanchat" is ignored (since 0.39.1), as on the server. */
  ways?: readonly Way[];
  /** Where the handler's routes are. Default "/api/signin". */
  base?: string;
  /** Show "Keep a spare key" after a new passkey. Default true. */
  spareKey?: boolean;
  /** The person check (Turnstile): fills `box` and gives its token, before a wallet start and a passkey sign-in. No hook: no check. */
  personCheck?: (box: HTMLElement) => Promise<string | null | undefined>;
  /** Draws a QR code of `text` (a wallet's link), for a screen with a mouse, and for a touch screen whose player asks for it. No hook: the link is
   *  shown as a link, and a touch screen offers no QR code. */
  qr?: (text: string) => HTMLElement;
  /** The player signed in. */
  onSignedIn?: (player: SignedIn) => void;
  /** The `fetch` to use (default: the page's). */
  fetch?: typeof fetch;
  /** A touch screen (the key that opens the app; with `qr`, the player can ask for the QR code) or not (a QR code). Default: `(pointer: coarse)`. */
  touch?: boolean;
  /** The game's words for the sheet, over the defaults (PLAYER_SIGNIN_WORDS): `{ lead: "No password.", faults: { cancelled: { ... } } }`. */
  words?: PlayerSigninWordsOption;
};

export type PlayerSigninView = {
  node: HTMLElement;
  /** Ends the waiting and any device prompt (the sheet closed). */
  stop(): void;
  /** Starts again at the first screen, and makes the request its key opens. Call it each time your sheet shows. */
  reset(): void;
  /**
   * Finishes a wallet sign-in that a reload of the page cut off: the player, or null when there was none. Call it once when the page starts
   * (`mountPlayerSignin` does).
   */
  resume(): Promise<SignedIn | null>;
};

type Start = { way: Way; id: string; link: string; walletLink?: string; code?: string; expiresAt: number };

/** Keeps a multi-word wallet name ("Berry Wallet") on one line without changing textContent. */
function keepName(text: string, name: string): (string | Node)[] {
  if (!name.includes(" ")) return [text];
  const parts = text.split(name);
  if (parts.length < 2) return [text];
  const out: (string | Node)[] = [];
  parts.forEach((p, i) => {
    if (i) out.push(h("span", { class: "n133s-nowrap" }, name));
    if (p) out.push(p);
  });
  return out;
}

/** The wallets, with letters, not logos: no wallet's licence clearly allows its logo. */
// No entry for "nanchat": `ways`, the remembered choice and the server never give it.
const WALLETS = {
  berry: { name: "Berry Wallet", mark: "B" },
  nautilus: { name: "Nautilus", mark: "N" },
} as Record<Way, { name: string; mark: string }>;

const NS = "http://www.w3.org/2000/svg";
/** A wallet's request lives 5 minutes. The first screen opens one that is younger than this, else it makes a new one. */
const FRESH_MS = 4 * 60_000;
const REQUEST_MS = 5 * 60_000;

/** A QR code, the key that shows it (drawn here: the shared icons have none). */
function qrIcon(size = 20): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(k, String(v));
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v.01M14 20v.01M18 18h3v3h-3z");
  svg.append(p);
  return svg;
}

/** A key, the passkey's mark (drawn here: the shared icons have none). */
function keyIcon(size = 26): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 1.9, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" })) svg.setAttribute(k, String(v));
  for (const d of ["M14.5 9.5a4.5 4.5 0 1 1-1.3-3.2", "M13.2 6.3 21 6.3M18 6.3v3M21 6.3v2.2"]) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    svg.append(p);
  }
  const c = document.createElementNS(NS, "circle");
  for (const [k, v] of Object.entries({ cx: 10, cy: 9.5, r: 1.4, fill: "currentColor", stroke: "none" })) c.setAttribute(k, String(v));
  svg.append(c);
  return svg;
}

/** True when the page's host may ask for a passkey of `rpId`: the same host, or a subdomain of it. An IP address never may. */
export function hostFits(hostname: string, rpId: string): boolean {
  if (!hostname || /^[\d.]+$/.test(hostname) || hostname.includes(":")) return false;
  return hostname === rpId || hostname.endsWith(`.${rpId}`);
}

/** The passkey's name in the device's list: the game and the day it was made (the account does not exist yet). */
export const passkeyName = (game: string, now = new Date()) => `${game} · ${now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;

export function signInView(options: PlayerSigninViewOptions): PlayerSigninView {
  const base = options.base ?? "/api/signin";
  const api = createApi("", options.fetch ?? ((...a) => fetch(...a)));
  const ways = (options.ways ?? DEFAULT_WAYS).filter((w) => WAYS.includes(w));
  const rpId = options.rpId ?? location.hostname;
  const passkeyOn = options.passkey ?? !previewHost(rpId);
  const scheme = passkeyOn ? checkScheme(options.scheme as PasskeyScheme) : null;
  const touch = () => options.touch ?? (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
  /** A Mac (an iPad that reports a Mac has a touch screen). Berry Wallet runs on the Macs with an Apple chip, and no page can tell that chip. */
  const onMac = () => typeof navigator !== "undefined" && /Macintosh/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1);
  const w = playerSigninWords(options.words);

  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let prompt: AbortController | null = null;
  /** The newest wallet request: the starter cookie names it. Back keeps it: the player may have approved it already. */
  let current: Start | null = null;
  /** When `current` came (this device's clock), and whether the player pressed its wallet's link. */
  let madeAt = 0;
  let opened = false;
  /** On a touch screen, the player asked for the QR code (the wallet is on another device). "Try again" keeps it; a first screen starts at the key again. */
  let swapped = false;
  /** The request whose checks run, and the number of that run: an old run stops at its next step. */
  let watching: Start | null = null;
  let run = 0;
  let support: "yes" | "no" | "unknown" = "unknown";
  /** The wallet of the first screen's one key. A game without Berry Wallet in its `ways` has no such key. */
  const main: Way | null = ways.includes("berry") ? "berry" : null;
  let screen: "main" | "other" | "step" = "step";
  /** The sheet shows (`reset()` to `stop()`): only then does the first screen make a request. */
  let shown = false;
  /** The request of the first screen's key, on its way. */
  let preparing: Promise<void> | null = null;
  /** Makes a new request for the first screen's key before the one it holds gets old. */
  let renew: ReturnType<typeof setTimeout> | undefined;
  let resuming: Promise<SignedIn | null> | null = null;

  const status = h("p", { class: "n133s-status", role: "status", "aria-live": "polite" });
  const check = h("div", { class: "n133s-check" });
  check.hidden = true;
  const area = h("div", { class: "n133s-area" });
  const node = h("div", { class: "n133-signin n133s-view" }, area, check, status);

  /** `quiet`: for a screen reader only (the screen says it already). */
  const say = (text: string, quiet = false) => {
    status.classList.toggle("n133s-sr", quiet);
    status.textContent = text;
  };
  const busy = (on: boolean) => {
    for (const b of Array.from(area.querySelectorAll("button"))) b.disabled = on;
    node.toggleAttribute("aria-busy", on);
  };
  const key = (text: string, onclick: () => void, kind: "primary" | "plain" | "quiet" = "plain") => h("button", { class: `n133s-btn n133s-${kind}`, type: "button", onclick }, text);
  const showFirst = () => {
    swapped = false;
    return main ? showMain() : showWays();
  };
  /** Where Back goes from a passkey's or a wallet's step. */
  const showBack = () => (main ? showOther() : showWays());
  const backKey = (to: () => void = showBack) => h("button", { class: "n133s-back", type: "button", onclick: () => to() }, icon("back", 18), h("span", {}, w.back));
  const title = (text: string) => h("h3", { class: "n133s-step", tabindex: "-1" }, text);
  const focusFirst = () => (area.querySelector<HTMLElement>("h3, button:not([disabled])") ?? area).focus?.({ preventScroll: true });
  const refusalOf = (e: unknown) => (saidByServer(e) ? w.refusal(e.message, e.status) : e instanceof Error && e.message ? w.refusal(faultText(e), 0) : w.startFailed);
  const setup = (): PasskeySetup => ({ rpId, rpName: options.name, scheme: scheme!, userName: passkeyName(options.name), exclude: readMemo(rpId).ids });
  /** Puts these in the area (a null is left out). */
  const fill = (...parts: (Node | null)[]) => area.replaceChildren(...parts.filter((p): p is Node => p !== null));
  const personToken = async () => (options.personCheck ? options.personCheck(check) : undefined);
  /**
   * Draws the area again without losing the keyboard focus: the key that had it goes with the old nodes, and the focus would fall to the page, out of
   * reach of Escape and Tab. When the focus was in the area, it goes to the same choice in the new nodes (the passkey's row, or the same wallet's
   * tile), else to the first key. When it was anywhere else (the game's own control, the close key), it stays there.
   */
  const keepFocus = (draw: () => void) => {
    const had = document.activeElement;
    const inside = had instanceof HTMLElement && area.contains(had);
    const way = inside ? had.closest<HTMLElement>("[data-way]")?.dataset.way : undefined;
    const same = inside ? (had.closest(".n133s-pk") ? ".n133s-pk" : way ? `[data-way="${way}"]` : null) : null;
    draw();
    if (!inside || (document.activeElement && area.contains(document.activeElement))) return;
    ((same ? area.querySelector<HTMLElement>(same) : null) ?? area.querySelector<HTMLElement>("h3, [data-way], button:not([disabled])") ?? area).focus?.({ preventScroll: true });
  };

  function stopWaiting() {
    if (timer) clearTimeout(timer);
    timer = undefined;
    if (renew) clearTimeout(renew);
    renew = undefined;
    watching = null;
    run += 1;
    prompt?.abort();
    prompt = null;
  }

  function done(player: SignedIn) {
    stopWaiting();
    current = null;
    opened = false;
    screen = "step";
    rememberPending(rpId, null);
    area.replaceChildren(h("p", { class: "n133s-done" }, icon("check", 22), h("span", {}, w.signedInAs(shortAddress(player.address)))));
    say("");
    options.onSignedIn?.(player);
  }

  // ---- the ways ----

  function passkeyTile(): HTMLElement {
    const off = support === "no";
    const last = readMemo(rpId).last === "passkey";
    return h(
      "button",
      { class: `n133s-pk${off ? " is-off" : ""}`, type: "button", onclick: () => showPasskey() },
      h("span", { class: "n133s-pk-mark" }, keyIcon()),
      h("span", { class: "n133s-pk-words" }, h("strong", {}, w.usePasskey), h("small", {}, off ? w.passkeyOff : w.passkeyHint)),
      last ? h("span", { class: "n133s-last" }, w.lastUsed) : null,
    );
  }

  function walletTiles(list: readonly Way[] = ways): HTMLElement {
    const last = readMemo(rpId).last;
    return h(
      "div",
      { class: "n133s-tiles", "data-count": list.length },
      ...list.map((way) =>
        h(
          "button",
          { class: "n133s-tile", type: "button", "data-way": way, onclick: () => choose(way) },
          h("span", { class: "n133s-mark", "aria-hidden": "true" }, WALLETS[way].mark),
          h("span", { class: "n133s-name" }, WALLETS[way].name),
          last === way ? h("span", { class: "n133s-last" }, w.lastUsed) : null,
        ),
      ),
    );
  }

  // ---- the first screen ----

  /** The request that the first screen's key opens, while it is young enough for a wallet. */
  const young = () => (current && current.way === main && Date.now() - madeAt < (opened ? REQUEST_MS : FRESH_MS) ? current : null);

  const start = async (way: Way): Promise<Start> => {
    const turnstile = await personToken();
    return api.post<Start>(`${base}/start`, { way, ...(turnstile ? { turnstile } : {}) });
  };
  /** The newest request replaces the one before it: the server's cookie names it, so one that waited cannot sign in here any more. */
  const take = (s: Start) => {
    current = s;
    madeAt = Date.now();
    opened = false;
    rememberPending(rpId, null);
  };
  /** A request the player opened before a reload: the sheet's own again, so its link opens it and its checks run. */
  const adopt = () => {
    const p = current ? undefined : readMemo(rpId).pending;
    if (!p || !ways.includes(p.way)) return;
    current = { way: p.way, id: p.id, link: p.link, walletLink: p.walletLink, code: p.code, expiresAt: p.until };
    madeAt = p.until - REQUEST_MS;
    opened = true;
  };
  /** The request the player opened that has no answer yet. A new one would take its cookie, and its approval would be lost. */
  const waits = () => (current && opened && Date.now() - madeAt < REQUEST_MS ? current : null);

  function showMain() {
    stopWaiting();
    busy(false);
    screen = "main";
    say("");
    if (shown && !resuming) adopt();
    const s = young();
    // Another wallet that was opened still waits: no new request of its own, the key makes one when it is pressed.
    if (!s && !waits() && shown) void prepare();
    drawMain(s);
    const held = s ?? waits();
    if (held) holdMain(held);
  }

  /** What runs while the first screen shows a request: its renewal, and its checks once a wallet may have it. */
  function holdMain(s: Start) {
    if (opened || qrSide()) {
      if (opened && s.way === main) say(w.waitingFor(WALLETS[s.way].name), true);
      watch(s);
    }
    // A code that shows is never swapped for a newer one: a scan of it may be on its way. It expires, then "Try again".
    if (opened || !shown || qrSide()) return;
    if (renew) clearTimeout(renew);
    renew = setTimeout(() => {
      if (stopped || current !== s || opened || screen !== "main") return;
      current = null;
      keepFocus(showMain);
    }, Math.max(0, FRESH_MS - (Date.now() - madeAt)));
  }

  function prepare(): Promise<void> {
    if (preparing) return preparing;
    const work = (async () => {
      let fault: unknown;
      try {
        // A sign-in that waits from before a reload comes first: a new request would take its cookie away. (Always an await, so that
        // `preparing` is set before the rest runs.)
        if (await resuming) return;
        adopt();
        if (!waits()) take(await start(main!));
      } catch (e) {
        fault = e ?? new Error();
      } finally {
        preparing = null;
      }
      if (stopped || screen !== "main") return;
      const s = young();
      keepFocus(() => drawMain(s));
      say(fault !== undefined ? refusalOf(fault) : "");
      const held = s ?? waits();
      if (held) holdMain(held);
    })();
    preparing = work;
    return work;
  }

  /** The player pressed the wallet's link: the page waits. Remembered, so that a reload during the visit does not lose the sign-in. */
  function walletOpened() {
    const s = current;
    if (!s) return;
    opened = true;
    if (renew) clearTimeout(renew);
    rememberLast(rpId, s.way);
    rememberPending(rpId, { id: s.id, way: s.way, until: madeAt + REQUEST_MS, link: s.link, walletLink: s.walletLink, code: s.code });
    watch(s);
  }

  const qrSide = () => !!options.qr && (!touch() || swapped);

  // The game's QR code of the link; the sheet's own words when there is no hook, or when the hook throws (a text longer than its code holds): never the
  // hook's message, and the other steps (the code to check, the link on this computer) stay.
  function qrBox(text: string, name: string, whole?: AnyWalletWords): HTMLElement {
    const none = () => h("p", { class: "n133s-fine n133s-qr-none" }, ...keepName(whole?.openOnPhone ?? w.openOnPhone(name), name));
    if (!options.qr) return none();
    let c: HTMLElement;
    try {
      c = options.qr(text);
      c.setAttribute("aria-label", whole?.qrLabel ?? w.qrLabel(name));
    } catch {
      return none();
    }
    return h("div", { class: "n133s-qr" }, c);
  }

  function drawMain(s: Start | null): void {
    const way = main!;
    const name = WALLETS[way].name;
    const other = h("button", { class: "n133s-btn n133s-plain n133s-other", type: "button", onclick: () => showOther() }, w.otherWays);
    const get = h("a", { class: "n133s-get", href: berryGet(), target: "_blank", rel: "noopener" }, h("span", {}, ...keepName(w.getWallet(name), name)));
    /** A press: the player wants this wallet now, so another one that waits is left. */
    const make = () => {
      opened = false;
      void prepare();
    };
    if (qrSide()) {
      // No request and none on its way (a failed start, or a sheet of the game's own that did not call reset()): a key makes one.
      const none = () => (preparing ? h("div", { class: "n133s-qr n133s-qr-wait" }) : h("div", { class: "n133s-keys" }, key(w.showQr, make, "primary")));
      // The same request as the QR code, for a wallet on this Mac.
      const here = s && !touch() && onMac() ? h("a", { class: "n133s-btn n133s-plain n133s-onmac", href: s.link, onclick: walletOpened }, w.openMac) : null;
      fill(
        swapped ? backKey(showFirst) : null,
        s ? qrBox(s.link, name) : none(),
        h("p", { class: "n133s-scan" }, ...keepName(w.scanShort(name), name)),
        h("p", { class: "n133s-fine n133s-mid" }, w.scanOnlyYours),
        h("div", { class: "n133s-row" }, here, other),
        get,
      );
      return;
    }
    const waiting = !!s && opened;
    // A line stands over the key only while the page waits for the wallet. It is always there, hidden, so that the press changes it in place.
    const lead = h("p", { class: "n133s-lead" }, waiting ? w.approveBack : "");
    lead.hidden = !waiting;
    const mark = () => (waiting ? h("span", { class: "n133s-spin", "aria-hidden": "true" }) : h("span", { class: "n133s-mark", "aria-hidden": "true" }, WALLETS[way].mark));
    const label = h("span", {}, ...keepName(waiting ? w.waitingFor(name) : w.signInWith(name), name));
    const look = `n133s-btn n133s-main ${waiting ? "is-waiting" : "n133s-primary"}`;
    const first: HTMLElement = s
      ? h("a", {
          class: look,
          href: s.link,
          "data-way": way,
          // Changed in place: the pressed link must stay in the page, or the browser does not follow it.
          onclick: () => {
            walletOpened();
            first.className = "n133s-btn n133s-main is-waiting";
            first.replaceChildren(h("span", { class: "n133s-spin", "aria-hidden": "true" }), h("span", {}, ...keepName(w.waitingFor(name), name)));
            lead.textContent = w.approveBack;
            lead.hidden = false;
            say(w.waitingFor(name), true);
          },
        }, mark(), label)
      : h("button", { class: look, type: "button", "data-way": way, "aria-disabled": preparing ? "true" : "false", onclick: make }, mark(), label);
    const code = options.qr
      ? h("button", { class: "n133s-btn n133s-plain n133s-qrkey", type: "button", onclick: () => ((swapped = true), showMain()) }, qrIcon(), h("span", {}, w.qrKey))
      : null;
    fill(lead, first, !touch() && !options.qr ? h("p", { class: "n133s-fine n133s-qr-none" }, ...keepName(w.openOnPhone(name), name)) : null, h("div", { class: "n133s-row" }, code, other), get);
  }

  // ---- the other ways ----

  function showOther(): void {
    stopWaiting();
    swapped = false;
    busy(false);
    screen = "other";
    const pk = passkeyOn ? passkeyTile() : null;
    const first = support !== "no";
    const rest = ways.filter((x) => x !== main);
    const another = h("button", { class: "n133s-btn n133s-plain n133s-another", type: "button", onclick: () => void choose(main!, true) }, w.anotherWallet);
    fill(backKey(showFirst), title(w.otherWays), first ? pk : null, rest.length ? walletTiles(rest) : null, another, first ? null : pk);
    say("");
  }

  function showWays() {
    stopWaiting();
    swapped = false;
    busy(false);
    screen = "other";
    const pk = passkeyOn ? passkeyTile() : null;
    const first = pk && support !== "no";
    const walletsPart = ways.length ? [h("p", { class: "n133s-or" }, pk ? w.orWallet : w.chooseWallet), walletTiles()] : [];
    fill(h("p", { class: "n133s-lead" }, w.lead), first ? pk : null, ...walletsPart, !first && pk ? h("p", { class: "n133s-or" }, w.orPasskey) : null, !first ? pk : null);
    say("");
  }

  // ---- the passkey ----

  function showFault(e: unknown): void {
    busy(false);
    screen = "step";
    const f = passkeyFault(e);
    const fw = faultWords(f.code, rpId, w);
    if (fw.next === "stay") return showPasskey(fw.text);
    fill(
      backKey(),
      title(fw.title),
      h("p", { class: "n133s-text n133s-fault", "data-fault": f.code }, fw.text),
      ways.length ? h("p", { class: "n133s-or" }, w.faultWallets) : null,
      ways.length ? walletTiles() : null,
    );
    say("");
    focusFirst();
  }

  function showPasskey(note?: string): void {
    stopWaiting();
    busy(false);
    if (!scheme) return showFirst();
    screen = "step";
    if (typeof window === "undefined" || !window.PublicKeyCredential) return showFault({ name: "NotSupportedError" });
    if (support === "no") return showFault(new PasskeyError("no-prf"));
    if (!hostFits(location.hostname, rpId)) return showFault({ name: "SecurityError" });
    const known = readMemo(rpId).ids.length > 0;
    // "Use" leads in every browser: one that remembers none may still have a synced passkey, and a new one would be a second account.
    fill(
      backKey(),
      title(w.passkeyTitle),
      h("p", { class: "n133s-text" }, w.passkeyText),
      known ? null : h("p", { class: "n133s-text n133s-first" }, w.firstPasskey),
      h("div", { class: "n133s-keys n133s-pair" }, key(w.useMine, () => void usePasskey(), "primary"), key(w.makeOne, () => void makeNew())),
    );
    say(note ?? "");
    focusFirst();
  }

  async function usePasskey() {
    busy(true);
    say(w.waitingPasskey);
    prompt = new AbortController();
    try {
      const p = await openPasskey(setup(), prompt.signal);
      if (stopped) return;
      await finish(p.seed, p.credentialId, false, p.copy === "no");
    } catch (e) {
      if (!stopped) showFault(e);
    }
  }

  async function makeNew() {
    busy(true);
    say(w.makingPasskey);
    prompt = new AbortController();
    let made: NewPasskey;
    try {
      made = await makePasskey(setup(), prompt.signal);
    } catch (e) {
      if (!stopped) showFault(e);
      return;
    }
    // Remembered now, before its first use: a closed sheet or a reload must not forget it.
    rememberMade(rpId, made.credentialId);
    if (stopped) return;
    await firstOpen(made, false);
  }

  /** The first use of a passkey just made. Where it gives nothing (a browser that allows one prompt per press, a closed sheet), one key finishes it. */
  async function firstOpen(made: NewPasskey, pick: boolean) {
    busy(true);
    say(w.openingPasskey);
    prompt = new AbortController();
    try {
      const p = await firstUse(setup(), made, prompt.signal, pick);
      if (stopped) return;
      await finish(p.seed, p.credentialId, true, p.copy === "no");
    } catch (e) {
      if (stopped) return;
      const f = passkeyFault(e);
      if (f.code !== "cancelled" && f.code !== "failed") return showFault(f);
      busy(false);
      area.replaceChildren(title(w.madeTitle), h("p", { class: "n133s-text" }, w.madeText), h("div", { class: "n133s-keys" }, key(w.openMine, () => void firstOpen(made, true), "primary")));
      say("");
      focusFirst();
    }
  }

  /**
   * "Keep a spare key": the code shows only at the press, and the player goes on with Continue or Later. `alone`: the passkey has no copy
   * (@nano133/signin's copy mark, since 0.5.2), so the code is the only way back: plain words say so, and there is no Later. Continue
   * comes with the code.
   */
  function spareKey(seed: string, alone: boolean): Promise<void> {
    return new Promise((resolve) => {
      busy(false);
      const code = h("p", { class: "n133s-code", translate: "no" });
      const codeBox = h("div", { class: "n133s-codebox" }, code);
      codeBox.hidden = true;
      const go = key(w.later, () => resolve(), "quiet");
      const copyBtn = key(w.copyCode, async () => {
        try {
          await navigator.clipboard.writeText(seed);
          copyBtn.textContent = w.copied;
        } catch {
          copyBtn.textContent = w.copyFailed;
        }
      });
      codeBox.append(copyBtn);
      const show = key(w.showCode, () => {
        code.textContent = seed.match(/.{1,16}/g)!.join("\n");
        codeBox.hidden = false;
        show.remove();
        go.textContent = w.continue;
        go.className = "n133s-btn n133s-primary";
        if (alone) keys.append(go);
        // (the pressed key is gone: the focus stays in the sheet, on the copy key and not on Continue, which one more Enter would press)
        copyBtn.focus?.({ preventScroll: true });
      }, "primary");
      const keys = h("div", { class: "n133s-keys" }, show, alone ? null : go);
      area.replaceChildren(
        title(w.spareTitle),
        alone ? h("p", { class: "n133s-text n133s-fault", "data-copy": "no" }, w.spareAlone) : h("p", { class: "n133s-text" }, w.spareText),
        codeBox,
        h("p", { class: "n133s-fine" }, w.spareFine),
        keys,
      );
      say("");
      focusFirst();
    });
  }

  async function finish(seed: string, credentialId: string, made: boolean, alone: boolean) {
    const memo = readMemo(rpId);
    // A NEW account, or a passkey with no copy that this browser never signed in with (made in another browser, or the step was closed there).
    const fresh = made || memo.unopened.includes(credentialId) || (alone && !memo.ids.includes(credentialId));
    if (fresh && options.spareKey !== false) await spareKey(seed, alone);
    if (stopped) return;
    busy(true);
    say(w.signingIn);
    try {
      const { signinBody } = await import("@nano133/signin/purse");
      const turnstile = await personToken();
      const r = await api.post<{ status: string; address: string }>(`${base}/passkey`, { ...signinBody(location.host, seed), ...(turnstile ? { turnstile } : {}) });
      rememberOpened(rpId, credentialId);
      if (!stopped) done({ address: r.address, via: "passkey" });
    } catch (e) {
      if (!stopped) showPasskey(saidByServer(e) ? w.refusal(e.message, e.status) : w.signInFailed);
    }
  }

  // ---- a wallet app ----

  /** `another`: Berry Wallet's request, for any wallet that opens a nano: link. */
  async function choose(way: Way, another = false) {
    if (way === main && !another) return showFirst();
    if (preparing) {
      // The first screen's request is still on its way: this one comes after it (the newest cookie wins). The keys wait with it.
      const from = screen;
      busy(true);
      say(w.starting);
      await preparing;
      // A close or a sign-in meanwhile: the press is over.
      if (stopped || screen !== from) return;
    }
    if (current?.way === way && Date.now() - madeAt < (opened ? REQUEST_MS : FRESH_MS)) {
      // The request that waited through Back: its step again, and its checks again (Back stopped them).
      stopWaiting();
      showWallet(current);
      watch(current);
      return;
    }
    stopWaiting();
    current = null;
    busy(true);
    say(w.starting);
    try {
      const s = await start(way);
      take(s);
      if (stopped) return;
      rememberLast(rpId, way);
      showWallet(s);
      watch(s);
    } catch (e) {
      busy(false);
      showBack();
      say(refusalOf(e));
    }
  }

  function showWallet(s: Start) {
    screen = "step";
    busy(false);
    const any = s.way === "berry";
    const name = any ? w.aWallet : WALLETS[s.way].name;
    area.replaceChildren(backKey(), title(any ? w.anotherWallet : name), ...walletSteps(s, name));
    say((any ? w.anyWallet?.waiting : undefined) ?? w.waitingFor(any ? w.yourWallet : name));
    focusFirst();
  }

  /** The other side of the wallet's step on a touch screen, for the same request; the focus stays on the swap key. */
  function swapSide(s: Start) {
    swapped = !swapped;
    showWallet(s);
    area.querySelector<HTMLElement>(".n133s-swap")?.focus({ preventScroll: true });
  }

  /**
   * What the player does with the wallet: on a touch screen, one key; with a mouse, a QR code for the phone. On a touch screen with the game's `qr`
   * hook, a small key swaps the key for the QR code and back (the wallet is on another device); the same request goes on.
   */
  function walletSteps(s: Start, name: string): Node[] {
    const open = (text: string, href: string, newTab = false) => h("a", { class: "n133s-btn n133s-primary", href, target: newTab ? "_blank" : undefined, rel: newTab ? "noopener" : undefined, onclick: walletOpened }, h("span", {}, ...keepName(text, name)));
    // Berry Wallet's step names no wallet: a game may give each of its sentences whole.
    const whole = s.way === "berry" ? w.anyWallet : undefined;
    const qr = (text: string) => qrBox(text, name, whole);
    const only = h("p", { class: "n133s-fine" }, w.onlyYours(location.host));
    const comeBack = h("p", { class: "n133s-fine" }, ...keepName(whole?.comeBack ?? w.comeBack(s.way === "berry" ? w.yourWallet : name), name));
    const onTouch = touch();
    // The swap key: only on a touch screen (a screen with a mouse has its "On this computer" link), and only when the game draws a QR code.
    const swap = onTouch && options.qr ? [h("button", { class: "n133s-btn n133s-quiet n133s-swap", type: "button", onclick: () => swapSide(s) }, swapped ? w.openHere : w.showQr)] : [];
    const qrSide = !onTouch || (swapped && swap.length > 0);
    // Under the QR code. At a touch screen the wallet is on another device.
    const scanned = (text: string) => h("p", { class: "n133s-text" }, ...keepName(onTouch ? whole?.scanOther ?? w.scanOther(name) : text, name));
    const scanWith = () => whole?.scanWith ?? w.scanWith(name);
    const openApp = () => whole?.open ?? w.openApp(name);
    if (s.way === "nautilus") {
      const code = h("p", { class: "n133s-text" }, w.checkCode, h("strong", { class: "n133s-signcode" }, s.code ?? ""));
      return qrSide ? [qr(s.link), scanned(scanWith()), code, only, ...swap] : [code, open(openApp(), s.link), comeBack, ...swap];
    }
    const link = s.walletLink ?? s.link;
    const here = h("p", { class: "n133s-fine" }, w.onComputer, h("a", { href: link, onclick: walletOpened }, whole?.openLink ?? w.openLink(w.aWallet)));
    return qrSide ? [qr(link), scanned(scanWith()), only, ...(onTouch ? swap : [here])] : [open(openApp(), link), comeBack, ...swap];
  }

  /** The request ended without a sign-in: say why, and offer a new one. */
  function again(s: Start, words: string) {
    // "Another wallet" is a step of its own; the first screen's request is not.
    const another = s.way === main && screen === "step";
    const first = s.way === main && !another;
    stopWaiting();
    current = null;
    opened = false;
    screen = "step";
    rememberPending(rpId, null);
    keepFocus(() =>
      area.replaceChildren(
        backKey(first ? showFirst : showBack),
        title(another ? w.anotherWallet : WALLETS[s.way].name),
        // showMain keeps the side of a tablet that asked for the QR code.
        h("div", { class: "n133s-keys" }, key(w.tryAgain, () => void (first ? showMain() : choose(s.way, another)), "primary"), key(w.otherWay, () => showBack())),
      ),
    );
    say(words);
  }

  /** Asks every 2 seconds whether the wallet has signed. One run at a time. */
  function watch(s: Start) {
    if (watching === s) return;
    if (timer) clearTimeout(timer);
    watching = s;
    run += 1;
    void poll(s, run);
  }

  async function poll(s: Start, mine: number) {
    timer = undefined;
    if (stopped || mine !== run || current !== s) return;
    if (Date.now() > s.expiresAt + 5000) return again(s, w.expired);
    try {
      const r = await api.post<{ status: string; address?: string }>(`${base}/check`, { id: s.id, way: s.way });
      // This answer made the session: whatever the sheet shows by now, the player is signed in.
      if (r.status === "signedin" && r.address) return done({ address: r.address, via: "wallet" });
      if (stopped || mine !== run || current !== s) return;
      if (r.status === "elsewhere") return again(s, w.usedElsewhere);
      if (r.status === "used") return again(s, w.usedAlready);
      if (r.status === "expired") return again(s, w.expired);
    } catch (e) {
      if (mine !== run) return;
      if (e instanceof ApiError && e.status === 429) say(w.tooManyChecks);
    }
    timer = setTimeout(() => void poll(s, mine), 2000);
  }

  function resume(): Promise<SignedIn | null> {
    if (resuming) return resuming;
    const left = readMemo(rpId).pending;
    if (!left) return Promise.resolve(null);
    const forget = () => {
      if (readMemo(rpId).pending?.id === left.id) rememberPending(rpId, null);
    };
    const work = (async (): Promise<SignedIn | null> => {
      // The wallet may still be sending its answer: three checks. After them the sheet, when it opens, takes the request up again.
      for (let n = 0; n < 3 && Date.now() < left.until; n++) {
        if (n) await new Promise((r) => setTimeout(r, 2000));
        try {
          const r = await api.post<{ status: string; address?: string }>(`${base}/check`, { id: left.id, way: left.way });
          if (r.status === "waiting") continue;
          forget();
          if (r.status !== "signedin" || !r.address) return null;
          const player: SignedIn = { address: r.address, via: "wallet" };
          if (shown && !stopped) done(player);
          return player;
        } catch {
          // The network may not be back yet: the next check.
        }
      }
      if (Date.now() >= left.until) forget();
      return null;
    })().finally(() => {
      // Over: a later sign-out and a new sheet must not meet this answer again.
      resuming = null;
    });
    resuming = work;
    return work;
  }

  function reset() {
    stopped = false;
    shown = true;
    // A first screen keeps a young request (the player may have approved it already); anything else starts again.
    if (!young() && !waits()) {
      current = null;
      opened = false;
    }
    showFirst();
  }

  showFirst();
  if (passkeyOn)
    void passkeySupport().then((s) => {
      support = s;
      // Only a screen with the passkey's row depends on it: redraw it when it shows, with the focus on the same choice.
      if (!stopped && area.querySelector(".n133s-pk")) keepFocus(main ? showOther : showWays);
    });

  return {
    node,
    stop() {
      stopped = true;
      shown = false;
      stopWaiting();
    },
    reset,
    resume,
  };
}
