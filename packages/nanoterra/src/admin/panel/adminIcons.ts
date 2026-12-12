// The admin panel's own icons: the ones the design's mocks draw (nano133-notes/kit-admin-facelift/final/build/pages.mjs, `P`), with their heavier 2.4-unit
// line, which sits with the block keys' 800 words. Drawn as inline SVG with createElementNS (no icon font, no innerHTML: fine under a strict CSP), in the
// text colour, hidden from screen readers (the key's words or its label say what it is).
//
// Not in ./icons.ts on purpose: every panel of the kit loads that file (the shop, the emotes, the sign-ins), and these shapes are about 0.8 kB gzipped that
// none of them draws. Only the admin panel loads this one. It draws them itself, as ./icons.ts does, so that file stays as it is (test/size.test.ts).

const NS = "http://www.w3.org/2000/svg";

type Shape = [tag: string, attrs: Record<string, string | number>];

/** The "Send them back" arrow, and "Undo" (the same turn back). */
const TURN_BACK: Shape[] = [["path", { d: "M9 14 4 9l5-5" }], ["path", { d: "M4 9h11a5 5 0 0 1 0 10h-4" }]];
/** Out of the page (a link that leaves the admin). The mocks draw "Open on GitHub" with it: no brand mark. */
const OUT_OF_PAGE: Shape[] = [["path", { d: "M14 4h6v6" }], ["path", { d: "M10 14 20 4" }], ["path", { d: "M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" }]];

const SHAPES = {
  // The five tabs.
  home: [["path", { d: "M3 11 12 4l9 7" }], ["path", { d: "M5.5 9.5V20h13V9.5" }], ["path", { d: "M10 20v-5h4v5" }]],
  looks: [["path", { d: "M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z" }]],
  sales: [["path", { d: "M6 3h12v18l-3-2-3 2-3-2-3 2z" }], ["path", { d: "M9 8h6M9 12h6" }]],
  players: [["circle", { cx: 9, cy: 8, r: 3.5 }], ["path", { d: "M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" }], ["path", { d: "M16 4.6a3.5 3.5 0 0 1 0 6.8" }], ["path", { d: "M18.5 14.8c1.6.8 2.6 2.6 3 5.2" }]],
  settings: [["path", { d: "M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" }], ["circle", { cx: 15, cy: 6, r: 2 }], ["circle", { cx: 9, cy: 12, r: 2 }], ["circle", { cx: 17, cy: 18, r: 2 }]],
  // The header.
  back: [["path", { d: "M19 12H5" }], ["path", { d: "m11 18-6-6 6-6" }]],
  signOut: [["path", { d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" }], ["path", { d: "m16 17 5-5-5-5" }], ["path", { d: "M21 12H9" }]],
  power: [["path", { d: "M12 3v8" }], ["path", { d: "M6.4 6.6a8 8 0 1 0 11.2 0" }]],
  // Keys and folds.
  copy: [["rect", { x: 9, y: 9, width: 11, height: 11, rx: 1 }], ["path", { d: "M5 15V5a1 1 0 0 1 1-1h10" }]],
  check: [["path", { d: "M20 6 9 17l-5-5" }]],
  plus: [["path", { d: "M12 5v14M5 12h14" }]],
  close: [["path", { d: "M18 6 6 18M6 6l12 12" }]],
  chevron: [["path", { d: "m6 9 6 6 6-6" }]],
  sendBack: TURN_BACK,
  undo: TURN_BACK,
  search: [["circle", { cx: 11, cy: 11, r: 7 }], ["path", { d: "m20 20-3.5-3.5" }]],
  refresh: [["path", { d: "M21 12a9 9 0 1 1-2.6-6.4" }], ["path", { d: "M21 3v6h-6" }]],
  external: OUT_OF_PAGE,
  github: OUT_OF_PAGE,
  ai: [["path", { d: "M12 3v4M12 17v4M3 12h4M17 12h4" }], ["path", { d: "m6.5 6.5 2 2M15.5 15.5l2 2M6.5 17.5l2-2M15.5 8.5l2-2" }]],
  key: [["circle", { cx: 8, cy: 15, r: 4 }], ["path", { d: "m10.8 12.2 8.7-8.7M16 6.5l2.5 2.5M13.5 9l2 2" }]],
  question: [["circle", { cx: 12, cy: 12, r: 9 }], ["path", { d: "M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.4M12 17h.01" }]],
  alert: [["path", { d: "M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" }], ["path", { d: "M12 9v4.5M12 17h.01" }]],
  // The sort direction (decision D5): the arrow, and three bars that grow (ascending) or shrink (descending) along it.
  sortAsc: [["path", { d: "M7 19V5M3.5 8.5 7 5l3.5 3.5M13 8h3M13 12h5M13 16h7" }]],
  sortDesc: [["path", { d: "M7 5v14M3.5 15.5 7 19l3.5-3.5M13 8h7M13 12h5M13 16h3" }]],
  // A round's picture (Looks > Rounds, Best sellers): an extra round, a bonus level, an extra life.
  round: [["path", { d: "M4 12a8 8 0 1 0 2.4-5.7" }], ["path", { d: "M4 4v4.5h4.5" }], ["path", { d: "m10.5 9 4.5 3-4.5 3z" }]],
  level: [["path", { d: "M6 21V4" }], ["path", { d: "M6 4h12l-2.5 4L18 12H6" }]],
  life: [["path", { d: "M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" }]],
} satisfies Record<string, Shape[]>;

export type AdminIconName = keyof typeof SHAPES;

/** Every name, in the order above (a test draws each one). */
export const ADMIN_ICONS = Object.keys(SHAPES) as AdminIconName[];

/** An admin icon of `size` CSS pixels (default 20), with the class `icon icon-<name>` and `cls` (the folds' chevron is "adm-chev"). */
export function adminIcon(name: AdminIconName, size = 20, cls?: string): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  const attrs = { viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false", class: cls ? `icon icon-${name} ${cls}` : `icon icon-${name}` };
  for (const [k, v] of Object.entries(attrs)) svg.setAttribute(k, String(v));
  for (const [tag, shape] of SHAPES[name] as Shape[]) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(shape)) el.setAttribute(k, String(v));
    svg.append(el);
  }
  return svg;
}
