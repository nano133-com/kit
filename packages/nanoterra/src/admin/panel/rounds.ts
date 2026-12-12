// The Rounds of /admin's Looks tab (only for a game that sells plays: plays.json's rounds, levels, lives and continues): a row for each round with what it
// sold and what is ready, a "Change" key that opens the round in the look sheet (./shelf.ts draws the sheet and the one Draft bar), and the plays.json
// text that the Draft bar copies. Like the looks, it changes NOTHING on the game: the new plays.json is text to copy and put in the repository (there is no
// server call that writes a play or a price, on purpose). The rules of a play are the kit's (checkPlays, ../../looks/play.ts): one use of the game,
// nothing else. On screen a bought play is a "round" (a round "ready" is one bought and not played yet), never a "credit" (decision D3).

import type { Look } from "../../looks/look.js";
import { priceText } from "../../looks/ladder.js";
import { PLAY_ONE_USE, PLAY_USES, PLAY_WAIT_DAYS, PLAY_WAIT_DAYS_MAX, playProblems, type Play, type PlayUse } from "../../looks/play.js";
import { LIFE_USES } from "../legal.js";
import type { AdminSummary, PlayStats } from "../store.js";
import { h, plural } from "./dom.js";
import { shopView } from "./shelf.js";
import { key, listRow, roundPic, stateTag, tip } from "./ui.js";

export type RoundsView = {
  el: HTMLElement;
  update(s: AdminSummary): void;
  /** Settings' "Sell lives and continues" (off until the game's settings are read): while it is off, the draft offers no life or continue. */
  setSellLives(on: boolean): void;
};

/** A play as plays.json writes it: `useWithinDays` only when it is not the default. */
const fileOf = (p: Play): Play => ({ id: p.id, name: p.name, priceUsd: p.priceUsd, use: p.use, ...(p.useWithinDays !== undefined && p.useWithinDays !== PLAY_WAIT_DAYS ? { useWithinDays: p.useWithinDays } : {}) });
/** The text of plays.json for a list of plays. */
export const playsJson = (plays: readonly Play[]): string => `${JSON.stringify(plays.map(fileOf), null, 2)}\n`;

/** What changed from the game's plays to the draft: added, changed (by id) and removed. */
export function playsDiff(before: readonly Play[], after: readonly Play[]): { added: Play[]; changed: Play[]; removed: Play[] } {
  const same = (a: Play, b: Play) => JSON.stringify(fileOf(a)) === JSON.stringify(fileOf(b));
  return {
    added: after.filter((p) => !before.some((b) => b.id === p.id)),
    changed: after.filter((p) => before.some((b) => b.id === p.id && !same(b, p))),
    removed: before.filter((b) => !after.some((p) => p.id === b.id)),
  };
}

/**
 * A message for an AI assistant that works in the game's repository: the whole new plays.json, what changed, and the rules. It holds no address, no order
 * and no secret: only the plays, and the ids that players paid for.
 */
export function playsPrompt(text: string, diff: ReturnType<typeof playsDiff>, sold: readonly string[]): string {
  const quote = (ids: readonly string[]) => ids.filter((id) => /^[a-z0-9-]{1,40}$/.test(id)).map((id) => JSON.stringify(id)).join(", ");
  return [
    "Replace plays.json at the top of this game with the text below, then run `npm run check` and push to GitHub. Do not change anything else.",
    "",
    `The change: ${diff.added.length} added, ${diff.changed.length} changed, ${diff.removed.length} removed.`,
    `Plays that players paid for and that must keep the same id: ${sold.length ? quote(sold) : "none yet"}.`,
    `Rules: ${PLAY_ONE_USE} (no prize, reward, odds, chance, random, tickets, tokens, cash or bonus); "use" is one of ${PLAY_USES.join(", ")}; prices in US dollars above 0 with at most 4 decimals; "useWithinDays" is 1 to ${PLAY_WAIT_DAYS_MAX} (30 when missing); never change or remove the id of a play that sold; a play never takes the id of a look.`,
    "",
    "plays.json:",
    "```json",
    text.trimEnd(),
    "```",
  ].join("\n");
}

/** What a play has done, when the summary does not list it yet (a play with no order). */
export const noStats = (playId: string): PlayStats => ({ playId, sold: 0, used: 0, ready: 0, late: 0, notUsedInTime: 0 });

/** The ids of the plays that players paid for (sold, or with a round ready): their ids must stay. */
export const soldPlays = (plays: readonly Play[], stats: readonly PlayStats[]): string[] =>
  plays.filter((p) => stats.some((s) => s.playId === p.id && (s.sold > 0 || s.ready > 0))).map((p) => p.id);

/**
 * The mistakes of a draft of plays.json: the kit's own rules (playProblems, with `looks` the looks the files will hold: a play never takes a look's id),
 * and a play that players paid for leaving the file. Each is a whole sentence for the Draft bar's "Fix these first".
 */
export function roundProblems(draft: readonly Play[], before: readonly Play[], stats: readonly PlayStats[], looks: readonly Look[]): string[] {
  const statOf = (id: string) => stats.find((s) => s.playId === id) ?? noStats(id);
  const out = playProblems(draft, looks).map((p) => p.message);
  for (const p of before) {
    if (draft.some((d) => d.id === p.id)) continue;
    const s = statOf(p.id);
    if (s.ready > 0) out.push(`${p.name}: ${plural(s.ready, "paid round")} ${s.ready === 1 ? "is" : "are"} ready. Keep it until ${s.ready === 1 ? "it is" : "they are"} used.`);
    else if (s.sold > 0) out.push(`${p.name} sold before: keep it, or never give its id "${p.id}" to another play.`);
  }
  return out;
}

/** What a play buys, as the sheet's "What it buys" names it. */
export const USE_WORDS: Readonly<Record<PlayUse, string>> = { round: "A round", level: "A level", life: "A life", continue: "A continue" };

/** Whether a play is held back now: a life or a continue while Settings' "Sell lives and continues" is off. */
export const notOnSale = (p: Pick<Play, "use">, sellLives: boolean): boolean => !sellLives && LIFE_USES.includes(p.use);

/** The "?" words beside "Not on sale" (the Rounds row and the sheet). */
export const notOnSaleWords = (p: Pick<Play, "use">): string =>
  `“Sell lives and continues” is off in Settings, Paid rounds. A ${p.use === "continue" ? "continue" : "life"} a player paid for stays usable.`;

/** "Extra round: 25¢ to 50¢": what the draft changed in the plays, one line for each play, for the Draft bar. */
export function roundChangeWords(diff: ReturnType<typeof playsDiff>, before: readonly Play[]): string[] {
  const days = (p: Play) => p.useWithinDays ?? PLAY_WAIT_DAYS;
  const changed = diff.changed.map((p) => {
    const b = before.find((x) => x.id === p.id)!;
    const parts = [
      b.name !== p.name ? `renamed from “${b.name}”` : null,
      b.priceUsd !== p.priceUsd ? `${priceText(b.priceUsd)} to ${Number.isFinite(p.priceUsd) ? priceText(p.priceUsd) : "no price"}` : null,
      b.use !== p.use ? `buys ${USE_WORDS[p.use]?.toLowerCase() ?? p.use}` : null,
      days(b) !== days(p) ? `use within ${plural(days(p), "day")}` : null,
    ].filter((x): x is string => x !== null);
    return `${p.name || "No name"}: ${parts.join(", ")}`;
  });
  return [...diff.added.map((p) => `New: ${p.name || "No name"}`), ...changed, ...diff.removed.map((p) => `Removed: ${p.name}`)];
}

/**
 * A round's row in the Rounds panel: its picture, its name with its price tag (and "Not on sale" with its "?" while lives are not sold; "New" or "Changed"
 * in the draft), "6 sold · 2 ready" (and "use within 14 days" when it is not the default), and "Change", which opens it in the sheet.
 */
export function roundRow(p: Play, o: { stat: PlayStats; mark: "new" | "changed" | null; sellLives: boolean; onChange(): void }): { el: HTMLLIElement; change: HTMLButtonElement } {
  const off = notOnSale(p, o.sellLives);
  const facts = [`${o.stat.sold} sold`, `${o.stat.ready} ready`];
  const days = p.useWithinDays ?? PLAY_WAIT_DAYS;
  if (days !== PLAY_WAIT_DAYS) facts.push(`use within ${plural(days, "day")}`);
  const name = p.name || "No name";
  const change = key("Change", { variant: "s", aria: `Change ${name}`, strip: `Change ${name}`, onclick: () => o.onChange() });
  const el = listRow({
    pic: roundPic(p),
    main: [
      name,
      " ",
      stateTag("sun", Number.isFinite(p.priceUsd) ? priceText(p.priceUsd) : "No price"),
      off ? stateTag("plain", "Not on sale") : null,
      o.mark === "new" ? stateTag("info", "New") : o.mark === "changed" ? stateTag("warn", "Changed") : null,
    ],
    sub: facts,
    keys: [...(off ? tip("Not on sale", notOnSaleWords(p)) : []), change],
  });
  el.dataset.play = p.id;
  return { el, change };
}

/** A round the draft removed: a dashed row with "Removed" and "Put back" (the same as a removed look's tile). */
export function removedRoundRow(p: Play, putBack: () => void): { el: HTMLLIElement; back: HTMLButtonElement } {
  const back = key("Put back", { variant: "s", aria: `Put back ${p.name}`, strip: "Put back", onclick: () => putBack() });
  const el = listRow({ pic: roundPic(p), main: [h("span", { class: "adm-gone-name" }, p.name), " ", stateTag("plain", "Removed")], keys: [back] });
  el.classList.add("adm-gone");
  el.dataset.play = p.id;
  return { el, back };
}

/** "Your game sells no rounds.": the Rounds panel of a game whose plays.json is empty, or whose draft removed every round. */
export const noRounds = (): HTMLElement => h("p", { class: "adm-muted adm-rounds-none" }, "Your game sells no rounds.");

/**
 * The Rounds screen of 0.20 (a card for each play and an editor), retired in 0.21.0: the Looks tab draws the rounds under the looks, with one sheet and
 * one Draft bar (./shelf.ts). Kept for its export: it gives the same Looks screen, its draft starting from `plays` and `looks`.
 */
export function roundsView(plays: readonly Play[], looks: readonly Look[]): RoundsView {
  const shop = shopView({ looks, plays, rounds: true });
  return {
    el: shop.el,
    update: (s) => shop.update({ orders: s.orders, players: s.players, plays: s.plays, repo: s.repo ?? null }),
    setSellLives: (on) => shop.setSellLives(on),
  };
}
