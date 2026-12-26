// The switches of the "Game" card in /admin, and the words that say what each does. The handler checks a press with `parsePatch`; the panel
// draws the card from `SWITCHES` and `FRIENDS_CHOICES`. A switch changes ONLY these five settings; never a look, a price or an order.
// The "Legal" card's five settings (./legal.ts) go through the same press and the same store: `LEGAL_WORDS` are its words. So does the "Maintenance"
// card's switch (`maintenance`; MAINTENANCE_CARD are its words, "@nano133/nanoterra/maintenance" what it does).

import type { LegalPatch, LegalState } from "./legal.js";
import { mergeLegal, parseLegalKey } from "./legalRules.js";
import type { StoredSettings } from "./store.js";

/** Which character the player is: Nanoterra's island character (the one the player has there) or the game's own. */
export type Character = "nanoterra" | "own";
/** How the game signs a Nanoterra player in: the code exchange, a signed ticket (a game with no server), or not at all. */
export type Signin = "exchange" | "ticket" | "none";
/**
 * Which friends list the game shows: Nanoterra's (the Nanoterra window, "@nano133/nanoterra/friends/panel"), the game's own (its own players and store), or none.
 * A three-way choice, not an On/Off switch.
 */
export type Friends = "nanoterra" | "own" | "off";
/** Whether the game shows Nanoterra's emotes ("@nano133/nanoterra/emotes"): the wheel's Nanoterra emotes and the other players' on their characters. Off leaves the game's own emotes. */
export type Emotes = "on" | "off";
/**
 * Whether the game has free play. "off": a player pays in the game to play (the game asks for the payment; the switch does not). The listing file says it
 * (`"freePlay": false`), and Nanoterra's listing then says "Paid" in place of "Free to play". The game's paid play, its prices and its risk are the creator's.
 */
export type FreePlay = "on" | "off";
/** The game's own words for the switches. `friends`, `emotes` and `freePlay` may be left out: "nanoterra", "on" and "on" then (on by default). */
export type GameSettings = { character: Character; signin: Signin; friends?: Friends; emotes?: Emotes; freePlay?: FreePlay };
/** Whether the game is under maintenance (the Maintenance card; "@nano133/nanoterra/maintenance"): its site shows players "Back soon", and Nanoterra is told. Off by default. */
export type Maintenance = "on" | "off";
/**
 * What a press can set: sign-in is on ("exchange": a game with a server) or off ("none"); maintenance; and the Legal card's settings (./legal.ts).
 * `maintenanceAt` and `maintenanceToldAt` are the handler's own (the time of the press, and the time that nanoterra.party accepted): `parsePatch` never
 * takes them from a request.
 */
export type GamePatch = { character?: Character; signin?: "exchange" | "none"; friends?: Friends; emotes?: Emotes; freePlay?: FreePlay; maintenance?: Maintenance; maintenanceAt?: number; maintenanceToldAt?: number } & LegalPatch;
/**
 * The maintenance state. `at`: the time of the last press (null: never pressed, so off). `told`: nanoterra.party accepted the state of that press (true
 * for a game never pressed: Nanoterra's default is off too). The handler adds `canTell` (the game can tell nanoterra.party: its client id and secret are
 * set) and, after a press that nanoterra.party did not accept, `error` (why, in words).
 */
export type MaintenanceState = { on: boolean; at: number | null; told: boolean; canTell?: boolean; error?: string };
/**
 * The settings as they are now, and which of the Game card's /admin has set (the others still have the game's default). `legal` is the Legal card's: the
 * kit's defaults (DEFAULT_LEGAL) until /admin sets them.
 */
export type GameState = {
  character: Character;
  signin: Signin;
  friends: Friends;
  emotes: Emotes;
  freePlay: FreePlay;
  fromAdmin: { character: boolean; signin: boolean; friends: boolean; emotes: boolean; freePlay: boolean };
  legal: LegalState;
  /** The Maintenance card's state. The admin handler leaves it out for a game that did not give its `maintenance` option (no card). */
  maintenance?: MaintenanceState;
};

export const isCharacter = (v: unknown): v is Character => v === "nanoterra" || v === "own";
export const isSigninChoice = (v: unknown): v is "exchange" | "none" => v === "exchange" || v === "none";
export const isSignin = (v: unknown): v is Signin => v === "exchange" || v === "ticket" || v === "none";
export const isFriends = (v: unknown): v is Friends => v === "nanoterra" || v === "own" || v === "off";
export const isEmotes = (v: unknown): v is Emotes => v === "on" || v === "off";
export const isFreePlay = (v: unknown): v is FreePlay => v === "on" || v === "off";
export const isMaintenance = (v: unknown): v is Maintenance => v === "on" || v === "off";
/** The friends list a game shows while neither its own words nor /admin say: Nanoterra's. */
export const DEFAULT_FRIENDS: Friends = "nanoterra";
/** Nanoterra's emotes are on while neither the game's own words nor /admin say. */
export const DEFAULT_EMOTES: Emotes = "on";
/** Free play is on while neither the game's own words nor /admin say. */
export const DEFAULT_FREE_PLAY: FreePlay = "on";
/** The listing file's word for free play (`"freePlay": true` or `false`), from the settings. */
export const freePlayOn = (s: Pick<GameSettings, "freePlay">): boolean => (s.freePlay ?? DEFAULT_FREE_PLAY) === "on";
/** The sign-in switch is on for any way but "none". */
export const signinOn = (s: Signin): boolean => s !== "none";

/** A request body for a press: only the known words, at least one. Anything else is refused, with the reason in words. */
export function parsePatch(body: unknown): { ok: true; patch: GamePatch } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: 'Send an object with "character", "signin", "friends", "emotes", "freePlay", "maintenance" or a Legal setting.' };
  const patch: GamePatch = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    const legal = parseLegalKey(key, value);
    if (legal && "error" in legal) return { ok: false, error: legal.error };
    if (legal) Object.assign(patch, legal.patch);
    else if (key === "character" && isCharacter(value)) patch.character = value;
    else if (key === "signin" && isSigninChoice(value)) patch.signin = value;
    else if (key === "friends" && isFriends(value)) patch.friends = value;
    else if (key === "emotes" && isEmotes(value)) patch.emotes = value;
    else if (key === "freePlay" && isFreePlay(value)) patch.freePlay = value;
    else if (key === "maintenance" && isMaintenance(value)) patch.maintenance = value;
    else if (key === "maintenance") return { ok: false, error: '"maintenance" must be "on" or "off".' };
    else if (key === "friends") return { ok: false, error: '"friends" must be "nanoterra", "own" or "off".' };
    else if (key === "emotes") return { ok: false, error: '"emotes" must be "on" or "off".' };
    else if (key === "freePlay") return { ok: false, error: '"freePlay" must be "on" or "off".' };
    else if (key === "character") return { ok: false, error: '"character" must be "nanoterra" or "own".' };
    else if (key === "signin") return { ok: false, error: '"signin" must be "exchange" or "none".' };
    else return { ok: false, error: `"${key}" is not a game switch.` };
  }
  if (!Object.keys(patch).length) return { ok: false, error: 'Send "character", "signin", "friends", "emotes", "freePlay", "maintenance" or a Legal setting.' };
  return { ok: true, patch };
}

/** The settings from what the store kept and the game's defaults. A stored value that is not one of the known words is ignored. */
export function mergeSettings(stored: StoredSettings, defaults: GameSettings): GameState {
  return {
    character: isCharacter(stored.character) ? stored.character : defaults.character,
    signin: isSigninChoice(stored.signin) ? stored.signin : defaults.signin,
    friends: isFriends(stored.friends) ? stored.friends : isFriends(defaults.friends) ? defaults.friends : DEFAULT_FRIENDS,
    emotes: isEmotes(stored.emotes) ? stored.emotes : isEmotes(defaults.emotes) ? defaults.emotes : DEFAULT_EMOTES,
    freePlay: isFreePlay(stored.freePlay) ? stored.freePlay : isFreePlay(defaults.freePlay) ? defaults.freePlay : DEFAULT_FREE_PLAY,
    fromAdmin: { character: isCharacter(stored.character), signin: isSigninChoice(stored.signin), friends: isFriends(stored.friends), emotes: isEmotes(stored.emotes), freePlay: isFreePlay(stored.freePlay) },
    legal: mergeLegal(stored),
    maintenance: mergeMaintenance(stored),
  };
}

/** A kept time in ms (text), or null. */
const timeOf = (v: unknown): number | null => (typeof v === "string" && /^\d{1,16}$/.test(v) ? Number(v) : null);

/** The maintenance state from what the store kept: off until /admin turns it on. A stored value that is not "on" or "off" reads as off. */
export function mergeMaintenance(stored: StoredSettings): MaintenanceState {
  const at = timeOf(stored.maintenanceAt);
  return { on: stored.maintenance === "on", at, told: at === null || timeOf(stored.maintenanceToldAt) === at };
}

/** The words of the Maintenance card (./panel/maintenanceCard.ts). */
export const MAINTENANCE_CARD = {
  title: "Maintenance",
  switchTitle: "Under maintenance",
  on: "On: players who open your game see “Back soon”. Nanoterra shows “Under maintenance” and turns your game's Play keys off. A round that is under way finishes and keeps its result. This page, your sign-in and your game's API still work.",
  off: "Off: your game is open to players.",
  told: "Nanoterra is told.",
  notTold: "Nanoterra not told yet.",
  cannotTell: "Nanoterra not told: this game's Nanoterra settings are missing or wrong (NANOTERRA_CLIENT_ID, NANOTERRA_SECRET, NANOTERRA_ORIGIN). Your own site still shows “Back soon”.",
  retry: "Tell Nanoterra again",
  retrying: "Telling Nanoterra…",
  chip: "Under maintenance",
} as const;

/** The friends choice of the card: its title, and for each choice its short name (the card's three keys) and one plain sentence. Nanoterra's is the default. */
export const FRIENDS_TITLE = "Friends list";
export const FRIENDS_CHOICES: Record<Friends, { name: string; note: string }> = {
  nanoterra: {
    name: "Nanoterra",
    note: "Nanoterra: a player signed in on nanoterra.party sees their Nanoterra friends in a small Nanoterra frame in your game, and their friends see that they are playing it. The friends stay on Nanoterra: your game gets none of them.",
  },
  own: {
    name: "The game's own",
    note: "The game's own: a friends list of this game's players, kept in this game's own database. Nanoterra friends do not show.",
  },
  off: { name: "Off", note: "Off: the game shows no friends list." },
};

/** One switch of the card: its title, and one plain sentence for each state. */
export type SwitchId = "character" | "signin" | "emotes" | "freePlay";
export const SWITCHES: Record<SwitchId, { title: string; on: string; off: string }> = {
  character: {
    title: "Players can play as their Nanoterra character",
    on: "On: a player who signs in from Nanoterra plays as the character they picked there. Anyone else plays as the island's first character. The game may also let a player switch to its own character.",
    off: "Off: every player plays as this game's own character, with no choice.",
  },
  signin: {
    title: "Players can sign in with Nanoterra",
    on: "On: this game's listing file says players can sign in with Nanoterra, and the game accepts that sign-in.",
    off: "Off: the listing file says no sign-in, and the game refuses it: a link made before still signs nobody in.",
  },
  emotes: {
    title: "Allow Nanoterra emotes",
    on: "On: players can play Nanoterra's emotes (Wave, Dance, Sit and more) from the Emotes wheel, and see the other players' emotes.",
    off: "Off: the game shows no Nanoterra emote. The game's own emotes, if it has any, stay on the wheel.",
  },
  freePlay: {
    title: "Free play",
    on: "On: players can play without paying. Nanoterra's listing says “Free to play”.",
    off: "Off: there is no free play. A player must pay in your game to play, and Nanoterra's listing says “Paid”. Your game asks for the payment: this switch only says so. Your paid game, its prices and its risk are yours.",
  },
};

/**
 * The character comes through the sign-in: only a player who signs in from Nanoterra brings one. So the character switch is shown with its dependency. With sign-in Off the
 * card says what a player gets: the island's first character, every player, a player who signed in from Nanoterra before included ("Off means Off"). That is the GAME's page
 * to do (the starter's src/client/ui/player.ts draws no Nanoterra character while sign-in is Off); the card only says it.
 */
export const CHARACTER_NEEDS_SIGNIN = "This needs “Players can sign in with Nanoterra” to be On: only a player who signs in from Nanoterra brings a character.";
export const CHARACTER_SIGNIN_OFF = "Sign-in from Nanoterra is Off, so every player starts as the island's first character, a player who signed in from Nanoterra before included. The game may also let a player switch to its own character.";

/** What to tell the creator under the sign-in switch about Nanoterra's review. A game cannot see that review: it says so. */
export const REVIEW_NOTE =
  "Your choice is saved here at once. The sign-in word is part of your listing file, and Nanoterra's review decides what Nanoterra shows for a game that is listed. This page cannot see that review. Check it on Nanoterra's launch page (step 6).";
export const REVIEW_LINK = "https://nanoterra.party/launch";
/** Under the free play switch: the word is part of the listing file, as the sign-in word is, so Nanoterra's review decides what Nanoterra shows. */
export const FREE_PLAY_NOTE = "Your choice is saved here at once. Free play is part of your listing file too, and Nanoterra's review decides what Nanoterra's listing says for a game that is listed.";

/** The state of a switch from the settings, and the patch that a press sends (the other state). */
export const stateOf = (id: SwitchId, s: GameSettings): boolean =>
  id === "character" ? s.character === "nanoterra" : id === "emotes" ? (s.emotes ?? DEFAULT_EMOTES) === "on" : id === "freePlay" ? freePlayOn(s) : signinOn(s.signin);
export function pressOf(id: SwitchId, s: GameSettings): GamePatch {
  if (id === "character") return { character: s.character === "nanoterra" ? "own" : "nanoterra" };
  if (id === "emotes") return { emotes: stateOf("emotes", s) ? "off" : "on" };
  if (id === "freePlay") return { freePlay: freePlayOn(s) ? "off" : "on" };
  return { signin: signinOn(s.signin) ? "none" : "exchange" };
}

/**
 * The words of the "Legal" card (the Settings tab; ./panel/legalCard.ts): its two switches, the refund rule, the owner's one confirmation and what the kit
 * holds fixed. The rules and their defaults are in ./legal.ts.
 */
export const LEGAL_WORDS = {
  title: "Legal",
  intro: "Your rules for paid rounds (plays.json). A press saves at once, and your game's shop reads them at each order of a round.",
  noPlays: "Your game sells no rounds now: these rules apply when it does.",
  switches: {
    adultsOnly: {
      title: "Paid rounds for 18 and up only",
      on: "On: before a player's first paid round, the game asks “I am 18 or older” once and keeps the answer for that player.",
      off: "Off: any player can buy a round, with no question about age. Check the laws where you sell.",
    },
    sellLives: {
      title: "Sell an extra life or a continue",
      on: "On: plays whose use is a life or a continue are on sale. A round that used one must post no score and earn nothing: your game does that.",
      off: "Off: a life or a continue is not on sale, and the game does not offer it. A round that a player already paid for stays usable.",
    },
  },
  affects: "This switch affects:",
  affectsNone: "None of your plays is a life or a continue now.",
  refundTitle: "The refund rule and the words shown before the player pays",
  refundNote:
    "The pay screen of a round shows your words before any step. {days} stands for the days. The game holds no key: you send a refund by hand. The Sales tab lists the payments to send back.",
  daysLabel: "Days to ask for a refund",
  wordsLabel: "The words players read (plain text, one line)",
  previewLabel: "Players read:",
  confirm: "You are responsible for the laws where you sell.",
  confirmNote: "Confirm this once. Outside test mode, no player can buy a round until you do. Looks are not affected.",
  confirmLive: "Your game is live and no player can buy a round now. Confirm this once to open paid rounds.",
  confirmKey: "I confirm",
  confirmedOn: (date: string) => `Confirmed on ${date}:`,
  fixedTitle: "Fixed in the kit, never a switch",
  fixed: ["No cash prize", "No prize of value", "Nothing random is bought", "No round is converted or moved"],
} as const;
