// The Players tab (players.html of the design): "Find a player", the filter keys and the sort (decision D5), the players in two columns of rows with a
// Copy key each, "Show 12 more". The tab is drawn by ../players.ts; it needs nothing of the context but the summary each draw gives it.

import type { PanelCtx, TabView } from "../context.js";
import { playersView as playersTab } from "../players.js";

export function playersView(_ctx: PanelCtx): TabView {
  return playersTab();
}
