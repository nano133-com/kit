// The pad in a sheet (internal: ./pad.ts runs it once a frame while a sheet is open). The D-pad or the left stick move the focus by position, with a
// menu's repeat; A clicks the focused element; B and Start call the sheet's `back`. It moves the real focus and sends no fake key: a fake key runs no
// browser default (Tab, a slider, a list), does not close a `<dialog>`, and a key binding that waits would take it as its new key.

import { PAD_BUTTONS } from "./buttons.js";
import type { OpenSheet } from "./sheets.js";

/** The bits of the pad's state: 0 to 15 are the buttons (in `PAD_BUTTONS` order), these two are the sticks out of their dead zone. */
export const LEFT_STICK = 1 << 16;
export const RIGHT_STICK = 1 << 17;
export const BUTTONS = 0xffff;
/** On `<html>` while the pad is the last input: the kit's sheets show their focus ring with it, and a game's own CSS may too. */
export const MARK = "data-n133-input";

/** A held direction moves once, again after FIRST ms, then every NEXT ms. A, B and Start never repeat. */
const FIRST = 400;
const NEXT = 120;
/** The left stick as a direction: on at ON along its larger axis, off again under OFF. */
const ON = 0.5;
const OFF = 0.3;
/** What the pad may focus. Never an iframe: the cross-origin friends window would keep the focus, and the pad can do nothing inside it. */
const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex]";

/** Up, down, left, right: the D-pad's buttons 12 to 15, in that order. */
type Dir = 0 | 1 | 2 | 3;

/** (internal) What the driver keeps from frame to frame. */
export type Driver = {
  /** The buttons and sticks that a change blocked (bits as above): they act again only after they go up, or come back to the centre. */
  blocked: number;
  /** The top sheet of the last frame: a new one gets the focus shown when the pad is the last input. */
  top: OpenSheet | null;
  /** The direction that moved last and is still held, and when it moves again. */
  dir: Dir | null;
  nextAt: number;
  /** The left stick's direction now, with its own on and off levels. */
  tilt: Dir | null;
};

export const newDriver = (): Driver => ({ blocked: 0, top: null, dir: null, nextAt: 0, tilt: null });

/** (internal) One frame of the pad, as ./pad.ts gives it. */
export type DriveFrame = {
  /** What is down now (bits as above). */
  held: number;
  /** The buttons that went down in this frame. */
  presses: number;
  /** The left stick, its dead zone taken out. */
  left: { readonly x: number; readonly y: number };
  /** The frame's time (ms). */
  now: number;
  /** The press that showed the first pad to the page: in a sheet it only shows the focus. */
  wake: boolean;
  doc: { activeElement?: Element | null; documentElement?: HTMLElement | null };
};

/** One frame of the pad in the top sheet: one new press acts (the lowest button first), and the others of the frame count as held. */
export function drive(d: Driver, top: OpenSheet, f: DriveFrame): void {
  const { root } = top;
  const focused = () => f.doc.activeElement ?? null;
  const fresh = top !== d.top;
  if (fresh) {
    d.top = top;
    d.dir = d.tilt = null;
  }
  // The waking press shows where the focus is and does nothing else: the first A must never start a passkey, buy, or close Options (its Close key has
  // the focus at open). It acts on the second press. When the focus is on a key already, the ring shows by the sheet's `data-n133-input` rule (the
  // poll set the mark at this press): a focus() on the element that has the focus already shows no ring in Chrome (see `show`). A new sheet keeps a
  // focus that it put on no key itself (the shop's title, for a screen reader): the first press moves from there.
  if (f.wake || (fresh && f.doc.documentElement?.getAttribute(MARK) === "pad")) showFocus(root, focused(), !f.wake);
  if (f.wake) {
    d.blocked |= f.held;
    return;
  }
  const free = f.held & ~d.blocked;
  const dpad = (free >> 12) & 15;
  const dir = dpad ? lowest(dpad) as Dir : free & LEFT_STICK ? tilt(d, f.left) : (d.tilt = null);
  const pressed = f.presses & ~d.blocked & BUTTONS;
  if (pressed) {
    const b = lowest(pressed);
    const used = !!top.press?.(PAD_BUTTONS[b]);
    if (!used && b === 0) click(root, focused());
    else if (!used && (b === 1 || b === 9)) top.back();
    else if (!used && b >= 12) move(root, focused(), (b - 12) as Dir);
    if (b >= 12 || dir !== d.dir) {
      d.dir = dir;
      d.nextAt = used ? Infinity : f.now + FIRST;
    }
    return;
  }
  if (dir === null) d.dir = null;
  else if (dir !== d.dir) {
    // The stick tilted into a new direction: a move, as a D-pad press is.
    move(root, focused(), dir);
    d.dir = dir;
    d.nextAt = f.now + FIRST;
  } else if (f.now >= d.nextAt) {
    move(root, focused(), dir);
    d.nextAt = f.now + NEXT;
  }
}

/** The index of the lowest bit that is set. */
export const lowest = (bits: number) => 31 - Math.clz32(bits & -bits);

/** The left stick's direction: on at ON along its larger axis, and kept while it is still OFF or more out that way. */
function tilt(d: Driver, s: { x: number; y: number }): Dir | null {
  const along = [-s.y, s.y, -s.x, s.x];
  if (d.tilt !== null && along[d.tilt] >= OFF) return d.tilt;
  const ax = Math.abs(s.x);
  const ay = Math.abs(s.y);
  if (Math.max(ax, ay) < ON) return (d.tilt = null);
  return (d.tilt = ay >= ax ? (s.y < 0 ? 0 : 1) : s.x < 0 ? 2 : 3);
}

/** The elements of the sheet that the pad may focus, in document order: shown, not disabled, not inside `hidden` or `inert`, never an iframe. */
function targets(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) =>
      el.tabIndex >= 0 &&
      el.tagName !== "IFRAME" &&
      !el.matches(":disabled") &&
      !el.closest("[hidden], [inert]") &&
      el.getClientRects().length > 0 &&
      (typeof el.checkVisibility !== "function" || el.checkVisibility({ visibilityProperty: true })),
  );
}

/**
 * Focuses with the ring shown, and scrolls the least. `focusVisible` (Chrome 145, Firefox 104, Safari 18.4) shows it when the focus MOVES. A focus()
 * on the element that has the focus already shows no ring (Chrome 159, after a mouse click and then a pad press), and an older browser has no
 * `focusVisible`: there the sheet's `data-n133-input` rule shows the ring, so each sheet needs that rule. Never a blur and a focus again: a blur
 * would end the options panel's wait for a button.
 */
function show(el: HTMLElement): void {
  el.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

type Box = { left: number; right: number; top: number; bottom: number };

/** The focused element when it is one of the targets; else null (the focus is on no key: a title, the root, a frame, `<body>`). */
const on = (list: HTMLElement[], at: Element | null): HTMLElement | null => (list.includes(at as HTMLElement) ? (at as HTMLElement) : null);

/** A target as `nearest` weighs it: in the beam or not, how far its near and far edges are past `from`'s edge (below 0: behind), and its score. */
type Way = { el: HTMLElement; beam: boolean; near: number; far: number; score: number };

/**
 * From a key, two boxes that overlap by this much or less are apart: the square boxes of round keys side by side on a ring overlap across the move
 * (the emote wheel's places by up to 4.3 px: the move must go to the key in line, Edit or Done in the middle), and a row that scrolls a few px
 * under a sheet's header line overlaps the header's keys along it (Looks on a phone held sideways: Up from the first Buy and Down from Close go to
 * the tabs).
 */
const SIDE = 6;

type Scroller = { el: HTMLElement; rect: Box; bottom: number; top: number; extraY: number };

/** A sticky ancestor of `el` inside `sc` stays pinned to its top or bottom edge instead of moving with `scrollTop`. */
function stickyEdge(el: Element, sc: HTMLElement, win: Window): "top" | "bottom" | null {
  for (let a: Element | null = el; a && a !== sc; a = a.parentElement) {
    const st = win.getComputedStyle(a);
    if (st.position !== "sticky") continue;
    if (st.top !== "auto") return "top";
    if (st.bottom !== "auto") return "bottom";
  }
  return null;
}

/**
 * Unfolds every vertical scroll container in `scrollers` (outermost first) to its full height so up and down follow the layout order on screen even
 * when a list is scrolled: rows scrolled behind a fixed header stay below that header instead of jumping above it, and a fixed footer stays below the
 * list.
 */
function unfoldY(el: Element | null | undefined, r: Box, scrollers: Scroller[], win: Window | null): Box {
  if (!scrollers.length) return r;
  let dy = 0;
  for (const sc of scrollers) {
    if (el && sc.el.contains(el)) {
      const edge = win ? stickyEdge(el, sc.el, win) : null;
      dy += edge === "top" ? 0 : edge === "bottom" ? sc.extraY : sc.top;
    } else if (r.top + dy >= sc.bottom - SIDE && r.left < sc.rect.right && r.right > sc.rect.left) {
      dy += sc.extraY;
    }
  }
  return dy ? { left: r.left, right: r.right, top: r.top + dy, bottom: r.bottom + dy } : r;
}

/** Vertical scroll containers strictly inside `root` that hold at least one target, outermost first. */
function scrollersIn(root: HTMLElement, list: HTMLElement[]): Scroller[] {
  const win = root.ownerDocument?.defaultView;
  if (!win?.getComputedStyle) return [];
  const seen = new Set<HTMLElement>();
  const raw: Omit<Scroller, "bottom">[] = [];
  for (const t of list) {
    for (let p = t.parentElement; p && p !== root; p = p.parentElement) {
      if (seen.has(p)) break;
      seen.add(p);
      const extraY = p.scrollHeight - p.clientHeight;
      if (extraY <= 1) continue;
      if (!/(auto|scroll)/.test(win.getComputedStyle(p).overflowY)) continue;
      raw.push({ el: p, rect: p.getBoundingClientRect(), top: p.scrollTop, extraY });
    }
  }
  raw.sort((a, b) => (a.el.contains(b.el) ? -1 : b.el.contains(a.el) ? 1 : 0));
  const out: Scroller[] = [];
  for (const sc of raw) {
    const bottom = unfoldY(sc.el, sc.rect, out, win).bottom;
    out.push({ ...sc, bottom });
  }
  return out;
}

/** True when `r` is scrolled completely outside `sc`'s visible vertical area. */
const clippedY = (r: Box, sc: Scroller) => r.bottom <= sc.rect.top + SIDE || r.top >= sc.rect.bottom - SIDE;

/**
 * The target nearest to `from` in a direction. Only a target whose centre is at least 1 px ahead counts.
 *
 * From `key` (`move`: the focused key, which never counts), a target is in the beam when its box overlaps the key's across the move by more than
 * SIDE px.
 * - Up and down unfold vertical scroll containers (`unfoldY`), so a row scrolled behind a fixed header stays below the header, then take the next row
 *   first as a TV or a console moves (the beam rule of Android's FocusFinder), in four steps:
 *   1. A target of the same row (out of the beam, and not wholly ahead) counts only when no target in the beam lies ahead.
 *   2. A target drops out when another lies wholly between it and the key.
 *      In both, two boxes may overlap along the move by SIDE px, at either edge.
 *   3. A target in the beam beats one outside it.
 *   4. The lower 13 x gap² + offset² wins: the gap from the key's edge to the target's near edge (at least 0), and the offset between the centres
 *      across the move.
 *   Each step looks at the whole list, so the order of the targets in the page changes the answer only in a tie (the first wins).
 * - Left and right take only a target in the horizontal beam (beside the key on screen, and not clipped out of sight behind another scroll container),
 *   by the distance along: pressing left or right at the end of a row never jumps to a key far above or below.
 * - `land` (no `key`) keeps the old score (`along + 2 * across`, with any overlap as the beam) in every direction: from the middle of the top edge,
 *   the gap² put a small Close in the corner before the first key under the title, and the first A closed the sheet.
 */
function nearest(root: HTMLElement, list: HTMLElement[], from: Box, dir: Dir, key?: HTMLElement, at?: Element | null): HTMLElement | null {
  const across = dir >= 2;
  const ahead = dir === 1 || dir === 3 ? 1 : -1;
  const row = !!key && !across;
  const side = key ? SIDE : 0;
  const scrollers = scrollersIn(root, list);
  const win = scrollers.length ? (root.ownerDocument?.defaultView ?? null) : null;
  const src = across ? from : unfoldY(key ?? at, from, scrollers, win);
  let ways: Way[] = [];
  for (const el of list) {
    if (el === key) continue;
    const raw = el.getBoundingClientRect();
    if (
      key &&
      across &&
      scrollers.some((sc) => {
        const inEl = sc.el.contains(el);
        const inKey = sc.el.contains(key);
        return inEl !== inKey && (inEl ? clippedY(raw, sc) : clippedY(from, sc));
      })
    )
      continue;
    const r = across ? raw : unfoldY(el, raw, scrollers, win);
    const dx = (r.left + r.right - src.left - src.right) / 2;
    const dy = (r.top + r.bottom - src.top - src.bottom) / 2;
    const along = ahead * (across ? dx : dy);
    if (along < 1) continue;
    const beam = across ? r.top < src.bottom - side && r.bottom > src.top + side : r.left < src.right - side && r.right > src.left + side;
    if (key && across && !beam) continue;
    const near = ahead > 0 ? r.top - src.bottom : src.top - r.bottom;
    const far = ahead > 0 ? r.bottom - src.bottom : src.top - r.top;
    const gap = Math.max(0, near);
    ways.push({ el, beam, near, far, score: row ? 13 * gap * gap + dx * dx : along + 2 * (beam ? 0 : Math.abs(across ? dy : dx)) });
  }
  if (row) {
    if (ways.some((w) => w.beam)) ways = ways.filter((w) => w.beam || w.near >= -SIDE);
    ways = ways.filter((y, _, all) => !all.some((x) => x.near >= -SIDE && x.near < y.near && x.far <= y.near + SIDE));
    if (ways.some((w) => w.beam)) ways = ways.filter((w) => w.beam);
  }
  let best: Way | null = null;
  for (const w of ways) if (!best || w.score < best.score) best = w;
  return best?.el ?? null;
}

/**
 * The focus is on no key: the ring goes to the nearest target by the old score (see `nearest`), in `dir` first, then down, up, right and left. It
 * starts from the focused element's box when that is inside the sheet (a title, a frame), else from the middle of the sheet's top edge: the root
 * itself has the focus (a tap where the sheet has no key; the middle of a root that covers the screen is no place to start: a Paused card's A landed
 * on Quit), the focus fell to `<body>`, or the sheet opened with the focus outside it. Never the first key only because it comes first (often Close).
 * A sheet with a key always gets the ring on one: when no key is 1 px or more away in any direction (the focus on a wrapper around its one key,
 * centred on it), the nearest key by distance.
 */
function land(root: HTMLElement, at: Element | null, list: HTMLElement[], dir?: Dir): void {
  if (!list.length) return;
  const inside = !!(at && at !== root && root.contains(at));
  let from: Box;
  if (inside) from = at.getBoundingClientRect();
  else {
    const r = root.getBoundingClientRect();
    const x = (r.left + r.right) / 2;
    from = { left: x, right: x, top: r.top, bottom: r.top };
  }
  for (const d of [dir ?? 1, 1, 0, 3, 2] as Dir[]) {
    const el = nearest(root, list, from, d, undefined, inside ? at : null);
    if (el) return show(el);
  }
  const gap = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return Math.hypot(r.left + r.right - from.left - from.right, r.top + r.bottom - from.top - from.bottom);
  };
  show(list.reduce((a, b) => (gap(b) < gap(a) ? b : a)));
}

/** The waking press, or a new sheet: the focused key shows its ring; with the focus on no key, the nearest key gets it (unless `keep`: see `drive`). */
function showFocus(root: HTMLElement, at: Element | null, keep: boolean): void {
  const list = targets(root);
  const el = on(list, at);
  if (el) show(el);
  else if (!(keep && at && root.contains(at))) land(root, at, list);
}

/**
 * A: a click on the focused key. A slider or a list takes left and right, not A. With the focus on no key, A shows the ring on the nearest one and
 * clicks nothing: a click() on the root is a press on the backdrop, which closes the sheet.
 */
function click(root: HTMLElement, at: Element | null): void {
  const list = targets(root);
  const el = on(list, at);
  if (!el) return land(root, at, list);
  if (el.tagName === "SELECT" || (el.tagName === "INPUT" && (el as HTMLInputElement).type === "range")) return;
  el.click();
}

/** A bubbling event, made by the element's own window (a test's page may be another one). */
function fire(el: HTMLElement, type: string): void {
  el.dispatchEvent(new (el.ownerDocument.defaultView ?? globalThis).Event(type, { bubbles: true }));
}

/**
 * One move in a direction: a widget that takes left and right takes them; else the nearest key that way; else up and down go in document order. With
 * the focus on no key, the nearest key that way (see `land`).
 */
function move(root: HTMLElement, at: Element | null, dir: Dir): void {
  const list = targets(root);
  const from = on(list, at);
  if (!from) return land(root, at, list, dir);
  const across = dir >= 2;
  const ahead = dir === 1 || dir === 3 ? 1 : -1;
  if (across && widget(from, ahead)) return;
  const best = nearest(root, list, from.getBoundingClientRect(), dir, from);
  if (best) return show(best);
  // None ahead: up and down go to the next or the previous element in document order, with a wrap (the Arcade Menu's rule). Left and right do nothing:
  // a press to the right at the end of a row must not jump to the next row.
  if (across || !list.length) return;
  const after = list.filter((el) => from.compareDocumentPosition(el) & 4);
  const before = list.filter((el) => from.compareDocumentPosition(el) & 2);
  show(ahead > 0 ? (after[0] ?? list[0]) : (before[before.length - 1] ?? list[list.length - 1]));
}

/** Left and right on a radio of a group, a slider or a list: the next value, as the arrow keys give it. True when the element took the move. */
function widget(at: HTMLElement, ahead: 1 | -1): boolean {
  if (at.getAttribute("role") === "radio") {
    const radios = Array.from(at.closest('[role="radiogroup"]')?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []);
    const i = radios.indexOf(at);
    if (i < 0) return false;
    const next = radios[(i + ahead + radios.length) % radios.length];
    // The options' own arrow rule: the next radio is chosen and takes the focus.
    next.click();
    show(next);
    return true;
  }
  if (at.tagName === "INPUT" && (at as HTMLInputElement).type === "range") {
    const range = at as HTMLInputElement;
    const was = range.value;
    try {
      if (ahead > 0) range.stepUp();
      else range.stepDown();
    } catch {
      return true;
    }
    // The options panel keeps the value on `input` and says "done" on `change`, as for an arrow key: both at each step, so a sheet that closes
    // before the direction is let go loses nothing.
    if (range.value !== was) {
      fire(range, "input");
      fire(range, "change");
    }
    return true;
  }
  if (at.tagName === "SELECT") {
    const list = at as HTMLSelectElement;
    let i = list.selectedIndex + ahead;
    while (i >= 0 && i < list.options.length && list.options[i].disabled) i += ahead;
    // The list never opens: it is the browser's own window. Left and right change the value in place.
    if (i >= 0 && i < list.options.length && i !== list.selectedIndex) {
      list.selectedIndex = i;
      fire(list, "input");
      fire(list, "change");
    }
    return true;
  }
  return false;
}
