// A game controller (a pad) for a game in the browser: `listenPad`. No package: the browser's Gamepad API, read once a frame.
//
// THE FAULTS: a browser gives a page the pad only through `navigator.getGamepads()`, read each frame, and every game had to write the same loop. The
// two that did (the Arcade's menus and Feeless Freeway) each found other faults: the first press was lost, a button held across a pause acted again, a
// pad that left while held kept its button down, two buttons for one action leaked a hold, and the pad could open Options but not close it. And the
// browsers differ: Firefox changes one pad object in place (a kept object never shows a press), Chrome freezes the last sample in a hidden tab (a held
// button stays held there), Safari sends nothing to a window without the focus, and a trigger is "pressed" in Chrome at a light touch.
//
// One poll a page and a copy of the package, shared by every `listenPad`. It runs only while a listener listens, a pad that the browser maps is there,
// the tab shows and the window has the focus. A held button or stick does nothing after a change until it is let go. While a sheet is open (./sheets.ts),
// the pad moves through it (./drive.ts) and the game reads nothing. While the focus is in a frame of the page (a game that it frames, a video), the
// page reads nothing: the pad goes where the keys go.

import { PAD_BUTTONS, type PadButton } from "./buttons.js";
import { chromeFocus } from "./chromeFocus.js";
import { BUTTONS, drive, LEFT_STICK, lowest, MARK, newDriver, RIGHT_STICK, type Driver } from "./drive.js";
import { padHub, shows, tell, topSheet } from "./sheets.js";

type Listens = Pick<EventTarget, "addEventListener" | "removeEventListener">;
/** What the pad needs of the window: its events, its frames, `navigator.getGamepads` and `top` (to know a frame of another page). Given in a test. */
type PadWindow = Listens & {
  requestAnimationFrame(cb: (t: number) => void): number;
  cancelAnimationFrame(id: number): void;
  navigator: { getGamepads?(): ArrayLike<Gamepad | null> };
  top?: unknown;
};
/** What the pad needs of the document. Given in a test. */
type PadDocument = Listens & { hidden?: boolean; hasFocus?(): boolean; activeElement?: Element | null; documentElement?: HTMLElement | null };

/** What `listenPad` returns. Read it at any time, in your own frame. */
export type Pad = {
  /**
   * True while the pad button is held, on any pad that the kit reads. With a list: while any of them is held (`down(["South", "RightTrigger"])` is ONE
   * hold, so its edges are the action's, not each button's). It reads false while a sheet is open, and after a change until the button goes up and
   * down again. A change is: this `listenPad` started, the player left the page and came back, you called `release()`, or a sheet opened or closed.
   * A trigger is down from half way, and up again under 0.3.
   */
  down(button: PadButton | readonly PadButton[]): boolean;
  /**
   * A stick with its dead zone taken out: x and y from -1 to 1, its length at most 1 (1 from 0.95 out). y is +1 DOWN, as the browser gives it: a walk
   * forward is `-y`. It reads 0 while a sheet is open, and after a change until it comes back to the centre. A stick is a speed: multiply the right
   * stick by your frame's seconds for the camera.
   */
  stick(side: "left" | "right"): { readonly x: number; readonly y: number };
  /** True while a pad that the kit reads is there (a pad that the browser maps). A browser shows a pad only after a press on it: say "Press any button", never "Move a stick". */
  readonly connected: boolean;
  /**
   * When a hand last used the pad (`performance.now()` ms; 0 before). A new press counts, and so does a stick that moved 0.15 or more since it last
   * counted. A stick that drifts, a held button and a pad that connects do not. For an idle check ("Still there?") and the hints of the device used last.
   */
  readonly usedAt: number;
  /**
   * The browser's own object for the pad used last, as at the last pad frame; with no mapped pad, the first other pad, read at this access; null with
   * no pad. For what this helper does not do: rumble (`vibrationActuator`), the pad's name (`id`), and a pad that the browser does not map (`mapping`
   * "": read it each frame yourself; none of the rules above covers it).
   */
  readonly gamepad: Gamepad | null;
  /**
   * Lets go: every pad button and stick that is down now reads as up until it goes up (and down again). Call it in your own `release` (the one that
   * `releaseWhenLost` calls, and where your controls stop for a reason of your own). A leave and a sheet do it by themselves.
   */
  release(): void;
  /** Stops this listener. When the last one stops, the poll stops and takes its listeners away. */
  off(): void;
};

/** Options of `listenPad`. More may come (a dead zone) with no break. */
export type PadOptions = {
  /**
   * Called with true when the first pad that the kit reads comes, and with false when the last one goes. The true comes inside the browser's
   * `gamepadconnected` event when there is one: Safari lets a pad start a sound only there, so resume your `AudioContext` in it. A pad that is there
   * already when you call `listenPad` calls it with true just after the call returns.
   */
  onConnect?(connected: boolean): void;
};

/** A stick is 0 under DEAD from the centre, and 1 from FULL out (many sticks stop short of 1 on the axes). */
const DEAD = 0.15;
const FULL = 0.95;
/** A button is down from DOWN, and up again under UP: a trigger does not flicker at one level, and does not turn down at Chrome's "pressed" (0.12). */
const DOWN = 0.5;
const UP = 0.3;
/** How far a stick moves before it counts as a hand's use (`usedAt`). */
const MOVED = 0.15;

type Stick = { readonly x: number; readonly y: number };
const CENTRE: Stick = { x: 0, y: 0 };

/** One `listenPad`. Its own blocks: a change that one listener sees (its start, its `release()`) blocks nothing for the others. */
type Listener = { blocked: number; on: boolean; onPress?: (button: PadButton) => void; opts: PadOptions };

/** The poll of one window, shared by its listeners. Bits of `held`, `last` and each `blocked`: 0 to 15 the buttons, then the left and the right stick. */
type Poll = {
  win: PadWindow;
  doc: PadDocument;
  listeners: Listener[];
  driver: Driver;
  /** What is down now, made from copies of the numbers: never from a kept `Gamepad` object, which Firefox changes in place. */
  held: number;
  /** `held` at the end of the last frame. A press is a bit of `held` that is not in `last`. */
  last: number;
  sticks: [Stick, Stick];
  /** Where each stick last counted as a hand's use. */
  seen: [Stick, Stick];
  /** The index of the pad that gave each stick, and of the pad used last (for `gamepad`). */
  from: [number, number];
  used: number;
  usedAt: number;
  /** The pads that the browser maps, as at the last scan. */
  pads: Gamepad[];
  connected: boolean;
  focused: boolean;
  /** A mapped pad came with a `gamepadconnected`: only the first one is the waking press. */
  heard: boolean;
  /** The next frame is the first after a return: it gives no press, and blocks what is down. */
  fresh: boolean;
  raf: number;
  /** The list of sheets as the poll last saw it: a change blocks what is down. */
  top: unknown;
  count: number;
  close: () => void;
};

/** One poll for each window and each copy of the package. */
const polls = new WeakMap<object, Poll>();

/**
 * A game controller (a pad) for a game in the browser, with no package: the browser's Gamepad API, read once a frame. Call it ONCE, when the page
 * starts, before the player's first press: a browser shows a pad to the page only after a press on it, and on Android a press before this call can act
 * as the system's Back. Another call (a menu, another module) shares the same poll.
 *
 * It reads the pads that the browser maps (`mapping` "standard"), all as one: a button is down when it is down on any of them. It reads them only
 * while a pad is there, the tab shows and the window has the focus: never in a hidden tab, never with no pad. Buttons are named by place (`PadButton`).
 *
 * `onPress` hears each new press of a pad button while no sheet is open (see `sheetOpened`): give it one-time actions (jump, open Options). The newest
 * listener hears a press first; a listener that opens a sheet ends that press for the others. A held button never calls it twice, and a button that
 * was down at a change (see `down`) calls it only after it goes up and down again. The press that shows the first pad to the page counts.
 *
 * While a sheet is open, the pad moves through it with no code of yours. On a server, or where the browser has no Gamepad API, it returns a pad that
 * reads nothing; a `Permissions-Policy` that blocks the pad reads as "no pad". `win` and `doc` are given in a test.
 */
export function listenPad(
  onPress?: (button: PadButton) => void,
  opts: PadOptions = {},
  win: PadWindow = globalThis.window,
  doc: PadDocument = globalThis.document,
): Pad {
  if (!win || !doc || typeof win.navigator?.getGamepads !== "function" || typeof win.requestAnimationFrame !== "function") return inert();
  const p = polls.get(win) ?? open(win, doc);
  const me: Listener = { blocked: p.held, on: true, onPress, opts };
  p.listeners.push(me);
  if (p.connected) queueMicrotask(() => void (me.on && p.connected && opts.onConnect?.(true)));
  start(p);
  // `down` and `stick` read the list of sheets FIRST: when the read drops a sheet that nothing closed, the drop blocks what is down, and the read must
  // see that block. (The A that pressed a forgotten Paused card's Resume must not jump.)
  return {
    down(button) {
      if (!me.on || topSheet()) return false;
      const free = p.held & ~me.blocked;
      if (!(free & BUTTONS)) return false;
      return (typeof button === "string" ? [button] : button).some((b) => {
        const i = PAD_BUTTONS.indexOf(b);
        return i >= 0 && (free & (1 << i)) !== 0;
      });
    },
    stick(side) {
      const i = side === "right" ? 1 : 0;
      if (!me.on || topSheet() || !(p.held & ~me.blocked & (i ? RIGHT_STICK : LEFT_STICK))) return { x: 0, y: 0 };
      return { x: p.sticks[i].x, y: p.sticks[i].y };
    },
    get connected() {
      return me.on && p.connected;
    },
    get usedAt() {
      return p.usedAt;
    },
    get gamepad() {
      if (!me.on) return null;
      if (p.pads.length) return p.pads.find((g) => g.index === p.used) ?? p.pads[0];
      const list = read(p);
      for (let i = 0; i < list.length; i++) if (list[i]?.connected) return list[i];
      return null;
    },
    release() {
      me.blocked |= p.held;
    },
    off() {
      if (!me.on) return;
      me.on = false;
      p.listeners.splice(p.listeners.indexOf(me), 1);
      if (!p.listeners.length) p.close();
    },
  };
}

/** The pad of a server, or of a browser with no Gamepad API: it reads nothing. */
function inert(): Pad {
  return { down: () => false, stick: () => ({ x: 0, y: 0 }), connected: false, usedAt: 0, gamepad: null, release() {}, off() {} };
}

/** The window's pads now, or none: a `Permissions-Policy` that blocks the pad throws `SecurityError`. */
function read(p: Poll): ArrayLike<Gamepad | null> {
  try {
    return p.win.navigator.getGamepads?.() ?? [];
  } catch {
    return [];
  }
}

/** The poll of a window: its listeners, and one scan. No frame yet. */
function open(win: PadWindow, doc: PadDocument): Poll {
  const hub = padHub();
  const p: Poll = {
    win,
    doc,
    listeners: [],
    driver: newDriver(),
    held: 0,
    last: 0,
    sticks: [CENTRE, CENTRE],
    seen: [CENTRE, CENTRE],
    from: [-1, -1],
    pads: [],
    used: -1,
    usedAt: 0,
    connected: false,
    // A frame of another page (the Nanoterra app) counts as focused from the start: a pad press does not move the focus into it. (A page whose focus
    // is in a frame of its own reads nothing: see `framed`.)
    focused: win.top !== win || doc.hasFocus?.() !== false,
    heard: false,
    fresh: false,
    raf: 0,
    top: hub.sheets[hub.sheets.length - 1],
    count: hub.sheets.length,
    close: () => {},
  };
  // A leave: the loop stops, and what is down waits to be let go. A return: a scan (a pad that left meanwhile is gone now), and what is down, also a
  // button pressed while the page was away, waits to be let go at once: the game's own frame may run before the pad's next one. That next frame gives
  // no press and blocks again. Chrome sends no pad event to a hidden tab, and its data there is the last sample, frozen: it is never read. The leave
  // reads the list of sheets: in a hidden tab that read starts the wait of a root on its way in again (./sheets.ts), so the time away does not count.
  const leave = () => {
    topSheet();
    block(p);
    stop(p);
  };
  const back = () => {
    scan(p);
    block(p);
    p.fresh = true;
    start(p);
  };
  const heard = () => look(p);
  const events: [Listens, string, (e: Event) => void, AddEventListenerOptions?][] = [
    [win, "gamepadconnected", () => connect(p)],
    [win, "gamepaddisconnected", () => scan(p)],
    [doc, "visibilitychange", () => (doc.hidden ? leave() : back())],
    [win, "pagehide", leave],
    // Only a page that comes back from the browser's cache: every first load has a `pageshow` too, after `load`, and it is no return.
    [win, "pageshow", (e) => (e as PageTransitionEvent).persisted && back()],
    [win, "blur", blur],
    [win, "focus", focus],
    [win, "pointerdown", unmark, { capture: true, passive: true }],
    [win, "keydown", unmark, { capture: true, passive: true }],
  ];
  // A blur into a frame of this page (a game that it frames, the friends window, Turnstile) is no leave, as for `pauseWhenLeft`: the window still has
  // the focus. Each frame asks where it is (`framed`), so the pad comes back when that frame leaves the page, with no event (Chrome 159 sends the page
  // no `focus` when the focused frame is removed), or hides (the page takes the focus back from it).
  function blur(e: Event) {
    if (!e.isTrusted || doc.hasFocus?.()) return;
    p.focused = false;
    leave();
  }
  // A script's `focus` is no return: the window may still have no focus.
  function focus(e: Event) {
    if (!e.isTrusted) return;
    p.focused = true;
    back();
  }
  function unmark(e: Event) {
    if (e.isTrusted && doc.documentElement?.hasAttribute(MARK)) doc.documentElement.removeAttribute(MARK);
  }
  for (const [t, type, f, o] of events) t.addEventListener(type, f, o);
  // Chrome on an iPad gives a tab that is shown again no focus, and with no focus no controller: ./chromeFocus.ts gets it back.
  const unfocus = chromeFocus(win as unknown as Window, doc as unknown as Document);
  hub.heard.add(heard);
  p.close = () => {
    for (const [t, type, f, o] of events) t.removeEventListener(type, f, o);
    unfocus();
    hub.heard.delete(heard);
    stop(p);
    if (hub.driver === p) hub.driver = null;
    if (p.connected) padsThere(false);
    doc.documentElement?.removeAttribute(MARK);
    polls.delete(win);
  };
  polls.set(win, p);
  scan(p);
  // A pad that this scan found showed itself before: no press of it is the waking press. A pad that comes back later is "a pad that came back".
  p.heard = p.connected;
  // A new poll is a change: what is down now waits to be let go, for the driver too. (A screen's own `listenPad` that starts while the A that left
  // the screen before is still held must not click in a sheet that is open already.) It is no hand's use either: no press on the first frame, and a
  // stick that rests out of the centre has not moved.
  p.last = p.held;
  p.seen = [p.sticks[0], p.sticks[1]];
  block(p);
  return p;
}

/**
 * The focus is in a frame of this page that shows and is no part of the open sheet: a game that this page frames, a video, an ad. The keys go there,
 * and the pad goes with them: a framed game reads the pad and this page does not, or both act on one press. A frame in the open sheet (the Nanoterra
 * friends window, Turnstile in the sign-in) is the sheet's: B still goes back. A hidden frame is no place for the pad or the keys: Chrome 159 keeps
 * the focus, and the keys, on a frame that the page hid (its own `hidden` takes the focus away, a hidden stage or sheet around it does not), and a
 * game in it would read the pad too. So the page takes the focus back from it (the frame's window gets a `blur`, and its own pad stops).
 *
 * A page that frames its game inside a web component has the component as its `activeElement`: the focus is followed through each open shadow root
 * to the focused element. The frame is in the sheet when the sheet holds it or any host on that way (`contains` stops at a shadow root).
 */
function framed(doc: PadDocument): boolean {
  const way: Element[] = [];
  for (let at = doc.activeElement; at; at = at.shadowRoot?.activeElement) way.push(at);
  const el = way[way.length - 1];
  if (el?.tagName !== "IFRAME") return false;
  if (shows(el)) {
    const root = topSheet()?.root;
    return !way.some((at) => root?.contains(at));
  }
  (el as HTMLElement).blur?.();
  return false;
}

/** The loop runs only while someone listens, a mapped pad is there, the tab shows and the window has the focus. */
const running = (p: Poll) => p.listeners.length > 0 && p.connected && !p.doc.hidden && p.focused;

function start(p: Poll): void {
  if (!p.raf && running(p)) p.raf = p.win.requestAnimationFrame((t) => frame(p, t));
}

function stop(p: Poll): void {
  if (p.raf) p.win.cancelAnimationFrame(p.raf);
  p.raf = 0;
}

/** A change: each listener and the driver keep what is down now blocked until it goes up (a stick: until it comes back under the dead zone). */
function block(p: Poll, bits = p.held): void {
  for (const l of p.listeners) l.blocked |= bits;
  p.driver.blocked |= bits;
}

/** A sheet that opened or closed since the poll last looked: what is down does nothing until it is let go. The press that opened a sheet does not act in it. */
function look(p: Poll): void {
  const { sheets } = padHub();
  const top = sheets[sheets.length - 1];
  if (top === p.top && sheets.length === p.count) return;
  p.top = top;
  p.count = sheets.length;
  block(p);
}

/** Tells the options panels that a pad came or went (they show their pad caps only while one is there). */
function padsThere(on: boolean): void {
  const hub = padHub();
  if (hub.pads === on) return;
  hub.pads = on;
  tell(hub);
}

/** A button's level: its `value`, or 1 when it is `pressed` with no value. */
const level = (k: GamepadButton | undefined) => (k ? k.value || (k.pressed ? 1 : 0) : 0);

/** A stick's axis, or 0 for a value that is no number or out of -1..1 (an unmapped pad's hat rests at about 1.29). */
function axis(g: Gamepad, i: number): number {
  const v = g.axes[i];
  return typeof v === "number" && v >= -1 && v <= 1 ? v : 0;
}

/** The scaled radial dead zone: 0 under DEAD, then a ramp with no jump and no snap to an axis, 1 from FULL out. */
function deadZone(x: number, y: number): Stick {
  const m = Math.hypot(x, y);
  if (m < DEAD) return CENTRE;
  const k = (Math.min(m, FULL) - DEAD) / ((FULL - DEAD) * m);
  return { x: x * k, y: y * k };
}

/**
 * Reads the pads once: the mapped ones only, all as one. Copies the numbers. Lets go of a block whose button went up or whose stick came back. With
 * no mapped pad left, everything reads up and nothing stays blocked.
 */
function scan(p: Poll): void {
  const list = read(p);
  const pads: Gamepad[] = [];
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    if (g?.connected && g.mapping === "standard") pads.push(g);
  }
  p.pads = pads;
  if (!pads.length) return void (p.connected && gone(p));
  let held = 0;
  for (let b = 0; b < 16; b++) {
    let most = 0;
    for (const g of pads) most = Math.max(most, level(g.buttons[b]));
    if (most >= DOWN || (most >= UP && p.held & (1 << b))) held |= 1 << b;
  }
  for (const side of [0, 1] as const) {
    let far = 0;
    p.sticks[side] = CENTRE;
    for (const g of pads) {
      const s = deadZone(axis(g, side * 2), axis(g, side * 2 + 1));
      const m = Math.hypot(s.x, s.y);
      if (m <= far) continue;
      far = m;
      p.sticks[side] = s;
      p.from[side] = g.index;
    }
    if (far > 0) held |= side ? RIGHT_STICK : LEFT_STICK;
  }
  p.held = held;
  for (const l of p.listeners) l.blocked &= held;
  p.driver.blocked &= held;
  if (p.connected) return;
  p.connected = true;
  padsThere(true);
  for (const l of [...p.listeners]) l.opts.onConnect?.(true);
}

/** The last mapped pad left: all up, nothing blocked, the loop stops, and the options panels take their pad caps away. */
function gone(p: Poll): void {
  p.connected = false;
  p.held = p.last = 0;
  p.sticks = [CENTRE, CENTRE];
  for (const l of p.listeners) l.blocked = 0;
  p.driver = newDriver();
  stop(p);
  padsThere(false);
  for (const l of [...p.listeners]) l.opts.onConnect?.(false);
}

/**
 * A `gamepadconnected`. The first one, with no pad known yet, is the waking press: one frame at once, inside the event (Safari gives a pad a user
 * activation only there, so `onConnect(true)` runs there too). A later one (a second pad, a pad that came back): what the new pad holds is blocked.
 */
function connect(p: Poll): void {
  if (!p.heard && !p.connected) {
    if (p.listeners.length && !p.doc.hidden && p.focused) {
      stop(p);
      frame(p, globalThis.performance?.now() ?? 0, true);
    } else scan(p);
    // A pad that the browser does not map wakes nothing: the first mapped one still does.
    p.heard = p.connected;
    return;
  }
  p.heard = true;
  const was = p.held;
  scan(p);
  block(p, p.held & ~was);
  // A pad that connects is no hand's use: what it holds is no press on the next frame, and its sticks rest where they are.
  p.last |= p.held & ~was;
  p.seen = [p.sticks[0], p.sticks[1]];
  start(p);
}

/**
 * One frame: the list of sheets (a change blocks), a scan, the presses, the hand's use, then the driver (a sheet is open) or `onPress` (none), and
 * the list again. On the waking frame the last frame counts as all up; on the first frame after a return there is no press.
 */
function frame(p: Poll, now: number, wake = false): void {
  p.raf = 0;
  const fresh = p.fresh && !wake;
  p.fresh = false;
  try {
    topSheet();
    look(p);
    scan(p);
    if (!p.connected) return;
    // The focus is in a frame of this page (`framed`): the page reads nothing, and the loop goes on to see the focus come back. The first pad frame
    // after it comes back is a return: no press, and what is down waits to be let go.
    if (framed(p.doc)) {
      block(p);
      p.fresh = true;
      return;
    }
    if (fresh) block(p);
    // A stick that is out at the wake still waits for the centre.
    if (wake) block(p, p.held & ~BUTTONS);
    const presses = fresh ? 0 : p.held & ~(wake ? 0 : p.last) & BUTTONS;
    used(p, presses, now, fresh || wake, wake);
    // While a sheet is open the listeners hear nothing, and what they hold when it closes waits to be let go (`look`, at the close).
    const top = topSheet();
    if (top) {
      const hub = padHub();
      hub.driver ??= p;
      if (hub.driver === p) drive(p.driver, top, { held: p.held, presses, left: p.sticks[0], now, wake, doc: p.doc });
    } else {
      p.driver.top = null;
      press(p, presses);
    }
    look(p);
  } finally {
    p.last = p.held;
    start(p);
  }
}

/** Each new press to `onPress`, the newest listener first. A listener that opens a sheet ends the frame's presses: the sheet blocked what is down. */
function press(p: Poll, presses: number): void {
  for (let b = 0; presses >> b; b++) {
    if (!(presses & (1 << b))) continue;
    for (const l of [...p.listeners].reverse()) {
      if (!l.on || l.blocked & (1 << b)) continue;
      l.onPress?.(PAD_BUTTONS[b]);
      if (padHub().sheets.length) return look(p);
    }
  }
}

/**
 * A hand used the pad: a new press, or a stick that moved MOVED or more since it last counted. A return frame only sets where a stick rests. The waking
 * frame does too, but a stick out of the centre there is the hand that showed the pad (Chrome and Firefox show a pad at a stick move): it counts.
 */
function used(p: Poll, presses: number, now: number, rest: boolean, wake: boolean): void {
  let hand = false;
  if (presses) {
    const b = lowest(presses);
    p.used = p.pads.find((g) => level(g.buttons[b]) >= DOWN)?.index ?? p.used;
    hand = true;
  }
  for (const side of [0, 1] as const) {
    const s = p.sticks[side];
    const o = p.seen[side];
    if (!rest && Math.hypot(s.x - o.x, s.y - o.y) < MOVED) continue;
    p.seen[side] = s;
    if (rest && !(wake && p.held & (side ? RIGHT_STICK : LEFT_STICK))) continue;
    p.used = p.from[side];
    hand = true;
  }
  if (!hand) return;
  p.usedAt = now;
  const html = p.doc.documentElement;
  if (html && html.getAttribute(MARK) !== "pad") html.setAttribute(MARK, "pad");
}
