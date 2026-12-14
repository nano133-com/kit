// "@nano133/nanoterra/unreal": the PAGE's half of the bridge between a web page and an Unreal Engine web (Wasm) game.
//
//   import { stateLine, tellGame, onGame, holdPointer } from "@nano133/nanoterra/unreal";
//   tellGame(stateLine(wornLook, sheetOpen));                                       // "body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0"
//   onGame("round", (w) => ({ result: readWhole(w.result) }), (round) => { /* show it */ });
//
// WHY. In a web build the game is a canvas inside a web page. The kit (the shop, the sign-in, the player's character) is JavaScript that runs in that
// page, over the canvas. The game and the page must tell each other a few things, and no more.
//
// THE GAME'S HALF IS NOT HERE. It is C++: the Nano Page plugin, the folder Plugins/NanoPage of the public starter nano133-com/nano-unreal-starter
// (NanoPage.h). This package ships no C++. The plugin puts `window.nanoPage` on the page when the game starts and sends the 'nano-page' window event.
//
// One line each way, never a command.
//
//   The page to the game: ONE line of state, `window.nanoPage.set("body=ff8a3d hat=cap sheet=0")`. The newest line wins, a line sent twice changes
//     nothing, and the game reads it once a frame. Every word is a fact about how things LOOK, or about the page (a sheet is open). Nothing in it may
//     change a rule, a score or a speed: a player can type any line into the browser's console. The game puts `window.nanoPage` on the page seconds
//     after the page's script runs, so the line waits here until then.
//   The game to the page: lines too, a name and then words of key=value, as "round result=1 seconds=12.5 crates=0". Each one arrives as a 'nano-game'
//     window event. A line is a fact that already happened in the game, for the page to show. Never give a sale, a prize or a score on a line alone: a
//     player can make any event in the browser's console.
//
// This file imports nothing that runs and loads no Three.js: a game with its own character pays for the bridge only. The player's character (the kit's,
// built in the page and drawn by the engine) is the path "@nano133/nanoterra/unreal/body", which does load Three.js.
//
// Nothing here runs when the file loads: it reads `window` and `document` only inside a call, so the path loads in Node too.

import type { Change } from "../looks/look.js";

/** What the game's half puts on the page for the line of state (the Nano Page plugin, NanoPage.cpp). */
type NanoPage = { set(state: string): void };
const page = () => (window as unknown as { nanoPage?: NanoPage }).nanoPage;

/** The most characters of a line of state that the game keeps (the plugin's buffer: 256 bytes, one for the end). The plugin cuts the rest off. */
export const STATE_LIMIT = 255;
/** The most characters of a line that the game tells the page (the plugin's `Tell` cuts the rest off). */
export const TOLD_LIMIT = 200;

// ---- a line: a name, then words of key=value ----

/** One line of the game: its name and its words. "round result=1 crates=0" is { name: "round", words: { result: "1", crates: "0" } }. A word with no "=" or no key is left out. */
export function readLine(told: string): { name: string; words: Record<string, string> } {
  const [name = "", ...rest] = told.trim().split(/ +/);
  const words: Record<string, string> = {};
  for (const word of rest) {
    const at = word.indexOf("=");
    if (at > 0) words[word.slice(0, at)] = word.slice(at + 1);
  }
  return { name, words };
}

// The three readers of one word, as the plugin's C++ has them for the other way (NanoPage::Word, Color and Flag). A word that is missing, or is not
// what the reader takes, gives the reader's "nothing": a line is another program's text, so a reader never throws.

/** A word that is a whole number, as "crates=3" or "result=-1": that number. Anything else: 0. */
export const readWhole = (word: string | undefined): number => (word !== undefined && /^-?\d+$/.test(word) ? Number(word) : 0);
/** A word that is a colour of six hex digits, as "body=ff8a3d": the six digits in lower case, with no "#". Anything else ("none", say): null. */
export const readColor = (word: string | undefined): string | null => (word !== undefined && /^[0-9a-fA-F]{6}$/.test(word) ? word.toLowerCase() : null);
/** True only for a word that is exactly "1", as "sheet=1". */
export const readFlag = (word: string | undefined): boolean => word === "1";

// ---- the page tells the game ----

let line: string | null = null;
let waits = false;

/**
 * Tells the game the state: one line of words, as `stateLine` makes it. Safe before the game has started: the game gets the newest line when it does.
 * Printable ASCII, at most 255 characters (STATE_LIMIT): the game's half writes "?" for any other character and cuts a longer line.
 */
export function tellGame(state: string): void {
  line = state;
  if (!waits) {
    waits = true;
    // The game is there now: give it the line that waited.
    window.addEventListener("nano-page", () => {
      if (line !== null) page()?.set(line);
    });
  }
  page()?.set(state);
}

/**
 * The line of state for a look of the kit's looks (`@nano133/nanoterra/looks`: an outfit's `change`), and whether a sheet of the page is open:
 * "body=3ddc97 hat=cap hatcolor=1c6e4f sheet=1", or "body=4aa8ff hat=none sheet=0" with no hat. Colours are six hex digits in lower case with no "#".
 * The game's own C++ reads the words (the starter's reader: RaftLook.cpp, with NanoPage::Color, Word and Flag) and leaves out any word that it does
 * not know. A body colour that is not "#rrggbb" is said as the kit's first body colour (4aa8ff), and a hat with no colour as white (ffffff).
 * A look only changes how the character looks. No word here may change a rule, a score or a speed.
 */
export function stateLine(look: { change: Change }, sheetOpen: boolean): string {
  const hex = (c: string | undefined) => (/^#[0-9a-fA-F]{6}$/.test(c ?? "") ? c!.slice(1).toLowerCase() : null);
  const words = [`body=${hex(look.change.body) ?? "4aa8ff"}`];
  if (look.change.hat) words.push(`hat=${look.change.hat}`, `hatcolor=${hex(look.change.hatColor) ?? "ffffff"}`);
  else words.push("hat=none");
  words.push(`sheet=${sheetOpen ? 1 : 0}`);
  return words.join(" ");
}

// ---- the game tells the page ----

/** A line's name that can be an attribute of <html>: data-game-NAME. */
const ATTRIBUTE_NAME = /^[a-z][a-z0-9-]*$/;

/**
 * Calls `heard` for each line of the game with this name: `read` makes a value of the line's words first. The newest value is also on
 * <html data-game-NAME> as JSON, for a test to read (for a name of small letters, digits and dashes; another name has no attribute).
 * The answer stops the listening.
 *
 * A line is a fact for the screen only. Never give a sale, a prize or a score on a line alone: a player can make any event in the browser's console.
 */
export function onGame<T>(name: string, read: (words: Record<string, string>) => T, heard: (told: T) => void): () => void {
  const listen = (e: Event) => {
    const detail = (e as CustomEvent<unknown>).detail;
    if (typeof detail !== "string") return;
    const told = readLine(detail);
    if (told.name !== name) return;
    const value = read(told.words);
    if (ATTRIBUTE_NAME.test(name)) document.documentElement.setAttribute(`data-game-${name}`, JSON.stringify(value));
    heard(value);
  };
  window.addEventListener("nano-game", listen);
  return () => window.removeEventListener("nano-game", listen);
}

/** "worn": the look that the game shows now. Colours are six hex digits, or null for none; hat is its word, "none" for no hat. */
export type Worn = { body: string | null; hat: string; hatColor: string | null; sheet: boolean };

/**
 * Calls `heard` each time the game says what it shows: the line "worn body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0", the words of `stateLine` said
 * back ("none" for no colour). The plugin does not send this line: the game's own C++ does, after it took a look (the starter: RaftLook.cpp, `Told`).
 */
export function onWorn(heard: (worn: Worn) => void): () => void {
  return onGame("worn", (w) => ({ body: readColor(w.body), hat: w.hat ?? "none", hatColor: readColor(w.hatcolor), sheet: readFlag(w.sheet) }), heard);
}

/** "body": the game shows the page's body (ok 1) with these counts of vertices and bones, or its own body (ok 0). */
export type BodyShown = { ok: number; toon: number; ink: number; bones: number };

/** Calls `heard` each time the game took or refused a body of "@nano133/nanoterra/unreal/body" (the plugin's body component sends the line). */
export function onBody(heard: (body: BodyShown) => void): () => void {
  return onGame("body", (w) => ({ ok: readWhole(w.ok), toon: readWhole(w.toon), ink: readWhole(w.ink), bones: readWhole(w.bones) }), heard);
}

/** Calls `ready` once the game has put `window.nanoPage` on the page (at once, when it is there already). */
export function whenGameIsThere(ready: () => void): void {
  if (page()) ready();
  else window.addEventListener("nano-page", () => ready(), { once: true });
}

// ---- the pointer ----

/**
 * The engine holds the pointer while the player looks around (pointer lock). A sheet of the page needs it back. Call this with true when a sheet
 * opens and with false when the last one closes. It sets the engine page's own switch, `Module.ueWebPage.wanted` (the engine's PageContract.md, "Page
 * hooks a game may use"): false says that a menu is open, so a click in the canvas does not take the pointer again. With true it also gives the
 * pointer back now. On a page with no such switch it only gives the pointer back.
 */
export function holdPointer(sheetOpen: boolean): void {
  const hook = (window as unknown as { Module?: { ueWebPage?: { wanted?: boolean } } }).Module?.ueWebPage;
  if (hook) hook.wanted = !sheetOpen;
  if (sheetOpen && document.pointerLockElement) document.exitPointerLock();
}
