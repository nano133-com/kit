// The looks sheet's try-on (`mountShop`'s `tryOn`, since 0.18.0; a chunk of its own: the sheet loads it with import() only when the game gives `tryOn`; Wes, 2026-11-16: "when I'm trying on an item before I buy it, there's a way to
// see my character model up close with that item ... It should be larger and inspectable"). Plain DOM, no Three.js: the stage's canvas is the
// viewer's (./../viewer, loaded by the game's `tryOn` when the sheet opens). This file holds what is tried on, the stage's box and its name for
// a screen reader, Up close, and the tray (each tried look with its price, Take off and Buy).
//
// A tried look is this sheet's state only: it is never worn (the game's `wear` is not called), never saved and never sent. It is forgotten when
// the sheet closes. Buy in the tray is the sheet's own Buy (the same order, the same pay sheet).

import { h } from "../../admin/panel/dom.js";
import { usdText, wearOf, type Look } from "../../looks/look.js";
import type { TryOnStage, TryOnViewer } from "../viewer/contract.js";
import { calmNow } from "./pay.js";
import { shopWords, type ShopWords, type TryOnWords } from "./words.js";

/** "a", "a and b", "a, b and c". */
const names = (list: readonly string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

/** The stage's own words (a game's `words` on mountShop changes any of them). */
export const TRYON_WORDS: TryOnWords = {
  upClose: "Up close",
  backToList: "Back to the list",
  takeOff: "Take off",
  stageLabel: (worn, trying) => ["Your character", worn.length ? `wearing ${names(worn)}` : "", trying.length ? `trying on ${names(trying)}` : ""].filter(Boolean).join(", "),
  stageHint: "Drag or use the arrow keys to turn. Pinch, the wheel, or plus and minus to zoom. Home shows the whole character.",
  trayLine: (count, total) => (count ? `Trying on ${count}. Total ${total}` : "Pick a look to try it on."),
  trayPrice: (price) => price,
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  whole: "Show the whole character",
  turnAround: "Turn around",
  notShown: "Could not show it",
};

/** The line a game adds when the stage's stylesheet is missing (the console says it once a page). */
export const TRYON_CSS_LINE = 'import "@nano133/nanoterra/shop/tryon.css";';
let warned = false;

/**
 * Whether the stage's stylesheet (/shop/tryon.css) is on the page: it marks the stage's box with `--n133s-tryon-css`. Without it the stage has no
 * size and its keys no place: the sheet goes on with no stage (as without `tryOn`), and the console says the line to add, once a page.
 */
export function tryOnStyled(box: HTMLElement): boolean {
  const ok = box.ownerDocument.defaultView?.getComputedStyle(box).getPropertyValue("--n133s-tryon-css").trim() === "1";
  if (!ok && !warned) {
    warned = true;
    console.warn(`@nano133/nanoterra: the try-on stage needs its stylesheet. Add this line after the shop's style.css: ${TRYON_CSS_LINE} The sheet goes on with no stage.`);
  }
  return ok;
}

/** The game's viewer, loaded when the sheet first opens: `() => import(VIEWER)` (the kit's character), or the game's own. */
export type TryOnLoad = () => Promise<TryOnViewer>;

export type TryOnPanelOptions = {
  /** The element the stage and the tray go in (the sheet's, so its layout is there before this chunk loads). */
  host: HTMLElement;
  load: TryOnLoad;
  /** The game's words (mountShop's `words`), over the defaults. */
  words?: Partial<ShopWords & TryOnWords>;
  /** The looks the player wears now (the game's `worn`). */
  worn(): Look[];
  /** The looks the player owns (free ones too). */
  owns(look: Look): boolean;
  /** A look's still picture at a size (the game's `preview` or `picture`, else the kit's swatch): the stage's picture while there is no 3D. */
  still(look: Look | null, size: number): HTMLElement;
  /** Buy a tried look: the sheet's own Buy (the order and the pay sheet), with no offer step (the stage showed it already). */
  buy(look: Look): void;
  /** Something changed that the list shows (a look tried on or taken off): the sheet draws the list again. */
  changed(): void;
  /** Up close opened or closed: the sheet's layout follows. */
  upClose(open: boolean): void;
};

export type TryOnPanel = {
  tried(look: Look): boolean;
  /** Tries a look on, or takes it off when it is tried on now. */
  toggle(look: Look): void;
  /** The sheet opened: the viewer loads and mounts (once a sheet). False: the stage's stylesheet is missing (nothing loads; the console says so). */
  start(): boolean;
  /** The sheet closed: the tried looks are forgotten, Up close closes, and the viewer frees its renderer. */
  stop(): void;
  readonly isUpClose: boolean;
  /** Closes Up close (Escape) and gives the focus back to the key that opened it. True when it was open. */
  leaveUpClose(): boolean;
  /** Draws the tray and the stage again (a look was bought or worn). */
  refresh(): void;
};

let ids = 0;

export function tryOnPanel(o: TryOnPanelOptions): TryOnPanel {
  const w: ShopWords & TryOnWords = { ...shopWords(o.words), ...TRYON_WORDS };
  for (const k of Object.keys(TRYON_WORDS) as (keyof TryOnWords)[]) if (o.words?.[k] !== undefined) (w as Record<string, unknown>)[k] = o.words[k];
  const n = ++ids;
  /** One tried look in each wear slot, in the order they were tried. */
  const tried = new Map<string, Look>();
  let focus: Look | null = null;
  /** The tried looks the stage could not draw (the viewer's `failed`): the tray shows each one's still picture and says so. */
  const failed = new Set<string>();
  let stage: TryOnStage | null = null;
  let loading = false;
  let started = false;
  let upClose = false;
  let opener: HTMLElement | null = null;

  const hint = h("p", { class: "n133s-sr", id: `n133s-hint-${n}` }, w.stageHint);
  const box = h("div", { class: "n133s-tryon-stage", role: "group", tabindex: "0", "aria-roledescription": w.tryOn, "aria-describedby": hint.id });
  const still = h("div", { class: "n133s-stage-still" });
  const closeKey = h("button", { class: "n133s-btn n133s-upclose-key", type: "button", "aria-pressed": "false" }, w.upClose);
  const live = h("p", { class: "n133s-tray-line", role: "status", "aria-live": "polite" });
  const rows = h("ul", { class: "n133s-tray-rows" });
  const tray = h("div", { class: "n133s-tray" }, live, rows);
  box.append(still, closeKey);
  o.host.append(box, hint, tray);

  const triedList = () => [...tried.values()];
  const view = () => ({ worn: o.worn(), tried: triedList(), focus });

  function drawStill() {
    if (stage) return;
    const pic = o.still(focus ?? o.worn().find((l) => wearOf(l) === "outfit") ?? null, 240);
    still.replaceChildren(pic);
  }

  /** The stage's name and the tray (what is tried on, the prices, Take off and Buy). */
  function drawTray() {
    const worn = o.worn();
    const wornNames = worn.filter((l) => !tried.has(wearOf(l))).map((l) => l.name);
    box.setAttribute("aria-label", w.stageLabel(wornNames, triedList().map((l) => l.name)));
    const toBuy = triedList().filter((l) => !o.owns(l));
    live.textContent = w.trayLine(toBuy.length, usdText(toBuy.reduce((sum, l) => sum + Math.round(l.priceUsd * 10_000), 0) / 10_000));
    rows.replaceChildren(
      ...triedList().map((l) =>
        h(
          "li",
          { class: `n133s-tray-row${failed.has(l.id) ? " n133s-tray-failed" : ""}` },
          // a look the stage could not draw: its still picture here, and the words that say so
          failed.has(l.id) ? o.still(l, 40) : null,
          h(
            "span",
            { class: "n133s-tray-name" },
            h("strong", {}, l.name),
            " ",
            h("small", {}, `${o.owns(l) ? (l.priceUsd === 0 ? w.free : w.yours) : w.trayPrice(usdText(l.priceUsd))}${failed.has(l.id) ? ` · ${w.notShown}` : ""}`),
          ),
          h("button", { class: "n133s-btn n133s-small", type: "button", "data-off": l.id, onclick: () => takeOff(l) }, w.takeOff),
          o.owns(l) ? null : h("button", { class: "n133s-btn n133s-buy n133s-small", type: "button", "data-buy": l.id, onclick: () => o.buy(l) }, w.buy(usdText(l.priceUsd))),
        ),
      ),
    );
  }

  function draw() {
    drawTray();
    drawStill();
    stage?.show(view());
  }

  function takeOff(l: Look) {
    // The focus was on the row's Take off key, which goes: it moves to the stage (never to the page, where a game's walk keys act).
    const had = tray.contains(document.activeElement);
    tried.delete(wearOf(l));
    failed.delete(l.id);
    if (focus?.id === l.id) focus = null;
    draw();
    o.changed();
    if (had) box.focus({ preventScroll: true });
  }

  function setUpClose(open: boolean, from: HTMLElement | null) {
    if (open === upClose) return;
    upClose = open;
    closeKey.setAttribute("aria-pressed", String(open));
    closeKey.textContent = open ? w.backToList : w.upClose;
    if (open) opener = from;
    o.upClose(open);
    if (!open) {
      const back = opener?.isConnected ? opener : closeKey;
      opener = null;
      back.focus({ preventScroll: true });
    }
  }
  closeKey.addEventListener("click", () => setUpClose(!upClose, closeKey));
  // Enter or Space on the stage opens (or closes) Up close; the viewer has the other keys.
  box.addEventListener("keydown", (e) => {
    if (e.target !== box || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    setUpClose(!upClose, box);
  });

  async function start() {
    started = true;
    draw();
    if (stage || loading) return;
    loading = true;
    try {
      const viewer = await o.load();
      if (!started) return;
      const s = await viewer.mount(box, {
        calm: calmNow,
        onTap: () => setUpClose(!upClose, box),
        words: { zoomIn: w.zoomIn, zoomOut: w.zoomOut, whole: w.whole, turn: w.turnAround },
        failed: (l) => {
          // only a look tried on now is marked (a worn look that fails is the game's own: the stage shows the rest)
          if (!started || tried.get(wearOf(l))?.id !== l.id) return;
          failed.add(l.id);
          drawTray();
        },
      });
      if (!started) return s.dispose();
      stage = s;
      still.replaceChildren();
      box.classList.add("n133s-has-3d");
      // the how-to line comes (back) with the 3D: the stage now turns and zooms
      if (!hint.isConnected) box.after(hint);
      box.setAttribute("aria-describedby", hint.id);
      stage.show(view());
    } catch {
      // No WebGL, or the viewer did not load: the stage keeps the look's still picture, large. The how-to line (drag, pinch, the wheel) goes from
      // the page, not only from the stage's description: a screen reader that reads the page line by line must not hear it for a still picture.
      stage = null;
      box.removeAttribute("aria-describedby");
      hint.remove();
    } finally {
      loading = false;
    }
  }

  return {
    tried: (l) => tried.get(wearOf(l))?.id === l.id,
    toggle(l) {
      if (tried.get(wearOf(l))?.id === l.id) return takeOff(l);
      const was = tried.get(wearOf(l));
      if (was) failed.delete(was.id);
      failed.delete(l.id);
      tried.set(wearOf(l), l);
      focus = l;
      draw();
      o.changed();
    },
    start() {
      if (!tryOnStyled(box)) return false;
      void start();
      return true;
    },
    stop() {
      started = false;
      tried.clear();
      failed.clear();
      focus = null;
      if (upClose) {
        upClose = false;
        closeKey.setAttribute("aria-pressed", "false");
        closeKey.textContent = w.upClose;
        o.upClose(false);
      }
      opener = null;
      stage?.dispose();
      stage = null;
      box.classList.remove("n133s-has-3d");
      still.replaceChildren();
    },
    get isUpClose() {
      return upClose;
    },
    leaveUpClose() {
      if (!upClose) return false;
      setUpClose(false, null);
      return true;
    },
    refresh: draw,
  };
}
