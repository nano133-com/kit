// The block key strip (src/keys/strip.ts) against Nanoterra: the strips the brief checked on nanoterra.party, and 200 made-up labels compared with
// strip.js, the plain-JS port of Nanoterra's app/components/blockStrip.ts that the design work checked against the live site (30 of 30 keys). strip.js is
// copied below word for word and run in a node:vm context, as a page runs it (a classic script that sets nanoterraStrip on the global object).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";
import { Window } from "happy-dom";
import { STRIP_CELL, STRIP_CELLS, STRIP_WIDTH, applyStrip, blockStrip, stripCells, stripOf } from "../src/keys/strip.js";

/** nano133-notes/kit-admin-facelift/nanoterra-kit/strip.js (5,228 bytes, 2026-12-11), word for word. */
const STRIP_JS = `/* The strip at the foot of a block key, in plain JavaScript for plain-DOM panels (no React, no build step, no module loader).
   A port of the Nanoterra repo's app/components/blockStrip.ts (origin/main 551172f2) with THE SAME hash: FNV-1a over the
   label's UTF-16 units, then xorshift32 for each of 48 cells, 2 cells in 5 ink. So a key named "Play" here has the same strip
   as the key named "Play" on nanoterra.party. Do not change the hash: every key's strip would change.

   The name is the key's words as the page shows them (so a language has its own strips). A key that shows only an icon takes
   its name from its label for a screen reader (aria-label).

   Load it as a classic script: <script src="strip.js"></script>. It defines \`nanoterraStrip\` on the global object (and
   \`module.exports\` under CommonJS). Use:
     el.setAttribute("style", nanoterraStrip.strip("Play"));      // the style text: "--bk-strip: linear-gradient(...)"
     nanoterraStrip.strip("Play", el);                            // or set --bk-strip on the element (other styles kept)
     nanoterraStrip.applyStrips(document);                        // every .bk under a root that has no strip yet

   blockStrip.ts's \`strip(name, more)\` returns a React style object; a plain-DOM page has no such object, so here \`strip\`
   returns the style text or sets the custom property. \`stripCells\` and \`blockStrip\` are the same functions as the TS. */
(function (root) {
  "use strict";

  /** The cells of one strip and a cell's width in px. 48 x 6 = 288 px: wider than nearly every key; a wider key starts the row again. */
  var STRIP_CELLS = 48;
  var STRIP_CELL = 6;
  var STRIP_WIDTH = STRIP_CELLS * STRIP_CELL;

  /** The cells of a label's strip: \`true\` is ink. FNV-1a over the label's UTF-16 units, then xorshift32 for each cell; 2 cells in 5 are ink. */
  function stripCells(label) {
    label = String(label);
    var h = 2166136261;
    for (var i = 0; i < label.length; i++) {
      h ^= label.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    // xorshift never leaves 0.
    if (h === 0) h = 2166136261;
    var cells = [];
    for (var j = 0; j < STRIP_CELLS; j++) {
      h ^= h << 13;
      h >>>= 0;
      h ^= h >>> 17;
      h ^= h << 5;
      h >>>= 0;
      cells.push(h % 5 < 2);
    }
    return cells;
  }

  /**
   * The strip as a CSS picture, 288 px wide: one hard-edged run for each row of like cells. The ink is \`var(--bk-ink)\` (block-key.css).
   * \`cell\` and \`ink\`: the same row at another size and in another colour (Nanoterra's footer stands on one at 12 px: sitefoot.css).
   */
  function blockStrip(label, cell, ink) {
    if (cell === undefined) cell = STRIP_CELL;
    if (ink === undefined) ink = "var(--bk-ink)";
    var cells = stripCells(label);
    var runs = [];
    for (var i = 0; i < cells.length; i++) {
      if (i + 1 < cells.length && cells[i + 1] === cells[i]) continue;
      // "colour 0 Npx": from the run before to this run's end.
      runs.push((cells[i] ? ink : "#0000") + " 0 " + (i + 1) * cell + "px");
    }
    return "linear-gradient(90deg," + runs.join(",") + ")";
  }

  /**
   * A block key's strip, from its name. With no element: the style text "--bk-strip: <picture>" (for a style attribute or an
   * HTML string). With an element: sets --bk-strip on it (its other inline styles stay) and returns the element.
   */
  function strip(name, el) {
    var picture = blockStrip(name);
    if (el && el.style && typeof el.style.setProperty === "function") {
      el.style.setProperty("--bk-strip", picture);
      return el;
    }
    return "--bk-strip: " + picture;
  }

  /** The name of a key in the page: its data-strip, else its aria-label, else its words (spaces collapsed, a kbd hint left out). */
  function keyName(el) {
    var named = el.getAttribute("data-strip") || el.getAttribute("aria-label");
    if (named) return named;
    var copy = el.cloneNode(true);
    var hints = copy.querySelectorAll("kbd, [aria-hidden='true'], i");
    for (var i = 0; i < hints.length; i++) hints[i].remove();
    return (copy.textContent || "").replace(/\\s+/g, " ").trim();
  }

  /** Every block key under \`root\` (a document or an element; the root itself too) that has no --bk-strip yet gets its strip. */
  function applyStrips(rootEl) {
    rootEl = rootEl || (typeof document !== "undefined" ? document : null);
    if (!rootEl) return 0;
    var keys = Array.prototype.slice.call(rootEl.querySelectorAll(".bk"));
    if (rootEl.classList && rootEl.classList.contains("bk")) keys.unshift(rootEl);
    var n = 0;
    for (var i = 0; i < keys.length; i++) {
      var el = keys[i];
      if (el.style.getPropertyValue("--bk-strip")) continue;
      var name = keyName(el);
      if (!name) continue;
      strip(name, el);
      n++;
    }
    return n;
  }

  var api = {
    STRIP_CELLS: STRIP_CELLS,
    STRIP_CELL: STRIP_CELL,
    STRIP_WIDTH: STRIP_WIDTH,
    stripCells: stripCells,
    blockStrip: blockStrip,
    strip: strip,
    keyName: keyName,
    applyStrips: applyStrips,
  };
  root.nanoterraStrip = api;
  if (typeof module === "object" && module && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
`;

type NanoterraStrip = {
  STRIP_CELLS: number;
  STRIP_CELL: number;
  STRIP_WIDTH: number;
  stripCells(label: string): boolean[];
  blockStrip(label: string, cell?: number, ink?: string): string;
  strip(name: string): string;
};

/** strip.js run as a page runs it: a classic script in its own global object. */
function nanoterra(): NanoterraStrip {
  const context = createContext({});
  runInContext(STRIP_JS, context, { filename: "strip.js" });
  return (context as { nanoterraStrip: NanoterraStrip }).nanoterraStrip;
}

/** "##.#..." for a strip: "#" is an ink cell, "." a clear one (the brief writes them so). */
const row = (label: string) => stripCells(label).map((c) => (c ? "#" : ".")).join("");

/** 200 labels from a fixed seed: words, numbers, spaces, accents, other scripts and emoji (two UTF-16 units each), empty and long ones. */
function labels(n = 200): string[] {
  let seed = 0x13579bdf;
  const next = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return seed;
  };
  const parts = ["Play", "Sign out", "Copy", "the", "amount", "Ünïcödé", "🐝", "Hive Run", "Zoom in", "0.2414", "XNO", "→", "日本", "ß", " ", "I sent it", "Send them back", "a", "Z", "\u0000", "Show 25 more", "Turn off maintenance"];
  const out: string[] = ["", "Overview", "Launch my game", "Feedback", "Play"];
  while (out.length < n) {
    let label = "";
    const words = next() % 6;
    for (let i = 0; i < words; i++) label += parts[next() % parts.length] + (next() % 3 ? " " : "");
    if (next() % 9 === 0) label += String.fromCharCode(32 + (next() % 0x2fff));
    if (next() % 17 === 0) label = label.repeat(12);
    out.push(label);
  }
  return out;
}

test("the strips that the brief checked on nanoterra.party: Launch my game, Feedback, Play", () => {
  assert.equal(row("Launch my game"), "##.##.#..#........#..#..###.#...##.#............");
  assert.equal(row("Feedback"), "#...####.###....#..##.#..##.#.##..##.###......#.");
  assert.equal(row("Play"), "##.#....#..##.####....##....#......##.##....#.##");
});

test("the same cells, the same sizes and the same picture as strip.js for 200 labels", () => {
  const nt = nanoterra();
  assert.deepEqual([STRIP_CELLS, STRIP_CELL, STRIP_WIDTH], [nt.STRIP_CELLS, nt.STRIP_CELL, nt.STRIP_WIDTH]);
  const all = labels();
  assert.equal(all.length, 200);
  assert.ok(all.some((l) => /[\ud800-\udbff]/.test(l)), "an emoji is in the list");
  for (const label of all) {
    assert.deepEqual(stripCells(label), [...nt.stripCells(label)], JSON.stringify(label));
    assert.equal(stripOf(label), nt.blockStrip(label), JSON.stringify(label));
    assert.equal(`--bk-strip: ${stripOf(label)}`, nt.strip(label), JSON.stringify(label));
    // The footer's wider row in another ink (Nanoterra's sitefoot.css) is the same function.
    assert.equal(blockStrip(label, 12, "#fff"), nt.blockStrip(label, 12, "#fff"), JSON.stringify(label));
  }
});

test("applyStrip sets --bk-strip through the CSSOM (no style text is parsed) and keeps the other inline styles", () => {
  const win = new Window();
  const key = win.document.createElement("button") as unknown as HTMLButtonElement;
  key.style.setProperty("--c", "#ffb87a");
  assert.equal(applyStrip(key, "Play"), key);
  assert.equal(key.style.getPropertyValue("--bk-strip"), stripOf("Play"));
  assert.equal(key.style.getPropertyValue("--c"), "#ffb87a");
  assert.match(stripOf("Play"), /^linear-gradient\(90deg,(?:(?:var\(--bk-ink\)|#0000) 0 \d+px,?)+\)$/);
  assert.ok(stripOf("Play").endsWith("288px)"), "the last run ends at 288 px");
});
