// The admin panel's themes (theme.ts): the pick and what is kept (the 0.20 values read as Nanoterra), every theme id, the game's default and its own
// themes (the mount option of theme-format.md, section 7), the owner's own theme (its format, its size, its colours, its base, its checks and Fix), the
// colour reader, the contrast ratio, the owner's main key (decision D1) on the ground and on the board, the page's <html> attribute, and that the colour
// table equals the sheet's theme blocks.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { before } from "node:test";
import { Window } from "happy-dom";

let mod: typeof import("../src/admin/panel/theme.js");
let win: Window;
before(async () => {
  win = new Window({ url: "https://game.example" });
  Object.assign(globalThis, { document: win.document, window: win, HTMLElement: win.HTMLElement, Node: win.Node, Event: win.Event });
  mod = await import("../src/admin/panel/theme.js");
});

const memory = (start: Record<string, string> = {}) => {
  const m = new Map(Object.entries(start));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
const el = () => win.document.createElement("div") as unknown as HTMLElement;
const prop = (e: HTMLElement, p: string) => e.style.getPropertyValue(p).trim();
/** The editor example of theme-format.md: Words too faint on the ground (3.4:1). */
const faintWords = () => ({
  format: "n133-admin-theme/1",
  name: "Hive Run night",
  base: "kiln",
  titleFont: "bungee",
  colours: { ground: "#1f1405", words: "#7d6a3c", panel: "#fff3d1", ink: "#2a1a03", board: "#4a3208", mainKey: "#ffb51f" },
});
/** The same theme with Words fixed: it passes. */
const good = () => ({ ...faintWords(), colours: { ...faintWords().colours, words: "#b0975b" } });
/** theme-format.md, section 7, word for word: a game's own theme as its default. */
const HIVE_RUN = {
  default: "hive-run",
  themes: [
    {
      id: "hive-run",
      name: "Hive Run",
      base: "kiln",
      titleFont: "bungee",
      colours: { ground: "#1f1405", words: "#e8d6a8", panel: "#fff3d1", ink: "#2a1a03", board: "#4a3208", mainKey: "#ffb51f" },
    },
  ],
} as const;
/** Runs `f` with console.warn caught; gives its lines. */
function quiet<T>(f: () => T): { value: T; lines: string[] } {
  const warn = console.warn;
  const lines: string[] = [];
  console.warn = (s: string) => void lines.push(s);
  try {
    return { value: f(), lines };
  } finally {
    console.warn = warn;
  }
}

test("the ten themes: ids, names, grounds and the colour table", () => {
  assert.deepEqual([...mod.THEME_IDS], ["nanoterra", "kiln", "low-tide", "grape-soda", "coal", "sunroom", "frost", "sorbet", "newsprint", "cyanotype"]);
  assert.deepEqual(
    mod.THEMES.map((t) => t.name),
    ["Nanoterra", "Kiln", "Low Tide", "Grape Soda", "Coal", "Sunroom", "Frost", "Sorbet", "Newsprint", "Cyanotype"],
  );
  assert.deepEqual(
    mod.THEMES.filter((t) => t.ground === "light").map((t) => t.id),
    ["sunroom", "frost", "sorbet", "newsprint"],
  );
  assert.equal(mod.DEFAULT_THEME, "nanoterra");
  for (const id of mod.THEME_IDS) {
    for (const k of mod.OWN_COLOURS) assert.match(mod.THEME_COLOURS[id][k], /^#[0-9a-f]{6}$/, `${id} ${k}`);
    assert.ok(mod.THEME_TITLE_FONTS[id] in mod.TITLE_FONTS);
    assert.match(mod.THEME_RINGS[id], /^#[0-9a-f]{6}$/);
  }
});

test("the colour table equals the sheet's theme blocks (src/admin/panel/css/20-themes.css)", () => {
  const css = readFileSync(new URL("../src/admin/panel/css/20-themes.css", import.meta.url), "utf8");
  const VAR: Record<string, string> = {
    ground: "--ground",
    words: "--ink",
    panel: "--dlg-paper",
    ink: "--dlg-edge",
    board: "--dlg-board",
    mainKey: "--dlg-accent",
    panelWords: "--dlg-paper-ink",
    boardWords: "--dlg-board-ink",
    focus: "--dlg-focus",
    good: "--adm-tag-ok",
    warning: "--adm-tag-warn",
    danger: "--adm-danger",
  };
  const full = (v: string) => (/^#[0-9a-f]{3}$/i.test(v) ? `#${[...v.slice(1)].map((x) => x + x).join("")}` : v).toLowerCase();
  for (const id of mod.THEME_IDS) {
    const at = css.indexOf(`.n133-admin[data-theme="${id}"]`);
    assert.ok(at > 0, `no block for ${id}`);
    const body = css.slice(css.indexOf("{", at) + 1, css.indexOf("\n}", at));
    const value = (name: string) => {
      const m = new RegExp(`^\\s*${name}:\\s*([^;]+);`, "m").exec(body);
      assert.ok(m, `${id}: ${name} is not declared`);
      return m[1].trim();
    };
    for (const [k, name] of Object.entries(VAR)) assert.equal(full(value(name)), mod.THEME_COLOURS[id][k as (typeof mod.OWN_COLOURS)[number]], `${id} ${k} (${name})`);
    const ring = value("--dlg-ring");
    assert.equal(ring === "var(--dlg-accent)" ? mod.THEME_COLOURS[id].mainKey : full(ring), mod.THEME_RINGS[id], `${id} ring`);
    const font = value("--dlg-display");
    assert.equal(font, mod.TITLE_FONTS[mod.THEME_TITLE_FONTS[id]], `${id} title font`);
  }
});

test("every built-in theme passes every check, by the formulas of the owner's theme too", () => {
  for (const id of mod.THEME_IDS) {
    const t = mod.baseTheme(id);
    assert.deepEqual(mod.checkTheme(t), [], id);
    // A changed title font makes it an owner's theme drawn from the formulas: still no failure.
    assert.deepEqual(mod.checkTheme({ ...t, titleFont: t.titleFont === "mono" ? "serif" : "mono" }), [], `${id} by the formulas`);
  }
});

test("the kept pick: none, the 0.20 values and an unknown value read as the default; every id and own are picks", () => {
  assert.equal(mod.readThemeChoice(memory()), null);
  for (const old of ["device", "light", "dark", "purple", "", "NANOTERRA"]) assert.equal(mod.readThemeChoice(memory({ [mod.THEME_KEY]: old })), null, old);
  for (const id of [...mod.THEME_IDS, "own"]) assert.equal(mod.readThemeChoice(memory({ [mod.THEME_KEY]: id })), id);
  // A game theme's id is a pick only while the game gives that theme.
  assert.equal(mod.readThemeChoice(memory({ [mod.THEME_KEY]: "hive-run" })), null);
  assert.equal(mod.readThemeChoice(memory({ [mod.THEME_KEY]: "hive-run" }), ["hive-run"]), "hive-run");
  assert.equal(mod.readThemeChoice(null), null);
  const throws = { getItem: () => { throw new Error("SecurityError"); } };
  assert.equal(mod.readThemeChoice(throws), null);

  for (const old of ["device", "light", "dark", "purple"]) {
    const root = el();
    const t = mod.createTheme(root, {}, { storage: memory({ [mod.THEME_KEY]: old }), host: null });
    assert.equal(t.choice(), "nanoterra", old);
    assert.equal(root.getAttribute("data-theme"), "nanoterra");
  }
});

test("each of the ten draws its id on the root and its ground on <html>, and is kept", () => {
  const store = memory();
  const root = el();
  const html = el();
  const t = mod.createTheme(root, {}, { storage: store, host: html });
  assert.equal(root.getAttribute("data-theme"), "nanoterra");
  assert.equal(html.getAttribute("data-n133-theme"), "dark");
  for (const { id, ground } of mod.THEMES) {
    t.set(id);
    assert.equal(t.choice(), id);
    assert.equal(t.drawn(), id);
    assert.equal(root.getAttribute("data-theme"), id);
    assert.equal(t.resolved(), ground);
    assert.equal(html.getAttribute("data-n133-theme"), ground);
    assert.equal(store.m.get(mod.THEME_KEY), id);
  }
  // A value that is not a pick, and "own" with no owner's theme, change nothing.
  t.set("purple" as never);
  t.set("own");
  assert.equal(t.choice(), "cyanotype");
  // A kept pick is read again by the next panel.
  assert.equal(mod.createTheme(el(), {}, { storage: store, host: null }).choice(), "cyanotype");
});

test("a storage that refuses still works for the page", () => {
  const throws = {
    getItem: () => { throw new Error("SecurityError"); },
    setItem: () => { throw new Error("QuotaExceededError"); },
    removeItem: () => { throw new Error("SecurityError"); },
  };
  const root = el();
  const t = mod.createTheme(root, {}, { storage: throws, host: null });
  t.set("frost");
  t.setMainKey("#ff0000");
  assert.equal(t.choice(), "frost");
  assert.equal(root.getAttribute("data-theme"), "frost");
  assert.equal(t.mainKey(), "#ff0000");
  const none = mod.createTheme(el(), {}, { storage: null, host: null });
  none.set("coal");
  assert.equal(none.choice(), "coal");
});

test("the mount default: one of the ten as a plain id or as { default }; used when nothing is kept, never over a kept pick", () => {
  assert.equal(mod.createTheme(el(), "sunroom", { storage: memory(), host: null }).choice(), "sunroom");
  assert.equal(mod.createTheme(el(), { default: "sunroom" }, { storage: memory(), host: null }).choice(), "sunroom");
  assert.equal(mod.createTheme(el(), { default: "sunroom" }, { storage: memory({ [mod.THEME_KEY]: "coal" }), host: null }).choice(), "coal");
  // An old kept value is no pick: the game's default wins.
  assert.equal(mod.createTheme(el(), "frost", { storage: memory({ [mod.THEME_KEY]: "dark" }), host: null }).choice(), "frost");
  // A default that names no theme the panel has: Nanoterra, and the console says why.
  for (const d of ["own", "purple", "Sunroom", 7]) {
    const { value, lines } = quiet(() => mod.createTheme(el(), { default: d as never }, { storage: memory(), host: null }));
    assert.equal(value.choice(), "nanoterra", String(d));
    assert.equal(lines.length, 1, String(d));
  }
});

test("a game's own themes (theme-format.md, section 7): the documented option mounts, its theme is the default and has a slot of its own beside the owner's", () => {
  const store = memory();
  const root = el();
  const html = el();
  const { value: t, lines } = quiet(() => mod.createTheme(root, HIVE_RUN, { storage: store, host: html }));
  assert.deepEqual(lines, [], "the documented example passes every check");
  assert.equal(t.choice(), "hive-run");
  assert.equal(t.drawn(), "own", "drawn from the fourteen inputs");
  assert.equal(root.getAttribute("data-theme"), "own");
  assert.equal(prop(root, "--adm-own-words"), "#e8d6a8");
  assert.equal(prop(root, "--adm-own-main"), "#ffb51f");
  assert.equal(html.getAttribute("data-n133-theme"), "dark");
  // Its tile: the checked theme with its id, every field filled. It is not the owner's theme.
  assert.deepEqual(t.gameThemes().map((g) => [g.id, g.name, g.base, g.titleFont, g.format, g.colours.ground]), [["hive-run", "Hive Run", "kiln", "bungee", "n133-admin-theme/1", "#1f1405"]]);
  assert.equal(t.own(), null);
  assert.equal(store.m.has(mod.THEME_KEY), false, "a default is not a pick: nothing is kept");

  // The owner makes their own theme: both stay reachable, each by its own pick.
  t.setOwn(mod.parseOwnTheme(good()));
  t.set("own");
  assert.equal(prop(root, "--adm-own-words"), "#b0975b");
  assert.equal(t.own()?.name, "Hive Run night");
  t.set("hive-run");
  assert.equal(t.choice(), "hive-run");
  assert.equal(store.m.get(mod.THEME_KEY), "hive-run");
  assert.equal(prop(root, "--adm-own-words"), "#e8d6a8");
  assert.equal(t.own()?.name, "Hive Run night", "the owner's theme is kept");
  t.set("kiln");
  assert.equal(prop(root, "--adm-own-words"), "", "one of the ten takes the inputs off");
  t.set("hive-run");
  // The next panel reads the pick again while the game gives the theme; when the game stops giving it, the pick is no pick.
  assert.equal(mod.createTheme(el(), HIVE_RUN, { storage: store, host: null }).choice(), "hive-run");
  assert.equal(mod.createTheme(el(), {}, { storage: store, host: null }).choice(), "nanoterra");
  assert.equal(mod.createTheme(el(), { default: "frost" }, { storage: store, host: null }).choice(), "frost");
  // set() takes only an id the game gives.
  t.set("other-game");
  assert.equal(t.choice(), "hive-run");

  // { default: "sunroom" } with no themes, and a game theme that is not the default: Sunroom, and the theme has its tile.
  const both = mod.createTheme(el(), { default: "sunroom", themes: HIVE_RUN.themes }, { storage: memory(), host: null });
  assert.equal(both.choice(), "sunroom");
  assert.deepEqual(both.gameThemes().map((g) => g.id), ["hive-run"]);
  // `format` may be given; a theme with no title font takes its base's.
  const plain = mod.createTheme(el(), { themes: [{ ...HIVE_RUN.themes[0], format: "n133-admin-theme/1", titleFont: undefined }] }, { storage: memory(), host: null });
  assert.equal(plain.gameThemes()[0].titleFont, "bungee");
});

test("a game theme that fails a check, or is not one, or has no id of its own, is left out with a console line; the panel is never unreadable", () => {
  const faint = { id: "hive-night", ...faintWords() };
  const { value: f, lines } = quiet(() => mod.createTheme(el(), { default: "hive-night", themes: [faint] }, { storage: memory(), host: null }));
  assert.equal(f.choice(), "nanoterra");
  assert.equal(f.drawn(), "nanoterra");
  assert.deepEqual(f.gameThemes(), []);
  assert.equal(lines.length, 1, "one line: the failure, not a second one for the default");
  assert.match(lines[0], /"hive-night" fails words-on-ground \(3\.4\d:1, needs 4\.5:1\)/);

  const ids = quiet(() =>
    mod.createTheme(
      el(),
      {
        themes: [
          { ...HIVE_RUN.themes[0], id: "own" },
          { ...HIVE_RUN.themes[0], id: "kiln" },
          { ...HIVE_RUN.themes[0], id: "Hive Run" },
          { ...HIVE_RUN.themes[0], id: undefined },
          HIVE_RUN.themes[0],
          { ...HIVE_RUN.themes[0], name: "Again" },
          { ...HIVE_RUN.themes[0], id: "broken", colours: { ground: "red" } },
          { ...HIVE_RUN.themes[0], id: "no-base", base: "solarized" },
        ] as never,
      },
      { storage: memory(), host: null },
    ),
  );
  assert.deepEqual(ids.value.gameThemes().map((g) => [g.id, g.name]), [["hive-run", "Hive Run"]], "the first of two with one id");
  assert.equal(ids.lines.length, 7);
  // An owner's theme given as the whole option (not { default, themes }) is no default; a list that is not a list gives no theme.
  assert.equal(quiet(() => mod.createTheme(el(), good() as never, { storage: memory(), host: null })).value.choice(), "nanoterra");
  const notList = quiet(() => mod.createTheme(el(), { themes: "hive-run" as never }, { storage: memory(), host: null }));
  assert.deepEqual(notList.value.gameThemes(), []);
  assert.equal(notList.lines.length, 1);
});

test("parseOwnTheme: the format, the name, the base, the title font, the colours and the size", () => {
  const t = mod.parseOwnTheme(good());
  assert.ok(t);
  assert.equal(t.base, "kiln");
  assert.equal(t.colours.words, "#b0975b");
  // JSON text reads the same.
  assert.deepEqual(mod.parseOwnTheme(JSON.stringify(good())), t);
  // Upper case hex is kept in lower case; an unknown colour name is left out; a missing title font is the base's.
  const u = mod.parseOwnTheme({ ...good(), titleFont: undefined, colours: { ground: "#1F1405", glow: "#ffffff" } });
  assert.deepEqual(u?.colours, { ground: "#1f1405" });
  assert.equal(u?.titleFont, "bungee");
  assert.equal(mod.parseOwnTheme({ ...good(), base: "coal", titleFont: undefined })?.titleFont, "heavy");
  // The name is trimmed and must be 1 to 32 characters, on one line.
  assert.equal(mod.parseOwnTheme({ ...good(), name: "  Hive  " })?.name, "Hive");
  assert.equal(mod.parseOwnTheme({ ...good(), name: "x".repeat(32) })?.name.length, 32);
  for (const name of ["", "   ", "x".repeat(33), "two\nlines", 7]) assert.equal(mod.parseOwnTheme({ ...good(), name }), null, JSON.stringify(name));

  // Refused: another format, an unknown base, a title font that is a font name, a colour that is not #rrggbb, not an object.
  assert.equal(mod.parseOwnTheme({ ...good(), format: "n133-admin-theme/2" }), null);
  assert.equal(mod.parseOwnTheme({ ...good(), base: "solarized" }), null);
  assert.equal(mod.parseOwnTheme({ ...good(), base: "own" }), null);
  assert.equal(mod.parseOwnTheme({ ...good(), titleFont: "Comic Sans MS" }), null);
  for (const bad of ["#fff", "red", "#12345", "#1234567", "rgb(1, 2, 3)", "#ffffff80", "var(--x)", "url(x)", 255]) {
    assert.equal(mod.parseOwnTheme({ ...good(), colours: { ground: bad } }), null, String(bad));
  }
  assert.equal(mod.parseOwnTheme({ ...good(), colours: ["#ffffff"] }), null);
  for (const v of [null, undefined, 7, "not json", "[]", [], "{}"]) assert.equal(mod.parseOwnTheme(v), null, String(v));

  // Too big: more than 2 KB of JSON, as text or as an object.
  const big = { ...good(), pad: "x".repeat(2100) };
  assert.equal(mod.parseOwnTheme(big), null);
  assert.equal(mod.parseOwnTheme(JSON.stringify(big)), null);
  const fits = { ...good(), pad: "x".repeat(1500) };
  assert.ok(mod.parseOwnTheme(fits));
});

test("checkTheme names the failing check and the colour to change; Fix moves only the lightness to a passing value", () => {
  const t = mod.parseOwnTheme(faintWords())!;
  const fails = mod.checkTheme(t);
  assert.deepEqual(
    fails.map((f) => [f.check, f.colour, f.needs]),
    [
      ["words-on-ground", "words", 4.5],
      ["quiet-words-on-ground", "words", 4.5],
    ],
  );
  assert.equal(fails[0].ratio.toFixed(1), "3.4");
  assert.equal(fails[0].line, "Too faint on the ground. Words need 4.5:1.");
  const fixed = mod.fixColour(t, "words");
  assert.ok(fixed);
  // The design work picked #b0975b by hand; Fix finds the first lightness that passes, one step under it.
  assert.ok(Math.abs(parseInt(fixed.slice(1), 16) - 0xb0975b) < 4, fixed);
  assert.deepEqual(mod.checkTheme({ ...t, colours: { ...t.colours, words: fixed } }), []);
  // Darker on a light surface: ink on a light panel.
  const pale = mod.parseOwnTheme({ ...good(), colours: { ...good().colours, ink: "#c8c0b0" } })!;
  assert.ok(mod.checkTheme(pale).some((f) => f.colour === "ink"));
  const ink = mod.fixColour(pale, "ink")!;
  assert.ok(mod.contrastRatio(ink, "#fff3d1") >= 3 && mod.contrastRatio(ink, "#c8c0b0") > 1);
  assert.ok(!mod.checkTheme({ ...pale, colours: { ...pale.colours, ink } }).some((f) => f.colour === "ink"));
  // No lightness works: null.
  const grey = mod.parseOwnTheme({ ...good(), colours: { ...good().colours, ground: "#777777", words: "#787878" } })!;
  assert.ok(mod.checkTheme(grey).length > 0);
  assert.equal(mod.fixColour(grey, "words"), null);
});

test("parseColour reads what a person copies from a colour picker", () => {
  const cases: [string, string | null][] = [
    ["#ffd34d", "#ffd34d"],
    ["#FFD34D", "#ffd34d"],
    ["ffd34d", "#ffd34d"],
    ["  #ffd34d  ", "#ffd34d"],
    ["#fd4", "#ffdd44"],
    ["#FD4", "#ffdd44"],
    ["rgb(255, 211, 77)", "#ffd34d"],
    ["rgb(255,211,77)", "#ffd34d"],
    ["rgb(255 211 77)", "#ffd34d"],
    ["RGB( 0 , 0 , 0 )", "#000000"],
    ["rgb(256, 0, 0)", null],
    ["rgb(1, 2)", null],
    ["rgba(1, 2, 3, 0.5)", null],
    ["fd4", null],
    ["#ffd34", null],
    ["#ffd34dff", null],
    ["yellow", null],
    ["", null],
  ];
  for (const [text, want] of cases) assert.equal(mod.parseColour(text), want, text);
  assert.equal(mod.parseColour(7 as never), null);
});

test("contrastRatio is WCAG 2's", () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);
  near(mod.contrastRatio("#000000", "#ffffff"), 21);
  near(mod.contrastRatio("#ffffff", "#000000"), 21);
  near(mod.contrastRatio("#777777", "#777777"), 1);
  near(mod.contrastRatio("#767676", "#ffffff"), 4.54);
  // themes-contrast.md: Nanoterra's ink on its ground is 1.1:1, and the key's paper face on that ground 17.1:1.
  assert.equal(mod.contrastRatio("#1b1c3d", "#0c1424").toFixed(1), "1.1");
  assert.equal(mod.contrastRatio("#fff6e4", "#0c1424").toFixed(1), "17.1");
  near(mod.contrastRatio("#fff", "rgb(0 0 0)"), 21);
  assert.equal(mod.contrastRatio("nope", "#ffffff"), 1);
});

test("the main key: set, checked, kept, reset; faint on the ground gets the theme's ring; the words read", () => {
  const store = memory();
  const root = el();
  const t = mod.createTheme(root, {}, { storage: store, host: null });
  assert.equal(t.mainKey(), null);
  assert.equal(root.getAttribute("data-main-key"), null);

  // A strong colour on Nanoterra's dark ground: words are the ink.
  t.setMainKey("rgb(255, 102, 196)");
  assert.equal(t.mainKey(), "#ff66c4");
  assert.equal(store.m.get(mod.MAIN_KEY_KEY), "#ff66c4");
  assert.equal(prop(root, "--dlg-accent"), "#ff66c4");
  assert.equal(prop(root, "--adm-main-words"), "#1b1c3d");
  assert.equal(prop(root, "--adm-main-ring"), "");
  assert.equal(root.getAttribute("data-main-key"), "on");

  assert.equal(prop(root, "--adm-board-ring"), "", "it shows on the board too");

  // A dark colour on the dark ground: faint. The words are the paper, the ring is Nanoterra's sun.
  const dark = t.checkMainKey("#1a2a4a");
  assert.equal(dark.faint, true);
  assert.equal(dark.words, "#fff6e4");
  assert.ok(dark.wordsContrast >= 4.5);
  assert.ok(dark.groundContrast < 3);
  t.setMainKey("#1a2a4a");
  assert.equal(root.getAttribute("data-main-key"), "faint");
  assert.equal(prop(root, "--adm-main-ring"), "#ffd34d");
  // On a light theme the same colour is strong; its words are the paper.
  t.set("sunroom");
  assert.equal(root.getAttribute("data-main-key"), "on");
  assert.equal(prop(root, "--adm-main-ring"), "");
  // A pale colour on the light ground: faint, and the ring is the theme's blue.
  t.setMainKey("#fff8e0");
  assert.equal(root.getAttribute("data-main-key"), "faint");
  assert.equal(prop(root, "--adm-main-ring"), "#1458b0");
  assert.equal(prop(root, "--adm-main-words"), "#2b1a0e");

  // Any colour reads: where neither ink nor paper reaches 4.5:1, black or white does.
  for (const colour of ["#7f7f7f", "#ff0000", "#3366ff", "#008000", "#8a8a8a"]) {
    for (const id of mod.THEME_IDS) {
      t.set(id);
      assert.ok(t.checkMainKey(colour).wordsContrast >= 4.5, `${colour} on ${id}`);
    }
  }
  assert.throws(() => t.checkMainKey("sunny"), RangeError);
  // A text that is not a colour changes nothing.
  t.setMainKey("sunny");
  assert.equal(t.mainKey(), "#fff8e0");

  // Reset: the theme's own main key again, nothing kept.
  t.setMainKey(null);
  assert.equal(t.mainKey(), null);
  assert.equal(store.m.has(mod.MAIN_KEY_KEY), false);
  for (const p of ["--dlg-accent", "--adm-main-words", "--adm-main-ring", "--adm-board-ring"]) assert.equal(prop(root, p), "", p);
  assert.equal(root.getAttribute("data-main-key"), null);
});

test("the main key on the board: a colour faint on the board (ring under 3:1) gives the board the theme's own main key as its ring", () => {
  const root = el();
  const t = mod.createTheme(root, {}, { storage: memory(), host: null });
  // Nanoterra: ground #0c1424, board #1f3b34. A grey passes on the ground (3.6:1) but not on the board (2.4:1).
  const grey = t.checkMainKey("#6e6e6e");
  assert.equal(grey.faint, false);
  assert.equal(grey.faintOnBoard, true);
  assert.ok(grey.groundContrast >= 3 && grey.boardContrast < 3, `${grey.groundContrast} ${grey.boardContrast}`);
  t.setMainKey("#6e6e6e");
  assert.equal(root.getAttribute("data-main-key"), "on");
  assert.equal(prop(root, "--adm-main-ring"), "");
  assert.equal(prop(root, "--adm-board-ring"), "#ffd34d", "Nanoterra's sun, which passes on its board");
  // The board's own colour: faint on both. The ring is the theme's own on the ground and on the board.
  const board = t.checkMainKey("#1f3b34");
  assert.equal(board.boardContrast, 1);
  t.setMainKey("#1f3b34");
  assert.equal(root.getAttribute("data-main-key"), "faint");
  assert.equal(prop(root, "--adm-main-ring"), "#ffd34d");
  assert.equal(prop(root, "--adm-board-ring"), "#ffd34d");
  // On a theme of twelve colours, the ring there is that theme's main key; a strong colour takes the property off again.
  t.setOwn(mod.parseOwnTheme(good()));
  t.set("own");
  t.setMainKey("#4a3208");
  assert.equal(prop(root, "--adm-board-ring"), "#ffb51f");
  t.setMainKey("#ff66c4");
  assert.equal(prop(root, "--adm-board-ring"), "");
  // Every built-in theme's own main key passes on its own board, so it can stand in for any colour.
  for (const id of mod.THEME_IDS) assert.ok(mod.contrastRatio(mod.THEME_COLOURS[id].mainKey, mod.THEME_COLOURS[id].board) >= 3, id);
});

test("the main key near the paper: a colour a picked key cannot be told from a plain key by (CIEDE2000 under 10) is named; the sun of each of the ten is not", () => {
  const root = el();
  const t = mod.createTheme(root, {}, { storage: memory(), host: null });
  // Nanoterra's paper is #fff6e4. A cream next to it: a picked tab looks like the others. Used all the same (D1): only Settings says so.
  const cream = t.checkMainKey("#fff6dc");
  assert.equal(cream.likePaper, true);
  assert.ok(cream.paperDistance < 4, String(cream.paperDistance));
  assert.equal(cream.faint, false, "it shows on the night ground");
  t.setMainKey("#fff6dc");
  assert.equal(prop(root, "--dlg-accent"), "#fff6dc");
  assert.equal(root.getAttribute("data-main-key"), "on");
  assert.equal(t.checkMainKey("#fff6e4").paperDistance, 0, "the paper itself");
  // Nanoterra's sun has only 1.3:1 of luminance on its paper, and is far from it in colour.
  const sun = t.checkMainKey("#ffd34d");
  assert.ok(mod.contrastRatio("#ffd34d", "#fff6e4") < 1.5);
  assert.equal(sun.likePaper, false);
  assert.ok(sun.paperDistance > 20, String(sun.paperDistance));
  // Nanoterra's own picked face (#ffe7a8) passes; a paler yellow does not. A dark colour is far from the paper (it is faint on the ground instead).
  assert.equal(t.checkMainKey("#ffe7a8").likePaper, false);
  assert.equal(t.checkMainKey("#fff0c8").likePaper, true);
  assert.equal(t.checkMainKey("#232a3d").likePaper, false);
  // Each of the ten: its own main key is not near its own paper; the paper of each is near itself.
  for (const id of mod.THEME_IDS) {
    t.set(id);
    const c = mod.THEME_COLOURS[id];
    assert.ok(t.checkMainKey(c.mainKey).paperDistance >= mod.PAPER_DISTANCE_MIN + 10, `${id}: ${t.checkMainKey(c.mainKey).paperDistance}`);
    assert.equal(t.checkMainKey(c.panel).likePaper, true, id);
  }
  // On a theme of twelve colours, the paper is its panel.
  t.setOwn(mod.parseOwnTheme(good()));
  t.set("own");
  assert.equal(t.checkMainKey("#fff3d1").likePaper, true);
  assert.equal(t.checkMainKey("#ffb51f").likePaper, false);
});

test("the main key default: the game's colour when nothing is kept; Reset over it outlasts a reload", () => {
  const store = memory();
  const t = mod.createTheme(el(), { mainKey: "#3fdcff" }, { storage: store, host: null });
  assert.equal(t.mainKey(), "#3fdcff");
  t.setMainKey(null);
  assert.equal(t.mainKey(), null);
  assert.equal(store.m.get(mod.MAIN_KEY_KEY), "none");
  assert.equal(mod.createTheme(el(), { mainKey: "#3fdcff" }, { storage: store, host: null }).mainKey(), null);
  // The owner's own colour wins over the game's.
  assert.equal(mod.createTheme(el(), { mainKey: "#3fdcff" }, { storage: memory({ [mod.MAIN_KEY_KEY]: "#ff0000" }), host: null }).mainKey(), "#ff0000");
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(mod.createTheme(el(), { mainKey: "sunny" }, { storage: memory(), host: null }).mainKey(), null);
  } finally {
    console.warn = warn;
  }
});

test("the owner's theme: kept, drawn with the fourteen inputs, refused when it fails, taken away", () => {
  const store = memory();
  const root = el();
  const html = el();
  const t = mod.createTheme(root, {}, { storage: store, host: html });
  let heard = 0;
  const stop = t.onChange(() => heard++);

  // A theme that fails is not kept.
  t.setOwn(mod.parseOwnTheme(faintWords()));
  assert.equal(t.own(), null);
  assert.equal(store.m.has(mod.OWN_THEME_KEY), false);

  t.setOwn(mod.parseOwnTheme(good()));
  assert.equal(t.own()?.name, "Hive Run night");
  assert.equal(JSON.parse(store.m.get(mod.OWN_THEME_KEY)!).colours.words, "#b0975b");
  assert.equal(t.choice(), "nanoterra");
  t.set("own");
  assert.equal(root.getAttribute("data-theme"), "own");
  assert.equal(store.m.get(mod.THEME_KEY), "own");
  const inputs = mod.ownThemeInputs(t.own()!);
  assert.equal(inputs.length, 14);
  for (const [p, v] of inputs) assert.equal(prop(root, p), v.replace(/'/g, '"'), p);
  assert.equal(prop(root, "--adm-own-ring"), "#ffb51f");
  assert.equal(prop(root, "--adm-own-panel-words"), "#2b130b");
  // Its words are lighter than its ground: the page is dark.
  assert.equal(html.getAttribute("data-n133-theme"), "dark");
  assert.ok(heard >= 2);

  // The next panel reads it again.
  const again = mod.createTheme(el(), {}, { storage: store, host: null });
  assert.equal(again.choice(), "own");
  assert.equal(again.drawn(), "own");

  // Another pick takes the inputs off the root.
  t.set("frost");
  assert.equal(prop(root, "--adm-own-ground"), "");
  assert.equal(html.getAttribute("data-n133-theme"), "light");
  t.set("own");

  // Taken away while in use: its base is picked.
  t.setOwn(null);
  assert.equal(t.own(), null);
  assert.equal(t.choice(), "kiln");
  assert.equal(store.m.has(mod.OWN_THEME_KEY), false);
  assert.equal(prop(root, "--adm-own-ground"), "");
  stop();
  const before = heard;
  t.set("coal");
  assert.equal(heard, before);
});

test("a kept theme that fails a later check, or changes nothing, draws its base", () => {
  const failing = mod.createTheme(el(), {}, { storage: memory({ [mod.THEME_KEY]: "own", [mod.OWN_THEME_KEY]: JSON.stringify(faintWords()) }), host: null });
  assert.equal(failing.choice(), "own");
  assert.equal(failing.drawn(), "kiln");
  assert.ok(mod.checkTheme(failing.own()!).length > 0);

  const same = mod.createTheme(el(), {}, { storage: memory({ [mod.THEME_KEY]: "own", [mod.OWN_THEME_KEY]: JSON.stringify(mod.baseTheme("sorbet", "Mine")) }), host: null });
  assert.equal(same.drawn(), "sorbet");
  assert.equal(same.resolved(), "light");

  // Kept "own" with nothing to draw: the default.
  assert.equal(mod.createTheme(el(), {}, { storage: memory({ [mod.THEME_KEY]: "own", [mod.OWN_THEME_KEY]: "{broken" }), host: null }).choice(), "nanoterra");
});

test("drawOwnTheme sets and takes off the fourteen inputs on a second element (the editor's preview)", () => {
  const pv = el();
  mod.drawOwnTheme(pv, mod.parseOwnTheme(good()));
  assert.equal(prop(pv, "--adm-own-words"), "#b0975b");
  assert.match(prop(pv, "--adm-own-font"), /Bungee/);
  mod.drawOwnTheme(pv, null);
  for (const [p] of mod.ownThemeInputs(mod.baseTheme("nanoterra"))) assert.equal(prop(pv, p), "", p);
  // Only the CSSOM: never a style attribute's text the panel wrote.
  assert.equal(pv.getAttribute("style") ?? "", "");
});

test("<html> gets the ground while the panel is mounted; destroy takes it off", () => {
  const html = win.document.documentElement as unknown as HTMLElement;
  const root = el();
  const t = mod.createTheme(root, "newsprint", { storage: memory() });
  assert.equal(html.getAttribute("data-n133-theme"), "light");
  t.set("coal");
  assert.equal(html.getAttribute("data-n133-theme"), "dark");
  let heard = 0;
  t.onChange(() => heard++);
  t.destroy();
  assert.equal(html.hasAttribute("data-n133-theme"), false);
  t.set("frost");
  assert.equal(heard, 0);
});
