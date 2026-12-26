// For a game whose engine reads the controller itself (Unreal, Godot, Unity): does the game wait for the page?
//
// The page and the engine read the same controller. The kit closes a sheet at the press, and the engine hears that press a few frames later, when its
// game runs again: the A on the Shop's close key made the character jump. A `listenPad` ignores a button that is down at a close until it goes up. An
// engine cannot know that, so the game waits until the press is over. `sheetsOpen` and `onSheets` keep the true count for the page's own keys.

import { onSheets, sheetsOpen } from "./sheets.js";

/** How long the engine may take to hear a press that the page heard already (ms): Unreal's game thread is a Worker. */
const ENGINE_LATE = 100;
/** A button that never goes up (a broken trigger) must not hold the game for ever (ms). */
const LONGEST_WAIT = 2000;

let watching = false;
let waits = false;
const heard = new Set<(waits: boolean) => void>();

/** The pad buttons that are down now, as "pad/button". */
function held(): string[] {
  try {
    return Array.from(globalThis.navigator?.getGamepads?.() ?? []).flatMap((pad) => pad?.buttons.flatMap((b, i) => (b.pressed ? [`${pad.index}/${i}`] : [])) ?? []);
  } catch {
    // A `Permissions-Policy` that blocks the pad.
    return [];
  }
}

function set(next: boolean): void {
  if (next === waits) return;
  waits = next;
  for (const fn of [...heard]) {
    try {
      fn(waits);
    } catch (e) {
      queueMicrotask(() => {
        throw e;
      });
    }
  }
}

function watch(): void {
  if (watching) return;
  watching = true;
  waits = sheetsOpen() > 0;
  let change = 0;
  onSheets((open) => {
    const mine = ++change;
    if (open > 0) return set(true);
    // Only the buttons that are down at the close: after a finger, a mouse or a key, the game goes on at once.
    const down = held();
    const closed = performance.now();
    let up = down.length ? 0 : closed - ENGINE_LATE;
    const look = () => {
      // A sheet opened since: its own close looks again.
      if (mine !== change) return;
      const now = performance.now();
      if (!up && !held().some((b) => down.includes(b))) up = now;
      if ((!up || now - up < ENGINE_LATE) && now - closed < LONGEST_WAIT) return void requestAnimationFrame(look);
      set(false);
    };
    look();
  });
}

/**
 * True while a sheet is open, and until the controller press that closed the last one is over (the buttons up, then 100 ms; 2 s at most). Since 0.36.0.
 * For a game whose engine reads the controller itself: `tellGame(stateLine(look, gameWaits()))`. The first call starts the watch, so call it (or
 * `onGameWaits`) when the page starts.
 */
export function gameWaits(): boolean {
  watch();
  // Reads the list, so a sheet that nothing closed goes.
  sheetsOpen();
  return waits;
}

/** Calls `fn(waits)` each time the answer of `gameWaits()` changes. Returns the function that takes `fn` away. Since 0.36.0. */
export function onGameWaits(fn: (waits: boolean) => void): () => void {
  watch();
  heard.add(fn);
  return () => void heard.delete(fn);
}
