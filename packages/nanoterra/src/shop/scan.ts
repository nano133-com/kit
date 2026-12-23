// The payment scan (the game starter's src/worker/sweep.ts): one look at the creator's address settles every held order at once. It READS the ledger and
// writes only the store: no key, no send. (The starter calls it "sweep"; it moves no money, unlike @nano133/checkout's sweep.)
//
// A player's pay screen asks for it every 5 seconds, the admin page on "Check payments now", a cron every 10 minutes (for a player who paid and closed
// the page), and a game with no cron asks with `touch` from its own routes. The whole game starts at most one scan every SCAN_GAP_MS, and none when
// no order is held.
//
// What one scan reads (since 0.33.0). A node gives the payments that WAIT on an address (no wallet received them yet) in the order of their hashes,
// not newest first, and the kit never receives. So a first read of FIRST entries is not enough when the creator's wallet has many waiting payments:
// a new one can be absent from every answer. When the first read comes back full, the scan reads on in pages (the `offset` of `receivable`, by amount
// with `sorting`), up to WAITING_MAX entries. The received payments (the address's history, newest first) are read on the same way with `head`, back to
// the oldest held order's start, up to HISTORY_MAX entries. A list that was not read to its end (the bounds, a node that gives the same page again, a
// page that no node answered) is named in the result's `full`, and what WAS read is settled all the same. The payments of the two first reads are
// checked and settled BEFORE any later page is asked, and a node that refuses a page is not put to rest: it still answers for the sends it gave. For the waiting list the repair is the creator's: the wallet receives the payments, and that list is short again.
//
// A second node (since 0.33.0). A node that answers but is behind the network gives old lists with no error, so the next node was never asked and a
// payment stayed unseen. In the first SECOND_NODE_MS of each minute, a scan that read both lists to their end and left an order unpaid asks the lists
// again with another node first. A cron's run falls there, and so does a check of an open pay screen. The node it believes is one of the game's own
// list, as in a failover; but when the first node knows the send too, its time for it counts as well (a node that caught up a moment ago gives old
// sends a new time).
//
// The most one scan asks: 14 list reads in a pass (5 of the waiting list, 4 more when its pages start again, 5 of the history), so 28 with the second
// node, and a `block_info` for each new candidate. Most scans make 2 or 4 list reads.

import { candidates, checkSend, CLOCK_SLACK_MS } from "./match.js";
import { NodeDown, rpc, type NanoNode, type RpcOptions } from "./nodes.js";
import { smallestAmount } from "./orders.js";
import { kindOf, looksOf, type ShopOrder, type ShopStore } from "./store.js";

export const SCAN_GAP_MS = 4000;
/** The entries the first read of each list asks for: most scans need no more. A read that gives fewer has reached the list's end. */
const FIRST = 50;
/** A later page of the waiting payments, and how many such pages one scan reads. */
const WAITING_PAGE = 250;
const WAITING_PAGES = 4;
/** The most waiting payments one scan reads. */
export const WAITING_MAX = WAITING_PAGE * WAITING_PAGES;
/** A later page of the history, and how many such pages one scan reads. */
const HISTORY_PAGE = 250;
const HISTORY_PAGES = 4;
/**
 * The most history entries one scan reads. It is more than WAITING_MAX on purpose: a wallet that receives every waiting payment at once puts that many
 * new entries on top of a payment it received a moment before.
 */
export const HISTORY_MAX = FIRST + HISTORY_PAGE * HISTORY_PAGES;
/**
 * The part of each minute in which a scan that left an order unpaid asks a second node. A pay screen checks 5 seconds after each answer, so one of
 * its checks starts in any 10 seconds.
 */
export const SECOND_NODE_MS = 10_000;

export type ScanResult = {
  scanned: boolean;
  /**
   * The orders this scan settled. `twice`: the looks of a paid order that its player owned already (another order gave them before), so this payment
   * gave nothing for them: the creator sends that part back by hand, and `hash` is the payment's block (the admin's Sales finds a sale by it).
   */
  settled: { id: string; status: string; twice?: string[]; hash?: string }[];
  error?: string;
  /**
   * The list that this scan did not read to its end (since 0.33.0), so a payment in it can be missed: `"waiting"` (the payments that no wallet
   * received yet: WAITING_MAX or more of them, or a node that gave no further page; the creator's wallet receives them, and the list is short
   * again), `"received"` (the address's history: HISTORY_MAX or more entries since the oldest held order's start, or no further page), or `"both"`.
   */
  full?: "waiting" | "received" | "both";
};

/** A confirmed send never changes: its answer is kept for an hour (in this copy of the server). */
const blockCache = new Map<string, { info: Record<string, any>; until: number }>();

async function blockInfo(nodes: readonly NanoNode[], hash: string, o: RpcOptions, now: number, keep: boolean) {
  const hit = blockCache.get(hash);
  if (hit && hit.until > now) return hit.info;
  const { answer } = await rpc(nodes, { action: "block_info", hash, json_block: "true" }, o);
  if (keep && answer && (answer.confirmed === "true" || answer.confirmed === true)) {
    if (blockCache.size > 500) blockCache.clear();
    blockCache.set(hash, { info: answer, until: now + 3_600_000 });
  }
  return answer;
}

const HASH = /^[0-9A-F]{64}$/i;

/** What one list gave: the sends of the amounts asked for (hash to amount), and whether the list was NOT read to its end. */
type Read = { found: Map<string, string>; full: boolean };

/** One RPC call on a pass's nodes. */
type Ask = (body: Record<string, unknown>) => ReturnType<typeof rpc>;
const waitingBody = (address: string, threshold: string) => ({ action: "receivable", account: address, threshold, source: "true" });

/**
 * The waiting payments of `amounts`. Only amounts a held order asks for count (`threshold`): small sends ("dust") cannot push a payment out of the
 * list. `first` is the answer of the read that every scan made before 0.33.0. When it is full, the pages start again at the top with `sorting` (by amount, where `offset` counts the listed entries exactly); a node that sorts nothing still skips
 * only entries that were read.
 */
async function readWaiting(ask: Ask, address: string, threshold: string, amounts: Set<string>, first: unknown): Promise<Read> {
  const found = new Map<string, string>();
  const take = (answer: unknown): string[] => {
    for (const [hash, amount] of candidates(answer, null, amounts)) found.set(hash, amount);
    const blocks = (answer as { blocks?: unknown } | null)?.blocks;
    return blocks && typeof blocks === "object" && !Array.isArray(blocks) ? Object.keys(blocks).filter((h) => HASH.test(h)).map((h) => h.toUpperCase()) : [];
  };
  if (take(first).length < FIRST) return { found, full: false };

  let seen = new Set<string>();
  /** The node whose pages these are (its address). */
  let source = "";
  /** That node gave a page of the whole count asked, so it cuts no answer short: a shorter page from it is the list's end. */
  let whole = false;
  /** The pages were started again once, because another node answered in the middle. */
  let again = false;
  for (let page = 0; page < WAITING_PAGES; page++) {
    let got: Awaited<ReturnType<typeof rpc>>;
    try {
      // The first page names no `offset`: one public node refuses the text "0" there ("Invalid 'offset' value"), and none needs it.
      got = await ask({ ...waitingBody(address, threshold), count: String(WAITING_PAGE), sorting: "true", ...(seen.size ? { offset: String(seen.size) } : {}) });
    } catch (e) {
      // No node answered this page (a node that knows no `sorting`, a rate limit). What was read stays.
      if (!(e instanceof NodeDown)) throw e;
      break;
    }
    if (page && got.url !== source) {
      // Another node answered than the one before: its list can differ, and the offset counts in the other one's. Read its pages from the top, one time.
      if (again) break;
      again = true;
      seen = new Set();
      whole = false;
      page = -1;
      continue;
    }
    source = got.url;
    const hashes = take(got.answer);
    const before = seen.size;
    for (const h of hashes) seen.add(h);
    // Fewer than a first read's worth: the list's end. (Not "fewer than asked": a node, or a proxy before it, may give less than a large count. Only
    // a node that already gave the whole count is believed when its page is shorter.) A list that ends below the full first read is another node's
    // shorter one: it does not say what follows in the first node's.
    if (hashes.length < FIRST || (whole && hashes.length < WAITING_PAGE)) return { found, full: seen.size < FIRST };
    if (hashes.length >= WAITING_PAGE) whole = true;
    // Nothing new: this node knows no `offset`, and gave the same entries again.
    if (seen.size === before) break;
  }
  return { found, full: true };
}

/**
 * The received payments of `amounts`: the address's history, newest first, back to `floor` (the oldest held order's start, less the clock allowance:
 * a receive the node saw before that received a send from before every held order). `first` is the answer of its first read.
 */
async function readReceived(ask: Ask, address: string, amounts: Set<string>, floor: number, first: Record<string, any> | null): Promise<Read> {
  const found = new Map<string, string>();
  let head: string | null = null;
  let lastFirst = "";
  for (let page = 0; page <= HISTORY_PAGES; page++) {
    let answer = first;
    if (page) {
      try {
        ({ answer } = await ask({ action: "account_history", account: address, count: String(HISTORY_PAGE), raw: "true", head }));
      } catch (e) {
        // A later page that no node answered: what was read stays.
        if (!(e instanceof NodeDown)) throw e;
        break;
      }
    }
    // A new address has no history yet: the node answers "Account not found" (null here). On a later page, "not found" is a node that does not have
    // the block named as the page's start: not the chain's start.
    if (page && !answer) break;
    for (const [hash, amount] of candidates(null, answer, amounts)) found.set(hash, amount);
    const list: Record<string, unknown>[] = Array.isArray(answer?.history) ? answer.history : [];
    const previous = typeof answer?.previous === "string" && HASH.test(answer.previous) ? answer.previous : null;
    // The chain's start, or a short first read from a node that names no `previous`.
    if (!previous || !list.length) return { found, full: false };
    const reached = list.some((e) => {
      const at = Number(e?.local_timestamp) * 1000;
      return Number.isFinite(at) && at > 0 && at < floor;
    });
    if (reached) return { found, full: false };
    // The same page again: this node knows no `head`.
    const firstHash = String(list[0]?.hash ?? "");
    if (page && firstHash === lastFirst) break;
    lastFirst = firstHash;
    head = previous;
  }
  return { found, full: true };
}

export type ScanOptions = {
  /** The creator's address (a checked one: `payeeOf`). Null: no scan. */
  address: string | null;
  /** The nodes to ask (`nodesFor`). */
  nodes: readonly NanoNode[];
  /** The time now in ms (default Date.now()). */
  at?: number;
  rpc?: RpcOptions;
};

/** Scans the creator's address once and settles the held orders it pays. Fails closed: when the nodes cannot be read, nothing is credited. */
export async function scanPayments(store: ShopStore, opts: ScanOptions): Promise<ScanResult> {
  const now = opts.at ?? Date.now();
  const o: RpcOptions = opts.rpc ?? {};
  await store.tidy(now);
  const address = opts.address;
  if (!address) return { scanned: false, settled: [] };
  const held = await store.held();
  if (!held.length) return { scanned: false, settled: [] };
  if (!(await store.claimScan(now, SCAN_GAP_MS))) return { scanned: false, settled: [] };

  const settled: ScanResult["settled"] = [];
  const byAmount = new Map<string, ShopOrder>(held.map((h) => [h.amount, h]));
  const floor = Math.min(...held.map((h) => h.createdAt)) - CLOCK_SLACK_MS;
  /** The list that the first pass did not read to its end. */
  let full: ScanResult["full"];

  /**
   * One read of both lists on `nodes` (in that order), and the settle of what it finds. `witness`: a node whose own time for a send counts too.
   * Returns the lists that were not read to their end, and the addresses of the nodes that answered a list, the first one first.
   */
  async function pass(nodes: readonly NanoNode[], witness: readonly NanoNode[] = []): Promise<{ waiting: boolean; received: boolean; asked: string[] }> {
    const asked = new Set<string>();
    const ask: Ask = async (body) => {
      const r = await rpc(nodes, body, o);
      asked.add(r.url);
      return r;
    };
    // The later pages: a node that gave one gives the next, and one that refuses a page keeps its place for everything else.
    let pager = "";
    const askPage: Ask = async (body) => {
      const r = await rpc([...nodes.filter((n) => n.url === pager), ...nodes.filter((n) => n.url !== pager)], body, { ...o, noRest: true });
      asked.add((pager = r.url));
      return r;
    };
    const amounts = new Set(byAmount.keys());
    const threshold = smallestAmount([...byAmount.values()])!;
    // The two reads that every scan made before 0.33.0. They alone fail closed (they throw when no node answers).
    const w = (await ask({ ...waitingBody(address!, threshold), count: String(FIRST) })).answer;
    const h = (await ask({ action: "account_history", account: address, count: String(FIRST), raw: "true" })).answer;
    const early = candidates(w, h, amounts);
    await settleFound(early, nodes, witness);
    // Every order is paid: nothing is left to look for.
    if (!byAmount.size) return { waiting: false, received: false, asked: [...asked] };
    const waiting = await readWaiting(askPage, address!, threshold, amounts, w);
    const received = await readReceived(askPage, address!, amounts, floor, h);
    await settleFound(new Map([...waiting.found, ...received.found].filter(([hash]) => !early.has(hash))), nodes, witness);
    return { waiting: waiting.full, received: received.full, asked: [...asked] };
  }

  /** Checks each payment found (hash to amount) and settles the order it pays. */
  async function settleFound(found: Map<string, string>, nodes: readonly NanoNode[], witness: readonly NanoNode[]): Promise<void> {
    if (!found.size) return;
    // A payment that already paid (or was recorded for) an order never counts again.
    const used = await store.usedHashes([...found.keys()]);
    for (const [hash, amount] of found) {
      if (used.has(hash)) continue;
      const order = byAmount.get(amount);
      if (!order) continue;
      const info = await blockInfo(nodes, hash, o, now, !witness.length);
      if (!info) continue;
      const verdict = checkSend(info, address!, order.amount, order.createdAt);
      if (verdict.kind !== "paid") continue;
      // The earlier of the two nodes' times: before the order, it is not this order's payment; before the order's end, it is not late.
      const seenMs = Math.min(verdict.seenMs, witness.length ? await witnessed(witness, hash) : Infinity);
      if (seenMs < order.createdAt - CLOCK_SLACK_MS) continue;
      // The looks this player owns before the settle: a paid order gives nothing for them (the store gives a look once). The read only names them
      // for the creator: when it fails, the settle goes on and names none.
      let had: Set<string> | null = null;
      if (kindOf(order) === "look") {
        try {
          had = new Set(await store.owned(order.player));
        } catch {
          had = null;
        }
      }
      const result = await store.settle(order, { hash, payer: verdict.payer, seenMs }, now);
      if (result === "paid" || result === "paid_late") {
        const owned = had;
        const twice = result === "paid" && owned ? looksOf(order).filter((id) => owned.has(id)) : [];
        settled.push({ id: order.id, status: result, ...(twice.length ? { twice, hash } : {}) });
        byAmount.delete(amount);
      }
    }
  }

  /** When the witness saw this send (ms). Infinity when it does not know the send or does not answer: then it says nothing. 0 when it
   * keeps no time for it: such a send cannot be shown to be newer than an order. */
  async function witnessed(witness: readonly NanoNode[], hash: string): Promise<number> {
    try {
      const { answer } = await rpc(witness, { action: "block_info", hash, json_block: "true" }, o);
      return answer ? Number(answer.local_timestamp) * 1000 || 0 : Infinity;
    } catch (e) {
      if (!(e instanceof NodeDown)) throw e;
      return Infinity;
    }
  }

  try {
    const cut = await pass(opts.nodes);
    full = cut.waiting && cut.received ? "both" : cut.waiting ? "waiting" : cut.received ? "received" : undefined;
    // The second node. Not after a cut list: another node cuts it too, and that scan made many calls already.
    if (byAmount.size && !full && now % 60_000 < SECOND_NODE_MS) {
      // By address (two nodes may have one name): the nodes that gave no list yet, then those that gave a part, and the first to answer last.
      const first = cut.asked[0]!;
      const rank = (n: NanoNode) => (n.url === first ? 2 : cut.asked.includes(n.url) ? 1 : 0);
      const others = [...opts.nodes].sort((a, b) => rank(a) - rank(b));
      // With no other node there is no second read. A list it cuts is not named: the first node's was read to its end.
      if (others[0]!.url !== first) {
        try {
          await pass(others, opts.nodes.filter((n) => n.url === first));
        } catch (e) {
          // No other node answered: the first read stands. A fault of the store is not this: it goes on to the result.
          if (!(e instanceof NodeDown)) throw e;
        }
      }
    }
    return { scanned: true, settled, ...(full ? { full } : {}) };
  } catch (e) {
    // Fail closed: nothing is credited when the nodes cannot be read. The next scan tries again.
    return { scanned: false, settled, error: e instanceof Error ? e.message : String(e), ...(full ? { full } : {}) };
  }
}

/** For tests: forget the kept send blocks. */
export function forgetBlocks(): void {
  blockCache.clear();
}
