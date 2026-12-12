// The Game switches fold (src/admin/panel/gameCard.ts: Settings > Set once), alone in a fake DOM (happy-dom), with a stand-in api: the friends choice
// (Nanoterra / Your own / Off, a radio group saved at once) and the fold's tag. The Settings agent of 0.21.0 owns this file (the test came from
// friends-panel.test.ts). 0.21.0's words: "The game's own" is "Your own" on screen (FRIENDS_CHOICES keeps its name for the docs), "Five choices about your
// game" is the fold "Game switches" with "Each press saves at once.", and each choice's sentence is in the friends list's "?" tip.
import assert from "node:assert/strict";
import test, { before } from "node:test";
import { Window } from "happy-dom";
import { DEFAULT_LEGAL, FRIENDS_CHOICES, type GameState } from "../src/admin/index.js";

let gameCard: typeof import("../src/admin/panel/index.js").gameCard;
let win: Window;

before(async () => {
  win = new Window({ url: "https://game.example" });
  Object.assign(globalThis, { document: win.document, window: win, HTMLElement: win.HTMLElement, Node: win.Node, Event: win.Event, KeyboardEvent: win.KeyboardEvent });
  ({ gameCard } = await import("../src/admin/panel/index.js"));
});

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => {
  for (let i = 0; i < 8; i++) await tick();
};
const NONE = { character: false, signin: false, friends: false, emotes: false, freePlay: false };

test("the friends choice: a radio group of three block keys (Nanoterra, Your own, Off), saved at once; the arrow keys choose; the tag turns to Set here", async () => {
  let state: GameState = { character: "nanoterra", signin: "exchange", friends: "nanoterra", emotes: "on", freePlay: "on", fromAdmin: NONE, legal: DEFAULT_LEGAL };
  const posts: unknown[] = [];
  const api = {
    get: async <T>() => state as T,
    post: async <T>(_path: string, body?: unknown) => {
      posts.push(body);
      state = { ...state, ...(body as object), fromAdmin: { ...state.fromAdmin, friends: true } };
      return state as T;
    },
  };
  const card = gameCard(api, state, "game.config.json");
  document.body.append(card);
  assert.equal(card.tagName, "DETAILS");
  assert.equal(card.querySelector("summary h3")?.textContent, "Game switches");
  assert.equal(card.querySelector(".adm-board-note")?.textContent, "Each press saves at once.");
  const tag = () => card.querySelector("summary .bk-tag") as HTMLElement;
  assert.equal(tag().textContent, "From defaults");
  assert.equal(tag().title, "The switches start from game.config.json. A press here wins.");
  const row = card.querySelector('[data-switch="friends"]') as HTMLElement;
  assert.equal(row.querySelector(".adm-set-name")?.textContent, "Friends list");
  const group = row.querySelector('[role="radiogroup"]')!;
  assert.equal(group.getAttribute("aria-label"), "Friends list");
  const keys = [...group.querySelectorAll('[role="radio"]')] as HTMLButtonElement[];
  assert.deepEqual(keys.map((k) => k.textContent), ["Nanoterra", "Your own", "Off"]);
  assert.ok(keys.every((k) => k.classList.contains("bk") && k.classList.contains("bk--s")), "block keys");
  assert.deepEqual(keys.map((k) => k.getAttribute("aria-checked")), ["true", "false", "false"]);
  assert.deepEqual(keys.map((k) => k.tabIndex), [0, -1, -1]);
  // The three meanings are in the "?" tip.
  const q = row.querySelector(".adm-q") as HTMLButtonElement;
  assert.equal(q.getAttribute("aria-label"), "About the friends list");
  assert.match(document.getElementById(q.getAttribute("aria-controls")!)!.textContent!, /^Nanoterra: .*Your own: .*Off: no list\.$/);
  assert.equal(FRIENDS_CHOICES.own.name, "The game's own", "the long words stay for the docs and the games' tests");
  keys[1].click();
  await settle();
  assert.deepEqual(posts, [{ friends: "own" }]);
  assert.deepEqual(keys.map((k) => k.getAttribute("aria-checked")), ["false", "true", "false"]);
  assert.equal(row.querySelector(".adm-set-say")?.textContent, "Saved.");
  assert.equal(tag().textContent, "Set here");
  keys[1].dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowRight" }) as unknown as Event);
  await settle();
  assert.deepEqual(posts.at(-1), { friends: "off" });
  assert.equal(keys[2].getAttribute("aria-checked"), "true");
  assert.equal(document.activeElement, keys[2] as unknown);
  // A press on the choice it has sends nothing.
  keys[2].click();
  await settle();
  assert.equal(posts.length, 2);
  card.remove();
});

test("the friends choice: a refused press shows the server's words on its row and keeps the choice", async () => {
  const state: GameState = { character: "nanoterra", signin: "exchange", friends: "nanoterra", emotes: "on", freePlay: "on", fromAdmin: NONE, legal: DEFAULT_LEGAL };
  const { ApiError } = await import("../src/admin/panel/index.js");
  const api = {
    get: async <T>() => state as T,
    post: async <T>(): Promise<T> => {
      throw new ApiError(500, "Your game's server could not do that.");
    },
  };
  const card = gameCard(api, state);
  document.body.append(card);
  const row = card.querySelector('[data-switch="friends"]') as HTMLElement;
  const keys = [...row.querySelectorAll('[role="radio"]')] as HTMLButtonElement[];
  keys[2].click();
  await settle();
  assert.equal(row.querySelector(".adm-set-say")?.textContent, "Your game's server could not do that.");
  assert.deepEqual(keys.map((k) => k.getAttribute("aria-checked")), ["true", "false", "false"]);
  assert.ok(keys.every((k) => !k.disabled));
  assert.equal((card.querySelector("summary .bk-tag") as HTMLElement).textContent, "From defaults");
  card.remove();
});
