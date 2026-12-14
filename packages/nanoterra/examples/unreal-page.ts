// The page's script of an Unreal Engine web game (README "An Unreal Engine web game"): the kit's Looks sheet over the engine's canvas, the line of
// state that shows a bought look on the character in the engine, one line of the game's own, the pointer, and the kit's character drawn by the game.
// The game's half is C++: the Nano Page plugin of nano133-com/nano-unreal-starter (Plugins/NanoPage). This file is the shape of that starter's
// web/src/client/main.ts, without its sign-in sheet and its account menu. The package's tests type-check it against the package's own types, so it
// follows every change of the API.
import "@nano133/nanoterra/shop/style.css";
import type { LookRecord } from "@nano133/nanoterra/character/record";
import { checkLooks, isOutfit, type Change, type Look } from "@nano133/nanoterra/looks";
import { mountShop } from "@nano133/nanoterra/shop/panel";
import { holdPointer, onBody, onGame, onWorn, readWhole, stateLine, tellGame, whenGameIsThere } from "@nano133/nanoterra/unreal";
import type { Body } from "@nano133/nanoterra/unreal/body";

// ---- the looks (in a game: looks.json, read by the page and by the server) ----

/** An outfit: a look that the character wears (its body colour and hat, `change`). */
type Outfit = Look & { change: Change };

const LOOKS: Look[] = checkLooks([
  { id: "sky", name: "Sky", priceUsd: 0, change: { body: "#4aa8ff" } },
  { id: "mint-cap", name: "Mint cap", priceUsd: 0.25, change: { body: "#3ddc97", hat: "cap", hatColor: "#1c6e4f" } },
]);
const OUTFITS: Outfit[] = LOOKS.filter(isOutfit);
/** checkLooks makes sure that there is one free outfit: every player starts with it. */
const FREE: Outfit = OUTFITS.find((l) => l.priceUsd === 0)!;

// ---- the player (in a game: from the game's own server, as the starter's GET /api/me) ----

type Me = { signedIn: boolean; owned: string[]; record: LookRecord | null };
let me: Me = { signedIn: false, owned: [], record: null };
/** The id of the look that the player chose (the starter keeps it in localStorage). */
let chosen: string = FREE.id;
let sheetOpen = false;

/** The look that the player wears: the one they chose, while they own it; else the free one. */
function wornLook(): Outfit {
  const look = OUTFITS.find((l) => l.id === chosen);
  return look && (look.priceUsd === 0 || me.owned.includes(look.id)) ? look : FREE;
}

// ---- the page tells the game ----

let body: Body | null = null;

/** Tells the game what to show, and that it waits while a sheet is open. Safe before the game has started. Call it after every change. */
function showInGame(): void {
  holdPointer(sheetOpen);
  tellGame(stateLine(wornLook(), sheetOpen));
  // The kit's character, when the game draws it: a look that the player chose paints the shirt; under the free look a player's own character
  // keeps its own shirt.
  const look = wornLook();
  body?.set({ record: me.record, shirt: me.record && look === FREE ? null : look.change.body });
}

function wear(look: Look): void {
  if (!isOutfit(look)) return;
  chosen = look.id;
  showInGame();
}

// ---- the shop: the kit's Looks sheet and pay sheet, over the canvas ----

mountShop(document.body, {
  looks: LOOKS,
  owned: () => me.owned,
  signedIn: () => me.signedIn,
  worn: (look) => wornLook().id === look.id,
  wear,
  // A paid order gave this look: it is the player's now, and they wear it.
  onOwned: (lookId, look) => {
    if (!me.owned.includes(lookId)) me = { ...me, owned: [...me.owned, lookId] };
    wear(look);
  },
  onOpen: () => {
    sheetOpen = true;
    showInGame();
  },
  onClose: () => {
    sheetOpen = false;
    showInGame();
  },
});

// ---- the game tells the page ----
// A line is a fact that already happened in the game, for the page to show. Never give a sale, a prize or a score on a line alone: a player can make
// any event in the browser's console.

/** This game's own line, "round result=1 seconds=12.5": the name and the words are the game's C++ (NanoPage::Tell). 1 is a win. */
type Round = { result: number; seconds: number };
onGame("round", (w): Round => ({ result: readWhole(w.result), seconds: Number(w.seconds) || 0 }), (round) => {
  if (round.result === 1) body?.wave();
});

// What the game shows now, for a test that drives a browser: <html data-game-worn> and <html data-game-body>.
onWorn(() => {});
onBody(() => {});

// ---- the kit's character, drawn by the game ----
// Three.js and the character load now, after the game is on the page, not with the first screen. A game with its own character leaves this part out.

whenGameIsThere(() => {
  void import("@nano133/nanoterra/unreal/body")
    .then(({ startBody }) => {
      // The kit's first body first (the game shows a body at once); showInGame then gives it the player's own.
      body = startBody({ record: null, shirt: FREE.change.body });
      showInGame();
    })
    .catch(() => {
      // The game keeps its own body.
    });
});

// ---- start ----

showInGame();
