// What a game gives the admin handler: a store (an adapter for its database) and a status. The package has no database of its own.

import type { GamePatch } from "./switches.js";

/** Money as the admin page shows it: a count, the XNO text and the US dollars as text. */
export type Money = { count: number; xno: string; usd: string };

export type OrderStatus = "open" | "paid" | "expired" | "paid_late";

export type AdminOrder = {
  id: string;
  /** The player's Nano address. */
  player: string;
  /** The id of what the order sells: a look's, or a play's (`kind` "play"). */
  lookId: string;
  /** Only on a play's order (a round, a level, a life or a continue): "play". */
  kind?: "play";
  /** What the player reads for the look or the play (the handler fills it from `lookName`, or from plays.json). */
  look: string;
  usd: string;
  xno: string;
  status: OrderStatus | string;
  createdAt: number;
  expiresAt: number;
  paidAt: number | null;
  payer: string | null;
  hash: string | null;
};

/** A player, the looks that paid orders gave them, and (only when they have some) their credits that wait for a round, by play. */
export type AdminPlayer = { player: string; looks: { id: string; name: string; at: number }[]; ready?: { id: string; name: string; ready: number }[] };

/**
 * What one play (plays.json) has done: `sold` paid orders, `used` credits that a round used, `ready` credits that wait in their time, `late` payments
 * that came after the order ended (no credit: to send back), `notUsedInTime` credits past their end, or of a play no longer in plays.json (to send back).
 */
export type PlayStats = { playId: string; sold: number; used: number; ready: number; late: number; notUsedInTime: number };

/**
 * A paid play to send back by hand (the kit holds no key): a credit not used in its time ("not_used_in_time"), an unused credit of a play that is no
 * longer in plays.json ("no_play": the game cannot use it), or the unused credit of a player who used "Delete my data" ("deleted_player": the credit
 * went, the order kept its payer and the mark that it was unused). The payer and the amount say where and how much.
 */
export type SendBack = { orderId: string; playId: string; payer: string; xno: string; usd: string; paidAt: number | null; why: "not_used_in_time" | "no_play" | "deleted_player" };

/**
 * A late payment to send back by hand: an order that was paid after it ended (status "paid_late"; the shop gave nothing for it). `why` is always
 * "paid_late", so a list of these and the `SendBack` plays reads the same. `kind` is "play" for a play's order (`lookId` then holds the play's id).
 */
export type LateBack = { orderId: string; why: "paid_late"; lookId: string; kind?: "play"; player: string; payer: string | null; xno: string; usd: string; paidAt: number | null; hash: string | null };

/** Who said that a payment went back: the owner ("I sent it" in the panel), or the chain (the unmatched read saw the owner's own send to that payer, of that amount). */
export type SentBy = "owner" | "chain";

/**
 * The mark of one payment to send back, by its order id (a late payment's, or a paid play's: a credit's id is its order's), as a store keeps it.
 * `sent: false` is the owner's Undo. It stays kept: the chain then leaves that payment alone, so the owner's word always wins over the chain's.
 */
export type SentMark = { id: string; sent: boolean; at: number; by: SentBy };

/** What each payment to send back says in the summary: whether it went back, when (the press, or the send on the chain), and who said so. */
export type SentState = { sent: boolean; sentAt: number | null; sentBy: SentBy | null };

/** The id of a payment to send back, as the route takes it: an order id (the shop's are 24 hex characters). Never a "/" or a space. */
export const SEND_BACK_ID = /^[A-Za-z0-9_-]{1,100}$/;

/**
 * Where an adapter keeps a mark: the row "sentback:<order id>" of the game's meta table (D1) or meta collection (Firestore), the same place as the
 * settings, so a game needs no new table and no migration. Its value is who marked it sent ("owner", "chain"), or "undone" (the owner's Undo); its
 * `at` is the mark's time.
 */
export const SENT_BACK_PREFIX = "sentback:";
export const sentMarkValue = (m: Pick<SentMark, "sent" | "by">): string => (m.sent ? m.by : "undone");
/** A kept mark read back from its meta row, or null when the row is not one (another key, an odd value, a time that is not a number). */
export function sentMarkOf(key: unknown, value: unknown, at: unknown): SentMark | null {
  if (typeof key !== "string" || !key.startsWith(SENT_BACK_PREFIX)) return null;
  const id = key.slice(SENT_BACK_PREFIX.length);
  const time = typeof at === "number" ? at : typeof at === "string" && /^\d{1,16}$/.test(at) ? Number(at) : NaN;
  if (!SEND_BACK_ID.test(id) || !Number.isFinite(time)) return null;
  if (value === "owner" || value === "chain") return { id, sent: true, at: time, by: value };
  if (value === "undone") return { id, sent: false, at: time, by: "owner" };
  return null;
}

/**
 * What the store needs to know of the plays: whether a play id is in plays.json (`isPlay`; the handler passes it when it was given plays). A credit of
 * a play that is not can never be used: it is not ready, and is listed to send back. Each credit's end is its own (fixed when it was paid).
 */
export type SummaryOptions = { isPlay?: (playId: string) => boolean };

/** The numbers of the orders and the looks that players own. */
export type StoreSummary = {
  counts: { open: number; paid: number; expired: number; paid_late: number };
  /** `sendBack`: the late payments and the paid plays to send back, together (the "To send back" number). A store with no plays may leave it out. */
  totals: { paid: Money; paidLate: Money; sendBack?: Money };
  /** Newest first, at most 500. `look` is filled by the handler. */
  orders: Omit<AdminOrder, "look">[];
  /** Players and the looks that a paid order gave them (and their ready credits). `name` is filled by the handler. */
  players: { player: string; looks: { id: string; at: number }[]; ready?: { id: string; ready: number }[] }[];
  /** The price of XNO in US dollars that the game uses, and where it came from. */
  rate: { usd: number; sources: string[]; at: number } | null;
  /** Each play that sold or has credits (a store that sells no plays leaves it out or gives none). */
  plays?: PlayStats[];
  /** The paid plays to send back by hand, oldest payment first. */
  sendBack?: SendBack[];
  /**
   * Every late payment (status "paid_late"), oldest payment first: the late part of what to send back, with no cap (`orders` holds only the newest
   * ORDERS_SHOWN). A store that leaves it out gets the late orders of `orders` from the handler.
   */
  late?: LateBack[];
};

/**
 * One admin sign-in, as the panel lists it: when, the rough country (two letters, or null when the game did not know it) and a short browser name ("Chrome on macOS").
 * Nothing else: no address, no IP, no browser text. The game writes these when it makes an admin login; the package only reads them.
 */
export type AdminLogin = { at: number; country: string | null; browser: string };

/** How many sign-ins the panel lists. */
export const ADMIN_LOGINS_SHOWN = 10;

/**
 * The settings an admin store keeps, by name, and the key of each in the game's meta table (D1) or meta collection (Firestore). The Game card's five,
 * the Legal card's five and the Maintenance card's three (the switch, the time of its last press and the time that nanoterra.party last accepted). A value
 * is kept as text: "14" for the refund days, the time in ms for the owner's confirmation (`confirmLaws` in a patch) and for the two maintenance times.
 */
export const SETTING_KEYS = {
  character: "setting:character",
  signin: "setting:signin",
  friends: "setting:friends",
  emotes: "setting:emotes",
  freePlay: "setting:freePlay",
  adultsOnly: "setting:adultsOnly",
  sellLives: "setting:sellLives",
  refundDays: "setting:refundDays",
  refundWords: "setting:refundWords",
  lawsConfirmedAt: "setting:lawsConfirmedAt",
  maintenance: "setting:maintenance",
  maintenanceAt: "setting:maintenanceAt",
  maintenanceToldAt: "setting:maintenanceToldAt",
} as const;
export type SettingName = keyof typeof SETTING_KEYS;
/** The settings as a store holds them: each one as it was kept (text), or missing. */
export type StoredSettings = { [K in SettingName]?: unknown };

/** The text a store keeps for each setting of a checked patch (`confirmLaws` keeps the time of the press). Only known settings, never anything else. */
export function settingRows(patch: GamePatch, now: number): [SettingName, string][] {
  const rows: [SettingName, string][] = [];
  if (patch.character) rows.push(["character", patch.character]);
  if (patch.signin) rows.push(["signin", patch.signin]);
  if (patch.friends) rows.push(["friends", patch.friends]);
  if (patch.emotes) rows.push(["emotes", patch.emotes]);
  if (patch.freePlay) rows.push(["freePlay", patch.freePlay]);
  if (patch.adultsOnly) rows.push(["adultsOnly", patch.adultsOnly]);
  if (patch.sellLives) rows.push(["sellLives", patch.sellLives]);
  if (patch.refundDays !== undefined) rows.push(["refundDays", String(patch.refundDays)]);
  if (patch.refundWords !== undefined) rows.push(["refundWords", patch.refundWords]);
  if (patch.confirmLaws === true) rows.push(["lawsConfirmedAt", String(Math.floor(now))]);
  if (patch.maintenance) rows.push(["maintenance", patch.maintenance]);
  if (patch.maintenanceAt !== undefined) rows.push(["maintenanceAt", String(Math.floor(patch.maintenanceAt))]);
  if (patch.maintenanceToldAt !== undefined) rows.push(["maintenanceToldAt", String(Math.floor(patch.maintenanceToldAt))]);
  return rows;
}

/**
 * The game's database, as the handler needs it. An adapter writes ONLY what these calls say: the thirteen settings (SETTING_KEYS), the marks of the payments
 * sent back (`markSentBack`), the Testers list (`saveTesters`) and, when the game turns it on, the deletion of the admin sessions (`signOutEverywhere`). Nothing else.
 * (There is no call that writes a look, a play, a price, an order or a credit: the Shelf gives text to copy, and a change of looks or plays is a change of
 * the repository. A mark is the owner's note beside an order, never a change of it.)
 */
export interface AdminStore {
  /** The settings that /admin has saved. A value that is not a known word is ignored by the handler, so an adapter returns what it holds. */
  readSettings(): Promise<StoredSettings>;
  /** Saves a checked patch: all of it or none of it (`settingRows` gives the text of each setting). */
  saveSettings(patch: GamePatch, now: number): Promise<void>;
  /** The numbers. `options.isPlay` says which plays are in plays.json (the handler passes it); a store that sells no plays may ignore it. */
  summary(now: number, options?: SummaryOptions): Promise<StoreSummary>;
  /**
   * Optional. The last sign-ins to the admin, newest first, at most `limit`, with only the three things of `AdminLogin`. With it the summary lists them (the "Sign-ins" card).
   * An adapter that has it must never return more than those three things for a sign-in.
   */
  recentLogins?(limit: number): Promise<AdminLogin[]>;
  /**
   * Optional. Deletes EVERY admin session (the admin login of the owner, in every browser, this one too) and no other session; returns how many it deleted. With it the handler has
   * the route `POST {base}/signout-all` and the panel has "Sign out everywhere". An adapter must delete only sessions of the ADMIN scope.
   */
  signOutEverywhere?(): Promise<number>;
  /**
   * Optional, with `markSentBack` (both or neither). Every mark of a payment to send back that the store keeps (see `SentMark`). With both, the handler has
   * the route `POST {base}/sendback` ("I sent it" and its Undo) and the summary says which payments went back.
   */
  sentMarks?(): Promise<SentMark[]>;
  /** Optional, with `sentMarks`. Keeps one mark: one per id, a new one in place of the old. It writes the mark and nothing else. */
  markSentBack?(mark: SentMark): Promise<void>;
  /**
   * Optional, with `saveTesters` (both or neither). The Testers list (./testers.ts): the addresses that see what the game keeps hidden from players.
   * It is apart from the settings, because a game serves its settings to its players. With both, and the handler's `testers` option, there is the route
   * `{base}/testers`.
   */
  readTesters?(): Promise<string[]>;
  /** Optional, with `readTesters`. Keeps the whole list in place of the old one. It writes the list and nothing else. */
  saveTesters?(testers: string[], now: number): Promise<void>;
}

/** What the game says about itself on the Status card: only the game knows its address, its test mode and what is still off. */
export type AdminStatus = {
  address: string | null;
  testMode: boolean;
  /** Whether Turnstile (the bot check) is on. */
  turnstile?: boolean;
  /** Whether payments are checked on more than the public nodes (NODE_API_KEY, or the game's own nodes). Left out: read from the kit's own warning (`no_node_key`). */
  nodeKey?: boolean;
  /** Whether the game has its id on Nanoterra (game.config.json "nanoterraId"). Left out: read from the starter's warning line (`no_nanoterra_id`). */
  nanoterraId?: boolean;
  /** The names of the Nano nodes that check payments. */
  nodes?: string[];
  /** "owner/repo" on GitHub, for the link to looks.json. */
  repo?: string | null;
  /** Plain sentences about what is still off. */
  warnings: string[];
};

/**
 * The code of a warning line that the kit wrote, or that the game starter wrote and every game copied word for word (the summary's `notes`):
 *  - test_mode        the shop is in test mode (TEST_MODE)
 *  - no_address       test mode because no receive address is set
 *  - no_turnstile     the bot check is off (or half set)
 *  - no_node_key      payments are checked on public nodes only
 *  - no_nanoterra_id  the Nanoterra friends list is on and game.config.json has no "nanoterraId"
 *  - paid_late        the starter's line "N payments came late": the panel's To do says it, from the marks
 *  - rounds_back      the starter's line "N paid rounds go back": the panel's To do says it, from the marks
 */
export type NoteCode = "test_mode" | "no_address" | "no_turnstile" | "no_node_key" | "no_nanoterra_id" | "paid_late" | "rounds_back";

/** One warning line of the status as data: the text word for word, and a code when the kit knows the line. A line with no code is the game's own. */
export type AdminNote = { code?: NoteCode; text: string };

/** What the panel's setup steps need, as facts: no English to parse. */
export type SetupFacts = { testMode: boolean; turnstile: boolean; nodeKey: boolean; nanoterraId: boolean };

/** The whole of GET summary. */
export type AdminSummary = AdminStatus &
  Omit<StoreSummary, "orders" | "players" | "plays" | "sendBack" | "late" | "totals"> & {
    /**
     * `sendBack`: the payments still to send back (the late payments and the paid plays that are NOT marked sent). `sentBack`: the ones marked sent
     * (the "Sent back" list). With no mark kept, `sendBack` is all of them, as before 0.21.0.
     */
    totals: { paid: Money; paidLate: Money; sendBack: Money; sentBack: Money };
    orders: AdminOrder[];
    players: AdminPlayer[];
    /** Every play of plays.json (and any play that sold and is no longer in it), with its name. None when the game sells no plays. */
    plays: (PlayStats & { name: string })[];
    /** The paid plays to send back by hand, with the play's name and whether each went back. */
    sendBack: (SendBack & SentState & { name: string })[];
    /** Every late payment to send back by hand (no cap), oldest payment first, with the look's or the play's name and whether each went back. */
    late: (LateBack & SentState & { name: string })[];
    /** The setup facts (the panel's steps): test mode, the bot check, the node key, the Nanoterra id. */
    setup: SetupFacts;
    /** `warnings` as data, in the same order: each line word for word, with a code when the kit knows it. */
    notes: AdminNote[];
    /** Whether the route `POST {base}/sendback` exists (the store keeps marks). The panel shows "I sent it" only then. */
    canSendBack?: boolean;
    /** Whether the game gave a payment check (POST check). The panel shows "Check payments now" only then. */
    canCheck: boolean;
    /** The last admin sign-ins (newest first), when the store can list them. */
    logins?: AdminLogin[];
    /** Whether the route "sign out everywhere" exists (the store can do it). */
    canSignOutEverywhere?: boolean;
    /** Whether the route `{base}/testers` exists. The panel shows the Testers fold only then. The list itself is never in the summary. */
    canSetTesters?: boolean;
    /** Whether the game gave the read of the unmatched payments (POST unmatched). The panel shows "Unmatched payments" only then. */
    canListUnmatched?: boolean;
  };
