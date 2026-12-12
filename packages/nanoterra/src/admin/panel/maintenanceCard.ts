// The Maintenance row of /admin (Settings > Sometimes, first; the design's settings.html and settings-confirm.html): one switch, "Maintenance", with its
// "?" tip. A press saves at once on the game's own server (POST {api}/game { maintenance }), so the game's site shows players "Back soon" at once
// ("@nano133/nanoterra/maintenance"); the server then tells nanoterra.party. On closes the game, so it asks first: the confirm step under the row, "Keep it
// open" (the safe answer, first and focused) and "Close the game" (the danger key). Off saves at once.
//
// Whether nanoterra.party was told is said in the header's Maintenance line (./header.ts, with its "Tell again"); this row says why it was not, under the
// switch. While it was not told, the row tells it again by itself every 30 seconds (at most 10 times while the page is open): a press of the state the game
// already has, after a read of the server's state (another tab may have pressed since). No silent mismatch: the page always says.

import { MAINTENANCE_CARD, type GameState, type MaintenanceState } from "../switches.js";
import { adminIcon } from "./adminIcons.js";
import { ApiError, type Api } from "./api.js";
import { h } from "./dom.js";
import { MAINTENANCE_ROW } from "./settingsWords.js";
import { confirmStep, switchKey, tip } from "./ui.js";

/** How often the row tells nanoterra.party again while it was not told, and how many times at most while the page is open. */
export const RETELL_MS = 30_000;
export const RETELL_MAX = 10;

export type MaintenanceCard = {
  el: HTMLElement;
  /** Draws a state the server answered (a press here, the header's "Turn off", a new read). */
  set(state: GameState): void;
  /** The switch (a link from another tab brings it into view). */
  readonly key: HTMLButtonElement;
};

/**
 * The row for the settings `initial`. `onChange` hears each saved state (the header's Maintenance line follows it). `game`: the game's name for the
 * confirm's question ("Close Hive Run to players?"); default "the game".
 */
export function maintenanceCard(api: Api, initial: GameState, onChange?: (state: GameState) => void, game = "the game"): MaintenanceCard {
  let state = initial;
  let busy = false;
  let retells = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const W = MAINTENANCE_ROW;
  /** The state now (the panel makes the row only for a state that has it). */
  const ms = (): MaintenanceState => state.maintenance ?? { on: false, at: null, told: true, canTell: false };
  const sw = switchKey(W.title, ms().on, (next) => (next ? ask.open() : void send("off")));
  const said = h("span", { class: "adm-set-say", role: "status", "aria-live": "polite" });
  /** Why Nanoterra was not told: no client id and secret, or Nanoterra's own answer. Shown only while maintenance is on and not told. */
  const why = h("p", { class: "adm-muted adm-maint-why", role: "status", "aria-live": "polite" });
  const ask = confirmStep({
    id: "maint-ask",
    question: W.ask(game),
    line: W.line,
    safe: W.safe,
    danger: W.danger,
    dangerIcon: adminIcon("power", 18),
    trigger: sw.el,
    onDanger: () => send("on"),
  });
  const el = h("div", { class: "adm-block adm-maint" }, h("div", { class: "adm-set" }, h("span", { class: "adm-set-name" }, W.title), ...tip("maintenance", W.tip), said, sw.el), ask.el, why);

  const draw = () => {
    const m = ms();
    sw.set(m.on);
    // Turned on elsewhere (the header, another tab): nothing to ask any more.
    if (m.on && ask.isOpen) ask.close();
    const cannot = m.canTell === false && m.at !== null;
    why.textContent = !m.on || m.told ? "" : cannot ? MAINTENANCE_CARD.cannotTell : (m.error ?? "");
    why.hidden = !why.textContent;
  };

  const schedule = () => {
    clearTimeout(timer);
    if (ms().told || ms().canTell === false || retells >= RETELL_MAX) return;
    timer = setTimeout(() => {
      // A row that left the page (signed out: the shell empties the data) tells nothing more.
      if (!el.isConnected) return;
      retells++;
      void retell(true);
    }, RETELL_MS);
    // In Node (a test of the panel) the wait never holds the process open; a browser has no `unref`.
    (timer as { unref?: () => void }).unref?.();
  };

  async function send(to: "on" | "off", quiet = false) {
    if (busy) return;
    busy = true;
    sw.el.disabled = true;
    said.textContent = quiet ? "" : "Saving…";
    try {
      state = await api.post<GameState>("/game", { maintenance: to });
      said.textContent = quiet ? "" : "Saved.";
      onChange?.(state);
    } catch (e) {
      said.textContent = e instanceof ApiError ? e.message : "The game's server did not answer. Nothing was changed.";
    } finally {
      busy = false;
      sw.el.disabled = false;
      draw();
      schedule();
    }
  }

  /**
   * Tells nanoterra.party again: a press of the state the game has NOW. The row reads the server's state first: another tab (or another device) may have
   * pressed since this row last drew, and a retry of the state this row still shows would turn that press back. A newer press, or one that was told, is
   * only drawn.
   */
  async function retell(quiet = false) {
    if (busy) return;
    const seen = ms().at;
    let now: GameState;
    try {
      now = await api.get<GameState>("/game");
    } catch {
      return void send(ms().on ? "on" : "off", quiet);
    }
    if (now.maintenance && (now.maintenance.at !== seen || now.maintenance.told)) {
      state = now;
      onChange?.(state);
      draw();
      schedule();
      return;
    }
    await send(ms().on ? "on" : "off", quiet);
  }

  draw();
  // A page opened while Nanoterra was not told starts its tries.
  schedule();
  return {
    el,
    set(next) {
      state = next;
      draw();
      schedule();
    },
    key: sw.el,
  };
}
