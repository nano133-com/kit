// "@nano133/nanoterra/clock": one Cloudflare Worker, "the clock", that holds one cron trigger and starts the timed work of every game of the account.
//
//   import { createClock } from "@nano133/nanoterra/clock";
//   export default createClock();                    // the whole clock Worker
//
// WHY. The Workers Free plan gives one Cloudflare account 5 cron triggers. A game that sells for Nano needs a timed job (the shop's payment scan finds a
// payment that arrived after the player closed the pay screen, and the clean-ups delete rows that nobody needs any more). With a trigger in each game,
// the sixth game has none. With the clock, every game shares one trigger.
//
// HOW. Each game exports a named entry, a class `Clock` with one method, `tick()` (the README's "In each game": 10 lines that stay in the game). The
// clock has one service binding to each game, named GAME_<NAME>, with `"entrypoint": "Clock"`. A run calls every `tick()` at the same time. Each call
// is its own invocation of the game's Worker: the game's code, the game's database, the game's own CPU time and subrequest limits. The clock only
// starts them and writes one log line for each.
//
// WHAT IS NOT HERE: the game's side. Its class extends `WorkerEntrypoint` of the module "cloudflare:workers", which exists only inside Cloudflare. Node
// cannot load that module, and this package's tests and many games' tests run in Node. So this file imports nothing and names no type of a Cloudflare
// package: the three shapes it needs (a game's binding, the trigger's context, the Worker) are written out below. The clock holds no key, moves no
// Nano and has no database.

/** What a game's `tick()` answers. A game may answer more; the clock reads only this. Never a secret: it goes into the clock's log. */
export type ClockTick = { scanError?: string | null };

/** One game's result of one run: what its log line holds. */
export type ClockResult = { game: string; ok: boolean; ms: number; scanError?: string; error?: string };

/** A game as the clock sees it: the service binding to the game's `Clock` entry. */
export type ClockGame = { tick(): Promise<ClockTick | undefined> };

/** The part of a Worker's context that the clock uses (Cloudflare's `ExecutionContext` has it). */
export type ClockContext = { waitUntil(promise: Promise<unknown>): void };

/**
 * The clock Worker: the default export of its entry file. `env` is the Worker's bindings as Cloudflare gives them; its type is open, so the Worker fits
 * Cloudflare's `ExportedHandler` with any `Env` type, or with none.
 */
export type ClockWorker = {
  /** The cron trigger. The run goes on after this returns; Cloudflare gives a timed run up to 15 minutes. */
  scheduled(controller: unknown, env: unknown, ctx: ClockContext): Promise<void>;
  /** "Run now", for the owner. Everything else, and every wrong key, is a plain 404. */
  fetch(request: Request, env: unknown): Promise<Response>;
};

export type ClockOptions = {
  /** What the name of a game's binding starts with. Default "GAME_" (CLOCK_PREFIX); an empty text is the default too. */
  prefix?: string;
  /** How long one game may take to answer, in ms. Default 25 s (CLOCK_TIMEOUT_MS). */
  timeoutMs?: number;
  /** Gets one line for each game and one for the run, as JSON text. Default `console.log` (Workers Logs can filter on a field). */
  log?: (line: string) => void;
  /** The name of the secret that turns "Run now" on. Default "RUN_KEY" (CLOCK_RUN_KEY). `runClock` does not read it. */
  runKey?: string;
};

/** A game that does not answer in this time counts as failed for the run. Its own Worker may still finish the work. */
export const CLOCK_TIMEOUT_MS = 25_000;
/** What the name of a game's binding starts with: GAME_MY_GAME is the game "my-game". */
export const CLOCK_PREFIX = "GAME_";
/** The secret that turns "Run now" on. */
export const CLOCK_RUN_KEY = "RUN_KEY";

/** "Run now" stays off with a shorter secret. */
const KEY_MIN = 16;
const short = (text: unknown) => String(text).slice(0, 300);
/** The Worker's bindings by name. */
const bindings = (env: unknown) => (env ?? {}) as Record<string, unknown>;

/** The games of this account: every binding whose name starts with the prefix, by name. GAME_SUNK_COST is "sunk-cost". */
export function clockGames(env: unknown, prefix: string = CLOCK_PREFIX): [string, ClockGame][] {
  const start = prefix || CLOCK_PREFIX;
  const all = bindings(env);
  return Object.keys(all)
    .filter((key) => key.startsWith(start) && key.length > start.length)
    .sort()
    .map((key) => [key.slice(start.length).toLowerCase().replaceAll("_", "-"), all[key] as ClockGame]);
}

async function runOne(name: string, game: ClockGame, timeoutMs: number): Promise<ClockResult> {
  const started = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${timeoutMs} ms`)), timeoutMs);
    });
    const tick = await Promise.race([game.tick(), late]);
    const scanError = tick?.scanError ? short(tick.scanError) : undefined;
    // A scan error is the game's own report (a node refused or was slow): the game ran, and its next scan tries again.
    return { game: name, ok: true, ms: Date.now() - started, ...(scanError ? { scanError } : {}) };
  } catch (e) {
    // The game's Worker threw, Cloudflare refused it (a limit), or it has no `Clock` entry. The other games go on.
    return { game: name, ok: false, ms: Date.now() - started, error: short(e instanceof Error ? e.message : e) };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * One run: every game at the same time, one result for each. A game that fails, throws or never answers does not stop another, and never makes
 * this throw. `log` gets one line for each game and one for the run, as JSON.
 */
export async function runClock(env: unknown, options: ClockOptions = {}): Promise<ClockResult[]> {
  const log = options.log ?? ((line: string) => console.log(line));
  const timeoutMs = options.timeoutMs ?? CLOCK_TIMEOUT_MS;
  const started = Date.now();
  const results = await Promise.all(clockGames(env, options.prefix).map(([name, game]) => runOne(name, game, timeoutMs)));
  for (const result of results) log(JSON.stringify(result));
  log(JSON.stringify({ run: "done", games: results.length, failed: results.filter((r) => !r.ok).map((r) => r.game), ms: Date.now() - started }));
  return results;
}

/** Two texts are the same, in a time that does not depend on where they differ. */
async function sameText(a: string, b: string): Promise<boolean> {
  const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/**
 * The clock Worker. `scheduled` is the cron trigger: it starts one run in the background and returns at once.
 *
 * `fetch` is "Run now", for the owner: `POST /run` with `Authorization: Bearer <RUN_KEY>`. It is off unless the secret is set (16 characters or
 * more), and the Worker has no address at all unless its wrangler.jsonc gives it one. Everything else, and every wrong key, is a plain 404: the
 * clock tells a stranger nothing. The answer holds the run's results, never the key, and is never kept by a cache.
 */
export function createClock(options: ClockOptions = {}): ClockWorker {
  const runKey = options.runKey || CLOCK_RUN_KEY;
  return {
    async scheduled(_controller, env, ctx) {
      ctx.waitUntil(runClock(env, options));
    },
    async fetch(request, env) {
      const secret = bindings(env)[runKey];
      const key = typeof secret === "string" ? secret : "";
      const given = request.headers.get("Authorization") ?? "";
      const allowed = key.length >= KEY_MIN && request.method === "POST" && new URL(request.url).pathname === "/run" && (await sameText(given, `Bearer ${key}`));
      if (!allowed) return new Response("Not found", { status: 404 });
      return Response.json({ results: await runClock(env, options) }, { headers: { "Cache-Control": "no-store" } });
    },
  };
}
