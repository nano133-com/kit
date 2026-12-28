// The "works once" store on Cloudflare D1: the game starter's own, on its `hits` table (the shop's `d1Limit`: one row a key and window). A pending
// cookie's id counts in the 10-minute window of its own deadline, under the key "nanoterra-pending|<id>", exactly as the starter counted it, so a game
// that moves onto this part keeps its rows and its cron (which deletes old windows). A new game adds the shop's d1.sql (it makes `hits`).
//
//   import { createD1Once } from "@nano133/nanoterra/connect/d1";
//   once: createD1Once(env.DB)

import { d1Limit, tableName, type D1CounterLike } from "../../shop/adapters/d1-limit.js";
import { ONCE_WINDOW_MS, type ConnectMade, type ConnectOnce } from "../core.js";
import type { Pair } from "../game.js";
import { CLIENT_ID, strongSecret } from "../setup.js";

export type { D1CounterLike } from "../../shop/adapters/d1-limit.js";

export function createD1Once(db: D1CounterLike, tables: { hits?: string } = {}): ConnectOnce {
  return (id, until) => d1Limit(db, `nanoterra-pending|${id}`, 1, ONCE_WINDOW_MS, until, tables);
}

/** The pending sign-ins that this game wrote down (`ConnectMade`): a row of `hits` each, "nanoterra-made|<hash of the cookie>", cleared by the same clean-up. */
export function createD1Made(db: D1CounterLike, tables: { hits?: string } = {}): ConnectMade {
  const hits = tableName(tables.hits, "hits");
  const key = (id: string) => `nanoterra-made|${id}`;
  return {
    add: async (id, until) => void (await d1Limit(db, key(id), 1, ONCE_WINDOW_MS, until, tables)),
    has: async (id, until) => (await db.prepare(`SELECT count FROM ${hits} WHERE key = ? AND win = ?`).bind(key(id), Math.floor(until / ONCE_WINDOW_MS)).first()) !== null,
  };
}

/** The `meta` row that holds the pair of "Connect my game". No view, export or admin call of the kit reads it. */
const PAIR_KEY = "nanoterra-pair";

/** The stored pair, or null: no row, or a row that is not a whole pair. It throws when the database does. */
export async function readD1Pair(db: D1CounterLike, tables: { meta?: string } = {}): Promise<Pair | null> {
  const row = await db.prepare(`SELECT value FROM ${tableName(tables.meta, "meta")} WHERE key = ?`).bind(PAIR_KEY).first<{ value: string }>();
  if (!row) return null;
  try {
    const v = JSON.parse(row.value) as { clientId?: unknown; secret?: unknown; at?: unknown };
    return typeof v.clientId === "string" && CLIENT_ID.test(v.clientId) && typeof v.secret === "string" && strongSecret(v.secret) && typeof v.at === "number" ? { clientId: v.clientId, secret: v.secret, at: v.at } : null;
  } catch {
    return null;
  }
}

/**
 * Writes the pair over the one before. It throws when the database does not keep it. D1 can apply a write and still report an error, so after an
 * error the row says what happened; when the row cannot be read either, the error is named "PairUnknown".
 */
export async function saveD1Pair(db: D1CounterLike, pair: Pair, tables: { meta?: string } = {}): Promise<void> {
  try {
    const row = await db
      .prepare(`INSERT INTO ${tableName(tables.meta, "meta")} (key, value, at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, at = excluded.at RETURNING key`)
      .bind(PAIR_KEY, JSON.stringify(pair), pair.at)
      .first();
    if (!row) throw new Error("the pair was not kept");
  } catch (e) {
    const kept = await readD1Pair(db, tables).catch(() => {
      throw Object.assign(new Error("the database did not say what it keeps"), { name: "PairUnknown" });
    });
    if (kept?.secret !== pair.secret) throw e;
  }
}
