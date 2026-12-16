// The admin panel: sales, owned looks, players and the game's switches, from the game's own database. Only the game's owner can read them (the handler
// checks it on every call); this page only shows them. `mountAdmin(element, options)` draws the panel into `element`.
//
// The page (the design of 0.21.0, nano133-notes/kit-admin-facelift/final): the header (./header.ts: the game's sign, Live or Test mode, the Maintenance
// line, "Back to the game", "Sign out"), then five tabs (./tabs.ts: Home, Looks, Sales, Players, Settings), each drawn by its view (./views/*.ts) from one
// shared context (./context.ts). Before the owner is signed in, the gate (#n133-gate, ./views/gate.ts) shows instead of the data (#n133-data).
//
// Every view is made once, the first time the owner signs in, and kept for the life of the page: a new read of the summary draws them again and keeps
// the chosen tab, the Shelf's draft, a search and the Game card. Signing out takes them off the page (a signed-out page holds no data).

import type { Look } from "../../looks/look.js";
import { checkPlays, type Play } from "../../looks/play.js";
import type { AdminSummary } from "../store.js";
import type { GameState } from "../switches.js";
import { ApiError, createApi, type Api } from "./api.js";
import type { AdminCard } from "./card.js";
import { gameHub, type GateState, type PanelCtx, type TabView } from "./context.js";
import { h } from "./dom.js";
import { adminHeader } from "./header.js";
import { tabBar, type TabId } from "./tabs.js";
import { createTheme, type ThemeControl, type ThemeOption } from "./theme.js";
import { gateView } from "./views/gate.js";
import { homeView } from "./views/home.js";
import { looksView } from "./views/looks.js";
import { playersView } from "./views/players.js";
import { salesView } from "./views/sales.js";
import { settingsView } from "./views/settings.js";

export type MountOptions = {
  /** The game's looks now (its looks.json). The Looks tab starts from them. */
  looks: readonly Look[];
  /**
   * The game's plays now (its plays.json), or none. Given (also an empty list), the Looks tab has the Rounds under the tiles (with no play: "Your game sells
   * no rounds." and "Add a round"); not given, the game sells no rounds and has no Rounds panel. A round's sheet is in the same draft as the looks, and the Draft bar makes plays.json text to copy. With plays (or a play's orders in the
   * store), Settings has the Paid rounds fold. A file that checkPlays refuses shows no plays.
   */
  plays?: unknown;
  /** Draws the wallet sign-in of the game into `into` and calls `done` when the owner has signed in. Only a wallet signature opens the admin: use the game's admin scope. */
  signIn: (into: HTMLElement, done: () => void) => void;
  /** Signs out of the ADMIN login only (the game's own login, another person's perhaps, stays). */
  signOut: () => Promise<unknown>;
  /** Where the routes are (the handler's basePath). Default "/api/admin". */
  api?: string;
  /**
   * The panel draws the page's header: the game's name on a sign, and "Back to the game" to `back` (default "/"). Without it the game's own heading stays
   * above the panel (an admin.html of 0.20), and the panel's header keeps only the mode tag, the Maintenance line and "Sign out".
   */
  header?: { name: string; back?: string };
  /**
   * The game's default theme and its own themes (the design work's theme-format.md, section 7): one of the ten ("sunroom"), or `{ default, themes, mainKey }`.
   * `themes` are the game's own (`{ id, name, base, titleFont, colours }`, checked at mount: one that fails is left out with a console line), each with a
   * tile first in the picker; `default` is one of the ten or one of their ids; `mainKey` is the main key's colour ("#ffb51f", decision D1). The owner's
   * picks in this browser win over all three.
   */
  theme?: ThemeOption;
  /** What to tell a game that has no owner address yet. */
  noAddressHelp?: string;
  /** Where the game's default switches are written ("game.config.json"). */
  defaultsFile?: string;
  /** A picture of a look for the Looks tab and the Best sellers (default: a flat one). */
  lookPicture?: (look: Look) => Element;
  /** What the Draft bar's "?" says when the status gives no repository. */
  repoHelp?: string;
  /** What the "?" tip of Sign-ins (Settings) says about what the game keeps and for how long ("30 days"). Default: only the time, the rough country and a short browser name. */
  loginsNote?: string;
  /** The game offers its players a passkey (`@nano133/nanoterra/player-signin`): on a preview address (`*.workers.dev`) Home's "Notes from your game" and
   *  the Passkeys fold of Settings say that passkeys turn on with the game's own domain. */
  playerPasskeys?: boolean;
  /**
   * Cards of the game's own for the Settings tab, each a fold of "Set once" titled by its `h2` or `h3`: for example the owner's passkeys (`ownerPasskeys()` of
   * "@nano133/nanoterra/admin-signin/panel"; the fold "Passkeys"). Each card is made once and kept for the life of the page; its `refresh()` runs each time
   * the owner signs in.
   */
  cards?: readonly AdminCard[];
  /** The `fetch` to use (default: the page's). */
  fetch?: typeof fetch;
};

export type { AdminCard };

export type MountedAdmin = {
  /** Reads everything again and redraws. */
  reload(): Promise<void>;
  /** Resolves when the first read has been drawn (a test waits for it). */
  ready: Promise<void>;
  /** The panel's theme (the owner's choice in Settings, kept in this browser). */
  theme: Pick<ThemeControl, "choice" | "resolved" | "set" | "onChange">;
  /** Takes data-n133-theme off the page's <html>, and stops every listener of the panel. */
  destroy(): void;
};

/** The guard's refusal, as the gate's state. */
function gateOf(e: ApiError): GateState {
  if (e.status === 401) return { kind: "signin", message: e.message };
  if (e.status === 403 && e.body.signedInAs) return { kind: "other", address: String(e.body.signedInAs) };
  if (e.status === 403 && e.body.reason === "nanoterra") return { kind: "nanoterra" };
  if (e.status === 403 && e.body.reason === "no_address") return { kind: "no-address", message: e.message };
  if (e.status === 403) return { kind: "closed", message: e.message };
  return { kind: "error", message: e.message };
}

export function mountAdmin(root: HTMLElement, options: MountOptions): MountedAdmin {
  const api: Api = createApi(options.api ?? "/api/admin", options.fetch);
  root.classList.add("n133-admin", "nt-page", "adm");
  // Before the first read, so the gate is drawn in the chosen theme too.
  const theme = createTheme(root, options.theme);
  const plays: Play[] = (() => {
    try {
      return options.plays === undefined || options.plays === null ? [] : checkPlays(options.plays, options.looks);
    } catch {
      return [];
    }
  })();
  const game = gameHub();
  /** /game was read once: the settings are kept in the hub after that, and every POST /game answer updates them. */
  let gameRead = false;
  let signedIn = false;

  const ctx: PanelCtx = {
    api,
    options,
    looks: options.looks,
    plays,
    theme,
    go,
    reload: () => load(),
    draw: (s) => render(s),
    async signOut() {
      await options.signOut().catch(() => null);
      await load();
    },
    colourOf: (id) => options.looks.find((l) => l.id === id)?.change?.body ?? null,
    game: () => game.get(),
    setGame: (state) => game.set(state),
    onGame: (listen) => game.on(listen),
  };

  const header = adminHeader(ctx);
  const gate = gateView(ctx);
  const tabs = tabBar("overview");
  const data = h("section", { id: "n133-data", class: "adm-frame" });
  data.hidden = true;
  root.replaceChildren(h("div", { class: "adm-frame" }, header.el, gate.el, data));
  header.show(null);

  /** The five views, made at the first sign-in (a visitor's page makes none). */
  let views: Record<TabId, TabView> | null = null;
  function makeViews(): Record<TabId, TabView> {
    const made: Record<TabId, TabView> = { overview: homeView(ctx), cosmetics: looksView(ctx), orders: salesView(ctx), players: playersView(ctx), settings: settingsView(ctx) };
    for (const [id, v] of Object.entries(made) as [TabId, TabView][]) tabs.panels[id].append(v.el);
    return made;
  }

  function go(tab: TabId, focus?: string) {
    tabs.select(tab);
    if (!focus || views?.[tab].focus?.(focus)) return;
    const part = root.ownerDocument.getElementById(focus);
    if (!part || !tabs.panels[tab].contains(part)) return;
    part.scrollIntoView?.({ block: "start" });
    if (part.tabIndex >= 0 || part.hasAttribute("tabindex")) part.focus({ preventScroll: true });
  }

  /** Reads the game's settings until it worked once. A fault leaves the parts that need them out; the rest still shows. */
  async function readGame() {
    if (gameRead) return;
    try {
      const state = await api.get<GameState>("/game");
      gameRead = true;
      game.set(state);
    } catch {
      // The Game, Legal and Maintenance cards wait for the next read.
    }
  }

  function showGate(state: GateState) {
    signedIn = false;
    data.hidden = true;
    // A signed-out page holds no data: the views leave the page (they stay in memory, with their drafts, for the next sign-in).
    data.replaceChildren();
    header.show(null);
    gate.el.hidden = false;
    gate.show(state);
  }

  function render(s: AdminSummary) {
    const fresh = !signedIn;
    signedIn = true;
    // From Nanoterra's Admin key, and signed in already: the word has done its work. Left there, the gate after a sign-out would start a sign-in.
    if (typeof location === "object" && location.hash === "#from=nanoterra") history.replaceState(null, "", location.pathname + location.search);
    gate.el.hidden = true;
    gate.clear();
    views ??= makeViews();
    if (fresh) {
      data.replaceChildren(tabs.bar, ...Object.values(tabs.panels));
      tabs.select("overview");
      // The game's own cards read their data again at each sign-in.
      for (const c of options.cards ?? []) void Promise.resolve(c.refresh?.()).catch(() => undefined);
    }
    data.hidden = false;
    header.show(s);
    for (const v of Object.values(views)) v.update(s);
  }

  async function load(): Promise<void> {
    try {
      const s = await api.get<AdminSummary>("/summary");
      await readGame();
      render(s);
    } catch (e) {
      if (e instanceof ApiError) return showGate(gateOf(e));
      // No answer at all: the data already drawn (if any) stays; the line says so, with "Try again".
      gate.el.hidden = false;
      gate.show({ kind: "no-answer" });
    }
  }

  return {
    reload: () => load(),
    ready: load(),
    theme,
    destroy() {
      theme.destroy();
      game.clear();
    },
  };
}
