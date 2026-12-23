// The admin store for a game on Firestore (the Admin SDK). The package has no Firebase dependency: the adapter uses the small interface below, which the
// Admin SDK's `Firestore` fits. It writes ONLY the thirteen settings (SETTING_KEYS), the marks of the payments sent back (meta/sentback:<order id>) and
// the Testers list (meta/testers); everything else it does is a read.
//
// The data model (the names a game must have; only the four collection names can be changed):
//   meta/{key}          { value: string, at: number }          keys "setting:character", "setting:signin", "setting:friends", "setting:emotes", "setting:freePlay", the Legal card's
//                                                              "setting:adultsOnly", "setting:sellLives", "setting:refundDays", "setting:refundWords", "setting:lawsConfirmedAt", the Maintenance card's
//                                                              "setting:maintenance", "setting:maintenanceAt", "setting:maintenanceToldAt", "rate" (value is JSON { usd, sources }),
//                                                              "sentback:<order id>" (value "owner", "chain" or "undone": a payment sent back, or the owner's Undo)
//                                                              and "testers" (the Testers list, one address a line)
//   orders/{id}         { player, lookId, usd, amount, status, createdAt, expiresAt, paidAt, payer, hash }   `amount` is the raw amount as text
//   owned/{player__lookId}  { player, lookId, orderId, grantedAt }
//   credits/{orderId}   { player, playId, grantedAt, expiresAt, usedAt }   the shop's credits of paid plays (read for the plays' numbers; none when the game sells no plays)
//   (an order's `kind` is "play" for a play's order; a missing kind reads as a look's)
//
// The summary reads the newest 5000 orders (the counts and the totals are over those), every owned look and every credit: for a small game. A big game should keep running totals.
// The marks are read with the whole meta collection (a few settings and one document per payment sent back): one query.

import { parseRate, summarize, type CreditRow, type OrderRow } from "../summary.js";
import { SENT_BACK_PREFIX, SETTING_KEYS, sentMarkOf, sentMarkValue, settingRows, type AdminStore, type SentMark, type SettingName, type StoredSettings, type StoreSummary, type SummaryOptions } from "../store.js";
import type { GamePatch } from "../switches.js";
import { TESTERS_KEY, testersOf, testersValue } from "../testers.js";

export interface FirestoreDocLike {
  get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>;
}
export interface FirestoreQueryLike {
  orderBy(field: string, direction?: "asc" | "desc"): FirestoreQueryLike;
  limit(n: number): FirestoreQueryLike;
  get(): Promise<{ docs: { id: string; data(): Record<string, unknown> }[] }>;
}
export interface FirestoreCollectionLike extends FirestoreQueryLike {
  doc(id: string): FirestoreDocLike;
}
export interface FirestoreBatchLike {
  set(doc: FirestoreDocLike, data: Record<string, unknown>, options?: { merge?: boolean }): unknown;
  commit(): Promise<unknown>;
}
export interface FirestoreLike {
  collection(name: string): FirestoreCollectionLike;
  batch(): FirestoreBatchLike;
}

export const FIRESTORE_SCAN_LIMIT = 5000;
/** The meta documents of the settings (the Game card's five, the Legal card's five and the Maintenance card's three). */
export const FIRESTORE_KEYS = SETTING_KEYS;

const text = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const orNull = (v: unknown): string | null => (typeof v === "string" ? v : null);

export function createFirestoreStore(db: FirestoreLike, collections: { meta?: string; orders?: string; owned?: string; credits?: string } = {}): AdminStore {
  const meta = collections.meta ?? "meta";
  const orders = collections.orders ?? "orders";
  const owned = collections.owned ?? "owned";
  const credits = collections.credits ?? "credits";
  const valueOf = async (key: string) => {
    const snap = await db.collection(meta).doc(key).get();
    return snap.exists ? snap.data() : undefined;
  };
  return {
    async readSettings() {
      const names = Object.keys(FIRESTORE_KEYS) as SettingName[];
      const docs = await Promise.all(names.map((name) => valueOf(FIRESTORE_KEYS[name])));
      const out: StoredSettings = {};
      names.forEach((name, i) => {
        if (docs[i] !== undefined) out[name] = docs[i]?.value;
      });
      return out;
    },

    async saveSettings(patch: GamePatch, now: number) {
      const rows = settingRows(patch, now);
      if (!rows.length) return;
      const batch = db.batch();
      for (const [name, value] of rows) batch.set(db.collection(meta).doc(FIRESTORE_KEYS[name]), { value, at: now });
      await batch.commit();
    },

    async summary(now: number, options?: SummaryOptions): Promise<StoreSummary> {
      const [orderDocs, ownedDocs, creditDocs, rate] = await Promise.all([
        db.collection(orders).orderBy("createdAt", "desc").limit(FIRESTORE_SCAN_LIMIT).get(),
        db.collection(owned).get(),
        db.collection(credits).get(),
        valueOf("rate"),
      ]);
      const rows: OrderRow[] = orderDocs.docs.map((d) => {
        const o = d.data();
        return { id: d.id, player: text(o.player), lookId: text(o.lookId), kind: text(o.kind, "look"), usd: text(o.usd, "0"), amountRaw: text(o.amount, "0"), status: text(o.status, "open"), createdAt: num(o.createdAt), expiresAt: num(o.expiresAt), paidAt: typeof o.paidAt === "number" ? o.paidAt : null, payer: orNull(o.payer), hash: orNull(o.hash), ...(typeof o.forgotUnused === "number" ? { forgotUnused: o.forgotUnused } : {}) };
      });
      const list = ownedDocs.docs.map((d) => ({ player: text(d.data().player), lookId: text(d.data().lookId), at: num(d.data().grantedAt) }));
      const paid: CreditRow[] = creditDocs.docs.map((d) => {
        const c = d.data();
        return { orderId: d.id, player: text(c.player), playId: text(c.playId), grantedAt: num(c.grantedAt), expiresAt: num(c.expiresAt, -Infinity), usedAt: typeof c.usedAt === "number" ? c.usedAt : null };
      });
      return summarize(rows, list, parseRate(rate?.value, rate?.at), now, paid, options);
    },

    async sentMarks(): Promise<SentMark[]> {
      const docs = (await db.collection(meta).get()).docs.filter((d) => d.id.startsWith(SENT_BACK_PREFIX));
      return docs.map((d) => sentMarkOf(d.id, d.data().value, d.data().at)).filter((m): m is SentMark => m !== null);
    },

    async markSentBack(mark: SentMark) {
      const batch = db.batch();
      batch.set(db.collection(meta).doc(`${SENT_BACK_PREFIX}${mark.id}`), { value: sentMarkValue(mark), at: Math.floor(mark.at) });
      await batch.commit();
    },

    async readTesters() {
      return testersOf((await valueOf(TESTERS_KEY))?.value);
    },

    async saveTesters(testers: string[], now: number) {
      const batch = db.batch();
      batch.set(db.collection(meta).doc(TESTERS_KEY), { value: testersValue(testers), at: Math.floor(now) });
      await batch.commit();
    },
  };
}
