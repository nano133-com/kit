// The Emotes key and the emote wheel of a game: `mountEmotes(element, options)`. Plain DOM, no framework, no Three.js: nano133.com's EmoteKeys.tsx and
// EmoteWheel.tsx (Nano Island), for any game. The key goes into `element`; it opens the wheel in the middle of the screen over a dim page: eight round
// places on a ring, slot 1 at the top and on clockwise, each the emote's picture and name, and a middle disc with the name of the place under the
// finger and Edit. Two ways with a finger or a mouse: a tap on the key opens the wheel and a tap on a place plays it; or a hold on the key opens it at
// once, and sliding onto a place and letting go plays that one (a slide under 14 px is a tap, a let-go in the middle leaves the wheel open). A press
// beside the wheel, Escape or the key closes it. On a keyboard B opens and closes it (not while a field has the keys, or when the game's `keyAllowed`
// says no) and 1 to 8 play its places while it is open. Edit shows every emote: a tap puts one on the wheel in its first empty place or takes it off,
// and a ninth is refused with WHEEL_FULL; in Edit a tap on a place takes its emote off.
//
// The list is Nanoterra's (each id names one of EMOTES: its name and picture come from the kit), the game's own ({ id, label, icon }), or both. The
// wheel only calls `onPlay(id)`: the game plays it (Nanoterra's on the kit's character: createEmotes(...).play, from "@nano133/nanoterra/emotes/player").
//
// The open wheel is a sheet for the pad (`sheetOpened`, ../../input/sheets.ts): the D-pad moves around the ring by position, A plays, and B and Start
// close it, as Escape does. A pad does not open it: the game does, from its own `listenPad` press.

import { h, releaseFocus } from "../../admin/panel/dom.js";
import { icon } from "../../admin/panel/icons.js";
import type { PadButton } from "../../input/buttons.js";
import { padHint } from "../../input/glyph.js";
import { onTop, sheetOpened } from "../../input/sheets.js";
import { wordsOver } from "../../words.js";
import { EMOTE_ICONS_URL } from "../icons.js";
import { EMOTES, emoteOf, isEmote, type EmoteId } from "../list.js";
import { emoteKeyLabel, readEmoteOptions, type EmoteOptionsStore } from "../options.js";
import { WHEEL_SLOTS, createWheel, type Slots } from "../wheel.js";
import { EMOTES_WORDS, type EmotesWords } from "./words.js";

/** One of the game's own emotes: its id (what `onPlay` gets), the name on the wheel, and a picture's address (square; left out: the name alone). */
export type OwnEmote = { id: string; label: string; icon?: string };
/** A Nanoterra emote by its id, or one of the game's own. */
export type WheelEmote = EmoteId | OwnEmote;

export type EmotesMountOptions = {
  /** The game's id: the wheel's eight places are kept per game, in this browser (`n133-emotes:<game>`). */
  game: string;
  /** The player picked an emote. Play it: Nanoterra's with `createEmotes(...).play(id)`, the game's own with its own animation. */
  onPlay: (id: string) => void;
  /** The emotes the player may put on the wheel, in the order Edit shows them. Default: Nanoterra's eleven. */
  emotes?: readonly WheelEmote[];
  /** The admin's `emotes` setting: "off" leaves Nanoterra's emotes out (the game's own stay). With nothing left, nothing is drawn. Default "on". */
  nanoterraEmotes?: "on" | "off";
  /** The eight places before the player changes them (ids, or null for an empty place). Default: the island's wheel, or the list's first eight. */
  defaults?: readonly (string | null)[];
  /**
   * The options menu's store: `emotes.show` off hides the key (B still opens the wheel); `keys.emotes` is the wheel's key; the common `reducedMotion`
   * ("Less motion") on opens the wheel with no pop-in. Left out: the key shows, and B.
   */
  options?: EmoteOptionsStore | null;
  /** The address of Nanoterra's picture strip. Default: the package's icons.webp (see the README for bundlers). */
  icons?: string;
  /** B (or the player's own key: the options' "keys.emotes") opens and closes the wheel, and 1 to 8 play its places. Default true. */
  keys?: boolean;
  /**
   * Show the wheel's key on a keyboard as a key cap beside the word ("Emotes [G]"): the player's own key from the options' "keys.emotes", and it follows a
   * change. Only with `keys` on; a touch screen with no keyboard shows no cap (the stylesheet). Default false (the word alone).
   */
  keyCap?: boolean;
  /** The key cap's words for a key code. Default: the options' `keyLabel` (the words the Keys settings show: "↑", "Num 1"). A game with its own key
   *  names passes them here. */
  keyLabel?: (code: string) => string;
  /**
   * The pad button that opens the wheel in your game: its picture shows on the key while the pad is the last input (`padHint`, "@nano133/nanoterra/input"),
   * in place of the key cap. The wheel does not read the pad: your `listenPad` press calls `open()`. A function is asked again at each change of the
   * options (`() => options.get<PadButton>("pad.emotes")` follows the player's own button); null or no answer shows no picture. Left out: no picture.
   */
  padHint?: PadButton | (() => PadButton | null | undefined);
  /** Asked before B opens or closes the wheel: false when the game uses the key now (a dialog of its own, B bound to an action). */
  keyAllowed?: (e: KeyboardEvent) => boolean;
  /** The wheel opened. Load the clips here the first time: `loadEmotes` of "@nano133/nanoterra/emotes/player". */
  onOpen?: () => void;
  /** "light", "dark", or "device" (the default): the page's `data-n133-theme` when it has one, else the device's setting. */
  theme?: "light" | "dark" | "device";
  /** Where the wheel is kept (default: the page's localStorage). null keeps it only for the life of the page. */
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  /**
   * Where the keyboard focus goes when the wheel closes. "game" (the default): out of the key and the wheel, to the page, so Space and the game's
   * other keys reach the game again (a focused key would take Space and open the wheel again). "key": back to the key, for a page with no keys of its own.
   */
  focusAfterClose?: "game" | "key";
  /**
   * Where the open wheel and its dim page go. Left out: beside the key, inside `element`, so a z-index or a transform on one of the game's own boxes
   * around it holds the wheel too (a top bar of the game's can cover it). `document.body` puts it over the whole page (its z-index is the theme's
   * --n133-emotes-z). The wheel takes the theme's --n133-* values from `element` each time it opens; a game's own rules for the wheel must then not
   * need `element` around it.
   */
  layerIn?: HTMLElement;
  /**
   * Class names for the element that holds the open wheel (space between two): with `layerIn` the wheel's own holder there, else the key's holder. A
   * game's rules for its wheel name this class (".my-emotes .n133e-wheel"), so they keep working when `layerIn` moves the wheel out of `element`.
   */
  layerClass?: string;
  /** The wheel's words and Nanoterra's emotes' names, in the game's own words or language (./words.ts). Left out: EMOTES_WORDS. */
  words?: Partial<EmotesWords>;
};

export type MountedEmotes = {
  open(): void;
  close(): void;
  readonly isOpen: boolean;
  /** The eight places now. */
  readonly slots: Slots;
  /** Removes the key and the wheel, and stops listening to the keyboard and the options. */
  destroy(): void;
};

/** The theme's custom properties that the wheel reads (style.css). With `layerIn` they are copied from the key's holder each time the wheel opens. */
export const EMOTE_THEME_VARS: readonly string[] = ["ink", "ink-soft", "paper", "ground", "line", "gem", "gem-dark", "on-gem", "radius", "font", "emotes-z"].flatMap((n) =>
  ["radius", "font", "emotes-z"].includes(n) ? [`--n133-${n}`] : [`--n133-${n}`, `--n133-dark-${n}`],
);

/** How far a finger moves on the key before it is a slide, not a tap (CSS pixels). */
export const SLIDE_PX = 14;

const NOTHING: MountedEmotes = { open() {}, close() {}, isOpen: false, slots: [], destroy() {} };
/** Each place's direction from the middle: slot 1 at the top, then clockwise. */
const AT = Array.from({ length: WHEEL_SLOTS }, (_, i) => {
  const a = ((-90 + i * (360 / WHEEL_SLOTS)) * Math.PI) / 180;
  return { x: Math.cos(a), y: Math.sin(a) };
});
const DIGITS: Record<string, number> = Object.fromEntries(
  Array.from({ length: WHEEL_SLOTS }, (_, i) => [
    [`Digit${i + 1}`, i],
    [`Numpad${i + 1}`, i],
  ]).flat(),
);

/** A key that a field, or a page's own editable text, is holding. */
const inField = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName) || el.isContentEditable === true);
};

/** The place under a point of the screen, by its angle from the wheel's middle, outside the middle disc; null in the middle or with no wheel. */
export function placeAt(rect: { left: number; top: number; width: number; height: number } | null, x: number, y: number): number | null {
  if (!rect || !rect.width) return null;
  const dx = x - (rect.left + rect.width / 2);
  const dy = y - (rect.top + rect.height / 2);
  if (Math.hypot(dx, dy) < rect.width * 0.2) return null;
  const turn = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  return ((Math.round(turn / (360 / WHEEL_SLOTS)) % WHEEL_SLOTS) + WHEEL_SLOTS) % WHEEL_SLOTS;
}

let mounts = 0;

export function mountEmotes(root: HTMLElement, options: EmotesMountOptions): MountedEmotes {
  const nanoOn = options.nanoterraEmotes !== "off";
  const w = wordsOver(EMOTES_WORDS, options.words);
  const list: { id: string; label: string; sheet: number; icon: string | null }[] = [];
  for (const e of options.emotes ?? EMOTES.map((x) => x.id)) {
    if (typeof e === "string") {
      if (nanoOn && isEmote(e)) list.push({ id: e, label: w.names[e] ?? emoteOf(e)!.label, sheet: EMOTES.findIndex((x) => x.id === e), icon: null });
    } else if (e && typeof e.id === "string" && typeof e.label === "string") list.push({ id: e.id, label: e.label, sheet: -1, icon: typeof e.icon === "string" ? e.icon : null });
  }
  // Each id once: the first wins.
  const items = list.filter((x, i) => list.findIndex((y) => y.id === x.id) === i);
  if (!items.length) return NOTHING;
  const byId = new Map(items.map((x) => [x.id, x]));
  const n = ++mounts;
  const sheet = options.icons ?? EMOTE_ICONS_URL;
  const wheel = createWheel({ game: options.game, ids: items.map((x) => x.id), defaults: options.defaults, storage: options.storage });
  const keys = options.keys !== false;
  let isOpen = false;
  let edit = false;
  let full = false;
  let hover: number | null = null;
  let mouse: number | null = null;
  let destroyed = false;
  const cleanup: (() => void)[] = [];
  /** The open wheel's close for the pad. destroy() does not call close(), so it is in `cleanup` too. */
  let unsheet = () => {};
  cleanup.push(() => unsheet());

  /** An emote's picture: its cell of the strip, or the game's own picture; nothing when it has none. */
  const picture = (id: string, cls: string): HTMLElement | null => {
    const it = byId.get(id);
    if (!it) return null;
    if (it.sheet >= 0) {
      const count = EMOTES.length;
      const el = h("span", { class: cls, "aria-hidden": "true" });
      el.style.backgroundImage = `url("${sheet}")`;
      el.style.backgroundSize = `${count * 100}% 100%`;
      el.style.backgroundPosition = `${(it.sheet / (count - 1)) * 100}% 0`;
      return el;
    }
    if (!it.icon) return null;
    const el = h("span", { class: `${cls} is-own`, "aria-hidden": "true" });
    el.style.backgroundImage = `url("${it.icon.replace(/["\\\n\r]/g, "")}")`;
    return el;
  };
  const labelOf = (id: string) => byId.get(id)?.label ?? id;

  const cap = keys && options.keyCap === true ? h("kbd", { class: "n133e-cap", "aria-hidden": "true" }) : null;
  /** The cap's words: the game's own `keyLabel`, else the options' words; a fault or an empty answer in the game's gives the options' words. */
  const capWords = (code: string): string => {
    try {
      const w = options.keyLabel?.(code);
      if (typeof w === "string" && w) return w;
    } catch {
      // the kit's words below
    }
    return emoteKeyLabel(code);
  };
  /** The pad button's picture on the key (mountEmotes' padHint), drawn again when the options change. */
  const padSlot = options.padHint ? h("span", { class: "n133e-pad" }) : null;
  const drawPad = () => {
    if (!padSlot) return;
    let b: PadButton | null | undefined;
    try {
      b = typeof options.padHint === "function" ? options.padHint() : options.padHint;
    } catch {
      b = null;
    }
    const now = padSlot.firstElementChild as HTMLElement | null;
    if (typeof b !== "string" || !b) padSlot.replaceChildren();
    else if (now?.dataset.pad !== b) padSlot.replaceChildren(padHint(b));
  };
  const key = h("button", { class: "n133e-key", type: "button", "aria-expanded": "false", "aria-haspopup": "dialog", "aria-controls": `n133e-wheel-${n}` }, icon("smile", 20), h("span", {}, w.title), cap, padSlot);
  const hubName = h("span", { class: "n133e-hub-name", "aria-live": "polite" });
  const editKey = h("button", { class: "n133e-edit", type: "button", "aria-pressed": "false" }, w.edit);
  const slotKeys = AT.map((p, i) => {
    const b = h("button", { class: "n133e-slot", type: "button", "data-slot": i });
    b.style.setProperty("--x", String(p.x));
    b.style.setProperty("--y", String(p.y));
    b.addEventListener("pointerenter", () => {
      mouse = i;
      drawLit();
    });
    b.addEventListener("pointerleave", () => {
      if (mouse === i) mouse = null;
      drawLit();
    });
    b.addEventListener("click", () => pick(i));
    return b;
  });
  const hub = h("div", { class: "n133e-hub" }, hubName, editKey);
  const ring = h("div", { class: "n133e-wheel", id: `n133e-wheel-${n}`, role: "dialog", "aria-label": w.title }, h("div", { class: "n133e-ring", "aria-hidden": "true" }), ...slotKeys, hub);
  const fullLine = h("p", { class: "n133e-list-line", "aria-live": "polite" });
  const grid = h("div", { class: "n133e-grid" });
  const editList = h("div", { class: "n133e-list", role: "group", "aria-label": w.all }, fullLine, grid);
  // What B does here, under the wheel, only while the pad is the last input.
  const padLine = padHint("East", w.back);
  padLine.classList.add("n133e-padline");
  const layer = h("div", { class: "n133e-layer", "data-open": "false" }, ring, editList, padLine);
  layer.hidden = true;
  // With `layerIn` the wheel has its own .n133-emotes (display: contents) there, so the kit's rules and the theme still reach it.
  const portal = options.layerIn ? h("div", { class: "n133-emotes n133e-portal" }, layer) : null;
  const wrap = h("div", { class: "n133-emotes" }, key, portal ? null : layer);
  for (const c of (typeof options.layerClass === "string" ? options.layerClass : "").split(/\s+/)) if (c) (portal ?? wrap).classList.add(c);
  const both = portal ? [wrap, portal] : [wrap];
  root.append(wrap);
  if (portal) options.layerIn!.append(portal);
  /** The holder's theme values onto the portal (the wheel is no longer inside the holder, so they are not inherited). */
  const copyTheme = () => {
    if (!portal || typeof getComputedStyle !== "function") return;
    const cs = getComputedStyle(wrap);
    for (const name of EMOTE_THEME_VARS) {
      const v = cs.getPropertyValue(name).trim();
      if (v) portal.style.setProperty(name, v);
      else portal.style.removeProperty(name);
    }
  };

  // The theme: the game's word, or the page's (data-n133-theme, which the admin panel sets too), or the device's setting.
  let media: MediaQueryList | null = null;
  try {
    media = typeof globalThis.matchMedia === "function" ? globalThis.matchMedia("(prefers-color-scheme: dark)") : null;
  } catch {
    media = null;
  }
  const drawTheme = () => {
    const want = options.theme ?? "device";
    const page = globalThis.document?.documentElement?.getAttribute("data-n133-theme");
    const dark = want === "device" ? (page === "dark" || page === "light" ? page === "dark" : media?.matches === true) : want === "dark";
    for (const el of both) el.setAttribute("data-theme", dark ? "dark" : "light");
  };
  drawTheme();
  media?.addEventListener?.("change", drawTheme);
  cleanup.push(() => media?.removeEventListener?.("change", drawTheme));

  // The options: `emotes.show` off hides the key; `keys.emotes` is the key that opens the wheel (B unless the player changed it).
  let openCode = "KeyB";
  const drawShow = () => {
    const o = readEmoteOptions(options.options);
    key.hidden = !o.show;
    openCode = o.key;
    if (keys) key.setAttribute("aria-keyshortcuts", openCode.replace(/^(Key|Digit)/, ""));
    if (cap) cap.textContent = capWords(openCode);
    for (const el of both) el.toggleAttribute("data-calm", o.calm);
  };
  drawShow();
  drawPad();
  const unOptions = options.options?.subscribe?.((k) => {
    if (k === "emotes.show" || k === "keys.emotes" || k === "reducedMotion") drawShow();
    drawPad();
  });
  if (unOptions) cleanup.push(unOptions);

  function drawLit() {
    const lit = hover ?? mouse;
    const slots = wheel.slots;
    slotKeys.forEach((b, i) => b.classList.toggle("is-lit", lit === i && slots[i] !== null));
    const id = lit !== null ? slots[lit] : null;
    hubName.textContent = id ? labelOf(id) : edit ? w.yourWheel : w.title;
  }
  function drawSlots() {
    const slots = wheel.slots;
    slotKeys.forEach((b, i) => {
      const id = slots[i];
      b.classList.toggle("is-empty", !id);
      b.setAttribute("aria-label", id ? (edit ? w.takeOff(labelOf(id)) : labelOf(id)) : edit ? w.emptyPlace : w.emptyPlaceEdit);
      if (id && !edit && keys) b.setAttribute("aria-keyshortcuts", String(i + 1));
      else b.removeAttribute("aria-keyshortcuts");
      b.replaceChildren(
        ...(id
          ? [picture(id, "n133e-pic") ?? "", h("span", { class: "n133e-name" }, labelOf(id)), !edit && keys ? h("span", { class: "n133e-num", "aria-hidden": "true" }, String(i + 1)) : "", edit ? h("span", { class: "n133e-off", "aria-hidden": "true" }, "×") : ""]
          : [h("span", { class: "n133e-plus", "aria-hidden": "true" }, "+")]),
      );
    });
    layer.classList.toggle("is-edit", edit);
    editKey.textContent = edit ? w.done : w.edit;
    editKey.setAttribute("aria-pressed", String(edit));
    editList.hidden = !edit;
    fullLine.textContent = full ? w.full : w.hint(WHEEL_SLOTS);
    fullLine.classList.toggle("is-full", full);
    if (edit) {
      grid.replaceChildren(
        ...items.map((it) => {
          const at = slots.indexOf(it.id);
          return h(
            "button",
            { class: `n133e-tile${at >= 0 ? " is-on" : ""}`, type: "button", "aria-pressed": String(at >= 0), "data-emote": it.id, onclick: () => tap(it.id) },
            picture(it.id, "n133e-tile-pic") ?? h("span", { class: "n133e-tile-pic is-blank", "aria-hidden": "true" }),
            h("span", { class: "n133e-tile-name" }, it.label),
            at >= 0 ? h("span", { class: "n133e-badge", "aria-label": w.place(at + 1) }, String(at + 1)) : null,
          );
        }),
      );
      // A name has the tile's width less its padding and its edges (read from the tile: a game's 3 px edge too).
      if (!layer.hidden) {
        fit(grid.firstElementChild, "n133e-tile-name", "--n133e-tile-fit", (w, sides) => w + sides);
        fitColumns();
      }
    }
    drawLit();
  }
  const unWheel = wheel.subscribe(drawSlots);
  cleanup.push(unWheel);

  /**
   * The places and the tiles grow to the longest name in the game's own font and size (a game that sets its words to 16 px: "Facepalm" is 75 px
   * there), up to a cap in the stylesheet: each name is measured once in a place (and in a tile), and the size goes on the layer as --n133e-fit
   * (a place) and --n133e-tile-fit (a tile). With no layout (a test's fake page) nothing is measured and the floors of the stylesheet hold.
   */
  /** The width a box's padding and edges take, left and right (its computed style; 0 where it cannot be read). */
  function sidesOf(el: Element): number {
    if (typeof getComputedStyle !== "function") return 0;
    const cs = getComputedStyle(el);
    const px = (v: string) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);
    return px(cs.paddingLeft) + px(cs.paddingRight) + px(cs.borderLeftWidth) + px(cs.borderRightWidth);
  }

  function fit(host: Element | null | undefined, cls: string, prop: string, size: (w: number, sides: number) => number) {
    if (!host) return;
    const probe = h("span", { class: cls, "aria-hidden": "true" });
    probe.style.cssText = "position:absolute;visibility:hidden;max-width:none;width:auto;white-space:nowrap;pointer-events:none";
    host.append(probe);
    let w = 0;
    for (const it of items) {
      probe.textContent = it.label;
      // offsetWidth: the layout's width, not the pop-in's scaled box.
      w = Math.max(w, probe.offsetWidth + 1);
    }
    probe.remove();
    if (w > 0) layer.style.setProperty(prop, `${Math.ceil(size(w, sidesOf(host)))}px`);
  }

  /**
   * The middle disc holds its words: the wider of Edit and Done at the key's foot, and the longest word of a name. The disc they need goes on the layer
   * as --n133e-hub-fit, and the stylesheet grows the ring for it. Measured in the game's own font; with no layout nothing is set.
   */
  function fitHub() {
    const measure = (cls: string, texts: readonly string[]) => {
      const probe = h("span", { class: cls, "aria-hidden": "true" });
      probe.style.cssText = "position:absolute;visibility:hidden;max-width:none;width:auto;white-space:nowrap;pointer-events:none";
      hub.append(probe);
      let wide = 0;
      let high = 0;
      for (const text of texts) {
        probe.textContent = text;
        wide = Math.max(wide, probe.offsetWidth);
        high = Math.max(high, probe.offsetHeight);
      }
      probe.remove();
      return { wide, high };
    };
    const edits = measure("n133e-edit", [w.edit, w.done]);
    if (!edits.wide) return;
    const names = measure("n133e-hub-name", [w.title, w.yourWheel, ...items.map((it) => it.label)].flatMap((text) => text.split(/\s+/)));
    // The key's foot from the middle of the disc: the name's line, the gap and the key stand in the middle together.
    const gap = typeof getComputedStyle === "function" ? parseFloat(getComputedStyle(hub).rowGap) || 0 : 0;
    const foot = (names.high + gap + edits.high) / 2;
    const disc = Math.max(2 * Math.hypot(edits.wide / 2, foot) + 8, names.wide / 0.9 + 4);
    layer.style.setProperty("--n133e-hub-fit", `${Math.ceil(disc)}px`);
  }

  /** Edit's list takes a column off while its tiles do not fit its width: long names make a tile wider, and a game can set its own gaps. */
  function fitColumns() {
    grid.style.gridTemplateColumns = "";
    const tile = (grid.firstElementChild as HTMLElement | null)?.offsetWidth;
    if (!tile || typeof getComputedStyle !== "function") return;
    const cs = getComputedStyle(grid);
    const px = (v: string) => parseFloat(v) || 0;
    const room = grid.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
    const set = cs.gridTemplateColumns.split(" ").length;
    let columns = set;
    while (columns > 2 && columns * tile + (columns - 1) * px(cs.columnGap) > room) columns--;
    if (columns < set) grid.style.gridTemplateColumns = `repeat(${columns}, var(--tile))`;
  }

  function tap(id: string) {
    full = wheel.toggle(id) === "full";
    drawSlots();
    // The tile that was pressed keeps the focus after the grid is drawn again.
    for (const el of Array.from(grid.children)) if ((el as HTMLElement).dataset.emote === id) (el as HTMLElement).focus();
  }
  function play(id: string) {
    close(false);
    options.onPlay(id);
  }
  function pick(i: number) {
    const id = wheel.slots[i];
    if (edit) {
      if (id) wheel.clear(i);
      full = false;
      drawSlots();
      return;
    }
    if (!id) {
      edit = true;
      drawSlots();
      return;
    }
    play(id);
  }
  function open(focusFirst = false) {
    if (destroyed || isOpen) return;
    isOpen = true;
    edit = false;
    full = false;
    hover = null;
    mouse = null;
    drawTheme();
    copyTheme();
    drawSlots();
    layer.hidden = false;
    layer.dataset.open = "true";
    // A place's name has 96% of the place inside its padding and edges (read from the place).
    fit(slotKeys[0], "n133e-name", "--n133e-fit", (w, sides) => w / 0.96 + sides);
    fitHub();
    key.setAttribute("aria-expanded", "true");
    // On the list before the game's onOpen, as in every kit sheet: sheetsOpen() there counts the wheel. On top again after it: a Paused card that
    // the game shows in onOpen is under the wheel.
    unsheet = sheetOpened({ root: layer, back: () => close(true) });
    options.onOpen?.();
    onTop(layer);
    if (focusFirst) slotKeys[Math.max(0, wheel.slots.findIndex((x) => x !== null))].focus();
  }
  function close(focusKey: boolean) {
    if (destroyed || !isOpen) return;
    isOpen = false;
    unsheet();
    hover = null;
    press = null;
    layer.hidden = true;
    layer.dataset.open = "false";
    key.setAttribute("aria-expanded", "false");
    if (options.focusAfterClose === "key") {
      if (focusKey && !key.hidden) key.focus();
    } else for (const el of both) releaseFocus(el);
  }

  editKey.addEventListener("click", () => {
    edit = !edit;
    full = false;
    drawSlots();
  });
  // A press on the dim page beside the wheel closes it.
  layer.addEventListener("pointerdown", (e) => {
    if (e.target === layer) close(false);
  });

  // The key: a press opens the wheel at once; a slide from it onto a place and a let-go plays that place.
  let press: { id: number; x: number; y: number; slid: boolean } | null = null;
  key.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || isOpen) return;
    open();
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, slid: false };
    try {
      key.setPointerCapture(e.pointerId);
    } catch {
      // A pointer that is already gone: the wheel stays open for a tap.
    }
  });
  key.addEventListener("pointermove", (e) => {
    const p = press;
    if (!p || p.id !== e.pointerId) return;
    if (!p.slid && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLIDE_PX) p.slid = true;
    if (p.slid) {
      hover = placeAt(ring.getBoundingClientRect(), e.clientX, e.clientY);
      drawLit();
    }
  });
  key.addEventListener("pointerup", (e) => {
    const p = press;
    press = null;
    if (!p || !p.slid || p.id !== e.pointerId) return;
    const i = placeAt(ring.getBoundingClientRect(), e.clientX, e.clientY);
    const id = i === null ? null : wheel.slots[i];
    if (id) play(id);
    else {
      hover = null;
      drawLit();
    }
  });
  key.addEventListener("pointercancel", () => {
    press = null;
    hover = null;
    drawLit();
  });
  // Enter or Space is a click with no pointer: it opens and closes the wheel. A pointer's click is already handled.
  key.addEventListener("click", (e) => {
    if ((e as MouseEvent).detail !== 0) return;
    if (isOpen) close(true);
    else open(true);
  });

  const onKey = (e: KeyboardEvent) => {
    if (destroyed) return;
    if (e.key === "Escape" && isOpen) {
      e.preventDefault();
      close(true);
      return;
    }
    if (!keys || e.repeat || e.ctrlKey || e.metaKey || e.altKey || inField(e.target)) return;
    if (e.code === openCode) {
      if (options.keyAllowed && !options.keyAllowed(e)) return;
      e.preventDefault();
      if (isOpen) close(true);
      else open(true);
      return;
    }
    const i = DIGITS[e.code];
    if (i === undefined || !isOpen || edit) return;
    const id = wheel.slots[i];
    if (!id) return;
    e.preventDefault();
    play(id);
  };
  document.addEventListener("keydown", onKey);
  cleanup.push(() => document.removeEventListener("keydown", onKey));
  // A phone turned while Edit is open: the list's columns are counted again.
  const onResize = () => {
    if (isOpen && edit) fitColumns();
  };
  globalThis.addEventListener?.("resize", onResize);
  cleanup.push(() => globalThis.removeEventListener?.("resize", onResize));

  return {
    open: () => open(false),
    close: () => close(false),
    get isOpen() {
      return isOpen;
    },
    get slots() {
      return wheel.slots;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const f of cleanup) f();
      wrap.remove();
      portal?.remove();
    },
  };
}
