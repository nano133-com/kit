// Sign in from Nanoterra on a Cloudflare Worker (the game starter's way): the client id, the secret and (tests only) the stand-in's address from the
// Worker's environment, the "works once" store on D1 (`hits`), and the visitor by CF-Connecting-IP. The game gives the rest (`signIn`, `session`,
// `keep`, `enabled`, its words or screens).
//
//   import { createWorkerConnect } from "@nano133/nanoterra/connect/worker";
//   const connect = createWorkerConnect(env, { signIn, session, keep, enabled });
//   const answer = await connect.handle(request);   // null for any other path
//
// "Connect my game" (since 0.41.0; ./game.ts): the pair is set by hand, or the game keeps the one that the button gave it, in one row of `meta`.
//
//   env = await withNanoterraPair(env);   // first, before anything reads NANOTERRA_CLIENT_ID or NANOTERRA_SECRET
//   const answer = await createWorkerConnectGame(env, { address }).handle(request);   // GET /nanoterra/connect; null for any other path

import { ConnectSetupError, createConnect, setupWrongConnect, type Connect, type ConnectOnce, type ConnectOptions } from "./core.js";
import { createD1Made, createD1Once, readD1Pair, saveD1Pair } from "./adapters/d1.js";
import { answerConnectGame, type ConnectGameOptions } from "./game.js";
import { type D1CounterLike } from "../shop/adapters/d1-limit.js";

/** What the Worker reads from its environment. NANOTERRA_SECRET is a secret (`npx wrangler secret put NANOTERRA_SECRET`); the client id is a setting. */
export type ConnectEnv = {
  NANOTERRA_CLIENT_ID?: string;
  NANOTERRA_SECRET?: string;
  /** Nanoterra's site. Not set: nanoterra.party. Tests and a local dev server only: a stand-in on this computer. Anything else is "not set up". */
  NANOTERRA_ORIGIN?: string;
  DB?: D1CounterLike;
};

/**
 * An optional setting or secret (the starter's `setting`): its value without spaces around it, or undefined when it is not set. The "Deploy to
 * Cloudflare" setup page needs a value in every field, so "none", "skip", "off" and "-" (in any case) also mean "not set".
 */
export function setting(v?: string): string | undefined {
  const s = (v ?? "").trim();
  return s && !/^(none|skip|off|-)$/i.test(s) ? s : undefined;
}

/**
 * The secrets that this process read from the database. A pair with one of them was not set by hand, however the game hands its settings on, and
 * its pending sign-ins must be ones that the game wrote down.
 */
const fromDatabase = new Set<string>();
const isStored = (env: ConnectEnv): boolean => fromDatabase.has(setting(env.NANOTERRA_SECRET) ?? "");

/**
 * True when the creator set NANOTERRA_SECRET: the hand settings are then the pair, and the stored one is not read. A client id alone signs nobody
 * in, so it is not a hand setup: the stored pair stays.
 */
const byHand = (env: ConnectEnv): boolean => !isStored(env) && !!setting(env.NANOTERRA_SECRET);

/**
 * The game's settings with its pair: the hand settings first, else the pair that "Connect my game" stored. Call it on each request that signs someone
 * in from Nanoterra or asks whether the game can, and give the result to all that reads the pair: the player's connect, the admin's sign-in, the admin
 * page's flags and the maintenance notice. A database fault leaves the settings as they are: "not connected".
 */
export async function withNanoterraPair<E extends ConnectEnv>(env: E): Promise<E> {
  if (byHand(env) || !env.DB) return env;
  const pair = await readD1Pair(env.DB).catch(() => null);
  if (!pair) return env;
  fromDatabase.add(pair.secret);
  return { ...env, NANOTERRA_CLIENT_ID: pair.clientId, NANOTERRA_SECRET: pair.secret };
}

export type WorkerConnectGameOptions = Pick<ConnectGameOptions, "address" | "enabled" | "origin" | "limit" | "fetch" | "log">;

/** "Connect my game" on a Worker: GET /nanoterra/connect. The pair goes into the `meta` table of env.DB (the shop's d1.sql makes it, and `hits`). */
export function createWorkerConnectGame(env: ConnectEnv, options: WorkerConnectGameOptions): { handle(req: Request): Promise<Response | null> } {
  const db = env.DB;
  return {
    handle: (req) =>
      answerConnectGame(req, {
        ...options,
        enabled: async () => {
          // A database that cannot be read cannot keep a pair: then "store-failed", with no call to Nanoterra.
          if (db) await readD1Pair(db);
          return options.enabled ? options.enabled() : true;
        },
        byHand: byHand(env),
        save: db ? (pair) => saveD1Pair(db, pair) : null,
        site: setting(env.NANOTERRA_ORIGIN),
      }),
  };
}

export type WorkerConnectOptions =Omit<ConnectOptions, "clientId" | "secret" | "site" | "once"> & {
  /** The "works once" store. Default: D1 on `db` (default `env.DB`), the starter's `hits` table. */
  once?: ConnectOnce;
  db?: D1CounterLike;
};

export function createWorkerConnect(env: ConnectEnv, options: WorkerConnectOptions): Connect {
  const db = options.db ?? env.DB;
  const once = options.once ?? (db ? createD1Once(db) : undefined);
  if (!once) throw new TypeError("connect: give the Worker's D1 database (env.DB or `db`) or a `once` store");
  try {
    // With a stored pair a pending sign-in is written down (in `hits`), so that a copy of the database signs nobody in. A secret set by hand is
    // not in the database: its sign-ins are as before.
    return createConnect({ made: db && isStored(env) ? createD1Made(db) : undefined, ...options,clientId: setting(env.NANOTERRA_CLIENT_ID), secret: setting(env.NANOTERRA_SECRET), site: setting(env.NANOTERRA_ORIGIN), once });
  } catch (e) {
    // A weak NANOTERRA_SECRET (or signingKey): the Worker reads it at each request, so it fails here, closed. The four routes answer a 500 page that
    // names no value; the rest of the game goes on.
    if (e instanceof ConnectSetupError) return setupWrongConnect(options);
    throw e;
  }
}
