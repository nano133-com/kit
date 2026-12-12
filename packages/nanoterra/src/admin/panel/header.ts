// The header of the admin panel (the design's home-busy and home-maint mocks; Nanoterra's own site pattern). At the left, the game's name on a sign and
// its mode tag ("Live" or "Test mode"); at the right, the way out: "Back to the game" ("Game" on a phone) and "Sign out". No box around it.
//
// While maintenance is on, one paper line takes the mode tag's place on every tab: the tag "Maintenance", "Players see “Back soon”.", since when, whether
// Nanoterra is told, and a plain "Turn off" key (a sun here would make two on each page), which saves at once through the same POST /game as the
// Settings switch. "Tell again" shows while Nanoterra is not told yet.
//
// The sign and "Back to the game" need the mount option `header` (the game's name, and the address to go back to). Without it the game's own heading
// stays above the panel, and the header keeps only what the panel must say itself: the mode tag, the Maintenance line and "Sign out". Signed out (the
// gate), the header shows only the sign and "Back to the game", and nothing at all without `header`.

import type { AdminSummary } from "../store.js";
import { MAINTENANCE_CARD, type GameState } from "../switches.js";
import { adminIcon } from "./adminIcons.js";
import { ApiError } from "./api.js";
import type { PanelCtx } from "./context.js";
import { h } from "./dom.js";
import { day, dayTime, time, type Clock } from "./format.js";
import { key, stateTag } from "./ui.js";

export type AdminHeader = {
  el: HTMLElement;
  /** Draws the header of a signed-in owner (`s`), or of the gate (null). */
  show(s: AdminSummary | null): void;
};

/** "On since 2:20 PM" today; "On since yesterday, 12:02 PM" or "On since Dec 9, 3:15 PM" before. `c`: the clock (a test gives its own). */
export function onSince(at: number | null, c: Clock = {}): string {
  if (at === null) return "On";
  return `On since ${day(at, c) === "Today" ? time(at, c) : dayTime(at, { ...c, mid: true })}`;
}

export function adminHeader(ctx: PanelCtx): AdminHeader {
  const own = ctx.options.header;
  let signedIn = false;
  let testMode = false;
  let busy = false;

  const sign = own ? h("p", { class: "cd-sign", translate: "no" }, own.name) : null;
  const mode = stateTag("ok", "Live");
  const id = h("div", { class: "adm-id" }, sign, mode);

  // The Maintenance line.
  const since = h("span", {});
  const told = h("span", {});
  const said = h("span", { role: "status" });
  // Its name is its words: a voice user says what they see ("click Tell again"). The line beside it says what is not told.
  const tellAgain = key("Tell again", { variant: "s", onclick: () => void retell() });
  const turnOff = key("Turn off", { variant: "s", icon: adminIcon("power", 18), aria: "Turn off maintenance", strip: "Turn off maintenance", onclick: () => void send("off") });
  const line = h(
    "section",
    { class: "cd-panel adm-state", "aria-label": "Maintenance" },
    stateTag("bad", "Maintenance"),
    h("p", { class: "adm-state-words" }, h("b", {}, "Players see “Back soon”."), h("small", { class: "adm-and" }, since, told, said)),
    tellAgain,
    turnOff,
  );

  const back = own
    ? key("Back to the game", {
        variant: "s",
        href: own.back ?? "/",
        icon: adminIcon("back", 18),
        aria: "Back to the game",
        words: [h("span", { class: "adm-hide-s" }, "Back to the game"), h("span", { class: "adm-show-s" }, "Game")],
      })
    : null;
  const out = key("Sign out", { variant: "s", class: "adm-out", icon: adminIcon("signOut", 18), aria: "Sign out", words: h("span", { class: "adm-hide-s" }, "Sign out"), onclick: () => void ctx.signOut() });
  const keys = h("nav", { class: "adm-top-keys", "aria-label": "Leave the admin" }, back, out);
  const el = h("header", { class: "adm-top" }, id, line, keys);

  function draw() {
    const m = ctx.game()?.maintenance;
    const on = signedIn && m?.on === true;
    el.hidden = !signedIn && !own;
    mode.hidden = !signedIn || on;
    mode.className = testMode ? "bk-tag nt-tag--warn" : "bk-tag nt-tag--ok";
    mode.textContent = testMode ? "Test mode" : "Live";
    id.hidden = !sign && mode.hidden;
    out.hidden = !signedIn;
    line.hidden = !on;
    if (!on || !m) return;
    since.textContent = onSince(m.at);
    told.textContent = m.told ? MAINTENANCE_CARD.told : MAINTENANCE_CARD.notTold;
    tellAgain.hidden = m.told || m.canTell === false;
    said.hidden = !said.textContent;
  }

  function settle(message: string) {
    said.textContent = message;
    busy = false;
    turnOff.disabled = false;
    tellAgain.disabled = false;
    draw();
  }

  async function send(to: "on" | "off") {
    if (busy) return;
    busy = true;
    turnOff.disabled = true;
    tellAgain.disabled = true;
    said.textContent = "";
    try {
      const state = await ctx.api.post<GameState>("/game", { maintenance: to });
      settle("");
      ctx.setGame(state);
    } catch (e) {
      settle(e instanceof ApiError ? e.message : "The game's server did not answer. Nothing was changed.");
    }
  }

  /**
   * Tells Nanoterra again, as the Settings card does: it reads the server's state first (another tab may have pressed since this page last drew it), and
   * sends the state the game has now only when nothing newer came.
   */
  async function retell() {
    if (busy) return;
    const seen = ctx.game()?.maintenance?.at ?? null;
    try {
      const now = await ctx.api.get<GameState>("/game");
      if (now.maintenance && (now.maintenance.at !== seen || now.maintenance.told)) return void ctx.setGame(now);
      await send(now.maintenance?.on === false ? "off" : "on");
    } catch {
      await send("on");
    }
  }

  ctx.onGame(draw);
  draw();
  return {
    el,
    show(s) {
      signedIn = s !== null;
      if (s) testMode = s.testMode;
      if (!s) said.textContent = "";
      draw();
    },
  };
}
