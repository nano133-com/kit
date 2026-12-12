// The "Theme" block of /admin (Settings > Sometimes, last; the design's settings.html and theme-format.md): one tile per theme, each a small picture in its
// own colours (the ground, a paper panel with the main key in it, the board), the game's own themes first, then the ten, then the owner's own theme once
// there is one ("Your theme", with the name the owner gave it). A tile is a choice: a label key around a radio, so the arrow keys move between them. "Make
// my own" opens the theme editor (./settingsEditor.ts); it says "Change my theme" once the owner has one.
//
// Under the tiles, the main key (decision D1): the owner's own colour for the main key, over any theme. A round colour field (the browser's colour wheel),
// a text field that takes "#ffd34d", "ffd34d" or "rgb(255, 211, 77)", and "Reset" (back to the theme's own). A colour under 3:1 on the ground or on the
// board is used all the same, never refused: a short line says what the panel does about it (the ink outline, the theme's own focus ring).
//
// Everything is kept in this browser (./theme.ts). The pictures' colours are the themes' own blocks ([data-theme] on the picture), or a theme of twelve
// colours drawn with drawOwnTheme (style.setProperty: no style attribute).

import { adminIcon } from "./adminIcons.js";
import type { PanelCtx } from "./context.js";
import { h } from "./dom.js";
import { THEME_WORDS } from "./settingsWords.js";
import { DEFAULT_THEME, THEME_COLOURS, THEMES, checkTheme, drawOwnTheme, parseColour, themeColours, type OwnTheme, type ThemeChoice, type ThemeControl, type ThemeId } from "./theme.js";
import { key, stateTag, tip, uid } from "./ui.js";

export type ThemeBlock = {
  /** div.adm-block.adm-theme-block */
  el: HTMLElement;
  /** "Make my own" (the editor gives the focus back to it when it closes). */
  readonly make: HTMLButtonElement;
};

/** The theme a choice draws, as twelve colours: one of the ten, the owner's, or a game's. */
export function themeOfChoice(t: ThemeControl, choice: ThemeChoice = t.choice()): ThemeId | OwnTheme {
  const drawn = t.drawn();
  const base: ThemeId = drawn === "own" ? DEFAULT_THEME : drawn;
  if (choice === "own") return t.own() ?? base;
  const game = t.gameThemes().find((g) => g.id === choice);
  if (game) return game;
  return THEMES.some((x) => x.id === choice) ? (choice as ThemeId) : base;
}

/** The main key a theme gives by itself (what "Reset" brings back). */
export function ownMainKey(t: ThemeControl): string {
  const drawn = t.drawn();
  return drawn === "own" ? themeColours(themeOfChoice(t)).mainKey : THEME_COLOURS[drawn].mainKey;
}

/** "2.9:1": a ratio cut (not rounded) to one decimal, so a faint one never reads as 3:1. */
const ratioText = (r: number) => `${Math.floor(r * 10) / 10}:1`;

/** The block. `openEditor` opens the theme editor (the owner's theme to change, or a new one). */
export function themeBlock(ctx: PanelCtx, openEditor: () => void): ThemeBlock {
  const t = ctx.theme;
  const W = THEME_WORDS;
  const name = uid("theme");
  const headId = `n133-h-theme`;

  const make = key(W.make, { variant: "s", icon: adminIcon("plus", 18), strip: "Make my own theme", onclick: () => openEditor() });
  const failed = h("p", { class: "adm-colour-say adm-theme-failed" }, h("span", { class: "adm-colour-why" }, W.failed));
  const tiles = h("div", { class: "adm-themes", role: "radiogroup", "aria-labelledby": headId });

  /** One tile: a label key around a hidden radio, its picture and its name. */
  const tile = (value: string, words: string, picture: OwnTheme | ThemeId) => {
    const radio = h("input", { type: "radio", name, value });
    const pv = h("span", { class: "adm-pv", "data-theme": typeof picture === "string" ? picture : "own", "aria-hidden": "true" }, h("i", { class: "adm-pv-paper" }, h("i", { class: "adm-pv-main" })), h("i", { class: "adm-pv-board" }));
    if (typeof picture !== "string") drawOwnTheme(pv, picture);
    radio.addEventListener("change", () => {
      if (radio.checked) t.set(value);
    });
    return h("label", { class: "bk bk--tile adm-theme", strip: `Theme ${words}`, "data-theme-id": value }, radio, pv, h("span", {}, words));
  };

  // ---- the main key (D1) ----
  const pick = h("input", { class: "adm-pick", type: "color", "aria-label": `${W.mainKey}: pick a colour`, "data-not-bk": "colour field: a round swatch" });
  const field = h("input", { class: "nt-field", type: "text", spellcheck: "false", autocomplete: "off", "aria-label": `${W.mainKey} colour` });
  const reset = key(W.reset, { variant: "s", class: "adm-mainkey-reset", strip: "Reset the main key", aria: "Reset the main key", onclick: () => t.setMainKey(null) });
  const says = h("div", { class: "adm-mainkey-says", role: "status", "aria-live": "polite" });
  const wrong = h("p", { class: "adm-colour-say", role: "alert" }, h("span", { class: "adm-colour-why" }, W.notColour));
  wrong.hidden = true;
  const row = h("div", { class: "adm-colour adm-mainkey" }, pick, h("span", { class: "adm-colour-name" }, W.mainKey), ...tip("the main key", W.mainKeyTip), field, reset, wrong, says);
  pick.addEventListener("input", () => t.setMainKey(pick.value));
  field.addEventListener("input", () => {
    const c = parseColour(field.value);
    if (c) {
      wrong.hidden = true;
      t.setMainKey(c);
    }
  });
  field.addEventListener("change", () => {
    const c = parseColour(field.value);
    wrong.hidden = c !== null;
    if (c) {
      field.value = c;
      t.setMainKey(c);
    }
  });

  const el = h(
    "div",
    { class: "adm-block adm-theme-block" },
    h("div", { class: "adm-set" }, h("h3", { class: "adm-set-name", id: headId }, W.title), ...tip("the theme", W.tip), make),
    failed,
    tiles,
    row,
  );

  /** The tiles drawn now, by what they show (a new owner's theme or its new name draws them again). */
  let drawnTiles = "";
  function draw() {
    const own = t.own();
    const games = t.gameThemes();
    const list: [string, string, OwnTheme | ThemeId][] = [...games.map((g): [string, string, OwnTheme] => [g.id, g.name, g]), ...THEMES.map((x): [string, string, ThemeId] => [x.id, x.name, x.id]), ...(own ? [["own", own.name, own] as [string, string, OwnTheme]] : [])];
    const sig = JSON.stringify(list.map(([v, w, p]) => [v, w, typeof p === "string" ? p : p.colours, typeof p === "string" ? "" : p.titleFont]));
    if (sig !== drawnTiles) {
      drawnTiles = sig;
      tiles.replaceChildren(...list.map(([v, w, p]) => tile(v, w, p)));
    }
    const choice = t.choice();
    for (const label of Array.from(tiles.children) as HTMLElement[]) {
      const on = label.getAttribute("data-theme-id") === choice;
      label.classList.toggle("is-on", on);
      (label.querySelector("input") as HTMLInputElement).checked = on;
    }
    // A kept theme that a later kit's check fails: the panel draws its base, and says so here.
    failed.hidden = !(choice === "own" && own && t.drawn() !== "own" && checkTheme(own).length > 0);
    const words = own ? W.change : W.make;
    const label = make.lastChild;
    if (label && label.textContent !== words) label.textContent = words;

    const set = t.mainKey();
    const colour = set ?? ownMainKey(t);
    pick.value = colour;
    if (field.ownerDocument.activeElement !== field) field.value = colour;
    reset.disabled = set === null;
    // Only a colour the owner (or the game's default) set is checked: a theme's own main key is the theme's, and its rings are already its own. A light
    // theme's key may be faint on its own light ground by design (its ink outline carries it).
    // Near the paper: a picked key differs from a plain key only by its face, so the line names it with words, not a ratio.
    const m = set === null ? null : t.checkMainKey(set);
    says.replaceChildren(
      ...(m
        ? ([
            [m.faint, ratioText(m.groundContrast), W.faint],
            [m.faintOnBoard, ratioText(m.boardContrast), W.faintOnBoard],
            [m.likePaper, W.likePaper, W.likePaperWhy],
          ] as const)
        : []
      )
        .filter(([on]) => on)
        .map(([, tag, why]) => h("p", { class: "adm-colour-say" }, stateTag("warn", tag), h("span", { class: "adm-colour-why" }, why))),
    );
  }

  t.onChange(draw);
  draw();
  return { el, make };
}
