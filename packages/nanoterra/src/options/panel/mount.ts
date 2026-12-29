// The Options key and panel of a game: `mountOptions(element, store, options)`. Plain DOM, no framework, no Three.js. It draws the store's defs (../core.ts)
// on one page, in their groups, and writes every change to the store at once: there is no Save key. The Basic rows come first; the Advanced rows wait
// behind one row that opens them (named for their group when they have one, else "More options"), so a phone shows only what most players change. A change from elsewhere (the game
// sets a value, another view resets one) shows at once too, and a section a module adds later (store.add) is drawn when it comes.
//
//   toggle   a switch: the whole row is the key (role="switch").
//   choice   a row of keys (role="radiogroup", the arrow keys move) for at most 4 short choices, else a drop-down; a def's `display` chooses.
//   range    a slider with its value and unit beside the label. A slider that a finger or the mouse holds is never drawn again under it.
//   key      a key binding: the key's name; pressed, it waits for the next key (Escape or Tab stops waiting). A key another binding has is swapped (the store does it).
//   pad      a pad binding: a second cap on the row of its key binding (`pad.jump` beside `keys.jump`), on every device but only while a pad is there (a live
//            `listenPad`); pressed, it waits for the next pad button (Start keeps the old one). A pad binding with no key binding has a row of its own.
//            The shared row shows the key binding's label and help, never the pad binding's.
//
// Rows are drawn once and changed in place; the panel never scrolls back to the top on a change (Echo Island's draft, 2026-11-01).
// "Reset to defaults" is a small key at the end of the page; it asks in the panel (a question and a key for each answer), never in a browser dialog. Escape answers the question first, then closes.
// The panel is phone first: a sheet from the bottom on a phone held upright, from the right on a wide or sideways screen; every key is 44 px or more.
// `key: false` draws no key, for a game that opens the panel from its own pause menu (`open()`).
// The open panel is a sheet (`sheetOpened`, ../../input/sheets.ts): a pad moves through it, and B and Start do what Escape does. It never reads the pad itself.

import { h, releaseFocus } from "../../admin/panel/dom.js";
import { icon } from "../../admin/panel/icons.js";
import { padLabel, type PadButton } from "../../input/buttons.js";
import { drawsPlace, padGlyph, padHint } from "../../input/glyph.js";
import { onTop, padHub, sheetOpened } from "../../input/sheets.js";
import { wordsOver } from "../../words.js";
import { helpKeys, helpText, type ChoiceDef, type KeyDef, type OptionDef, type OptionsStore, type OptionValue, type PadDef, type RangeDef, type Tab, type ToggleDef } from "../core.js";
import { OPTIONS_WORDS, type OptionsWords } from "./words.js";

export type OptionsMountOptions = {
  /** The panel's heading and the key's word. Default "Options". */
  title?: string;
  /** The panel's other words, in the game's own words or language (./words.ts). Left out: OPTIONS_WORDS. */
  words?: Partial<OptionsWords>;
  /** Draw the Options key (a gear and the word). Default true; false for a game that calls `open()` from its own menu. */
  key?: boolean;
  /** Called when the panel opens and closes (a game may pause under it). */
  onOpen?: () => void;
  onClose?: () => void;
  /** A slider was let go (a game plays a sound at the new level). */
  onRangeDone?: (key: string, value: number) => void;
  /** Asks the player a yes or no question (default: a question in the panel, with a key for each answer; never a browser dialog). */
  confirm?: (question: string) => boolean | Promise<boolean>;
  /**
   * Where the keyboard focus goes when the panel closes. "game" (the default): out of the key and the panel, to the page, so Space and the game's
   * other keys reach the game again (a focused key would take Space and open the panel again). "key": back to the key, for a page with no keys of its own.
   */
  focusAfterClose?: "game" | "key";
  /**
   * The pad button that opens the panel in your game: its picture shows on the key while the pad is the last input (`padHint`, "@nano133/nanoterra/input").
   * The panel does not read the pad: your `listenPad` press calls `open()`, with "Start" in most games. Left out: no picture.
   */
  padHint?: PadButton;
};

export type MountedOptions = {
  open(): void;
  close(): void;
  readonly isOpen: boolean;
  /** Removes the key and the panel and stops hearing the store. */
  destroy(): void;
};

/** The tabs' old names (0.8.0 to 0.14.x drew Basic and Advanced as tabs). */
export const TAB_WORDS: Record<Tab, string> = { basic: "Basic", advanced: "Advanced" };
const TABS: readonly Tab[] = ["basic", "advanced"];
/** The row that opens the Advanced rows when they are not one group. */
export const MORE_WORDS = OPTIONS_WORDS.more;
export const RESET_QUESTION = OPTIONS_WORDS.resetQuestion;
/** On a key binding while it waits for its key. */
export const PRESS_A_KEY = OPTIONS_WORDS.pressKey;
/** The words on a controller cap that waits for its button. */
export const PRESS_A_BUTTON = OPTIONS_WORDS.pressButton;

/** "80%", "3 s", "50". */
export const rangeText = (def: Pick<RangeDef, "unit">, v: number): string => `${v}${def.unit ?? ""}`;

/** Buttons for at most 4 choices of at most 10 characters, else a list; the def's `display` wins. */
export const choiceDisplay = (def: ChoiceDef): "buttons" | "list" => def.display ?? (def.choices.length <= 4 && def.choices.every((c) => c.label.length <= 10) ? "buttons" : "list");

let mounts = 0;

export function mountOptions(root: HTMLElement, store: OptionsStore, options: OptionsMountOptions = {}): MountedOptions {
  const n = ++mounts;
  const id = (part: string) => `n133o-${n}-${part}`;
  const title = options.title ?? "Options";
  const w = wordsOver(OPTIONS_WORDS, options.words);
  let isOpen = false;
  let destroyed = false;
  /** The Advanced rows are open (the row under the Basic ones). */
  let more = false;
  let returnTo: HTMLElement | null = null;
  const cleanup: (() => void)[] = [];
  /** The page's list of sheets and its pad (the pad caps show only while a live `listenPad` reads a pad): made here if no `listenPad` made it yet. */
  const hub = padHub();

  const key =
    options.key === false
      ? null
      : h("button", { class: "n133o-key", type: "button", "aria-expanded": "false", "aria-controls": id("panel"), "aria-haspopup": "dialog" }, icon("gear", 20), h("span", { class: "n133o-key-word" }, title), options.padHint ? padHint(options.padHint) : null);
  const closeKey = h("button", { class: "n133o-close", type: "button", "aria-label": w.close(title) }, icon("close", 20));
  const panes = Object.fromEntries(TABS.map((t) => [t, h("div", { class: "n133o-pane", id: id(`pane-${t}`), "data-tab": t })])) as Record<Tab, HTMLDivElement>;
  const moreWord = h("span", { class: "n133o-more-word" });
  const moreKey = h("button", { class: "n133o-more", type: "button", id: id("more"), "aria-expanded": "false", "aria-controls": id("pane-advanced") }, moreWord, h("span", { class: "n133o-chevron", "aria-hidden": "true" }));

  const question = h("p", { class: "n133o-ask-q", id: id("ask") });
  const yesKey = h("button", { class: "n133o-btn n133o-primary", type: "button" });
  const noKey = h("button", { class: "n133o-btn", type: "button" }, w.cancel);
  const askBox = h("div", { class: "n133o-ask", role: "alertdialog", "aria-labelledby": id("ask") }, question, h("div", { class: "n133o-ask-keys" }, yesKey, noKey));
  askBox.hidden = true;
  const resetKey = h("button", { class: "n133o-btn n133o-reset", type: "button" }, icon("refresh", 18), w.resetAll);
  const foot = h("footer", { class: "n133o-foot" }, askBox, resetKey);
  const body = h("div", { class: "n133o-body" }, panes.basic, moreKey, panes.advanced, foot);

  // What B does here, at the panel's bottom edge, only while the pad is the last input.
  const padLine = padHint("East", w.back);
  padLine.classList.add("n133o-padline");
  const panel = h(
    "section",
    { class: "n133o-panel", id: id("panel"), role: "dialog", "aria-modal": "true", "aria-labelledby": id("title"), "data-open": "false" },
    h("header", { class: "n133o-head" }, h("h2", { class: "n133o-title", id: id("title") }, title), closeKey),
    body,
    padLine,
  );
  const scrim = h("div", { class: "n133o-scrim", "data-open": "false", "aria-hidden": "true" });
  const wrap = h("div", { class: "n133-options" }, key, scrim, panel);
  root.append(wrap);

  // ---- the rows ----

  /** Each drawn key's way to show a new value. */
  let shows = new Map<string, (v: OptionValue) => void>();
  /** The help lines that name a key binding ("{key:keys.emotes}"), by that binding's key: each draws its words again when the binding changes. */
  let helps = new Map<string, (() => void)[]>();

  const textOf = (def: OptionDef, labelTag: "span" | "label" = "span", forId?: string) => {
    const label = h(labelTag, { class: "n133o-label", id: id(`l-${def.key}`), for: forId }, def.label);
    const help = def.help ? h("span", { class: "n133o-help", id: id(`h-${def.key}`) }, helpText(def.help, store, w)) : null;
    if (help && def.help) {
      const words = def.help;
      for (const k of helpKeys(words)) helps.set(k, [...(helps.get(k) ?? []), () => (help.textContent = helpText(words, store, w))]);
    }
    return { label, help, describedBy: help ? id(`h-${def.key}`) : undefined };
  };

  function toggleRow(def: ToggleDef): HTMLElement {
    const t = textOf(def);
    const row = h(
      "button",
      { class: "n133o-row n133o-toggle", type: "button", role: "switch", "aria-labelledby": id(`l-${def.key}`), "aria-describedby": t.describedBy, "data-key": def.key },
      h("span", { class: "n133o-text" }, t.label, t.help),
      h("span", { class: "n133o-switch", "aria-hidden": "true" }, h("span", { class: "n133o-knob" })),
    );
    row.addEventListener("click", () => store.set(def.key, !store.get<boolean>(def.key)));
    shows.set(def.key, (v) => row.setAttribute("aria-checked", String(v === true)));
    return row;
  }

  function choiceRow(def: ChoiceDef): HTMLElement {
    if (choiceDisplay(def) === "list") {
      const selectId = id(`c-${def.key}`);
      const t = textOf(def, "label", selectId);
      const byIndex = def.choices.map((c) => c.value);
      const select = h("select", { class: "n133o-select", id: selectId, "aria-describedby": t.describedBy }, ...def.choices.map((c, i) => h("option", { value: String(i) }, c.label)));
      select.addEventListener("change", () => store.set(def.key, byIndex[Number(select.value)]));
      shows.set(def.key, (v) => (select.value = String(Math.max(0, byIndex.indexOf(v as never)))));
      return h("div", { class: "n133o-row n133o-choice", "data-key": def.key }, h("span", { class: "n133o-text" }, t.label, t.help), select);
    }
    const t = textOf(def);
    const keys = def.choices.map((c) => h("button", { class: "n133o-seg-key", type: "button", role: "radio" }, c.label));
    const group = h("div", { class: "n133o-seg", role: "radiogroup", "aria-labelledby": id(`l-${def.key}`), "aria-describedby": t.describedBy }, ...keys);
    keys.forEach((k, i) => k.addEventListener("click", () => store.set(def.key, def.choices[i].value)));
    group.addEventListener("keydown", (e) => {
      const at = keys.indexOf(document.activeElement as HTMLButtonElement);
      const to = moveKey(e as KeyboardEvent, at, keys.length);
      if (to === null) return;
      e.preventDefault();
      store.set(def.key, def.choices[to].value);
      keys[to].focus();
    });
    shows.set(def.key, (v) =>
      keys.forEach((k, i) => {
        const on = def.choices[i].value === v;
        k.setAttribute("aria-checked", String(on));
        k.tabIndex = on ? 0 : -1;
      }),
    );
    return h("div", { class: "n133o-row n133o-choice", "data-key": def.key }, h("span", { class: "n133o-text" }, t.label, t.help), group);
  }

  function rangeRow(def: RangeDef): HTMLElement {
    const inputId = id(`r-${def.key}`);
    const t = textOf(def, "label", inputId);
    const value = h("output", { class: "n133o-value", for: inputId, "aria-hidden": "true" });
    const input = h("input", { class: "n133o-range-input", type: "range", id: inputId, min: def.min, max: def.max, step: def.step, "aria-describedby": t.describedBy });
    input.addEventListener("input", () => store.set(def.key, Number(input.value)));
    input.addEventListener("change", () => options.onRangeDone?.(def.key, Number(input.value)));
    input.addEventListener("pointerdown", () => {
      held = true;
      const letGo = () => {
        held = false;
        window.removeEventListener("pointerup", letGo);
        window.removeEventListener("pointercancel", letGo);
        if (drawLater) draw();
      };
      window.addEventListener("pointerup", letGo);
      window.addEventListener("pointercancel", letGo);
    });
    shows.set(def.key, (v) => {
      const num = v as number;
      if (Number(input.value) !== num) input.value = String(num);
      value.textContent = rangeText(def, num);
      input.setAttribute("aria-valuetext", rangeText(def, num));
      // The filled part of the track, for the stylesheet.
      input.style.setProperty("--n133o-fill", `${((num - def.min) / (def.max - def.min)) * 100}%`);
    });
    return h("div", { class: "n133o-row n133o-range", "data-key": def.key }, h("span", { class: "n133o-text n133o-range-text" }, t.label, value, t.help), input);
  }

  /** The cap that waits (a key binding's for a key, a pad binding's for a pad button), the call that stops it, and a pad binding's call that takes a button. */
  let waiting: { key: string; stop: () => void; button?: (b: PadButton) => void } | null = null;
  const stopWaiting = () => waiting?.stop();

  function keyCap(def: KeyDef, describedBy: string | undefined): HTMLButtonElement {
    const cap = h("button", { class: "n133o-keycap", type: "button", "data-cap": "key", "aria-describedby": describedBy });
    const show = (v: OptionValue) => {
      if (waiting?.key === def.key) return;
      cap.textContent = w.keyName(String(v));
      cap.setAttribute("aria-label", w.keyCap(def.label, w.keyName(String(v))));
      cap.setAttribute("aria-pressed", "false");
    };
    cap.addEventListener("click", () => {
      if (waiting?.key === def.key) return stopWaiting();
      stopWaiting();
      const onKey = (e: KeyboardEvent) => {
        // Tab stops waiting and moves the focus as usual.
        if (e.code === "Tab") return stop();
        // The capture phase of the window: the game and the panel's Escape never hear this key.
        e.preventDefault();
        e.stopImmediatePropagation();
        stop();
        if (e.code && e.code !== "Escape") store.set(def.key, e.code);
      };
      const stop = () => {
        window.removeEventListener("keydown", onKey, true);
        waiting = null;
        show(store.get(def.key));
      };
      waiting = { key: def.key, stop };
      window.addEventListener("keydown", onKey, true);
      cap.textContent = w.pressKey;
      cap.setAttribute("aria-label", w.keyCapWaiting(def.label));
      cap.setAttribute("aria-pressed", "true");
    });
    shows.set(def.key, show);
    return cap;
  }

  /**
   * A pad binding's cap: the button's picture by its place (`padGlyph`: four dots with one filled), or its letters where a place says nothing ("LB").
   * A screen reader hears the words (`padLabel`). Pressed (A on the pad, the mouse, Enter or Space), it waits: the options sheet's `press` gives it
   * the next NEW pad press (the A that started the wait is still down, so it binds nothing). Start keeps the old button. A keyboard key, the focus that
   * leaves the cap (a stick move, a click on another row), a second press, another cap and a redraw stop the wait too.
   */
  function padCap(def: PadDef, describedBy: string | undefined): HTMLButtonElement {
    const cap = h("button", { class: "n133o-keycap n133o-padcap", type: "button", "data-cap": "pad", "aria-describedby": describedBy });
    const show = (v: OptionValue) => {
      if (waiting?.key === def.key) return;
      if (drawsPlace(v)) cap.replaceChildren(padGlyph(v, 22));
      else cap.textContent = w.padName(v as PadButton);
      cap.setAttribute("aria-label", w.padCap(def.label, w.padName(v as PadButton)));
      cap.setAttribute("aria-pressed", "false");
    };
    cap.addEventListener("click", () => {
      if (waiting?.key === def.key) return stopWaiting();
      stopWaiting();
      const onKey = (e: KeyboardEvent) => {
        // A keyboard key stops the wait, in the capture phase of the window: the game and the panel's Escape never hear it. Tab moves the focus as usual.
        if (e.code !== "Tab") {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        stop();
      };
      const stop = () => {
        window.removeEventListener("keydown", onKey, true);
        cap.removeEventListener("blur", stop);
        waiting = null;
        show(store.get(def.key));
      };
      const button = (b: PadButton) => {
        stop();
        if (b !== "Start") store.set(def.key, b);
      };
      waiting = { key: def.key, stop, button };
      window.addEventListener("keydown", onKey, true);
      // The wait ends when the cap loses the focus, so the cap must have it. A click gives a button no focus in Safari and Firefox on a Mac, and a tap
      // gives none on iOS and iPadOS: there a stick move would not stop the wait, and the next press meant for another row would bind this action.
      if (document.activeElement !== cap) cap.focus({ preventScroll: true });
      cap.addEventListener("blur", stop);
      cap.textContent = w.pressButton;
      cap.setAttribute("aria-label", w.padCapWaiting(def.label));
      cap.setAttribute("aria-pressed", "true");
    });
    shows.set(def.key, show);
    return cap;
  }

  /** A pad is there, as at the last draw. */
  let padsDrawn = false;
  /** Each pad binding `pad.X` that goes on the row of the key binding `keys.X`, by the key binding's key. */
  let twins = new Map<string, PadDef>();
  /** A def shows on this device; a pad binding only while a pad is there. */
  const showsHere = (d: OptionDef) => (!d.devices || d.devices.includes(store.device)) && (d.kind !== "pad" || padsDrawn);

  /**
   * A binding's row: a key binding's cap where its def shows, and beside it the cap of its pad twin while a pad is there. So a phone or a tablet with a
   * pad gets the row with the controller cap only. A pad binding with no key twin has a row of its own. The label and the help line are the row's def's.
   */
  function capsRow(def: KeyDef | PadDef): HTMLElement {
    const t = textOf(def);
    const pad = def.kind === "pad" ? def : twins.get(def.key);
    const kc = def.kind === "key" && showsHere(def) ? keyCap(def, t.describedBy) : null;
    const pc = pad && showsHere(pad) ? padCap(pad, t.describedBy) : null;
    const cls = kc && pc ? "n133o-row n133o-key-row n133o-caps" : "n133o-row n133o-key-row";
    return h("div", { class: cls, "data-key": def.key }, h("span", { class: "n133o-text" }, t.label, t.help), kc, pc);
  }

  const rowFor = (def: OptionDef) => (def.kind === "toggle" ? toggleRow(def) : def.kind === "choice" ? choiceRow(def) : def.kind === "key" || def.kind === "pad" ? capsRow(def) : rangeRow(def));

  /** A finger or the mouse holds a slider: a new draw waits until it lets go. */
  let held = false;
  let drawLater = false;

  /** Enabled, visible focusable controls inside `el`, in document order. */
  const focusable = (el: HTMLElement) =>
    Array.from(el.querySelectorAll<HTMLElement>("button, select, input, [tabindex]")).filter(
      (k) => k.tabIndex >= 0 && !(k as HTMLButtonElement).disabled && k.closest("[hidden]") === null,
    );
  /** Keeps focus inside the open panel when Reset is answered or becomes disabled. */
  const focusResetOrLast = () => {
    if (!isOpen || destroyed) return;
    const list = focusable(body);
    const to = !resetKey.disabled && !resetKey.hidden ? resetKey : (list[list.length - 1] ?? closeKey);
    to.focus({ preventScroll: true });
    to.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  };
  const syncReset = () => {
    const had = document.activeElement === resetKey;
    resetKey.disabled = store.isDefault();
    if (had && resetKey.disabled) focusResetOrLast();
  };

  /** Draws the page from the store's defs (the ones for this device), in their groups. Keeps the open fold and, when it can, the focus. */
  function draw() {
    if (held) {
      drawLater = true;
      return;
    }
    drawLater = false;
    stopWaiting();
    const scroll = body.scrollTop;
    const active = document.activeElement as HTMLElement | null;
    const focusKey = active?.closest?.("[data-key]")?.getAttribute("data-key") ?? null;
    const focusCap = active?.getAttribute?.("data-cap") ?? null;
    shows = new Map();
    helps = new Map();
    padsDrawn = hub.pads;
    const defs = store.defs();
    twins = new Map();
    for (const d of defs) {
      if (d.kind !== "pad" || !d.key.startsWith("pad.")) continue;
      const k = `keys.${d.key.slice(4)}`;
      if (store.def(k)?.kind === "key") twins.set(k, d);
    }
    const paired = new Set<OptionDef>(twins.values());
    // A key binding's row shows when its own cap or its pad twin's shows.
    const shown = defs.filter((d) => !paired.has(d) && (showsHere(d) || (twins.has(d.key) && showsHere(twins.get(d.key)!))));
    const of = (t: Tab) => shown.filter((d) => d.tab === t);
    const has: Record<Tab, boolean> = { basic: of("basic").length > 0, advanced: of("advanced").length > 0 };
    // The fold only when there are Basic rows to put first; Advanced rows alone are the page.
    const folds = has.basic && has.advanced;
    const advancedGroups = [...new Set(of("advanced").map((d) => d.group))];
    // One group behind the fold: the fold row says its name, and the group shows no title of its own.
    const foldGroup = folds && advancedGroups.length === 1 && advancedGroups[0] ? advancedGroups[0] : null;
    for (const t of TABS) {
      const defs = of(t);
      const loose = defs.filter((d) => !d.group);
      const groups = [...new Set(defs.filter((d) => d.group).map((d) => d.group!))];
      const parts: HTMLElement[] = [];
      if (loose.length) parts.push(h("div", { class: "n133o-rows" }, ...loose.map(rowFor)));
      for (const g of groups) {
        const rows = h("div", { class: "n133o-rows" }, ...defs.filter((d) => d.group === g).map(rowFor));
        if (t === "advanced" && g === foldGroup) {
          parts.push(h("section", { class: "n133o-group", "aria-labelledby": id("more") }, rows));
          continue;
        }
        const gid = id(`g-${t}-${groups.indexOf(g)}`);
        parts.push(h("section", { class: "n133o-group", "aria-labelledby": gid }, h("h3", { class: "n133o-group-title", id: gid }, g), rows));
      }
      panes[t].replaceChildren(...parts);
    }
    if (!has.basic && !has.advanced) panes.basic.replaceChildren(h("p", { class: "n133o-empty" }, w.empty));
    moreWord.textContent = foldGroup ?? w.more;
    moreKey.hidden = !folds;
    showMore(folds ? more : true);
    body.scrollTop = scroll;
    for (const [k, show] of shows) show(store.get(k));
    syncReset();
    // A key is letters, digits, "_", "-" and dots (core.ts checks it), so it goes into the selector as it is. A cap gets the focus back on the same cap
    // (the key's or the pad's), else the row's first one.
    const row = focusKey ? panel.querySelector<HTMLElement>(`[data-key="${focusKey}"]`) : null;
    const cap = row && focusCap ? row.querySelector<HTMLElement>(`[data-cap="${focusCap}"]`) : null;
    if (row) (row.tagName === "BUTTON" ? row : (cap ?? row.querySelector<HTMLElement>('[data-cap], button[tabindex="0"], select, input')))?.focus();
  }

  /** Shows or hides the Advanced rows under their fold row. */
  function showMore(on: boolean) {
    panes.advanced.hidden = !on;
    moreKey.setAttribute("aria-expanded", String(on));
  }
  moreKey.addEventListener("click", () => {
    more = !more;
    showMore(more);
    if (more) moreKey.scrollIntoView?.({ block: "start", behavior: "smooth" });
  });

  cleanup.push(
    store.subscribe((k, v) => {
      shows.get(k)?.(v);
      for (const f of helps.get(k) ?? []) f();
      syncReset();
    }),
  );
  cleanup.push(store.subscribeDefs(draw));
  // A pad came or went: the pad caps show only while one is there. (The hub also hears each sheet that opens or closes: those draw nothing.)
  const padsHeard = () => {
    if (hub.pads !== padsDrawn && store.defs().some((d) => d.kind === "pad")) draw();
  };
  hub.heard.add(padsHeard);
  cleanup.push(() => void hub.heard.delete(padsHeard));
  draw();

  // ---- open, close, ask ----

  /** The open panel as a sheet for the pad; its close. */
  let unsheet = () => {};
  /** A pad binding's cap that waits takes the next new pad press; else the pad moves, presses and goes back as in any sheet. */
  const padPress = (b: PadButton) => {
    const take = waiting?.button;
    if (!take) return false;
    take(b);
    return true;
  };
  const sheet = { root: panel, back, press: padPress, modal: true };
  const open = () => {
    if (destroyed || isOpen) return;
    isOpen = true;
    returnTo = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    panel.dataset.open = scrim.dataset.open = "true";
    key?.setAttribute("aria-expanded", "true");
    // On the list before the game's onOpen, as in every kit sheet: sheetsOpen() there counts the panel. On top again after it: a Paused card that
    // the game shows in onOpen is under the panel.
    unsheet = sheetOpened(sheet);
    options.onOpen?.();
    onTop(panel);
    closeKey.focus();
  };
  const close = () => {
    if (destroyed || !isOpen) return;
    answer?.(false);
    stopWaiting();
    isOpen = false;
    unsheet();
    panel.dataset.open = scrim.dataset.open = "false";
    key?.setAttribute("aria-expanded", "false");
    options.onClose?.();
    if (options.focusAfterClose === "key") (key ?? (returnTo?.isConnected ? returnTo : null))?.focus();
    else releaseFocus(wrap);
  };
  key?.addEventListener("click", () => (isOpen ? close() : open()));
  closeKey.addEventListener("click", close);
  scrim.addEventListener("click", close);

  /** The question in the panel: one at a time (a new one answers the old with no), and closing the panel answers no. */
  let answer: ((yes: boolean) => void) | null = null;
  const askInPanel = (q: string, yesWord: string) =>
    new Promise<boolean>((resolve) => {
      answer?.(false);
      question.textContent = q;
      yesKey.textContent = yesWord;
      askBox.hidden = false;
      resetKey.hidden = true;
      answer = (yes) => {
        answer = null;
        askBox.hidden = true;
        resetKey.hidden = false;
        resolve(yes);
        focusResetOrLast();
      };
      open();
      yesKey.focus();
    });
  yesKey.addEventListener("click", () => answer?.(true));
  noKey.addEventListener("click", () => answer?.(false));
  /** The game's own card is above the panel: while it asks, the panel does not hold the pad from it. */
  const askGame = async (q: string, confirm: NonNullable<typeof options.confirm>) => {
    sheet.modal = false;
    try {
      return await confirm(q);
    } finally {
      sheet.modal = true;
    }
  };
  const ask = (q: string, yesWord: string): Promise<boolean> => (options.confirm ? askGame(q, options.confirm) : askInPanel(q, yesWord));
  /** Pad B and Start: what Escape does. An open question gets no; else a cap that waits stops; else the panel closes. */
  function back() {
    if (answer) answer(false);
    else if (waiting) stopWaiting();
    else close();
  }
  cleanup.push(() => answer?.(false), stopWaiting);

  resetKey.addEventListener("click", () => {
    void ask(w.resetQuestion, w.reset).then((yes) => {
      if (!yes || destroyed) return;
      store.reset();
      if (isOpen && (!panel.contains(document.activeElement) || (document.activeElement === resetKey && resetKey.disabled))) focusResetOrLast();
    });
  });

  const onKey = (e: KeyboardEvent) => {
    if (!isOpen) return;
    if (e.key === "Escape") {
      // Escape answers an open question first, then closes the panel.
      if (answer) answer(false);
      else close();
      return;
    }
    if (e.key === "Tab") {
      // The panel holds the focus while it is open (it covers the game).
      const all = focusable(panel);
      if (!all.length) return;
      const first = all[0];
      const last = all[all.length - 1];
      if (e.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  document.addEventListener("keydown", onKey);
  cleanup.push(() => document.removeEventListener("keydown", onKey));

  return {
    open,
    close,
    get isOpen() {
      return isOpen;
    },
    destroy() {
      if (destroyed) return;
      if (isOpen) close();
      destroyed = true;
      for (const f of cleanup) f();
      wrap.remove();
    },
  };
}

/** The arrow keys, Home and End in a row of `count` (wrapping): the new place, or null for another key. */
function moveKey(e: KeyboardEvent, at: number, count: number): number | null {
  if (count < 1) return null;
  const from = at < 0 ? 0 : at;
  switch (e.key) {
    case "ArrowRight":
    case "ArrowDown":
      return (from + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return (from - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
