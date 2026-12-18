// The pad check: the kit's pad (`listenPad`) and its sheets on one page, for a person with a real pad. A tool, not part of a package. It loads the
// kit's BUILT files (build.mjs copies them to kit/dist/, kit/src/ and signin/dist/), as plain ES modules with no bundler. No server of the kit and no
// network: the shop and the friends list run their own handlers in the page on memory stores, and the sign-in gets a fetch that says "no server".
// Every address is relative, so the page works on GitHub Pages, at 127.0.0.1 and at a tunnel's https address alike.

// First: the wall against passkeys is up before any kit code runs.
import { passkeyCounts } from "./no-passkey.js";
import { listenPad, onSheets, sheetOpened, sheetsOpen } from "./kit/dist/input/index.js";
import { common, createOptions, keyBinding, padBinding, padLabel } from "./kit/dist/options/index.js";
import { mountOptions } from "./kit/dist/options/panel/index.js";
import { EMOTE_KEY_OPTION } from "./kit/dist/emotes/index.js";

const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const t0 = performance.now();

/** The pad buttons by place, in the order of the browser's standard mapping (buttons 0 to 15). */
const BUTTONS = ["South", "East", "West", "North", "LeftShoulder", "RightShoulder", "LeftTrigger", "RightTrigger", "Select", "Start", "LeftStickPress", "RightStickPress", "DpadUp", "DpadDown", "DpadLeft", "DpadRight"];
/** A button's words on its lamp: the kit's words, with the D-pad's arrow alone. */
const lampWords = (b) => padLabel(b).replace("D-pad ", "");
const named = (b) => `${padLabel(b)} (${b})`;

// ---- What happened, newest first ----

const logList = $("log");
function note(text) {
  const li = document.createElement("li");
  li.textContent = `${((performance.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${text}`;
  logList.prepend(li);
  while (logList.children.length > 40) logList.lastChild.remove();
}

// ---- The options: a range, a choice, a toggle, and a key and a controller button for Jump and for the emote wheel ----

const options = createOptions({
  game: "pad-check",
  defs: [
    ...common("masterVolume", "cameraSensitivity", "invertLook", "quality"),
    keyBinding("jump", "Jump", "Space"),
    padBinding("jump", "Jump", "South"),
    EMOTE_KEY_OPTION,
    padBinding("emotes", "Emotes wheel", "Select"),
  ],
});

// ---- The pad: ONCE, when the page starts, before the first press ----

let lastPress = null;
let pressCount = 0;
let wheel = null;
/** The page's sound, made at the pad's first press (Safari's rule) or at the first click or key. */
let ctx = null;
const pad = listenPad(onPress, { onConnect });

function onPress(b) {
  lastPress = b;
  pressCount++;
  note(`Press: ${named(b)}`);
  if (b === options.get("pad.jump")) jump();
  else if (b === options.get("pad.emotes")) wheel ? wheel.open() : note("The emote wheel is not there.");
  else if (b === "Start") optionsPanel.open();
  else if (b === "North") openPaused();
}

function onConnect(on) {
  note(on ? "The pad connected (onConnect true)." : "The last pad went (onConnect false).");
  // Safari lets a pad start a sound only here, inside the browser's gamepadconnected event.
  if (on) wakeSound();
}

const optionsPanel = mountOptions($("key-options"), options, {
  // Start opens it (onPress above): its picture is on the key while the pad is the last input.
  padHint: "Start",
  onOpen: () => note("Options opened."),
  onClose: () => note("Options closed."),
});

onSheets((n) => note(`Sheets open: ${n}`));

// ---- Sound: a beep at each jump, at the Volume option ----

function wakeSound() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
  } catch {
    // No Web Audio: the jump is silent.
  }
}
addEventListener("pointerdown", wakeSound, { capture: true, passive: true });
addEventListener("keydown", wakeSound, { capture: true, passive: true });

function beep() {
  if (!ctx || ctx.state !== "running") return;
  const level = (options.get("masterVolume") / 100) ** 2 * 0.25;
  if (!level) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = 660;
  g.gain.setValueAtTime(level, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + 0.13);
}

// ---- The game: a square that walks (left stick), looks (right stick), runs (RT held) and jumps ----

const field = $("field");
const square = $("square");
const eye = $("eye");
const bubble = $("bubble");
const SIZE = 44;
/** Pixels a second with the stick all the way over. */
const SPEED = 260;
/** The look's turn with the right stick all the way over, at "Camera speed" 50 (the game starter's PAD_LOOK). */
const PAD_LOOK = 2.5;
const pos = { x: 40, y: 40 };
const look = { x: 0, y: 0 };
let jumps = 0;

function jump() {
  jumps++;
  $("score").textContent = `Jumps: ${jumps}`;
  square.classList.remove("jump");
  void square.offsetWidth;
  square.classList.add("jump");
  beep();
}

let bubbleTimer = 0;
function emote(id) {
  note(`Emote played: ${id}`);
  bubble.textContent = id;
  bubble.hidden = false;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => (bubble.hidden = true), 1600);
}

// The jump key on a keyboard ("keys.jump"), when no key of the page has the focus.
addEventListener("keydown", (e) => {
  if (e.repeat || e.code !== options.get("keys.jump") || sheetsOpen() > 0) return;
  const a = document.activeElement;
  if (a && a !== document.body) return;
  e.preventDefault();
  jump();
});

function play(dt) {
  const s = pad.stick("left");
  const r = pad.stick("right");
  const run = pad.down("RightTrigger") ? 2 : 1;
  const w = field.clientWidth - SIZE;
  const h = field.clientHeight - SIZE;
  pos.x = clamp(pos.x + s.x * SPEED * run * dt, 0, w);
  pos.y = clamp(pos.y + s.y * SPEED * run * dt, 0, h);
  const k = (PAD_LOOK * dt * options.get("cameraSensitivity")) / 50;
  look.x = clamp(look.x + r.x * k, -1, 1);
  look.y = clamp(look.y + r.y * k * (options.get("invertLook") ? -1 : 1), -1, 1);
  square.style.translate = `${pos.x.toFixed(1)}px ${pos.y.toFixed(1)}px`;
  eye.style.translate = `${(look.x * 13).toFixed(1)}px ${(look.y * 13).toFixed(1)}px`;
}

// ---- The page's own sheet: a Paused card (SPEC step 20: a screen over the game is a sheet) ----

const paused = $("paused");
const pausedNote = $("paused-note");
let pausedDone = () => {};
function openPaused() {
  if (!paused.hidden) return;
  paused.hidden = false;
  pausedNote.textContent = "";
  $("resume").focus();
  pausedDone = sheetOpened({ root: paused, back: resume });
  note("Paused card opened.");
}
function resume() {
  pausedDone();
  paused.hidden = true;
  note("Paused card closed.");
}
$("open-paused").addEventListener("click", openPaused);
$("resume").addEventListener("click", resume);
$("paused-options").addEventListener("click", () => optionsPanel.open());

/** Who pressed a key: the pad's click is the kit's `click()` (not trusted); a mouse, a touch or a keyboard key is trusted. And the browser's user activation then. */
function how(e) {
  const by = e.isTrusted ? "mouse, touch or keyboard" : "pad";
  const act = navigator.userActivation ? (navigator.userActivation.isActive ? "yes" : "no") : "unknown";
  return `by ${by}, user activation ${act}`;
}

$("copy").addEventListener("click", async (e) => {
  const key = e.currentTarget;
  const said = how(e);
  let words;
  try {
    await navigator.clipboard.writeText(`Pad check, ${new Date().toLocaleTimeString()}`);
    words = "Copied";
  } catch (err) {
    words = "Copy failed";
    console.warn("Copy failed:", err);
  }
  key.textContent = words;
  pausedNote.textContent = `${words} (${said})`;
  note(`Copy: ${words} (${said})`);
  setTimeout(() => (key.textContent = "Copy"), 1500);
});

$("newtab").addEventListener("click", (e) => {
  const said = how(e);
  let words = "Blocked";
  try {
    const w = window.open("", "_blank");
    if (w) {
      words = "Opened";
      w.document.title = "Pad check: a new tab";
      w.document.body.textContent = "A press on the pad check opened this tab. Close it.";
    }
  } catch (err) {
    console.warn("New tab failed:", err);
  }
  pausedNote.textContent = `New tab: ${words} (${said})`;
  note(`New tab: ${words} (${said})`);
});

// ---- The kit's other sheets. Each one loads by itself, so one that fails in a browser does not stop the others. ----

async function load(name, fn) {
  try {
    return await fn();
  } catch (e) {
    note(`${name} did not load: ${e?.message ?? e}`);
    console.error(name, e);
    return null;
  }
}

/** The sign-in has no server here: each request gets this answer. */
const noServer = async () =>
  new Response(JSON.stringify({ error: "This page has no sign-in server." }), { status: 503, headers: { "content-type": "application/json" } });

/**
 * The page's words for the passkey. It never makes or uses one (no-passkey.js): the passkey's keys stay, so the pad can move through them, and they say
 * so. On 127.0.0.1 the kit's own host check stops first ("wrong-host"); a browser with no passkey PRF stops at "no-prf"; on a name (GitHub Pages,
 * localhost, a tunnel) the stand-in stops ("unsupported"). Each one says the same.
 */
const NO_PASSKEY = { title: "No passkey here", text: "This page never makes or uses a passkey." };
const signinWords = {
  passkeyHint: "Not on this page",
  passkeyOff: "Not on this page",
  passkeyText: "This page never makes or uses a passkey. These keys stop before the browser asks.",
  faults: { unsupported: NO_PASSKEY, "wrong-host": NO_PASSKEY, "no-prf": NO_PASSKEY },
};

const signin = await load("Sign in", async () => {
  const { mountPlayerSignin } = await import("./kit/dist/player-signin/panel/index.js");
  const scheme = { input: "pad check player v1", salt: "pad check salt v1", info: "pad check seed v1", versionByte: 1 };
  return mountPlayerSignin($("sheets"), { name: "Pad check", scheme, fetch: noServer, words: signinWords });
});
$("open-signin").addEventListener("click", () => {
  if (!signin) return note("Sign in is not there.");
  void signin.open().then((p) => note(p ? `Signed in: ${p.via}` : "Sign in closed."));
  note("Sign in opened.");
});

/** Looks for the shop. The server decides every price; this page's handler is the server. */
const LOOKS = [
  { id: "plain", name: "Plain", priceUsd: 0, change: { body: "#4aa8ff" } },
  { id: "red-coat", name: "Red Coat", priceUsd: 0.25, change: { body: "#e0453b" } },
  { id: "blue-cap", name: "Blue Cap", priceUsd: 0.25, change: { body: "#3a7bd5", hat: "cap", hatColor: "#1c3e6f" } },
  { id: "gold-crown", name: "Gold Crown", priceUsd: 1, change: { body: "#7b5cff", hat: "crown", hatColor: "#ffd23f" } },
  { id: "wood-spade", name: "Wood Spade", priceUsd: 0.1, wear: "spade" },
  { id: "star-charm", name: "Star Charm", priceUsd: 0.02, wear: "charm" },
];

await load("Looks (the shop)", async () => {
  const [{ mountShop }, { createShopHandler, createMemoryShop }] = await Promise.all([import("./kit/dist/shop/panel/index.js"), import("./kit/dist/shop/index.js")]);
  let player = null;
  // TEST MODE always: no payee, so the pay sheet says "TEST MODE: DO NOT PAY" and shows no address, no QR code and no wallet key.
  const handler = createShopHandler({
    store: createMemoryShop(),
    catalogue: LOOKS,
    payee: null,
    testMode: true,
    player: async () => player,
    rate: { feeds: [{ name: "Stand-in rate", url: "https://rate.invalid/", read: (j) => j.usd }], fetch: async () => new Response(JSON.stringify({ usd: 1 })) },
    nodes: [],
  });
  // A page may not set Origin on a Request (a forbidden header): the handler's request gets a header list of its own, with the page's Origin.
  const shopFetch = async (input, init = {}) => {
    const req = new Request(location.origin + input, init);
    const headers = new Headers(req.headers);
    headers.set("Origin", location.origin);
    Object.defineProperty(req, "headers", { value: headers });
    return (await handler.handle(req)) ?? new Response('{"error":"No such route."}', { status: 404 });
  };
  const worn = new Map([["outfit", "plain"]]);
  const owned = [];
  return mountShop($("key-shop"), {
    looks: LOOKS,
    fetch: shopFetch,
    owned: () => owned,
    signedIn: () => player !== null,
    signIn: async () => ((player = "p1"), note("Shop: signed in as a stand-in player."), true),
    worn: (l) => worn.get(l.wear ?? "outfit") === l.id,
    wear: (l) => void worn.set(l.wear ?? "outfit", l.id),
    takeOff: (slot) => void worn.delete(slot),
    onOwned: (id) => void owned.push(id),
    onOpen: () => note("Looks opened."),
    onClose: () => note("Looks closed."),
  });
});

wheel = await load("Emote wheel", async () => {
  const { mountEmotes } = await import("./kit/dist/emotes/panel/index.js");
  return mountEmotes($("key-emotes"), { game: "pad-check", options, padHint: () => options.get("pad.emotes"), onPlay: emote, onOpen: () => note("Emote wheel opened.") });
});

await load("Friends", async () => {
  const [{ mountFriends }, { createFriendsHandler, createMemoryFriends }] = await Promise.all([import("./kit/dist/friends/panel/index.js"), import("./kit/dist/friends/index.js")]);
  // The game's own friends list ("own") on a memory store: Ann (the player) has a friend, Bob, and a request from Cy.
  const store = createMemoryFriends();
  const now = Date.now();
  await store.request("uid-bob", "uid-ann", now);
  await store.request("uid-ann", "uid-bob", now + 1);
  await store.request("uid-cy", "uid-ann", now + 2);
  const NAMES = { "uid-ann": "Ann", "uid-bob": "Bob", "uid-cy": "Cy" };
  const directory = {
    byName: async (n) => Object.entries(NAMES).find(([, v]) => v === n)?.[0] ?? null,
    names: async (ids) => new Map(ids.filter((i) => NAMES[i]).map((i) => [i, NAMES[i]])),
  };
  const handler = createFriendsHandler({ store, directory, player: async () => "uid-ann", limit: () => true });
  const send = async (input, init = {}) => {
    const url = new URL(String(input), location.origin);
    const headers = new Headers(init.headers);
    if ((init.method ?? "GET") === "POST") headers.set("Origin", location.origin);
    return (await handler.handle(new Request(url, { method: init.method ?? "GET", headers, body: init.body }))) ?? new Response("{}", { status: 404 });
  };
  return mountFriends($("key-friends"), { mode: "own", game: "pad-check", fetch: send, where: "Pad check", onJoin: (w) => note(`Join: ${w}`) });
});

// ---- The live panel ----

const lamps = BUTTONS.map((b) => {
  const el = document.querySelector(`.lamp[data-b="${b}"]`);
  el.textContent = lampWords(b);
  el.title = `${padLabel(b)}: "${b}"`;
  return el;
});
const triggerText = { 6: document.querySelector('[data-v="LeftTrigger"]'), 7: document.querySelector('[data-v="RightTrigger"]') };
const sticks = ["left", "right"].map((side) => {
  const box = document.querySelector(`.stick[data-side="${side}"]`);
  return { side, box, dot: box.querySelector(".dot"), raw: box.querySelector(".raw"), xy: document.querySelector(`[data-xy="${side}"]`) };
});

/** Writes a fact only when it changed. A `no` fact is red. */
const shown = new Map();
function fact(id, text, no = false) {
  const key = `${text}|${no}`;
  if (shown.get(id) === key) return;
  shown.set(id, key);
  const el = $(`f-${id}`);
  el.textContent = text;
  el.classList.toggle("no", no);
}

/** "Press any button on the controller", while no pad is there: a browser shows a pad to a page only after a press. */
const pressLine = $("press");

const level = (k) => (k ? k.value || (k.pressed ? 1 : 0) : 0);
const axis = (g, i) => (g && typeof g.axes[i] === "number" ? g.axes[i] : 0);

function show(now) {
  const g = pad.gamepad;
  const mapped = g?.mapping === "standard";
  for (let i = 0; i < 16; i++) {
    lamps[i].classList.toggle("on", pad.down(BUTTONS[i]));
    lamps[i].classList.toggle("held", mapped && level(g.buttons[i]) >= 0.5);
  }
  for (const i of [6, 7]) triggerText[i].textContent = mapped ? level(g.buttons[i]).toFixed(2) : "–";
  for (const [n, s] of sticks.entries()) {
    const v = pad.stick(s.side);
    const r = mapped ? { x: axis(g, n * 2), y: axis(g, n * 2 + 1) } : { x: 0, y: 0 };
    const half = s.box.clientWidth / 2 - 8;
    s.dot.style.translate = `${(v.x * half).toFixed(1)}px ${(v.y * half).toFixed(1)}px`;
    s.dot.style.opacity = v.x || v.y ? "1" : "0.35";
    s.raw.style.translate = `${(r.x * half).toFixed(1)}px ${(r.y * half).toFixed(1)}px`;
    s.xy.textContent = `x ${v.x.toFixed(2)}, y ${v.y.toFixed(2)}`;
  }
  // A pad that the browser does not map is there, but the kit does not read it: another press does not help.
  const unmapped = !!g && !mapped && !pad.connected;
  fact("connected", pad.connected ? "Yes" : unmapped ? "No: the browser does not map this pad." : "No. Press any button on the controller.", !pad.connected);
  pressLine.hidden = pad.connected || unmapped;
  fact("id", g ? g.id : "None");
  fact("mapping", g ? (mapped ? "standard" : `"${g.mapping}": the kit does not read this pad`) : "–", !!g && !mapped);
  fact("used", pad.usedAt ? `${((now - pad.usedAt) / 1000).toFixed(1)} s ago (usedAt ${Math.round(pad.usedAt)})` : "Never");
  fact("press", lastPress ? `${named(lastPress)}, press ${pressCount}` : "None yet");
  const open = sheetsOpen();
  fact("sheets", String(open));
  $("covered").hidden = open === 0;
  const mark = document.documentElement.getAttribute("data-n133-input");
  fact("input", mark === "pad" ? "The pad" : "Not the pad (a mouse, a touch or a key)");
  const focused = document.hasFocus();
  fact("focus", focused ? "Yes" : "No: the pad waits", !focused);
  fact("sound", ctx ? ctx.state : "Not started", !ctx || ctx.state !== "running");
}

function showControls() {
  const j = padLabel(options.get("pad.jump"));
  const e = padLabel(options.get("pad.emotes"));
  $("controls").textContent = `Left stick: walk. Right stick: look. ${j}: jump. RT: run. Menu: Options. Y: Paused card. ${e}: emotes.`;
}
options.subscribe(showControls);
showControls();

let lastT = performance.now();
function frame(t) {
  const dt = Math.min(0.05, Math.max(0, (t - lastT) / 1000));
  lastT = t;
  play(dt);
  show(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- Which browser, and which build of the kit ----

async function browserLine() {
  const ua = navigator.userAgent;
  let name = "Unknown browser";
  let m;
  // Chrome, Firefox and Edge on iOS and iPadOS say CriOS, FxiOS and EdgiOS; Edge on Android says EdgA.
  if ((m = ua.match(/Edg(?:e|A|iOS)?\/([\d.]+)/))) name = `Edge ${m[1]}`;
  else if ((m = ua.match(/(?:Firefox|FxiOS)\/([\d.]+)/))) name = `Firefox ${m[1]}`;
  else if ((m = ua.match(/(?:Chrome|CriOS)\/([\d.]+)/))) name = `Chrome ${m[1]}`;
  else if ((m = ua.match(/Version\/([\d.]+).*Safari\//))) name = `Safari ${m[1]}`;
  // Chrome and Edge give only the major version in the user agent; the full one is in userAgentData.
  try {
    const list = (await navigator.userAgentData?.getHighEntropyValues(["fullVersionList"]))?.fullVersionList ?? [];
    const full = list.find((b) => b.brand === "Google Chrome" || b.brand === "Microsoft Edge" || b.brand === "Chromium");
    if (full) name = `${full.brand === "Microsoft Edge" ? "Edge" : full.brand === "Chromium" ? "Chromium" : "Chrome"} ${full.version}`;
  } catch {
    // The short version stays.
  }
  let os = navigator.userAgentData?.platform || "";
  if (!os) {
    if (/iPhone/.test(ua)) os = "iOS";
    else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) os = "iPadOS";
    else if (/Macintosh/.test(ua)) os = "macOS";
    else if (/Windows/.test(ua)) os = "Windows";
    else if (/Android/.test(ua)) os = "Android";
    else if (/Linux/.test(ua)) os = "Linux";
  }
  return os ? `${name} on ${os}` : name;
}

/** The versions that build.mjs put in: from npm (GitHub Pages), or a local build of the kit. */
async function kitLine() {
  try {
    const i = await (await fetch("./info.json", { cache: "no-store" })).json();
    return `@nano133/nanoterra ${i.nanoterra} and @nano133/signin ${i.signin}, ${i.from === "npm" ? "from npm" : "a local build"}`;
  } catch {
    return "kit version unknown";
  }
}

const [browser, kit] = await Promise.all([browserLine(), kitLine()]);
$("where").textContent = `${kit}. ${browser}.`;

// ---- The ticks of "What to try", kept in this browser ----

const TICKS = "pad-check:ticks";
const ticks = new Set(JSON.parse(localStorage.getItem(TICKS) ?? "[]"));
for (const box of document.querySelectorAll(".check input[type=checkbox]")) {
  box.checked = ticks.has(box.dataset.id);
  box.addEventListener("change", () => {
    if (box.checked) ticks.add(box.dataset.id);
    else ticks.delete(box.dataset.id);
    localStorage.setItem(TICKS, JSON.stringify([...ticks]));
  });
}
$("clear-ticks").addEventListener("click", () => {
  ticks.clear();
  localStorage.removeItem(TICKS);
  for (const box of document.querySelectorAll(".check input[type=checkbox]")) box.checked = false;
});

note(`Ready: ${browser}, ${kit}. Press any button on the controller.`);
// For a script that drives the page with a stand-in pad (the page itself does not use it).
window.padCheck = { pad, options, optionsPanel, signin, wheel, openPaused, passkeyCounts, get jumps() { return jumps; }, get pos() { return { ...pos }; }, get lastPress() { return lastPress; }, ready: true };
