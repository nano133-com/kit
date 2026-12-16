// The player's sign-in, ready to put in a sheet: `signInView(options)` gives { node, stop, reset }. Plain DOM, no framework, no browser dialog.
//
//   1. The ways: "Use a passkey" first (Face ID, Touch ID or the device PIN), then the wallet apps as tiles. A browser that reports no passkey PRF
//      shows the passkey last, with "Not on this browser".
//   2. The passkey: "Use my passkey" and "Make a passkey" (the main key is "Use" when this browser made or used one before). A new passkey is made,
//      then used at once (its seed comes from a USE, never from the answer at create: @nano133/signin/passkey); where the browser allows one prompt
//      per press, one key "Open my passkey" finishes it. A NEW account then shows "Keep a spare key" (it can be skipped, not missed; a passkey with no copy cannot skip it). The purse signs
//      the game's sign-in text in the page (@nano133/signin/purse, loaded only then) and the server checks it ({base}/passkey).
//   3. A wallet app: on a touch screen one key that opens the app; with a mouse its QR code (the game's `qr` hook) for the phone. On a touch screen
//      a small key swaps the two ("Show a QR code", "Open on this device": the wallet of a player at a tablet is often on their phone). The page
//      asks every 2 seconds until the wallet has signed (5 minutes at most).
//
// The seed lives in local variables of one sign-in only: never in storage, a log, an error text or an address. The page remembers only the passkeys'
// ids and the last way (./memo.ts).
//
// `words` changes any word of the sheet (./words.ts: PLAYER_SIGNIN_WORDS are the defaults), for a game's own words or language.

import { firstUse, makePasskey, openPasskey, PasskeyError, passkeyFault, passkeySupport, type NewPasskey, type PasskeyScheme, type PasskeySetup } from "@nano133/signin/passkey";
import { ApiError, createApi } from "../../admin/panel/api.js";
import { h, shortAddress } from "../../admin/panel/dom.js";
import { icon } from "../../admin/panel/icons.js";
import { checkScheme } from "../scheme-check.js";
import { previewHost } from "../host.js";
import { WAYS, type Way } from "../types.js";
import { readMemo, rememberLast, rememberMade, rememberOpened } from "./memo.js";
import { faultWords, playerSigninWords, type PlayerSigninWordsOption } from "./words.js";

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
  /** The wallet apps, in the sheet's order. Default: Berry Wallet, NanChat, Nautilus. */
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
  /** Starts again at the ways (the sheet opens again). */
  reset(): void;
};

type Start = { way: Way; id: string; link: string; walletLink?: string; code?: string; expiresAt: number };

/** The wallets, with letters, not logos: no wallet's licence clearly allows its logo. */
const WALLETS: Record<Way, { name: string; mark: string }> = {
  berry: { name: "Berry Wallet", mark: "B" },
  nanchat: { name: "NanChat", mark: "NC" },
  nautilus: { name: "Nautilus", mark: "N" },
};

const NS = "http://www.w3.org/2000/svg";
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
  const ways = (options.ways ?? WAYS).filter((w) => WAYS.includes(w));
  const rpId = options.rpId ?? location.hostname;
  const passkeyOn = options.passkey ?? !previewHost(rpId);
  const scheme = passkeyOn ? checkScheme(options.scheme as PasskeyScheme) : null;
  const touch = () => options.touch ?? (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches);
  const w = playerSigninWords(options.words);

  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let prompt: AbortController | null = null;
  /** The wallet request that is waiting. Back keeps it: the player may have approved it already. */
  let current: Start | null = null;
  /** On a touch screen, the player asked for the QR code (the wallet is on another device). "Try again" keeps it; the ways' screen starts at the key again. */
  let swapped = false;
  /** A check of the waiting request is under way: its answer starts the next one, so Back and the same wallet again must not start a second loop. */
  let checking = false;
  let support: "yes" | "no" | "unknown" = "unknown";

  const status = h("p", { class: "n133s-status", role: "status", "aria-live": "polite" });
  const check = h("div", { class: "n133s-check" });
  check.hidden = true;
  const area = h("div", { class: "n133s-area" });
  const node = h("div", { class: "n133-signin n133s-view" }, area, check, status);

  const say = (text: string) => (status.textContent = text);
  const busy = (on: boolean) => {
    for (const b of Array.from(area.querySelectorAll("button"))) b.disabled = on;
    node.toggleAttribute("aria-busy", on);
  };
  const key = (text: string, onclick: () => void, kind: "primary" | "plain" | "quiet" = "plain") => h("button", { class: `n133s-btn n133s-${kind}`, type: "button", onclick }, text);
  const backKey = () => h("button", { class: "n133s-back", type: "button", onclick: () => showWays() }, icon("back", 18), h("span", {}, w.back));
  const title = (text: string) => h("h3", { class: "n133s-step", tabindex: "-1" }, text);
  const focusFirst = () => (area.querySelector<HTMLElement>("h3, button:not([disabled])") ?? area).focus?.({ preventScroll: true });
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
    ((same ? area.querySelector<HTMLElement>(same) : null) ?? area.querySelector<HTMLElement>("h3, button:not([disabled])") ?? area).focus?.({ preventScroll: true });
  };

  function stopWaiting() {
    if (timer) clearTimeout(timer);
    timer = undefined;
    prompt?.abort();
    prompt = null;
  }

  function done(player: SignedIn) {
    stopWaiting();
    current = null;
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

  function walletTiles(): HTMLElement {
    const last = readMemo(rpId).last;
    return h(
      "div",
      { class: "n133s-tiles" },
      ...ways.map((way) =>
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

  function showWays() {
    stopWaiting();
    swapped = false;
    busy(false);
    const pk = passkeyOn ? passkeyTile() : null;
    const first = pk && support !== "no";
    const walletsPart = ways.length ? [h("p", { class: "n133s-or" }, pk ? w.orWallet : w.chooseWallet), walletTiles()] : [];
    fill(h("p", { class: "n133s-lead" }, w.lead), first ? pk : null, ...walletsPart, !first && pk ? h("p", { class: "n133s-or" }, w.orPasskey) : null, !first ? pk : null);
    say("");
  }

  // ---- the passkey ----

  function showFault(e: unknown): void {
    busy(false);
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
    if (!scheme) return showWays();
    if (typeof window === "undefined" || !window.PublicKeyCredential) return showFault({ name: "NotSupportedError" });
    if (support === "no") return showFault(new PasskeyError("no-prf"));
    if (!hostFits(location.hostname, rpId)) return showFault({ name: "SecurityError" });
    const known = readMemo(rpId).ids.length > 0;
    const use = key(w.useMine, () => void usePasskey(), known ? "primary" : "plain");
    const make = key(w.makeOne, () => void makeNew(), known ? "plain" : "primary");
    area.replaceChildren(
      backKey(),
      title(w.passkeyTitle),
      h("p", { class: "n133s-text" }, w.passkeyText),
      h("div", { class: "n133s-keys" }, known ? use : make, known ? make : use),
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
      if (!stopped) showPasskey(e instanceof ApiError ? w.refusal(e.message, e.status) : w.signInFailed);
    }
  }

  // ---- a wallet app ----

  async function choose(way: Way) {
    if (current?.way === way && Date.now() < current.expiresAt) {
      // The request that waited through Back: its step again, and its checks again (Back stopped the timer between two checks).
      showWallet(current);
      if (!timer && !checking) void poll(current);
      return;
    }
    stopWaiting();
    current = null;
    busy(true);
    say(w.starting);
    try {
      const turnstile = await personToken();
      const s = await api.post<Start>(`${base}/start`, { way, ...(turnstile ? { turnstile } : {}) });
      if (stopped) return;
      current = s;
      rememberLast(rpId, way);
      showWallet(s);
      void poll(s);
    } catch (e) {
      busy(false);
      showWays();
      say(e instanceof ApiError ? w.refusal(e.message, e.status) : e instanceof Error && e.message ? w.refusal(e.message, 0) : w.startFailed);
    }
  }

  function showWallet(s: Start) {
    const name = WALLETS[s.way].name;
    area.replaceChildren(backKey(), title(name), ...walletSteps(s, name));
    say(w.waitingFor(name));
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
    const open = (text: string, href: string, newTab = false) => h("a", { class: "n133s-btn n133s-primary", href, target: newTab ? "_blank" : undefined, rel: newTab ? "noopener" : undefined }, text);
    // The game's QR code of the link; the sheet's own words when there is no hook, or when the hook throws (a text longer than its code holds): never the
    // hook's message, and the other steps (the code to check, the link on this computer) stay.
    const qr = (text: string) => {
      const none = () => h("p", { class: "n133s-fine n133s-qr-none" }, w.openOnPhone(name));
      if (!options.qr) return none();
      let c: HTMLElement;
      try {
        c = options.qr(text);
        c.setAttribute("aria-label", w.qrLabel(name));
      } catch {
        return none();
      }
      return h("div", { class: "n133s-qr" }, c);
    };
    const only = h("p", { class: "n133s-fine" }, w.onlyYours(location.host));
    const comeBack = h("p", { class: "n133s-fine" }, w.comeBack(s.way === "berry" ? w.yourWallet : name));
    const onTouch = touch();
    // The swap key: only on a touch screen (a screen with a mouse has its "On this computer" link), and only when the game draws a QR code.
    const swap = onTouch && options.qr ? [h("button", { class: "n133s-btn n133s-quiet n133s-swap", type: "button", onclick: () => swapSide(s) }, swapped ? w.openHere : w.showQr)] : [];
    const qrSide = !onTouch || (swapped && swap.length > 0);
    // Under the QR code. At a touch screen the wallet is on another device; NanChat's link is for a camera on every screen.
    const scanned = (text: string) => h("p", { class: "n133s-text" }, onTouch && s.way !== "nanchat" ? w.scanOther(name) : text);
    if (s.way === "nautilus") {
      const code = h("p", { class: "n133s-text" }, w.checkCode, h("strong", { class: "n133s-signcode" }, s.code ?? ""));
      return qrSide ? [qr(s.link), scanned(w.scanWith(name)), code, only, ...swap] : [code, open(w.openApp(name), s.link), comeBack, ...swap];
    }
    if (s.way === "nanchat") {
      const here = h("p", { class: "n133s-fine" }, w.onComputer, h("a", { href: s.link, target: "_blank", rel: "noopener" }, w.openLink(name)));
      return qrSide ? [qr(s.link), scanned(w.scanCamera(name)), only, ...(onTouch ? swap : [here])] : [open(w.openApp(name), s.link, true), comeBack, only, ...swap];
    }
    const other = h("a", { class: "n133s-btn n133s-plain", href: s.walletLink ?? s.link }, w.anotherWallet);
    const here = h("p", { class: "n133s-fine" }, w.onComputer, h("a", { href: s.walletLink ?? s.link }, w.openLink(w.aWallet)));
    return qrSide ? [qr(s.link), scanned(w.scanWith(name)), only, ...(onTouch ? swap : [here])] : [open(w.openApp(name), s.link), other, comeBack, ...swap];
  }

  /** The request ended without a sign-in: say why, and offer a new one. */
  function again(s: Start, words: string) {
    current = null;
    keepFocus(() => area.replaceChildren(backKey(), title(WALLETS[s.way].name), h("div", { class: "n133s-keys" }, key(w.tryAgain, () => void choose(s.way), "primary"), key(w.otherWay, () => showWays()))));
    say(words);
  }

  async function poll(s: Start) {
    timer = undefined;
    if (stopped || current !== s) return;
    if (Date.now() > s.expiresAt + 5000) return again(s, w.expired);
    checking = true;
    try {
      const r = await api.post<{ status: string; address?: string }>(`${base}/check`, { id: s.id, way: s.way });
      if (stopped || current !== s) return;
      if (r.status === "signedin" && r.address) return done({ address: r.address, via: "wallet" });
      if (r.status === "elsewhere" || r.status === "used") return again(s, w.usedElsewhere);
      if (r.status === "expired") return again(s, w.expired);
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) say(w.tooManyChecks);
    } finally {
      checking = false;
    }
    timer = setTimeout(() => void poll(s), 2000);
  }

  function reset() {
    stopped = false;
    current = null;
    showWays();
  }

  showWays();
  if (passkeyOn)
    void passkeySupport().then((s) => {
      support = s;
      // Only the ways' screen depends on it: redraw it when it shows, with the focus on the same choice.
      if (!stopped && area.querySelector(".n133s-pk")) keepFocus(showWays);
    });

  return {
    node,
    stop() {
      stopped = true;
      stopWaiting();
    },
    reset,
  };
}
