// The gate (#n133-gate): what a visitor who may not see the data gets, in one paper panel with a hanging sign (the design's gate.html). Signed out: "Sign in",
// three of the game's looks standing on the panel's top edge, the line that only the owner can sign in, then the game's own sign-in (`MountOptions.signIn`,
// the kit's adminSignIn: "Use my passkey", "or a wallet", the wallet tiles, the foot line) in `.gate-signin`. Refused or broken: the decision record's
// screens (section 4: gate-other-wallet, gate-nanoterra, gate-no-address, gate-closed, gate-error), each with its own "Sign out" or "Try again". No answer
// at all: one line under the header with "Try again" (gate-no-answer), and the data drawn before stays under it.

import { isOutfit, type Look } from "../../../looks/look.js";
import type { GateState, GateView, PanelCtx } from "../context.js";
import { adminIcon } from "../adminIcons.js";
import { h, shortAddress } from "../dom.js";
import { contrastRatio, parseColour } from "../theme.js";
import { key, lookPic, panel } from "../ui.js";

/** The guard's line for a visitor with no admin login at all: the gate's own lead says it already. Another 401 line (an expired sign-in) shows. */
const PLAIN_SIGNIN = "Sign in with your Nano address.";

/**
 * The three looks that stand on the Sign in panel: the game's outfits (an item has no body), those with a hat first, each group in looks.json's order.
 * `ground` and `edge`: the page's colour behind them (the theme's --ground) and the ink of their outline (--dlg-edge). Where the outline shows on the
 * ground (3:1, a light theme's dark ink), it carries every look, as the design draws them. Where it does not (a dark theme's ink on its dark ground), an
 * outfit whose body has under 2:1 against the ground would vanish, so it stays off. Fewer when the game has fewer outfits; none, no crowd.
 */
export function gateCrowd(looks: readonly Look[], ground?: string, edge?: string): Look[] {
  const behind = parseColour(ground ?? "");
  const ink = parseColour(edge ?? "");
  const outlined = behind !== null && ink !== null && contrastRatio(ink, behind) >= 3;
  const outfits = looks.filter(isOutfit).filter((l) => !behind || outlined || !parseColour(l.change.body) || contrastRatio(l.change.body, behind) >= 2);
  return [...outfits.filter((l) => l.change.hat), ...outfits.filter((l) => !l.change.hat)].slice(0, 3);
}

export function gateView(ctx: PanelCtx): GateView {
  const el = h("section", { id: "n133-gate", class: "adm-gate", "aria-live": "polite" });
  const signOutKey = () => h("div", { class: "nt-row" }, key("Sign out", { variant: "s", icon: adminIcon("signOut", 18), onclick: () => void ctx.signOut() }));
  const tryAgain = () => key("Try again", { variant: "s", icon: adminIcon("refresh", 18), onclick: () => void ctx.reload() });
  const screen = (title: string, ...body: (Node | null)[]) => {
    const p = panel({ id: "gate", title, heading: "h1" }, ...body);
    el.replaceChildren(p.el);
    return p.el;
  };

  return {
    el,
    show(state: GateState) {
      el.classList.toggle("adm-gate--line", state.kind === "no-answer");
      switch (state.kind) {
        case "signin": {
          const into = h("div", { class: "gate-signin" });
          const panelEl = screen("Sign in", h("p", {}, "Only the owner of this game's Nano address can sign in."), state.message && state.message !== PLAIN_SIGNIN ? h("p", { class: "nt-note" }, state.message) : null, into);
          // The game's own looks on the panel's top edge, drawn flat (lookPic): a signed-out page loads none of the game's own picture code for them.
          const style = el.ownerDocument.defaultView?.getComputedStyle(el);
          const crowd = gateCrowd(ctx.looks, style?.getPropertyValue("--ground"), style?.getPropertyValue("--dlg-edge"));
          if (crowd.length) panelEl.prepend(h("div", { class: "adm-crowd", "aria-hidden": "true" }, ...crowd.map((l) => lookPic(l))));
          ctx.options.signIn(into, () => void ctx.reload());
          return;
        }
        case "other":
          screen("This wallet is not the owner", h("p", {}, "You are signed in as ", h("span", { class: "nt-mono" }, shortAddress(state.address)), "."), signOutKey());
          return;
        case "nanoterra":
          screen("Use your wallet", h("p", {}, "A Nanoterra sign-in cannot open the admin."), signOutKey());
          return;
        case "no-address":
          // The guard's own line says what the heading says: the game's help line says what to do.
          screen("No owner address yet", h("p", {}, ctx.options.noAddressHelp ?? "Set the game's owner address, then deploy again."));
          return;
        case "closed":
          screen("This page is closed to you", h("p", {}, state.message), signOutKey());
          return;
        case "error":
          screen("Something went wrong", h("p", {}, state.message), h("div", { class: "nt-row" }, tryAgain()));
          return;
        case "no-answer":
          // A line, not a panel of its own: the data drawn before (if any) stays under it.
          el.replaceChildren(h("div", { class: "cd-panel" }, h("p", { role: "alert" }, "The game's server did not answer. Try again."), tryAgain()));
          return;
      }
    },
    clear() {
      el.classList.remove("adm-gate--line");
      el.replaceChildren();
    },
  };
}
