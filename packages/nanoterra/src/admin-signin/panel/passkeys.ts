// The owner's passkeys in the browser (since 0.12.0): the "Passkey" way of the admin's sign-in, and the "Owner passkeys" card for /admin (`ownerPasskeys()`,
// a card for `mountAdmin`'s `cards`). A passkey is only a key to /admin: the money stays in the owner's wallet.
//
//   - Sign in: the passkey purse (the game's FROZEN scheme, the player sheet's) signs "ADMIN of <host>: sign in as <address> at <ms>"; the server lets it in
//     only while the passkey is linked to the game's address.
//   - Add: only with a WALLET admin session. A new passkey is made (or one the owner has is used), and it signs "Link this passkey to the ADMIN of <host>:
//     ...": the server writes the link only with both proofs, the wallet session and this signature.
//   - Remove: only with a wallet admin session; the passkey's admin sessions end too.
//
// The passkey code (@nano133/signin/passkey) and the purse's signing code (@nano133/signin/purse) are loaded only when a passkey is used: a game without
// passkeys never loads them. The seed lives in local variables of one press only: never in storage, a log, an error text or an address.

import type { NewPasskey, PasskeyScheme, PasskeySetup } from "@nano133/signin/passkey";
import { ApiError, createApi, type Api } from "../../admin/panel/api.js";
import { h } from "../../admin/panel/dom.js";
import { icon } from "../../admin/panel/icons.js";
import type { AdminCard } from "../../admin/panel/card.js";
import { previewHost } from "../../player-signin/host.js";
import { checkScheme } from "../../player-signin/scheme-check.js";
import { ADMIN_SIGNIN_BASE, adminLinkDomain, adminPasskeyDomain, type AdminPasskey } from "../types.js";

export type AdminPasskeyOptions = {
  /** The game's FROZEN passkey scheme: the same one the player sheet takes (see "/player-signin": checkScheme, schemeVector). */
  scheme: PasskeyScheme;
  /** The game's name: the device shows it next to a new passkey ("Coin Bees admin · 1 Nov 2026"). */
  name: string;
  /** The passkeys' relying party id: the game's domain. Default: the page's host name. */
  rpId?: string;
  /** Where the admin sign-in's routes are. Default "/api/admin-signin" (ADMIN_SIGNIN_BASE). */
  base?: string;
  /** The `fetch` to use (default: the page's). */
  fetch?: typeof fetch;
};

/** The answer of `POST {base}/passkeys` (and of a link or a removal). */
export type PasskeyList = { passkeys: AdminPasskey[]; limit: number; via: string; canChange: boolean; you: string };

/** What the owner reads when a passkey prompt fails, by the fault's code (@nano133/signin/passkey's PasskeyFault). */
export function passkeyFaultText(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code;
  const name = (e as { name?: unknown } | null)?.name;
  const c = typeof code === "string" ? code : name === "NotAllowedError" || name === "AbortError" ? "cancelled" : name === "SecurityError" ? "wrong-host" : name === "NotSupportedError" ? "unsupported" : name === "InvalidStateError" ? "exists" : "failed";
  if (c === "cancelled") return "The passkey was closed. Try again.";
  if (c === "no-prf" || c === "other-form" || c === "unsupported") return "This browser or device cannot use a passkey here. Use your wallet.";
  if (c === "not-a-purse") return "That passkey is not one of this game's. Choose another one.";
  if (c === "wrong-host") return "A passkey works only on the game's own address.";
  if (c === "exists") return "This device has a passkey for this game already. Press Use a passkey I have.";
  return "The passkey did not work. Try again.";
}

/** "Nov 23, 2026" (the admin's dates are en-US): a passkey's name in the list, and the date in a new passkey's name on the device. */
const dayText = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function setupOf(o: AdminPasskeyOptions): PasskeySetup {
  return { rpId: o.rpId ?? location.hostname, rpName: o.name, scheme: o.scheme, userName: `${o.name} admin · ${dayText(Date.now())}`, exclude: [] };
}

/** The faces of the card's block keys: the main key, and the danger key (a key that cannot be undone). */
const MAIN = " bk--main";
const DANGER = `${MAIN} nt-key--danger`;

const apiOf = (o: Pick<AdminPasskeyOptions, "base" | "fetch">): Api => createApi(o.base ?? ADMIN_SIGNIN_BASE, o.fetch ?? ((...a) => fetch(...a)));

/**
 * Signs in to /admin with a linked passkey: the device asks for the passkey, the purse signs the ADMIN text, the server checks the link. Resolves with the
 * passkey's address; throws an ApiError (the server's words) or a passkey fault (`passkeyFaultText`).
 */
export async function passkeyAdminSignIn(o: AdminPasskeyOptions & { turnstile?: string | null; signal?: AbortSignal }): Promise<{ address: string; linkedTo: string }> {
  checkScheme(o.scheme);
  const { openPasskey } = await import("@nano133/signin/passkey");
  const p = await openPasskey(setupOf(o), o.signal);
  const { signinBody } = await import("@nano133/signin/purse");
  return apiOf(o).post<{ address: string; linkedTo: string }>("/passkey", { ...signinBody(adminPasskeyDomain(location.host), p.seed), ...(o.turnstile ? { turnstile: o.turnstile } : {}) });
}

/**
 * The "Owner passkeys" card for /admin: the passkeys linked to the game's address, each named by the date it was added, "Add a passkey" and Remove (both
 * only with a wallet sign-in; Remove asks first). Give it to `mountAdmin`'s `cards`; it reads the list each time the owner signs in. The Settings tab shows
 * it as the "Passkeys" fold of the board, with the count of its passkeys (the panel's own classes: adm-list, adm-row, the block keys; no strip hash here,
 * the admin's painter draws the strips).
 *
 *   mountAdmin(el, { looks, signIn: adminSignIn({ passkeys: true, scheme, name }), signOut: adminSignOut(), cards: [ownerPasskeys({ scheme, name })] });
 */
export function ownerPasskeys(options: AdminPasskeyOptions): AdminCard {
  checkScheme(options.scheme);
  const api = apiOf(options);
  let list: PasskeyList | null = null;
  let prompt: AbortController | null = null;

  const status = h("p", { class: "adm-board-note passkey-status", role: "status", "aria-live": "polite" });
  const items = h("ul", { class: "adm-list passkey-list" });
  const note = h("p", { class: "adm-board-note" });
  const add = h("div", { class: "passkey-add" });
  const el = h(
    "section",
    { class: "owner-passkeys", "aria-labelledby": "n133-passkeys-title" },
    h("h2", { id: "n133-passkeys-title" }, "Passkeys"),
    h("p", { class: "adm-board-note" }, "Sign in with Face ID, Touch ID or your device PIN. A passkey cannot move money."),
    // A passkey belongs to one domain for good: one made on a preview address opens nothing after the move.
    previewHost(options.rpId ?? location.hostname) ? h("p", { class: "adm-board-note" }, "A passkey works on this address only. Add a new one when the game has its own domain.") : "",
    items,
    note,
    add,
    status,
  );
  el.hidden = true;

  const say = (text: string) => (status.textContent = text);
  /** A block key (`face`: " bk--main", the main key; `DANGER`, a key that cannot be undone). Its strip is its words, or its `name` (then its aria-label too). */
  const key = (text: string, onclick: () => void, face = "", name?: string) => h("button", { class: `bk bk--s${face}`, type: "button", strip: name ?? text, "aria-label": name, onclick }, text);
  const busy = (on: boolean) => {
    for (const b of Array.from(el.querySelectorAll("button"))) b.disabled = on;
    el.toggleAttribute("aria-busy", on);
  };
  const words = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : e && typeof e === "object" && ("code" in e || "name" in e) ? passkeyFaultText(e) : fallback);

  function draw() {
    if (!list) return;
    const l = list;
    items.replaceChildren(
      ...l.passkeys.map((p) => {
        const day = dayText(p.createdAt);
        const row = h("li", { class: "adm-row passkey-row" }, h("span", { class: "adm-row-main" }, h("b", {}, `Added ${day}`), p.address === l.you && l.via === "passkey" ? h("small", {}, "This passkey") : null));
        // Each Remove names its passkey for a screen reader ("Remove the passkey added Nov 23, 2026"), and so has a strip of its own.
        const b = key("Remove", () => confirmRemove(b, p.address), DANGER, `Remove the passkey added ${day}`);
        if (l.canChange) row.append(b);
        return row;
      }),
    );
    if (!l.passkeys.length) items.append(h("li", {}, "No passkey is linked yet."));
    // A line only where it says why a key is missing: a passkey's own session adds and removes nothing.
    note.textContent = l.canChange ? "" : `You signed in with ${l.via === "passkey" ? "a passkey" : "Nanoterra"}. Sign in with your wallet to add or remove a passkey.`;
    showAdd();
  }

  function showAdd() {
    if (!list?.canChange) return add.replaceChildren();
    const full = list.passkeys.length >= list.limit;
    const b = key("Add a passkey", () => chooseAdd());
    b.prepend(icon("key", 18));
    b.disabled = full;
    add.replaceChildren(b, full ? h("p", {}, `You have ${list.limit} passkeys. Remove one to add another.`) : "");
  }

  function chooseAdd() {
    say("");
    add.replaceChildren(
      h("p", {}, "Make a new passkey on this device, or use a passkey you have for this game."),
      h("div", { class: "nt-row" }, key("Make a new passkey", () => void makeNew(), MAIN), key("Use a passkey I have", () => void useMine()), key("Cancel", () => showAdd())),
    );
    add.querySelector("button")?.focus({ preventScroll: true });
  }

  /** Links the passkey of `seed`: it signs the LINK text, and the server writes the link with this wallet session. */
  async function linkSeed(seed: string) {
    const { signinBody } = await import("@nano133/signin/purse");
    list = await api.post<PasskeyList>("/passkey/link", signinBody(adminLinkDomain(location.host), seed));
    draw();
    say("Passkey added. It opens this admin page from now on.");
  }

  async function makeNew() {
    busy(true);
    say("Making a passkey… Follow your device.");
    prompt = new AbortController();
    try {
      const pk = await import("@nano133/signin/passkey");
      const made = await pk.makePasskey(setupOf(options), prompt.signal);
      await firstOpen(made, false);
    } catch (e) {
      busy(false);
      showAdd();
      say(words(e, "The passkey was not added. Try again."));
    }
  }

  /** The first use of a new passkey gives its seed. Where the browser allows one prompt per press, one more key finishes it. */
  async function firstOpen(made: NewPasskey, pick: boolean): Promise<void> {
    busy(true);
    say("Opening the new passkey…");
    prompt = new AbortController();
    const pk = await import("@nano133/signin/passkey");
    try {
      const p = await pk.firstUse(setupOf(options), made, prompt.signal, pick);
      await linkSeed(p.seed);
      busy(false);
    } catch (e) {
      busy(false);
      const code = (e as { code?: unknown } | null)?.code;
      if (code !== "cancelled" && code !== "failed") throw e;
      add.replaceChildren(h("p", {}, "Your passkey is made. Open it once to add it."), h("div", { class: "nt-row" }, key("Open the new passkey", () => void firstOpen(made, true).catch(fault), MAIN), key("Cancel", () => showAdd())));
      say("");
    }
  }

  function fault(e: unknown) {
    busy(false);
    showAdd();
    say(words(e, "The passkey was not added. Try again."));
  }

  async function useMine() {
    busy(true);
    say("Waiting for your passkey…");
    prompt = new AbortController();
    try {
      const pk = await import("@nano133/signin/passkey");
      const p = await pk.openPasskey(setupOf(options), prompt.signal);
      await linkSeed(p.seed);
      busy(false);
    } catch (e) {
      fault(e);
    }
  }

  /** Remove asks first, under its row: "Keep it" (first, with the focus; Escape too: it gives the focus back to Remove), then Remove as the danger key. */
  function confirmRemove(b: HTMLElement, address: string) {
    b.hidden = true;
    const keep = (): void => (ask.remove(), (b.hidden = false), b.focus());
    const ask = h(
      "div",
      { class: "adm-confirm", role: "group", "aria-label": "Remove this passkey?", onkeydown: (e) => (e as KeyboardEvent).key === "Escape" && keep() },
      h("h3", {}, "Remove this passkey?"),
      h("p", {}, "It cannot open this page any more, and its sign-ins end now."),
      h("div", { class: "nt-row" }, key("Keep it", keep), key("Remove", () => void remove(address), DANGER)),
    );
    b.after(ask);
    ask.querySelector("button")!.focus();
  }

  async function remove(address: string) {
    busy(true);
    say("Removing…");
    try {
      list = await api.post<PasskeyList>("/passkey/unlink", { address });
      busy(false);
      draw();
      say("Passkey removed.");
    } catch (e) {
      busy(false);
      draw();
      say(words(e, "The game's server did not answer. Nothing was changed."));
    }
  }

  async function refresh(): Promise<void> {
    prompt?.abort();
    prompt = null;
    try {
      list = await api.post<PasskeyList>("/passkeys");
      el.hidden = false;
      say("");
      draw();
    } catch {
      // No passkeys on this game (the route is off), or no session that may read them: the card does not show.
      list = null;
      el.hidden = true;
    }
  }

  return { el, refresh };
}
