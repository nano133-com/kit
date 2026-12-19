// The numbers and the words of the Looks tab in /admin (shelf.ts draws it). Pure: no page, no network. Everything
// here comes from the game's own database (the admin summary) and from looks.json; nothing is sent anywhere.

import type { LooksDiff } from "../../looks/change.js";
import { ID_PATTERN, usdText, type Look } from "../../looks/look.js";

export type ShelfOrder = { lookId: string; status: string; usd: string };
export type ShelfPlayer = { looks: { id: string }[] };

/** What one look has done in this game. */
export type LookStats = {
  /** Players who own it (a paid order gave it to them). */
  owners: number;
  /** Paid orders, and their dollars in cents. */
  paid: number;
  paidCents: number;
  /** Orders that were paid after the order ran out (the money is to be sent back; the look was not given). */
  late: number;
};

const none = (): LookStats => ({ owners: 0, paid: 0, paidCents: 0, late: 0 });

/** "0.25" is 25 cents; "0.005" is half a cent (cents keep 2 decimals: a price has at most 4). */
export const centsOf = (usd: string): number => Math.round(Number(usd) * 10_000) / 100 || 0;

/** The stats for each look id that appears in the orders or in a player's looks. */
export function shelfStats(orders: readonly ShelfOrder[], players: readonly ShelfPlayer[]): Map<string, LookStats> {
  const stats = new Map<string, LookStats>();
  const of = (id: string) => stats.get(id) ?? stats.set(id, none()).get(id)!;
  for (const o of orders) {
    // An order of several looks (ids joined with "+") counts as one sale of each; its money is one sum, so no look's own money counts it
    // (the totals and the best sellers do, as one row).
    const ids = o.lookId.split("+");
    if (o.status === "paid") {
      for (const id of ids) {
        const s = of(id);
        s.paid++;
        if (ids.length === 1) s.paidCents = Math.round((s.paidCents + centsOf(o.usd)) * 100) / 100;
      }
    } else if (o.status === "paid_late") for (const id of ids) of(id).late++;
  }
  for (const p of players) for (const l of new Set(p.looks.map((x) => x.id))) of(l).owners++;
  return stats;
}

const DECIMAL = /^(\d+)(?:\.(\d+))?$/;

/**
 * The exact sum of amounts written as decimal text, as the summary gives them ("0.2414", "1.1", "3"): the look sheet's "XNO earned" and "≈ $". No float
 * touches them (an XNO amount has up to 30 decimals). A text that is not an amount counts as nothing.
 */
export function sumDecimals(texts: readonly string[]): string {
  const parts = texts.map((t) => DECIMAL.exec(String(t).trim())).filter((m): m is RegExpExecArray => m !== null);
  const places = Math.max(0, ...parts.map((m) => (m[2] ?? "").length));
  let n = 0n;
  for (const m of parts) n += BigInt(m[1] + (m[2] ?? "").padEnd(places, "0"));
  const digits = n.toString().padStart(places + 1, "0");
  return places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits;
}

/** Every look id that a player owns. */
export function ownedIds(players: readonly ShelfPlayer[]): Set<string> {
  return new Set(players.flatMap((p) => p.looks.map((l) => l.id)));
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "1 added, 2 changed, 0 removed" */
export function changeText(d: LooksDiff): string {
  return `${d.added.length} added, ${d.changed.length} changed, ${d.removed.length} removed`;
}

/** What to say when a player's money is in a look: "3 sold, $0.75, 3 owners", or "Not sold yet". */
export function soldText(s: LookStats | undefined): string {
  if (!s || (!s.paid && !s.owners)) return "Not sold yet";
  return `${s.paid} sold, ${usdText(s.paidCents / 100)}, ${plural(s.owners, "owner")}`;
}

/**
 * A message to give to an AI assistant that works in the game's repository: the whole new looks.json, what changed, and the rules.
 * It holds no address, no order and no secret: only the looks, and the ids that players own.
 */
export function aiPrompt(text: string, diff: LooksDiff, owned: readonly string[], before: readonly Look[]): string {
  // Only a real id goes in, written as a JSON string: an id that comes from a database is data, and a message that a person pastes into an AI assistant must not carry a line
  // that an attacker wrote there.
  const quote = (ids: readonly string[]) => ids.filter((id) => ID_PATTERN.test(id)).map((id) => JSON.stringify(id)).join(", ");
  const names = (ls: readonly Look[]) => quote(ls.map((l) => l.id));
  const ownedOk = owned.filter((id) => ID_PATTERN.test(id));
  const odd = owned.length - ownedOk.length;
  const lines = [
    "Replace looks.json at the top of this game with the text below, then run `npm run check` and push to GitHub. Do not change anything else.",
    "",
    `The change: ${changeText(diff)}.`,
    diff.added.length ? `Added: ${names(diff.added)}.` : "",
    diff.removed.length ? `Removed: ${names(diff.removed)}.` : "",
    diff.changed.length ? `Changed: ${names(diff.changed.map((c) => c.after))}.` : "",
    "",
    `Looks that players own and that must stay in the file with the same id: ${ownedOk.length ? quote(ownedOk) : "none yet"}${odd ? ` (and ${odd} more with an id that is not a valid look id: do not remove any look)` : ""}.`,
    `Rules: keep one free outfit (priceUsd 0, no "wear"), prices in US dollars with at most 4 decimals (0.005 is half a cent), never change or remove the id of a look that someone owns, never change the wear slot or the slots of a look that someone owns (a look with "wear" is an item of that slot, such as a shovel, and has no "change"; slots are words and #rrggbb colours that the game reads, at most 8 on a look), and a look never changes a score or a rule. (The file had ${before.length} looks before.)`,
    "",
    "looks.json:",
    "```json",
    text.trimEnd(),
    "```",
  ];
  return lines.filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
}
