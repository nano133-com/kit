// Every word that the shop's sheets show: the looks sheet, Buy, the pay sheet, and a play's (a round, a level, a life or a continue: the Play key, the
// "18 or older" step, its pay sheet). A game gives `words` to `mountShop` (or to `looksView` and `payPanel`)
// with the keys it wants to change, in its own words or language; the rest stay these. A text with a value in it is a function of that value.
//
// Three things a game cannot change, because a player's money depends on them: the stamp "TEST MODE: DO NOT PAY" (it is not a key), the words
// "Powered by CoinGecko" while CoinGecko is one of the price feeds (CoinGecko's API terms ask for them: `priceLine` adds them when `prices` leaves
// them out), and the trust line `TRUST_LINE` (since 0.16.0: a claim about money, shown only while a live order can be paid; see ./pay.ts). The kit has
// the stamp and the trust line in its own translations too: a game names its language with `lang` (./money.ts).
//
// The defaults are short on purpose (Wes, 2026-11-01: fewer words): the pay sheet shows at most 30 words of its own beside the fixed lines (the trust
// line and the price line), and no sentence has more than 10.

import { usdText, type Hat } from "../../looks/look.js";

/** The try-on stage's own words (its defaults are in ./tryon.ts, TRYON_WORDS: that chunk loads only with `tryOn`). Not in SHOP_WORDS: mountShop's
 *  `words` takes both (`Partial<ShopWords & TryOnWords>`). */
export type TryOnWords = {
  /** The key that opens the large stage, and the same key while it is open. */
  upClose: string;
  backToList: string;
  /** The tray's key that takes a tried look off (the stage shows what is worn again). */
  takeOff: string;
  /** The stage's name for a screen reader: what the character wears and what it tries on (look names). */
  stageLabel: (worn: readonly string[], trying: readonly string[]) => string;
  /** How to use the stage, for a screen reader (read once, with the stage). */
  stageHint: string;
  /** The tray's line: how many looks are tried on that the player does not own, and their total ("$0.30"). */
  trayLine: (count: number, total: string) => string;
  /** The price under one tried look ("$0.25"), for a game that writes a dollar its own way. */
  trayPrice: (price: string) => string;
  zoomIn: string;
  zoomOut: string;
  whole: string;
  turnAround: string;
  /** A tried look that the stage could not draw (its model did not load), beside its price in the tray. */
  notShown: string;
};

export type ShopWords = {
  // ---- the looks sheet ----
  /** The sheet's title, the Looks key's word and the sheet's name for a screen reader. The option `title` wins over it. */
  title: string;
  /** The close key's name for a screen reader. */
  close: string;
  /** The tabs' name for a screen reader. */
  kinds: string;
  /** The outfits' tab. */
  outfits: string;
  /** The tab of a wear slot of the game's own ("shovel"). The option `slots` wins over it. */
  slotTab: (slot: string) => string;
  /** The plain choice of a wear slot ("No shovel"). The option `slots` wins over it. */
  slotPlain: (slot: string) => string;
  /** The line under an outfit: what it changes (its hat, or the colour only). */
  outfitLine: (hat: Hat | null) => string;
  /** The line under an item of a wear slot. */
  itemLine: (slot: string) => string;
  /** Added to the line of a free look, and the plain choice's line. */
  free: string;
  /** Added to the line of a look the player owns. */
  yours: string;
  wear: string;
  wearing: string;
  /** The Buy key, with the look's price ("$0.25"). */
  buy: (price: string) => string;
  /** Under the list. */
  looksNote: string;
  /** Under the list and at Buy, while nobody is signed in. */
  signInFirst: string;

  // ---- the try-on (`tryOn`; since 0.18.0) ----
  /** A look's try-on key: its visible word, and its name for a screen reader with the look's name. */
  tryOn: string;
  tryOnLook: (look: string) => string;
  /** Added to the line of a look that is tried on now. The stage's own words: `TryOnWords`. */
  tryingOn: string;

  // ---- Buy ----
  /** The title of Buy and of the pay sheet (since 0.16.0 the look's name alone). */
  buyTitle: (look: string) => string;
  making: string;
  /** An order that did not start, with no words from the server. */
  orderFailed: string;
  /** The words of a refusal: the server's own (`text`, in English) and its HTTP status (0: no answer). Default: the server's words. */
  refusal: (text: string, status: number) => string;
  /** The key back to the looks. */
  back: string;
  /** The key that signs in again after "Sign in first." (401). */
  signIn: string;

  // ---- the pay sheet ----
  /** The line under the title. */
  lookLine: (look: string) => string;
  /** The amount in XNO, large ("0.25 XNO"). */
  amount: (xno: string) => string;
  /** The amount in dollars, beside it ("= $0.25"). */
  usd: (usd: string) => string;
  /** Above the amount, live only: the player must send this exact amount. */
  sendExactly: string;
  /** Under the stamp in test mode: nothing can be paid here. */
  testNote: string;
  /** The wallet key in test mode, off, with its reason. */
  walletOff: string;
  /** The wallet key (live). */
  wallet: string;
  /** Under the ways to pay (since 0.37.0): what a payment needs, for a player with no wallet app. */
  needWallet: string;
  /** The link after it, to get Berry Wallet (since 0.37.0). */
  getWallet: string;
  /** The QR code's name for a screen reader. */
  qrLabel: (xno: string) => string;
  /** The fold with the address to type by hand (a computer: under the QR code). */
  byHand: string;
  /** The fold with the QR code and the address on a phone or a tablet, where "Open wallet" leads (since 0.16.0). */
  otherDevice: string;
  /** The amount's copy key, for a screen reader (since 0.16.0). */
  copyAmount: string;
  amountLabel: string;
  /** The address's label in the fold. */
  toLabel: string;
  /** In the fold: another amount does not match the order. */
  byHandNote: string;
  copy: string;
  copied: string;
  copyFailed: string;
  /** The time left (live only), for a screen reader: the bar and the digits show it (since 0.16.0). */
  endsIn: (time: string) => string;
  waiting: string;
  noConnection: string;
  stillWaiting: string;
  checkAgain: string;
  /** Said to a screen reader as the payment is seen, before `paidLine` or `playPaid`. */
  paid: string;
  /** The success's title: the look is the player's. */
  paidLine: (look: string) => string;
  /** An order of several looks: its name on the sheet ("3 items"), its success line, and the line when the player wears them all. */
  items: (count: number) => string;
  paidMany: (count: number) => string;
  wearingMany: string;
  /** Under the success's title, only when the game's `worn(look)` says yes after `onOwned` (since 0.16.0). */
  wearingNow: string;
  /** The success's key when the game gives no `next` (since 0.16.0): it closes the sheet. */
  keepPlaying: string;
  /** A payment after the order ended: it gives no look, and the creator sends it back. */
  paidLate: string;
  /** The order ended: a payment sent in time still counts. */
  expired: string;
  /** The player owns a look of this order already (another order gave it meanwhile): nothing is to pay (since 0.33.0). */
  ownedAlready: string;
  /** The price's sources ("CoinGecko", "Kraken", "KuCoin"). "Powered by CoinGecko" is added when CoinGecko is one and the words leave it out. */
  prices: (sources: readonly string[]) => string;

  // ---- a play (plays.json) ----
  /** The Play key while no credit is ready, with the price ("5¢"): a press buys one. */
  playFor: (price: string) => string;
  /**
   * The Play key while credits are ready (a press starts one): "1 round ready". `use` is the play's use word, always one of "round", "level", "life" and
   * "continue": a game in another language switches on it and gives each sentence whole (`playReady`, `playLine`, `playPaid`, `playLate`, `playSignIn`).
   */
  playReady: (use: string, n: number) => string;
  /** The title of a play's sheets: the play's name. */
  playTitle: (play: string) => string;
  /** The line under the title of a play's pay sheet: one use, used once. */
  playLine: (use: string) => string;
  /** The success's title of a paid play. */
  playPaid: (use: string) => string;
  /** A play's payment after the order ended: it gives no credit, and the creator sends it back. */
  playLate: (use: string) => string;
  /** At a play's Buy, while nobody is signed in. */
  playSignIn: (use: string) => string;
  /** The "18 or older" step before a player's first paid play (the creator's Legal card): the line, the yes key and the key that stops. */
  ageLine: string;
  ageYes: string;
  ageNo: string;
};

/** A use word for `n` of them: "round", "rounds"; "life", "lives"; "continue", "continues". */
export const useWord = (use: string, n = 1): string => (n === 1 ? use : use === "life" ? "lives" : `${use}s`);

/** A play's price on its key: cents under a dollar ("5¢", "0.5¢"), dollars from one dollar ("$1.50"). */
export const playPrice = (usd: number): string => (usd < 1 ? `${Math.round(usd * 10_000) / 100}¢` : usdText(usd));

const HATS: Record<Hat, string> = { cap: "with a cap", beanie: "with a beanie", crown: "with a crown", tophat: "with a top hat" };
const spaced = (slot: string) => slot.replace(/-/g, " ");

/** CoinGecko's words: its API terms ask for them wherever its price shows. */
export const COINGECKO_CREDIT = "Powered by CoinGecko";

/**
 * The trust line of a live pay sheet (Wes, 2026-11-14). It is the kit's, never a game's word: it is a claim about money. It is true for every order the
 * kit draws live: the `nano:` link pays the game's own receive address (`RECEIVE_ADDRESS`, the creator's: the server holds no key and no other hop),
 * and Nano has no network fee. The amount is the price, rounded up to 0.0001 XNO, plus at most a tenth of that price (never more than 0.0099 XNO) to
 * make the amount unique (../orders.ts `amountsFor`), and that extra goes to the creator too; nothing is added for the network. The pay sheet shows it
 * only while it offers a way to pay, on a live order whose link names the order's own address (./pay.ts `trustShown`); never in test mode.
 */
export const TRUST_LINE = "Paid straight to the creator. No network fee.";

export const SHOP_WORDS: ShopWords = {
  title: "Looks",
  close: "Close",
  kinds: "Kinds of looks",
  outfits: "Outfits",
  slotTab: (slot) => spaced(slot.charAt(0).toUpperCase() + slot.slice(1)),
  slotPlain: (slot) => `No ${spaced(slot)}`,
  outfitLine: (hat) => (hat ? HATS[hat] : "colour only"),
  itemLine: (slot) => spaced(slot),
  free: "free",
  yours: "yours",
  wear: "Wear",
  wearing: "Wearing",
  buy: (price) => `Buy ${price}`,
  looksNote: "Looks never change play. Pay in Nano, straight to the creator.",
  signInFirst: "Sign in first to buy a look.",

  tryOn: "Try on",
  tryOnLook: (look) => `Try on ${look}`,
  tryingOn: "trying on",

  buyTitle: (look) => look,
  making: "Making your order…",
  orderFailed: "The order did not start. Try again.",
  refusal: (text) => text,
  back: "Back",
  signIn: "Sign in",

  lookLine: () => "It never changes play.",
  amount: (xno) => `${xno} XNO`,
  usd: (usd) => `= ${usd}`,
  sendExactly: "Send exactly",
  testNote: "Nothing can be paid here.",
  walletOff: "Wallet off: test mode",
  wallet: "Open wallet",
  needWallet: "Need a wallet with XNO?",
  getWallet: "Get Berry Wallet",
  qrLabel: (xno) => `QR code to pay ${xno} XNO`,
  byHand: "Enter by hand",
  otherDevice: "Pay from another device",
  copyAmount: "Copy amount",
  amountLabel: "Amount",
  toLabel: "To",
  byHandNote: "Another amount does not match.",
  copy: "Copy",
  copied: "Copied",
  copyFailed: "Copy failed",
  endsIn: (time) => `Time left ${time}`,
  waiting: "Waiting for payment…",
  noConnection: "No connection. Trying again…",
  stillWaiting: "Already paid? Check again.",
  checkAgain: "Check again",
  paid: "Paid.",
  paidLine: (look) => `${look} is yours`,
  items: (count) => `${count} items`,
  paidMany: (count) => `${count} items are yours`,
  wearingMany: "You are wearing them now.",
  wearingNow: "You are wearing it now.",
  keepPlaying: "Keep playing",
  paidLate: "Paid after the order ended, so no look. The creator sends it back.",
  expired: "This order ended. Paid in time? Wait here: it still counts.",
  ownedAlready: "You own a look of this order already. Do not pay it.",
  prices: (sources) => {
    const others = sources.filter((s) => s !== "CoinGecko");
    const credit = sources.includes("CoinGecko") ? ` ${COINGECKO_CREDIT}.` : "";
    return others.length ? `Price: ${others.join(", ")}.${credit}` : credit.trim();
  },

  playFor: (price) => `Play for ${price}`,
  playReady: (use, n) => `${n} ${useWord(use, n)} ready`,
  playTitle: (play) => play,
  playLine: (use) => `1 ${use}. Used once.`,
  playPaid: (use) => `Your ${use} is ready`,
  playLate: (use) => `Paid after the order ended, so no ${use}. The creator sends it back.`,
  playSignIn: (use) => `Sign in first to buy a ${use}.`,
  ageLine: "Paid rounds are for players 18 and up.",
  ageYes: "I am 18 or older",
  ageNo: "Not now",
};

/** The game's words over the defaults. A key the game leaves out, or gives as undefined, keeps its default. */
export function shopWords(over?: Partial<ShopWords>): ShopWords {
  const out = { ...SHOP_WORDS };
  for (const [k, v] of Object.entries(over ?? {})) if (v !== undefined && k in SHOP_WORDS) (out as Record<string, unknown>)[k] = v;
  return out;
}

/** The price's line: the game's words, with "Powered by CoinGecko" added when CoinGecko is a source and the words leave it out. */
export function priceLine(words: ShopWords, sources: readonly string[]): string {
  const line = words.prices(sources).trim();
  if (!sources.includes("CoinGecko") || line.includes(COINGECKO_CREDIT)) return line;
  return `${line}${line ? " " : ""}${COINGECKO_CREDIT}.`;
}
