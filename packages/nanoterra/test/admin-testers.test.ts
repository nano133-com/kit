// The Testers list (src/admin/testers.ts): who sees what a game keeps hidden from players. The list never leaves the server but to the owner.
// The routes' guard, origin rule and `no-store` are the conformance suite's (./admin-handler.test.ts runs it with the list on).
import assert from "node:assert/strict";
import test from "node:test";
import { createAdminHandler, createMemoryStore, isTester, loadGameSettings, type AdminSession } from "../src/admin/index.js";
import { testAddress } from "./shop-helpers.js";

const ORIGIN = "https://game.example";
const owner = testAddress();
const listed = testAddress();
const other = testAddress();
const defaults = { character: "nanoterra", signin: "exchange" } as const;

test("isTester: the owner and a listed address are testers, in any spelling; no player, another address and a fault in the store are not", async () => {
  const store = createMemoryStore();
  await store.saveTesters!([listed], 1);
  assert.equal(await isTester(store, listed, owner), true);
  assert.equal(await isTester(store, `XRB_${listed.slice(5).toUpperCase()}`, owner), true);
  assert.equal(await isTester(store, owner, owner), true);
  assert.equal(await isTester(store, other, owner), false);
  for (const nobody of [null, undefined, "", "nano_"]) assert.equal(await isTester(store, nobody, null), false, String(nobody));
  const broken = { readTesters: async (): Promise<string[]> => Promise.reject(new Error("down")) };
  assert.equal(await isTester(broken, listed, owner), false);
  assert.equal(await isTester({}, listed, owner), false);
});

test("the list: saved whole or not at all, read by the owner only, and in no other answer", async () => {
  const store = createMemoryStore();
  const session = async (req: Request): Promise<AdminSession | null> => ({ address: req.headers.get("x-who") ?? owner, createdAt: Date.now(), via: "wallet" });
  const admin = createAdminHandler({ store, defaults, owner, session, testers: true, limit: () => true });
  const call = async (path: string, init: { body?: unknown; who?: string } = {}) => {
    const res = await admin.handle(new Request(`${ORIGIN}/api/admin${path}`, { method: init.body === undefined ? "GET" : "POST", headers: { Origin: ORIGIN, ...(init.who ? { "x-who": init.who } : {}) }, body: init.body === undefined ? undefined : JSON.stringify(init.body) }));
    return { status: res!.status, text: await res!.text() };
  };

  assert.equal((await call("/testers", { body: { testers: `${listed}\n${other}`, was: "" } })).status, 200);
  // A page that read the list before that save writes nothing: it would take both addresses away.
  assert.equal((await call("/testers", { body: { testers: owner, was: "" } })).status, 409);
  // One wrong character in the second address: nothing is saved, so a typo never drops the list.
  const typo = `${other.slice(0, -1)}${other.endsWith("1") ? "3" : "1"}`;
  const refused = await call("/testers", { body: { testers: `${listed} ${typo}`, was: `${listed}\n${other}` } });
  assert.equal(refused.status, 400);
  assert.match(refused.text, /Entry 2 /);
  assert.deepEqual(await store.readTesters!(), [listed, other]);

  assert.deepEqual(JSON.parse((await call("/testers")).text), { testers: [listed, other] });
  const stranger = await call("/testers", { who: listed });
  assert.equal(stranger.status, 403);
  for (const answer of [stranger.text, (await call("/summary")).text, (await call("/game")).text, JSON.stringify(await loadGameSettings(store, defaults))])
    assert.ok(!answer.includes(other), "the list left the server by another way");
});
