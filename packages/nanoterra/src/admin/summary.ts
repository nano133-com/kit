// The numbers of the summary from the rows of the orders, the same for every adapter: the counts by status, the totals and the shape of an order; and
// the plays' numbers from the play orders and the credits (`playsSummary`). An adapter reads its rows; this file turns them into a `StoreSummary`.
// The handler's parts that are pure live here too: what went back of the payments to send back (the marks, the totals, the chain's match) and the
// status's warnings as data (the notes and the setup facts).

import { FORGOTTEN } from "../shop/store.js";
import { RAW_PER_XNO, isRawText, usdDecimals, xnoText } from "./amount.js";
import type { AdminNote, AdminOrder, AdminStatus, LateBack, Money, NoteCode, PlayStats, SendBack, SentMark, SentState, SetupFacts, StoreSummary, SummaryOptions } from "./store.js";

export { parseRate } from "./rate.js";

/**
 * The raw amount of an XNO text as `xnoText` writes it ("0.2512", "3"), or null for any other text. The summary keeps amounts as that text, so this is
 * the way back to raw for a sum: exact, because `xnoText` keeps every significant digit.
 * It lives here and not in amount.ts: amount.ts is in the shop's, the wheel's and the sign-in's bundles, and only the server needs this.
 */
export function rawOfXno(xno: unknown): string | null {
  const m = typeof xno === "string" ? /^(\d{1,12})(?:\.(\d{1,30}))?$/.exec(xno) : null;
  return m ? (BigInt(m[1]) * RAW_PER_XNO + BigInt((m[2] ?? "").padEnd(30, "0"))).toString() : null;
}

/** An order as an adapter reads it: the amount is the raw amount (digits), the times are ms. */
export type OrderRow = {
  id: string;
  player: string;
  lookId: string;
  /** "play" for a play's order; anything else (or none) is a look's. */
  kind?: string;
  usd: string;
  amountRaw: string;
  status: string;
  createdAt: number;
  expiresAt: number;
  paidAt: number | null;
  payer: string | null;
  hash: string | null;
  /** A paid play of a player who used "Delete my data" while its credit was unused: when (the shop's forget writes it). */
  forgotUnused?: number | null;
};

export const ORDERS_SHOWN = 500;

/** Steps of $0.0001 from a dollar text like "0.25" or "0.005". Anything that is not plain dollars (a sign, an exponent, hex) counts as 0: a bad row must not change a total. */
const toSteps = (usd: string): number => {
  if (typeof usd !== "string" || !/^\d{1,9}(\.\d{1,8})?$/.test(usd)) return 0;
  return Math.round(Number(usd) * 10_000);
};

/** Money from rows that are all of one status: the count, the XNO text of the raw sum and the dollars (summed in whole $0.0001 steps, so 0.1 + 0.2 is 0.30). */
export function moneyOf(rows: readonly { amountRaw: string; usd: string }[]): Money {
  let raw = 0n;
  let steps = 0;
  for (const r of rows) {
    if (isRawText(r.amountRaw)) raw += BigInt(r.amountRaw);
    steps += toSteps(r.usd);
  }
  return { count: rows.length, xno: xnoText(raw.toString()), usd: usdDecimals(steps / 10_000) };
}

/** Where an order counts: an open order past its expiry counts as expired. */
export const statusOf = (status: string, expiresAt: number, now: number): string => (status === "open" && expiresAt < now ? "expired" : status);

/** The orders as the page lists them: newest first, at most ORDERS_SHOWN, an open one past its expiry read as "expired". */
export function shapeOrders(rows: readonly OrderRow[], now: number): Omit<AdminOrder, "look">[] {
  return [...rows]
    .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1))
    .slice(0, ORDERS_SHOWN)
    .map((o) => ({
      id: o.id,
      player: o.player,
      lookId: o.lookId,
      ...(o.kind === "play" ? { kind: "play" as const } : {}),
      usd: o.usd,
      xno: isRawText(o.amountRaw) ? xnoText(o.amountRaw) : "0",
      status: statusOf(o.status, o.expiresAt, now),
      createdAt: o.createdAt,
      expiresAt: o.expiresAt,
      paidAt: o.paidAt,
      payer: o.payer,
      hash: o.hash,
    }));
}

/** The looks that players own, by player (players and their looks in a steady order). */
export function shapePlayers(owned: readonly { player: string; lookId: string; at: number }[]): StoreSummary["players"] {
  const players = new Map<string, { player: string; looks: { id: string; at: number }[] }>();
  for (const o of [...owned].sort((a, b) => (a.player < b.player ? -1 : a.player > b.player ? 1 : a.at - b.at))) {
    const p = players.get(o.player) ?? { player: o.player, looks: [] };
    p.looks.push({ id: o.lookId, at: o.at });
    players.set(o.player, p);
  }
  return [...players.values()];
}

/** A credit as an adapter reads it (the shop's `credits`): one paid play order of a player, used by a round or not yet, and its own end (`expiresAt`). */
export type CreditRow = { orderId: string; player: string; playId: string; grantedAt: number; expiresAt: number; usedAt: number | null };

/**
 * The plays' numbers, the paid plays to send back by hand and each player's ready credits, from the play orders that were paid (in time or late, of any
 * player, "deleted" too) and every credit. A credit is ready while it is unused, before its own end and of a play in plays.json (`isPlay`; every play
 * when it is not given); an unused one past its end is not used in time, and one of a play no longer in plays.json cannot be used ("no_play"): its
 * order's payer and amount are listed to send back. A paid play of a deleted player whose credit is gone and whose order carries forget's mark that
 * it was unused (`forgotUnused`) was not used either: it is listed too; one with no mark was used, and is not. Pure.
 */
export function playsSummary(playOrders: readonly OrderRow[], credits: readonly CreditRow[], now: number, options: SummaryOptions = {}): { plays: PlayStats[]; sendBack: (SendBack & { amountRaw: string })[]; ready: Map<string, { id: string; ready: number }[]> } {
  const stats = new Map<string, PlayStats>();
  const of = (id: string) => stats.get(id) ?? stats.set(id, { playId: id, sold: 0, used: 0, ready: 0, late: 0, notUsedInTime: 0 }).get(id)!;
  const orders = new Map(playOrders.map((o) => [o.id, o]));
  const sendBack: (SendBack & { amountRaw: string })[] = [];
  const back = (o: OrderRow, playId: string, why: SendBack["why"]) =>
    o.payer && o.payer !== FORGOTTEN && sendBack.push({ orderId: o.id, playId, payer: o.payer, xno: isRawText(o.amountRaw) ? xnoText(o.amountRaw) : "0", usd: o.usd, paidAt: o.paidAt, why, amountRaw: o.amountRaw });
  for (const o of playOrders) {
    if (o.status === "paid") of(o.lookId).sold++;
    else if (o.status === "paid_late") of(o.lookId).late++;
  }
  const ready = new Map<string, Map<string, number>>();
  const withCredit = new Set<string>();
  for (const c of credits) {
    withCredit.add(c.orderId);
    const s = of(c.playId);
    const known = options.isPlay ? options.isPlay(c.playId) : true;
    if (c.usedAt !== null) s.used++;
    else if (known && c.expiresAt >= now) {
      s.ready++;
      const mine = ready.get(c.player) ?? ready.set(c.player, new Map()).get(c.player)!;
      mine.set(c.playId, (mine.get(c.playId) ?? 0) + 1);
    } else {
      s.notUsedInTime++;
      const o = orders.get(c.orderId);
      if (o) back(o, c.playId, known ? "not_used_in_time" : "no_play");
    }
  }
  // Only with forget's mark: a deleted player's play whose credit was used (or is not known to be unused) is not sent back.
  for (const o of playOrders) if (o.status === "paid" && o.player === FORGOTTEN && !withCredit.has(o.id) && typeof o.forgotUnused === "number") back(o, o.lookId, "deleted_player");
  sendBack.sort((a, b) => (a.paidAt ?? 0) - (b.paidAt ?? 0) || (a.orderId < b.orderId ? -1 : 1));
  const byPlayer = new Map([...ready].map(([p, m]) => [p, [...m].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, n]) => ({ id, ready: n }))]));
  return { plays: [...stats.values()].sort((a, b) => (a.playId < b.playId ? -1 : 1)), sendBack, ready: byPlayer };
}

/** The players of the summary with their ready credits: a player with credits and no look is listed too (players in a steady order). */
export function withReady(players: StoreSummary["players"], ready: ReadonlyMap<string, { id: string; ready: number }[]>): StoreSummary["players"] {
  const out = players.map((p) => (ready.has(p.player) ? { ...p, ready: ready.get(p.player)! } : p));
  for (const [player, list] of ready) if (!players.some((p) => p.player === player)) out.push({ player, looks: [], ready: list });
  return out.sort((a, b) => (a.player < b.player ? -1 : a.player > b.player ? 1 : 0));
}

/** The plays' part of a summary: the numbers, the list to send back, the players' credits, and "To send back" (the late payments and the paid plays). */
export function addPlays(base: StoreSummary, lateRows: readonly { amountRaw: string; usd: string }[], playOrders: readonly OrderRow[], credits: readonly CreditRow[], now: number, options: SummaryOptions = {}): StoreSummary {
  const p = playsSummary(playOrders, credits, now, options);
  return {
    ...base,
    totals: { ...base.totals, sendBack: moneyOf([...lateRows, ...p.sendBack]) },
    players: withReady(base.players, p.ready),
    plays: p.plays,
    sendBack: p.sendBack.map(({ amountRaw: _, ...s }) => s),
  };
}

/** The late payments to send back: every row paid after its order ended (status "paid_late"), oldest payment first. Pure. */
export function lateBack(rows: readonly OrderRow[]): LateBack[] {
  return rows
    .filter((o) => o.status === "paid_late")
    .map((o): LateBack => ({
      orderId: o.id,
      why: "paid_late",
      lookId: o.lookId,
      ...(o.kind === "play" ? { kind: "play" as const } : {}),
      player: o.player,
      payer: o.payer,
      xno: isRawText(o.amountRaw) ? xnoText(o.amountRaw) : "0",
      usd: o.usd,
      paidAt: o.paidAt,
      hash: o.hash,
    }))
    .sort((a, b) => (a.paidAt ?? 0) - (b.paidAt ?? 0) || (a.orderId < b.orderId ? -1 : 1));
}

/** The whole summary from ALL the rows (for a store that reads the rows itself: Firestore, memory), with the credits when the game sells plays. */
export function summarize(rows: readonly OrderRow[], owned: readonly { player: string; lookId: string; at: number }[], rate: StoreSummary["rate"], now: number, credits: readonly CreditRow[] = [], options: SummaryOptions = {}): StoreSummary {
  const counts = { open: 0, paid: 0, expired: 0, paid_late: 0 };
  for (const o of rows) {
    const key = statusOf(o.status, o.expiresAt, now);
    if (Object.hasOwn(counts, key)) counts[key as keyof typeof counts]++;
  }
  const late = rows.filter((o) => o.status === "paid_late");
  const base: StoreSummary = {
    counts,
    totals: { paid: moneyOf(rows.filter((o) => o.status === "paid")), paidLate: moneyOf(late) },
    orders: shapeOrders(rows, now),
    players: shapePlayers(owned),
    rate,
    late: lateBack(late),
  };
  return addPlays(base, late, rows.filter((o) => o.kind === "play" && (o.status === "paid" || o.status === "paid_late")), credits, now, options);
}

// ---- the payments sent back ("I sent it", and the chain) ----

/** A payment to send back with no mark, or with the owner's Undo: not sent. */
export const NOT_SENT: SentState = { sent: false, sentAt: null, sentBy: null };

/** The state of one payment to send back, from the store's marks by id. */
export const sentStateOf = (marks: ReadonlyMap<string, SentMark>, id: string): SentState => {
  const m = marks.get(id);
  return m?.sent ? { sent: true, sentAt: m.at, sentBy: m.by } : NOT_SENT;
};

/** Money minus money, never below zero: the count, the raw amount (from the XNO text, which is exact) and the dollars in whole $0.0001 steps. */
function minus(a: Money, b: Money): Money {
  const raw = BigInt(rawOfXno(a.xno) ?? "0") - BigInt(rawOfXno(b.xno) ?? "0");
  const steps = toSteps(a.usd) - toSteps(b.usd);
  return { count: Math.max(0, a.count - b.count), xno: xnoText((raw > 0n ? raw : 0n).toString()), usd: usdDecimals(Math.max(0, steps) / 10_000) };
}

/**
 * "To send back" and "Sent back": `total` is the store's own sum of every payment to send back (the late payments and the paid plays); `sent` are the
 * ones marked sent. What is still to send back is the total less those, so a store's sum over every late payment stays the base (the list of orders
 * has a cap; the sum has none). Pure.
 */
export function sendBackTotals(total: Money, sent: readonly { xno: string; usd: string }[]): { sendBack: Money; sentBack: Money } {
  const sentBack = moneyOf(sent.map((x) => ({ amountRaw: rawOfXno(x.xno) ?? "0", usd: x.usd })));
  return { sendBack: minus(total, sentBack), sentBack };
}

/** A send FROM the game's own address that the unmatched read saw on the chain: to whom, how much (raw), when the node saw it, and whether the read paired it with an unmatched payment (it answers that one). */
export type ChainSend = { to: string; amountRaw: string; at: number | null; paired?: boolean };

const ADDRESS = /^(?:nano|xrb)_[13][13456789abcdefghijkmnopqrstuwxyz]{59}$/;

/** The sends of an unmatched read's answer (`sends`), the good ones only: an address, a raw amount that is not 0, a time or null. Anything else is dropped. */
export function chainSends(answer: unknown): ChainSend[] {
  const list = answer && typeof answer === "object" && (answer as { read?: unknown }).read === true ? (answer as { sends?: unknown }).sends : undefined;
  if (!Array.isArray(list)) return [];
  const out: ChainSend[] = [];
  for (const s of list as Record<string, unknown>[]) {
    if (!s || typeof s !== "object" || typeof s.to !== "string" || !ADDRESS.test(s.to) || !isRawText(s.amountRaw) || BigInt(s.amountRaw) === 0n) continue;
    const at = typeof s.at === "number" && Number.isFinite(s.at) && s.at > 0 ? s.at : null;
    out.push({ to: s.to.replace(/^xrb_/, "nano_"), amountRaw: s.amountRaw, at, paired: s.paired === true });
  }
  return out;
}

/**
 * The payments to send back that the chain shows as sent, for the automatic mark (by "chain"). Only when the data makes it safe:
 *  - the payment has no mark at all (a payment the owner marked, or undid, is the owner's: the chain never changes it);
 *  - exactly ONE order is a payment of that amount by that payer: the payment itself. Two (two late payments of one amount, or a late payment and a sale
 *    of the same amount, which the owner may have refunded) make any send ambiguous, so none of them is marked: the owner's key decides. So one send
 *    can never mark two payments;
 *  - a send from the game's address to that payer, of exactly that amount, seen at or after the payment (both times known), and not one that the read
 *    paired with an unmatched payment (that send answered the unmatched one).
 * `orders` are the other orders that could be the one a send answers (the summary's list: paid and paid late). Returns the ids to mark and the time of
 * the first such send. Pure.
 */
export function chainSent(
  items: readonly { orderId: string; payer: string | null; xno: string; paidAt: number | null }[],
  orders: readonly { id: string; status: string; payer: string | null; xno: string }[],
  marks: ReadonlyMap<string, SentMark>,
  sends: readonly ChainSend[],
): { id: string; at: number }[] {
  const key = (payer: string, xno: string) => `${payer}|${xno}`;
  const who = new Map<string, Set<string>>();
  const add = (payer: string | null, xno: string, id: string) => {
    if (!payer || payer === FORGOTTEN) return;
    const k = key(payer, xno);
    (who.get(k) ?? who.set(k, new Set()).get(k)!).add(id);
  };
  for (const x of items) add(x.payer, x.xno, x.orderId);
  for (const o of orders) if (o.status === "paid" || o.status === "paid_late") add(o.payer, o.xno, o.id);
  const out: { id: string; at: number }[] = [];
  for (const x of items) {
    if (marks.has(x.orderId) || x.paidAt === null || !x.payer || who.get(key(x.payer, x.xno))?.size !== 1) continue;
    let first: number | null = null;
    for (const s of sends) {
      if (s.paired || s.at === null || s.to !== x.payer || xnoText(s.amountRaw) !== x.xno || s.at < x.paidAt) continue;
      if (first === null || s.at < first) first = s.at;
    }
    if (first !== null) out.push({ id: x.orderId, at: first });
  }
  return out;
}

// ---- the setup facts and the notes ----

/**
 * The warning lines that the kit writes (the shop's `status()` of "@nano133/nanoterra/shop/worker"), and the ones the game starter writes and every
 * game copied word for word, each with its code. A line that matches none of these is the game's own: it gets no code. A test pins the kit's lines
 * against the shop's real `status()`, so a change of those words there fails here.
 */
export const KIT_NOTES: readonly (readonly [NoteCode, string | RegExp])[] = [
  ["test_mode", "Test mode is on (TEST_MODE). Pay screens say TEST MODE: DO NOT PAY."],
  ["no_address", "Test mode: no receive address is set."],
  ["no_turnstile", "Turnstile is OFF: set both TURNSTILE_SITE_KEY and the secret TURNSTILE_SECRET."],
  ["no_turnstile", "Turnstile is OFF: sign-in and orders are not checked for bots. Add a free Turnstile widget (see README)."],
  ["no_node_key", "No NODE_API_KEY: payments are checked on public Nano nodes only, which promise no uptime."],
  ["no_nanoterra_id", `Friends list: add "nanoterraId" to game.config.json (your game's id on Nanoterra) after Nanoterra lists your game.`],
  ["paid_late", /^(?:1 payment came late\. Send it back|[1-9]\d{0,8} payments came late\. Send each one back) by hand from your wallet \(see "Paid late"\)\.$/],
  ["rounds_back", /^(?:1 paid round goes back to its payer\. Send it back|[1-9]\d{0,8} paid rounds go back to their payers\. Send each one back) by hand from your wallet \(see "To send back"\)\.$/],
];

/** The status's warnings as data, in the same order: each line word for word, with the code of the kit's line it is (none for the game's own). */
export function notesOf(warnings: unknown): AdminNote[] {
  if (!Array.isArray(warnings)) return [];
  return warnings
    .filter((w): w is string => typeof w === "string")
    .map((text) => {
      const hit = KIT_NOTES.find(([, line]) => (typeof line === "string" ? line === text : line.test(text)));
      return hit ? { code: hit[0], text } : { text };
    });
}

/**
 * The setup facts. A fact the game states in its status wins (`turnstile`, and `nodeKey` and `nanoterraId` for a game that gives them); else it is read
 * from the codes of the kit's own lines, so a game that only passes the shop's status changes nothing. `nanoterraId` is false only while the game says
 * that its id is missing (the starter says so only while its friends list is Nanoterra's).
 */
export function setupOf(status: Pick<AdminStatus, "testMode" | "turnstile" | "nodeKey" | "nanoterraId">, notes: readonly AdminNote[]): SetupFacts {
  const has = (code: NoteCode) => notes.some((n) => n.code === code);
  return {
    testMode: status.testMode === true,
    turnstile: typeof status.turnstile === "boolean" ? status.turnstile : !has("no_turnstile"),
    nodeKey: typeof status.nodeKey === "boolean" ? status.nodeKey : !has("no_node_key"),
    nanoterraId: typeof status.nanoterraId === "boolean" ? status.nanoterraId : !has("no_nanoterra_id"),
  };
}
