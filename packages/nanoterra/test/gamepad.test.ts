// The game controller (@nano133/nanoterra/input `listenPad`): Feeless Freeway's pad code, read in the Arcade's code for the gamepad job (2026-12-16),
// acted again on a button held across a pause and kept a button down after the pad left; Firefox gives one pad object that it changes in place, so a
// kept object never shows a press. In a sheet, one press of A clicks once: the shop's Buy leads to the "18 or older" step and the pay sheet.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Window } from "happy-dom";
import { listenPad, sheetOpened } from "../src/input/index.js";

const SOUTH = 0;

/** A window with ONE pad object that the test changes in place (as Firefox does), and frames that the test runs by hand. */
function fake<D extends EventTarget>(doc: D) {
  const pad = {
    index: 0,
    id: "Test pad",
    mapping: "standard",
    connected: true,
    timestamp: 0,
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })),
    axes: [0, 0, 0, 0],
  };
  let pads: unknown[] = [pad];
  const frames = new Map<number, (t: number) => void>();
  let id = 0;
  let now = 0;
  // No `top`: the poll counts the window as focused.
  const win = Object.assign(new EventTarget(), {
    navigator: { getGamepads: () => pads as (Gamepad | null)[] },
    requestAnimationFrame: (cb: (t: number) => void) => (frames.set(++id, cb), id),
    cancelAnimationFrame: (n: number) => void frames.delete(n),
  });
  return {
    pad,
    win,
    doc,
    /** One frame of the page. */
    step() {
      const due = [...frames.values()];
      frames.clear();
      now += 16;
      for (const cb of due) cb(now);
    },
    set(button: number, down: boolean) {
      pad.buttons[button].pressed = pad.buttons[button].touched = down;
      pad.buttons[button].value = down ? 1 : 0;
    },
    /** The cable is pulled: the browser lists no pad, then says so. */
    unplug() {
      pads = [];
      win.dispatchEvent(new Event("gamepaddisconnected"));
    },
  };
}

test("a pad button that was down before a change does nothing until it goes up, also on a pad object that the browser changes in place", (t) => {
  const f = fake(Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true }));
  const heard: string[] = [];
  // 1. South is down before the game listens: no press. Up, then down: one press.
  f.set(SOUTH, true);
  const pad = listenPad((b) => heard.push(b), {}, f.win, f.doc);
  t.after(() => pad.off());
  f.step();
  f.step();
  assert.equal(pad.down("South"), false, "held from before the listener");
  assert.deepEqual(heard, []);
  f.set(SOUTH, false);
  f.step();
  f.set(SOUTH, true);
  f.step();
  f.step();
  assert.deepEqual(heard, ["South"], "up, then down: one press, also when the pad object is the same one");
  assert.equal(pad.down("South"), true);

  // 2. South held; the tab is hidden, then shown: the character stands still until South is pressed again.
  f.doc.hidden = true;
  f.doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(pad.down("South"), false, "the tab is hidden: the held button lets go");
  f.doc.hidden = false;
  f.doc.dispatchEvent(new Event("visibilitychange"));
  f.step();
  f.step();
  assert.equal(pad.down("South"), false, "back, still held: it waits to be let go");
  assert.deepEqual(heard, ["South"]);
  f.set(SOUTH, false);
  f.step();
  f.set(SOUTH, true);
  f.step();
  assert.deepEqual(heard, ["South", "South"], "pressed again: one press");

  // 3. South held; a sheet opens and closes. A new press in the sheet is the sheet's, and the press that closed it does not reach the game.
  //    (The sheet is a stand-in with no keys.)
  const done = sheetOpened({ root: { isConnected: true, checkVisibility: () => true, querySelectorAll: () => [] } as unknown as HTMLElement, back() {} });
  assert.equal(pad.down("South"), false, "a sheet is open");
  f.step();
  f.set(SOUTH, false);
  f.step();
  f.set(SOUTH, true);
  f.step();
  assert.equal(pad.down("South"), false, "a new press in an open sheet: the game reads nothing");
  done();
  assert.equal(pad.down("South"), false, "the sheet closed with South held: still up for the game");
  f.step();
  f.step();
  assert.equal(pad.down("South"), false);
  assert.equal(heard.length, 2);
  f.set(SOUTH, false);
  f.step();
  f.set(SOUTH, true);
  f.step();
  assert.equal(heard.length, 3);

  // 4. South held; the cable is pulled: South is up at once.
  f.unplug();
  assert.equal(pad.down("South"), false, "the pad left: what it held is up");
  assert.equal(pad.connected, false);
});

test("one press of A clicks once, also when the click opens the next step, and two listeners click once", async (t) => {
  const page = new Window({ url: "https://game.example" });
  const document = page.document;
  t.after(() => page.happyDOM.close());
  const f = fake(document);
  const clicks: string[] = [];
  const key = (words: string) => {
    const k = document.createElement("button");
    k.textContent = words;
    k.addEventListener("click", () => clicks.push(words));
    return k;
  };
  // 1. The offer's Buy leads to the age step: its click puts the next key in its place and focuses it, as the shop does.
  const offer = document.createElement("section");
  const buy = key("Buy");
  buy.addEventListener("click", () => {
    const yes = key("Yes, I am 18");
    buy.replaceWith(yes);
    yes.focus();
  });
  offer.append(buy);
  document.body.append(offer);
  buy.focus();
  const closeOffer = sheetOpened({ root: offer, back() {} });
  t.after(closeOffer);
  // Two listeners on one page (the game and its menu): the game hears nothing while a sheet is open.
  const game = listenPad((b) => clicks.push(`game ${b}`), {}, f.win, document);
  const menu = listenPad(undefined, {}, f.win, document);
  t.after(() => (game.off(), menu.off()));

  // 2. A down and held for five frames: Buy is clicked once, and the age step under the same hold is not.
  f.set(SOUTH, true);
  for (let i = 0; i < 5; i++) f.step();
  assert.deepEqual(clicks, ["Buy"]);

  // 3. A up, then down: Yes is clicked once.
  f.set(SOUTH, false);
  f.step();
  f.set(SOUTH, true);
  f.step();
  f.step();
  assert.deepEqual(clicks, ["Buy", "Yes, I am 18"]);

  // 4. A and the left stick held; a second sheet opens over it with its focus on "Not now": nothing in it is clicked, and the held stick does not
  //    move its focus to "Pay", until both are let go.
  f.pad.axes[1] = 1;
  f.step();
  const pay = document.createElement("section");
  const notNow = key("Not now");
  pay.append(notNow, key("Pay"));
  document.body.append(pay);
  notNow.focus();
  const closePay = sheetOpened({ root: pay, back() {} });
  t.after(closePay);
  for (let i = 0; i < 5; i++) f.step();
  // (compare the words: a failed compare of two page elements prints the whole page)
  assert.equal(document.activeElement?.textContent, "Not now", "the held stick moved the focus in the new sheet");
  assert.deepEqual(clicks, ["Buy", "Yes, I am 18"], "the held A clicked in the new sheet");
  f.pad.axes[1] = 0;
  f.set(SOUTH, false);
  f.step();
  f.set(SOUTH, true);
  f.step();
  assert.deepEqual(clicks, ["Buy", "Yes, I am 18", "Not now"]);

  // 5. A held; both listeners stop (the screen that called them went), the left stick tilts, and a new listener starts while the sheet is open: a
  //    new poll. Its first frames click nothing and do not move the focus, until both are let go.
  game.off();
  menu.off();
  f.pad.axes[1] = 1;
  const shop = listenPad(undefined, {}, f.win, document);
  t.after(() => shop.off());
  for (let i = 0; i < 5; i++) f.step();
  assert.equal(document.activeElement?.textContent, "Not now", "the stick held from before the new poll moved the focus");
  assert.deepEqual(clicks, ["Buy", "Yes, I am 18", "Not now"], "the A held from before the new poll clicked");
  f.pad.axes[1] = 0;
  f.set(SOUTH, false);
  f.step();
  f.set(SOUTH, true);
  f.step();
  assert.deepEqual(clicks, ["Buy", "Yes, I am 18", "Not now", "Not now"]);
});
