// The store contract (adapterConformance) run against the memory store, the D1 adapter (on SQLite, with the game starter's tables) and the Firestore adapter
// (on an in-memory fake of the small interface it uses), plus what is specific to each: the ONLY writes are the settings and the send-back marks (meta
// rows "sentback:<order id>": the table every game has, so no migration).
import assert from "node:assert/strict";
import test from "node:test";
import { SETTING_KEYS, createMemoryStore, rawOfXno, xnoText, RAW_PER_XNO, type OrderRow } from "../src/admin/index.js";
import { createD1Store, type D1Like, type D1StatementLike } from "../src/admin/adapters/d1.js";
import { createFirestoreStore, type FirestoreLike } from "../src/admin/adapters/firestore.js";
import { adminStoreConformance, type ConformanceCase, type StoreHarness } from "../src/admin/conformance.js";
import { PLAYS_SQL } from "./shop-helpers.js";

const run = (name: string, cases: ConformanceCase[]) => {
  for (const c of cases) test(`${name}: ${c.name}`, c.run);
};

// ---- the memory store ----

run("memory store", adminStoreConformance(async () => {
  const store = createMemoryStore({ logins: true });
  const h: StoreHarness = {
    store,
    plays: true,
    async seedLogins(rows) {
      store.logins.push(...rows);
    },
    async seedSessions(n) {
      store.adminSessions = n.admin;
      store.playSessions = n.play;
    },
    async sessionCounts() {
      return { admin: store.adminSessions, play: store.playSessions };
    },
    async seedRequests(n) {
      store.pendingAdminRequests = n.admin;
      store.pendingGameRequests = n.game;
    },
    async pendingRequests() {
      return { admin: store.pendingAdminRequests, game: store.pendingGameRequests };
    },
    async seed(d) {
      if (d.orders) store.orders = d.orders;
      if (d.owned) store.owned = d.owned;
      if (d.credits) store.credits = d.credits;
      if (d.rate) store.rate = (await import("../src/admin/index.js")).parseRate(d.rate.value, d.rate.at);
    },
    async snapshot() {
      return JSON.stringify([store.orders, store.owned, store.credits, store.rate]);
    },
  };
  return h;
}));

// ---- D1, on SQLite ----

const SCHEMA = `
CREATE TABLE orders (id TEXT PRIMARY KEY, player TEXT NOT NULL, look_id TEXT NOT NULL, usd TEXT NOT NULL, rate REAL NOT NULL DEFAULT 1, amount TEXT NOT NULL, amount_lock TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'open', created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, hold_until INTEGER NOT NULL DEFAULT 0, hash TEXT UNIQUE, payer TEXT, paid_at INTEGER, visitor TEXT);
CREATE TABLE owned (player TEXT NOT NULL, look_id TEXT NOT NULL, order_id TEXT NOT NULL DEFAULT '', granted_at INTEGER NOT NULL, PRIMARY KEY (player, look_id));
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE sessions (id_hash TEXT PRIMARY KEY, address TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, via TEXT NOT NULL DEFAULT 'wallet', scope TEXT NOT NULL DEFAULT 'play');
CREATE TABLE admin_logins (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, country TEXT, browser TEXT NOT NULL);
CREATE TABLE signin_requests (id TEXT PRIMARY KEY, way TEXT NOT NULL DEFAULT 'berry', status TEXT NOT NULL DEFAULT 'waiting', expires_at INTEGER NOT NULL DEFAULT 0, delivered INTEGER NOT NULL DEFAULT 0, scope TEXT NOT NULL DEFAULT 'play');`;

type Sqlite = import("node:sqlite").DatabaseSync;
let DatabaseSync: typeof import("node:sqlite").DatabaseSync | null = null;
try {
  ({ DatabaseSync } = await import("node:sqlite"));
} catch {
  DatabaseSync = null;
}
const skip = DatabaseSync ? false : "node:sqlite is not in this Node";

/** A D1-shaped wrapper over SQLite. `log` keeps every statement and what it was bound to. */
function d1Over(db: Sqlite, log: { sql: string; args: unknown[] }[] = []): D1Like {
  const stmt = (sql: string, args: unknown[] = []): D1StatementLike & { exec(): unknown } => ({
    bind: (...v) => stmt(sql, v),
    all: async <T>() => (log.push({ sql, args }), { results: db.prepare(sql).all(...(args as never[])) as T[] }),
    first: async <T>() => (log.push({ sql, args }), ((db.prepare(sql).get(...(args as never[])) as T | undefined) ?? null)),
    // D1 reports what a statement changed as `meta.changes`.
    run: async () => (log.push({ sql, args }), { meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) } }),
    exec: () => (log.push({ sql, args }), db.prepare(sql).run(...(args as never[]))),
  });
  return {
    prepare: (sql) => stmt(sql),
    async batch(list) {
      db.exec("BEGIN");
      const results: unknown[] = [];
      try {
        for (const s of list as ReturnType<typeof stmt>[]) results.push({ meta: { changes: Number((s.exec() as { changes?: number | bigint }).changes ?? 0) } });
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      return results;
    },
  };
}

function d1Harness(withLogins = true, plays = false): StoreHarness & { log: { sql: string; args: unknown[] }[]; db: Sqlite } {
  const db = new DatabaseSync!(":memory:");
  db.exec(SCHEMA);
  if (plays) db.exec(PLAYS_SQL);
  const log: { sql: string; args: unknown[] }[] = [];
  let n = 0;
  return {
    db,
    log,
    plays,
    store: createD1Store(d1Over(db, log), { logins: withLogins, plays }),
    async seedLogins(rows) {
      for (const r of rows) db.prepare("INSERT INTO admin_logins (at, country, browser) VALUES (?, ?, ?)").run(r.at, r.country, r.browser);
    },
    async seedSessions(c) {
      for (let i = 0; i < c.admin; i++) db.prepare("INSERT INTO sessions (id_hash, address, created_at, expires_at, scope) VALUES (?, 'a', 1, 2, 'admin')").run(`admin${n++}`);
      for (let i = 0; i < c.play; i++) db.prepare("INSERT INTO sessions (id_hash, address, created_at, expires_at, scope) VALUES (?, 'a', 1, 2, 'play')").run(`play${n++}`);
    },
    async sessionCounts() {
      const row = (scope: string) => (db.prepare("SELECT COUNT(*) AS n FROM sessions WHERE scope = ?").get(scope) as { n: number }).n;
      return { admin: row("admin"), play: row("play") };
    },
    async seedRequests(c) {
      for (let i = 0; i < c.admin; i++) db.prepare("INSERT INTO signin_requests (id, scope) VALUES (?, 'admin')").run(`ra${n++}`);
      for (let i = 0; i < c.game; i++) db.prepare("INSERT INTO signin_requests (id, scope) VALUES (?, 'play')").run(`rg${n++}`);
    },
    async pendingRequests() {
      const row = (scope: string) => (db.prepare("SELECT COUNT(*) AS n FROM signin_requests WHERE scope = ? AND delivered = 0").get(scope) as { n: number }).n;
      return { admin: row("admin"), game: row("play") };
    },
    async seed(d) {
      for (const o of d.orders ?? []) {
        db.prepare("INSERT INTO orders (id, player, look_id, usd, amount, status, created_at, expires_at, paid_at, payer, hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(o.id, o.player, o.lookId, o.usd, o.amountRaw, o.status, o.createdAt, o.expiresAt, o.paidAt, o.payer, o.hash);
        if (plays && o.kind === "play") db.prepare("UPDATE orders SET kind = 'play', forgot_unused = ? WHERE id = ?").run(o.forgotUnused ?? null, o.id);
      }
      for (const c of d.credits ?? []) db.prepare("INSERT INTO credits (order_id, player, play_id, granted_at, expires_at, used_at) VALUES (?, ?, ?, ?, ?, ?)").run(c.orderId, c.player, c.playId, c.grantedAt, c.expiresAt, c.usedAt);
      for (const o of d.owned ?? []) db.prepare("INSERT OR REPLACE INTO owned (player, look_id, granted_at) VALUES (?, ?, ?)").run(o.player, o.lookId, o.at);
      if (d.rate) db.prepare("INSERT OR REPLACE INTO meta (key, value, at) VALUES ('rate', ?, ?)").run(d.rate.value, d.rate.at);
    },
    async snapshot() {
      const q = (sql: string) => JSON.stringify(db.prepare(sql).all());
      return [q("SELECT * FROM orders ORDER BY id"), q("SELECT * FROM owned ORDER BY player, look_id"), plays ? q("SELECT * FROM credits ORDER BY order_id") : "", q(`SELECT * FROM meta WHERE key NOT IN (${Object.values(SETTING_KEYS).map((k) => `'${k}'`).join(", ")}) ORDER BY key`)].join("|");
    },
  };
}

if (skip) test("D1 adapter on SQLite", { skip }, () => {});
else {
  run("D1 adapter", adminStoreConformance(async () => d1Harness()));
  run("D1 adapter with the shop's plays", adminStoreConformance(async () => d1Harness(true, true)));

  test("D1 adapter: the only statements that write are the two setting rows of meta, and every other statement is a SELECT", async () => {
    const h = d1Harness();
    await h.seed({ orders: [{ id: "1", player: "p", lookId: "l", usd: "0.25", amountRaw: "1", status: "paid", createdAt: 1, expiresAt: 2, paidAt: 1, payer: "p", hash: "h" }] });
    h.log.length = 0;
    await h.store.readSettings();
    await h.store.saveSettings({ character: "own", signin: "none" }, 5);
    await h.store.summary(10);
    assert.ok(h.log.length >= 6);
    for (const { sql, args } of h.log) {
      if (/^\s*SELECT/i.test(sql)) continue;
      assert.match(sql, /^INSERT INTO meta \(key, value, at\) VALUES \(\?, \?, \?\) ON CONFLICT \(key\) DO UPDATE/, sql);
      assert.ok(["setting:character", "setting:signin"].includes(String(args[0])), `a write to the meta row ${String(args[0])}`);
    }
  });

  test("D1 adapter: with the sign-in list on, the only other writes are the deletion of admin sessions and ending the admin requests not yet delivered, and every statement is parameterised or constant", async () => {
    const h = d1Harness(true);
    h.log.length = 0;
    await h.store.recentLogins!(10);
    await h.store.signOutEverywhere!();
    const writes = h.log.filter((l) => !/^\s*SELECT/i.test(l.sql));
    assert.deepEqual(writes.map((w) => w.sql), ["DELETE FROM sessions WHERE scope = 'admin'", "UPDATE signin_requests SET delivered = 1, expires_at = 0 WHERE scope = 'admin' AND delivered = 0"]);
    const read = h.log.find((l) => /FROM admin_logins/.test(l.sql))!;
    assert.match(read.sql, /ORDER BY at DESC, id DESC LIMIT \?$/);
    assert.deepEqual(read.args, [10]);
    // A silly limit is held: 9999 reads at most 50, a negative or not a number reads none.
    h.log.length = 0;
    await h.store.recentLogins!(9999);
    await h.store.recentLogins!(-1);
    await h.store.recentLogins!(Number.NaN);
    assert.deepEqual(h.log.map((l) => l.args[0]), [50, 0, 0]);
  });

  test("D1 adapter: without the option the store has neither call, so a game without those tables is not broken", async () => {
    const h = d1Harness(false);
    assert.equal(h.store.recentLogins, undefined);
    assert.equal(h.store.signOutEverywhere, undefined);
    h.db.exec("DROP TABLE admin_logins");
    assert.equal((await h.store.summary(10)).counts.paid, 0);
  });

  test("D1 adapter: a patch for both switches is one batch, all or none", async () => {
    const h = d1Harness();
    // Make the second write fail: a row with the key of the first is fine, but a trigger that rejects the second key makes the batch fail.
    h.db.exec("CREATE TRIGGER no_signin BEFORE INSERT ON meta WHEN NEW.key = 'setting:signin' BEGIN SELECT RAISE(ABORT, 'no'); END;");
    await assert.rejects(h.store.saveSettings({ character: "own", signin: "none" }, 5));
    const s = await h.store.readSettings();
    assert.equal(s.character, undefined, "the first write was undone");
  });

  test("D1 adapter: the same SQL as the game starter's own summary (counts over all orders, the list of the newest 500)", async () => {
    const h = d1Harness();
    h.log.length = 0;
    await h.store.summary(10);
    const sqls = h.log.map((l) => l.sql.replace(/\s+/g, " "));
    assert.ok(sqls.some((q) => q.includes("FROM orders ORDER BY created_at DESC LIMIT ?")));
    assert.ok(sqls.some((q) => q.includes("SELECT status, expires_at < ? AS past, COUNT(*) AS n FROM orders GROUP BY status, past")));
    assert.ok(sqls.some((q) => q.includes("SELECT status, amount, usd FROM orders WHERE status IN ('paid', 'paid_late')")));
  });

  test("D1 adapter: a send-back mark is one upsert of the meta row sentback:<order id> and nothing else; the marks are one SELECT of that range of keys; an odd row is not a mark", async () => {
    const h = d1Harness();
    h.log.length = 0;
    await h.store.markSentBack!({ id: "a1", sent: true, at: 5.7, by: "owner" });
    await h.store.markSentBack!({ id: "a1", sent: false, at: 6, by: "owner" });
    await h.store.markSentBack!({ id: "b2", sent: true, at: 7, by: "chain" });
    const writes = h.log.filter((l) => !/^\s*SELECT/i.test(l.sql));
    assert.equal(writes.length, 3);
    for (const w of writes) assert.match(w.sql, /^INSERT INTO meta \(key, value, at\) VALUES \(\?, \?, \?\) ON CONFLICT \(key\) DO UPDATE SET value = excluded.value, at = excluded.at$/);
    assert.deepEqual(writes.map((w) => w.args), [["sentback:a1", "owner", 5], ["sentback:a1", "undone", 6], ["sentback:b2", "chain", 7]]);
    // Rows that sit beside the marks in meta are not marks: another key, a key that only starts alike, an odd value.
    h.db.exec("INSERT INTO meta (key, value, at) VALUES ('sentbackx', 'owner', 1), ('sentback:c3', 'maybe', 1), ('sentback:', 'owner', 1), ('sentback:d/4', 'owner', 1), ('rate', '{}', 1)");
    h.log.length = 0;
    assert.deepEqual(await h.store.sentMarks!(), [{ id: "a1", sent: false, at: 6, by: "owner" }, { id: "b2", sent: true, at: 7, by: "chain" }]);
    assert.equal(h.log.length, 1);
    assert.match(h.log[0].sql, /^SELECT key, value, at FROM meta WHERE key >= \? AND key < \?$/);
    assert.deepEqual(h.log[0].args, ["sentback:", "sentback;"]);
  });

  test("D1 adapter: the marks work on the game starter's own tables (migrations/0001_init.sql), with no migration, and the late payments are listed from them", async () => {
    const { readFileSync } = await import("node:fs");
    const db = new DatabaseSync!(":memory:");
    db.exec(readFileSync(new URL("./fixtures/starter-0001_init.sql", import.meta.url), "utf8"));
    db.prepare("INSERT INTO orders (id, player, look_id, usd, rate, amount, status, created_at, expires_at, hold_until, hash, payer, paid_at) VALUES ('L1', 'p', 'mint-cap', '0.25', 1, ?, 'paid_late', 1, 2, 2, 'H', 'q', 3)").run((25n * 10n ** 28n).toString());
    const store = createD1Store(d1Over(db));
    await store.markSentBack!({ id: "L1", sent: true, at: 10, by: "owner" });
    assert.deepEqual(await store.sentMarks!(), [{ id: "L1", sent: true, at: 10, by: "owner" }]);
    assert.deepEqual((await store.summary(20)).late, [{ orderId: "L1", why: "paid_late", lookId: "mint-cap", player: "p", payer: "q", xno: "0.25", usd: "0.25", paidAt: 3, hash: "H" }]);
  });
}

// ---- Firestore, on a fake ----

type Data = Record<string, unknown>;
function fakeFirestore() {
  const cols = new Map<string, Map<string, Data>>();
  const writes: { path: string; data: Data }[] = [];
  const col = (name: string) => cols.get(name) ?? cols.set(name, new Map()).get(name)!;
  const query = (name: string, order?: [string, "asc" | "desc"], max?: number) => {
    const q = {
      orderBy: (f: string, d: "asc" | "desc" = "asc") => query(name, [f, d], max),
      limit: (n: number) => query(name, order, n),
      async get() {
        let docs = [...col(name)].map(([id, data]) => ({ id, data: () => data }));
        if (order) docs = docs.sort((a, b) => (Number(a.data()[order[0]]) - Number(b.data()[order[0]])) * (order[1] === "desc" ? -1 : 1));
        return { docs: max ? docs.slice(0, max) : docs };
      },
      doc: (id: string) => ({ __path: `${name}/${id}`, async get() { const d = col(name).get(id); return { exists: d !== undefined, data: () => d }; } }),
    };
    return q;
  };
  const db: FirestoreLike = {
    collection: (name) => query(name),
    batch() {
      const pending: { path: string; data: Data; merge: boolean }[] = [];
      return {
        set(doc, data, options) { pending.push({ path: (doc as unknown as { __path: string }).__path, data, merge: Boolean(options?.merge) }); },
        async commit() {
          for (const p of pending) {
            const [c, id] = [p.path.slice(0, p.path.indexOf("/")), p.path.slice(p.path.indexOf("/") + 1)];
            col(c).set(id, p.merge ? { ...(col(c).get(id) ?? {}), ...p.data } : p.data);
            writes.push({ path: p.path, data: p.data });
          }
        },
      };
    },
  };
  return { db, cols, writes, col };
}

function firestoreHarness() {
  const f = fakeFirestore();
  const h: StoreHarness & { writes: typeof f.writes } = {
    writes: f.writes,
    store: createFirestoreStore(f.db),
    plays: true,
    async seed(d) {
      for (const o of d.orders ?? []) f.col("orders").set(o.id, { player: o.player, lookId: o.lookId, ...(o.kind ? { kind: o.kind } : {}), ...(typeof o.forgotUnused === "number" ? { forgotUnused: o.forgotUnused } : {}), usd: o.usd, amount: o.amountRaw, status: o.status, createdAt: o.createdAt, expiresAt: o.expiresAt, paidAt: o.paidAt, payer: o.payer, hash: o.hash });
      for (const c of d.credits ?? []) f.col("credits").set(c.orderId, { player: c.player, playId: c.playId, orderId: c.orderId, grantedAt: c.grantedAt, expiresAt: c.expiresAt, usedAt: c.usedAt, useRef: null });
      for (const o of d.owned ?? []) f.col("owned").set(`${o.player}__${o.lookId}`, { player: o.player, lookId: o.lookId, orderId: "", grantedAt: o.at });
      if (d.rate) f.col("meta").set("rate", { value: d.rate.value, at: d.rate.at });
    },
    async snapshot() {
      const dump = (name: string, skipKeys: string[] = []) => JSON.stringify([...f.col(name)].filter(([id]) => !skipKeys.includes(id)).sort(([a], [b]) => (a < b ? -1 : 1)));
      return [dump("orders"), dump("owned"), dump("credits"), dump("meta", Object.values(SETTING_KEYS))].join("|");
    },
  };
  return h;
}

run("Firestore adapter", adminStoreConformance(async () => firestoreHarness()));

test("Firestore adapter: the only writes are the two setting documents of meta", async () => {
  const h = firestoreHarness();
  await h.store.saveSettings({ character: "own" }, 7);
  await h.store.saveSettings({ signin: "none", character: "nanoterra" }, 8);
  await h.store.summary(10);
  await h.store.readSettings();
  assert.ok(h.writes.length === 3);
  for (const w of h.writes) assert.match(w.path, /^meta\/setting:(character|signin)$/);
});

test("Firestore adapter: the three collections can be renamed, and nothing else", async () => {
  const f = fakeFirestore();
  const store = createFirestoreStore(f.db, { meta: "m", orders: "o", owned: "w" });
  await store.saveSettings({ signin: "none" }, 1);
  assert.equal(f.col("m").get("setting:signin")?.value, "none");
  assert.equal(f.cols.has("meta"), false);
  f.col("o").set("x", { player: "p", lookId: "l", usd: "1", amount: "10", status: "paid", createdAt: 1, expiresAt: 2 });
  assert.equal((await store.summary(5)).counts.paid, 1);
  // The marks of the payments sent back go to the renamed meta collection too.
  await store.markSentBack!({ id: "x", sent: true, at: 3, by: "owner" });
  assert.deepEqual(f.col("m").get("sentback:x"), { value: "owner", at: 3 });
  assert.deepEqual(await store.sentMarks!(), [{ id: "x", sent: true, at: 3, by: "owner" }]);
  assert.equal(f.cols.has("meta"), false);
});

test("Firestore adapter: a send-back mark is one write of the document meta/sentback:<order id> and nothing else; an odd document is not a mark", async () => {
  const h = firestoreHarness();
  await h.store.markSentBack!({ id: "a1", sent: true, at: 5, by: "chain" });
  await h.store.markSentBack!({ id: "a1", sent: false, at: 6, by: "owner" });
  assert.deepEqual(h.writes, [{ path: "meta/sentback:a1", data: { value: "chain", at: 5 } }, { path: "meta/sentback:a1", data: { value: "undone", at: 6 } }]);
  await h.seed({ rate: { value: "{}", at: 1 } });
  await h.store.saveSettings({ signin: "none" }, 7);
  assert.deepEqual(await h.store.sentMarks!(), [{ id: "a1", sent: false, at: 6, by: "owner" }], "the settings and the rate are not marks");
});

test("a row with bad data (a raw amount that is not digits, a time that is not a number) does not break the summary", async () => {
  const f = fakeFirestore();
  f.col("orders").set("bad", { player: 5, lookId: null, usd: "x", amount: "12.5e3", status: "paid", createdAt: "yesterday", expiresAt: undefined });
  const s = await createFirestoreStore(f.db).summary(5);
  assert.equal(s.counts.paid, 1);
  assert.equal(s.totals.paid.xno, "0");
  assert.equal(s.orders[0].xno, "0");
});

// ---- amounts ----

test("xnoText writes a raw amount as XNO with every significant digit", () => {
  assert.equal(xnoText((2512n * 10n ** 26n).toString()), "0.2512");
  assert.equal(xnoText(RAW_PER_XNO.toString()), "1");
  assert.equal(xnoText("0"), "0");
  assert.equal(xnoText((RAW_PER_XNO * 123n + 5n * 10n ** 28n).toString()), "123.05");
  assert.equal(xnoText("1"), "0.000000000000000000000000000001");
});

test("rawOfXno is the way back from xnoText, exactly, and null for any other text", () => {
  for (const raw of ["0", "1", (2512n * 10n ** 26n).toString(), RAW_PER_XNO.toString(), (RAW_PER_XNO * 123n + 5n * 10n ** 28n).toString(), "340282366920938463463374607431768211455"]) assert.equal(rawOfXno(xnoText(raw)), raw, raw);
  for (const bad of ["", "-1", "1e3", "0x10", "1.", ".5", "1.0000000000000000000000000000001", " 1", 1, null]) assert.equal(rawOfXno(bad), null, String(bad));
});

// ---- what the security read found ----

test("a row with an odd status or an odd dollar text does not change the counts or the totals", async () => {
  const store = createMemoryStore({
    orders: [
      { id: "1", player: "p", lookId: "l", usd: "0.25", amountRaw: "1", status: "paid", createdAt: 1, expiresAt: 2, paidAt: 1, payer: "p", hash: "a" },
      { id: "2", player: "p", lookId: "l", usd: "-5", amountRaw: "1", status: "paid", createdAt: 2, expiresAt: 3, paidAt: 1, payer: "p", hash: "b" },
      { id: "3", player: "p", lookId: "l", usd: "0x10", amountRaw: "1", status: "paid", createdAt: 3, expiresAt: 4, paidAt: 1, payer: "p", hash: "c" },
      { id: "4", player: "p", lookId: "l", usd: "1e3", amountRaw: "1", status: "constructor", createdAt: 4, expiresAt: 5, paidAt: 1, payer: "p", hash: "d" },
      { id: "5", player: "p", lookId: "l", usd: "0.75", amountRaw: "1", status: "toString", createdAt: 5, expiresAt: 6, paidAt: 1, payer: "p", hash: "e" },
    ],
  });
  const s = await store.summary(0);
  assert.deepEqual(Object.keys(s.counts), ["open", "paid", "expired", "paid_late"]);
  assert.deepEqual(s.counts, { open: 0, paid: 3, expired: 0, paid_late: 0 });
  assert.equal(s.totals.paid.usd, "0.25", "a negative, a hex and an exponent text count as 0");
});
