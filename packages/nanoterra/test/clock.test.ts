// "@nano133/nanoterra/clock": every game runs, one game's failure never stops another, and a stranger learns nothing.
// No network: a game here is an object with `tick()`, which is all that a service binding is to the clock.
import assert from "node:assert/strict";
import test from "node:test";
import { CLOCK_PREFIX, CLOCK_RUN_KEY, CLOCK_TIMEOUT_MS, clockGames, createClock, runClock, type ClockContext, type ClockResult } from "../src/clock/index.js";

const quiet = { log: () => {} };
/** The clock as a creator makes it, but with no lines in the test's output ("the defaults" below reads the real log). */
const clock = createClock(quiet);
const fine = (tick: object = { scanError: null }) => ({ tick: async () => tick });
const lines = () => {
  const out: Record<string, unknown>[] = [];
  return { out, log: (line: string) => void out.push(JSON.parse(line)) };
};
const ctxOf = () => {
  const waited: Promise<unknown>[] = [];
  const ctx: ClockContext = { waitUntil: (p) => void waited.push(p) };
  return { waited, ctx };
};
const KEY = "k".repeat(32);
const post = (path: string, auth?: string, method = "POST") => new Request(`https://clock.test${path}`, { method, headers: auth ? { Authorization: auth } : {} });
/** A result without its time, which must be a whole number of ms, 0 or more. */
const timed = (r: ClockResult | Record<string, unknown>) => {
  const { ms, ...rest } = r;
  assert.ok(Number.isInteger(ms) && (ms as number) >= 0, `ms is ${String(ms)}`);
  return rest;
};
const plain404 = async (r: Response) => assert.deepEqual([r.status, await r.text()], [404, "Not found"]);

// Which bindings are games

test("the games: every binding named GAME_<NAME>, by name, and nothing else", () => {
  const env = { GAME_SUNK_COST: fine(), RUN_KEY: KEY, GAME_ANANOS: fine(), DB: {}, GAME_: fine(), game_lower: fine() };
  assert.deepEqual(clockGames(env).map(([name]) => name), ["ananos", "sunk-cost"]);
  assert.equal(clockGames(env)[1][1], env.GAME_SUNK_COST, "the binding itself");
});

test("the games: no game is no error", async () => {
  const { out, log } = lines();
  assert.deepEqual(await runClock({}, { log }), []);
  assert.deepEqual(out.map(timed), [{ run: "done", games: 0, failed: [] }]);
  // The bindings' type is open (Cloudflare gives them): nothing at all is no game too.
  for (const nothing of [undefined, null]) assert.deepEqual(clockGames(nothing), []);
  await plain404(await clock.fetch(post("/run", `Bearer ${KEY}`), undefined));
});

// One run

test("one run calls every game one time, at the same time", async () => {
  let running = 0;
  let most = 0;
  const calls: string[] = [];
  const slow = (name: string) => ({
    tick: async () => {
      calls.push(name);
      most = Math.max(most, ++running);
      await new Promise((r) => setTimeout(r, 20));
      running--;
      return { scanError: null };
    },
  });
  const results = await runClock({ GAME_A: slow("a"), GAME_B: slow("b"), GAME_C: slow("c") }, quiet);
  assert.deepEqual(calls.sort(), ["a", "b", "c"]);
  assert.equal(most, 3);
  assert.deepEqual(results.map((r) => [r.game, r.ok]), [["a", true], ["b", true], ["c", true]]);
});

test("one run: a game that throws does not stop the others, and the log names it", async () => {
  const { out, log } = lines();
  const broken = {
    tick: async () => {
      throw new Error("Worker exceeded CPU time limit.");
    },
  };
  const results = await runClock({ GAME_A: fine(), GAME_B: broken, GAME_C: fine() }, { log });
  assert.deepEqual(results.map((r) => r.ok), [true, false, true]);
  assert.deepEqual(timed(results[1]), { game: "b", ok: false, error: "Worker exceeded CPU time limit." });
  assert.deepEqual(timed(out.at(-1)!), { run: "done", games: 3, failed: ["b"] });
});

test("one run: a game with no Clock entry (the call is refused) is a failed game, not a failed run", async () => {
  const none = { tick: () => Promise.reject(new TypeError('The RPC receiver does not implement the method "tick".')) };
  const results = await runClock({ GAME_OLD: none, GAME_NEW: fine() }, quiet);
  assert.deepEqual(results.map((r) => [r.game, r.ok]), [["new", true], ["old", false]]);
});

test("one run: a game that throws before it gives a promise is caught too", async () => {
  const bad = {
    tick: () => {
      throw new Error("sync");
    },
  };
  assert.deepEqual(timed((await runClock({ GAME_BAD: bad }, quiet))[0]), { game: "bad", ok: false, error: "sync" });
});

test("one run: a game that never answers is failed after the time limit, and the others are done", async () => {
  const never = { tick: () => new Promise<never>(() => {}) };
  const results = await runClock({ GAME_HUNG: never, GAME_OK: fine() }, { timeoutMs: 30, log: () => {} });
  assert.deepEqual(results.map(timed), [
    { game: "hung", ok: false, error: "no answer in 30 ms" },
    { game: "ok", ok: true },
  ]);
  assert.ok(results[0].ms >= 25, `the hung game was given its time: ${results[0].ms} ms`);
});

test("one run: a scan error is the game's report: the game ran, and the log keeps the words", async () => {
  const { out, log } = lines();
  const results = await runClock({ GAME_A: fine({ scanError: "no node answered" }) }, { log });
  assert.deepEqual(results.map(timed), [{ game: "a", ok: true, scanError: "no node answered" }]);
  assert.deepEqual(timed(out[0]), { game: "a", ok: true, scanError: "no node answered" });
  assert.deepEqual(timed(out[1]), { run: "done", games: 1, failed: [] }, "a scan error does not fail the game");
});

test("one run: a game that answers nothing, or more than the clock reads, is fine; long words are cut", async () => {
  const results = await runClock({ GAME_A: { tick: async () => undefined }, GAME_B: fine({ scanError: null, extra: 1 }), GAME_C: fine({ scanError: "x".repeat(900) }) }, quiet);
  assert.deepEqual(results.map((r) => r.ok), [true, true, true]);
  assert.deepEqual(timed(results[0]), { game: "a", ok: true });
  assert.deepEqual(timed(results[1]), { game: "b", ok: true }, "the clock keeps only what it reads");
  assert.equal(results[2].scanError?.length, 300);
  // A thrown text is cut the same way.
  const loud = {
    tick: async () => {
      throw new Error("y".repeat(900));
    },
  };
  assert.equal((await runClock({ GAME_LOUD: loud }, quiet))[0].error?.length, 300);
});

test("one run writes one line for each game and one for the run", async () => {
  const { out, log } = lines();
  await runClock({ GAME_A: fine(), GAME_B: fine() }, { log });
  assert.deepEqual(out.map((l) => l.game ?? l.run), ["a", "b", "done"]);
});

// The cron trigger

test("the cron trigger starts one run in the background and returns at once", async () => {
  let ticks = 0;
  const { waited, ctx } = ctxOf();
  await clock.scheduled({}, { GAME_A: { tick: async () => void ticks++ } }, ctx);
  assert.equal(waited.length, 1);
  await waited[0];
  assert.equal(ticks, 1);
});

// "Run now"

const env = (extra: object = {}) => ({ GAME_A: fine(), ...extra });

test('"Run now" is off with no key: every request is a plain 404 and no game runs', async () => {
  let ticks = 0;
  const games = { GAME_A: { tick: async () => void ticks++ } };
  for (const request of [post("/run"), post("/run", `Bearer ${KEY}`), post("/run", "Bearer "), post("/", undefined, "GET")]) await plain404(await clock.fetch(request, games));
  assert.equal(ticks, 0);
});

test('"Run now" is off with a short key, even when the caller knows it', async () => {
  let ticks = 0;
  const games = (key: string) => ({ GAME_A: { tick: async () => void ticks++ }, RUN_KEY: key });
  assert.equal((await clock.fetch(post("/run", "Bearer short"), games("short"))).status, 404);
  // 15 characters is short; 16 is the first length that turns it on.
  await plain404(await clock.fetch(post("/run", `Bearer ${"k".repeat(15)}`), games("k".repeat(15))));
  assert.equal(ticks, 0);
  assert.equal((await clock.fetch(post("/run", `Bearer ${"k".repeat(16)}`), games("k".repeat(16)))).status, 200);
  assert.equal(ticks, 1);
  // A key that is not a text (a binding by that name) is no key.
  await plain404(await clock.fetch(post("/run", `Bearer ${KEY}`), { GAME_A: fine(), RUN_KEY: { toString: () => KEY } }));
});

test('"Run now" with the key: a wrong key, a wrong method and a wrong path are the same 404', async () => {
  let ticks = 0;
  const withKey = { GAME_A: { tick: async () => void ticks++ }, RUN_KEY: KEY };
  for (const request of [
    post("/run"),
    post("/run", `Bearer ${KEY}x`),
    post("/run", `Bearer ${KEY.slice(1)}`),
    post("/run", KEY),
    post("/run", `bearer ${KEY}`),
    post("/run", `Bearer ${KEY}`, "GET"),
    post("/run/", `Bearer ${KEY}`),
    post("/", `Bearer ${KEY}`),
  ]) {
    await plain404(await clock.fetch(request, withKey));
  }
  assert.equal(ticks, 0, "no game runs for a refused request");
});

test('"Run now" with the right key runs every game and answers with the results, never from a cache and never with the key', async () => {
  const down = {
    tick: async () => {
      throw new Error("down");
    },
  };
  const r = await clock.fetch(post("/run", `Bearer ${KEY}`), env({ RUN_KEY: KEY, GAME_B: down }));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Cache-Control"), "no-store");
  const body = (await r.json()) as { results: ClockResult[] };
  assert.deepEqual(body.results.map((x) => [x.game, x.ok]), [["a", true], ["b", false]]);
  assert.ok(!JSON.stringify(body).includes(KEY));
  assert.ok(![...r.headers.values()].join("\n").includes(KEY));
});

// The options

test("the defaults: GAME_, RUN_KEY, 25 seconds, and the log is console.log", async () => {
  assert.deepEqual([CLOCK_PREFIX, CLOCK_RUN_KEY, CLOCK_TIMEOUT_MS], ["GAME_", "RUN_KEY", 25_000]);
  const said: unknown[][] = [];
  const real = console.log;
  console.log = (...words: unknown[]) => void said.push(words);
  try {
    await runClock({ GAME_A: fine() });
    await createClock().fetch(post("/run", `Bearer ${KEY}`), env({ RUN_KEY: KEY }));
  } finally {
    console.log = real;
  }
  const run = [{ game: "a", ok: true }, { run: "done", games: 1, failed: [] }];
  assert.deepEqual(said.map((words) => timed(JSON.parse(String(words[0])))), [...run, ...run]);
  assert.ok(said.every((words) => words.length === 1 && !String(words[0]).includes(KEY)), "one text a line, and never the key");
});

test("the prefix option: another start of the bindings' names; an empty one is the default", async () => {
  const bindings = { GAME_A: fine(), TIMED_B: fine(), TIMED_MY_GAME: fine(), TIMED_: fine(), RUN_KEY: KEY };
  assert.deepEqual(clockGames(bindings, "TIMED_").map(([name]) => name), ["b", "my-game"]);
  assert.deepEqual(clockGames(bindings, "").map(([name]) => name), ["a"]);
  assert.deepEqual((await runClock(bindings, { prefix: "TIMED_", log: () => {} })).map((r) => r.game), ["b", "my-game"]);
});

test("createClock's options reach the cron trigger and \"Run now\": the prefix, the time limit and the log", async () => {
  const { out, log } = lines();
  const own = createClock({ prefix: "TIMED_", timeoutMs: 30, log });
  const bindings = { GAME_A: fine(), TIMED_HUNG: { tick: () => new Promise<never>(() => {}) }, TIMED_OK: fine(), RUN_KEY: KEY };
  const { waited, ctx } = ctxOf();
  await own.scheduled({}, bindings, ctx);
  await waited[0];
  assert.deepEqual(out.map(timed), [{ game: "hung", ok: false, error: "no answer in 30 ms" }, { game: "ok", ok: true }, { run: "done", games: 2, failed: ["hung"] }]);
  out.length = 0;
  const r = await own.fetch(post("/run", `Bearer ${KEY}`), bindings);
  assert.deepEqual(((await r.json()) as { results: ClockResult[] }).results.map((x) => [x.game, x.ok]), [["hung", false], ["ok", true]]);
  assert.equal(out.length, 3, "\"Run now\" writes the same lines");
});

test("the runKey option: \"Run now\" reads the secret of that name, and no other", async () => {
  const own = createClock({ runKey: "CLOCK_KEY", log: () => {} });
  const other = "o".repeat(32);
  await plain404(await own.fetch(post("/run", `Bearer ${KEY}`), env({ RUN_KEY: KEY })));
  await plain404(await own.fetch(post("/run", `Bearer ${KEY}`), env({ RUN_KEY: KEY, CLOCK_KEY: other })));
  assert.equal((await own.fetch(post("/run", `Bearer ${other}`), env({ RUN_KEY: KEY, CLOCK_KEY: other }))).status, 200);
  // An empty name is the default name.
  assert.equal((await createClock({ runKey: "", log: () => {} }).fetch(post("/run", `Bearer ${KEY}`), env({ RUN_KEY: KEY }))).status, 200);
});
