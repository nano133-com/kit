// The Settings tab (the design's settings.html, settings-confirm.html and theme-editor.html). It splits the settings by how often the owner touches them:
//
//   "Sometimes" (paper): Maintenance (./maintenanceCard.ts: On asks first), Sign-ins (./signins.ts: three, "Show 3 more", "Sign out everywhere"), and Theme
//   (./settingsTheme.ts: the tiles, "Make my own" and the main key).
//   "Set once" (the green board): folds that close to a state tag. Game switches (./gameCard.ts: "Set here" or "From defaults"), Paid rounds
//   (./legalCard.ts: only for a game that sells plays, or whose store still has plays' orders), Testers (./testersCard.ts: only for a game whose
//   handler has the `testers` option), the game's own cards (`MountOptions.cards`, each a fold
//   named by its heading: the Owner passkeys card is "Passkeys", with the count of its passkeys), and Game details (the owner address, the nodes, the price).
//
// "Make my own" puts the theme editor (./settingsEditor.ts) in the tab's place; "Close" gives the Settings back. The parts that read the game's settings
// (Maintenance, Game switches, Paid rounds) are made once, the first time /game is read, and follow every state the server answers (ctx.onGame: the
// header's "Turn off" too). A fault in reading /game leaves them out; the rest still shows. Every part keeps its state for the life of the page.

import { PASSKEY_PREVIEW_NOTE, previewHost } from "../../../player-signin/host.js";
import type { AdminSummary } from "../../store.js";
import type { GameState } from "../../switches.js";
import type { AdminCard } from "../card.js";
import type { PanelCtx, TabView } from "../context.js";
import { h } from "../dom.js";
import { day, dayTime, time } from "../format.js";
import { gameSwitches, type GameSwitches } from "../gameCard.js";
import { legalCard, type LegalCard } from "../legalCard.js";
import { maintenanceCard, type MaintenanceCard } from "../maintenanceCard.js";
import { themeEditor } from "../settingsEditor.js";
import { themeBlock } from "../settingsTheme.js";
import { testersCard, type TestersCard } from "../testersCard.js";
import { DETAILS_WORDS } from "../settingsWords.js";
import { DEFAULT_LOGINS_NOTE, signinsBlock } from "../signins.js";
import { copyIconKey, fold, panel, stateTag, type Fold } from "../ui.js";

/** Puts `wanted` in `parent` after its first `keep` children, in order, and touches nothing when they are there already (a moved node loses the focus). */
function place(parent: HTMLElement, keep: number, wanted: readonly HTMLElement[]) {
  const now = Array.from(parent.children).slice(keep);
  if (now.length === wanted.length && now.every((n, i) => n === wanted[i])) return;
  for (const n of now) if (!wanted.includes(n as HTMLElement)) n.remove();
  for (const n of wanted) parent.append(n);
}

/** "CoinGecko and Kraken". */
const listText = (words: readonly string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(words);

/** "$0.94 per XNO, from CoinGecko and Kraken, 2:58 PM" (today), "…, yesterday, 12:02 PM" or "…, Dec 9, 3:15 PM" before. */
function priceText(rate: NonNullable<AdminSummary["rate"]>): string {
  const when = day(rate.at) === "Today" ? time(rate.at) : dayTime(rate.at, { mid: true });
  return `$${rate.usd.toFixed(2)} per XNO${rate.sources.length ? `, from ${listText(rate.sources)}` : ""}, ${when}`;
}

/** A card of the game's own as a fold of the board: its title is the card's heading (then hidden: the fold says it), its tag the count of its rows. */
function cardFold(card: AdminCard, n: number, note: HTMLElement | null): Fold & { sync(): void } {
  const head = card.el.querySelector<HTMLElement>("h2, h3");
  const passkeys = card.el.classList.contains("owner-passkeys");
  const f = fold({ id: passkeys ? "passkeys" : `card-${n}`, title: passkeys ? DETAILS_WORDS.passkeys : head?.textContent?.trim() || `Card ${n}`, class: "adm-card-fold" }, note, card.el);
  if (head) head.hidden = true;
  const sync = () => {
    f.el.hidden = card.el.hidden && !note;
    const rows = card.el.hidden ? 0 : card.el.querySelectorAll(".adm-list > li.adm-row").length;
    const tag = f.summary.querySelector(".bk-tag");
    if (rows && tag?.textContent === String(rows)) return;
    f.setTag(rows ? stateTag("plain", String(rows)) : null);
  };
  // The card draws itself (a refresh at each sign-in, an added or removed passkey): the fold follows. The page's own observer (the card's window).
  const Observer = card.el.ownerDocument.defaultView?.MutationObserver;
  if (Observer) new Observer(sync).observe(card.el, { attributes: true, attributeFilter: ["hidden"], childList: true, subtree: true });
  sync();
  return { ...f, sync };
}

export function settingsView(ctx: PanelCtx): TabView {
  const heading = h("h1", { class: "adm-sr" }, "Settings");
  const sometimes = panel({ id: "sometimes", title: "Sometimes" });
  const once = panel({ id: "once", title: "Set once", board: true });
  const grid = h("div", { class: "adm-settings" }, sometimes.el, once.el);

  let maint: MaintenanceCard | null = null;
  let switches: GameSwitches | null = null;
  let legal: LegalCard | null = null;
  let testers: TestersCard | null = null;
  let last: AdminSummary | null = null;
  const heard = (state: GameState) => ctx.setGame(state);

  const signins = signinsBlock(ctx.api, () => void ctx.reload(), ctx.options.loginsNote ?? DEFAULT_LOGINS_NOTE);

  // ---- the theme, and its editor in the tab's place ----
  const editor = themeEditor(ctx, () => showEditor(false));
  editor.el.hidden = true;
  const theme = themeBlock(ctx, () => showEditor(true));
  function showEditor(open: boolean) {
    editor.el.hidden = !open;
    grid.hidden = open;
    heading.textContent = open ? "Make a theme" : "Settings";
    if (open) editor.open();
    else theme.make.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: "start" });
  }

  // ---- the game's own cards (the Owner passkeys card first among them in a game's page), each a fold ----
  // On a preview address (*.workers.dev) of a game that offers its players a passkey, the Passkeys fold says that passkeys wait for the game's own domain.
  const previewNote = ctx.options.playerPasskeys && previewHost(globalThis.location?.hostname ?? "") ? h("p", { class: "adm-board-note" }, PASSKEY_PREVIEW_NOTE) : null;
  const cards = (ctx.options.cards ?? []).map((c, i) => cardFold(c, i + 1, c.el.classList.contains("owner-passkeys") ? previewNote : null));
  const passkeysFold = previewNote && !cards.some((f) => f.el.contains(previewNote)) ? fold({ id: "passkeys", title: DETAILS_WORDS.passkeys }, previewNote) : null;

  // ---- Game details ----
  const dl = h("dl", { class: "adm-dl" });
  const details = fold({ id: "details", title: DETAILS_WORDS.title }, dl);
  let detailsDrawn = "";
  function drawDetails(s: AdminSummary) {
    const sig = JSON.stringify([s.address, s.nodes, s.rate]);
    if (sig === detailsDrawn) return;
    detailsDrawn = sig;
    const fact = (dt: string, ...dd: (Node | string)[]) => h("div", {}, h("dt", {}, dt), h("dd", {}, ...dd));
    dl.replaceChildren(
      ...[
        s.address ? fact(DETAILS_WORDS.owner, h("span", { class: "nt-mono" }, s.address), copyIconKey(s.address, DETAILS_WORDS.copyOwner)) : null,
        s.nodes?.length ? fact(DETAILS_WORDS.nodes, s.nodes.join(", ")) : null,
        s.rate ? fact(DETAILS_WORDS.price, priceText(s.rate)) : null,
      ].filter((x): x is HTMLDivElement => x !== null),
    );
    details.el.hidden = !dl.children.length;
  }

  /** The parts that read the game's settings, made once from the first state the server gives. */
  function parts(state: GameState | null) {
    if (switches || !state) return;
    switches = gameSwitches(ctx.api, state, ctx.options.defaultsFile, heard);
    legal = legalCard(ctx.api, state, ctx.plays, heard);
    // A game that did not give the handler its `maintenance` option (or an older server) sends no maintenance state: no row.
    maint = state.maintenance ? maintenanceCard(ctx.api, state, heard, ctx.options.header?.name) : null;
  }
  /** The game sells plays (its plays.json has one), or its store has plays' orders (a play that left the file): only then Paid rounds shows. */
  const sellsPlays = (s: AdminSummary) => ctx.plays.length > 0 || (s.plays ?? []).length > 0;

  function draw(s: AdminSummary) {
    legal?.setTestMode(s.testMode);
    signins.update(s);
    editor.update(s);
    drawDetails(s);
    for (const c of cards) c.sync();
    const blocks = [maint?.el, signins.el.hidden ? null : signins.el, theme.el].filter((p): p is HTMLElement => !!p);
    place(sometimes.body, 1, blocks);
    if (s.canSetTesters) testers ??= testersCard(ctx.api);
    const folds = [switches?.el, sellsPlays(s) ? legal?.el : null, s.canSetTesters ? testers?.el : null, ...cards.map((f) => f.el), passkeysFold?.el, details.el].filter((p): p is HTMLElement => !!p);
    place(once.body, 1, folds);
  }

  parts(ctx.game());
  ctx.onGame((state) => {
    const had = switches !== null;
    parts(state);
    maint?.set(state);
    switches?.set(state);
    legal?.set(state);
    if (!had && switches && last) draw(last);
  });

  const el = h("div", { class: "adm-settings-tab" }, heading, grid, editor.el);
  /** A part to bring into view (ctx.go("settings", part)): the fold opens. */
  const partsByName = (): Record<string, HTMLElement | null | undefined> => ({
    maintenance: maint?.key,
    signins: signins.el,
    theme: theme.el,
    switches: switches?.el,
    rounds: legal?.el,
    testers: testers?.el,
    passkeys: (cards.find((f) => f.el.querySelector(".owner-passkeys")) ?? passkeysFold)?.el,
    details: details.el,
  });
  return {
    el,
    update(s) {
      last = s;
      draw(s);
      if (s.canSetTesters) testers?.load();
    },
    focus(part) {
      const target = partsByName()[part];
      if (!target?.isConnected) return false;
      if (!editor.el.hidden) showEditor(false);
      if (target.tagName === "DETAILS") {
        (target as HTMLDetailsElement).open = true;
        target.querySelector("summary")?.focus({ preventScroll: true });
      } else if (target.tagName === "BUTTON") target.focus({ preventScroll: true });
      target.scrollIntoView?.({ block: "start" });
      return true;
    },
  };
}
