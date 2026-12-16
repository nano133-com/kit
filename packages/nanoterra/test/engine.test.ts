// "@nano133/nanoterra/engine": the page's half of the bridge to an Unreal Engine web game. One line each way, never a command: the line of state that
// the page tells the game (the newest wins, and it waits for the game), the lines that the game tells the page, and the pointer. The game's half is
// C++ in another repository (the Nano Page plugin of nano133-com/nano-unreal-starter); here a fake `window.nanoPage` and 'nano-game' events stand in,
// in a fake DOM (happy-dom). The starter's own tests hold the two halves together: they read the plugin's C++ beside this path's files.
import assert from "node:assert/strict";
import test, { before } from "node:test";
import { Window } from "happy-dom";
import { checkLooks, HATS, isOutfit, type Look } from "../src/looks/index.js";
import { holdPointer, onBody, onGame, onWorn, readColor, readFlag, readLine, readWhole, STATE_LIMIT, stateLine, tellGame, TOLD_LIMIT, whenGameIsThere, type BodyShown, type Worn } from "../src/engine/index.js";

let win: Window;
/** What the fake game got through `window.nanoPage.set`, in order. */
const got: string[] = [];
const page = () => win as unknown as { nanoPage?: { set(state: string): void } };
/** The game starts: it puts `window.nanoPage` on the page and sends 'nano-page', as the plugin's Install does. */
const gameStarts = () => {
  page().nanoPage = { set: (state) => void got.push(state) };
  win.dispatchEvent(new win.CustomEvent("nano-page") as never);
};
/** The game tells the page one line, as the plugin does: a 'nano-game' window event with the line as its detail. */
const told = (detail: unknown) => void win.dispatchEvent(new win.CustomEvent("nano-game", { detail }) as never);
const attribute = (name: string) => win.document.documentElement.getAttribute(`data-game-${name}`);

before(() => {
  win = new Window({ url: "https://game.example" });
  Object.assign(globalThis, { window: win, document: win.document });
});

// ---- the page tells the game ----
// These four run in this order: the bridge keeps one line for the page, as the page has one game.

test("the line of state waits for the game: a line told before the game is there reaches it when it starts, and only the newest one", () => {
  tellGame("body=4aa8ff hat=none sheet=0");
  tellGame("body=ff8a3d hat=cap hatcolor=1c6e4f sheet=1");
  assert.deepEqual(got, [], "no game yet: nothing is sent and nothing throws");
  gameStarts();
  assert.deepEqual(got, ["body=ff8a3d hat=cap hatcolor=1c6e4f sheet=1"]);
});

test("with the game there, a line goes at once, in the order told (the game keeps the newest)", () => {
  got.length = 0;
  tellGame("body=3ddc97 hat=none sheet=0");
  tellGame("body=3ddc97 hat=none sheet=1");
  assert.deepEqual(got, ["body=3ddc97 hat=none sheet=0", "body=3ddc97 hat=none sheet=1"]);
});

test("a game that starts again gets the newest line again, one time", () => {
  got.length = 0;
  gameStarts();
  assert.deepEqual(got, ["body=3ddc97 hat=none sheet=1"]);
});

test("whenGameIsThere: at once when the game is there; else one time, when it starts", () => {
  let calls = 0;
  whenGameIsThere(() => calls++);
  assert.equal(calls, 1, "the game is there already");
  delete page().nanoPage;
  whenGameIsThere(() => calls++);
  assert.equal(calls, 1, "it waits");
  gameStarts();
  gameStarts();
  assert.equal(calls, 2, "one call, for the first start only");
});

// ---- the line of state for a look ----

/** The kit's own looks: one free outfit, an outfit for each hat of the kit's list, and one with a hat and no hat colour. */
const LOOKS: Look[] = checkLooks([
  { id: "plain", name: "Plain", priceUsd: 0, change: { body: "#4aa8ff" } },
  ...HATS.map((hat, i) => ({ id: `hat-${hat}`, name: `Hat ${hat}`, priceUsd: 0.25 * (i + 1), change: { body: "#3DDC97", hat, hatColor: "#1C6E4F" } })),
  { id: "bare-hat", name: "Bare hat", priceUsd: 1, change: { body: "#ffcf5a", hat: "crown" } },
]);

test("the line of state is one short ASCII line for every outfit that the kit's looks allow", () => {
  // The words that a game's C++ reads (the starter's reader: RaftLook.cpp), and the hats of the kit's list.
  const line = new RegExp(`^body=[0-9a-f]{6} hat=(none|${HATS.join("|")})( hatcolor=[0-9a-f]{6})? sheet=[01]$`);
  const outfits = LOOKS.filter(isOutfit);
  assert.equal(outfits.length, HATS.length + 2);
  for (const look of outfits)
    for (const open of [true, false]) {
      const text = stateLine(look, open);
      assert.match(text, line, look.id);
      assert.ok(text.length < STATE_LIMIT, look.id);
      assert.match(text, /^[\x20-\x7e]+$/, "printable ASCII: the game's half writes '?' for anything else");
    }
});

test("the line says a look as a colour, a hat word and its colour, in lower case with no '#'", () => {
  assert.equal(stateLine({ change: { body: "#4AA8FF" } }, false), "body=4aa8ff hat=none sheet=0");
  assert.equal(stateLine({ change: { body: "#3ddc97", hat: "cap", hatColor: "#1C6E4F" } }, true), "body=3ddc97 hat=cap hatcolor=1c6e4f sheet=1");
  // A whole look of the kit's list fits too: the line reads its `change` only.
  assert.equal(stateLine({ id: "b", name: "B", priceUsd: 1, change: { body: "#3ddc97", hat: "cap", hatColor: "#1C6E4F" } } as Look & { change: NonNullable<Look["change"]> }, true), "body=3ddc97 hat=cap hatcolor=1c6e4f sheet=1");
});

test("the line never carries a text that is not a colour: the kit's first body colour and a white hat stand in", () => {
  assert.equal(stateLine({ change: { body: "red" } }, false), "body=4aa8ff hat=none sheet=0");
  assert.equal(stateLine({ change: { body: "#12345", hat: "crown" } }, false), "body=4aa8ff hat=crown hatcolor=ffffff sheet=0");
  assert.equal(stateLine({ change: { body: "#ffcf5a", hat: "tophat", hatColor: "ffffff sheet=1" } }, false), "body=ffcf5a hat=tophat hatcolor=ffffff sheet=0");
});

test("the two limits are the plugin's: 255 characters of state, 200 of a line told", () => {
  // NanoPage.cpp: StateSize = 256 (one byte ends the text) and MaxLine = 200. The starter's tests read the C++ for the same numbers.
  assert.equal(STATE_LIMIT, 255);
  assert.equal(TOLD_LIMIT, 200);
});

// ---- the lines that the game tells the page ----

test("a line of the game is read as a name and words", () => {
  assert.deepEqual(readLine("round result=1 seconds=12.50 crates=0"), { name: "round", words: { result: "1", seconds: "12.50", crates: "0" } });
  assert.deepEqual(readLine("  worn body=none hat=cap  hatcolor=1c6e4f sheet=1 "), { name: "worn", words: { body: "none", hat: "cap", hatcolor: "1c6e4f", sheet: "1" } });
  assert.deepEqual(readLine(""), { name: "", words: {} });
  // A word with no "=" or no key is left out.
  assert.deepEqual(readLine("body ok =1 =2 x"), { name: "body", words: {} });
  // The value is everything after the first "=", and the last word of a key wins.
  assert.deepEqual(readLine("note text=a=b text=c"), { name: "note", words: { text: "c" } });
  assert.deepEqual(readLine("note text=a=b"), { name: "note", words: { text: "a=b" } });
});

test("the three readers of a word never throw, and give their 'nothing' for anything else", () => {
  assert.deepEqual(["3", "-1", "0", "007", undefined, "", "1.5", "1e3", " 2", "two", "0x10"].map(readWhole), [3, -1, 0, 7, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(["ff8a3d", "FF8A3D", "none", undefined, "", "#ff8a3d", "ff8a3", "ff8a3dd", "gg8a3d"].map(readColor), ["ff8a3d", "ff8a3d", null, null, null, null, null, null, null]);
  assert.deepEqual(["1", "0", undefined, "", "true", "11", " 1"].map(readFlag), [true, false, false, false, false, false, false]);
});

test("onGame hears only the lines of its name, as what `read` made of the words, and keeps the newest on <html data-game-NAME>", () => {
  type Round = { result: number; seconds: number; crates: number };
  const rounds: Round[] = [];
  const stop = onGame("round", (w): Round => ({ result: readWhole(w.result), seconds: Number(w.seconds) || 0, crates: readWhole(w.crates) }), (round) => void rounds.push(round));
  told("round result=1 seconds=12.50 crates=0");
  told("worn body=ff8a3d hat=none hatcolor=ffffff sheet=0");
  told("rounds result=9");
  told("round result=3 seconds=x");
  assert.deepEqual(rounds, [{ result: 1, seconds: 12.5, crates: 0 }, { result: 3, seconds: 0, crates: 0 }]);
  assert.equal(attribute("round"), JSON.stringify({ result: 3, seconds: 0, crates: 0 }));
  assert.equal(attribute("worn"), null, "nobody listens for that name here");
  stop();
  told("round result=2 seconds=1 crates=1");
  assert.equal(rounds.length, 2, "the answer of onGame stops the listening");
  assert.equal(attribute("round"), JSON.stringify({ result: 3, seconds: 0, crates: 0 }));
});

test("onGame takes only a text: an event with another detail is not a line of the game", () => {
  let heard = 0;
  const stop = onGame("ping", () => null, () => heard++);
  for (const detail of [undefined, null, 7, { name: "ping" }, ["ping at=1"]]) told(detail);
  assert.equal(heard, 0);
  told("ping");
  assert.equal(heard, 1, "a name with no words is a line");
  stop();
});

test("onGame: a name that cannot be an attribute is heard all the same, with no attribute and no error", () => {
  const heard: string[] = [];
  const stops = ["Round", "round-end", "a=b", "9lives"].map((name) => onGame(name, (w) => w.x ?? "", (x) => void heard.push(`${name}:${x}`)));
  told("Round x=1");
  told("round-end x=2");
  told("9lives x=3");
  assert.deepEqual(heard, ["Round:1", "round-end:2", "9lives:3"]);
  assert.equal(attribute("round-end"), '"2"', "small letters, digits and dashes: an attribute");
  assert.equal(win.document.documentElement.getAttribute("data-game-9lives"), null);
  assert.equal(attribute("round"), JSON.stringify({ result: 3, seconds: 0, crates: 0 }), "'Round' did not write over 'round'");
  stops.forEach((stop) => stop());
});

test("onWorn reads the look that the game shows: the words of stateLine, said back", () => {
  const worn: Worn[] = [];
  const stop = onWorn((w) => void worn.push(w));
  // What a game's C++ tells after it took `stateLine`'s line (the starter: "worn body=%s hat=%s hatcolor=%s sheet=%d", "none" for no colour).
  told(`worn ${stateLine({ change: { body: "#FF8A3D", hat: "cap", hatColor: "#1c6e4f" } }, true)}`);
  told("worn body=none hat=none hatcolor=ffffff sheet=0");
  told("worn");
  told("worn body=javascript: hat=<b> hatcolor=12 sheet=yes");
  assert.deepEqual(worn, [
    { body: "ff8a3d", hat: "cap", hatColor: "1c6e4f", sheet: true },
    { body: null, hat: "none", hatColor: "ffffff", sheet: false },
    { body: null, hat: "none", hatColor: null, sheet: false },
    // The hat is the game's word as it is: show it as text, never as HTML.
    { body: null, hat: "<b>", hatColor: null, sheet: false },
  ]);
  assert.equal(attribute("worn"), JSON.stringify(worn[3]));
  stop();
});

test("onBody reads what the plugin's body component tells: a body taken (ok 1, its counts) or let go (ok 0)", () => {
  const bodies: BodyShown[] = [];
  const stop = onBody((b) => void bodies.push(b));
  // NanoBodyComponent.cpp: "body ok=1 toon=%d ink=%d bones=%d" and "body ok=0 toon=0 ink=0 bones=0".
  told("body ok=1 toon=10596 ink=8940 bones=28");
  told("body ok=0 toon=0 ink=0 bones=0");
  told("body ok=yes toon=1.5");
  assert.deepEqual(bodies, [
    { ok: 1, toon: 10596, ink: 8940, bones: 28 },
    { ok: 0, toon: 0, ink: 0, bones: 0 },
    { ok: 0, toon: 0, ink: 0, bones: 0 },
  ]);
  assert.equal(attribute("body"), JSON.stringify(bodies[2]));
  stop();
});

// ---- the pointer ----

test("holdPointer: an open sheet turns the engine page's switch off and takes the pointer back; a closed one turns the switch on", () => {
  const module = { ueWebPage: { wanted: true } };
  let exits = 0;
  let locked: object | null = {};
  Object.assign(win, { Module: module });
  Object.defineProperty(win.document, "pointerLockElement", { get: () => locked, configurable: true });
  Object.assign(win.document, { exitPointerLock: () => void exits++ });

  holdPointer(true);
  assert.equal(module.ueWebPage.wanted, false);
  assert.equal(exits, 1);

  locked = null;
  holdPointer(true);
  assert.equal(exits, 1, "the pointer is free already: nothing to give back");

  locked = {};
  holdPointer(false);
  assert.equal(module.ueWebPage.wanted, true);
  assert.equal(exits, 1, "a closed sheet never takes the pointer from the game");
});

test("holdPointer: on a page with no such switch it only gives the pointer back, and never throws", () => {
  let exits = 0;
  Object.assign(win.document, { exitPointerLock: () => void exits++ });
  Object.defineProperty(win.document, "pointerLockElement", { get: () => ({}), configurable: true });
  for (const module of [undefined, {}, { ueWebPage: undefined }]) {
    Object.assign(win, { Module: module });
    holdPointer(true);
    holdPointer(false);
  }
  assert.equal(exits, 3);
});
