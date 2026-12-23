// The admin store for a game on Cloudflare D1, with the tables of the game starter (migrations/0001_init.sql): `meta`, `orders` and `owned`.
// It writes ONLY the thirteen settings (SETTING_KEYS in `meta`: the Game card's `setting:character`, `setting:signin`, `setting:friends`, `setting:emotes`, `setting:freePlay`, and the Legal card's
// `setting:adultsOnly`, `setting:sellLives`, `setting:refundDays`, `setting:refundWords`, `setting:lawsConfirmedAt`, and the Maintenance card's
// `setting:maintenance`, `setting:maintenanceAt`, `setting:maintenanceToldAt`) and the marks of the payments sent back (`sentback:<order id>` in `meta`:
// "owner", "chain" or "undone", with the mark's time in `at`; the table every game has, so 0.21.0 needs no migration) and the Testers list (`testers` in
// `meta`, one address a line); everything else it does is a read,
// except when the game turns the sign-in list on (`logins: true`): then the one other write is `DELETE FROM sessions WHERE scope = 'admin'` ("sign out everywhere").
//
//   import { createD1Store } from "@nano133/nanoterra/admin/d1";
//   const store = createD1Store(env.DB);

import { ORDERS_SHOWN, addPlays, lateBack, moneyOf, parseRate, shapeOrders, shapePlayers, type OrderRow } from "../summary.js";
import { SENT_BACK_PREFIX, SETTING_KEYS, sentMarkOf, sentMarkValue, settingRows, type AdminStore, type SentMark, type SettingName, type StoredSettings, type StoreSummary, type SummaryOptions } from "../store.js";
import type { GamePatch } from "../switches.js";
import { TESTERS_KEY, testersOf, testersValue } from "../testers.js";

/** The part of D1 that the adapter uses. Cloudflare's `D1Database` fits it. */
export interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  all<T = unknown>(): Promise<{ results: T[] }>;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<unknown>;
}
export interface D1Like {
  prepare(query: string): D1StatementLike;
  batch(statements: D1StatementLike[]): Promise<unknown[]>;
}

/** The meta keys of the settings (the Game card's five, the Legal card's five and the Maintenance card's three). */
export const D1_KEYS = SETTING_KEYS;

type Row = { id: string; player: string; look_id: string; kind?: string; forgot_unused?: number | null; usd: string; amount: string; status: string; created_at: number; expires_at: number; paid_at: number | null; payer: string | null; hash: string | null };

/**
 * The admin store for D1. With `plays: true` (the game applied the shop's d1-plays.sql) the summary reads the play orders and the table `credits` too: the
 * plays' numbers, the paid plays to send back and each player's ready credits. With `logins: true` it also lists the last admin sign-ins (the table `admin_logins`: at, country, browser) and can sign the owner out everywhere
 * (`DELETE FROM sessions WHERE scope = 'admin'`, and `UPDATE signin_requests SET delivered = 1, expires_at = 0 WHERE scope = 'admin' AND delivered = 0` so that a request signed a moment ago
 * cannot make a new login afterwards, and a wallet app that is answered later is told that the request has ended): the game's `sessions` and `signin_requests` tables must have a `scope` column ('admin' for an admin login or request) and the game must write
 * `admin_logins` when it makes an admin login. Without the option the store has neither call, so a game that has not made those tables is not broken by it.
 */
export function createD1Store(db: D1Like, options: { logins?: boolean; plays?: boolean } = {}): AdminStore {
  // With the shop's plays (d1-plays.sql: the orders' kind and the table credits), the summary reads the plays' numbers too. Without it, the tables as they are.
  const plays = options.plays === true;
  const COLS = `id, player, look_id, usd, amount, status, created_at, expires_at, paid_at, payer, hash${plays ? ", kind, forgot_unused" : ""}`;
  const toRow = (o: Row): OrderRow => ({
    id: o.id,
    player: o.player,
    lookId: o.look_id,
    kind: o.kind,
    usd: o.usd,
    amountRaw: o.amount,
    status: o.status,
    createdAt: o.created_at,
    expiresAt: o.expires_at,
    paidAt: o.paid_at,
    payer: o.payer,
    hash: o.hash,
    ...(o.forgot_unused !== null && o.forgot_unused !== undefined ? { forgotUnused: Number(o.forgot_unused) } : {}),
  });
  const store: AdminStore = {
    async readSettings() {
      const keys = Object.values(D1_KEYS);
      const rows = (await db.prepare(`SELECT key, value FROM meta WHERE key IN (${keys.map(() => "?").join(", ")})`).bind(...keys).all<{ key: string; value: string }>()).results;
      const out: StoredSettings = {};
      for (const [name, key] of Object.entries(D1_KEYS) as [SettingName, string][]) {
        const row = rows.find((r) => r.key === key);
        if (row) out[name] = row.value;
      }
      return out;
    },

    async saveSettings(patch: GamePatch, now: number) {
      const write = (key: string, value: string) =>
        db.prepare("INSERT INTO meta (key, value, at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, at = excluded.at").bind(key, value, now);
      const batch = settingRows(patch, now).map(([name, value]) => write(D1_KEYS[name], value));
      if (batch.length) await db.batch(batch);
    },

    async summary(now: number, summaryOptions?: SummaryOptions): Promise<StoreSummary> {
      // The game starter's own queries: the counts and the totals are over ALL orders, the list is the newest ORDERS_SHOWN.
      const orders = (await db.prepare(`SELECT ${COLS} FROM orders ORDER BY created_at DESC LIMIT ?`).bind(ORDERS_SHOWN).all<Row>()).results;
      const owned = (await db.prepare("SELECT player, look_id, granted_at FROM owned ORDER BY player, granted_at").all<{ player: string; look_id: string; granted_at: number }>()).results;
      const sums = (await db.prepare("SELECT status, amount, usd FROM orders WHERE status IN ('paid', 'paid_late')").all<{ status: string; amount: string; usd: string }>()).results;
      const grouped = (await db.prepare("SELECT status, expires_at < ? AS past, COUNT(*) AS n FROM orders GROUP BY status, past").bind(now).all<{ status: string; past: number; n: number }>()).results;
      const rate = await db.prepare("SELECT value, at FROM meta WHERE key = 'rate'").first<{ value: string; at: number }>();
      // Every late payment, past the list's cap too: each one is a payment to send back, and "I sent it" needs its id.
      const lateRows = (await db.prepare(`SELECT ${COLS} FROM orders WHERE status = 'paid_late'`).all<Row>()).results.map(toRow);

      const counts = { open: 0, paid: 0, expired: 0, paid_late: 0 };
      for (const c of grouped) {
        const key = c.status === "open" && c.past ? "expired" : c.status;
        if (Object.hasOwn(counts, key)) counts[key as keyof typeof counts] += c.n;
      }
      const late = sums.filter((s) => s.status === "paid_late").map((s) => ({ amountRaw: s.amount, usd: s.usd }));
      const money = (status: string) => moneyOf(sums.filter((s) => s.status === status).map((s) => ({ amountRaw: s.amount, usd: s.usd })));
      const base: StoreSummary = {
        counts,
        totals: { paid: money("paid"), paidLate: money("paid_late") },
        orders: shapeOrders(orders.map(toRow), now),
        players: shapePlayers(owned.map((o) => ({ player: o.player, lookId: o.look_id, at: o.granted_at }))),
        rate: parseRate(rate?.value, rate?.at),
        late: lateBack(lateRows),
      };
      if (!plays) return addPlays(base, late, [], [], now, summaryOptions);
      // Every paid play order (in time or late, of any player) and every credit: the plays' numbers and what to send back.
      const playOrders = (await db.prepare(`SELECT ${COLS} FROM orders WHERE kind = 'play' AND status IN ('paid', 'paid_late')`).all<Row>()).results.map(toRow);
      const credits = (await db.prepare("SELECT order_id, player, play_id, granted_at, expires_at, used_at FROM credits").all<{ order_id: string; player: string; play_id: string; granted_at: number; expires_at: number; used_at: number | null }>()).results;
      return addPlays(
        base,
        late,
        playOrders,
        credits.map((c) => ({ orderId: c.order_id, player: c.player, playId: c.play_id, grantedAt: Number(c.granted_at), expiresAt: Number(c.expires_at), usedAt: c.used_at === null || c.used_at === undefined ? null : Number(c.used_at) })),
        now,
        summaryOptions,
      );
    },

    // The marks of the payments sent back: one meta row each, read as a range of keys ("sentback:" up to "sentback;", the next character), so any
    // number of them is one statement.
    async sentMarks(): Promise<SentMark[]> {
      const rows = (await db.prepare("SELECT key, value, at FROM meta WHERE key >= ? AND key < ?").bind(SENT_BACK_PREFIX, `${SENT_BACK_PREFIX.slice(0, -1)};`).all<{ key: string; value: string; at: number }>()).results;
      return rows.map((r) => sentMarkOf(r.key, r.value, r.at)).filter((m): m is SentMark => m !== null);
    },

    async markSentBack(mark: SentMark) {
      await db
        .prepare("INSERT INTO meta (key, value, at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, at = excluded.at")
        .bind(`${SENT_BACK_PREFIX}${mark.id}`, sentMarkValue(mark), Math.floor(mark.at))
        .run();
    },

    async readTesters() {
      const row = await db.prepare("SELECT value FROM meta WHERE key = ?").bind(TESTERS_KEY).first<{ value: string }>();
      return testersOf(row?.value);
    },

    async saveTesters(testers: string[], now: number) {
      await db
        .prepare("INSERT INTO meta (key, value, at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, at = excluded.at")
        .bind(TESTERS_KEY, testersValue(testers), Math.floor(now))
        .run();
    },
  };
  if (options.logins) {
    store.recentLogins = async (limit) => {
      const n = Math.min(Math.max(Math.floor(Number(limit)) || 0, 0), 50);
      const rows = (await db.prepare("SELECT at, country, browser FROM admin_logins ORDER BY at DESC, id DESC LIMIT ?").bind(n).all<{ at: number; country: string | null; browser: string }>()).results;
      return rows.map((r) => ({ at: r.at, country: r.country, browser: r.browser }));
    };
    // One batch: the admin sessions are deleted, AND every admin sign-in request that was started but not delivered is marked delivered, so a request that the owner signed a moment
    // ago cannot make a new admin login after "Sign out everywhere" (its check would answer "used").
    store.signOutEverywhere = async () => {
      const done = (await db.batch([db.prepare("DELETE FROM sessions WHERE scope = 'admin'"), db.prepare("UPDATE signin_requests SET delivered = 1, expires_at = 0 WHERE scope = 'admin' AND delivered = 0")])) as ({ meta?: { changes?: number } } | undefined)[];
      return done[0]?.meta?.changes ?? 0;
    };
  }
  return store;
}
