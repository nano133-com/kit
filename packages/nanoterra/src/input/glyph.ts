// A pad button's picture, and a hint: the picture with a word or two beside it, shown only while the pad is the last input. Drawn as inline SVG with
// createElementNS (no font, no image file, no innerHTML: fine under a strict CSP), in the text colour.
//
// THE PICTURE SHOWS THE BUTTON'S PLACE, as `PadButton` names it. The bottom face button is A on one make, Cross on a second and B on a third, and a
// browser does not say which make it reads; four dots in a diamond with the bottom one filled is right on all of them. The D-pad is a cross with one arm
// filled. Start is a round button with three lines (the mark on most pads), Select one with two squares. The shoulders, the triggers and the stick presses
// have no place that a small picture can show: they are a cap with `padLabel`'s letters ("LB", "RT", "LS").
//
// A hint is for a key that a pad button presses DIRECTLY (Start opens the menu, B goes back), never for a key that the ring is on: A presses that one.

import { PAD_BUTTONS, padLabel, type PadButton } from "./buttons.js";

const NS = "http://www.w3.org/2000/svg";

type Shape = [tag: string, attrs: Record<string, string | number>, text?: string];

/** A part that is drawn as a line, and one that is filled. */
const LINE = { fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round" };
const FULL = { fill: "currentColor", stroke: "none" };

/** The four face buttons, North first and on clockwise, as the middles of their dots. */
const FACE: readonly [PadButton, number, number][] = [
  ["North", 12, 5.5],
  ["East", 18.5, 12],
  ["South", 12, 18.5],
  ["West", 5.5, 12],
];
/** The D-pad's arms: each one's filled box. */
const ARMS: Partial<Record<PadButton, string>> = {
  DpadUp: "M8.5 2.5h7v6h-7z",
  DpadDown: "M8.5 15.5h7v6h-7z",
  DpadLeft: "M2.5 8.5h6v7h-6z",
  DpadRight: "M15.5 8.5h6v7h-6z",
};
const ROUND: Shape = ["circle", { cx: 12, cy: 12, r: 9.2, ...LINE }];

/**
 * (internal) True for a button whose picture shows its place (a face button, a D-pad arm, Start, Select); false for one that is a cap with letters, and
 * for anything that is no pad button. The options panel's cap draws the picture for the first kind and keeps its own letters for the second.
 */
export const drawsPlace = (button: unknown): button is PadButton =>
  typeof button === "string" && (FACE.some(([b]) => b === button) || Object.prototype.hasOwnProperty.call(ARMS, button) || button === "Start" || button === "Select");

/** The picture's shapes and its width (its height is 24). */
function shapes(button: PadButton): { width: number; parts: Shape[] } {
  if (FACE.some(([b]) => b === button))
    return { width: 24, parts: FACE.map(([b, cx, cy]): Shape => (b === button ? ["circle", { cx, cy, r: 4.3, ...FULL }] : ["circle", { cx, cy, r: 3.2, ...LINE, opacity: 0.6 }])) };
  const arm = ARMS[button];
  if (arm)
    return {
      width: 24,
      parts: [
        ["path", { d: "M8.5 2.5h7v6h6v7h-6v6h-7v-6h-6v-7h6z", ...LINE, opacity: 0.55 }],
        ["path", { d: arm, ...FULL }],
      ],
    };
  if (button === "Start") return { width: 24, parts: [ROUND, ["path", { d: "M8 8.8h8M8 12h8M8 15.2h8", ...LINE, "stroke-width": 1.8 }]] };
  if (button === "Select")
    return {
      width: 24,
      parts: [ROUND, ["rect", { x: 7, y: 7, width: 7, height: 7, rx: 1.2, ...LINE, "stroke-width": 1.5 }], ["rect", { x: 10.4, y: 10.4, width: 6.6, height: 6.6, rx: 1.2, ...FULL }]],
    };
  // A shoulder, a trigger, a stick press: a cap with its letters.
  return {
    width: 34,
    parts: [
      ["rect", { x: 1, y: 3.5, width: 32, height: 17, rx: 5.5, ...LINE }],
      ["text", { x: 17, y: 12, dy: "0.36em", "text-anchor": "middle", "font-size": 11.5, "font-weight": 700, "letter-spacing": 0.3, ...FULL }, padLabel(button)],
    ],
  };
}

/**
 * The picture of a pad button, by its place: `padGlyph("South")` is four dots in a diamond with the bottom one filled. `size` is its height in CSS
 * pixels (default 20); a cap with letters ("LB") is wider than it is high. It takes the text colour (`currentColor`) and the font of where it is put.
 * A screen reader does not read it (`aria-hidden`): say the action in words beside it, or in the key's own label. It needs a browser (`document`): call
 * it where the page draws, never on a server.
 */
export function padGlyph(button: PadButton, size = 20): SVGSVGElement {
  const { width, parts } = shapes(PAD_BUTTONS.includes(button) ? button : "South");
  const svg = document.createElementNS(NS, "svg");
  const set = (el: Element, attrs: Record<string, string | number>) => {
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  };
  set(svg, { viewBox: `0 0 ${width} 24`, width: Math.round((size * width) / 24), height: size, "aria-hidden": "true", focusable: "false", "data-pad": button });
  for (const [tag, attrs, text] of parts) {
    const el = document.createElementNS(NS, tag);
    set(el, attrs);
    if (text) el.textContent = text;
    svg.append(el);
  }
  return svg;
}

/**
 * A hint for a key that a pad button presses directly: the button's picture, and `words` beside it when given (`padHint("East", "Back")`). Put it in
 * the key, or at the edge of your screen. It shows ONLY while the pad is the last input (`<html data-n133-input="pad">`), by one rule of
 * "@nano133/nanoterra/input/style.css": load that file once. With no such rule the hint never shows (it is made hidden, through the CSSOM, which a
 * strict CSP allows), so a player with a finger, a mouse or a keyboard never sees a pad's button. The kit's own sheets carry the rule in their own
 * stylesheets. A screen reader does not read a hint. To show another button later (the player changed a binding), put a new hint in its place.
 */
export function padHint(button: PadButton, words?: string): HTMLSpanElement {
  const hint = document.createElement("span");
  hint.className = "n133-pad-hint";
  hint.setAttribute("aria-hidden", "true");
  hint.dataset.pad = button;
  hint.style.display = "none";
  hint.append(padGlyph(button, 20));
  if (words) {
    const said = document.createElement("span");
    said.textContent = words;
    hint.append(said);
  }
  return hint;
}

/** The word on the kit's own sheets for what B does there (and Start): it closes the sheet, or goes one step back in it. */
export const PAD_BACK_WORD = "Back";
