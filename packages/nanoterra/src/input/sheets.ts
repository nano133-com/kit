// The sheets over the game, newest last: the kit's panels (each one says when it opens and closes) and a game's own screens. A pad (`listenPad`)
// moves through the newest; a game asks `sheetsOpen()` instead of counting its sheets. One list a page, on globalThis, so two copies of the package
// share it. Nothing runs at import.

import type { PadButton } from "./buttons.js";

/** A sheet over the game: a kit panel (they call `sheetOpened` themselves) or a screen of the game's own (a Paused card, a menu, a title, a result card). */
export type OpenSheet = {
  /**
   * The sheet's element. The pad moves the focus among the keys, links and fields inside it, and never outside it. It never clicks the root itself
   * (a backdrop rule closes on that click): with the focus on no key (the root after a tap where the sheet has no key, a title), A shows the ring on
   * the nearest key and clicks nothing.
   */
  root: HTMLElement;
  /** Pad B and Start: what Escape does in this sheet (close it, or answer its open question with no). */
  back(): void;
  /**
   * Optional: a pad button for the sheet's own use. It is asked first at each new press in this sheet, before the pad's own moves. Return true when
   * it used the button. The options panel takes the next button for a binding with it; a title screen can make Start press its Play key.
   */
  press?(button: PadButton): boolean;
  /**
   * Optional (since 0.36.0): the sheet covers the page and is no `<dialog>` from `showModal()` (the kit's Options and sign-in panels). A screen that
   * opens behind it takes the pad only when it closes.
   */
  modal?: boolean;
};

/**
 * One sheet on the list. A sheet that opens again is a new entry, so the close of the old one does nothing. `shown`: it showed since its open. `at`: when
 * its wait to show started (null while the page is hidden: see SHOW_WITHIN).
 */
type Entry = { sheet: OpenSheet; at: number | null; shown: boolean };

/**
 * How long a root that has not shown yet stays on the list (ms), counted only while the page shows. A fade-in with a `visibility` transition reads hidden
 * at the open and shows at its first frame (a `visibility` transition gives "visible" from its start); 1 s leaves room for a transition delay or a slow
 * first frame on a weak phone, and a sheet that never shows keeps the game from the pad for 1 s at most. A hidden page draws no frame: a Paused card that
 * the game shows as the player leaves the tab shows only after the return. So each read while the page is hidden starts the wait again (a `listenPad`
 * reads the list as the tab hides), and the wait counts from the first read after the return.
 */
const SHOW_WITHIN = 1000;

/** (internal) The page's one hub: made at the first call, on globalThis[Symbol.for("n133.pad.1")]. ".1" is the shape's version: a later shape takes ".2". */
export type Hub = {
  /** The open sheets, oldest first. */
  sheets: Entry[];
  /** Told when `sheets` or `pads` changes: the polls (to block at once), the options panels (to redraw), `onSheets`. */
  heard: Set<() => void>;
  /** True while a live `listenPad` reads a pad that the browser maps. The options panel shows its pad caps only then. */
  pads: boolean;
  /** The poll that drives the sheets: one a page, so two copies of the package never both act on one press. */
  driver: object | null;
};

/** (internal) The page's one hub. The only place that writes `globalThis`. */
export function padHub(): Hub {
  const page = globalThis as unknown as Record<symbol, Hub | undefined>;
  return (page[Symbol.for("n133.pad.1")] ??= { sheets: [], heard: new Set(), pads: false, driver: null });
}

/** (internal) Tells everyone on `heard` that the list or `pads` changed. */
export function tell(hub: Hub): void {
  for (const f of [...hub.heard]) {
    try {
      f();
    } catch (e) {
      // A game's `onSheets` that throws must not stop the others (the pad's block at a close) or the kit panel's open and close: it is thrown on its own.
      queueMicrotask(() => {
        throw e;
      });
    }
  }
}

/**
 * (internal) The element is still in the page and shows: not inside the `hidden` attribute, a closed `<dialog>`, `display: none` or `visibility:
 * hidden`. For a sheet's root, and for a frame that has the focus (./pad.ts).
 */
export function shows(el: Element): boolean {
  if (!el.isConnected) return false;
  if (typeof el.checkVisibility === "function") return el.checkVisibility({ visibilityProperty: true });
  // Safari before 17.4 has no checkVisibility.
  return el.getClientRects().length > 0 && el.ownerDocument.defaultView?.getComputedStyle(el).visibility !== "hidden";
}

/** The page is hidden (a tab in the background): it draws no frame, so a root on its way in cannot show yet. */
const away = (root: HTMLElement) => root.ownerDocument?.hidden === true;

/**
 * Drops each sheet whose root left the page, hid after it showed (a forgotten close), or did not show within SHOW_WITHIN of the page's time since its
 * open (a root on its way in, a fade, stays until then). A forgotten close must not leave the game deaf to the pad, or `sheetsOpen()` above 0 for good.
 * Each drop says why.
 */
function heal(hub: Hub): void {
  if (!hub.sheets.length) return;
  const now = globalThis.performance?.now() ?? 0;
  const kept = hub.sheets.filter((e) => {
    const { root } = e.sheet;
    if (shows(root)) return (e.shown = true);
    if (!e.shown && root.isConnected) {
      if (away(root)) {
        e.at = null;
        return true;
      }
      if (now - (e.at ??= now) < SHOW_WITHIN) return true;
    }
    console.warn(
      !root.isConnected
        ? "sheetOpened: a sheet's root left the page, and nothing closed it"
        : e.shown
          ? "sheetOpened: a sheet's root is hidden, and nothing closed it"
          : `sheetOpened: a sheet's root is hidden ${SHOW_WITHIN} ms after its open, and nothing closed it: call sheetOpened after it shows, and its close when it goes`,
    );
    return false;
  });
  if (kept.length === hub.sheets.length) return;
  hub.sheets = kept;
  tell(hub);
}

/**
 * Says that a sheet is open now. Call it AFTER the sheet shows, and call the returned function when it closes (a second call does nothing). The
 * newest open sheet is on top, but never one behind a modal (since 0.36.0: a `<dialog>` from `showModal()`, or a sheet with `modal`); a kit sheet
 * goes back on top after its `onOpen`, so a Paused card that the game shows there is under it. A call with
 * a `root` that is open already replaces the old entry (a sheet that opens again is one sheet).
 *
 * While any sheet is open, every `listenPad` reads nothing, and the pad moves through the top sheet: the D-pad or the left stick move the focus,
 * A presses the focused key, B and Start call `back`. A pad button that is down when a sheet opens or closes does nothing until it goes up: the
 * press that opened a sheet does not act in it, and the press that closed it does not reach the game.
 *
 * A forgotten close must not leave the game deaf to the pad: a sheet whose `root` left the page, or hid after it showed, is dropped at the next read
 * of the list, with one warning in the console that says why. Hidden is the `hidden` attribute, `display: none`, `visibility: hidden` or a closed
 * `<dialog>`; a root that only fades to `opacity: 0`, or moves off the screen, still counts as open: call the close. A root that has not shown yet (a
 * fade-in with a `visibility` transition reads hidden at the open) stays for up to 1 s while the page shows, then it is dropped too; the time while the
 * tab is hidden does not count (a card that the game shows as the player leaves shows after the return). Safe to import and to call on a server (it
 * touches only `globalThis` and the root).
 */
export function sheetOpened(sheet: OpenSheet): () => void {
  const hub = padHub();
  // A root that shows at the open has shown: a hide with no close drops it at the next read, also when nothing read the list while it showed.
  const entry: Entry = { sheet, at: away(sheet.root) ? null : (globalThis.performance?.now() ?? 0), shown: shows(sheet.root) };
  hub.sheets = [...hub.sheets.filter((e) => e.sheet.root !== sheet.root), entry];
  tell(hub);
  return () => {
    if (!hub.sheets.includes(entry)) return;
    hub.sheets = hub.sheets.filter((e) => e !== entry);
    tell(hub);
  };
}

/**
 * (internal) A kit sheet calls it after the game's `onOpen`: the sheet goes back on top of the list. A game that shows a screen of its own there (its
 * Paused card: SPEC step 10 pauses in `onOpen`) puts that screen on the list after the kit's sheet, but under it on the screen, and the pad must move
 * through the kit's sheet. A sheet that `onOpen` closed stays closed.
 */
export function onTop(root: HTMLElement): void {
  const hub = padHub();
  const entry = hub.sheets.find((e) => e.sheet.root === root);
  if (!entry || entry === hub.sheets[hub.sheets.length - 1]) return;
  hub.sheets = [...hub.sheets.filter((e) => e !== entry), entry];
  tell(hub);
}

/**
 * How many sheets are open now, the kit's and the game's own: for `holdPointer(sheetsOpen() > 0)` and a game's own keys. A game whose engine reads the
 * controller itself asks `gameWaits()` instead (./waits.ts): the press that closed the last sheet must not reach the game.
 */
export function sheetsOpen(): number {
  const hub = padHub();
  heal(hub);
  return hub.sheets.length;
}

/** Calls `fn(open)` each time the count of open sheets changes (an open, a close, a forgotten sheet dropped). Returns the function that takes `fn` away. */
export function onSheets(fn: (open: number) => void): () => void {
  const hub = padHub();
  let last = sheetsOpen();
  const heard = () => {
    const open = sheetsOpen();
    if (open !== last) fn((last = open));
  };
  hub.heard.add(heard);
  return () => void hub.heard.delete(heard);
}

/** The element is in a `<dialog>` from `showModal()`: all of the page outside such a dialog is inert. */
function inDialog(root: HTMLElement): boolean {
  try {
    return !!root.closest?.("dialog:modal");
  } catch {
    // A browser that does not know ":modal" (Safari before 15.6).
    return false;
  }
}

/**
 * (internal) The sheet that the pad moves through, or null: the newest open one that no modal covers. A screen that opens behind a modal (a result
 * card on a timer, under an open menu) cannot take the focus, so the pad stays in the modal. Every read drops the sheets that the heal drops first
 * (a root on its way in stays).
 */
export function topSheet(): OpenSheet | null {
  const hub = padHub();
  heal(hub);
  const newest = hub.sheets.map((e) => e.sheet).reverse();
  const dialog = newest.find((s) => inDialog(s.root));
  if (dialog) return dialog;
  const covers = newest.filter((s) => s.modal);
  return (covers.length ? newest.find((s) => s.modal || covers.some((c) => c.root.contains(s.root))) : newest[0]) ?? null;
}
