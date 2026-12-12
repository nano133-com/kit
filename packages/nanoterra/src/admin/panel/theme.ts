// The panel's themes: the ten built-in themes, the game's own themes (the mount option `theme`), the owner's own theme ("Your theme", twelve colours over a
// base theme) and the owner's main key colour (Settings > Theme). Nanoterra is the default. The design is the design work's final/theme-format.md; the
// colours of the ten are admin/style.css's theme blocks (src/admin/panel/css/20-themes.css), and THEME_COLOURS below must equal them
// (test/admin-theme.test.ts reads the sheet and checks it).
//
// What is drawn where:
// - The panel's root gets data-theme="<id>" for one of the ten, or "own" for a theme made of twelve colours: the owner's, or one of the game's. The sheet's
//   theme block for that id declares every colour the panel reads.
// - A theme of twelve colours is fourteen inputs on the root (--adm-own-*), set with style.setProperty: the CSSOM is allowed under a strict CSP (style-src
//   'self'), a style attribute is not. Each value is a checked #rrggbb or one of four fixed font stacks, so a stored theme can never become CSS text.
// - The owner's main key colour (decision D1) is --dlg-accent, --adm-main-words (ink or paper, whichever reads better on it) and, when the colour is
//   faint on the ground, --adm-main-ring (the theme's own ring), set on the root the same way, with data-main-key="on" or "faint". When it is faint on the
//   board ("Set once"), --adm-board-ring (the theme's own main key) is the ring there: the keyboard's focus shows on both.
// - The page's <html> gets data-n133-theme="dark" | "light" while the panel is mounted, so a game's rules for the page around the panel can follow.
//
// Everything is kept in this browser only (localStorage): the pick, the owner's theme and the main key. No server call, no admin setting. A private window,
// or a browser that refuses storage, still works: it reads the defaults and keeps a change for the life of the page.

/** The ten built-in themes, in the picker's order. */
export const THEME_IDS = ["nanoterra", "kiln", "low-tide", "grape-soda", "coal", "sunroom", "frost", "sorbet", "newsprint", "cyanotype"] as const;
export type ThemeId = (typeof THEME_IDS)[number];
/**
 * What the owner picks: one of the ten, "own" (their own theme), or the id of one of the game's own themes (the mount option `theme`; lowercase letters,
 * digits and "-", never one of the ten and never "own").
 */
export type ThemeChoice = ThemeId | "own" | (string & {});

/** The ten, with the name the picker shows and the ground they stand on (the page's data-n133-theme). */
export const THEMES: readonly { id: ThemeId; name: string; ground: "dark" | "light" }[] = [
  { id: "nanoterra", name: "Nanoterra", ground: "dark" },
  { id: "kiln", name: "Kiln", ground: "dark" },
  { id: "low-tide", name: "Low Tide", ground: "dark" },
  { id: "grape-soda", name: "Grape Soda", ground: "dark" },
  { id: "coal", name: "Coal", ground: "dark" },
  { id: "sunroom", name: "Sunroom", ground: "light" },
  { id: "frost", name: "Frost", ground: "light" },
  { id: "sorbet", name: "Sorbet", ground: "light" },
  { id: "newsprint", name: "Newsprint", ground: "light" },
  { id: "cyanotype", name: "Cyanotype", ground: "dark" },
];

/** The theme when nothing is stored and the game gives no default. */
export const DEFAULT_THEME: ThemeId = "nanoterra";

/** The localStorage key of the pick: one of THEME_IDS, "own", or a game theme's id. The values of 0.20 ("device", "light", "dark") read as the default. */
export const THEME_KEY = "n133-admin-theme";
/** The localStorage key of the owner's theme (its JSON). theme-format.md names it n133-admin-theme-own; no kit shipped that name, and this one is the kit's. */
export const OWN_THEME_KEY = "n133-admin-own-theme";
/** The localStorage key of the owner's main key colour (#rrggbb), or "none" when the owner reset it over a game's default. */
export const MAIN_KEY_KEY = "n133-admin-main-key";

/** The twelve colours of a theme, in the editor's order: the first six on its first screen, the other six in "More colours". */
export const OWN_COLOURS = ["ground", "words", "panel", "ink", "board", "mainKey", "panelWords", "boardWords", "focus", "good", "warning", "danger"] as const;
export type OwnColour = (typeof OWN_COLOURS)[number];

/** The four title fonts a theme may pick. Bungee is the kit's file; the other three are system stacks (no file, no URL). */
export const TITLE_FONTS = {
  bungee: '"Bungee", "Arial Black", Impact, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  heavy: '"Arial Black", "Helvetica Neue", Arial, sans-serif',
} as const;
export type TitleFont = keyof typeof TITLE_FONTS;

/** The format of an owner's theme, and of a game's own theme (theme-format.md, section 1). */
export const OWN_THEME_FORMAT = "n133-admin-theme/1";
export type OwnTheme = {
  format: typeof OWN_THEME_FORMAT;
  /** 1 to 32 characters. Shown on the picker's tile: set it with textContent, never as HTML. */
  name: string;
  /** Any colour left out comes from this theme. */
  base: ThemeId;
  titleFont: TitleFont;
  /** #rrggbb, lowercase. */
  colours: Partial<Record<OwnColour, string>>;
};
/** The most text a theme may take (its JSON), so a stored theme stays small. */
export const OWN_THEME_MAX_BYTES = 2048;

type Colours = Readonly<Record<OwnColour, string>>;

/** The ten themes in the twelve colours (theme-format.md, section 1): the editor's "Start from" fills its fields from this table. */
export const THEME_COLOURS: Readonly<Record<ThemeId, Colours>> = {
  nanoterra: c("#0c1424", "#e9eef8", "#fff6e4", "#1b1c3d", "#1f3b34", "#ffd34d", "#1b1c3d", "#fff6e3", "#1565c0", "#86e3ad", "#ffcf8a", "#ffc9c4"),
  kiln: c("#1c100b", "#f7e9dc", "#fbefe1", "#2b130b", "#5c2817", "#ff9a4d", "#2b130b", "#fff0e2", "#1d5fc2", "#97e2ae", "#ffd88f", "#ffc1b4"),
  "low-tide": c("#071a1f", "#e2f3f1", "#eaf5f1", "#0b2a31", "#134a58", "#ff8a7a", "#0b2a31", "#effbf8", "#0b64a0", "#9de6c3", "#ffd79c", "#ffc6bd"),
  "grape-soda": c("#1b0b33", "#f6edff", "#fbf3ff", "#2a0f4a", "#4a1a6d", "#ff66c4", "#2a0f4a", "#fcf0ff", "#6a2bd6", "#9cf0c0", "#ffda8c", "#ffb8a8"),
  coal: c("#0a0a0a", "#ffffff", "#ffffff", "#000000", "#0d2f7a", "#3fdcff", "#000000", "#ffffff", "#0040d0", "#8ff5b8", "#ffd966", "#ffb3b3"),
  sunroom: c("#efe1c6", "#2b1a0e", "#fffaf0", "#2b1a0e", "#7b2f1d", "#7cc6ff", "#2b1a0e", "#fff4e6", "#1458b0", "#9fe0b4", "#ffd08a", "#ffc4bc"),
  frost: c("#d9e6f3", "#0f2340", "#fbfdff", "#0f2340", "#1c3566", "#ffb27e", "#0f2340", "#f2f7ff", "#0b57d0", "#a3e8c2", "#ffda9e", "#ffcbc6"),
  sorbet: c("#ffc2da", "#3d0b2a", "#fffafc", "#3d0b2a", "#6d1350", "#9fb4ff", "#3d0b2a", "#fff1f8", "#2443c4", "#a6ebc3", "#ffd89c", "#ffb3a3"),
  newsprint: c("#e7e5df", "#161616", "#fcfcfa", "#161616", "#24221f", "#fff04a", "#161616", "#f7f6f2", "#1f4fd1", "#a8e6bd", "#ffd690", "#ffc3bd"),
  cyanotype: c("#123e8a", "#f1f6ff", "#f2f7ff", "#081a40", "#0a2659", "#ffa04a", "#081a40", "#eef4ff", "#0b4fc4", "#9ee8c0", "#ffd88f", "#ffc2bc"),
};
/** The title font of each of the ten. */
export const THEME_TITLE_FONTS: Readonly<Record<ThemeId, TitleFont>> = {
  nanoterra: "bungee",
  kiln: "bungee",
  "low-tide": "bungee",
  "grape-soda": "bungee",
  coal: "heavy",
  sunroom: "bungee",
  frost: "bungee",
  sorbet: "bungee",
  newsprint: "serif",
  cyanotype: "mono",
};
/** The focus ring on the ground of each of the ten (the sheet's --dlg-ring): the main key's colour on a dark ground, a hand-picked blue on a light one. */
export const THEME_RINGS: Readonly<Record<ThemeId, string>> = {
  nanoterra: "#ffd34d",
  kiln: "#ff9a4d",
  "low-tide": "#ff8a7a",
  "grape-soda": "#ff66c4",
  coal: "#3fdcff",
  sunroom: "#1458b0",
  frost: "#0b4fb3",
  sorbet: "#2a3fb0",
  newsprint: "#1f4fd1",
  cyanotype: "#ffa04a",
};

function c(...v: string[]): Colours {
  return Object.fromEntries(OWN_COLOURS.map((k, i) => [k, v[i]])) as Record<OwnColour, string>;
}

const isThemeId = (v: unknown): v is ThemeId => typeof v === "string" && (THEME_IDS as readonly string[]).includes(v);

/** The id a game theme may have (theme-format.md, section 7): lowercase letters, digits and "-", 1 to 40 of them; never one of the ten, never "own". */
export const GAME_THEME_ID = /^[a-z0-9-]{1,40}$/;
const isGameThemeId = (v: unknown): v is string => typeof v === "string" && GAME_THEME_ID.test(v) && v !== "own" && !isThemeId(v);

// ---- Colours -------------------------------------------------------------------------------------------------------------------------------------------

type Rgb = readonly [number, number, number];

/**
 * A colour the owner typed, as "#rrggbb" (lowercase), or null. Takes "#rgb", "#rrggbb", "rrggbb", "rgb(r, g, b)" and "rgb(r g b)" (0 to 255 each), with
 * spaces around and in any case: the main key's field accepts what a person copies from a colour picker (README D1).
 */
export function parseColour(text: string): string | null {
  if (typeof text !== "string") return null;
  const t = text.trim().toLowerCase();
  let m = /^#?([0-9a-f]{6})$/.exec(t);
  if (m) return `#${m[1]}`;
  m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
  if (m) return `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}`;
  m = /^rgb\(\s*(\d{1,3})\s*(?:,\s*|\s+)(\d{1,3})\s*(?:,\s*|\s+)(\d{1,3})\s*\)$/.exec(t);
  if (m) {
    const v = [m[1], m[2], m[3]].map(Number);
    if (v.some((x) => x > 255)) return null;
    return hex(v as unknown as Rgb);
  }
  return null;
}

const rgb = (hexColour: string): Rgb => [1, 3, 5].map((i) => parseInt(hexColour.slice(i, i + 2), 16)) as unknown as Rgb;
const hex = (v: Rgb): string => `#${v.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, "0")).join("")}`;
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
/** color-mix(in srgb, a p, b) for opaque colours: the sheet builds the owner's theme with it, and the checks do the same sum. */
const mix = (a: Rgb, p: number, b: Rgb): Rgb => [0, 1, 2].map((i) => a[i] * p + b[i] * (1 - p)) as unknown as Rgb;

/** WCAG 2 relative luminance. */
function luminance(v: Rgb): number {
  const [r, g, b] = v.map((x) => {
    const s = x / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a: Rgb, b: Rgb): number => {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** The WCAG 2 contrast ratio of two colours (1 to 21). A text that is not a colour (parseColour) counts as no contrast: 1. */
export function contrastRatio(a: string, b: string): number {
  const x = parseColour(a);
  const y = parseColour(b);
  return x && y ? ratio(rgb(x), rgb(y)) : 1;
}

// ---- The owner's theme ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Reads an owner's theme, or a game's: the JSON text or the object (theme-format.md, section 1). Null when it is not one: another format, a name that is
 * not 1 to 32 characters, an unknown base or title font, a colour that is not #rrggbb, or more than 2 KB. Colours of unknown names are left out; a missing
 * title font is the base's. The result is a new object with only the known fields, its colours in lowercase.
 */
export function parseOwnTheme(value: unknown): OwnTheme | null {
  let v = value;
  try {
    const text = typeof v === "string" ? v : JSON.stringify(v);
    if (typeof text !== "string" || new TextEncoder().encode(text).length > OWN_THEME_MAX_BYTES) return null;
    if (typeof v === "string") v = JSON.parse(v);
  } catch {
    return null;
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (o.format !== OWN_THEME_FORMAT || !isThemeId(o.base)) return null;
  if (typeof o.name !== "string") return null;
  const name = o.name.trim();
  // A name is plain words: no line breaks or other control characters (it sits on one tile).
  const length = [...name].length;
  if (length < 1 || length > 32 || /[\u0000-\u001f\u007f]/.test(name)) return null;
  const titleFont = o.titleFont === undefined ? THEME_TITLE_FONTS[o.base] : o.titleFont;
  if (typeof titleFont !== "string" || !Object.prototype.hasOwnProperty.call(TITLE_FONTS, titleFont)) return null;
  const given = o.colours === undefined ? {} : o.colours;
  if (!given || typeof given !== "object" || Array.isArray(given)) return null;
  const colours: Partial<Record<OwnColour, string>> = {};
  for (const k of OWN_COLOURS) {
    const x = (given as Record<string, unknown>)[k];
    if (x === undefined) continue;
    if (typeof x !== "string" || !/^#[0-9a-fA-F]{6}$/.test(x)) return null;
    colours[k] = x.toLowerCase();
  }
  return { format: OWN_THEME_FORMAT, name, base: o.base, titleFont: titleFont as TitleFont, colours };
}

/** A theme's twelve colours: a built-in theme's, or an owner's over its base. */
export function themeColours(theme: ThemeId | OwnTheme): Record<OwnColour, string> {
  if (typeof theme === "string") return { ...THEME_COLOURS[theme] };
  return { ...THEME_COLOURS[theme.base], ...theme.colours };
}

/** A built-in theme as an owner's theme with every colour filled: what "Start from" puts in the editor. */
export function baseTheme(id: ThemeId, name: string = THEMES.find((t) => t.id === id)?.name ?? id): OwnTheme {
  return { format: OWN_THEME_FORMAT, name, base: id, titleFont: THEME_TITLE_FONTS[id], colours: { ...THEME_COLOURS[id] } };
}

/** True when an owner's theme changes nothing of its base: the panel then draws the base's own block, which is hand-tuned (theme-format.md, section 1). */
export function isBaseUnchanged(theme: OwnTheme): boolean {
  const base = THEME_COLOURS[theme.base];
  return theme.titleFont === THEME_TITLE_FONTS[theme.base] && OWN_COLOURS.every((k) => theme.colours[k] === undefined || theme.colours[k] === base[k]);
}

/** The ring on the ground of an owner's theme: the main key's colour when it has 3:1 on the ground, else the focus colour. */
const ownRing = (k: Colours): string => (ratio(rgb(k.mainKey), rgb(k.ground)) >= 3 ? k.mainKey : k.focus);

/** The fourteen inputs of the sheet's [data-theme="own"] block, [property, value], for style.setProperty. */
export function ownThemeInputs(theme: OwnTheme): [string, string][] {
  const k = themeColours(theme);
  return [
    ["--adm-own-ground", k.ground],
    ["--adm-own-words", k.words],
    ["--adm-own-panel", k.panel],
    ["--adm-own-ink", k.ink],
    ["--adm-own-board", k.board],
    ["--adm-own-main", k.mainKey],
    ["--adm-own-panel-words", k.panelWords],
    ["--adm-own-board-words", k.boardWords],
    ["--adm-own-focus", k.focus],
    ["--adm-own-good", k.good],
    ["--adm-own-warning", k.warning],
    ["--adm-own-danger", k.danger],
    ["--adm-own-ring", ownRing(k)],
    ["--adm-own-font", TITLE_FONTS[theme.titleFont]],
  ];
}
const OWN_INPUTS = ownThemeInputs(baseTheme(DEFAULT_THEME)).map(([p]) => p);

/**
 * Sets an owner's theme on an element that carries data-theme="own" (the editor's preview), or takes it off (null). The panel's root is drawn by
 * createTheme; this is for a second element. It sets only the fourteen inputs, and only with style.setProperty.
 */
export function drawOwnTheme(el: HTMLElement, theme: OwnTheme | null): void {
  if (!theme) {
    for (const p of OWN_INPUTS) el.style.removeProperty(p);
    return;
  }
  for (const [p, v] of ownThemeInputs(theme)) el.style.setProperty(p, v);
}

/** One check that fails (theme-format.md, sections 3 and 4). */
export type ThemeFailure = {
  /** A short id, for the code ("words-on-ground"). */
  check: string;
  /** The colour to change: the row of the editor where the line shows. */
  colour: OwnColour;
  /** The ratio now, and the ratio it needs (4.5 for words, 3 for an outline or a ring). */
  ratio: number;
  needs: number;
  /** The line after the ratio's tag, in the editor's words: "Too faint on the ground. Words need 4.5:1." */
  line: string;
};

/** What the sheet builds from the twelve colours (the [data-theme="own"] block), for the checks. */
function surfaces(k: Colours) {
  const [G, W, P, I, B, M, PW, BW, F, good, warning, D] = OWN_COLOURS.map((n) => rgb(k[n]));
  const field = mix(P, 0.6, WHITE);
  return {
    G, W, P, I, B, M, PW, BW, F, good, warning, D, field,
    quiet: mix(W, 0.8, G),
    shade: mix(P, 0.86, I),
    pmuted: mix(PW, 0.8, P),
    bmuted: mix(BW, 0.82, B),
    sign: mix(B, 0.4, mix(I, 0.7, BLACK)),
    mainHover: mix(WHITE, 0.22, M),
    dangerHover: mix(WHITE, 0.22, D),
    info: mix(F, 0.35, P),
    ring: rgb(ownRing(k)),
  };
}
type Surfaces = ReturnType<typeof surfaces>;

/**
 * The checks, as themes-contrast.md runs them on the ten (a pair the formulas make twice, as "words on paper" and "key words on a key", is checked once).
 * Each names the colour to change and every colour it reads (a Fix must keep every check its colour is in passing).
 */
const CHECKS: { check: string; colour: OwnColour; uses: readonly OwnColour[]; needs: number; line: string; ratio: (s: Surfaces) => number }[] = [
  { check: "words-on-ground", colour: "words", uses: ["words", "ground"], needs: 4.5, line: "Too faint on the ground. Words need 4.5:1.", ratio: (s) => ratio(s.W, s.G) },
  { check: "quiet-words-on-ground", colour: "words", uses: ["words", "ground"], needs: 4.5, line: "Quiet words are too faint on the ground. They need 4.5:1.", ratio: (s) => ratio(s.quiet, s.G) },
  { check: "panel-words-on-panel", colour: "panelWords", uses: ["panelWords", "panel"], needs: 4.5, line: "Panel words are hard to read on the panel. They need 4.5:1.", ratio: (s) => ratio(s.PW, s.P) },
  { check: "quiet-panel-words-on-panel", colour: "panelWords", uses: ["panelWords", "panel"], needs: 4.5, line: "Quiet panel words are too faint on the panel. They need 4.5:1.", ratio: (s) => ratio(s.pmuted, s.P) },
  { check: "quiet-panel-words-on-band", colour: "panelWords", uses: ["panelWords", "panel", "ink"], needs: 4.5, line: "Quiet panel words are too faint on the panel's foot. They need 4.5:1.", ratio: (s) => ratio(s.pmuted, s.shade) },
  { check: "panel-words-in-field", colour: "panelWords", uses: ["panelWords", "panel"], needs: 4.5, line: "Panel words are hard to read in a field. They need 4.5:1.", ratio: (s) => ratio(s.PW, s.field) },
  { check: "quiet-panel-words-in-field", colour: "panelWords", uses: ["panelWords", "panel"], needs: 4.5, line: "Quiet panel words are too faint in a field. They need 4.5:1.", ratio: (s) => ratio(s.pmuted, s.field) },
  { check: "board-words-on-board", colour: "boardWords", uses: ["boardWords", "board"], needs: 4.5, line: "Board words are hard to read on the board. They need 4.5:1.", ratio: (s) => ratio(s.BW, s.B) },
  { check: "quiet-board-words-on-board", colour: "boardWords", uses: ["boardWords", "board"], needs: 4.5, line: "Quiet board words are too faint on the board. They need 4.5:1.", ratio: (s) => ratio(s.bmuted, s.B) },
  { check: "sign-letters", colour: "boardWords", uses: ["boardWords", "board", "ink"], needs: 4.5, line: "Sign letters are hard to read. They need 4.5:1.", ratio: (s) => ratio(s.BW, s.sign) },
  { check: "key-words-on-main-key", colour: "panelWords", uses: ["panelWords", "mainKey"], needs: 4.5, line: "Key words are hard to read on the main key. They need 4.5:1.", ratio: (s) => ratio(s.PW, s.M) },
  { check: "key-words-on-main-key-hover", colour: "panelWords", uses: ["panelWords", "mainKey"], needs: 4.5, line: "Key words are hard to read on the main key under a mouse. They need 4.5:1.", ratio: (s) => ratio(s.PW, s.mainHover) },
  { check: "key-words-on-danger-key", colour: "panelWords", uses: ["panelWords", "danger"], needs: 4.5, line: "Key words are hard to read on the danger key. They need 4.5:1.", ratio: (s) => ratio(s.PW, s.D) },
  { check: "key-words-on-danger-key-hover", colour: "panelWords", uses: ["panelWords", "danger"], needs: 4.5, line: "Key words are hard to read on the danger key under a mouse. They need 4.5:1.", ratio: (s) => ratio(s.PW, s.dangerHover) },
  { check: "good-tag", colour: "panelWords", uses: ["panelWords", "good"], needs: 4.5, line: "Words are hard to read on the good tag. They need 4.5:1.", ratio: (s) => ratio(s.PW, s.good) },
  { check: "info-tag", colour: "panelWords", uses: ["panelWords", "focus", "panel"], needs: 4.5, line: "Words are hard to read on the info tag. They need 4.5:1.", ratio: (s) => ratio(s.PW, s.info) },
  { check: "warning-tag", colour: "panelWords", uses: ["panelWords", "warning"], needs: 4.5, line: "Words are hard to read on the warning tag. They need 4.5:1.", ratio: (s) => ratio(s.PW, s.warning) },
  { check: "outline-on-key", colour: "ink", uses: ["ink", "panel"], needs: 3, line: "The outline does not show on the panel. It needs 3:1.", ratio: (s) => ratio(s.I, s.P) },
  { check: "outline-on-main-key", colour: "ink", uses: ["ink", "mainKey"], needs: 3, line: "The outline does not show on the main key. It needs 3:1.", ratio: (s) => ratio(s.I, s.M) },
  { check: "outline-on-danger-key", colour: "ink", uses: ["ink", "danger"], needs: 3, line: "The outline does not show on the danger key. It needs 3:1.", ratio: (s) => ratio(s.I, s.D) },
  { check: "key-on-ground", colour: "ink", uses: ["ink", "panel", "ground"], needs: 3, line: "A key does not show on the ground. Its outline or its face needs 3:1.", ratio: (s) => Math.max(ratio(s.I, s.G), ratio(s.P, s.G)) },
  { check: "main-key-on-ground", colour: "ink", uses: ["ink", "mainKey", "ground"], needs: 3, line: "The main key does not show on the ground. Its outline or its face needs 3:1.", ratio: (s) => Math.max(ratio(s.I, s.G), ratio(s.M, s.G)) },
  { check: "key-on-board", colour: "ink", uses: ["ink", "panel", "board"], needs: 3, line: "A key does not show on the board. Its outline or its face needs 3:1.", ratio: (s) => Math.max(ratio(s.I, s.B), ratio(s.P, s.B)) },
  { check: "field-on-board", colour: "ink", uses: ["ink", "panel", "board"], needs: 3, line: "A field does not show on the board. Its outline or its face needs 3:1.", ratio: (s) => Math.max(ratio(s.I, s.B), ratio(s.field, s.B)) },
  { check: "ring-on-ground", colour: "focus", uses: ["focus", "mainKey", "ground"], needs: 3, line: "The focus ring does not show on the ground. It needs 3:1.", ratio: (s) => ratio(s.ring, s.G) },
  { check: "ring-on-panel", colour: "focus", uses: ["focus", "panel"], needs: 3, line: "The focus ring does not show on the panel. It needs 3:1.", ratio: (s) => ratio(s.F, s.P) },
  { check: "ring-on-board", colour: "mainKey", uses: ["mainKey", "board"], needs: 3, line: "The focus ring does not show on the board. It needs 3:1.", ratio: (s) => ratio(s.M, s.B) },
];

/**
 * The checks an owner's theme fails, in the order above (theme-format.md, section 3). An empty list: the panel may use it. A theme that changes nothing of
 * its base passes: the panel draws the base's own block, which themes-contrast.md checks. A game calls this in its tests on its own theme.
 */
export function checkTheme(theme: OwnTheme): ThemeFailure[] {
  if (isBaseUnchanged(theme)) return [];
  return failures(themeColours(theme));
}

function failures(k: Colours, only?: OwnColour): ThemeFailure[] {
  const s = surfaces(k);
  const out: ThemeFailure[] = [];
  for (const x of CHECKS) {
    if (only && !x.uses.includes(only)) continue;
    const r = x.ratio(s);
    if (r < x.needs) out.push({ check: x.check, colour: x.colour, ratio: r, needs: x.needs, line: x.line });
  }
  return out;
}

/** The surface each colour stands on (or, for a surface, what stands on it): Fix makes the colour lighter when that is dark, darker when it is light. */
const AGAINST: Record<OwnColour, OwnColour> = {
  ground: "words",
  words: "ground",
  panel: "panelWords",
  ink: "panel",
  board: "boardWords",
  mainKey: "ground",
  panelWords: "panel",
  boardWords: "board",
  focus: "panel",
  good: "panelWords",
  warning: "panelWords",
  danger: "panelWords",
};

/**
 * Fix (theme-format.md, section 4): the colour with its lightness moved (its hue and saturation stay), lighter on a dark surface and darker on a light
 * one, to the first value with which every check the colour is in passes. Null when no lightness does ("No shade of this colour works ...").
 */
export function fixColour(theme: OwnTheme, colour: OwnColour): string | null {
  const k = themeColours(theme);
  const [h, s, l] = toHsl(rgb(k[colour]));
  const up = luminance(rgb(k[AGAINST[colour]])) < 0.18;
  for (let step = 0; step <= 1000; step++) {
    const next = up ? l + step / 1000 : l - step / 1000;
    if (next < 0 || next > 1) break;
    const candidate = hex(fromHsl(h, s, next));
    if (failures({ ...k, [colour]: candidate }, colour).length === 0) return candidate;
  }
  return null;
}

function toHsl([r8, g8, b8]: Rgb): [number, number, number] {
  const [r, g, b] = [r8 / 255, g8 / 255, b8 / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function fromHsl(h: number, s: number, l: number): Rgb {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    const u = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

// ---- The main key (decision D1) ------------------------------------------------------------------------------------------------------------------------

/** What Settings shows for a main key colour: the words the key gets, how well they read, and whether the key shows on the ground. */
export type MainKeyCheck = {
  /** The colour, #rrggbb. */
  colour: string;
  /** The words on it (#rrggbb): the theme's ink or its paper, whichever reads better; black or white when neither reaches 4.5:1. */
  words: string;
  wordsContrast: number;
  /** The key's face against the ground. */
  groundContrast: number;
  /** Under 3:1 on the ground: the key keeps its ink outline, the focus ring on the ground is the theme's own, and Settings says so. Never refused. */
  faint: boolean;
  /** The colour against the board ("Set once"), where it is the focus ring of every key, fold and "?" tip. */
  boardContrast: number;
  /** Under 3:1 on the board: the ring there is the theme's own main key (it passes on its own board), and Settings says so. Never refused. */
  faintOnBoard: boolean;
  /**
   * How far the colour is from the paper, the face of every plain key (CIEDE2000; 0 is the same colour). The picked key, tab, filter and theme tile, and
   * the main key on a panel, differ from a plain key only by this face, so a luminance ratio says nothing here (Nanoterra's sun has 1.3:1 on its paper).
   */
  paperDistance: number;
  /** Under PAPER_DISTANCE_MIN: a picked key looks like the plain keys beside it, and Settings says so. Never refused. */
  likePaper: boolean;
};

/**
 * The least distance (CIEDE2000) between the main key and the paper that Settings takes without a word. About 10 is "different at a glance"; Nanoterra's
 * own picked face (--dlg-key-on, #ffe7a8) is 12.5 from its paper, and the nearest main key of the ten themes to its paper is Nanoterra's sun at 22.4.
 */
export const PAPER_DISTANCE_MIN = 10;

function mainKeyCheck(colour: string, k: Colours): MainKeyCheck {
  const face = rgb(colour);
  const pick = (options: string[]) => options.map((w) => ({ w, r: ratio(rgb(w), face) })).reduce((a, b) => (b.r > a.r ? b : a));
  let best = pick([k.panelWords, k.panel]);
  if (best.r < 4.5) best = pick([best.w, "#000000", "#ffffff"]);
  const groundContrast = ratio(face, rgb(k.ground));
  const boardContrast = ratio(face, rgb(k.board));
  const paperDistance = deltaE(face, rgb(k.panel));
  return { colour, words: best.w, wordsContrast: best.r, groundContrast, faint: groundContrast < 3, boardContrast, faintOnBoard: boardContrast < 3, paperDistance, likePaper: paperDistance < PAPER_DISTANCE_MIN };
}

/** An sRGB colour in CIE L*a*b* (D65). */
function toLab(v: Rgb): [number, number, number] {
  const [r, g, b] = v.map((x) => {
    const s = x / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27) * t / 116 + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** The CIEDE2000 colour difference of two sRGB colours: how different they look, where a contrast ratio sees only their lightness. */
function deltaE(p: Rgb, q: Rgb): number {
  const [L1, a1, b1] = toLab(p);
  const [L2, a2, b2] = toLab(q);
  const deg = Math.PI / 180;
  const c7 = (c: number) => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
  const g = 0.5 * (1 - c7((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2));
  const [x1, x2] = [a1 * (1 + g), a2 * (1 + g)];
  const [C1, C2] = [Math.hypot(x1, b1), Math.hypot(x2, b2)];
  const hue = (a: number, b: number) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / deg + 360) % 360);
  const [h1, h2] = [hue(x1, b1), hue(x2, b2)];
  const grey = C1 * C2 === 0;
  const dh = grey ? 0 : Math.abs(h2 - h1) <= 180 ? h2 - h1 : h2 - h1 > 180 ? h2 - h1 - 360 : h2 - h1 + 360;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * deg);
  const L = (L1 + L2) / 2;
  const C = (C1 + C2) / 2;
  const H = grey ? h1 + h2 : Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2;
  const t = 1 - 0.17 * Math.cos((H - 30) * deg) + 0.24 * Math.cos(2 * H * deg) + 0.32 * Math.cos((3 * H + 6) * deg) - 0.2 * Math.cos((4 * H - 63) * deg);
  const sL = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2);
  const sC = 1 + 0.045 * C;
  const sH = 1 + 0.015 * C * t;
  const rT = -2 * c7(C) * Math.sin(60 * Math.exp(-(((H - 275) / 25) ** 2)) * deg);
  const [l, c, hh] = [(L2 - L1) / sL, (C2 - C1) / sC, dH / sH];
  return Math.sqrt(l * l + c * c + hh * hh + rT * c * hh);
}

// ---- The control ---------------------------------------------------------------------------------------------------------------------------------------

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The page's localStorage, or null where reading it throws (some private windows, a blocked site). */
function pageStorage(): Store | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
function read(storage: Store | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function write(storage: Store | null, key: string, value: string | null): void {
  try {
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } catch {
    // A full or refused storage: the change holds for this page only.
  }
}

/**
 * The kept pick, or null when there is none or it is not a pick (the 0.20 values "device", "light" and "dark" are not). `gameIds`: the ids of the game's
 * own themes, which are picks too (a game theme's id that the game no longer gives is not).
 */
export function readThemeChoice(storage: Pick<Storage, "getItem"> | null = pageStorage(), gameIds: readonly string[] = []): ThemeChoice | null {
  try {
    const v = storage?.getItem(THEME_KEY);
    return v === "own" || isThemeId(v) || (typeof v === "string" && gameIds.includes(v)) ? v : null;
  } catch {
    return null;
  }
}

/** The dark or light ground of a theme. An owner's theme is dark when its words are lighter than its ground (theme-format.md, section 8). */
function groundOf(drawn: ThemeId | "own", k: Colours): "dark" | "light" {
  if (drawn !== "own") return THEMES.find((t) => t.id === drawn)?.ground ?? "dark";
  return luminance(rgb(k.words)) > luminance(rgb(k.ground)) ? "dark" : "light";
}

/** A game's own theme (theme-format.md, section 7): an owner's theme with an id of its own, and `format` may be left out. */
export type GameTheme = Omit<OwnTheme, "format" | "titleFont"> & { id: string; format?: typeof OWN_THEME_FORMAT; titleFont?: TitleFont };
/** A game theme as the panel keeps it: checked, every field filled. */
export type CheckedGameTheme = OwnTheme & { id: string };

/**
 * The mount option `theme` (theme-format.md, section 7): the game's default and its own themes. The browser's stored pick wins, then `default`, then
 * Nanoterra. A plain id ("sunroom") is `{ default: "sunroom" }`.
 *
 *   theme: { default: "hive-run", themes: [{ id: "hive-run", name: "Hive Run", base: "kiln", titleFont: "bungee", colours: { ground: "#1f1405", ... } }] }
 */
export type ThemeOption =
  | ThemeId
  | {
      /** One of the ten, or the id of one of `themes`. */
      default?: string;
      /** The game's own themes. Each is checked at mount (section 3 of theme-format.md): one that fails is left out, with a console line. Each gets a tile, first in the picker. */
      themes?: readonly GameTheme[];
      /** The main key colour (decision D1) when this browser has stored none: any text parseColour reads. Default: the theme's own. */
      mainKey?: string;
    };
export type ThemeOptions = {
  /** Where the picks are kept (default: the page's localStorage). null keeps them only for the life of the page. */
  storage?: Store | null;
  /** The page's root, which gets data-n133-theme (default: document.documentElement). null sets nothing outside the panel. */
  host?: HTMLElement | null;
};

export type ThemeControl = {
  /** What the owner picked (or the default): one of the ten, "own", or a game theme's id. */
  choice(): ThemeChoice;
  /**
   * The theme drawn now: one of the ten, or "own" for a theme of twelve colours (the owner's or the game's); the base of such a theme when it changes
   * nothing or fails a check (Settings says "Your theme failed a new check").
   */
  drawn(): ThemeId | "own";
  /** Picks a theme, keeps it in this browser and draws it. "own" with no owner's theme, an id the game does not give, or a value that is not a pick, changes nothing. */
  set(choice: ThemeChoice): void;
  /** The game's own themes that passed the checks, in the game's order: each gets a tile, first in the picker (draw its picture with drawOwnTheme). */
  gameThemes(): readonly CheckedGameTheme[];
  /** The owner's own theme ("Your theme", the eleventh tile), kept in this browser. Null when there is none. A game's theme is never in this slot. */
  own(): OwnTheme | null;
  /**
   * Keeps an owner's theme in this browser ("Use this theme": setOwn, then set("own")), and draws it at once when "own" is the pick. A theme that does not
   * parse or fails a check is not kept: the panel never uses a theme that fails. null takes the kept theme away; if it was in use, its base is picked.
   */
  setOwn(theme: OwnTheme | null): void;
  /** The owner's main key colour (#rrggbb), or null for the theme's own. */
  mainKey(): string | null;
  /** Sets the main key colour (any text parseColour reads; another text changes nothing), or null ("Reset") for the theme's own. */
  setMainKey(colour: string | null): void;
  /** What a main key colour gives on the theme drawn now. Throws a RangeError for a text parseColour does not read. */
  checkMainKey(colour: string): MainKeyCheck;
  /** The ground of the theme drawn now. */
  resolved(): "dark" | "light";
  /** Hears every change (the pick, the owner's theme, the main key). Returns the call that stops it. */
  onChange(fn: () => void): () => void;
  /** Takes data-n133-theme off the page's <html> and stops every listener. */
  destroy(): void;
};

const warn = (line: string) => console.warn(`[nanoterra admin] ${line}`);

/**
 * The game's own themes of the mount option, checked (theme-format.md, section 7): each must have an id of its own and parse and pass every check. One
 * that does not is left out, with a console line that says why (the failing pairs and their ratios), so the panel is never unreadable. A game's test
 * calls checkTheme on its theme, so a bad colour fails in CI and not on the live admin.
 */
function gameThemesOf(themes: unknown): CheckedGameTheme[] {
  if (themes === undefined) return [];
  if (!Array.isArray(themes)) {
    warn("The theme option's themes is not a list (theme-format.md, section 7): no game theme.");
    return [];
  }
  const out: CheckedGameTheme[] = [];
  for (const given of themes) {
    const id: unknown = given && typeof given === "object" ? (given as { id?: unknown }).id : undefined;
    if (!isGameThemeId(id)) {
      warn(`A game theme's id ${JSON.stringify(id)} is not one (lowercase letters, digits and "-"; not one of the ten, not "own"): it is left out.`);
      continue;
    }
    if (out.some((t) => t.id === id)) {
      warn(`The game theme "${id}" is given twice: the first one is used.`);
      continue;
    }
    const t = parseOwnTheme({ format: OWN_THEME_FORMAT, ...(given as object) });
    if (!t) {
      warn(`The game theme "${id}" is not a theme (theme-format.md, section 1): it is left out.`);
      continue;
    }
    const failed = checkTheme(t);
    if (failed.length) {
      warn(`The game theme "${id}" fails ${failed.map((f) => `${f.check} (${f.ratio.toFixed(2)}:1, needs ${f.needs}:1)`).join(", ")}: it is left out.`);
      continue;
    }
    out.push({ ...t, id });
  }
  return out;
}

/**
 * Reads the kept picks and draws them on `root` at once: data-theme, a theme's fourteen inputs, the main key, and data-n133-theme on the page's <html>.
 * `option` is the game's (the mount option `theme`): its default is used when this browser has kept no pick, and its own themes are picks too. A game
 * theme that fails a check is left out, with a line in the console naming the check; a default that names no theme the panel has is Nanoterra.
 */
export function createTheme(root: HTMLElement, option: ThemeOption = {}, options: ThemeOptions = {}): ThemeControl {
  const storage = options.storage === undefined ? pageStorage() : options.storage;
  const host = options.host === undefined ? (globalThis.document?.documentElement ?? null) : options.host;

  const given = typeof option === "string" ? { default: option } : option && typeof option === "object" ? option : {};
  if (typeof option !== "string" && (typeof option !== "object" || option === null)) warn("The theme option is not a theme id or { default, themes } (theme-format.md, section 7): the panel uses Nanoterra.");
  const games = gameThemesOf(given.themes);
  const gameIds = games.map((t) => t.id);
  let fallback: ThemeChoice = DEFAULT_THEME;
  if (given.default !== undefined) {
    if (isThemeId(given.default) || gameIds.includes(given.default as string)) fallback = given.default as string;
    else if (!isGameThemeId(given.default)) warn(`The theme option's default ${JSON.stringify(given.default)} is not one of the ten or a game theme's id: the panel uses Nanoterra.`);
    // A game theme's id that was left out above has its line already.
    else if (!(Array.isArray(given.themes) && given.themes.some((t) => (t as { id?: unknown })?.id === given.default))) warn(`The theme option's default "${given.default}" names no theme of the option's themes: the panel uses Nanoterra.`);
  }
  let gameMainKey: string | null = null;
  if (given.mainKey !== undefined) {
    gameMainKey = parseColour(given.mainKey);
    if (!gameMainKey) warn(`The main key default "${given.mainKey}" is not a colour: the theme's own main key is used.`);
  }

  let stored = parseOwnTheme(read(storage, OWN_THEME_KEY));
  let choice: ThemeChoice = readThemeChoice(storage, gameIds) ?? fallback;
  const keptKey = read(storage, MAIN_KEY_KEY);
  let mainKey: string | null = keptKey === "none" ? null : (parseColour(keptKey ?? "") ?? gameMainKey);
  let drawn: ThemeId | "own" = DEFAULT_THEME;
  let colours: Colours = THEME_COLOURS[DEFAULT_THEME];
  let ownDrawn = false;
  const listeners = new Set<() => void>();

  /** The theme of twelve colours a pick names: the owner's for "own", a game's for its id; null for one of the ten, or for a pick with no theme. */
  const themeOf = (c: ThemeChoice): OwnTheme | null => (c === "own" ? stored : (games.find((t) => t.id === c) ?? null));
  if (choice === "own" && !stored) choice = fallback;

  function draw() {
    const own = isThemeId(choice) ? null : themeOf(choice);
    if (isThemeId(choice)) drawn = choice;
    else if (!own) drawn = DEFAULT_THEME;
    else if (isBaseUnchanged(own) || checkTheme(own).length) drawn = own.base;
    else drawn = "own";
    colours = drawn === "own" && own ? themeColours(own) : THEME_COLOURS[drawn as ThemeId];

    root.setAttribute("data-theme", drawn);
    if (drawn === "own" && own) {
      for (const [p, v] of ownThemeInputs(own)) root.style.setProperty(p, v);
      ownDrawn = true;
    } else if (ownDrawn) {
      for (const p of OWN_INPUTS) root.style.removeProperty(p);
      ownDrawn = false;
    }

    if (mainKey) {
      const m = mainKeyCheck(mainKey, colours);
      root.style.setProperty("--dlg-accent", m.colour);
      root.style.setProperty("--adm-main-words", m.words);
      if (m.faint) root.style.setProperty("--adm-main-ring", drawn === "own" ? ownRing(colours) : THEME_RINGS[drawn as ThemeId]);
      else root.style.removeProperty("--adm-main-ring");
      // The board's ring is the main key's colour (10-nanoterra), so a colour that passes on the ground can still vanish there. The theme's own main key
      // passes on its own board: every built-in theme does, and a theme of twelve colours must ("ring-on-board").
      if (m.faintOnBoard) root.style.setProperty("--adm-board-ring", colours.mainKey);
      else root.style.removeProperty("--adm-board-ring");
      root.setAttribute("data-main-key", m.faint ? "faint" : "on");
    } else {
      for (const p of ["--dlg-accent", "--adm-main-words", "--adm-main-ring", "--adm-board-ring"]) root.style.removeProperty(p);
      root.removeAttribute("data-main-key");
    }

    host?.setAttribute("data-n133-theme", groundOf(drawn, colours));
    for (const l of [...listeners]) l();
  }
  draw();

  return {
    choice: () => choice,
    drawn: () => drawn,
    set(next) {
      if (!isThemeId(next) && !themeOf(next)) return;
      choice = next;
      write(storage, THEME_KEY, next);
      draw();
    },
    gameThemes: () => games,
    own: () => stored,
    setOwn(theme) {
      if (theme === null) {
        const was = stored;
        stored = null;
        write(storage, OWN_THEME_KEY, null);
        if (choice === "own") {
          choice = was?.base ?? DEFAULT_THEME;
          write(storage, THEME_KEY, choice);
        }
        draw();
        return;
      }
      const t = parseOwnTheme(theme);
      if (!t || checkTheme(t).length) return;
      stored = t;
      write(storage, OWN_THEME_KEY, JSON.stringify(t));
      draw();
    },
    mainKey: () => mainKey,
    setMainKey(colour) {
      if (colour === null) {
        mainKey = null;
        // Over a game's default, "Reset" must outlast a reload: keep "none" rather than nothing (which reads the game's default again).
        write(storage, MAIN_KEY_KEY, gameMainKey ? "none" : null);
        draw();
        return;
      }
      const c = parseColour(colour);
      if (!c) return;
      mainKey = c;
      write(storage, MAIN_KEY_KEY, c);
      draw();
    },
    checkMainKey(colour) {
      const c = parseColour(colour);
      if (!c) throw new RangeError(`Not a colour: ${String(colour)}`);
      return mainKeyCheck(c, colours);
    },
    resolved: () => groundOf(drawn, colours),
    onChange(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    destroy() {
      listeners.clear();
      host?.removeAttribute("data-n133-theme");
    },
  };
}
