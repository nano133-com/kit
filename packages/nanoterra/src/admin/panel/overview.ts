// The Home tab's facts (./views/home.ts draws them; the design's concept C "Setup, then run"): which of the two modes Home is in, the numbered setup
// steps and whether each is done, what to send back and why, the best sellers, and the notes of the game's own. Pure: no page, so a test reads each one.
//
// Every fact comes from data, never from the English of the status's warnings: the summary's `setup` (test mode, the bot check, the node key, the
// Nanoterra id), the codes of its `notes`, the owner address, looks.json and plays.json, and the game's settings (the paid-round rules).
//
// Retired in 0.21.0 (the old Overview): the KPI row, the glance cards (Game switches, Shelf), the "To send back" card (Sales > Send back now), the three
// first steps and the banner. `overviewView` is gone; `bestSellers` stays, with the money as exact XNO.

import type { Look } from "../../looks/look.js";
import type { Play } from "../../looks/play.js";
import { PASSKEY_PREVIEW_NOTE, previewHost } from "../../player-signin/host.js";
import type { AdminNote, AdminSummary, NoteCode, SetupFacts } from "../store.js";
import type { GameState } from "../switches.js";
import { shortAddress } from "./dom.js";
import { usd, xno } from "./format.js";

/** "1 sale", "31 sales", "1,234 sales". */
const count = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

// ---- The two modes --------------------------------------------------------------------------------------------------------------

/** The setup steps, in their order on the page. */
export type StepId = "address" | "looks" | "botCheck" | "nodeKey" | "goLive" | "nanoterraId" | "rules";
/** One line of "How to fix": words, and the names to type (an env name, a file, a value) as code. */
export type FixPart = string | { code: string };

export type HomeStep = {
  id: StepId;
  /** Its number on the page, from 1. */
  n: number;
  name: string;
  done: boolean;
  /** Not needed to earn (the node key): the step says "Advised", and it does not keep Home in setup. */
  advised?: boolean;
  /** One short line under the name. While a step is done only the owner address has one (the address, short). */
  line?: string;
  /** The line is an address: monospace. */
  mono?: boolean;
  /** "How to fix", for a step done outside the panel (an env name, a deploy): its lines. */
  fix?: FixPart[][];
  /** A step the panel does itself: "looks" opens the Looks tab, "confirm" is "I confirm" (behind a confirm step). */
  act?: "looks" | "confirm";
};

export type StepFacts = {
  looks: readonly Look[];
  plays: readonly Play[];
  /** The game's settings (the paid-round rules); null until /game was read: the rules step stays out until then. */
  game: GameState | null;
  /** The game's config file ("game.config.json"). */
  defaultsFile?: string;
  /** The game's words for a missing owner address (the mount option `noAddressHelp`). */
  noAddressHelp?: string;
};

/** The codes of the summary's notes. A summary without notes (an older handler) has none. */
const codesOf = (s: { notes?: readonly AdminNote[] }): Set<NoteCode> => new Set((s.notes ?? []).flatMap((n) => (n.code ? [n.code] : [])));

/**
 * The setup steps (concept C, with the final design's fix: there is no "Game switches" step, so nothing is posted): 1 Owner address, 2 Looks for sale,
 * 3 Bot check, 4 Node key (Advised), 5 Go live, 6 Nanoterra id, and 7 Paid round rules for a game that sells rounds (once /game was read).
 */
export function homeSteps(s: Pick<AdminSummary, "address" | "notes"> & Partial<Pick<AdminSummary, "setup" | "testMode" | "turnstile">>, o: StepFacts): HomeStep[] {
  const codes = codesOf(s);
  // A summary with no setup facts (a handler older than 0.21.0): the two facts the status always had; the others are taken as done.
  const facts: SetupFacts = s.setup ?? { testMode: s.testMode ?? false, turnstile: s.turnstile ?? true, nodeKey: true, nanoterraId: true };
  const file = o.defaultsFile ?? "game.config.json";
  const address = Boolean(s.address) && !codes.has("no_address");
  const steps: Omit<HomeStep, "n">[] = [
    {
      id: "address",
      name: "Owner address",
      done: address,
      ...(address ? { line: shortAddress(s.address!), mono: true } : { line: "No address is set.", fix: [[o.noAddressHelp ?? "Set the game's owner address, then deploy again."]] }),
    },
    {
      id: "looks",
      name: "Looks for sale",
      // A round on sale sells too: a game of rounds only is not asked for a priced look.
      done: o.looks.some((l) => l.priceUsd > 0) || o.plays.length > 0,
      line: "No look has a price.",
      act: "looks",
    },
    {
      id: "botCheck",
      name: "Bot check",
      done: facts.turnstile,
      line: "Bots are not checked.",
      fix: [["Make a free Turnstile widget in Cloudflare."], ["Set ", { code: "TURNSTILE_SITE_KEY" }, " and the secret ", { code: "TURNSTILE_SECRET" }, "."], ["Deploy again."]],
    },
    {
      id: "nodeKey",
      name: "Node key",
      advised: true,
      done: facts.nodeKey,
      line: "Public nodes only.",
      fix: [["Get a key from a Nano node service."], ["Set the secret ", { code: "NODE_API_KEY" }, "."], ["Deploy again."]],
    },
    {
      id: "goLive",
      name: "Go live",
      done: !facts.testMode,
      line: "Payments are not real.",
      fix: [["Set ", { code: "TEST_MODE" }, " to ", { code: "false" }, "."], ["Deploy again. Pay screens stop saying “TEST MODE: DO NOT PAY”."]],
    },
    {
      id: "nanoterraId",
      name: "Nanoterra id",
      done: facts.nanoterraId,
      line: "After Nanoterra lists your game.",
      fix: [["Add ", { code: '"nanoterraId"' }, " to ", { code: file }, ": your game's id on Nanoterra."], ["Deploy again. The friends list then works."]],
    },
  ];
  if (o.plays.length && o.game) {
    steps.push({
      id: "rules",
      name: "Paid round rules",
      done: o.game.legal.lawsConfirmedAt !== null,
      // Outside test mode a missing confirmation keeps every round order closed (the Legal rules).
      line: facts.testMode ? "Needed before you go live." : "No player can buy a round now.",
      act: "confirm",
    });
  }
  return steps.map((step, i) => {
    const out: HomeStep = { ...step, n: i + 1 };
    // A step that is done says only "Done" (the owner address keeps its short address).
    if (out.done) {
      delete out.fix;
      delete out.act;
      if (!out.mono) delete out.line;
    }
    return out;
  });
}

/** Whether any payment came: a sale, or a payment to send back (sent or not). */
const paidOnce = (s: Pick<AdminSummary, "totals" | "late" | "sendBack">): boolean => s.totals.paid.count > 0 || (s.late?.length ?? 0) > 0 || (s.sendBack?.length ?? 0) > 0;

export type HomeMode = "setup" | "run";

/**
 * Setup while a needed step is not done and no payment came yet (concept C). Then Home runs: the money, the To do, the sales. A needed step that is not
 * done after the first payment (the bot check turned off, say) comes back as a line of the To do, not the whole list of steps. The node key is advised,
 * not needed: it never keeps Home in setup.
 */
export function homeMode(s: Pick<AdminSummary, "totals" | "late" | "sendBack">, steps: readonly HomeStep[]): HomeMode {
  return !paidOnce(s) && steps.some((step) => !step.done && !step.advised) ? "setup" : "run";
}

// ---- The page title --------------------------------------------------------------------------------------------------------------

/** The run Home's title, the money ("9.7252 XNO earned", 4 decimals: decision D4), and its line ("≈ $10.31", "31 sales", "24 players"). No sale: "No sales yet". */
export function homeTitle(s: Pick<AdminSummary, "totals" | "players">): { title: string; facts: string[] } {
  const paid = s.totals.paid;
  if (paid.count <= 0) return { title: "No sales yet", facts: [] };
  return { title: `${xno(paid.xno)} XNO earned`, facts: [`≈ ${usd(paid.usd)}`, count(paid.count, "sale"), count(s.players.length, "player")] };
}

// ---- The To do: what to send back ------------------------------------------------------------------------------------------------

export type SendBackTask = {
  /** "4 payments to send back". */
  title: string;
  /** The amount, 4 decimals ("1.8966"), and its dollars ("$2.00"). */
  xno: string;
  usd: string;
  /** Why, one fact each: "3 paid late", "1 round not used in time". */
  reasons: string[];
};

/** The payments still to send back (not marked sent: `totals.sendBack` counts only those), or null when there is none. */
export function sendBackTask(s: Pick<AdminSummary, "totals" | "late" | "sendBack">): SendBackTask | null {
  const t = s.totals.sendBack;
  if (!t || t.count <= 0) return null;
  const open = [...(s.late ?? []), ...(s.sendBack ?? [])].filter((x) => !x.sent);
  const n = (why: string) => open.filter((x) => x.why === why).length;
  const reasons: string[] = [];
  if (n("paid_late")) reasons.push(`${n("paid_late").toLocaleString("en-US")} paid late`);
  if (n("not_used_in_time")) reasons.push(`${count(n("not_used_in_time"), "round")} not used in time`);
  if (n("no_play")) reasons.push(`${count(n("no_play"), "round")} no longer sold`);
  if (n("deleted_player")) reasons.push(n("deleted_player") === 1 ? "1 round of a deleted player" : `${count(n("deleted_player"), "round")} of deleted players`);
  return { title: `${count(t.count, "payment")} to send back`, xno: xno(t.xno), usd: usd(t.usd), reasons };
}

// ---- The best sellers ------------------------------------------------------------------------------------------------------------

/** A look or a round that sold: its paid orders and their money, exact (the XNO as text, every digit; D4's 4 decimals are for the screen only). */
export type BestSeller = { id: string; name: string; sold: number; xno: string; usd: string; round: boolean };

const DECIMAL = /^(\d+)(?:\.(\d+))?$/;

/** The sum of amounts written as decimal text, exact ("0.25" + "0.058" = "0.308"). Text that is not an amount counts as nothing. */
export function sumDecimal(values: readonly string[]): string {
  const parts = values.map((v) => DECIMAL.exec(String(v).trim())).filter((m): m is RegExpExecArray => m !== null);
  const places = Math.max(0, ...parts.map((m) => (m[2] ?? "").length));
  let total = 0n;
  for (const m of parts) total += BigInt(m[1] + (m[2] ?? "").padEnd(places, "0"));
  if (!places) return total.toString();
  const digits = total.toString().padStart(places + 1, "0");
  return `${digits.slice(0, -places)}.${digits.slice(-places)}`;
}

/**
 * Every look and round that sold (paid orders only), best first: by XNO earned, then by the number sold, then by name. A look's name is its looks.json
 * name; a look that left looks.json keeps the name its orders give. Pure.
 */
export function bestSellers(s: Pick<AdminSummary, "orders">, looks: readonly Look[]): BestSeller[] {
  const rows = new Map<string, { name: string; round: boolean; xno: string[]; usd: string[] }>();
  for (const o of s.orders) {
    if (o.status !== "paid") continue;
    const row = rows.get(o.lookId) ?? { name: o.look, round: o.kind === "play", xno: [], usd: [] };
    row.xno.push(o.xno);
    row.usd.push(o.usd);
    rows.set(o.lookId, row);
  }
  const names = new Map(looks.map((l) => [l.id, l.name]));
  return [...rows]
    .map(([id, r]): BestSeller => ({ id, name: (!r.round && names.get(id)) || r.name || id, sold: r.xno.length, xno: sumDecimal(r.xno), usd: sumDecimal(r.usd), round: r.round }))
    .sort((a, b) => compareAmount(b.xno, a.xno) || b.sold - a.sold || a.name.localeCompare(b.name, "en"));
}

/** Two amounts as decimal text, by value. */
function compareAmount(a: string, b: string): number {
  const x = sumDecimal([a, "0"]);
  const y = sumDecimal([b, "0"]);
  const [xw, xf = ""] = x.split(".");
  const [yw, yf = ""] = y.split(".");
  const whole = BigInt(xw) - BigInt(yw);
  if (whole) return whole < 0n ? -1 : 1;
  const n = Math.max(xf.length, yf.length);
  const fx = xf.padEnd(n, "0");
  const fy = yf.padEnd(n, "0");
  return fx < fy ? -1 : fx > fy ? 1 : 0;
}

// ---- The notes of the game's own -------------------------------------------------------------------------------------------------

/**
 * The lines of "Notes from your game": every warning the kit cannot sort (a note with no code), word for word. A coded note is a step (test mode, the
 * address, the bot check, the node key, the Nanoterra id) or the To do (paid late, rounds to send back), so it does not show twice. On a preview address
 * (`*.workers.dev`) of a game that offers its players a passkey, the passkey note comes last.
 */
export function homeNotes(s: Pick<AdminSummary, "warnings"> & { notes?: readonly AdminNote[] }, playerPasskeys: boolean | undefined, hostname: string): string[] {
  const notes: readonly AdminNote[] = s.notes ?? s.warnings.map((text) => ({ text }));
  const lines = notes.filter((n) => !n.code).map((n) => n.text);
  return playerPasskeys && previewHost(hostname) ? [...lines, PASSKEY_PREVIEW_NOTE] : lines;
}
