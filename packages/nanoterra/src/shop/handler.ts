// The routes of the shop, on the Web `Request` and `Response` types (a Worker, Firebase Functions, Node). The same paths and answers as the game
// starter's Worker, so its page keeps working:
//
//   POST {base}               { lookId, turnstile? }  a new order for a look: 201 and the pay view (or 200 and the same open order again)
//                             { lookIds, turnstile? } one order for SEVERAL looks (2 to MAX_LOOKS_PER_ORDER, each for sale and not owned yet): one amount,
//                                                     the sum of their prices, and one payment gives every one of them. Its pay view's `lookId` is the
//                                                     ids sorted and joined with "+", and `lookIds` lists them
//                             { playId, turnstile? }  the same for a play (a round, a level, a life or a continue, used once): exactly one of the two ids
//   GET  {base}/{id}          the pay view of the player's own order
//   POST {base}/{id}/check    scans for payments first (at most one scan for the whole game every 4 s), then the pay view
//   GET  {playsBase}          { plays: [{ playId, ready, forSale }] }: how many paid credits of each play wait for the player's use, and whether an order
//                             of it can be made now (the creator's Legal card)
//   POST {playsBase}/use      { playId, ref }: the round's start uses one credit, once for each ref: 200 { used: true, again }, 402 none is ready,
//                             409 the ref used another play, 400 a bad ref (1 to 64 letters, digits, ":", "_" or "-")
//   POST {playsBase}/adult    { adult: true }: the player says "I am 18 or older" (the Legal card's "Paid rounds for 18 and up only"): 200 { adult: true },
//                             kept for the player until "Delete my data"
//
// The creator's Legal card (the admin's settings: `legal`, from loadLegal) rules every order of a play, and writes nothing when it refuses one: 403 with
// `reason` "owner" outside test mode until the owner confirmed "You are responsible for the laws where you sell."; 403 `reason` "not_for_sale" for a
// life or a continue while "Sell an extra life or a continue" is off (credits already paid stay usable); 403 `needs` "age" while "Paid rounds for 18 and
// up only" is on and the player has not said yes. A play's order answer (201, or 200 for the same order) adds `refund` { days, text }: the creator's
// words, shown before any step of the pay sheet. Looks are not affected.
//
// `base` is "/api/orders" (the starter's), `playsBase` "/api/plays". The pay view is the order ({ id, lookId, usd, amount, status, createdAt, expiresAt })
// with `xno` (the amount as XNO text), `test`, `prices` (the feeds' names) and, ONLY outside test mode, `address` and `uri` (the nano: link with the exact
// raw amount); a play's order adds `kind: "play"` and `playId`.
//
// A play is used at the START of a round, never at the buy: a round that could not start costs nothing. The use's answer carries only `used` and `again`:
// nothing about the round (no number, no level, no bonus). A game whose server starts its rounds calls `use(player, playId, ref)` from its own route.
// "again" never expires: the same ref answers it for good, so the game's server keeps its own map of ref to round and never starts a round twice.
//
// The player is the game's own signed-in player (`player(request)`): a visitor who is not signed in gets 401, and another player's order looks like no
// order at all (404), and another player's credit like none. A POST must come from the game's own page. The server decides every price: the browser
// sends a look's or a play's id and nothing else.
//
// TEST MODE: with no payee (none, the example address, or a wrong checksum) or `testMode: true`, the answer carries NO address and NO link, and the page
// shows "TEST MODE: DO NOT PAY". A payment to an address nobody holds the key for is lost for good.

import { fail, json, memoryLimiter, readLimited, sameOrigin } from "../admin/http.js";
import { checkLooks, usdDecimals, type Look } from "../looks/look.js";
import { checkPlays, PLAY_WAIT_DAYS, type Play } from "../looks/play.js";
import { DEFAULT_LEGAL, LIFE_USES, refundText, type LegalState } from "../admin/legal.js";
import { payeeOf } from "./address.js";
import { nanoUri, priceRaw, xnoText } from "./amount.js";
import { PUBLIC_NODES, type Fetch, type NanoNode, type RpcOptions } from "./nodes.js";
import { MAX_OPEN_PER_PLAYER, ORDER_ID_PATTERN, ShopBusy, orderView, reserveOrder } from "./orders.js";
import { PRICE_FEEDS, usdPerXno, type PriceFeed } from "./price.js";
import { MAX_READY_PER_PLAY, USE_REF_PATTERN } from "./plays.js";
import { scanPayments, type ScanResult } from "./scan.js";
import { joinLooks, kindOf, looksOf, MAX_LOOKS_PER_ORDER, type OrderStatus, type ReadyCredits, type ShopOrder, type ShopStore } from "./store.js";

/** What the pay screen gets. `address` and `uri` are there only outside test mode. */
export type PayView = {
  id: string;
  lookId: string;
  /** Only on an order of several looks: their ids (`lookId` is these, sorted and joined with "+"). */
  lookIds?: string[];
  /** Only on a play's order: "play", and the play's id (the same as `lookId`). */
  kind?: "play";
  playId?: string;
  /** Only on the answer that makes (or gives again) a play's order: the creator's refund rule, the words with the days filled in. */
  refund?: { days: number; text: string };
  usd: string;
  amount: string;
  status: OrderStatus;
  /**
   * Only on an order's own view (GET and the check), and only when its player owns one of its looks already, by another order: those looks. The order
   * is then "expired" for the player, whatever its clock says: a payment of it would give nothing for them (since 0.33.0).
   */
  owned?: string[];
  createdAt: number;
  expiresAt: number;
  xno: string;
  test: boolean;
  address?: string;
  uri?: string;
  prices: string[];
};

export type ShopHandlerOptions = {
  store: ShopStore;
  /** The game's looks (looks.json as it was read). They are checked with `checkLooks`: a bad file throws here, before any sale. */
  catalogue: unknown;
  /**
   * The game's plays (plays.json as it was read), or none: the game sells looks only. They are checked with `checkPlays` (no play takes a look's id): a bad
   * file throws here, before any sale. A D1 store sells plays only with the plays' migration (it reads the schema; `{ plays: true }` says so).
   */
  plays?: unknown;
  /**
   * The creator's Legal card (the admin's settings), read at each order of a play and each read of the plays: `() => loadLegal(adminStore)` from
   * "@nano133/nanoterra/admin". None, or a fault: the careful defaults (DEFAULT_LEGAL: 18 and up, no life or continue, no owner's confirmation, so no
   * play order outside test mode). Never read for a look.
   */
  legal?: () => Promise<LegalState> | LegalState;
  /** The creator's Nano address: payments go straight there. Null, the example address or one with a wrong checksum keeps test mode on. */
  payee: string | null | undefined;
  /** True keeps test mode on with a real address (the starter's TEST_MODE). */
  testMode?: boolean;
  /** The game's signed-in player of this request (its own id: the starter's is the Nano address), or null. Never the admin's login. */
  player(request: Request): Promise<string | null>;
  /** Where the routes are. Default "/api/orders". */
  base?: string;
  /** Where the plays' routes are. Default "/api/plays". */
  playsBase?: string;
  /** The nodes that check payments (`nodesFor`). Default: the public nodes. */
  nodes?: readonly NanoNode[];
  /** The price feeds and the `fetch` that reads them. Default: CoinGecko, Kraken and KuCoin, the page's fetch. */
  rate?: { feeds?: readonly PriceFeed[]; fetch?: Fetch };
  /** For the scan's node calls (a test gives its own fetch and timeouts). */
  rpc?: RpcOptions;
  /**
   * A limiter for new orders, uses and yeses: false means "too many". Default: a fixed window in memory, SHOP_LIMITS. A key may hold a player's id
   * ("use|<player>", "adult|<player>", "order|<player>" with no `visitor` hook): a limiter that STORES its keys keeps a hash of them (createShop's
   * does: `limitKey` in "/shop/d1").
   */
  limit?: (key: string, limit: number, windowMs: number, now: number) => boolean | Promise<boolean>;
  /** A keyed hash of the visitor's IP address (never the address), used as the limit's key and kept nowhere else; null or no hook: the player's id. */
  visitor?: (request: Request) => Promise<string | null>;
  /** The person check (Turnstile): true when `token` passes. No hook: no check. The starter's checks `body.turnstile` with Cloudflare. */
  personCheck?: (token: unknown, request: Request) => Promise<boolean>;
  /** The time now in ms. Default Date.now. */
  now?: () => number;
  /**
   * Told about a fault (a store, a node). The player gets a plain 500 and never sees it. With no hook the fault's message goes to `console.error`
   * (since 0.33.0), so a scan that fails, a full list or a look paid twice leaves a line in the server's log.
   */
  onError?: (e: unknown) => void;
};

export const SHOP_LIMITS = {
  /** New orders of one visitor (the starter's: 10 in 10 minutes). */
  order: { limit: 10, windowMs: 10 * 60_000 },
  /** Uses of one player (a round start each). */
  use: { limit: 60, windowMs: 60_000 },
  /** "I am 18 or older" of one player. */
  adult: { limit: 10, windowMs: 10 * 60_000 },
  /** The biggest body of a POST. */
  bodyMax: 8192,
} as const;

/**
 * What a use did. `used`: the round may start (`again`: this ref used its credit before, the same answer again). Else `why`: "none" (no credit of the
 * play is ready), "other-play" (this ref used a credit of another play), "no-play" (no such play) or "bad-ref".
 */
export type UseAnswer = { used: true; again: boolean } | { used: false; why: "none" | "other-play" | "no-play" | "bad-ref" };

export type ShopHandler = {
  base: string;
  playsBase: string;
  /** The answer for a request under `base` or `playsBase`, or null when it is not one of the shop's routes. */
  handle(request: Request): Promise<Response | null>;
  /** One payment scan now (the cron's and the admin's "Check payments now"). */
  scan(at?: number): Promise<ScanResult>;
  /**
   * A payment scan from a route of the game's own (since 0.33.0), for a game with no cron trigger: a player who paid and closed the page is found
   * when anyone next opens the game. Call it where a page load ends (the starter's GET /api/me): `shop.touch(ctx)` on a Cloudflare Worker (the scan
   * runs after the answer, through `ctx.waitUntil`), or `void shop.touch()`. It never throws and never slows the answer. One copy of the server
   * starts at most one such scan in TOUCH_GAP_MS (also when the game makes a new shop for each request), it asks no node when no order is held or
   * in test mode, and the whole game still makes one scan in each SCAN_GAP_MS. It is no cron: a payment that nobody's page load finds inside the
   * order's hold matches no order.
   */
  touch(ctx?: { waitUntil(promise: Promise<unknown>): void }): Promise<void>;
  /** The looks a paid order gave this player (the free looks are everyone's and are not listed). */
  owned(player: string): Promise<string[]>;
  /** The pay view of an order (for a game's own route). */
  payView(order: ShopOrder, now?: number): PayView;
  /** How many credits of each play wait for this player's use (every play of plays.json, 0 when none). */
  ready(player: string, now?: number): Promise<ReadyCredits[]>;
  /**
   * Uses one credit of this play for the round `ref`, once (for a game's own round route; the player is the signed-in one). A ref answers "again" for
   * good, also days later: a game server that starts its rounds keeps its own map of ref to round, and starts the round of a ref only once.
   */
  use(player: string, playId: unknown, ref: unknown, now?: number): Promise<UseAnswer>;
  /** Why an order of this play is refused now (the Legal card), or null: it can be made. */
  refusal(player: string, playId: unknown): Promise<PlayRefusal | null>;
  /** The payee the shop uses (checked), or null. */
  readonly payee: string | null;
  /** Whether pay screens are in test mode. */
  readonly testMode: boolean;
};

/** Why the Legal card refuses an order of a play: the status, the words, and `reason` or `needs` for the page. */
export type PlayRefusal = { status: 403; error: string; reason?: "owner" | "not_for_sale"; needs?: "age" };

const sharedLimit = memoryLimiter();
/** A list that a scan did not read to its end is reported at most once in this time, for each receive address and each list. */
const FULL_SAID_MS = 10 * 60_000;
/** One copy of the server starts at most one `touch` scan in this time, for each receive address. It stands in for a cron of 10 minutes. */
export const TOUCH_GAP_MS = 30_000;
/**
 * When a cut list was last reported and when `touch` last ran, by receive address, in this copy of the server. They are here and not in the handler:
 * a Worker makes a new handler for each request (`createShop(env, ...)`), and a time kept there would never be read again.
 */
const fullSaid = new Map<string, number>();
const touched = new Map<string, number>();
const FULL_WORDS = {
  waiting: "payment scan: the waiting payments were not read to their end, and a new one can be missed. Open the wallet and receive them.",
  received: "payment scan: the address's history was not read back to the oldest waiting order: a payment that the wallet received since then can be missed.",
} as const;

export function createShopHandler(options: ShopHandlerOptions): ShopHandler {
  const base = options.base ?? "/api/orders";
  if (!base.startsWith("/") || base.length < 2 || base.endsWith("/")) throw new Error('base must start with "/" and not end with "/", like "/api/orders"');
  const playsBase = options.playsBase ?? "/api/plays";
  if (!playsBase.startsWith("/") || playsBase.length < 2 || playsBase.endsWith("/") || playsBase === base) throw new Error('playsBase must start with "/", not end with "/" and not be base, like "/api/plays"');
  const looks: Look[] = checkLooks(options.catalogue);
  const lookById = (id: unknown) => looks.find((l) => l.id === id);
  const plays: Play[] = options.plays === undefined || options.plays === null ? [] : checkPlays(options.plays, looks);
  const playById = (id: unknown) => plays.find((p) => p.id === id);
  const payee = payeeOf(options.payee);
  const testMode = payee === null || options.testMode === true;
  const now = options.now ?? (() => Date.now());
  const limit = options.limit ?? sharedLimit;
  const nodes = options.nodes ?? PUBLIC_NODES;
  const feeds = options.rate?.feeds ?? PRICE_FEEDS;
  const fetchRate: Fetch = options.rate?.fetch ?? ((i, init) => fetch(i, init));
  const store = options.store;
  const report = (e: unknown) => {
    try {
      if (options.onError) options.onError(e);
      else console.error(`@nano133/nanoterra/shop: ${e instanceof Error ? e.message : String(e)}`);
    } catch {
      // nothing more can be done
    }
  };

  const payView = (o: ShopOrder, at = now()): PayView => ({
    ...orderView(o, at),
    ...(kindOf(o) === "play" ? { kind: "play" as const, playId: o.lookId } : looksOf(o).length > 1 ? { lookIds: looksOf(o) } : {}),
    xno: xnoText(o.amount),
    test: testMode,
    ...(!testMode && payee ? { address: payee, uri: nanoUri(payee, o.amount) } : {}),
    prices: feeds.map((f) => f.name),
  });

  /** One payment scan, and its faults told where the server's faults go: every caller's (the check route, the cron, the admin's check, `touch`). */
  async function scan(at = now()): Promise<ScanResult> {
    const r = await scanPayments(store, { address: payee, nodes, at, rpc: options.rpc });
    if (r.error) report(new Error(`payment scan: ${r.error}`));
    // Money that needs the creator.
    for (const s of r.settled) if (s.twice?.length) report(new Error(`payment scan: order ${s.id} (block ${s.hash}) is paid, and its player owned ${s.twice.join(", ")} already: send that part back`));
    for (const list of ["waiting", "received"] as const) {
      if (r.full !== list && r.full !== "both") continue;
      const key = `${payee} ${list}`;
      // One line in FULL_SAID_MS, not one for each scan.
      if (at - (fullSaid.get(key) ?? -Infinity) < FULL_SAID_MS) continue;
      fullSaid.set(key, at);
      report(new Error(FULL_WORDS[list]));
    }
    return r;
  }

  function touch(ctx?: { waitUntil(promise: Promise<unknown>): void }): Promise<void> {
    const at = now();
    const sells = !testMode && payee !== null;
    const key = payee ?? "";
    if (at - (touched.get(key) ?? -Infinity) < TOUCH_GAP_MS) return Promise.resolve();
    touched.set(key, at);
    // With no payment to look for (test mode), the old orders are still cleaned up.
    const run = (sells ? scan(at) : store.tidy(at)).then(
      () => undefined,
      (e) => report(e),
    );
    try {
      ctx?.waitUntil(run);
    } catch (e) {
      report(e);
    }
    return run;
  }

  /**
   * An order's view as its player reads it now. An open order of looks is ended for a player who owns one of them already (another order gave it
   * meanwhile: a first pay sheet that was closed before it said "paid"): the sheet stops asking for a payment that would give nothing for that look.
   */
  async function viewNow(o: ShopOrder, at: number): Promise<PayView> {
    const view = payView(o, at);
    if (view.status !== "open" || kindOf(o) === "play") return view;
    const has = new Set(await store.owned(o.player));
    const owned = looksOf(o).filter((id) => has.has(id));
    if (!owned.length) return view;
    // Another request's scan can settle THIS order between the two reads, and then `owned` holds what it just gave. A store writes the status and the
    // looks in one step, so an order that is still open after the read of the looks did not give them.
    const again = payView((await store.order(o.id)) ?? o, at);
    return again.status === "open" ? { ...again, status: "expired", owned } : again;
  }

  /** The Legal card now: the game's own (the admin's settings), or the careful defaults. */
  async function legalNow(): Promise<LegalState> {
    if (!options.legal) return DEFAULT_LEGAL;
    try {
      return await options.legal();
    } catch (e) {
      report(e);
      return DEFAULT_LEGAL;
    }
  }
  /** What the Legal card says of a play apart from the player: null, or the refusal. */
  const shut = (play: Play, legal: LegalState): PlayRefusal | null =>
    !testMode && legal.lawsConfirmedAt === null
      ? { status: 403, error: "The owner has not turned paid rounds on yet.", reason: "owner" }
      : LIFE_USES.includes(play.use) && !legal.sellLives
        ? { status: 403, error: `This game does not sell a ${play.use} now.`, reason: "not_for_sale" }
        : null;
  async function refusalOf(player: string, play: Play, legal: LegalState): Promise<PlayRefusal | null> {
    return shut(play, legal) ?? (legal.adultsOnly && (await store.adult(player)) === null ? { status: 403, error: "Paid rounds are for players 18 and up.", needs: "age" } : null);
  }
  const refundOf = (legal: LegalState) => ({ days: legal.refundDays, text: refundText(legal) });

  async function readBody(req: Request): Promise<Record<string, unknown> | null> {
    const text = await readLimited(req, SHOP_LIMITS.bodyMax);
    if (text === null) return null;
    if (!text) return {};
    try {
      const v: unknown = JSON.parse(text);
      return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
    } catch {
      return null;
    }
  }

  /** How many credits of one play wait for this player now (each credit ends at its own time, fixed when it was paid). */
  const readyOf = async (player: string, play: Play, at: number) => (await store.credits(player, at)).find((r) => r.playId === play.id)?.ready ?? 0;

  async function ready(player: string, at = now()): Promise<ReadyCredits[]> {
    // One read, then each play's count. A credit of a play that left plays.json is not listed: it cannot be used (the admin lists it to send back).
    const all = plays.length ? await store.credits(player, at) : [];
    return plays.map((p) => ({ playId: p.id, ready: all.find((r) => r.playId === p.id)?.ready ?? 0 }));
  }

  async function playsList(player: string, at: number) {
    const list = await ready(player, at);
    const legal = plays.length ? await legalNow() : DEFAULT_LEGAL;
    return list.map((r) => ({ ...r, forSale: shut(playById(r.playId)!, legal) === null }));
  }

  async function use(player: string, playId: unknown, ref: unknown, at = now()): Promise<UseAnswer> {
    const play = playById(playId);
    if (!play) return { used: false, why: "no-play" };
    if (typeof ref !== "string" || !USE_REF_PATTERN.test(ref)) return { used: false, why: "bad-ref" };
    const r = await store.useCredit(player, play.id, ref, at);
    if (r.status === "none") return { used: false, why: "none" };
    // A ref names one use: the same ref for another play is not a second use.
    if (r.credit.playId !== play.id) return { used: false, why: "other-play" };
    return { used: true, again: r.status === "again" };
  }

  async function createOrder(req: Request, player: string, at: number): Promise<Response> {
    const body = await readBody(req);
    if (!body) return fail(400, "That request is not readable.");
    if (body.lookId !== undefined && body.playId !== undefined) return fail(400, "Send a lookId or a playId, not both.");
    if (body.lookIds !== undefined && (body.lookId !== undefined || body.playId !== undefined)) return fail(400, "Send lookIds alone, with no lookId and no playId.");
    // What is sold, and at what price: the server's, from the id alone.
    let item: { id: string; priceUsd: number; play: Play | null };
    let legal: LegalState | null = null;
    if (body.playId !== undefined) {
      const play = playById(body.playId);
      if (!play) return fail(400, "That play does not exist.");
      // The creator's Legal card, before anything is counted or written: a refused order writes nothing.
      legal = await legalNow();
      const no = await refusalOf(player, play, legal);
      if (no) return fail(no.status, no.error, no.reason ? { reason: no.reason } : { needs: no.needs });
      item = { id: play.id, priceUsd: play.priceUsd, play };
    } else if (body.lookIds !== undefined) {
      // Several looks in one order: each must be a look for sale, named once. The price is the sum of theirs, counted in steps of 0.0001 dollar (a price has at most 4 decimals).
      const ids: unknown[] = Array.isArray(body.lookIds) ? body.lookIds : [];
      const many = ids.map(lookById);
      if (ids.length < 1 || ids.length > MAX_LOOKS_PER_ORDER) return fail(400, `Send 1 to ${MAX_LOOKS_PER_ORDER} looks.`);
      if (many.some((l) => !l) || new Set(ids).size !== ids.length) return fail(400, "One of those looks does not exist, or is there twice.");
      const sold = many as Look[];
      if (sold.some((l) => l.priceUsd === 0)) return fail(400, "One of those looks is free: it is already yours.");
      item = { id: joinLooks(sold.map((l) => l.id)), priceUsd: sold.reduce((sum, l) => sum + Math.round(l.priceUsd * 10_000), 0) / 10_000, play: null };
    } else {
      const look = lookById(body.lookId);
      if (!look) return fail(400, "That look does not exist.");
      if (look.priceUsd === 0) return fail(400, "That look is free: it is already yours.");
      item = { id: look.id, priceUsd: look.priceUsd, play: null };
    }
    const visitor = options.visitor ? await options.visitor(req) : null;
    if (!(await limit(`order|${visitor ?? player}`, SHOP_LIMITS.order.limit, SHOP_LIMITS.order.windowMs, at))) return fail(429, "Too many orders. Wait a few minutes.");
    if (options.personCheck && !(await options.personCheck(body.turnstile, req))) return fail(403, "The person check failed. Try again.");
    if (!item.play) {
      const mine = await Promise.all(looksOf({ lookId: item.id }).map((id) => store.owns(player, id)));
      if (mine.some(Boolean)) return fail(409, mine.length > 1 ? "You already own one of these looks." : "You already own this look.");
    }
    // One waiting order per look or play: the same one comes back, with the same amount.
    const same = await store.openOrder(player, item.id, at + 60_000);
    const refund = legal ? { refund: refundOf(legal) } : {};
    if (same) return json({ ...payView(same, at), ...refund });
    if (item.play) {
      // The money that waits in credits stays small: the ready credits of the play and its open orders (each may still become one) stay under
      // MAX_READY_PER_PLAY. Separate reads, not one step (see MAX_READY_PER_PLAY): orders made at the same instant can pass together.
      const [readyNow, open] = await Promise.all([readyOf(player, item.play, at), store.countOpen(player, at, item.id)]);
      if (readyNow + open >= MAX_READY_PER_PLAY) {
        const uses = item.play.use === "life" ? "lives" : `${item.play.use}s`;
        return fail(409, readyNow >= MAX_READY_PER_PLAY ? `You have ${MAX_READY_PER_PLAY} ${uses} ready. Play one first.` : `You have ${MAX_READY_PER_PLAY} ${uses} ready or waiting for a payment. Play one first.`);
      }
    }
    if ((await store.countOpen(player, at)) >= MAX_OPEN_PER_PLAYER) return fail(429, "You have orders waiting. Pay one or wait until it ends.");
    const rate = await usdPerXno(store, fetchRate, at, feeds);
    if (!rate) return fail(503, "Prices are not available now. Try again later.");
    const price = priceRaw(item.priceUsd, rate.usd);
    if (!price) return fail(503, "Prices are not available now. Try again later.");
    try {
      const order = await reserveOrder(store, { player, lookId: item.id, ...(item.play ? { kind: "play" as const, useDays: item.play.useWithinDays ?? PLAY_WAIT_DAYS } : {}), usd: usdDecimals(item.priceUsd), rate: rate.usd, price, visitor: null, now: at });
      return json({ ...payView(order, at), ...refund }, 201);
    } catch (e) {
      if (e instanceof ShopBusy) {
        // Every amount of this price is held, for up to an order's time and its hold after: "in a minute" was not true.
        report(new Error(`order refused: every amount of ${usdDecimals(item.priceUsd)} dollars is held`));
        return fail(503, "Many players are paying this price right now. Try again later.");
      }
      throw e;
    }
  }

  async function usePlay(req: Request, player: string, at: number): Promise<Response> {
    // A game with no plays counts nothing.
    if (!plays.length) return fail(400, "That play does not exist.");
    if (!(await limit(`use|${player}`, SHOP_LIMITS.use.limit, SHOP_LIMITS.use.windowMs, at))) return fail(429, "Too many tries. Wait a minute.");
    const body = await readBody(req);
    if (!body) return fail(400, "That request is not readable.");
    const r = await use(player, body.playId, body.ref, at);
    // Only these two keys: the use says nothing about the round.
    if (r.used) return json({ used: true, again: r.again });
    if (r.why === "no-play") return fail(400, "That play does not exist.");
    if (r.why === "bad-ref") return fail(400, "That round id is not right.");
    if (r.why === "other-play") return fail(409, "That round id was used for another play.");
    return fail(402, `No ${playById(body.playId)!.use} is ready. Buy one first.`);
  }

  async function sayAdult(req: Request, player: string, at: number): Promise<Response> {
    if (!plays.length) return fail(400, "This game sells no rounds.");
    if (!(await limit(`adult|${player}`, SHOP_LIMITS.adult.limit, SHOP_LIMITS.adult.windowMs, at))) return fail(429, "Too many tries. Wait a few minutes.");
    const body = await readBody(req);
    if (!body || body.adult !== true) return fail(400, 'Send { "adult": true }.');
    await store.keepAdult(player, at);
    return json({ adult: true });
  }

  async function handle(req: Request): Promise<Response | null> {
    const path = new URL(req.url).pathname;
    const one = path.startsWith(`${base}/`) ? /^([0-9a-f]{24})(\/check)?$/.exec(path.slice(base.length + 1)) : null;
    const isNew = path === base && req.method === "POST";
    const playsRoute = path === playsBase ? "list" : path === `${playsBase}/use` ? "use" : path === `${playsBase}/adult` ? "adult" : null;
    if (!isNew && !one && !playsRoute) return null;
    try {
      // Every call that changes something must come from the game's own pages.
      if (req.method === "POST" && !sameOrigin(req)) return fail(403, "This call must come from the game's own page.");
      let player: string | null;
      try {
        player = await options.player(req);
      } catch (e) {
        report(e);
        return fail(503, "The game's server could not check your sign-in. Try again.");
      }
      if (typeof player !== "string" || !player) return fail(401, "Sign in first.");
      const at = now();
      if (isNew) return await createOrder(req, player, at);
      if (playsRoute === "list") return req.method === "GET" ? json({ plays: await playsList(player, at) }) : fail(405, "Not allowed.");
      if (playsRoute === "use") return req.method === "POST" ? await usePlay(req, player, at) : fail(405, "Not allowed.");
      if (playsRoute === "adult") return req.method === "POST" ? await sayAdult(req, player, at) : fail(405, "Not allowed.");
      const [, id, check] = one!;
      if (check && req.method === "POST") {
        await scan(at);
      } else if (check || req.method !== "GET") return fail(405, "Not allowed.");
      const o = ORDER_ID_PATTERN.test(id) ? await store.order(id) : null;
      // Another player's order looks the same as no order at all.
      if (!o || o.player !== player) return fail(404, "No such order.");
      return json(await viewNow(o, at));
    } catch (e) {
      report(e);
      return fail(500, "Something went wrong. Try again.");
    }
  }

  async function refusal(player: string, playId: unknown): Promise<PlayRefusal | null> {
    const play = playById(playId);
    return play ? refusalOf(player, play, await legalNow()) : null;
  }

  return { base, playsBase, handle, scan, touch, owned: (player) => store.owned(player), payView, ready, use, refusal, payee, testMode };
}
