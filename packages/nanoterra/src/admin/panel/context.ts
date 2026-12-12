// What every tab of the admin panel is given (PanelCtx) and what it gives back (TabView). The shell (./mount.ts) makes one context for the life of the
// page and hands it to each tab's view (./views/*.ts): the calls to the server, the game's looks and plays, the theme, the way to another tab, and the
// game's settings (GameState), read once and shared, so a switch pressed in one place shows everywhere at once (the header's Maintenance line, the Home,
// the Looks' rounds, the Settings).
//
// A tab's view is made once, the first time the owner signs in, and kept for the life of the page: a draft, a search, a filter, an open fold keep their
// state when the summary is read again (a payment check, a switch, a new sign-in). Signing out only takes the views off the page.

import type { Look } from "../../looks/look.js";
import type { Play } from "../../looks/play.js";
import type { AdminSummary } from "../store.js";
import type { GameState } from "../switches.js";
import type { Api } from "./api.js";
import type { MountOptions } from "./mount.js";
import type { TabId } from "./tabs.js";
import type { ThemeControl } from "./theme.js";

export type PanelCtx = {
  /** The game's admin routes (the handler's basePath: "/api/admin" by default). */
  api: Api;
  /** Everything the game gave `mountAdmin` (its own cards, the defaults file, the words about sign-ins…). */
  options: MountOptions;
  /** The game's looks now (its looks.json), as the game gave them. */
  looks: readonly Look[];
  /** The game's plays now (its plays.json), checked; none when it has none or the file is refused. */
  plays: readonly Play[];
  /** The panel's theme, its main key and the owner's own theme (Settings > Theme). */
  theme: ThemeControl;
  /**
   * Opens a tab. `focus` names a part of it to bring into view: first the tab's own `TabView.focus(part)` (Sales takes a filter: "paid_late"; Home takes
   * "sendback"), else the element of the tab with that id. A link from one tab to another uses this; the page's address never changes.
   */
  go(tab: TabId, focus?: string): void;
  /** Reads the summary again and draws every tab (or the gate, when the owner is no longer signed in). */
  reload(): Promise<void>;
  /** Draws every tab with a summary that a call already answered with (POST /check, POST /sendback), without reading it again. */
  draw(s: AdminSummary): void;
  /** Signs out of the ADMIN login only (the game's `signOut`), then shows the gate. */
  signOut(): Promise<void>;
  /** A look's body colour, while the game still has the look (for a dot or a picture); null for an item or a look that left the file. */
  colourOf(lookId: string): string | null;
  /** The game's settings as the server last said them; null until /game was read (or when it could not be read: the parts that need it stay out). */
  game(): GameState | null;
  /** Shares a state the server answered with (POST /game): every listener hears it. */
  setGame(state: GameState): void;
  /** Hears every new state. Returns the call that stops it. */
  onGame(listen: (state: GameState) => void): () => void;
};

/** A tab's content, made once by its factory (views/*.ts), placed in its tab panel, and drawn again at each summary. */
export type TabView = {
  el: HTMLElement;
  update(s: AdminSummary): void;
  /** Brings a named part into view (see PanelCtx.go); false when the tab has no such part. */
  focus?(part: string): boolean;
};

/** What the gate shows. The owner never sees the data while one of these shows (but "no-answer": a failed new read keeps the data drawn before). */
export type GateState =
  /** No admin login (401): the game's own sign-in (`MountOptions.signIn`). `message` is the server's line ("Sign in again: an admin sign-in counts for one day."). */
  | { kind: "signin"; message: string }
  /** A wallet that is not the game's owner signed in (403 other_address). */
  | { kind: "other"; address: string }
  /** A sign-in from Nanoterra, which proves no key (403 nanoterra). */
  | { kind: "nanoterra" }
  /** The game has no owner address yet (403 no_address). */
  | { kind: "no-address"; message: string }
  /** Any other refusal (403). */
  | { kind: "closed"; message: string }
  /** The server answered with an error (500 or another status). */
  | { kind: "error"; message: string }
  /** The server did not answer at all (a network fault). */
  | { kind: "no-answer" };

/** The gate (#n133-gate): the sign-in and its screens. `show` draws one state; `clear` empties it when the owner is signed in (the shell hides it then). */
export type GateView = { el: HTMLElement; show(state: GateState): void; clear(): void };

/** The game's settings, shared: the last state, and its listeners. */
export type GameHub = { get(): GameState | null; set(state: GameState): void; on(listen: (state: GameState) => void): () => void; clear(): void };

export function gameHub(): GameHub {
  let state: GameState | null = null;
  const listeners = new Set<(state: GameState) => void>();
  return {
    get: () => state,
    set(next) {
      state = next;
      for (const l of [...listeners]) l(next);
    },
    on(listen) {
      listeners.add(listen);
      return () => void listeners.delete(listen);
    },
    clear: () => listeners.clear(),
  };
}
