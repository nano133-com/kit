// The Looks tab (id "cosmetics"): the design's Looks screen (../shelf.ts shopView), the look tiles, their sheet, the game's rounds under them (a game that
// sells plays: ../rounds.ts) and the one Draft bar for looks.json and plays.json. The draft lives for the life of the page: it stays when the owner goes to
// another tab or the summary is read again. Nothing here calls the server.

import type { AdminSummary } from "../../store.js";
import type { GameState } from "../../switches.js";
import type { PanelCtx, TabView } from "../context.js";
import { shopView } from "../shelf.js";

export function looksView(ctx: PanelCtx): TabView {
  // The Rounds panel is for a game that passes `plays` (its plays.json, also an empty one: "Your game sells no rounds." and "Add a round"). A game that
  // passes none sells no rounds and gets no Rounds panel, as in 0.20.
  const shop = shopView({ looks: ctx.looks, plays: ctx.plays, rounds: ctx.options.plays !== undefined && ctx.options.plays !== null, picture: ctx.options.lookPicture, repoHelp: ctx.options.repoHelp });
  // Settings' "Sell lives and continues": off until the game's settings are read (a round's sheet offers no life or continue while it is off).
  const sellLives = (state: GameState | null) => shop.setSellLives(state?.legal?.sellLives === true);
  sellLives(ctx.game());
  ctx.onGame(sellLives);
  return {
    el: shop.el,
    update(s: AdminSummary) {
      shop.update({ orders: s.orders, players: s.players, plays: s.plays, repo: s.repo ?? null });
    },
    focus: (part) => shop.focus(part),
  };
}
