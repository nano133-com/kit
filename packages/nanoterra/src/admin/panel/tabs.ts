// The panel's five tabs: Home, Looks, Sales, Players and Settings (the design's words; the ids stay overview, cosmetics, orders, players and settings, so
// a game's links and tests keep working). Each tab is a small block key (`bk bk--s adm-tab`) with its icon and its word; the open one says
// aria-selected and takes the main key's face (the stylesheet). Real tabs (role tablist, tab and tabpanel): a press or the arrow keys, Home and End choose
// one, and only the chosen tab is in the Tab order. Every panel is made once and only hidden, so a draft, a search or a switch keeps its state when the
// owner goes to another tab and back. The choice lives in this page's memory only: the panel never writes the page's address (the host page owns it).
// No count on a tab: the tab's own page says its numbers.

import { adminIcon, type AdminIconName } from "./adminIcons.js";
import { h } from "./dom.js";
import { key } from "./ui.js";

export type TabId = "overview" | "cosmetics" | "orders" | "players" | "settings";

export const TABS: readonly { id: TabId; label: string; icon: AdminIconName }[] = [
  { id: "overview", label: "Home", icon: "home" },
  { id: "cosmetics", label: "Looks", icon: "looks" },
  { id: "orders", label: "Sales", icon: "sales" },
  { id: "players", label: "Players", icon: "players" },
  { id: "settings", label: "Settings", icon: "settings" },
];

export type TabBar = {
  /** The row of tabs (`nav.adm-tabs`, role tablist). */
  bar: HTMLElement;
  /** The panel of each tab (role tabpanel), empty: the caller fills it. */
  panels: Record<TabId, HTMLElement>;
  /**
   * Shows a tab. `focus` moves the keyboard to it (an arrow key does; a link from another tab does not). When the page was scrolled past the top of the
   * panels (a key at the foot of a long tab opened a short one), the tabs come back into view.
   */
  select(id: TabId, focus?: boolean): void;
  /** The tab that shows now. */
  readonly current: TabId;
};

export function tabBar(first: TabId = "overview"): TabBar {
  let current: TabId = first;
  const bar = h("nav", { class: "adm-tabs", role: "tablist", "aria-label": "Admin" });
  const buttons = {} as Record<TabId, HTMLButtonElement>;
  const panels = {} as Record<TabId, HTMLElement>;

  for (const t of TABS) {
    const b = key(t.label, { variant: "s", class: "adm-tab", icon: adminIcon(t.icon, 20), words: h("span", {}, t.label), attrs: { role: "tab", id: `n133-tab-${t.id}`, "aria-controls": `n133-panel-${t.id}` } });
    b.addEventListener("click", () => select(t.id));
    b.addEventListener("keydown", (e: KeyboardEvent) => {
      const i = TABS.findIndex((x) => x.id === t.id);
      const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null;
      if (next === null) return;
      e.preventDefault();
      select(TABS[(next + TABS.length) % TABS.length].id, true);
    });
    buttons[t.id] = b;
    bar.append(b);
    panels[t.id] = h("section", { class: `adm-tabpanel adm-tabpanel--${t.id}`, role: "tabpanel", id: `n133-panel-${t.id}`, "aria-labelledby": `n133-tab-${t.id}`, tabindex: 0 });
  }

  function select(id: TabId, focus = false) {
    current = id;
    for (const t of TABS) {
      const on = t.id === id;
      buttons[t.id].setAttribute("aria-selected", on ? "true" : "false");
      buttons[t.id].tabIndex = on ? 0 : -1;
      panels[t.id].hidden = !on;
    }
    if (focus) buttons[id].focus({ preventScroll: true });
    // The tabs do not stick to the top: a panel whose top is above the window brings the tabs back into view (only when it is on the page).
    const panel = panels[id];
    if (panel.isConnected && panel.getBoundingClientRect().top < 0) bar.scrollIntoView?.({ block: "start" });
  }

  select(first);
  return {
    bar,
    panels,
    select,
    get current() {
      return current;
    },
  };
}
