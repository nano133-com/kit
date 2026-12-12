// The Players tab of /admin (players.html of the design): every player who owns a look that a paid order gave them, or who has a paid round ready. One
// panel with the sign "Players": "Find a player" (an address or a look), the filter keys (All, Own a look, Round ready) and the sort (decision D5: looks
// owned or the address, each way) on one line, then the players in two columns of rows: the short address in monospace, the looks they own by name (or
// a tag "1 Extra round ready"), and a Copy key that copies the full address. Twelve rows at first, then "Show 12 more". It shows only what the summary
// gives (the player's address, their looks, their ready rounds) and sends nothing.

import type { AdminPlayer, AdminSummary } from "../store.js";
import type { TabView } from "./context.js";
import { h, shortAddress } from "./dom.js";
import { copyIconKey, filterKeys, key, panel, searchField, sortControl, sortRows, stateTag, type SortDir } from "./ui.js";

/** Whether a player matches a search: their address or the name or id of a look they own (or of a round they have ready). Pure. */
export function playerMatches(p: AdminPlayer, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return p.player.toLowerCase().includes(q) || [...p.looks, ...(p.ready ?? [])].some((l) => l.name.toLowerCase().includes(q) || l.id.toLowerCase().includes(q));
}

/** The filter keys: every player, the players who own a look, the players with a paid round ready. */
export type PlayerFilter = "all" | "own" | "ready";

/** Whether a player shows under a filter. Pure. */
export function playerFilter(p: AdminPlayer, f: PlayerFilter): boolean {
  if (f === "own") return p.looks.length > 0;
  if (f === "ready") return (p.ready ?? []).some((r) => r.ready > 0);
  return true;
}

/** What the list sorts by (decision D5): the number of looks a player owns, or the address. */
export type PlayerSort = "looks" | "address";

/**
 * The players in the order of `by`, ascending or descending. The address sorts as the summary does (code point by code point, "nano_13…" before
 * "nano_1b…"), so the address ascending is the summary's own order. Equal counts of looks keep the address order. Pure.
 */
export function playerSort(ps: readonly AdminPlayer[], by: PlayerSort, dir: SortDir): AdminPlayer[] {
  if (by === "looks") return sortRows(playerSort(ps, "address", "asc"), (p) => p.looks.length, dir);
  const place = new Map([...ps].sort((a, b) => (a.player < b.player ? -1 : a.player > b.player ? 1 : 0)).map((p, i) => [p, i]));
  return sortRows(ps, (p) => place.get(p) ?? null, dir);
}

/** The rows shown at first, and the rows each "Show 12 more" adds. */
export const PLAYERS_PAGE = 12;

/** One player: `li.adm-row` with the short address, the looks by name, a tag per round ready, and the Copy key of the full address. */
function playerRow(p: AdminPlayer): HTMLLIElement {
  const looks = p.looks.map((l) => l.name).join(", ");
  const ready = (p.ready ?? []).filter((r) => r.ready > 0);
  return h(
    "li",
    { class: "adm-row" },
    h(
      "span",
      { class: "adm-row-main" },
      h("b", { class: "nt-mono" }, shortAddress(p.player)),
      looks ? h("small", {}, looks) : null,
      ready.length ? h("span", { class: "adm-owns" }, ...ready.map((r) => stateTag("plain", `${r.ready.toLocaleString("en-US")} ${r.name} ready`))) : null,
    ),
    copyIconKey(p.player, `Copy ${p.player}`, "Copy the address"),
  );
}

/**
 * The Players tab: `h1.adm-sr` "Players", then the panel. The search, the filter, the sort and the rows shown stay while the summary is read again
 * (a payment check, a new sign-in); a new search, filter or sort starts again at the first twelve rows. With fewer than two players there is nothing
 * to find or sort: the field and the keys hide. With none: "Nobody owns a paid look yet."
 */
export function playersView(): TabView {
  let s: AdminSummary | null = null;
  /** The rows on the page now, each as its player's JSON. */
  let drawn: string[] = [];
  let query = "";
  let filter: PlayerFilter = "all";
  let by: PlayerSort = "address";
  let dir: SortDir = "asc";
  let shown = PLAYERS_PAGE;

  const again = () => {
    shown = PLAYERS_PAGE;
    draw();
  };
  const find = searchField({
    label: "Find a player",
    placeholder: "An address or a look",
    onInput(q) {
      query = q;
      again();
    },
  });
  const filters = filterKeys<PlayerFilter>({
    label: "Show players",
    keys: [
      { id: "all", words: "All" },
      { id: "own", words: "Own a look" },
      { id: "ready", words: "Round ready" },
    ],
    value: filter,
    onChange(id) {
      filter = id;
      again();
    },
  });
  const readyKey = filters.el.querySelector<HTMLElement>('[data-filter="ready"]')!;
  const sort = sortControl<PlayerSort>({
    label: "Sort the players",
    fields: [
      { id: "looks", words: "Looks owned", dir: "desc" },
      { id: "address", words: "Address", dir: "asc" },
    ],
    field: by,
    dir,
    onChange(field, way) {
      by = field;
      dir = way;
      again();
    },
  });
  const head = h("div", { class: "adm-listhead" }, filters.el, sort.el);
  const list = h("ul", { class: "adm-list adm-players" });
  const none = h("p", { class: "nt-note" });
  const more = key("Show 12 more", {
    variant: "s",
    strip: "Show 12 more",
    onclick: () => {
      const first = shown;
      shown += PLAYERS_PAGE;
      draw();
      // The key goes once every row shows: the focus moves to the first new row's Copy key, not to the page.
      if (foot.hidden) list.children[first]?.querySelector<HTMLElement>(".copy-key")?.focus();
    },
  });
  const foot = h("div", { class: "adm-foot" }, more);
  const box = panel({ id: "players", title: "Players" }, find.el, head, list, none, foot);
  const el = h("div", {}, h("h1", { class: "adm-sr" }, "Players"), box.el);

  function draw() {
    if (!s) return;
    const all = s.players;
    const tools = all.length >= 2;
    const rounds = (s.plays ?? []).length > 0 || all.some((p) => playerFilter(p, "ready"));
    // A search or a filter the owner cannot see must not hide a row: with the field and the keys gone, they start again.
    if (!tools && query) query = find.input.value = "";
    if (!tools || (!rounds && filter === "ready")) {
      filter = "all";
      filters.set("all");
    }
    find.el.hidden = !tools;
    head.hidden = !tools;
    readyKey.hidden = !rounds;
    filters.setCounts({ all: all.length, own: all.filter((p) => playerFilter(p, "own")).length, ready: all.filter((p) => playerFilter(p, "ready")).length });

    const rows = playerSort(
      all.filter((p) => playerFilter(p, filter) && playerMatches(p, query)),
      by,
      dir,
    );
    const page = rows.slice(0, shown);
    // The rows that stay as they were keep their elements (a Copy key's focus and its tick): a new read with the same players changes nothing, and
    // "Show 12 more" only adds rows. From the first row that differs on, the rows are drawn again.
    const sigs = page.map((p) => JSON.stringify(p));
    let same = 0;
    while (same < sigs.length && same < drawn.length && sigs[same] === drawn[same]) same++;
    while (list.children.length > same) list.lastElementChild!.remove();
    list.append(...page.slice(same).map(playerRow));
    drawn = sigs;
    list.hidden = !page.length;
    none.textContent = !all.length ? "Nobody owns a paid look yet." : query.trim() ? "No player matches your search." : "No player here.";
    none.hidden = page.length > 0;
    const rest = rows.length - page.length;
    foot.hidden = rest <= 0;
    more.textContent = `Show ${Math.min(rest, PLAYERS_PAGE).toLocaleString("en-US")} more`;
  }

  return {
    el,
    update(next) {
      s = next;
      draw();
    },
  };
}
