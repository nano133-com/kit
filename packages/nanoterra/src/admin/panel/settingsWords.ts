// The Settings tab's own words (0.21.0, the design work's settings.html, settings-confirm.html and theme-editor.html): the short title of each setting and
// the words of its round "?" tip. They sit beside the long words of ../switches.ts (SWITCHES, FRIENDS_CHOICES, LEGAL_WORDS, MAINTENANCE_CARD), which stay as
// they are: the games' tests pin them, and the handler and the docs quote them. A tab shows the short title and the control; the why is in the tip.

import type { OwnColour } from "./theme.js";

/** Settings > Sometimes > Maintenance: the switch, its tip, and the confirm step before it closes the game (settings-confirm.html). */
export const MAINTENANCE_ROW = {
  title: "Maintenance",
  tip: "On closes the game: players see “Back soon”, and Nanoterra turns your Play keys off. A round under way finishes. This page still works.",
  /** The confirm's question: the game's name (the mount option `header`), or "the game". */
  ask: (game: string): string => `Close ${game} to players?`,
  line: "Players see “Back soon” until you turn this off.",
  safe: "Keep it open",
  danger: "Close the game",
} as const;

/** Settings > Sometimes > Sign-ins. The tip is the game's own words about what it keeps (`loginsNote`), or DEFAULT_LOGINS_NOTE (./signins.ts). */
export const SIGNINS_WORDS = {
  title: "Sign-ins",
  shown: 3,
  more: (n: number): string => `Show ${n} more`,
  unknown: "Country unknown",
  none: "No sign-in is listed yet.",
  sort: "Sort the sign-ins",
  time: "Time",
  out: "Sign out everywhere",
  ask: "Sign out everywhere?",
  line: "This ends every admin sign-in, in every browser, this one too. You will sign in again.",
  safe: "Stay signed in",
} as const;

/** Settings > Sometimes > Theme: the tiles, "Make my own" and the main key (decision D1). */
export const THEME_WORDS = {
  title: "Theme",
  tip: "For this browser only. Every theme passes the contrast checks.",
  make: "Make my own",
  change: "Change my theme",
  failed: "Your theme failed a new check. Open it to fix it.",
  mainKey: "Main key",
  mainKeyTip: "The main key, a picked key and price tags. For this browser only. The words on the key turn dark or light, so they stay readable.",
  reset: "Reset",
  /** The main key's colour is under 3:1 on the ground or on the board: the panel uses it all the same, and says what it does about it. */
  faint: "Faint on the ground. The key keeps its ink outline, and the focus ring there stays the theme's own.",
  faintOnBoard: "Faint on the board. The focus ring there stays the theme's own.",
  /** The main key's colour is near the paper, the face of every plain key: the tag, and the line after it. */
  likePaper: "Like the paper",
  likePaperWhy: "The main key and a picked key look like plain keys.",
  notColour: "Not a colour. Write #ffd34d, ffd34d or rgb(255, 211, 77).",
} as const;

/** Settings > Set once > Game switches: the short titles and the tips (the long words stay in SWITCHES and FRIENDS_CHOICES). */
export const SWITCH_WORDS = {
  title: "Game switches",
  setHere: "Set here",
  fromDefaults: "From defaults",
  /** The tag's tooltip: where the game's own defaults are written. */
  defaults: (file: string): string => `The switches start from ${file}. A press here wins.`,
  intro: "Each press saves at once.",
  character: { title: "Nanoterra character", tip: "Players who sign in from Nanoterra play as their character. It needs “Nanoterra sign-in” on." },
  signin: { title: "Nanoterra sign-in", tip: "Players can sign in with Nanoterra. Listed games wait for Nanoterra's review." },
  emotes: { title: "Nanoterra emotes", tip: "Players can play Nanoterra's emotes (Wave, Dance, Sit and more) from the Emotes wheel." },
  freePlay: { title: "Free play", tip: "Nanoterra's listing says “Free to play”. Off: it says “Paid”, and your game asks for the payment." },
  friends: {
    title: "Friends list",
    tip: "Nanoterra: players see their Nanoterra friends in a small frame; the friends stay on Nanoterra. Your own: a list kept in your game's database. Off: no list.",
    names: { nanoterra: "Nanoterra", own: "Your own", off: "Off" },
  },
} as const;

/** Settings > Set once > Paid rounds (README section 4: legal-*). The kit's fixed rules and the owner's confirmation are LEGAL_WORDS. */
export const ROUNDS_WORDS = {
  title: "Paid rounds",
  adultsOnly: { title: "18+ only", tip: "Before a player's first paid round, the game asks “I am 18 or older” once." },
  sellLives: { title: "Sell lives and continues", tip: "Off: players cannot buy a life or a continue. One they paid for stays usable." },
  days: "Refund days",
  words: "Refund words",
  reads: "Players read:",
  save: "Save",
  /** "Confirmed Nov 20" (the fold's tag), "Confirmed today". */
  confirmed: (day: string): string => `Confirmed ${day}`,
  notConfirmed: "Not confirmed",
  ask: "Confirm it once?",
  askLine: "You are responsible for the laws where you sell. This cannot be undone.",
  notNow: "Not now",
  /** The fixed line at the end of the fold: the owner's duty, then the kit's four rules (LEGAL_WORDS.fixed), each a sentence. */
  fixed: (duty: string, rules: readonly string[]): string => `${duty} Fixed in the kit: ${rules.map((r) => `${r}.`).join(" ")}`,
} as const;

/** Settings > Set once > Passkeys (the fold around the Owner passkeys card) and Game details. */
export const DETAILS_WORDS = {
  passkeys: "Passkeys",
  title: "Game details",
  owner: "Owner address",
  copyOwner: "Copy the owner address",
  nodes: "Payments checked on",
  price: "Price",
} as const;

/** Settings > Theme > Make my own (theme-editor.html, theme-format.md section 4 and 5). */
export const EDITOR_WORDS = {
  heading: "Make a theme",
  title: "Your theme",
  name: "Name",
  /** The name of a new theme until the owner gives one. */
  newName: "My theme",
  start: "Start from",
  more: "More colours",
  font: "Title font",
  fonts: { bungee: "Bungee", serif: "Serif", mono: "Mono", heavy: "Heavy" },
  fix: "Fix",
  /** No lightness of the colour passes: the owner changes the surface. */
  noShade: (surface: string): string => `No shade of this colour works on the ${surface}. Change the ${surface}.`,
  toFix: (n: number): string => `${n} to fix`,
  fixFirst: (names: readonly string[]): string => `Fix ${names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`}, then use the theme.`,
  copy: "Copy as JSON",
  use: "Use this theme",
  useTip: "Kept in this browser. “Copy as JSON” gives the text for your game's code. A game can ship it as its admin theme.",
  preview: "Preview",
  close: "Close",
} as const;

/** The editor's name of each of the twelve colours, and the tips the mock gives (theme-format.md section 1). */
export const COLOUR_WORDS: Readonly<Record<OwnColour, { name: string; tip?: string }>> = {
  ground: { name: "Ground" },
  words: { name: "Words" },
  panel: { name: "Panel" },
  ink: { name: "Ink", tip: "Every outline and every drop." },
  board: { name: "Board", tip: "The “Set once” panel." },
  mainKey: { name: "Main key", tip: "The main key, a picked key and price tags." },
  panelWords: { name: "Panel words" },
  boardWords: { name: "Board words" },
  focus: { name: "Focus", tip: "The ring round a key you reach with the keyboard." },
  good: { name: "Good" },
  warning: { name: "Warning" },
  danger: { name: "Danger", tip: "Also the face of keys that cannot be undone." },
};
