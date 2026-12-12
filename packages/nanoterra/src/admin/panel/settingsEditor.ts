// The theme editor of /admin (Settings > Theme > Make my own; the design's theme-editor.html and theme-format.md sections 4 and 5). It takes the Settings
// tab's place, as the look sheet takes the Looks grid's. At the left, "Your theme": Name, Start from (one of the ten), the six colours, the fold "More
// colours" (the other six and the title font), "Copy as JSON", "Use this theme" and its "?". At the right, "Preview" and "Close", and a small admin drawn in
// the theme being made (data-theme="own", drawOwnTheme). On a phone the preview comes first (the stylesheet).
//
// Each colour is a round swatch (the browser's colour field: not a block key, on purpose) and its code in a field. The panel runs every check of
// theme-format.md section 3 at each change (checkTheme): a colour that fails gets a red tag with the ratio and one sentence on its row, and "Fix" (fixColour:
// its lightness moved until every check it is in passes). "Use this theme" stays off (aria-disabled) until nothing fails: the panel never applies a theme
// that fails. The preview draws the theme as it is, failures included; the panel around it keeps its theme until "Use this theme".

import type { AdminSummary } from "../store.js";
import { adminIcon } from "./adminIcons.js";
import type { PanelCtx } from "./context.js";
import { h } from "./dom.js";
import { usd, xno } from "./format.js";
import { COLOUR_WORDS, EDITOR_WORDS } from "./settingsWords.js";
import { themeOfChoice } from "./settingsTheme.js";
import {
  OWN_COLOURS,
  OWN_THEME_FORMAT,
  THEMES,
  TITLE_FONTS,
  baseTheme,
  checkTheme,
  drawOwnTheme,
  fixColour,
  parseColour,
  themeColours,
  type OwnColour,
  type OwnTheme,
  type ThemeFailure,
  type ThemeId,
  type TitleFont,
} from "./theme.js";
import { key, panel, selectBox, stateTag, tip } from "./ui.js";

/** The six colours of the first screen; the other six are in "More colours" (theme-format.md section 1). */
const FIRST: readonly OwnColour[] = ["ground", "words", "panel", "ink", "board", "mainKey"];
const MORE: readonly OwnColour[] = OWN_COLOURS.filter((c) => !FIRST.includes(c));

/** The surface a check stands on (its id says it): a failure shows on that row too when the owner has just changed it. */
const surfaceOf = (check: string): OwnColour | null => (/ground/.test(check) ? "ground" : /board|sign/.test(check) ? "board" : /panel|field|band|outline-on-key/.test(check) ? "panel" : null);
/** The surface a colour is checked on, in words: "No shade of this colour works on the ground." */
const SURFACE_WORDS: Partial<Record<OwnColour, string>> = { words: "ground", panelWords: "panel", boardWords: "board", ink: "panel", focus: "panel", mainKey: "board" };

const ratioText = (r: number) => `${Math.floor(r * 10) / 10}:1`;

export type ThemeEditor = {
  /** div.adm-ted */
  el: HTMLElement;
  /** Fills the editor with a theme (the owner's own, or a new one from the theme drawn now) and puts the focus on its name. */
  open(): void;
  /** The preview's numbers: the summary's money and counts (the mock's are the real data too). */
  update(s: AdminSummary): void;
};

/** The editor. `close` gives the Settings back (the editor's Close, and after "Use this theme"). */
export function themeEditor(ctx: PanelCtx, close: () => void): ThemeEditor {
  const t = ctx.theme;
  const W = EDITOR_WORDS;
  let theme: OwnTheme = baseTheme("nanoterra", W.newName);
  /** The colour the owner changed last: a surface (Ground, Panel, Board) shows the failures it caused on its own row too. */
  let changed: OwnColour | null = null;
  let failures: ThemeFailure[] = [];

  // ---- the form ----
  const name = h("input", { class: "nt-field", type: "text", maxlength: 32, autocomplete: "off", spellcheck: "false" });
  const start = h("select", {}, ...THEMES.map((x) => h("option", { value: x.id }, x.name)));
  name.addEventListener("input", () => {
    theme = { ...theme, name: name.value };
  });
  start.addEventListener("change", () => {
    theme = baseTheme(start.value as ThemeId, name.value);
    changed = null;
    draw();
  });

  type Row = { li: HTMLLIElement; pick: HTMLInputElement; code: HTMLInputElement; say: HTMLElement };
  const rows = new Map<OwnColour, Row>();
  const row = (c: OwnColour): HTMLLIElement => {
    const words = COLOUR_WORDS[c];
    const pick = h("input", { class: "adm-pick", type: "color", "aria-label": `${words.name}: pick a colour`, "data-not-bk": "colour field: a round swatch" });
    const code = h("input", { class: "nt-field", type: "text", "aria-label": `${words.name}: colour code`, spellcheck: "false", autocomplete: "off" });
    const say = h("div", { class: "adm-colour-says", role: "status", "aria-live": "polite" });
    const set = (value: string) => {
      const v = parseColour(value);
      if (!v) return false;
      theme = { ...theme, colours: { ...theme.colours, [c]: v } };
      changed = c;
      draw(c);
      return true;
    };
    pick.addEventListener("input", () => set(pick.value));
    code.addEventListener("input", () => void set(code.value));
    // A text that is not a colour goes back to the colour the theme has.
    code.addEventListener("change", () => {
      if (!set(code.value)) code.value = colourOf(c);
    });
    const li = h("li", { class: "adm-colour", "data-colour": c }, pick, h("span", { class: "adm-colour-name" }, words.name), ...(words.tip ? tip(words.name.toLowerCase(), words.tip) : []), code, say);
    rows.set(c, { li, pick, code, say });
    return li;
  };
  const font = h("select", { "aria-label": W.font }, ...(Object.keys(TITLE_FONTS) as TitleFont[]).map((f) => h("option", { value: f }, W.fonts[f])));
  font.addEventListener("change", () => {
    theme = { ...theme, titleFont: font.value as TitleFont };
    draw();
  });
  const more = h(
    "details",
    { class: "adm-more-colours" },
    h("summary", { "data-not-bk": "fold: more colours" }, `${W.more} `, stateTag("plain", String(MORE.length + 1)), adminIcon("chevron", 20, "adm-chev")),
    h("ul", { class: "adm-colours" }, ...MORE.map(row), h("li", { class: "adm-colour" }, h("span", { class: "adm-colour-name" }, W.font), selectBox(font))),
  );

  const copied = h("span", { class: "adm-sr", role: "status" });
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  const copy = key(W.copy, { variant: "s", icon: adminIcon("copy", 18), strip: "Copy the theme as JSON" });
  copy.append(copied);
  copy.addEventListener("click", async () => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(JSON.stringify(out(), null, 2));
    } catch {
      ok = false;
    }
    copied.textContent = ok ? "Copied" : "Copy failed";
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copied.textContent = ""), 1500);
  });
  const use = key(W.use, { variant: ["s", "main"], icon: adminIcon("check", 18), onclick: () => apply() });
  const sumTag = stateTag("bad", "");
  const sumWords = h("span", {});
  const sum = h("p", { class: "adm-ted-sum", role: "status", "aria-live": "polite" }, sumTag, sumWords);

  const form = panel(
    { id: "own", title: W.title },
    h("div", { class: "adm-ted-two" }, h("label", { class: "nt-label" }, W.name, name), h("label", { class: "nt-label" }, W.start, selectBox(start))),
    h("ul", { class: "adm-colours" }, ...FIRST.map(row)),
    more,
    h("div", { class: "adm-foot" }, copy, use, ...tip("your theme", W.useTip)),
    sum,
  );

  // ---- the preview: a small admin in the theme being made ----
  const sign = h("span", { class: "cd-sign" }, ctx.options.header?.name ?? "Your game");
  const title = h("p", { class: "adm-pv-title" });
  const lead = h("p", { class: "adm-pv-lead" });
  const todo = h("b", {});
  const todoSub = h("small", {});
  const fake = (words: string, cls = "bk bk--s") => h("span", { class: cls, strip: words }, words);
  const pv = h(
    "div",
    { class: "adm-ted-pv", "data-theme": "own", "aria-hidden": "true" },
    h("div", { class: "adm-pv-head" }, sign, stateTag("ok", "Live")),
    title,
    lead,
    h(
      "div",
      { class: "adm-pv-cols" },
      h("div", { class: "cd-panel adm-panel" }, h("div", { class: "nt-panel-in" }, h("span", { class: "cd-sign cd-sign--hang" }, "To do"), h("span", { class: "adm-task-main" }, todo, todoSub), h("span", { class: "nt-row" }, fake("Send them back", "bk bk--s bk--main"), fake("All sales")))),
      h(
        "div",
        { class: "cd-panel cd-panel--board adm-panel" },
        h(
          "div",
          { class: "nt-panel-in" },
          h("span", { class: "cd-sign cd-sign--hang" }, "Set once"),
          h("span", { class: "adm-set" }, h("span", { class: "adm-set-name" }, "Free play"), h("span", { class: "bk bk--switch is-on", strip: "Free play" }, h("i", {}), h("span", {}, "On"))),
          h("span", { class: "nt-row" }, stateTag("warn", "Test mode"), stateTag("bad", "Paid late"), stateTag("sun", "25¢")),
        ),
      ),
    ),
  );
  const shut = key(W.close, { variant: "s", icon: adminIcon("close", 18), strip: "Close the theme editor", onclick: () => close() });
  const side = h("div", { class: "adm-ted-side" }, h("div", { class: "adm-ted-cap" }, h("p", {}, W.preview), shut), pv);

  const el = h("div", { class: "adm-ted" }, form.el, side);

  /** The colour the theme has now (its own, or its base's). */
  const colourOf = (c: OwnColour) => themeColours(theme)[c];

  /** The theme as it is kept and copied: every colour, the name the owner gave (or "My theme"). */
  function out(): OwnTheme {
    const n = theme.name.trim().slice(0, 32) || W.newName;
    return { format: OWN_THEME_FORMAT, name: n, base: theme.base, titleFont: theme.titleFont, colours: themeColours(theme) };
  }

  /** A failure's line: the ratio's red tag, its sentence, and "Fix" (or the line that no shade works). */
  function line(f: ThemeFailure, withFix: boolean): HTMLElement {
    const fixed = withFix ? fixColour(theme, f.colour) : null;
    const words = withFix && !fixed ? W.noShade(SURFACE_WORDS[f.colour] ?? "ground") : f.line;
    const p = h("p", { class: "adm-colour-say" }, stateTag("bad", ratioText(f.ratio)), h("span", { class: "adm-colour-why" }, words));
    if (fixed)
      p.append(
        key(W.fix, {
          variant: "s",
          strip: `Fix the ${COLOUR_WORDS[f.colour].name.toLowerCase()} colour`,
          aria: `Fix ${COLOUR_WORDS[f.colour].name}`,
          onclick: () => {
            theme = { ...theme, colours: { ...theme.colours, [f.colour]: fixed } };
            changed = f.colour;
            draw();
            rows.get(f.colour)?.code.focus();
          },
        }),
      );
    return p;
  }

  /** Draws the fields (but the one being typed in), every row's failure line, the count, "Use this theme" and the preview. */
  function draw(typing?: OwnColour) {
    const colours = themeColours(theme);
    failures = checkTheme(theme);
    for (const [c, r] of rows) {
      r.pick.value = colours[c];
      if (c !== typing || r.code.ownerDocument.activeElement !== r.code) r.code.value = colours[c];
      const own = failures.find((f) => f.colour === c);
      const onSurface = changed === c ? failures.find((f) => f.colour !== c && surfaceOf(f.check) === c) : undefined;
      r.say.replaceChildren(...(own ? [line(own, true)] : []), ...(onSurface ? [line(onSurface, false)] : []));
    }
    start.value = theme.base;
    font.value = theme.titleFont;
    if (name.ownerDocument.activeElement !== name) name.value = theme.name;
    const names = [...new Set(failures.map((f) => f.colour))];
    sum.hidden = names.length === 0;
    sumTag.textContent = W.toFix(names.length);
    sumWords.textContent = names.length ? W.fixFirst(names.map((c) => COLOUR_WORDS[c].name)) : "";
    // A colour to fix inside "More colours": the fold opens, so its line is seen.
    if (names.some((c) => MORE.includes(c))) more.open = true;
    use.setAttribute("aria-disabled", names.length ? "true" : "false");
    drawOwnTheme(pv, theme);
  }

  function apply() {
    if (failures.length) {
      // Nothing is used while a check fails: the focus goes to the first line to fix.
      const first = rows.get(failures[0].colour);
      (first?.say.querySelector("button") ?? first?.code)?.focus();
      return;
    }
    const kept = out();
    t.setOwn(kept);
    t.set("own");
    close();
  }

  return {
    el,
    open() {
      const own = t.own();
      if (own) theme = { ...own, colours: themeColours(own) };
      else {
        // A new theme starts from the theme drawn now: one of the ten, or the game's (its twelve colours over its base).
        const now = themeOfChoice(t);
        theme = typeof now === "string" ? baseTheme(now, W.newName) : { format: OWN_THEME_FORMAT, name: W.newName, base: now.base, titleFont: now.titleFont, colours: themeColours(now) };
      }
      changed = null;
      more.open = false;
      name.value = theme.name;
      draw();
      name.focus({ preventScroll: true });
    },
    update(s) {
      const players = s.players.length;
      title.textContent = `${xno(s.totals.paid.xno)} XNO earned`;
      lead.textContent = `≈ ${usd(s.totals.paid.usd)} · ${s.totals.paid.count} ${s.totals.paid.count === 1 ? "sale" : "sales"} · ${players} ${players === 1 ? "player" : "players"}`;
      const n = s.totals.sendBack.count;
      todo.textContent = `${n} ${n === 1 ? "payment" : "payments"} to send back`;
      todoSub.textContent = `${xno(s.totals.sendBack.xno)} XNO ≈ ${usd(s.totals.sendBack.usd)}`;
    },
  };
}
