// The admin's shared pieces, each the markup of the design's mocks (nano133-notes/kit-admin-facelift/final/*.html, made by build/pages.mjs), so the panel's
// stylesheet (final.css's rules) applies to them unchanged: the block key, a panel with its hanging sign, the round "?" tip, a fold that closes to a state
// tag, a row that folds open, a copy box, a state tag, filter keys with counts, the sort control (decision D5), a confirm step, the block switch, the
// danger key, and a look's or a round's picture (Home's Best sellers, the look tiles and sheet, the gate's crowd).
//
// Plain DOM, no innerHTML: every word is set as text. No style attribute: a look's colour or a strip is set through the CSSOM (style.setProperty), which a
// strict CSP (style-src 'self') allows. The admin panel loads this file; the other panels of the kit do not (keep it out of a sign-in sheet or the shop:
// the block keys and the strip's hash are about 0.65 kB gzipped that they would carry).

import { applyStrip } from "../../keys/strip.js";
import { COLOR_PATTERN, isOutfit, wearOf, type Hat, type Look } from "../../looks/look.js";
import type { PlayUse } from "../../looks/play.js";
import { adminIcon, type AdminIconName } from "./adminIcons.js";
import { h, paintStrips } from "./dom.js";
import { padXno } from "./format.js";

// The admin draws block keys: every `strip` prop of h() (./dom.ts) is painted from here on.
paintStrips(applyStrip);

type Attrs = Parameters<typeof h>[1];
type Child = Node | string | null | undefined | false;
const kids = (c: Child | readonly Child[]): Child[] => (Array.isArray(c) ? [...(c as readonly Child[])] : [c as Child]);

// ---- The block key -------------------------------------------------------------------------------------------------------------

/** The faces and sizes of a block key (block-key.css): `s` 44 px, `big` 68 px, `icon` 44 x 44 with no words, `tile` a picture over a word, `switch` On/Off
 *  with a square knob, `main` the sun, `danger` the face of a key that cannot be undone (the danger key is a main key with the danger face). */
export type KeyVariant = "s" | "main" | "big" | "icon" | "tile" | "switch" | "danger";

const VARIANT_CLASS: Record<KeyVariant, string> = { s: "bk--s", main: "bk--main", big: "bk--big", icon: "bk--icon", tile: "bk--tile", switch: "bk--switch", danger: "bk--main nt-key--danger" };

export type KeyOptions = {
  /** One variant or several: "s", ["s", "main"], "icon", ["s", "danger"]. None: the 52 px key. */
  variant?: KeyVariant | readonly KeyVariant[];
  /** A picture before the words (an icon of ./adminIcons.ts). An icon key ("icon") shows only it. */
  icon?: Element | null;
  /** The words on the key, when they are not the label ("Game" on a phone, a count). null: no words (the label then names the key for a screen reader). */
  words?: Child | readonly Child[];
  /** The strip's name. Default: the label. A key whose words change keeps one name ("Copy the amount", not the amount). */
  strip?: string;
  /** More classes: layout hooks only (a surface never sets a key's border, radius, background or shadow). */
  class?: string;
  /** A link that looks like a key: an <a> with this address. */
  href?: string;
  onclick?: (e: MouseEvent) => void;
  /** aria-pressed: a toggle or a filter (the pressed key takes the sun). */
  pressed?: boolean;
  disabled?: boolean;
  /** The label read by a screen reader when it is not the words (always set for an icon key). */
  aria?: string;
  title?: string;
  /** Other attributes (an id, a role, aria-controls, data-*). */
  attrs?: Attrs;
};

/**
 * A block key. `label` is what it says: its words (unless `words` gives others), its strip's name (unless `strip` does), and its aria-label when it shows no
 * words. A <button type="button"> by default; with `href`, an <a>.
 */
export function key(label: string, opts: KeyOptions & { href: string }): HTMLAnchorElement;
export function key(label: string, opts?: KeyOptions): HTMLButtonElement;
export function key(label: string, opts: KeyOptions = {}): HTMLButtonElement | HTMLAnchorElement {
  const variants = opts.variant === undefined ? [] : typeof opts.variant === "string" ? [opts.variant] : opts.variant;
  const iconOnly = variants.includes("icon") || opts.words === null;
  const cls = ["bk", ...variants.map((v) => VARIANT_CLASS[v]), opts.class].filter(Boolean).join(" ");
  const words: Child[] = iconOnly ? [] : opts.words === undefined ? [label] : kids(opts.words as Child | readonly Child[]);
  const attrs: Attrs = { class: cls, strip: opts.strip ?? label, title: opts.title, ...opts.attrs };
  if (iconOnly || opts.aria) attrs["aria-label"] = opts.aria ?? label;
  if (opts.pressed !== undefined) attrs["aria-pressed"] = opts.pressed ? "true" : "false";
  if (opts.onclick) attrs.onclick = opts.onclick as (e: Event) => void;
  if (opts.href !== undefined) return h("a", { ...attrs, href: opts.href }, opts.icon ?? null, ...words);
  const el = h("button", { type: "button", ...attrs }, opts.icon ?? null, ...words);
  if (opts.disabled) el.disabled = true;
  return el;
}

let seq = 0;
/** An id no other element of the page has: "n133-<what>-<n>" (a tip's note, a confirm step's question). */
export const uid = (what: string): string => `n133-${what}-${++seq}`;

// ---- Panels --------------------------------------------------------------------------------------------------------------------

export type PanelOptions = {
  /** The panel's name in ids: its sign is #n133-h-<id>. */
  id: string;
  /** The words on its sign. */
  title: string;
  /** The green chalk board (the "Set once" panel), not paper. */
  board?: boolean;
  /** The sign hangs over the panel's top edge (default) or sits in it. */
  hang?: boolean;
  /** The sign's element: h2 (default), h1 (the gate) or h3. */
  heading?: "h1" | "h2" | "h3";
  /** More classes: the place on the page ("adm-todo", "adm-sendback"). */
  class?: string;
};
export type Panel = { el: HTMLElement; body: HTMLElement; sign: HTMLElement };

/**
 * A paper panel (or the board) with its title on a sign: `section.cd-panel.adm-panel > div.nt-panel-in > h2.cd-sign.cd-sign--hang`, then `children`.
 * `body` is the inside, to fill again later (its first child is the sign).
 */
export function panel(o: PanelOptions, ...children: Child[]): Panel {
  const id = `n133-h-${o.id}`;
  const sign = h(o.heading ?? "h2", { class: o.hang === false ? "cd-sign" : "cd-sign cd-sign--hang", id }, o.title);
  const body = h("div", { class: "nt-panel-in" }, sign, ...children);
  const el = h("section", { class: ["cd-panel", o.board ? "cd-panel--board" : "", "adm-panel", o.class ?? ""].filter(Boolean).join(" "), "aria-labelledby": id }, body);
  return { el, body, sign };
}

// ---- The "?" tip ---------------------------------------------------------------------------------------------------------------

/**
 * The round "?" key (a round cel key, not a block key, on purpose) and its short note. The key says aria-expanded and names the note with aria-controls;
 * a press (a tap too) opens or closes it, Escape closes it, and so does a press anywhere else. The stylesheet shows the note while the key says
 * aria-expanded="true" (and while the keyboard's focus is on it), so the note must come AFTER the key, under the same parent: place the two side by side,
 * `h("div", { class: "adm-set" }, name, ...tip("maintenance", "On closes the game…"), control)`. The note is not `hidden`: [hidden] would beat the focus rule.
 */
export function tip(about: string, words: Child | readonly Child[]): [HTMLButtonElement, HTMLParagraphElement] {
  const id = uid("tip");
  const note = h("p", { class: "adm-tip", id }, ...kids(words));
  const q = h("button", { type: "button", class: "adm-q", "aria-expanded": "false", "aria-controls": id, "aria-label": `About ${about}`, "data-not-bk": "tip: a round cel key" }, h("span", { "aria-hidden": "true" }, "?"));
  const outside = (e: Event) => {
    if (e.target instanceof Node && (q.contains(e.target) || note.contains(e.target))) return;
    set(false);
  };
  function set(open: boolean) {
    q.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) document.addEventListener("pointerdown", outside, true);
    else document.removeEventListener("pointerdown", outside, true);
  }
  q.addEventListener("click", () => set(q.getAttribute("aria-expanded") !== "true"));
  const esc = (e: Event) => {
    if ((e as KeyboardEvent).key !== "Escape" || q.getAttribute("aria-expanded") !== "true") return;
    e.preventDefault();
    set(false);
    q.focus();
  };
  q.addEventListener("keydown", esc);
  note.addEventListener("keydown", esc);
  return [q, note];
}

// ---- Folds ---------------------------------------------------------------------------------------------------------------------

/** The folds' chevron (it turns when the fold opens). */
export const chevron = (): SVGSVGElement => adminIcon("chevron", 20, "adm-chev");

export type FoldOptions = {
  /** Its title's id is #n133-f-<id>. */
  id: string;
  title: string;
  /** The state tag the closed fold shows ("Set here", "Confirmed Nov 20", "2"). */
  tag?: Node | null;
  open?: boolean;
  class?: string;
};
export type Fold = { el: HTMLDetailsElement; summary: HTMLElement; body: HTMLElement; setTag(tag: Node | null): void };

/** A fold of the board ("Set once"): `details.adm-fold > summary > h3 + tag + chevron`, then `div.adm-fold-body` with `children`. */
export function fold(o: FoldOptions, ...children: Child[]): Fold {
  let tag: Node | null = o.tag ?? null;
  const chev = chevron();
  const summary = h("summary", { "data-not-bk": "fold: a board fold" }, h("h3", { id: `n133-f-${o.id}` }, o.title), tag, chev);
  const body = h("div", { class: "adm-fold-body" }, ...children);
  const el = h("details", { class: ["adm-fold", o.class ?? ""].filter(Boolean).join(" ") }, summary, body);
  el.open = o.open === true;
  return {
    el,
    summary,
    body,
    setTag(next) {
      if (tag) tag.parentNode?.removeChild(tag);
      tag = next;
      if (next) summary.insertBefore(next, chev);
    },
  };
}

/**
 * A row of a list that folds open (a sale, a payment with no sale): `details.adm-fold-row > summary > cells + chevron`, then `div.adm-more` with the
 * details. `three`: a row of two cells (the payment's amount and its sender), laid out in three columns.
 */
export function rowFold(o: { cells: readonly Child[]; more: readonly Child[]; open?: boolean; three?: boolean }): HTMLDetailsElement {
  const el = h("details", { class: o.three ? "adm-fold-row adm-fold-row--3" : "adm-fold-row" }, h("summary", { "data-not-bk": "row fold: the row opens its details" }, ...o.cells, chevron()), h("div", { class: "adm-more" }, ...o.more));
  el.open = o.open === true;
  return el;
}

/**
 * A cell of a folding row: its main words and a quiet line under them. `kind` "who" (an address: its quiet line is monospace, `small.nt-mono`) or "amt" (an
 * amount at the right: its main words are the exact face, `b.adm-exact`), as the mocks' sale and payment rows.
 */
export const cell = (main: Child, sub?: Child, kind?: "who" | "amt"): HTMLElement =>
  h(
    "span",
    { class: kind ? `adm-cell adm-cell--${kind}` : "adm-cell" },
    main === null || main === undefined || main === false ? null : h("b", kind === "amt" ? { class: "adm-exact" } : {}, main),
    sub === null || sub === undefined || sub === false ? null : h("small", kind === "who" ? { class: "nt-mono" } : {}, sub),
  );

// ---- Rows ----------------------------------------------------------------------------------------------------------------------

/**
 * A row of a list (`li.adm-row`, 56 px, a 2 px line between rows): an optional picture, the main words and a quiet line, then at the right an amount and
 * its quiet line, then keys. `mono`: the main words are an address. `sub` as a list is several short facts on one line ("United States (US) · Chrome on
 * macOS": `small.adm-and`, the dot drawn by the stylesheet). Put rows in `ul.adm-list`.
 */
export function listRow(o: { pic?: Node | null; main: Child | readonly Child[]; sub?: Child | readonly Child[]; mono?: boolean; end?: Child; endSub?: Child; keys?: readonly Child[] }): HTMLLIElement {
  const facts = Array.isArray(o.sub);
  const sub = o.sub === undefined ? [] : kids(o.sub).filter((c) => c !== null && c !== undefined && c !== false);
  const line = !sub.length ? null : facts ? h("small", { class: "adm-and" }, ...sub.map((c) => (typeof c === "string" ? h("span", {}, c) : c))) : h("small", {}, ...sub);
  return h(
    "li",
    { class: "adm-row" },
    o.pic ?? null,
    h("span", { class: "adm-row-main" }, h("b", o.mono ? { class: "nt-mono" } : {}, ...kids(o.main)), line),
    o.end === undefined || o.end === null ? null : h("span", { class: "adm-row-end" }, h("b", { class: "adm-exact" }, o.end), o.endSub === undefined || o.endSub === null ? null : h("small", {}, o.endSub)),
    ...(o.keys ?? []),
  );
}

// ---- Copy boxes ----------------------------------------------------------------------------------------------------------------

/**
 * The admin's copy key (the mocks' `bk bk--icon` with the copy icon): `label` for a screen reader and as its tooltip ("Copy the amount: 0.2414 XNO"),
 * `strip` the strip's fixed name ("Copy the amount"; default the label). A press puts `value` on the clipboard exactly as given (never a rounded or
 * shortened text); for a moment the key shows a tick and says data-copied, and a hidden line says "Copied" (or "Copy failed"). The class `copy-key` stays.
 */
export function copyIconKey(value: string, label: string, strip?: string): HTMLButtonElement {
  const said = h("span", { class: "adm-sr", role: "status" });
  const picture = adminIcon("copy", 18);
  const button = key(label, { variant: "icon", class: "copy-key", icon: picture, strip, title: label });
  button.append(said);
  let timer: ReturnType<typeof setTimeout> | undefined;
  button.addEventListener("click", async () => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      ok = false;
    }
    said.textContent = ok ? "Copied" : "Copy failed";
    button.toggleAttribute("data-copied", ok);
    if (ok) button.replaceChildren(adminIcon("check", 18), said);
    clearTimeout(timer);
    timer = setTimeout(() => {
      said.textContent = "";
      button.removeAttribute("data-copied");
      button.replaceChildren(picture, said);
    }, 1500);
  });
  return button;
}

export type CopyBoxOptions =
  /** An exact XNO amount ("0.2414"): shown as "0.2414 XNO" in monospace with "≈ $<usd>", copied as "0.2414". Fewer than 4 decimals are padded on
   *  screen ("0.5" shows "0.5000 XNO", decision D4) and copied as given. */
  | { kind: "amount"; value: string; usd?: string; label?: string }
  /** A full address (or a block's hash): shown whole in monospace, copied whole. `label` names it ("Copy the address it came from"); the strip stays
   *  "Copy the address" unless `strip` says another ("Copy the block"). */
  | { kind: "address"; value: string; label?: string; strip?: string };

/**
 * An exact value in a cel box with its own Copy key (`div.adm-copy`): the value is never rounded or shortened, and the key copies exactly `value`. The
 * key's label names what it copies: "Copy the amount: 0.2414 XNO" (default for an amount), "Copy the address" (default for an address).
 */
export function copyBox(o: CopyBoxOptions): HTMLElement {
  if (o.kind === "amount") {
    const shown = `${padXno(o.value)} XNO`;
    return h(
      "div",
      { class: "adm-copy adm-copy--amt" },
      h("span", { class: "adm-exact" }, shown),
      o.usd === undefined ? null : h("span", { class: "adm-usd" }, `≈ $${o.usd}`),
      copyIconKey(o.value, o.label ?? `Copy the amount: ${shown}`, "Copy the amount"),
    );
  }
  return h("div", { class: "adm-copy adm-copy--to" }, h("span", { class: "nt-mono" }, o.value), copyIconKey(o.value, o.label ?? "Copy the address", o.strip ?? "Copy the address"));
}

// ---- Tags and keys -------------------------------------------------------------------------------------------------------------

/** A state's colour: ok (green: Live, Done, Set here), warn (amber: Test mode, Not used in time), bad (red: Paid late, Maintenance), info (blue), plain
 *  (the paper shade: Advised, Free, Not on sale), sun (a price tag). */
export type TagKind = "ok" | "warn" | "bad" | "info" | "plain" | "sun";

/** A block tag: a fact, not a control (it has no strip). */
export const stateTag = (kind: TagKind, words: Child, cls?: string): HTMLElement => h("span", { class: ["bk-tag", kind === "plain" ? "" : `nt-tag--${kind}`, cls ?? ""].filter(Boolean).join(" ") }, words);

/** The danger key: a key that ends something or cannot be undone ("Close the game", "Sign out everywhere", a passkey's "Remove"). It asks first: put it
 *  in a confirmStep, second, after the safe answer. */
export const dangerKey = (label: string, opts: Omit<KeyOptions, "variant"> = {}): HTMLButtonElement => key(label, { ...opts, variant: ["s", "danger"] });

export type SwitchKey = { el: HTMLButtonElement; set(on: boolean): void; readonly on: boolean };

/**
 * The block switch (`button.bk.bk--switch[role=switch]`: the knob first, then the word On or Off). A press calls `onPress` with the state it asks for; the
 * switch changes only when the caller says `set` (after the server saved it). `label` names it for a screen reader (or `labelledBy`, an element's id) and
 * gives its strip.
 */
export function switchKey(label: string, on: boolean, onPress?: (next: boolean) => void, opts: { strip?: string; labelledBy?: string; describedBy?: string } = {}): SwitchKey {
  let state = on;
  const word = h("span", {}, "");
  const el = h(
    "button",
    {
      type: "button",
      class: "bk bk--switch",
      role: "switch",
      "aria-checked": "false",
      "aria-label": opts.labelledBy ? undefined : label,
      "aria-labelledby": opts.labelledBy,
      "aria-describedby": opts.describedBy,
      strip: opts.strip ?? label,
    },
    h("i", { "aria-hidden": "true" }),
    word,
  );
  const draw = () => {
    el.setAttribute("aria-checked", state ? "true" : "false");
    word.textContent = state ? "On" : "Off";
  };
  el.addEventListener("click", () => onPress?.(!state));
  draw();
  return {
    el,
    set(next) {
      state = next;
      draw();
    },
    get on() {
      return state;
    },
  };
}

// ---- Filters, search and sort --------------------------------------------------------------------------------------------------

export type FilterKey<T extends string> = { id: T; words: string; count?: number };
export type FilterKeys<T extends string> = { el: HTMLElement; value(): T; set(id: T): void; setCounts(counts: Partial<Record<T, number>>): void };

/**
 * Filter keys with counts ("Paid 31", "Waiting 3"): `div.adm-filters[role=group]` of `bk bk--s` keys, the one shown pressed (aria-pressed). A press on
 * another calls `onChange`. The strip is the word alone, so it stays when the count changes. On a phone the row scrolls sideways (the stylesheet): the
 * pressed key is brought into view.
 */
export function filterKeys<T extends string>(o: { label: string; keys: readonly FilterKey<T>[]; value: T; onChange(id: T): void }): FilterKeys<T> {
  let value = o.value;
  const counts = new Map<T, number | undefined>(o.keys.map((k) => [k.id, k.count]));
  const buttons = new Map<T, HTMLButtonElement>();
  const el = h("div", { class: "adm-filters", role: "group", "aria-label": o.label });
  for (const k of o.keys) {
    const b = key(k.words, {
      variant: "s",
      strip: k.words,
      attrs: { "data-filter": k.id },
      onclick: () => {
        if (value === k.id) return;
        set(k.id);
        b.scrollIntoView?.({ block: "nearest", inline: "nearest" });
        o.onChange(k.id);
      },
    });
    buttons.set(k.id, b);
    el.append(b);
  }
  function draw() {
    for (const k of o.keys) {
      const b = buttons.get(k.id)!;
      const n = counts.get(k.id);
      b.textContent = n === undefined ? k.words : `${k.words} ${n.toLocaleString("en-US")}`;
      b.setAttribute("aria-pressed", k.id === value ? "true" : "false");
    }
  }
  function set(id: T) {
    value = id;
    draw();
  }
  draw();
  return {
    el,
    value: () => value,
    set,
    setCounts(next) {
      for (const [id, n] of Object.entries(next) as [T, number | undefined][]) counts.set(id, n);
      draw();
    },
  };
}

/** A search field (`label.adm-search`): a hidden label ("Find a sale"), the search icon, and the cel field with its hint. `onInput` hears every change. */
export function searchField(o: { label: string; placeholder: string; onInput(query: string): void }): { el: HTMLLabelElement; input: HTMLInputElement } {
  const input = h("input", { class: "nt-field", type: "search", placeholder: o.placeholder, autocomplete: "off", spellcheck: "false" });
  input.addEventListener("input", () => o.onInput(input.value));
  return { el: h("label", { class: "adm-search" }, h("span", { class: "adm-sr" }, o.label), adminIcon("search", 20), input), input };
}

/** A select in the cel field with its ink chevron (`span.adm-select`): the kit's arrow picture is not allowed under img-src 'self', the inline SVG is. */
export const selectBox = (select: HTMLSelectElement): HTMLElement => {
  select.classList.add("nt-field");
  return h("span", { class: "adm-select" }, select, adminIcon("chevron", 18));
};

export type SortDir = "asc" | "desc";
export type SortField<F extends string> = { id: F; words: string; /** The direction it starts in when picked (a name: asc; money: desc). */ dir?: SortDir };
export type SortControl<F extends string> = { el: HTMLElement; field(): F; dir(): SortDir; set(field: F, dir: SortDir): void };

/**
 * The sort control (decision D5): the word "Sort", a select of the fields (its label for a screen reader: "Sort the looks"), and a direction key, a block
 * icon key with an arrow. The key is not pressed while the order is ascending (the arrow points up) and pressed while it is descending (the stylesheet
 * turns the arrow down); its label says the order now, "Sort ascending" or "Sort descending". A new field starts in its own direction. Each change calls
 * `onChange(field, dir)`. The holder is a div, not a label: a key inside a label would press with it.
 */
export function sortControl<F extends string>(o: { label: string; fields: readonly SortField<F>[]; field: F; dir: SortDir; onChange(field: F, dir: SortDir): void }): SortControl<F> {
  let field = o.field;
  let dir = o.dir;
  const select = h("select", { "aria-label": o.label }, ...o.fields.map((f) => h("option", { value: f.id }, f.words)));
  const way = key("Sort order", { variant: ["s", "icon"], class: "adm-sort-dir", strip: "Sort order", icon: adminIcon("sortAsc", 20) });
  const el = h("div", { class: "adm-sort" }, h("span", {}, "Sort"), selectBox(select), way);
  function draw() {
    const words = dir === "asc" ? "Sort ascending" : "Sort descending";
    select.value = field;
    way.setAttribute("aria-pressed", dir === "desc" ? "true" : "false");
    way.setAttribute("aria-label", words);
    way.title = words;
  }
  select.addEventListener("change", () => {
    field = select.value as F;
    dir = o.fields.find((f) => f.id === field)?.dir ?? dir;
    draw();
    o.onChange(field, dir);
  });
  way.addEventListener("click", () => {
    dir = dir === "asc" ? "desc" : "asc";
    draw();
    o.onChange(field, dir);
  });
  draw();
  return {
    el,
    field: () => field,
    dir: () => dir,
    set(f, d) {
      field = f;
      dir = d;
      draw();
    },
  };
}

const AMOUNT = /^(\d+)(?:\.(\d+))?$/;

/** Two amounts as decimal text ("0.25", "0.5", "9.7252"), by their value: the whole parts as BigInt, then the decimals padded to one length. Exact for 30 decimals. */
function compareAmounts(a: RegExpExecArray, b: RegExpExecArray): number {
  const whole = BigInt(a[1]) - BigInt(b[1]);
  if (whole) return whole < 0n ? -1 : 1;
  const x = a[2] ?? "";
  const y = b[2] ?? "";
  const n = Math.max(x.length, y.length);
  const fx = x.padEnd(n, "0");
  const fy = y.padEnd(n, "0");
  return fx < fy ? -1 : fx > fy ? 1 : 0;
}

/**
 * The rows in the order of `keyOf`, ascending or descending: a number; an amount as decimal text (the summary's `xno` and `usd`, "0.25" before "0.5", by its
 * value, exactly); or words compared as a person reads them ("Look 2" before "Look 10", upper or lower case alike). Stable: rows with the same key keep their
 * order (in both directions). A row with no key (null) goes last in both directions. Pure.
 */
export function sortRows<T>(rows: readonly T[], keyOf: (row: T) => string | number | null | undefined, dir: SortDir): T[] {
  const sign = dir === "asc" ? 1 : -1;
  return rows
    .map((row, i) => ({ row, i, k: keyOf(row) }))
    .sort((a, b) => {
      const an = a.k === null || a.k === undefined;
      const bn = b.k === null || b.k === undefined;
      if (an || bn) return an === bn ? a.i - b.i : an ? 1 : -1;
      let c: number;
      if (typeof a.k === "number" && typeof b.k === "number") c = a.k - b.k;
      else {
        const x = AMOUNT.exec(String(a.k).trim());
        const y = AMOUNT.exec(String(b.k).trim());
        c = x && y ? compareAmounts(x, y) : String(a.k).localeCompare(String(b.k), "en", { numeric: true, sensitivity: "base" });
      }
      return c ? sign * c : a.i - b.i;
    })
    .map((x) => x.row);
}

// ---- A look's picture and a round's ---------------------------------------------------------------------------------------------

const SVG = "http://www.w3.org/2000/svg";
type Shape = readonly [tag: "path" | "rect" | "circle", attrs: Readonly<Record<string, string | number>>];

// The mocks' flat look (build/pages.mjs BODY, HATS, WINGS, SCARF, ITEMS) in a 64 x 64 box. The stylesheet paints each part by its class (30-base): p-body in
// --look-body, p-hat and p-wing in --look-hat, p-skin, p-eye and p-item in the theme's colours, every part with the ink outline.
const BODY: readonly Shape[] = [
  ["rect", { class: "p-body", x: 18, y: 31, width: 28, height: 25, rx: 12 }],
  ["circle", { class: "p-skin", cx: 32, cy: 24, r: 10 }],
  ["circle", { class: "p-eye", cx: 28.3, cy: 24.5, r: 1.7 }],
  ["circle", { class: "p-eye", cx: 35.7, cy: 24.5, r: 1.7 }],
];
const HATS: Readonly<Record<Hat, readonly Shape[]>> = {
  cap: [["path", { class: "p-hat", d: "M22.5 22a9.5 9.5 0 0 1 19 0z" }], ["path", { class: "p-hat", d: "M39 22h8v2.5h-8z" }]],
  crown: [["path", { class: "p-hat", d: "M23.5 20 25 9.5l4 5 3-6.5 3 6.5 4-5 1.5 10.5z" }]],
  tophat: [["path", { class: "p-hat", d: "M25 5.5h14v13H25z" }], ["path", { class: "p-hat", d: "M20.5 18.5h23v3.5h-23z" }]],
  beanie: [["path", { class: "p-hat", d: "M22.5 22.5a9.5 10 0 0 1 19 0z" }], ["circle", { class: "p-hat", cx: 32, cy: 10.5, r: 3 }]],
};
const WINGS: readonly Shape[] = [["path", { class: "p-wing", d: "M19 37 5 28l3 16 11 3z" }], ["path", { class: "p-wing", d: "M45 37l14-9-3 16-11 3z" }]];
const SCARF: readonly Shape[] = [["path", { class: "p-hat", d: "M20.5 32.5h23v5h-23z" }], ["path", { class: "p-hat", d: "M36.5 36h5v9h-5z" }]];
/** An item of another wear slot (a charm, a tool): the mocks' three, picked by a word of its id or slot; any other item is a plain tag. */
const ITEMS: Readonly<Record<"spade" | "clover" | "star" | "tag", readonly Shape[]>> = {
  spade: [["path", { class: "p-item", d: "M30 8h4v26h-4z" }], ["path", { class: "p-item", d: "M24 34h16l-2 14q-6 5-12 0z" }], ["path", { class: "p-item", d: "M27 4h10v5H27z" }]],
  clover: [["circle", { class: "p-item", cx: 32, cy: 19, r: 8 }], ["circle", { class: "p-item", cx: 21, cy: 30, r: 8 }], ["circle", { class: "p-item", cx: 43, cy: 30, r: 8 }], ["path", { class: "p-item", d: "M32 32v20" }]],
  star: [["path", { class: "p-item", d: "m32 9 6.5 13.5 14.5 2-10.5 10 2.5 14.5L32 42l-13 7 2.5-14.5L11 24.5l14.5-2z" }]],
  tag: [["path", { class: "p-item", d: "M10 18h26l18 14-18 14H10z" }], ["circle", { class: "p-eye", cx: 19, cy: 32, r: 3 }]],
};
const itemOf = (l: Look): keyof typeof ITEMS => (["spade", "clover", "star"] as const).find((w) => l.id.includes(w) || wearOf(l).includes(w)) ?? "tag";

function picture(shapes: readonly Shape[]): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  for (const [tag, attrs] of shapes) {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    svg.append(el);
  }
  return svg;
}
/** A look's colour from looks.json, or null: only "#rrggbb" reaches the CSSOM (checkLooks keeps that rule; a look the game did not check may not). */
const colourOf = (v: unknown): string | null => (typeof v === "string" && COLOR_PATTERN.test(v) ? v : null);

/**
 * A look's picture, the mocks' `span.adm-pic[.is-item][.adm-pic--l] > svg[viewBox="0 0 64 64"][aria-hidden]`: an outfit drawn as the game draws it (its body
 * in its colour, its hat; the slots "wings" and "scarf" when it has them), an item of another wear slot as its thing (a spade, a clover, a star, else a tag),
 * on a flat field tinted with the look's colour. The two colours are --look-body (the body) and --look-hat (the hat, the wings and the scarf: the hat's
 * colour, else the first colour among the look's slots), set with style.setProperty: a style attribute is refused by the games' CSP. The picture is hidden
 * from a screen reader: the tile or the row names the look. null (a look that left looks.json): a plain tag. `large`: the sheet's 104 px picture
 * (`adm-pic--l`). `draw`: the game's own picture (the mount option `lookPicture`) in the same box, in place of the flat one.
 */
export function lookPic(look: Look | null, o: { large?: boolean; draw?: (look: Look) => Element } = {}): HTMLElement {
  const outfit = look !== null && isOutfit(look);
  const el = h("span", { class: ["adm-pic", outfit ? "" : "is-item", o.large ? "adm-pic--l" : ""].filter(Boolean).join(" ") });
  if (look && outfit) {
    const slots = look.slots ?? {};
    const body = colourOf(look.change.body);
    const second = (look.change.hat ? colourOf(look.change.hatColor) : null) ?? Object.values(slots).map(colourOf).find((c) => c !== null) ?? null;
    if (body) el.style.setProperty("--look-body", body);
    if (second) el.style.setProperty("--look-hat", second);
  }
  if (look && o.draw) el.append(o.draw(look));
  else if (!look) el.append(picture(ITEMS.tag));
  else if (!outfit) el.append(picture(ITEMS[itemOf(look)]));
  else {
    const slots = look.slots ?? {};
    const hat = look.change.hat;
    el.append(picture([...(slots.wings !== undefined ? WINGS : []), ...BODY, ...(slots.scarf !== undefined ? SCARF : []), ...(hat && HATS[hat] ? HATS[hat] : [])]));
  }
  return el;
}

/** The icon of each use of a round (plays.json's `use`): Extra round, Bonus level, Extra life. A continue is a life's kind ("Sell lives and continues"). */
export const ROUND_ICONS: Readonly<Record<PlayUse, AdminIconName>> = { round: "round", level: "level", life: "life", continue: "life" };

/** A round's picture, the mocks' `span.adm-pic.is-item` with its use's icon (26 px): a round has no colours of its own. */
export const roundPic = (play: { use: PlayUse }): HTMLElement => h("span", { class: "adm-pic is-item" }, adminIcon(ROUND_ICONS[play.use] ?? "round", 26));

// ---- The confirm step ----------------------------------------------------------------------------------------------------------

export type ConfirmOptions = {
  /** Its id is #n133-<id>; the question's is #n133-<id>-q. */
  id: string;
  /** "Close Hive Run to players?" */
  question: string;
  /** One line: what happens ("Players see “Back soon” until you turn this off."). */
  line?: string;
  /** The safe answer, first and focused ("Keep it open"). */
  safe: string;
  /** The danger answer, second ("Close the game"). */
  danger: string;
  dangerIcon?: Element;
  /** The key that opened the step: it says aria-expanded and aria-controls, and gets the focus back. */
  trigger?: HTMLElement;
  onDanger(): void | Promise<unknown>;
  onSafe?(): void;
};
export type ConfirmStep = { el: HTMLElement; open(): void; close(): void; readonly isOpen: boolean };

/**
 * A key that destroys something or cannot be undone asks first (README section 1, rule 7): the question, one line, the safe answer first and focused, the
 * danger key second. Escape is the safe answer. Hidden until `open()`; place `el` under the row of its trigger.
 */
export function confirmStep(o: ConfirmOptions): ConfirmStep {
  const id = `n133-${o.id}`;
  const safe = key(o.safe, { variant: "s" });
  const danger = dangerKey(o.danger, { icon: o.dangerIcon ?? null });
  const el = h("div", { class: "adm-confirm", id, role: "group", "aria-labelledby": `${id}-q` }, h("h3", { id: `${id}-q` }, o.question), o.line ? h("p", {}, o.line) : null, h("div", { class: "nt-row" }, safe, danger));
  el.hidden = true;
  const back = () => {
    if (o.trigger?.isConnected) o.trigger.focus();
  };
  function close() {
    el.hidden = true;
    o.trigger?.setAttribute("aria-expanded", "false");
  }
  safe.addEventListener("click", () => {
    close();
    o.onSafe?.();
    back();
  });
  danger.addEventListener("click", async () => {
    safe.disabled = true;
    danger.disabled = true;
    try {
      await o.onDanger();
    } finally {
      safe.disabled = false;
      danger.disabled = false;
      close();
      back();
    }
  });
  el.addEventListener("keydown", (e) => {
    if ((e as KeyboardEvent).key !== "Escape" || el.hidden) return;
    e.preventDefault();
    safe.click();
  });
  return {
    el,
    open() {
      el.hidden = false;
      o.trigger?.setAttribute("aria-expanded", "true");
      o.trigger?.setAttribute("aria-controls", id);
      safe.focus();
    },
    close,
    get isOpen() {
      return !el.hidden;
    },
  };
}
