// The Looks screen of /admin (the Looks tab, id "cosmetics": ./views/looks.ts gives it the game's data): the game's looks as tiles drawn as the game
// draws them, filter keys with counts and a sort, the look sheet beside the tiles (in their place on a phone), the game's rounds under the tiles
// (./rounds.ts), and ONE Draft bar that makes the new looks.json and plays.json. It runs only in the creator's own browser, on the creator's own game. It
// changes NOTHING on the game: the new files are text to copy and put in the repository (there is no server call that writes looks or plays, on purpose).
// Their rules are in the package's looks path (../../looks).
//
// No edit mode. A press on a tile (or a round's "Change") opens its sheet, and each change goes into the draft at once: the tile hangs a "Changed" or "New"
// tag on its top edge, a removed look leaves a dashed "Removed" tile with "Put back", and the Draft bar says what changed ("1 change · Mint Cap: 25¢ to
// 50¢"). The draft lives in this page only: it stays when the owner goes to another tab or the summary is read again, and goes with "Start over".
// The markup is the design's mocks (nano133-notes/kit-admin-facelift/final/looks.html and look-edit.html, made by build/pages.mjs), so the stylesheet's
// rules (css/50-looks.css) apply to it unchanged.

import { diffLooks, removalProblems, type LooksDiff } from "../../looks/change.js";
import { looksJson, slugId } from "../../looks/json.js";
import { PRICE_LADDER, priceText, rungOf, rungUsd } from "../../looks/ladder.js";
import { COLOR_PATTERN, HATS, isOutfit, lookProblems, OUTFIT, SLOT_NAME_PATTERN, SLOTS_MAX, wearOf, type Change, type Hat, type Look, type Problem } from "../../looks/look.js";
import { PLAY_USES, PLAY_WAIT_DAYS, PLAY_WAIT_DAYS_MAX, type Play, type PlayUse } from "../../looks/play.js";
import { LIFE_USES } from "../legal.js";
import type { PlayStats } from "../store.js";
import { adminIcon, type AdminIconName } from "./adminIcons.js";
import { h, plural, shortAddress } from "./dom.js";
import { day, usd, xno } from "./format.js";
import { noRounds, noStats, notOnSale, notOnSaleWords, playsDiff, playsJson, playsPrompt, removedRoundRow, roundChangeWords, roundProblems, roundRow, soldPlays, USE_WORDS } from "./rounds.js";
import { aiPrompt, ownedIds, shelfStats, sumDecimals, type LookStats, type ShelfOrder } from "./shelfData.js";
import { chevron, confirmStep, dangerKey, filterKeys, key, lookPic, panel, roundPic, selectBox, sortControl, sortRows, stateTag, tip, uid, type SortDir, type SortField } from "./ui.js";

/**
 * What the Looks screen reads from the summary: the orders (what each look sold and earned), the players (who owns what), the rounds' numbers, and the
 * game's repository ("owner/repo" on GitHub, for "Open on GitHub").
 */
export type ShelfData = {
  orders: readonly (ShelfOrder & { xno?: string })[];
  players: readonly { player?: string; looks: { id: string; at?: number }[] }[];
  repo: string | null;
  /** What each round of plays.json has done (the summary's `plays`). */
  plays?: readonly PlayStats[];
};

/**
 * A look's flat picture, as the admin draws it (./ui.ts lookPic: the design's body, hat, wings, scarf or item): the SVG alone, with its two colours set on
 * it (--look-body, --look-hat). Its shapes take their fill and their ink from the admin's stylesheet inside a look's picture box (.adm-pic). It is the
 * default `fallback` of previewPicture: the box shows it until the game's own picture is drawn.
 */
export function lookPicture(l: Look): Element {
  const box = lookPic(l);
  const svg = box.querySelector("svg") as SVGSVGElement;
  for (const name of ["--look-body", "--look-hat"]) {
    const v = box.style.getPropertyValue(name);
    if (v) svg.style.setProperty(name, v);
  }
  return svg;
}

/**
 * A picture of a look on the real character, for the Looks tab (the mount option `lookPicture`). `load` gives the drawing function (a look to a PNG address,
 * or null), and is called once, the first time a picture is asked for: let it import your preview file dynamically, so Three.js loads only when the Looks
 * tab draws (this file never imports it; the game starter's src/client/admin.ts shows how). Until the picture is drawn, and when it cannot be (no WebGL, a
 * failure), the flat picture stays. `@nano133/nanoterra/character` has `createLookPreview` to make the drawing function.
 */
export function previewPicture(load: () => Promise<(l: Look) => Promise<string | null>>, fallback: (l: Look) => Element = lookPicture, size = 64): (l: Look) => Element {
  let ready: Promise<((l: Look) => Promise<string | null>) | null> | null = null;
  return (l) => {
    const box = h("span", { class: "shelf-preview" }, fallback(l));
    ready ??= load().catch(() => null);
    const look = copyLook(l);
    void ready
      .then((render) => (render ? render(look) : null))
      .then((src) => {
        if (!src) return;
        const img = h("img", { src, width: size, height: size, alt: `${l.name || "A look"} on the character` }) as HTMLImageElement;
        box.replaceChildren(img);
      })
      .catch(() => undefined);
    return box;
  };
}

/** A copy of a look that shares nothing with it: its wear slot, an outfit's change, its slots. */
const copyLook = (l: Look): Look => ({ id: l.id, name: l.name, priceUsd: l.priceUsd, ...(l.wear !== undefined ? { wear: l.wear } : {}), ...(l.change ? { change: { ...l.change } } : {}), ...(l.slots ? { slots: { ...l.slots } } : {}) });
const clone = (ls: readonly Look[]): Look[] => ls.map(copyLook);

/** The names of the slots that differ between two looks (added, removed or another value). */
function slotNamesChanged(before: Look, after: Look): string {
  const names = new Set([...Object.keys(before.slots ?? {}), ...Object.keys(after.slots ?? {})]);
  return [...names].filter((n) => (before.slots?.[n] ?? null) !== (after.slots?.[n] ?? null)).join(", ");
}

/** The colours the body colour offers after the game's own (the sheet shows the colours the game's looks use first, then these). */
export const BODY_COLOURS = ["#4aa8ff", "#3ddc97", "#ffcf5a", "#ff7a3d", "#ff5c8a", "#9b6bff", "#2b2d42", "#f4f1ea"] as const;

/** A hat's name as the sheet writes it. */
const HAT_WORDS: Record<Hat, string> = { cap: "Cap", beanie: "Beanie", crown: "Crown", tophat: "Top hat" };

/** The "?" beside "Price": what each step of the ladder is for ("1¢ a colour. …"). */
const LADDER_WORDS = PRICE_LADDER.map((r) => `${priceText(rungUsd(r))} ${r.for}.`).join(" ");

export type ShelfFilter = "all" | "sale" | "free" | "unsold";
/** The sorts of the 0.20 Shelf (shelfSort). The Looks tab sorts with a field and a direction: LookSortField. */
export type ShelfSort = "best" | "price-desc" | "price-asc" | "name" | "file";
/** What the Looks tab sorts by (decision D5): each has a direction, ascending or descending. */
export type LookSortField = "best" | "price" | "name" | "newest";

const FILTERS: readonly { id: ShelfFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "sale", label: "For sale" },
  { id: "free", label: "Free" },
  { id: "unsold", label: "Not sold yet" },
];
/** The Sort select (aria "Sort the looks") and the direction each field starts in. The default order is the design's: best selling first. */
export const LOOK_SORTS: readonly SortField<LookSortField>[] = [
  { id: "best", words: "Best selling", dir: "desc" },
  { id: "price", words: "Price", dir: "desc" },
  { id: "name", words: "Name", dir: "asc" },
  { id: "newest", words: "Newest", dir: "desc" },
];

/** Whether a look passes a filter. "Not sold yet": a look for sale that no paid order and no owner has. Pure, for the screen and its tests. */
export function shelfFilter(l: Look, f: ShelfFilter, s: LookStats | undefined): boolean {
  if (f === "sale") return l.priceUsd > 0;
  if (f === "free") return l.priceUsd === 0;
  if (f === "unsold") return l.priceUsd > 0 && !s?.paid && !s?.owners;
  return true;
}

/** The looks in a sort's order of the 0.20 Shelf (a new list; equal looks keep the file's order). Pure. The Looks tab uses lookSort. */
export function shelfSort(ls: readonly Look[], by: ShelfSort, stats: Map<string, LookStats>): Look[] {
  const place = new Map(ls.map((l, i) => [l, i]));
  const cents = (l: Look) => stats.get(l.id)?.paidCents ?? 0;
  const owners = (l: Look) => stats.get(l.id)?.owners ?? 0;
  const cmp: Record<ShelfSort, (a: Look, b: Look) => number> = {
    best: (a, b) => cents(b) - cents(a) || owners(b) - owners(a),
    "price-desc": (a, b) => b.priceUsd - a.priceUsd,
    "price-asc": (a, b) => a.priceUsd - b.priceUsd,
    name: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
    file: () => 0,
  };
  return [...ls].sort((a, b) => cmp[by](a, b) || place.get(a)! - place.get(b)!);
}

/**
 * The looks in the order of a sort field and a direction (a new list; equal looks keep their order in `ls`). "best": the money the look earned, then its
 * owners, then a look for sale before a free one. "price", "name" ("Look 2" before "Look 10"). "newest": `rank` (default: the place in `ls`; the screen
 * gives the place in looks.json, and a look new in the draft after every one of them). Pure, for the screen and its tests.
 */
export function lookSort(ls: readonly Look[], field: LookSortField, dir: SortDir, stats: Map<string, LookStats>, rank?: (l: Look) => number): Look[] {
  if (field === "name") return sortRows(ls, (l) => l.name, dir);
  if (field === "price") return sortRows(ls, (l) => (Number.isFinite(l.priceUsd) ? l.priceUsd : null), dir);
  if (field === "newest") {
    const place = new Map(ls.map((l, i) => [l, i]));
    return sortRows(ls, (l) => (rank ? rank(l) : place.get(l)!), dir);
  }
  // Stable sorts, the last key first: the order of a key holds where the keys before it are equal.
  const forSaleFirst = sortRows(ls, (l) => (l.priceUsd > 0 ? 0 : 1), "asc");
  const byOwners = sortRows(forSaleFirst, (l) => stats.get(l.id)?.owners ?? 0, dir);
  return sortRows(byOwners, (l) => stats.get(l.id)?.paidCents ?? 0, dir);
}

/** A price as a tile and its tag write it: "Free", "25¢", "$1", "No price" (a typed price that is not a number yet). */
const priceWords = (usd: number): string => (!Number.isFinite(usd) ? "No price" : usd === 0 ? "Free" : priceText(usd));

/** The colours a row of swatches offers: the game's own (in the order of its looks), then the kit's, `n` at most, and always `own` (the look's colour). */
function palette(own: string | undefined, game: readonly (string | undefined)[], n: number): string[] {
  const uniq = (cs: readonly (string | undefined)[]) => [...new Set(cs.filter((c): c is string => typeof c === "string" && COLOR_PATTERN.test(c)).map((c) => c.toLowerCase()))];
  const list = uniq([...game, ...BODY_COLOURS]).slice(0, n);
  const mine = own && COLOR_PATTERN.test(own) ? own.toLowerCase() : null;
  return mine && !list.includes(mine) ? [...list.slice(0, n - 1), mine] : list;
}

export type ShopOptions = {
  /** The game's looks now (its looks.json): the draft starts from them. */
  looks: readonly Look[];
  /** The game's plays now (its plays.json): the rounds' draft starts from them. */
  plays: readonly Play[];
  /** Draw the Rounds (a game that sells plays, or whose store has plays' orders). */
  rounds: boolean;
  /** The game's own picture of a look (the mount option `lookPicture`); default the flat one (./ui.ts lookPic). */
  picture?: (l: Look) => Element;
  /** What the Draft bar's "?" says to a game that gave no repository (the mount option `repoHelp`). */
  repoHelp?: string;
};

export type ShopView = {
  el: HTMLElement;
  /** Fresh numbers (each read of the summary): the draft, the open sheet, the filter and the sort stay. */
  update(d: ShelfData): void;
  /** Settings' "Sell lives and continues": while it is off, a round's sheet offers no life or continue, and a life shows "Not on sale". */
  setSellLives(on: boolean): void;
  /** Opens the sheet of a look or a round by its id (PanelCtx.go("cosmetics", id)); false when the draft has no such id. */
  focus(part: string): boolean;
};

const DEFAULT_REPO_HELP = "To get a link to your looks.json on GitHub, give the admin your repository (for example your-name/your-game).";
let resets = 0;

type Open = { kind: "look"; look: Look } | { kind: "round"; play: Play };

/** The Looks screen: the head, the tiles, the rounds, the sheet and the Draft bar. Nothing here calls the server. */
export function shopView(o: ShopOptions): ShopView {
  const LOOKS = o.looks;
  const PLAYS: Play[] = o.plays.map((p) => ({ ...p }));
  let draft = clone(LOOKS);
  let plays: Play[] = PLAYS.map((p) => ({ ...p }));
  let data: ShelfData = { orders: [], players: [], repo: null, plays: [] };
  let sellLives = false;
  let filter: ShelfFilter = "all";
  let sortField: LookSortField = "best";
  let sortDir: SortDir = "desc";
  /** The one look or round whose sheet is open, or none. */
  let open: Open | null = null;
  /** The open sheet's price is typed ("Other"), not a step of the ladder. Its folds' state. Each is reset when another sheet opens. */
  let otherPrice = false;
  let slotsOpen = false;
  let ownersOpen = false;

  // ---- The draft's facts ----

  const stats = () => shelfStats(data.orders, data.players);
  const owned = () => ownedIds(data.players);
  const statOf = (id: string) => data.plays?.find((s) => s.playId === id) ?? noStats(id);
  const isOriginalLook = (l: Look) => LOOKS.some((x) => x.id === l.id);
  const isOriginalPlay = (p: Play) => PLAYS.some((x) => x.id === p.id);
  /** A look that players own: its id, its wear slot and its slots stay, and it cannot be removed. */
  const ownedNow = (l: Look) => isOriginalLook(l) && owned().has(l.id);
  /** Free outfits in the draft: one must stay (every player starts with it). */
  const lastFree = (l: Look) => l.priceUsd === 0 && wearOf(l) === OUTFIT && draft.filter((x) => x.priceUsd === 0 && wearOf(x) === OUTFIT).length === 1;
  /** Why a look cannot be removed, or null. */
  const keepWhy = (l: Look) => (ownedNow(l) ? "Players own it, so it stays." : lastFree(l) ? "Keep one free outfit: every player starts with it." : null);
  /** The ids a new look or a new round must not take: every look's and every play's, before and in the draft, and every id a player owns. */
  const takenBy = (except: Look | Play | null) => [
    ...draft.filter((x) => x !== except).map((x) => x.id),
    ...plays.filter((x) => x !== except).map((x) => x.id),
    ...LOOKS.map((x) => x.id),
    ...PLAYS.map((x) => x.id),
    ...owned(),
  ];
  /** The order of "Newest": the place in looks.json; a look new in the draft comes after them, in the order it was added. */
  const born = new WeakMap<Look, number>();
  let births = 0;
  const rankOf = (l: Look) => {
    const i = LOOKS.findIndex((x) => x.id === l.id);
    return i >= 0 ? i : LOOKS.length + (born.get(l) ?? 0);
  };

  /**
   * The rows of a look's slots, as typed: a name can be typed twice (an object cannot hold it), so the rows are the draft's own truth while they are
   * changed, and the look's `slots` is made from them. A row with no name and no value is a row not filled in yet: it is not a slot.
   */
  const slotRows = new WeakMap<Look, [string, string][]>();
  const rowsOf = (l: Look): [string, string][] => slotRows.get(l) ?? Object.entries(l.slots ?? {});
  function setRows(l: Look, rows: [string, string][]) {
    slotRows.set(l, rows);
    const filled = rows.filter(([k, v]) => k !== "" || v !== "");
    if (filled.length) l.slots = Object.fromEntries(filled);
    else delete l.slots;
  }
  const gameHasSlots = () => [...LOOKS, ...draft].some((l) => Object.keys(l.slots ?? {}).length > 0 || rowsOf(l).length > 0);

  function lookIssues(): Problem[] {
    const dup: Problem[] = [];
    draft.forEach((l, i) => {
      const seen = new Set<string>();
      for (const [k] of rowsOf(l)) {
        if (k !== "" && seen.has(k)) dup.push({ look: i + 1, field: "slots", message: `looks.json, look ${i + 1}: the slot name "${k}" is used twice` });
        seen.add(k);
      }
    });
    const own = [...dup, ...lookProblems(draft)];
    return own.length ? own : removalProblems(LOOKS, draft, owned());
  }
  const roundIssues = (): string[] => (o.rounds ? roundProblems(plays, PLAYS, data.plays ?? [], draft) : []);
  const lookDiff = () => diffLooks(LOOKS, draft);
  const playDiff = () => playsDiff(PLAYS, plays);

  // ---- The pictures ----
  //
  // The game's own picture (a look on the real character) is drawn once for each look's text and kept: a new draw of the tiles puts the same picture back, and
  // a tile does not flash its flat picture first. The flat picture is drawn again each time (it costs nothing).
  const pictures = new Map<string, Element>();
  const pictureKey = (l: Look) => JSON.stringify([l.id, l.name, l.priceUsd, l.wear ?? null, l.change ?? null, l.slots ?? null]);
  function pic(l: Look, large = false): HTMLElement {
    const draw = o.picture;
    if (!draw) return lookPic(l, { large });
    const k = `${large ? "l" : "s"}${pictureKey(l)}`;
    let made = pictures.get(k);
    if (!made) {
      if (pictures.size > 200) pictures.clear();
      made = draw(l);
      pictures.set(k, made);
    }
    const kept = made;
    return lookPic(l, { large, draw: () => kept });
  }

  // ---- The page ----

  const headSign = h("h2", { class: "cd-sign", id: uid("h-looks"), tabindex: -1 }, "Looks");
  const filters = filterKeys<ShelfFilter>({ label: "Show looks", keys: FILTERS.map((f) => ({ id: f.id, words: f.label, count: 0 })), value: filter, onChange: (f) => ((filter = f), drawTiles()) });
  const sorter = sortControl<LookSortField>({ label: "Sort the looks", fields: LOOK_SORTS, field: sortField, dir: sortDir, onChange: (f, d) => ((sortField = f), (sortDir = d), drawTiles()) });
  const grid = h("div", { class: "adm-looks", role: "group", "aria-labelledby": headSign.id });
  const addTile = key("Add a look", { variant: "tile", class: "adm-look is-add", icon: adminIcon("plus", 26), words: h("b", {}, "Add a look"), onclick: () => addLook() });
  const rounds = o.rounds ? panel({ id: "rounds", title: "Rounds", class: "adm-rounds" }) : null;
  const addRoundKey = key("Add a round", { variant: "s", icon: adminIcon("plus", 18), onclick: () => addRound() });
  const sheet = h("section", { class: "cd-panel adm-panel adm-edit" });
  sheet.hidden = true;
  const bar = h("section", { class: "adm-draft", "aria-label": "Draft" });
  bar.hidden = true;
  const shop = h("div", { class: "adm-shop" }, h("div", { class: "adm-shop-head" }, headSign, filters.el, sorter.el), grid, rounds?.el ?? null, sheet, bar);
  const el = h("div", {}, h("h1", { class: "adm-sr" }, "Looks"), shop);
  // Escape closes the sheet (a "?" tip that is open takes it first).
  sheet.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented || !open) return;
    e.preventDefault();
    closeSheet();
  });

  /** The tile of each look and the "Put back" of each removed look, as last drawn: the focus goes back to them. */
  const tiles = new Map<Look, HTMLButtonElement>();
  const ghosts = new Map<string, HTMLButtonElement>();
  const changeKeys = new Map<Play, HTMLButtonElement>();
  const roundGhosts = new Map<string, HTMLButtonElement>();

  // ---- The tiles ----

  function drawTiles() {
    const st = stats();
    const bad = lookIssues();
    const diff = lookDiff();
    filters.setCounts({
      all: draft.length,
      sale: draft.filter((l) => shelfFilter(l, "sale", undefined)).length,
      free: draft.filter((l) => shelfFilter(l, "free", undefined)).length,
      unsold: draft.filter((l) => shelfFilter(l, "unsold", st.get(l.id))).length,
    });
    const shown = lookSort(
      draft.filter((l) => shelfFilter(l, filter, st.get(l.id))),
      sortField,
      sortDir,
      st,
      rankOf,
    );
    tiles.clear();
    ghosts.clear();
    const kids: HTMLElement[] = shown.map((l) => {
      const mark = diff.added.includes(l) ? "new" : diff.changed.some((c) => c.after === l) ? "changed" : null;
      const at = draft.indexOf(l) + 1;
      const tile = lookTile(l, st.get(l.id), mark, bad.filter((p) => p.look === at).length);
      tiles.set(l, tile);
      return tile;
    });
    for (const l of diff.removed) if (shelfFilter(l, filter, st.get(l.id))) kids.push(ghostTile(l));
    grid.replaceChildren(...(kids.length ? kids : [h("p", { class: "adm-looks-empty" }, "No look here.")]), addTile);
  }

  /** A look's tile: one block key with the game's picture on a flat field, the name, the price tag and "5 sold", and its tags on the top edge. */
  function lookTile(l: Look, s: LookStats | undefined, mark: "new" | "changed" | null, problems: number): HTMLButtonElement {
    const picked = open?.kind === "look" && open.look === l;
    const free = l.priceUsd === 0;
    const price = priceWords(l.priceUsd);
    const sold = Math.max(s?.paid ?? 0, s?.owners ?? 0);
    const count = sold ? `${sold} sold` : "Not sold yet";
    const tags: HTMLElement[] = [];
    if (mark === "new") tags.push(stateTag("info", "New", "adm-look-mark"));
    else if (mark === "changed") tags.push(stateTag("warn", "Changed", "adm-look-mark"));
    else if (picked && ownedNow(l)) tags.push(stateTag("plain", "Owned", "adm-look-mark"));
    if (problems) tags.push(stateTag("bad", plural(problems, "problem"), "adm-look-mark"));
    const name = l.name || "No name";
    return key(name, {
      variant: "tile",
      class: "adm-look",
      pressed: picked,
      aria: [name, price, free ? null : count, ...tags.map((t) => t.textContent)].filter(Boolean).join(", "),
      words: [
        tags.length ? h("span", { class: "adm-look-marks" }, ...tags) : null,
        pic(l),
        h("b", {}, name),
        h("span", { class: "adm-look-line" }, ...(free ? [stateTag("plain", "Free")] : [stateTag("sun", price), h("span", {}, count)])),
      ],
      onclick: () => (picked ? closeSheet() : openItem({ kind: "look", look: l })),
    });
  }

  /** A look the draft removed: a dashed tile with "Removed" on its edge and "Put back". (Removing does not ask: this tile undoes it.) */
  function ghostTile(l: Look): HTMLElement {
    const back = key("Put back", { variant: "s", aria: `Put back ${l.name}`, strip: "Put back", onclick: () => putBackLook(l) });
    ghosts.set(l.id, back);
    return h("div", { class: "adm-look adm-look--gone", role: "group", "aria-label": `${l.name}, removed` }, h("span", { class: "adm-look-marks" }, stateTag("plain", "Removed", "adm-look-mark")), lookPic(l), h("b", {}, l.name), back);
  }

  // ---- The rounds ----

  function drawRounds() {
    // Drawn for a game that passes plays, also an empty plays.json: "Your game sells no rounds." and "Add a round" start its first one (rounds-empty).
    if (!rounds) return;
    const diff = playDiff();
    changeKeys.clear();
    roundGhosts.clear();
    const rows = plays.map((p) => {
      const row = roundRow(p, { stat: statOf(p.id), mark: diff.added.includes(p) ? "new" : diff.changed.includes(p) ? "changed" : null, sellLives, onChange: () => openItem({ kind: "round", play: p }) });
      changeKeys.set(p, row.change);
      return row.el;
    });
    for (const p of diff.removed) {
      const row = removedRoundRow(p, () => putBackRound(p));
      roundGhosts.set(p.id, row.back);
      rows.push(row.el);
    }
    rounds.body.replaceChildren(rounds.sign, rows.length ? h("ul", { class: "adm-list" }, ...rows) : noRounds(), h("div", { class: "adm-foot" }, addRoundKey));
  }

  // ---- The sheet ----
  //
  // Built when it opens (and again when a change alters its fields: a hat, the wear slot, a slot row). A change of a field that keeps the fields (the name, a
  // price, a colour) only brings the live parts up to date (`syncs`): the field being typed in keeps the focus.

  let syncs: (() => void)[] = [];
  const syncSheet = () => syncs.forEach((s) => s());

  function drawSheet(focusKey?: string | null) {
    shop.classList.toggle("is-open", open !== null);
    sheet.hidden = open === null;
    syncs = [];
    if (!open) return void sheet.replaceChildren();
    if (open.kind === "look") lookSheet(open.look);
    else roundSheet(open.play);
    syncSheet();
    if (!focusKey) return;
    Array.from(sheet.querySelectorAll<HTMLElement>("[data-k]"))
      .find((e) => e.dataset.k === focusKey)
      ?.focus();
  }
  /** The control of the sheet that has the focus now (its data-k), to give the focus back after the sheet is built again. */
  const focusNow = (): string | null => {
    const a = document.activeElement as HTMLElement | null;
    return a && sheet.contains(a) ? (a.dataset?.k ?? null) : null;
  };

  /** The sheet's frame: the sign (the look's or the round's name) and Close, the picture and its facts, the fields, the keys. Returns the sign. */
  function shell(title: string, head: HTMLElement, fields: readonly (Node | null)[], keys: readonly (Node | null)[]): HTMLElement {
    const id = uid("h-edit");
    const sign = h("h2", { class: "cd-sign cd-sign--hang", id, tabindex: -1 }, title);
    const close = key("Close", { variant: "icon", class: "adm-close", icon: adminIcon("close", 20), onclick: () => closeSheet() });
    sheet.setAttribute("aria-labelledby", id);
    sheet.replaceChildren(h("div", { class: "nt-panel-in" }, h("div", { class: "adm-edit-top" }, sign, close), head, ...fields, h("div", { class: "nt-row" }, ...keys)));
    return sign;
  }

  /** "1.1677 XNO earned" and "≈ $1.25" from the paid orders of an id; null when it sold nothing. */
  function earned(id: string): HTMLElement | null {
    const paid = data.orders.filter((x) => x.status === "paid" && x.lookId === id);
    if (!paid.length) return null;
    return h("div", {}, h("b", { class: "adm-exact" }, `${xno(sumDecimals(paid.map((x) => x.xno ?? "0")))} XNO earned`), h("small", { class: "adm-usd" }, `≈ ${usd(sumDecimals(paid.map((x) => x.usd)))}`));
  }
  const factsOf = (main: string, sub?: string) => h("div", {}, h("b", {}, main), sub ? h("small", { class: "adm-muted" }, sub) : null);

  function lookFacts(l: Look): HTMLElement {
    if (!isOriginalLook(l)) return factsOf("New", "Not in your game yet");
    const money = earned(l.id);
    if (money) return money;
    if (l.priceUsd === 0) return factsOf("Free", wearOf(l) === OUTFIT ? "Every player starts with it" : undefined);
    return factsOf("Not sold yet");
  }

  /** A text field of the sheet: its label over it ("Name"). */
  function nameField(value: string, onInput: (v: string) => void): HTMLElement {
    const input = h("input", { class: "nt-field", type: "text", maxlength: 40, autocomplete: "off", "data-k": "name" });
    input.value = value;
    input.addEventListener("input", () => onInput(input.value));
    return h("label", { class: "adm-field" }, h("span", { class: "nt-label" }, "Name"), input);
  }

  /**
   * The price: the ladder's steps as block keys over radios (Free for a look, then 1¢ to $1), and "Other", which shows a field for any price (a price that
   * is not a step shows it at once). The "?" says what each step is for.
   */
  function priceField(about: string, free: boolean, get: () => number, set: (usd: number) => void): HTMLElement {
    const labelId = uid("l-price");
    const group = uid("price");
    const steps: { usd: number | null; words: string }[] = [...(free ? [{ usd: 0, words: "Free" }] : []), ...PRICE_LADDER.map((r) => ({ usd: rungUsd(r), words: priceText(rungUsd(r)) })), { usd: null, words: "Other" }];
    const typed = h("input", { class: "nt-field adm-price-other", type: "number", step: 0.0001, min: free ? 0 : 0.0001, max: 1000, inputmode: "decimal", "aria-label": `Price in US dollars of ${about}`, "data-k": "price-typed" });
    typed.addEventListener("input", () => set(typed.value === "" ? Number.NaN : Number(typed.value)));
    const isStep = (v: number) => (free && v === 0) || rungOf(v) !== undefined;
    const choices = steps.map((s) => {
      const input = h("input", { type: "radio", name: group, "data-k": `price:${s.words}` });
      input.addEventListener("change", () => {
        if (s.usd === null) {
          otherPrice = true;
          syncSheet();
          typed.focus();
          return;
        }
        otherPrice = false;
        set(s.usd);
      });
      return { s, input, label: h("label", { class: "bk bk--s", strip: `Price ${s.words}` }, input, s.words) };
    });
    syncs.push(() => {
      const v = get();
      const other = otherPrice || !isStep(v);
      for (const c of choices) {
        const on = c.s.usd === null ? other : !other && c.s.usd === v;
        c.input.checked = on;
        c.label.classList.toggle("is-on", on);
      }
      typed.hidden = !other;
      if (document.activeElement !== typed) typed.value = Number.isFinite(v) ? String(v) : "";
    });
    return h(
      "div",
      { class: "adm-field" },
      h("div", { class: "adm-field-head" }, h("span", { class: "nt-label", id: labelId }, "Price"), ...tip("the prices", LADDER_WORDS)),
      h("div", { class: "nt-row adm-ladder", role: "radiogroup", "aria-labelledby": labelId }, ...choices.map((c) => c.label)),
      typed,
    );
  }

  /** A row of colour swatches (round cel dots, not block keys): the one of the look is pressed. */
  function swatches(what: string, colours: readonly string[], now: () => string | undefined, pickColour: (c: string) => void, attrs: Record<string, string> = {}): HTMLElement {
    const buttons = colours.map((c) => {
      const b = h("button", { type: "button", class: "adm-swatch", "aria-label": `${what} ${c}`, "data-not-bk": "colour swatch: a round cel dot", "data-k": `${what}:${c}` }, h("span", {}));
      b.style.setProperty("--look-swatch", c);
      b.addEventListener("click", () => pickColour(c));
      return b;
    });
    syncs.push(() => {
      const mine = `${what}:${(now() ?? "").toLowerCase()}`;
      for (const b of buttons) b.setAttribute("aria-pressed", b.dataset.k === mine ? "true" : "false");
    });
    return h("div", { class: "adm-swatches", ...attrs }, ...buttons);
  }

  /** An outfit's look: the body colour, the hat (No hat, Cap, Beanie, Crown, Top hat) and the hat's colour. An item of another wear slot has neither. */
  function outfitFields(l: Look & { change: Change }): HTMLElement[] {
    const all = [...LOOKS, ...draft];
    const bodyId = uid("l-body");
    const hatId = uid("l-hat");
    // The hat's own colour first (as the design's sheet shows it), then the game's other hat colours, then the kit's.
    const hatColours = palette(l.change.hatColor, [l.change.hatColor, ...all.map((x) => x.change?.hatColor)], 6);
    const body = h(
      "div",
      { class: "adm-field", role: "group", "aria-labelledby": bodyId },
      h("span", { class: "nt-label", id: bodyId }, "Body colour"),
      swatches("Body colour", palette(l.change.body, all.map((x) => x.change?.body), 9), () => l.change.body, (c) => ((l.change.body = c), edited())),
    );
    const group = uid("hat");
    const choices = ([null, ...HATS] as (Hat | null)[]).map((x) => {
      const words = x ? HAT_WORDS[x] : "No hat";
      const input = h("input", { type: "radio", name: group, "data-k": `hat:${x ?? "none"}` });
      input.addEventListener("change", () => {
        if (x === null) {
          delete l.change.hat;
          delete l.change.hatColor;
        } else {
          l.change.hat = x;
          l.change.hatColor ??= hatColours[0];
        }
        edited();
      });
      return { x, input, label: h("label", { class: "bk bk--s", strip: `Hat ${words}` }, input, words) };
    });
    const hatSwatches = swatches("Hat colour", hatColours, () => l.change.hatColor, (c) => ((l.change.hatColor = c), edited()), { role: "group", "aria-label": "Hat colour" });
    syncs.push(() => {
      for (const c of choices) {
        const on = (l.change.hat ?? null) === c.x;
        c.input.checked = on;
        c.label.classList.toggle("is-on", on);
      }
      hatSwatches.hidden = !l.change.hat;
    });
    const hat = h("div", { class: "adm-field", role: "group", "aria-labelledby": hatId }, h("span", { class: "nt-label", id: hatId }, "Hat"), h("div", { class: "nt-row adm-choices" }, ...choices.map((c) => c.label)), hatSwatches);
    return [body, hat];
  }

  /**
   * "Worn as": the outfit (the character's colour and hat) or a wear slot of the game ("shovel", "charm"), or a new one, typed. Locked while players own the
   * look (it stays in its slot) and for the last free outfit. An outfit that becomes an item loses its colours; an item that becomes an outfit gets a blue body.
   */
  function wearField(l: Look, locked: string | null): HTMLElement[] {
    const now = wearOf(l);
    const slots = [...new Set([...LOOKS, ...draft].map(wearOf).filter((w) => w !== OUTFIT))].sort();
    const select = h(
      "select",
      { "data-k": "wear", ...(locked ? { disabled: true, title: locked } : {}) },
      h("option", { value: OUTFIT }, "Outfit"),
      ...slots.map((s) => h("option", { value: s }, s)),
      locked ? null : h("option", { value: "" }, "A new slot…"),
    );
    select.value = now;
    const fresh = h("input", { class: "nt-field", type: "text", maxlength: 24, autocapitalize: "none", spellcheck: "false", placeholder: "shovel", "aria-label": "Name of the new slot", "data-k": "wear-new" });
    fresh.hidden = true;
    select.addEventListener("change", () => {
      if (select.value !== "") return setWear(l, select.value);
      fresh.hidden = false;
      fresh.focus();
    });
    fresh.addEventListener("change", () => {
      const v = fresh.value.trim();
      if (v) setWear(l, v);
    });
    return [h("label", { class: "adm-field" }, h("span", { class: "nt-label" }, "Worn as"), selectBox(select)), fresh];
  }
  function setWear(l: Look, v: string) {
    if (v === OUTFIT) {
      delete l.wear;
      l.change ??= { body: BODY_COLOURS[0] };
    } else {
      l.wear = v;
      if (SLOT_NAME_PATTERN.test(v)) delete l.change;
    }
    edited();
    drawSheet("wear");
  }

  /** "Slots": the names and values (words or #rrggbb colours) the game reads, at most 8. Held while players own the look. Only for a game with slots. */
  function slotsFold(l: Look, locked: boolean): HTMLElement {
    const rows = rowsOf(l);
    const twice: HTMLElement[] = [];
    const list = rows.map(([name, value], r) => {
      const edit = (index: 0 | 1) => (e: Event) => {
        const cur = rowsOf(l);
        const v = (e.target as HTMLInputElement).value;
        cur[r] = index === 0 ? [v, cur[r][1]] : [cur[r][0], v];
        setRows(l, cur);
        edited();
      };
      const field = (index: 0 | 1, v: string, placeholder: string, label: string) => {
        const input = h("input", { class: "nt-field", type: "text", maxlength: index ? 40 : 24, placeholder, autocapitalize: "none", spellcheck: "false", "aria-label": label, "data-k": `slot:${r}:${index}`, disabled: locked });
        input.value = v;
        input.addEventListener("input", edit(index));
        return input;
      };
      const tag = stateTag("bad", "Used twice");
      twice.push(tag);
      const remove = key("Remove", {
        variant: "s",
        aria: `Remove slot ${name || r + 1} of ${l.name}`,
        strip: "Remove the slot",
        disabled: locked,
        onclick: () => {
          setRows(
            l,
            rowsOf(l).filter((_, i) => i !== r),
          );
          slotsOpen = true;
          edited();
          drawSheet("slot-add");
        },
      });
      return h("li", { class: "adm-row adm-slot" }, field(0, name, "name", `Name of slot ${r + 1} of ${l.name}`), field(1, value, "word or #rrggbb", `Value of slot ${r + 1} of ${l.name}`), tag, remove);
    });
    syncs.push(() => {
      const names = rowsOf(l).map(([k]) => k);
      twice.forEach((t, r) => (t.hidden = !(names[r] !== "" && names.indexOf(names[r]) < r)));
    });
    const add = key("Add a slot", {
      variant: "s",
      icon: adminIcon("plus", 18),
      disabled: locked || rows.length >= SLOTS_MAX,
      attrs: { "data-k": "slot-add" },
      onclick: () => {
        const cur = rowsOf(l);
        let n = cur.length + 1;
        while (cur.some(([k]) => k === `slot-${n}`)) n++;
        setRows(l, [...cur, [`slot-${n}`, ""]]);
        // The sheet is built again with the new row: the fold stays open around the rows being changed.
        slotsOpen = true;
        edited();
        drawSheet(`slot:${cur.length}:1`);
      },
    });
    const fold = h(
      "details",
      { class: "adm-owners adm-slots" },
      h("summary", { "data-not-bk": "fold: a text fold" }, "Slots", h("span", { class: "adm-muted" }, `${rows.length} of ${SLOTS_MAX}`), chevron()),
      list.length ? h("ul", { class: "adm-list" }, ...list) : null,
      locked ? h("p", { class: "adm-muted" }, "Players own it, so its slots stay.") : null,
      h("div", { class: "adm-foot" }, add),
    );
    fold.open = slotsOpen;
    fold.addEventListener("toggle", () => (slotsOpen = fold.open));
    return fold;
  }

  /** "Owned by 5 players": who owns the look (a short address and the day), newest first. Nothing for a look nobody owns. */
  function ownersFold(l: Look): HTMLElement | null {
    if (!isOriginalLook(l)) return null;
    const rows = data.players.filter((p) => p.looks.some((x) => x.id === l.id)).map((p) => ({ who: p.player ?? "", at: p.looks.find((x) => x.id === l.id)?.at ?? 0 }));
    if (!rows.length) return null;
    const fold = h(
      "details",
      { class: "adm-owners" },
      h("summary", { "data-not-bk": "fold: a text fold" }, `Owned by ${plural(rows.length, "player")}`, chevron()),
      h("ul", { class: "adm-list" }, ...sortRows(rows, (r) => r.at, "desc").map((r) => h("li", { class: "adm-row" }, h("span", { class: "adm-row-main" }, h("b", { class: "nt-mono" }, r.who ? shortAddress(r.who) : "A player")), r.at ? h("small", { class: "adm-usd" }, day(r.at)) : null))),
    );
    fold.open = ownersOpen;
    fold.addEventListener("toggle", () => (ownersOpen = fold.open));
    return fold;
  }

  function lookSheet(l: Look) {
    let sign: HTMLElement | null = null;
    const locked = keepWhy(l);
    const head = h("div", { class: "adm-edit-head" }, pic(l, true), lookFacts(l));
    // The picture follows the look: the flat one at once, the game's own a moment after the last change (a colour tried on draws once, not at every press).
    let drawn = pictureKey(l);
    let later: ReturnType<typeof setTimeout> | undefined;
    syncs.push(() => {
      if (sign) sign.textContent = l.name || "No name";
      if (pictureKey(l) === drawn) return;
      drawn = pictureKey(l);
      clearTimeout(later);
      const swap = () => head.firstElementChild?.replaceWith(pic(l, true));
      if (o.picture) later = setTimeout(swap, 150);
      else swap();
    });
    const name = nameField(l.name, (v) => {
      l.name = v;
      if (!isOriginalLook(l)) l.id = slugId(v, takenBy(l));
      edited();
    });
    const price = priceField(l.name, true, () => l.priceUsd, (v) => ((l.priceUsd = v), edited()));
    const outfit = isOutfit(l) ? l : null;
    const done = key("Done", { variant: "s", icon: adminIcon("check", 18), onclick: () => closeSheet() });
    const dup = key("Duplicate", { variant: "s", onclick: () => addLook(l) });
    const remove = key("Remove", { variant: "s", onclick: () => (keepWhy(l) ? undefined : removeLook(l)) });
    syncs.push(() => {
      const why = keepWhy(l);
      if (why) remove.setAttribute("aria-disabled", "true");
      else remove.removeAttribute("aria-disabled");
      remove.title = why ?? "";
    });
    sign = shell(
      l.name || "No name",
      head,
      [name, price, ...(outfit ? outfitFields(outfit) : []), ...wearField(l, ownedNow(l) ? "Players own it, so it stays." : locked), gameHasSlots() ? slotsFold(l, ownedNow(l)) : null, ownersFold(l)],
      [done, dup, remove],
    );
  }

  function roundSheet(p: Play) {
    let sign: HTMLElement | null = null;
    const picture = roundPic(p);
    picture.classList.add("adm-pic--l");
    const money = isOriginalPlay(p) ? earned(p.id) : null;
    const head = h("div", { class: "adm-edit-head" }, picture, !isOriginalPlay(p) ? factsOf("New", "Not in your game yet") : (money ?? factsOf("Not sold yet")));
    syncs.push(() => sign && (sign.textContent = p.name || "No name"));
    const name = nameField(p.name, (v) => {
      p.name = v;
      if (!isOriginalPlay(p)) p.id = slugId(v, takenBy(p));
      edited();
    });
    const price = priceField(p.name, false, () => p.priceUsd, (v) => ((p.priceUsd = v), edited()));
    // A life or a continue is offered only while Settings sells them; a round that has one keeps it, with "Not on sale".
    const uses = PLAY_USES.filter((u) => sellLives || !LIFE_USES.includes(u) || u === p.use);
    const select = h("select", { "data-k": "use" }, ...uses.map((u) => h("option", { value: u }, USE_WORDS[u])));
    select.value = p.use;
    select.addEventListener("change", () => {
      p.use = select.value as PlayUse;
      edited();
      drawSheet("use");
    });
    const use = h("label", { class: "adm-field" }, h("span", { class: "nt-label" }, "What it buys"), selectBox(select));
    const off = notOnSale(p, sellLives) ? h("div", { class: "adm-field-head" }, stateTag("plain", "Not on sale"), ...tip("Not on sale", notOnSaleWords(p))) : null;
    const days = h("input", { class: "nt-field adm-days", type: "number", min: 1, max: PLAY_WAIT_DAYS_MAX, step: 1, inputmode: "numeric", "data-k": "days" });
    days.value = String(p.useWithinDays ?? PLAY_WAIT_DAYS);
    days.addEventListener("input", () => {
      p.useWithinDays = days.value === "" ? Number.NaN : Number(days.value);
      edited();
    });
    const within = h("label", { class: "adm-field" }, h("span", { class: "nt-label" }, "Use within (days)"), days);
    const done = key("Done", { variant: "s", icon: adminIcon("check", 18), onclick: () => closeSheet() });
    const remove = key("Remove", { variant: "s", onclick: () => removeRound(p) });
    sign = shell(p.name || "No name", head, [name, price, use, off, within], [done, remove]);
  }

  // ---- Opening, closing, adding, removing ----

  function openItem(next: Open, focusKey?: string) {
    open = next;
    otherPrice = false;
    slotsOpen = false;
    ownersOpen = false;
    drawTiles();
    drawRounds();
    drawBar();
    drawSheet(focusKey);
    if (!focusKey) sheet.querySelector<HTMLElement>(".cd-sign")?.focus({ preventScroll: true });
    sheet.scrollIntoView?.({ block: "nearest" });
  }

  function closeSheet() {
    const was = open;
    open = null;
    otherPrice = false;
    drawTiles();
    drawRounds();
    drawSheet();
    const back = was?.kind === "look" ? tiles.get(was.look) : was?.kind === "round" ? changeKeys.get(was.play) : undefined;
    const to = back ?? headSign;
    to.focus({ preventScroll: true });
    to.scrollIntoView?.({ block: "nearest" });
  }

  /** After each change of the draft: the tiles, the rounds, the Draft bar and the sheet's live parts. */
  function edited() {
    drawTiles();
    drawRounds();
    drawBar();
    syncSheet();
  }

  function addLook(from?: Look) {
    const name = from ? `${from.name} copy`.slice(0, 40) : "New look";
    const base: Look = from ? { ...copyLook(from), id: "", name } : { id: "", name, priceUsd: 0.05, change: { body: BODY_COLOURS[0] } };
    // An id that a player owns is never given to a new look (even when that look is not in looks.json now): the new look would be what the owners own.
    base.id = slugId(name, takenBy(base));
    born.set(base, ++births);
    const at = from ? draft.indexOf(from) + 1 : draft.length;
    draft = [...draft.slice(0, at), base, ...draft.slice(at)];
    openItem({ kind: "look", look: base }, "name");
    sheet.querySelector<HTMLInputElement>('[data-k="name"]')?.select?.();
  }

  function removeLook(l: Look) {
    draft = draft.filter((x) => x !== l);
    open = null;
    drawAll();
    (ghosts.get(l.id) ?? headSign).focus({ preventScroll: true });
  }

  /** Puts a removed look (as the game has it) back in its place of looks.json. */
  function putBackLook(l: Look) {
    const rank = (x: Look) => {
      const i = LOOKS.findIndex((y) => y.id === x.id);
      return i < 0 ? Number.POSITIVE_INFINITY : i;
    };
    const at = draft.findIndex((x) => rank(x) > rank(l));
    const back = copyLook(l);
    draft = at < 0 ? [...draft, back] : [...draft.slice(0, at), back, ...draft.slice(at)];
    edited();
    tiles.get(back)?.focus({ preventScroll: true });
  }

  function addRound() {
    // "Extra round": the default name (the decision record's critic-rounds-default-name).
    const p: Play = { id: slugId("Extra round", takenBy(null)), name: "Extra round", priceUsd: 0.05, use: "round" };
    plays = [...plays, p];
    openItem({ kind: "round", play: p }, "name");
    sheet.querySelector<HTMLInputElement>('[data-k="name"]')?.select?.();
  }

  function removeRound(p: Play) {
    plays = plays.filter((x) => x !== p);
    open = null;
    drawAll();
    (roundGhosts.get(p.id) ?? headSign).focus({ preventScroll: true });
  }

  function putBackRound(p: Play) {
    const rank = (x: Play) => {
      const i = PLAYS.findIndex((y) => y.id === x.id);
      return i < 0 ? Number.POSITIVE_INFINITY : i;
    };
    const at = plays.findIndex((x) => rank(x) > rank(p));
    const back = { ...p };
    plays = at < 0 ? [...plays, back] : [...plays.slice(0, at), back, ...plays.slice(at)];
    edited();
    changeKeys.get(back)?.focus({ preventScroll: true });
  }

  function startOver() {
    draft = clone(LOOKS);
    plays = PLAYS.map((p) => ({ ...p }));
    open = null;
    otherPrice = false;
    drawAll();
    headSign.focus({ preventScroll: true });
  }

  // ---- The Draft bar ----
  //
  // The tab's one save, sticky at the bottom of a wide screen: "Draft · 1 change · Mint Cap: 25¢ to 50¢", the "?" (what a draft is), "Fix these first" when
  // the draft has a mistake, then Start over (a danger key: it asks first, "Keep my changes" before "Start over"), Copy for my AI, Open on GitHub, and the
  // copy keys of the files that changed: Copy plays.json, then Copy looks.json (the sun, last). Nothing here shows while the draft is the game's own.

  function lookChangeWords(d: LooksDiff): string[] {
    const priceOf = (v: number) => (v === 0 ? "Free" : Number.isFinite(v) ? priceText(v) : "no price");
    const hatOf = (l: Look) => (l.change?.hat ? HAT_WORDS[l.change.hat] : "no hat");
    const changed = d.changed.map((c) => {
      const parts = c.fields
        .filter((f) => !(f === "hatColor" && c.fields.includes("hat")))
        .map((f) => {
          if (f === "name") return `renamed from “${c.before.name}”`;
          if (f === "priceUsd") return `${priceOf(c.before.priceUsd)} to ${priceOf(c.after.priceUsd)}`;
          if (f === "body") return "body colour";
          if (f === "hat") return `${hatOf(c.before)} to ${hatOf(c.after)}`;
          if (f === "hatColor") return "hat colour";
          if (f === "wear") return `worn as ${wearOf(c.before)} to ${wearOf(c.after)}`;
          return `slots (${slotNamesChanged(c.before, c.after)})`;
        });
      return `${c.after.name || "No name"}: ${parts.join(", ")}`;
    });
    return [...d.added.map((l) => `New: ${l.name || "No name"}`), ...changed, ...d.removed.map((l) => `Removed: ${l.name}`)];
  }

  /** A block key that copies text: its words say "Copied" (or "Copy failed") for a moment, and a hidden line says it to a screen reader. */
  function copyText(label: string, icon: AdminIconName, text: () => string, o: { main?: boolean; disabled: boolean; title?: string }): HTMLButtonElement {
    const words = h("span", {}, label);
    const said = h("span", { class: "adm-sr", role: "status" });
    let timer: ReturnType<typeof setTimeout> | undefined;
    return key(label, {
      variant: o.main ? ["s", "main"] : "s",
      icon: adminIcon(icon, 18),
      words: [words, said],
      disabled: o.disabled,
      title: o.title,
      onclick: async () => {
        let ok = true;
        try {
          await navigator.clipboard.writeText(text());
        } catch {
          ok = false;
        }
        words.textContent = said.textContent = ok ? "Copied" : "Copy failed";
        clearTimeout(timer);
        timer = setTimeout(() => {
          words.textContent = label;
          said.textContent = "";
        }, 1500);
      },
    });
  }

  function drawBar() {
    const bad = [...lookIssues().map((p) => p.message), ...roundIssues()];
    const ld = lookDiff();
    const pd = o.rounds ? playDiff() : { added: [], changed: [], removed: [] };
    const looksN = ld.added.length + ld.changed.length + ld.removed.length;
    const playsN = pd.added.length + pd.changed.length + pd.removed.length;
    bar.hidden = looksN + playsN === 0 && !bad.length;
    if (bar.hidden) return void bar.replaceChildren();
    const words = [...lookChangeWords(ld), ...roundChangeWords(pd, PLAYS)];
    const detail = words.length > 3 ? `${words.slice(0, 3).join("; ")}; and ${words.length - 3} more` : words.join("; ");
    const ready = !bad.length;
    const files = [looksN ? "looks.json" : null, playsN ? "plays.json" : null].filter((f): f is string => f !== null);
    const lead = files.length
      ? `The draft lives in this page only, and it is lost when you leave. Copy ${files.join(" and ")}, paste ${files.length > 1 ? "each over its file" : "it over the file"} in your repo, then push. Your game changes after the push.`
      : "The draft lives in this page only, and it is lost when you leave.";
    const start = dangerKey("Start over", { attrs: { "aria-expanded": "false" } });
    const confirm = confirmStep({
      id: `draft-reset-${++resets}`,
      question: "Start over?",
      line: "Every change in this draft goes. Nothing in your game changes.",
      safe: "Keep my changes",
      danger: "Start over",
      trigger: start,
      onDanger: () => startOver(),
    });
    start.addEventListener("click", () => (confirm.isOpen ? confirm.close() : confirm.open()));
    const looksText = () => looksJson(draft);
    const playsText = () => playsJson(plays);
    const prompt = () =>
      [
        looksN ? aiPrompt(looksText(), ld, [...owned()].sort(), LOOKS) : null,
        playsN ? playsPrompt(playsText(), pd, soldPlays(PLAYS, data.plays ?? [])) : null,
      ]
        .filter((x): x is string => x !== null)
        .join("\n\n");
    const repo = data.repo;
    const parts: (Node | null)[] = [
      stateTag("warn", "Draft"),
      h("p", { class: "adm-draft-words" }, h("b", {}, looksN + playsN ? plural(looksN + playsN, "change") : "No change yet"), detail ? h("span", {}, detail) : null),
      ...tip("the draft", repo ? lead : `${lead} ${o.repoHelp ?? DEFAULT_REPO_HELP}`),
      bad.length ? h("div", { class: "adm-draft-fix", role: "alert" }, h("b", {}, "Fix these first"), h("ul", {}, ...bad.map((m) => h("li", {}, m)))) : null,
      h(
        "div",
        { class: "nt-row" },
        start,
        copyText("Copy for my AI", "ai", prompt, { disabled: !ready || !files.length, title: "Copy a message for your AI assistant: the new files, what changed and the rules" }),
        repo
          ? key("Open on GitHub", { variant: "s", icon: adminIcon("external", 18), href: `https://github.com/${repo}/edit/main/${looksN || !playsN ? "looks.json" : "plays.json"}`, attrs: { target: "_blank", rel: "noopener noreferrer" } })
          : null,
        playsN ? copyText("Copy plays.json", "copy", playsText, { main: !looksN, disabled: !ready }) : null,
        looksN ? copyText("Copy looks.json", "copy", looksText, { main: true, disabled: !ready }) : null,
      ),
      confirm.el,
    ];
    bar.replaceChildren(...parts.filter((x): x is Node => x !== null));
  }

  function drawAll() {
    drawTiles();
    drawRounds();
    drawSheet();
    drawBar();
  }

  drawAll();
  return {
    el,
    update(d) {
      data = d;
      drawTiles();
      drawRounds();
      if (open) drawSheet(focusNow());
      drawBar();
    },
    setSellLives(on) {
      if (on === sellLives) return;
      sellLives = on;
      drawRounds();
      if (open?.kind === "round") drawSheet(focusNow());
    },
    focus(part) {
      const l = draft.find((x) => x.id === part);
      const p = plays.find((x) => x.id === part);
      if (l) openItem({ kind: "look", look: l });
      else if (p && rounds) openItem({ kind: "round", play: p });
      else return false;
      return true;
    },
  };
}

/**
 * The Shelf screen of 0.20 (its own "Edit the shelf" mode and change bar), retired in 0.21.0: the Looks tab (./views/looks.ts) draws the looks with their
 * sheet and the one Draft bar. Kept for its export: it gives the same screen, with the looks only. `picture` draws a look in place of the flat one;
 * `repoHelp` is what the Draft bar's "?" says to a game that gave no repository.
 */
export function shelfView(first: ShelfData, looks: readonly Look[], picture?: (l: Look) => Element, repoHelp?: string): { el: HTMLElement; update: (d: ShelfData) => void } {
  const shop = shopView({ looks, plays: [], rounds: false, picture, repoHelp });
  shop.update(first);
  return { el: shop.el, update: (d) => shop.update(d) };
}
