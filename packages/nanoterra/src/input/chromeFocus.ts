// The controller after another tab, in Chrome on an iPad or iPhone (since 0.41.2; first fixed on nanoterra.party). WebKit hands a controller only
// to the web view that has the focus, and Chrome does not give it back when its tab is shown again: the controller did nothing until a touch.
// Chrome does give it back when a page load ends, and a change of the address's "#" counts as one, with no reload and nothing lost on the page. So
// a return that brought no focus puts a "#" on the address for a moment, and then the old address comes back. This is read in Chromium's source
// (tab_events_mediator.mm), in no document: a Chrome update can end it, and then this does nothing. history.pushState and replaceState do not do
// it. Safari has no such fault.

/** Chrome on an iPad or iPhone, as it names itself (in its desktop mode too). */
const CHROME_IOS = /CriOS\//;
/**
 * After the tab shows: long enough for a browser that gives the focus back by itself, and later than a site's own copy of this (300 ms on
 * nanoterra.party), so that only one of the two puts its "#" on.
 */
const WAIT_MS = 350;
/** The "#" stays until Chrome has counted it. */
const UNDO_MS = 500;
/** The "#" that this puts on, with its time. */
const MARK = /#_pad([0-9a-z]+)$/;

/** A field that the player types in: its focus is theirs, and to give it back brings the on-screen keyboard up. */
const typing = (el: HTMLElement | null) =>
  !!el && (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === "INPUT" && !/^(button|checkbox|radio|range|submit|reset)$/.test((el as HTMLInputElement).type)));

/**
 * Gets the focus back after a return to this tab, on a page that has seen a controller. Returns the stop. It does nothing in another browser, in a
 * frame (only the page's own load counts) or where a part of the window is missing (a test's).
 */
export function chromeFocus(win: Window, doc: Document): () => void {
  if (!CHROME_IOS.test(win.navigator?.userAgent ?? "") || win.top !== win || !win.location || !win.history) return () => {};
  const there = () => {
    try {
      return Array.from(win.navigator.getGamepads?.() ?? []).some(Boolean);
    } catch {
      return false;
    }
  };
  // Whether this page has seen a controller. Nobody else's address changes.
  let had = there();
  let timer = 0;
  // Takes the "#" off again, at once. Nothing when no "#" is on.
  let undo = () => {};
  const seen = () => void (had = true);
  const ask = () => {
    // A second return inside the half second: the first "#" goes before the address is read.
    undo();
    if (doc.hidden || doc.hasFocus() || typing(doc.activeElement as HTMLElement | null)) return;
    let url = win.location.href;
    const left = MARK.exec(url);
    if (left) {
      // A fresh "#" is another copy's, at work now: two would each put back the other's address. An old one is left over from a reload: take it off.
      if (Date.now() - parseInt(left[1]!, 36) < 2 * UNDO_MS) return;
      url = url.replace(MARK, "");
    }
    const state = win.history.state as unknown;
    const marked = `${url.split("#")[0]}#_pad${Date.now().toString(36)}`;
    // It is no page turn: the game's router and listeners must not hear it. WebKit calls a capture listener at the window before theirs, and
    // every browser on an iPad is WebKit.
    const eat = (e: Event) => e.stopImmediatePropagation();
    const EATEN = ["popstate", "hashchange"] as const;
    for (const type of EATEN) win.addEventListener(type, eat, { capture: true, once: true });
    // A link pressed meanwhile: the "#" goes first, so that Back never shows it.
    const pressed = () => undo();
    let wait = 0;
    undo = () => {
      undo = () => {};
      win.clearTimeout(wait);
      for (const type of EATEN) win.removeEventListener(type, eat, true);
      win.removeEventListener("click", pressed, true);
      if (win.location.href === marked) win.history.replaceState(state, "", url);
    };
    win.addEventListener("click", pressed, true);
    win.location.replace(marked);
    wait = win.setTimeout(() => undo(), UNDO_MS);
  };
  const turned = () => {
    win.clearTimeout(timer);
    had ||= there();
    if (had && !doc.hidden) timer = win.setTimeout(ask, WAIT_MS);
  };
  win.addEventListener("gamepadconnected", seen);
  doc.addEventListener("visibilitychange", turned);
  return () => {
    undo();
    win.clearTimeout(timer);
    win.removeEventListener("gamepadconnected", seen);
    doc.removeEventListener("visibilitychange", turned);
  };
}
