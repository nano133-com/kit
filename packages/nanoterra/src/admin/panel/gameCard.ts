// The "Game switches" fold of /admin (Settings > Set once, open; the design's settings.html): four switches, "Nanoterra character", "Nanoterra sign-in",
// "Nanoterra emotes" and "Free play", and one three-way choice, "Friends list: Nanoterra / Your own / Off", each a short title with its "?" tip. A press saves
// at once (POST {api}/game, behind the same admin guard as every admin call) and the game reads the setting at run time, so the creator pushes and deploys
// nothing. The fold closes to a state tag: "Set here" once /admin set one of the five, "From defaults" while the game's own defaults hold them all. Nothing
// is posted until the owner presses (a key that posted all five would make the game's defaults lose for good).
//
// The short words are in ./settingsWords.ts; the long ones (../switches.ts: SWITCHES, FRIENDS_CHOICES) stay for the docs and the games' tests. The fold
// changes ONLY these five settings: never a look, a price or an order.

import { FRIENDS_CHOICES, pressOf, stateOf, type Friends, type GameState, type SwitchId } from "../switches.js";
import { ApiError, type Api } from "./api.js";
import { h } from "./dom.js";
import { SWITCH_WORDS } from "./settingsWords.js";
import { fold, key, stateTag, switchKey, tip, type SwitchKey } from "./ui.js";

export type GameSwitches = {
  /** The fold (details.adm-fold). */
  el: HTMLDetailsElement;
  /** Draws a state the server answered elsewhere (the header, the Paid rounds fold, a new read). */
  set(state: GameState): void;
};

/** The words of a failed press: the server's, or the one line for no answer. */
const failed = (e: unknown) => (e instanceof ApiError ? e.message : "The game's server did not answer. Nothing was changed.");

/**
 * The fold for the settings `initial`. It keeps its own state: a press shows "Saving…" on its row, then "Saved." or the server's words. `defaultsFile` is
 * where the game's defaults are written ("game.config.json": the state tag's tooltip). `onChange` hears each saved state (the panel shares it).
 */
export function gameSwitches(api: Api, initial: GameState, defaultsFile = "the game's own settings", onChange?: (state: GameState) => void): GameSwitches {
  let state = initial;
  const W = SWITCH_WORDS;
  const rows = new Map<SwitchId, { sw: SwitchKey; said: HTMLElement }>();
  const say = () => h("span", { class: "adm-set-say", role: "status", "aria-live": "polite" });

  /** A switch's row: its short title, its "?", the save line and the On/Off switch. */
  const switchRow = (id: SwitchId) => {
    const words = W[id];
    const said = say();
    const sw = switchKey(words.title, stateOf(id, state), () => void press(id));
    rows.set(id, { sw, said });
    return h("div", { class: "adm-set", "data-switch": id }, h("span", { class: "adm-set-name" }, words.title), ...tip(words.title, words.tip), said, sw.el);
  };

  // ---- the friends choice: a radio group of three keys (the arrow keys move between them and choose, as a radio group does) ----
  const order = Object.keys(FRIENDS_CHOICES) as Friends[];
  const friendsKeys = new Map<Friends, HTMLButtonElement>();
  const friendsSaid = say();
  const group = h("div", { class: "rs-seg", role: "radiogroup", "aria-label": W.friends.title });
  for (const id of order) {
    const k = key(W.friends.names[id], { variant: "s", strip: `Friends ${W.friends.names[id]}`, attrs: { role: "radio", "aria-checked": "false", "data-friends": id }, onclick: () => void choose(id) });
    k.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const next = order[(order.indexOf(id) + step + order.length) % order.length];
      friendsKeys.get(next)!.focus();
      void choose(next);
    });
    friendsKeys.set(id, k);
    group.append(k);
  }

  const f = fold(
    { id: "switches", title: W.title, open: true },
    h("p", { class: "adm-board-note" }, W.intro),
    switchRow("character"),
    switchRow("signin"),
    switchRow("emotes"),
    switchRow("freePlay"),
    h("div", { class: "adm-set adm-set--wrap", "data-switch": "friends" }, h("span", { class: "adm-set-name" }, W.friends.title), ...tip("the friends list", W.friends.tip), friendsSaid, group),
  );

  function draw() {
    for (const [id, row] of rows) row.sw.set(stateOf(id, state));
    for (const [id, k] of friendsKeys) {
      const on = state.friends === id;
      k.setAttribute("aria-checked", on ? "true" : "false");
      k.tabIndex = on ? 0 : -1;
      k.classList.toggle("is-on", on);
    }
    const set = Object.values(state.fromAdmin).some(Boolean);
    const tag = stateTag(set ? "ok" : "plain", set ? W.setHere : W.fromDefaults);
    tag.title = W.defaults(defaultsFile);
    f.setTag(tag);
  }

  async function press(id: SwitchId) {
    const row = rows.get(id)!;
    row.sw.el.disabled = true;
    row.said.textContent = "Saving…";
    try {
      state = await api.post<GameState>("/game", pressOf(id, state));
      row.said.textContent = "Saved.";
      draw();
      onChange?.(state);
    } catch (e) {
      row.said.textContent = failed(e);
    } finally {
      row.sw.el.disabled = false;
    }
  }

  async function choose(id: Friends) {
    if (state.friends === id) return;
    for (const k of friendsKeys.values()) k.disabled = true;
    friendsSaid.textContent = "Saving…";
    try {
      state = await api.post<GameState>("/game", { friends: id });
      friendsSaid.textContent = "Saved.";
      draw();
      onChange?.(state);
    } catch (e) {
      friendsSaid.textContent = failed(e);
    } finally {
      for (const k of friendsKeys.values()) k.disabled = false;
    }
  }

  draw();
  return {
    el: f.el,
    set(next) {
      state = next;
      draw();
    },
  };
}

/** The Game switches fold as one element (the 0.20 name of this part, kept for a page that draws it alone). */
export function gameCard(api: Api, initial: GameState, defaultsFile?: string, onChange?: (state: GameState) => void): HTMLElement {
  return gameSwitches(api, initial, defaultsFile, onChange).el;
}
