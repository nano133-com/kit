# @nano133/nanoterra

Stage: Pre-alpha. What this means: https://nano133.com/stages

Nanoterra for your game, in **one package**. [Nanoterra](https://nanoterra.party) is
an island of games. A player who is signed in there presses Play, and arrives at your game as
themselves. This package gives your game these things:

- **The sign-in ticket** (`/ticket`): the player's name, Nano address and character, read in the browser. No server, no secret.
- **The player's character** (`/character`): the same toon body that the player has on the island, drawn with Three.js. Six bases, faces, hair, clothes, sizes and colours.
- **The looks ladder** (`/looks`): the rules of `looks.json`, the price steps, and what a change does to the players who own a look.
- **Held input that does not stick** (`/input`, since 0.3.1): lets go of the keys and the stick when the player leaves the page, so the character never walks on by itself, and pauses a free round; and a game controller (since 0.29.0): both sticks, the buttons, and the kit's sheets by pad.
- **A friends list** (`/friends`, since 0.6.0): a Friends key that holds the player's Nanoterra friends (a Nanoterra window), or a full friends list of the game's own players on the game's own database, as the admin's Game switches choose.
- **An options menu** (`/options`, since 0.8.0): the game's settings as data, with defaults for each device, kept in the player's browser, and a ready Options key and panel (one page: the Advanced rows behind one row that opens them); common settings to opt into, and a section another module adds.
- **The player's sign-in** (`/player-signin`, since 0.9.0): a passkey (Face ID, Touch ID or the device PIN) or a wallet app (Berry Wallet, Nautilus), the sessions and a ready sign-in sheet, for a game with a server. It needs `@nano133/signin` (an optional peer).
- **Emotes** (`/emotes`, since 0.8.0): Nano Island's eleven emotes on the player's character (the Wave, Cheer, Clap, Dance and seven more, made in Blender), and the emote wheel of eight that the player picks, which also plays a game's own animations.
- **Nanoterra connect** (`/connect`, since 0.17.0): a player signed in at nanoterra.party arrives at a game with a server signed in: the start and callback routes, the state cookie, the code exchange, "Sign in as <name>?", the press and "Switch to <name>?", for a Worker and for Node, with a conformance suite. Server code: a game's page loads none of it.
- **A shop** (`/shop`, since 0.9.0): sells looks for Nano (XNO) straight to the creator's address, with no key on the server: the routes, the payment check, D1 and Firestore stores, and the Looks and pay sheets (QR code, test mode stamp). Since 0.15.0 it also sells **plays**, one-time purchases (a round, a level, a life or a continue), pay to play only, with the creator's rules for paid rounds in /admin.
- **The clock** (`/clock`, since 0.22.0): one small Cloudflare Worker that holds one cron trigger and starts the timed job of every game of the account (the shop's payment scan and the clean-ups). For an account with more than 5 games: the Workers Free plan gives one account 5 cron triggers. Server code: two lines for the clock, and 10 lines in each game.
- **A game engine's web build, Unreal Engine or Unity** (`/engine`, `/engine/body`, since 0.22.0; named `/unreal` before 0.25.0): the page's half of the bridge between a web page and an Unreal Engine 5.9 game built for the web. One line each way, never a command: the page tells the game the look that the player wears, the game tells the page what happened, and the game can draw the player's Nanoterra character. The game's half is a C++ plugin in the public starter; this package ships no C++.

It replaces `@nano133/character` 0.1.0, `@nano133/ticket` 0.1.0 and `@nano133/looks` 0.1.0
(see "Moving from the three old packages"). The signature checks, checkout and late returns stay in their own packages
([`@nano133/signin`](../signin), [`@nano133/checkout`](../checkout), [`@nano133/late-returns`](../late-returns)).

Nanoterra's island draws the player with **this same code**: the geometry, the skeleton, the colours and the record
are one source. A game made with this package shows the character exactly as the island does.

Pre-alpha means: the shape of the API may still change, and the character has not been run on a real phone yet.

## Install

```sh
npm install @nano133/nanoterra three
```

`three` is an **optional** peer dependency (`>=0.174.0`). A game that only reads a ticket does not need it. `@nano133/signin` is the other optional peer:
only the player's sign-in (`/player-signin`) needs it (`npm install @nano133/nanoterra @nano133/signin`).

## Quick start

A page with a Three.js scene. The player arrives from Nanoterra, signed in; any other visitor is a guest.

```ts
import { readTicket } from "@nano133/nanoterra/ticket";
import { createCharacter } from "@nano133/nanoterra/character";

const result = await readTicket(); // the ticket in the address, checked; { ok: false } is a guest (ask "Sign in as <name>? Continue / Not me" first)
const hero = createCharacter(result.ok ? { record: result.ticket.record, look: result.ticket.look } : {}); // their character, or the island's first look
scene.add(hero.object); // feet at y = 0, facing +Z, about 2.29 m tall; move it with position and rotation.y
renderer.setAnimationLoop(() => {
  hero.update(clock.getDelta(), { speed: 3.75 }); // idle, walk (3.75 m/s), run (6.5), jump: your numbers; dt in seconds
  renderer.render(scene, camera);
});
```

That is the whole of it. Add `hero.wave()`, `hero.setLook(next)` and `hero.dispose()` as the game needs them.

**The one switch.** The [game starter](https://github.com/nano133-com/nano-game-starter) keeps one switch in one file:
`game.config.json` says `"character": "nanoterra"` (the player is their Nanoterra character: the default) or `"own"` (the game's own
character). Nothing else reads it. If you do not use the starter, make your own switch where it suits your game.

## The paths

Each path loads only what it needs. A page that reads a ticket loads no Three.js.

| Path | What it is | Loads Three.js | Size (minified, gzip) |
|---|---|---|---|
| `@nano133/nanoterra` | the types `Look` and `LookRecord`, and nothing that runs | no | 0 |
| `@nano133/nanoterra/character/record` | the character's **record**: pack, unpack, check, `fromLegacy`, `toLegacy`, `diceRecord`, the lists | no | 4.4 kB (all), 1.9 kB (pack, unpack and the two legacy calls) |
| `@nano133/nanoterra/ticket` | read and check a sign-in ticket | no | 4.7 kB (all), 3.1 kB (`readTicket` alone) |
| `@nano133/nanoterra/looks` | the looks ladder, and the plays' check (`checkPlays`, `paidRoundsOn`; since 0.15.0) | no | 1.9 kB (all), 0.9 kB (`checkLooks` alone); 4.0 kB (all) with the plays |
| `@nano133/nanoterra/character` | the builder and `createCharacter` (it includes the record), with the three sockets | yes | 21.8 kB (all, with the sockets and `createLookPreview` of 0.3.0; 20.4 kB on 0.2.0), 17.8 kB (`createCharacter` alone, measured on 0.2.0) |
| `@nano133/nanoterra/model` | the 3D model check: a `.glb` against the island's limits or a cosmetic's (since 0.3.0) | no | 8.8 kB |
| `@nano133/nanoterra/input` | let go of held keys and sticks when the player leaves the page, and pause: `releaseWhenLost`, `pauseWhenLeft`, `swallowsKeyup` (since 0.3.1); a hidden tab is silent: `quietWhenHidden` (since 0.23.0); the camera's distance on one curve: `createZoom`, `listenZoom` (since 0.13.0); a game controller: `listenPad`, `sheetOpened`, `sheetsOpen`, `onSheets` (since 0.29.0; see "A game controller"); for an engine that reads the controller itself, `gameWaits`, `onGameWaits` (since 0.36.0) | no | 0.5 kB, 0.3 kB more with `quietWhenHidden`, 1.0 kB more with the zoom, 4.4 kB more with the pad (`sheetOpened` alone: 0.4 kB) |
| `@nano133/nanoterra/admin` | the admin of a game: the guard, the handler, the store type (server code; since 0.2.0) | no | 12.2 kB (9.9 kB on 0.20.1, 3.7 kB on 0.2.0) |
| `@nano133/nanoterra/admin/d1`, `/admin/firestore` | the admin store for D1 (the starter's tables) or Firestore (a small interface, no Firebase dependency): `createD1Store`, `createFirestoreStore` (since 0.2.0) | no | 3.4 kB, 2.9 kB (1.5 kB each on 0.2.0) |
| `@nano133/nanoterra/admin/panel` | the admin page, drawn in the browser into one element, and its stylesheet `@nano133/nanoterra/admin/style.css` (since 0.2.0; Nanoterra's look, the ten themes and the kit's fonts since 0.21.0) | no | 49.4 kB (29.3 kB on 0.20.1, 8.5 kB on 0.2.0) + 11.5 kB of CSS (gzip; 65.4 kB minified) + the font files (128 kB in all; a browser loads only the ones the page draws) |
| `@nano133/nanoterra/keys.css` | Nanoterra's block key for a game's own page: the class `n133-keys` and its `--n133-key-*` inputs (since 0.21.0; see "The block key on your own page") | no | 1.8 kB of CSS (gzip; 6.3 kB minified) + the Inter font file |
| `@nano133/nanoterra/admin/conformance` | test cases that a game runs against its own admin (a dev dependency in practice; since 0.2.0) | no | n/a |
| `@nano133/nanoterra/admin-signin` | the admin's wallet sign-in on one fixed route, `/api/admin-signin`: the routes, `session(request)` for the admin handler, "Sign out everywhere", the sign-in list, a memory store, and (since 0.12.0, `passkeys: true`) the owner's linked passkeys (server code; it needs `@nano133/signin`; since 0.11.0) | no | 6.9 kB without `@nano133/signin` |
| `@nano133/nanoterra/admin-signin/d1`, `/admin-signin/firestore` | its store on D1 (the starter's own tables; a new game adds `/admin-signin/d1.sql`) or Firestore (a small interface, no Firebase dependency) (since 0.11.0) | no | 1.9 kB, 2.2 kB |
| `@nano133/nanoterra/admin-signin/panel` | the admin's sign-in in the browser, for `mountAdmin`'s `signIn` and `signOut`: `adminSignIn()`, `adminSignOut()`, with its own QR code, and (since 0.12.0) "Use my passkey" and the `ownerPasskeys()` card (the passkey code loads only at a passkey's use) (since 0.11.0); since 0.21.0 the admin's own sheet (`/admin/style.css`) styles it in the admin's gate, and `@nano133/nanoterra/admin-signin/style.css` (the player sheet's) no longer reaches it | no | 10.0 kB (the QR code's 40 versions since 0.17.1; the swap key of 0.26.0) |
| `@nano133/nanoterra/admin-signin/conformance` | the store's rules as test cases, for a store a game writes itself (since 0.11.0) | no | n/a |
| `@nano133/nanoterra/friends` | the game's own friends list: the handler, the rules, a memory store (server code; since 0.6.0) | no | 3.7 kB |
| `@nano133/nanoterra/friends/d1`, `/friends/firestore` | the friends store for D1 (with the migration `/friends/d1.sql`) or Firestore (a small interface, no Firebase dependency): `createD1Friends`, `createFirestoreFriends` (since 0.6.0) | no | 3.0 kB each |
| `@nano133/nanoterra/friends/panel` | the Friends key and panel: the nano133 window, or the game's own list, and its stylesheet `@nano133/nanoterra/friends/style.css` (since 0.6.0) | no | 5.0 kB + 4.8 kB of CSS (minified) |
| `@nano133/nanoterra/friends/conformance` | the friends rules as test cases, for a store a game writes itself (since 0.6.0) | no | n/a |
| `@nano133/nanoterra/options` | the options store (no DOM), the common settings, `reflectOptions` and the panel's `mountOptions` (since 0.8.0) | no | 2.9 kB (`createOptions` alone), 8.7 kB (all) |
| `@nano133/nanoterra/options/panel` | the Options key and panel alone, and its stylesheet `@nano133/nanoterra/options/style.css` (since 0.8.0) | no | 2.3 kB of CSS (9.4 kB minified) |
| `@nano133/nanoterra/emotes` | the emotes' list, the wheel's eight places, the multiplayer message and the player's options: no DOM, no Three.js (since 0.8.0) | no | 1.4 kB |
| `@nano133/nanoterra/emotes/player` | the emotes on the kit's character: `createEmotes`, `playRemote`, `loadEmotes` (since 0.8.0) | yes | 2.9 kB; the clips load on the first emote, a chunk of their own: 84 kB, 18.8 kB gzip |
| `@nano133/nanoterra/emotes/wheel` | the Emotes key and the emote wheel: `mountEmotes`, and its stylesheet `@nano133/nanoterra/emotes/style.css` (since 0.8.0) | no | 5.9 kB + 7.4 kB of CSS (minified); the pictures (`/emotes/icons.webp`, 34 kB) load when the wheel first opens |
| `@nano133/nanoterra/player-signin` | the player's sign-in: the handler, the sessions, `player(request)`, `forget`, a memory store, `schemeVector` (server code; it needs `@nano133/signin`; since 0.9.0) | no | 5.1 kB without `@nano133/signin` |
| `@nano133/nanoterra/player-signin/d1`, `/player-signin/firestore` | the store for D1 (with the migration `/player-signin/d1.sql`) or Firestore (a small interface, no Firebase dependency) (since 0.9.0) | no | 1.2 kB, 1.3 kB |
| `@nano133/nanoterra/player-signin/panel` | the sign-in sheet, and its stylesheet `@nano133/nanoterra/player-signin/style.css` (since 0.9.0) | no | 8.7 kB with `@nano133/signin/passkey` + 8.1 kB of CSS (minified); the purse's signing code loads at a passkey sign-in, a chunk of its own: 39.8 kB gzip |
| `@nano133/nanoterra/player-signin/conformance` | the store's rules as test cases, for a store a game writes itself (since 0.9.0) | no | n/a |
| `@nano133/nanoterra/shop` | the shop's rules and routes, the payment scan, a memory store, the CSP lists (server code; since 0.9.0); the plays and `findUnmatched` (since 0.15.0) | no | 9.1 kB (all), 7.1 kB (`createShopHandler` alone); 12.7 kB (all) with the plays |
| `@nano133/nanoterra/shop/d1`, `/shop/firestore` | the shop's store on D1 (the starter's tables, `/shop/d1.sql`; the plays' migration `/shop/d1-plays.sql`, since 0.15.0) or Firestore: `createD1Shop`, `createFirestoreShop` (since 0.9.0) | no | 2.4 kB, 2.2 kB |
| `@nano133/nanoterra/shop/worker` | the shop for a Worker with D1, from the starter's settings: `createShop` (since 0.9.0) | no | 10.0 kB (with the D1 store and Turnstile); 14.3 kB with the plays |
| `@nano133/nanoterra/shop/panel` | the Looks key, the looks sheet and the pay sheet with its own QR code: `mountShop`, and its stylesheet `@nano133/nanoterra/shop/style.css` (since 0.9.0); the Play key and the "18 or older" step (since 0.15.0) | no | 10.0 kB + 2.5 kB of CSS (gzip; 8.5 kB minified); 11.2 kB with the plays; 13.6 kB with the pay sheet of 0.16.0 and the QR code's 40 versions (0.17.1); 14.3 kB with the try-on's hook (0.18.0; the try-on's CSS is `/shop/tryon.css`, 1.5 kB) |
| `@nano133/nanoterra/shop/viewer` | the looks sheet's try-on stage (`mountShop`'s `tryOn`): `mount` (the kit's character), `tryOnViewer({ body })` (the game's), `loadKitBody` (since 0.18.0) | yes (an optional peer) | 7.0 kB; the kit's character for it is a chunk of its own (20.5 kB), loaded only with no `body` |
| `@nano133/nanoterra/shop/conformance` | the shop's money rules as test cases, for a store a game writes itself (since 0.9.0) | no | n/a |
| `@nano133/nanoterra/connect` | Sign in from Nanoterra: `createConnect` (the four routes on Web Request/Response), the screens' words, `createMemoryOnce` (server code; since 0.17.0) | no | 11.0 kB (with the record's lists and the address check); a page loads none |
| `@nano133/nanoterra/connect/worker`, `/connect/node` | the Worker's adapter (`createWorkerConnect`: the env's settings, D1's `hits`) and Node's (`createNodeConnect`, `webRequest`, `sendResponse`, `connectMiddleware`) (since 0.17.0) | no | 11.0 kB, 11.4 kB |
| `@nano133/nanoterra/connect/d1`, `/connect/firestore` | the "works once" store on D1 (`createD1Once`, the starter's `hits`) or Firestore (`createFirestoreOnce`, a small interface, no Firebase dependency) (since 0.17.0) | no | n/a |
| `@nano133/nanoterra/connect/conformance` | the protocol's rules as test cases, run on a game's own mounted routes (since 0.17.0) | no | n/a |
| `@nano133/nanoterra/connect/style.css` | the screens' stylesheet on the `--n133-*` tokens (since 0.17.0) | no | 8.4 kB of CSS (not minified) |
| `@nano133/nanoterra/maintenance` | a game under maintenance: `maintenanceGate` (the "Back soon" page for a player's page load), `backSoonPage`, `nanoterraTeller` (tells nanoterra.party, signed with the game's Nanoterra secret); its stylesheet `@nano133/nanoterra/maintenance/style.css` (server code; since 0.19.0) | no | 1.9 kB; it imports nothing |
| `@nano133/nanoterra/clock` | the clock Worker, for a Cloudflare account with more than 5 games: `createClock` (one cron trigger starts every game's timed job through service bindings, and "Run now" for the owner), `runClock`, `clockGames` (server code; since 0.22.0; see "The clock") | no | 1.0 kB (988 B; 1.7 kB minified); it imports nothing |
| `@nano133/nanoterra/engine` | the page's half of the bridge to an Unreal Engine web game: `tellGame`, `stateLine`, `onGame`, `onWorn`, `onBody`, `whenGameIsThere`, `holdPointer`, `readLine` and the three readers of a word (since 0.22.0; see "An Unreal Engine web game") | no | 0.9 kB (896 B; 1.7 kB minified); it imports no other code |
| `@nano133/nanoterra/engine/body` | the kit's character built in the page and drawn by the engine: `startBody`, and its bytes and pose (`bodyBytes`, `writePose`, `writeMatrix`) (since 0.22.0) | yes | 22.0 kB with the character's builder (which `/character` shares); 2.5 kB of it is the body's own |

Measured 2026-10-26 (the friends paths 2026-10-30, the options, the emotes, the player sign-in and the shop paths 2026-11-01; "with the plays" 2026-11-03, by the size test; the admin paths and `keys.css` 2026-12-12, for 0.21.0, with the 0.20.1 figures measured the same way; the clock and the two Unreal paths 2026-12-13, by the size test; the pad on `/input` 2026-12-16, for 0.29.0, and 2026-12-17, for 0.29.1, with only the names used): `esbuild --bundle --minify --format=esm --external:three`, then `gzip -9`, without Three.js.
All four paths together: 23.6 kB. A test of the package proves that the record, the ticket, the looks and the small part import no package at all.

## The character

```ts
import { createCharacter, HEIGHT, RADIUS } from "@nano133/nanoterra/character";

const c = createCharacter({ record, quality: "high" });
scene.add(c.object);
c.update(dt, { speed, airborne, verticalSpeed });
c.wave();
c.setLook(otherRecord); // or five colours
c.setColors({ shirt: "#c8461a" }); // any colour, over the record's
c.dispose();
```

| Call | What it does |
|---|---|
| `createCharacter({ record?, look?, colors?, quality?, reducedMotion?, worn? })` | Builds a character. `record` is the player's whole character (see "The record"). `look` is the five colours `{ skin, hair, shirt, pants, shoes }` of a player whose ticket has no record: the Classic body in those colours (read only when `record` is left out). Neither: the island's first look. `colors` paints colours over the record's (any `"#rrggbb"`: a shop dye is not on the island's lists). `quality` is `"high"` (default) or `"low"`. Something that is not good throws a `TypeError` that names the part and the value. |
| `c.object` | A `THREE.Group`: feet at y = 0, facing +Z. Add it to your scene; move it with `position`, turn it with `rotation.y`. It holds the skinned meshes **and the blob shadow** (a disc in the body). |
| `c.update(dt, { speed, airborne, verticalSpeed })` | One frame. `dt` is in **seconds** (a frame longer than 0.05 s counts as 0.05 s). Idle, walk, run and jump come from your numbers. Every field is optional. See "Motion". |
| `c.wave()` | Waves the left arm for 1.8 s (`WAVE_SECONDS`), as the island does. |
| `c.setLook(next)` | `next` is a record or five colours. A record with the same body only repaints; another base, hair, face or clothes builds new geometry (the old is freed) and the walk carries on. Five colours go into the record that is there (its base, face and clothes stay). A bad value throws and changes nothing. |
| `c.setColors(colors \| null)` | Paints these colours over the record's; `null` gives the record's own back. No new geometry. |
| `c.record`, `c.look` | The record now (a frozen copy), and its five colours (the older view). |
| `c.reducedMotion` | A boolean you may change: true turns off the swing of the arms and legs and the bob, and makes the wave still. Set it from `prefers-reduced-motion`. |
| `c.socket(name)` | An attach point, a `THREE.Object3D` on a bone: `"head"`, `"hand"` or `"back"`. Add your own object to it and it follows the bone. It is the same object for the character's whole life: a rebuild moves it, with what hangs on it, to the new bones (since 0.3.0; see "Worn things and sockets"). |
| `c.setWorn(worn)` | The worn things (`WornAdapter`): shapes merged into the body, or a model on a socket. A model on a socket builds no geometry; the objects of things no longer worn come off their socket (since 0.3.0). |
| `c.dispose()` | Frees the geometries, materials and textures that the character made. The other calls do nothing after it. It never frees an object that you hung on a socket: that is yours. |

Also exported from `/character`: `HEIGHT`, `RADIUS`, `WAVE_SECONDS`, `buildCharacter` and `assemble` (the pieces `createCharacter` uses: the geometry, the skinned meshes on the island's 28-bone skeleton), `BASE_IDS`, the lists, and everything of `/character/record`.

### Motion

`speed` is the speed over the ground in metres a second (not a velocity: the direction is `object.rotation.y`, which you set). It is eased, as on the island.

| `speed` | What shows |
|---|---|
| 0 to 0.25 | Idle: arms 0.2 rad out, elbows a little bent. |
| 0.25 and more | A walk: legs and arms swing against each other, the hips bob and lean. The swing is full at 3 m/s. The island walks at 3.75 m/s. |
| 3.4 to 5 | The walk blends into a run: more swing, more bend at the elbows, more lean. The island runs at 6.5 m/s. |
| 9 and more | The same as 9. |

`airborne: true` shows the jump pose at once, whatever the speed: arms out, legs apart. `verticalSpeed` (metres a second, up is positive)
sizes the shadow: it adds up while the character is airborne to an estimate of the height over the take-off place. The shadow disc stays on the
ground (it moves down as the body rises, in the character's own space) and shrinks to 0.55 of its size, as on the island. A character made
smaller or larger by `object.scale` should be given `speed / scale` and `verticalSpeed / scale`. A base with a tail, wings or long hair moves them too.

### The record

A record is the whole character as whole numbers, each an index into a **closed list**. There is no free text, no URL and no colour string,
so there is nothing to moderate and nothing to inject.

| Field | What it picks |
|---|---|
| `base` | one of six: `classic`, `round`, `critter`, `bee`, `robot`, `pineapple` |
| `skin`, `hair`, `shirt`, `pants`, `shoeColor`, `trim`, `visor` | a colour from that part's list (the body's list depends on the base) |
| `hairStyle`, `face`, `brows`, `blush`, `freckles`, `glasses` | the head |
| `top`, `bottom`, `shoes`, `pattern` | the clothes (a base with its own body, such as the Bee, wears none) |
| `height`, `build`, `head` | the sizes (a scale; the build and the head size change the shape) |

It packs into **two whole numbers** (`packRecord`: 28 and 30 bits) for a wire, a ticket or a database; `unpackRecord(a, b)` gives the record back, or
`null` when a number is not whole, is out of its bits or is off a list. `recordProblem(x)` says in one sentence what is wrong with a record,
`clean(x)` puts a wrong field back to its default, and `diceRecord(rand)` makes a random one. A record of zeros is the island's first avatar.

```ts
import { fromLegacy, toLegacy, packRecord, unpackRecord, diceRecord, baseRecord } from "@nano133/nanoterra/character/record";

const rec = fromLegacy(ticket.look); // five colours (a ticket from before the record) to a record: a Classic in those colours
toLegacy(rec); // the record's five colours again: every one of the 8,192 old looks comes back whole (a test holds it)
const [a, b] = packRecord(rec); // two numbers
unpackRecord(a, b); // the record, or null
```

The five colours, `Look`, are `{ skin, hair, shirt, pants, shoes }`, each `"#rrggbb"`. `LOOK_PARTS` lists the colours the island offers
(8 skins, 8 hairs, 8 shirts, 4 pants, 4 shoes), `defaultLook()` is what a new player starts with, and `isLook(x)`, `lookProblem(x)` and `assertLook(x)` check one.

### Units, size and the collider

The model is built in metres, at the size of the island's avatar.

| | |
|---|---|
| `HEIGHT` = 2.29 m | From the soles (they dip 0.008 m under y = 0) to the top of the hair, for the default Classic at its normal size. Another base, hair or size is not this tall: measure with `new THREE.Box3().setFromObject(c.object)`. |
| `RADIUS` = 0.49 m | The Classic's trunk: the widest part of the body without the arms. Use it as the radius of a cylinder or capsule collider. |
| Facing | +Z. `object.rotation.y = Math.atan2(dx, dz)` turns it to walk along (dx, dz). |
| Its left | +X (the character's own left hand is at +X). |

The body is **display only**. A game decides its own collider, jump and reach: use the same numbers for every base and size, so that
a player's choice of body never changes a rule. Nanoterra does the same. A size changes a scale of the drawing (`height`) and nothing else.

### Draws, quality, speed and size

| | `quality: "high"` | `quality: "low"` |
|---|---|---|
| Draws | 2 (toon body with its shadow disc, ink outline) | 1 (toon body with its shadow disc) |
| What it costs | | No outline: the character reads flatter against a background of its own colours. |
| What it saves | | One draw and the skinned ink vertices each frame. |

`"low"` keeps every shape and colour: only the ink pass goes. Choose it for slow phones. It is fixed when the character is made.

- Each character builds its own geometry. A scene with many characters of the same look should share it; this package does not yet.
- The meshes are not frustum-culled by their bones (they move every frame): the package gives each a fixed bound. Set `c.object.visible = false` for a character that is far from the camera or off screen.
- The ink line is a second draw of the same skinned mesh, with its back faces, pushed out along its normal in screen space, so it keeps one width in pixels (2.6). Use `WebGLRenderer`: the ink is a GLSL `ShaderMaterial`.
- Frame rate has not been measured on a real phone by this package. Nanoterra's island draws a room of twelve of these characters at 60 frames a second on a throttled phone profile.

## Worn things and sockets

A worn thing reaches the builder through **one small interface**, `WornAdapter`. It has two ways, and a thing may use both:

- **Merged shapes** (`add(ctx)`, and what it does to the hair `fit`, `hidesBadge`, `hideTail`, `hideWings`): the thing's shapes go into the body's own buffers, so it
  **adds no draw**. Nanoterra fits the island's 14 shop items (hats, scarves, packs, tops, a buddy, a blade) to every base this way, with its own code.
- **A model on a socket** (`socket` and `object`, since 0.3.0): your own `THREE.Object3D` (a `.glb` you loaded, say) hangs on one of the character's three
  attach points and follows its bone. It costs **its own draws** (1 or 2 for each thing). The character never frees it: you load it and you free it.

```ts
const c = createCharacter({ record });
const shovel = (await new GLTFLoader().loadAsync("/looks/shovel.glb")).scene;
c.setWorn([{ socket: "hand", object: shovel }]); // or: c.socket("hand").add(shovel)
c.setLook(otherRecord); // another base: the shovel moves to the new hand
c.setWorn([]); // the shovel comes off; free its geometry and materials yourself
```

| Socket | Bone | Where | Its axes |
|---|---|---|---|
| `"head"` | `head` | the base's hat frame (`BASE_SPECS[base].hat`: about the middle of the head), scaled by the hat frame and the head's size | the character's: +Y up, +Z forward. A thing made round the middle of the Classic's head (radius 0.42 m) fits every head |
| `"hand"` | `grip_R` | the middle of the drawn right hand (a wide build or base draws its hands further out than the bone) | `HAND_HOLD`: a thing modelled standing up (+Y) with its grip at the origin is held pointing forward, its front (+Z) up |
| `"back"` | `chest` | on the back of the torso at the chest's height (`BASE_SPECS[base].back`, else the torso's radius at 1.12) | the character's: the side that touches the body at the origin, the bulk towards -Z. Give the thing `hideTail: true` and `hideWings: true` to take a Critter's tail and a Bee's wings off under it |

`socketFrame(spec, look, name)` gives a socket's bone, place, turn and scale for a base and a look, and `placeSocket(object, bones, spec, look, name)`
puts an object there: a host that uses `buildCharacter` and `assemble` (not `createCharacter`) makes its own sockets with them. Check a socket model
with the presets of `@nano133/nanoterra/model` (`HEAD_ITEM`, `HAND_ITEM`, `BACK_ITEM`) before you ship it.

A player's item ids come in the sign-in answer (`ticket.items` here, `character.items` in the code exchange). The island's item art is not in this package;
a game may ignore the ids or draw its own things.

## Model check (`@nano133/nanoterra/model`; since 0.3.0)

`checkModel(bytes, limits)` reads a `.glb` (binary glTF 2.0) from its bytes and answers `{ ok, problems, facts, advice }`. It is pure (no Three.js, no
network, no DOM) and it never throws: a file that cannot be read answers a problem. The file comes from a stranger, so every read is bounded (no size in the
file is trusted, the work has a cap and a time limit).

- `problems`: each `{ rule, fix }`, the fix in one or two plain sentences for the creator. Rules: `file`, `size`, `embedded`, `extensions`, `lights`,
  `motion`, `triangles`, `textures`, `draws`, `zone`, `markers`, `time`.
- `facts`: the bytes, the triangles, the **draws** (each part of each drawn mesh instance), the **materials** the parts use, the textures (their type and size,
  read from the picture itself), the box and the reach, the markers, the anchor.
- `advice`: lines that are never a failure: a large PNG or JPEG (KTX2 makes it smaller), 32-bit positions (`KHR_mesh_quantization` halves them),
  parts that share a material (joining them saves draws).
- `modelSummary(facts)`: one short line ("646 triangles, 0 textures, 49 KB, 0.5 x 0.4 x 1.0 m").

The presets (`limits.ts`; a game may make its own `ModelLimits`). The cosmetic numbers are Wes's of 2026-10-28 (the hand zone his second choice that day, so that a shovel held by its T-handle fits); the zone is in metres for a character 2.29 m
tall, its origin the socket's point (a hand item's `grip_R` marker when it has one):

| Preset | Zone (w x d x h) | Triangles | Textures | Draws | File |
|---|---|---|---|---|---|
| `HEAD_ITEM` | 0.9 x 0.9 x 0.8, from 0.1 below the socket | 3,000 | 1 of 512 px | 2 | 300 KB |
| `HAND_ITEM` | 0.96 x 0.68 x 1.6, from 1.17 below the grip to 0.43 above (a tool held near its top) | 3,000 | 1 of 512 px | 2 | 300 KB |
| `BACK_ITEM` | 1.0 x 0.6 x 1.2, from 0.6 below the socket | 4,000 | 1 of 512 px | 2 | 400 KB |
| `ISLAND_MODEL` | a disc of 9 m radius (18 m across), 18 m high, from the ground | 50,000 | 8 of 1,024 px | no limit | 5 MB |

Every preset refuses skins, animations, morph targets, lights, external files and compressed meshes (Draco, meshopt): a worn thing is rigid on its socket.
`COSMETIC_LIMITS` gives the preset of each socket by its name. The island preset is Nanoterra's (its "Launch my game" check uses this same code).

## Leaving the page (`@nano133/nanoterra/input`; since 0.3.1)

The browser sends a key's "up" only to the window that has the focus. A key that is down when the player leaves the page (another tab, another window, a pop-up,
Cmd+Tab, another app on a phone) never sends it to your game. A game that keeps a "held keys" set keeps the key, and the character **walks on by itself** when the
player comes back. Nanoterra's island had this, and so did the starter. One call fixes it, one more pauses a free round, and a third makes a hidden tab silent:

```ts
import { pauseWhenLeft, quietWhenHidden, releaseWhenLost, swallowsKeyup } from "@nano133/nanoterra/input";

const keys = new Set<string>();
window.addEventListener("keydown", (e) => { if (!swallowsKeyup(e)) keys.add(e.key); }); // a key with Cmd is the browser's shortcut: never held
window.addEventListener("keyup", (e) => keys.delete(e.key));
releaseWhenLost(() => { keys.clear(); stick.reset(); queuedJump = false; });             // at each leave: let go of everything
const quiet = quietWhenHidden(() => [audio.ctx, voice.element]);                         // EVERY game: a hidden tab is silent
pauseWhenLeft(() => { game.paused = true; quiet.hold(); resumeCard.hidden = false; });  // a FREE round: stop the clock and the sound, show Resume
resumeKey.onclick = () => { game.paused = false; quiet.letGo(); resumeCard.hidden = true; };
```

- `releaseWhenLost(release, keysOnly?)` calls `release` at a window **blur**, **focus**, **pagehide**, a **hidden tab**, and the **Cmd key** (on a Mac a key that is released
  while Cmd is down sends no keyup). `keysOnly` is called when a menu opens (a right click): a menu takes a keyup, but a long press on a touch screen asks for a menu too,
  so a thumb on a stick must not lose its walk for it. A menu that your page stopped (`preventDefault`) lets go of nothing.
- **After a leave, a key repeat is dropped until a key goes down again.** One more repeat of the held key can arrive after the release, or the repeats go on when the
  player comes back, and they put the key back (its keyup went to the other window). The helper stops such a repeat in the capture phase, so your own key handlers
  never see it. The player presses the key again to walk on. A menu is no leave: its repeats still put the key back.
- `pauseWhenLeft(pause)` calls `pause` when the tab is hidden or the window loses the focus to another window (a real `blur`: not a script's, and not a focus that moves
  inside your page into a dialog). It can call `pause` twice for one leave, so make it safe to call twice. Show a Resume key and start nothing until it is tapped.
- **A round that costs money must not pause**: its deadline must not move (nano133.com's arcade has the same rule). Keep `releaseWhenLost` (the character always stops)
  and leave `pauseWhenLeft` out.
- `quietWhenHidden(sounds)` (since 0.23.0) makes **a hidden tab silent**. A browser stops a hidden tab's frames but not its sound: the music plays on behind another
  tab, and a phone shows the page as "Now Playing". It stops the sounds when the tab is hidden (another tab, a minimized window, a locked phone, another app) or the
  page is put away, and starts them again when the player comes back. `sounds` returns every sound that the game has now: its `AudioContext`s (suspended and resumed)
  and its audio or video elements (paused and played); null entries are left out. It is asked at each leave, at each tick of a timer while the sounds must stay
  stopped (a sound that starts in a hidden tab stops at the next tick: a second, and a browser may make it a minute in a tab that was hidden for some minutes) and
  at the return.
  - **It starts only what it stopped itself**, and only what is still in the list: a sound that your game stopped before the leave stays stopped, and a voice line
    that the game ended while the player was away does not come back. So take a sound out of the list when the game stops it for good: a sound that the game stops
    while it is already stopped here (a mute key on a Paused card that suspends the context) starts again at the return or at `letGo`.
  - **A window that only loses the focus is still in view**: nothing stops for a `blur`. Two windows side by side keep their sound.
  - **With a Paused card:** call `hold()` in your `pause` and `letGo()` at the Resume key. From `hold` to `letGo` nothing starts, also when the tab comes back, so the
    sound waits for the tap; a sound that starts meanwhile (a file that finished loading) stops at the next tick. `hold` is safe to call twice.
  - **It is for every game and every round, a round that costs money too**: it moves no clock. `off()` takes its listeners away.
  - Give it the contexts and elements themselves. A sound that the page cannot reach (a game engine's own, inside WebAssembly) needs that engine's own stop:
    the page of an Unreal Engine 5.9 web build already makes its hidden tab silent.
- It returns the function that takes its listeners away. It names no package and reads only plain browser events. The same code runs on Nanoterra's island,
  and in the [game starter](https://github.com/nano133-com/nano-game-starter).

## The camera's distance (`@nano133/nanoterra/input`; since 0.13.0)

One number, the camera's distance from the eyes, moved by the mouse wheel, a trackpad's two-finger scroll or pinch, a two-finger pinch on a touch screen
and the + and − keys, along ONE curve: Nanoterra's island feel. Each notch moves `0.35 + 0.14 × distance` metres, so a notch feels the same near and
far, and every bit of a scroll counts (Echo Island's wheel had a dead zone and a speed limit, dropped most of a quick spin and needed about five times the
spins). The last notch in goes to the eyes and the first notch out goes past the switch, so the camera never rests half inside the head.

```ts
import { createZoom, listenZoom } from "@nano133/nanoterra/input";

const zoom = createZoom({ max: 10, start: 5.2, first: 0.6 }, { read: () => saved(), write: (d) => save(d) });
listenZoom(zoom, renderer.domElement, { skip: () => paused });   // the wheel over the canvas, + and − on the window
// each frame: the distance eases to the one asked for (at once with reduced motion)
const dist = zoom.step(dt, lessMotion);
const firstPerson = zoom.eyes();
```

- `read` is called the first time the distance is asked for (never on the server); `write` on every change: put a delay in it if your storage is slow.
- `listenZoom` stops the page's scroll and zoom over the canvas. A key with ctrl, alt or the command key (the browser's zoom) and a key typed in a field are
  left alone; `skip(e)` keeps any other event from the zoom (a key the player is binding).
- The touch pinch is yours to wire, because the fingers are also your stick and your look: `pinchStart(spread)` when the second finger lands, `pinch(spread)`
  as they move, `pinchEnd()`. Twice the spread divides `distance + 2.5` by 2^1.3, wherever the camera is: the wheel's curve.
- `set(d)` for a setting (a slider, a First person card), `subscribe(on)` for a menu that shows the distance. The pure parts (`wheelNotches`, `zoomedBy`,
  `pinchedTo`) are there for a test.

## A game controller (`@nano133/nanoterra/input`; since 0.29.0; the hints since 0.30.0)

A browser gives a game the pad only through `navigator.getGamepads()`, read each frame, and every game had to write the same loop. The two that did (the
Arcade's menus and Feeless Freeway) each found other faults: the first press was lost, a button held across a pause acted again, a pad that left while
held kept its button down, two buttons for one action leaked a hold, and the pad could open Options but not close it. `listenPad` reads the pad once a
frame for the whole page, only while a pad is there, the tab shows and the window has the focus. The kit's sheets move with it too.

Try a controller with the kit at the pad check: https://nano133-com.github.io/kit/pad-check/ (the newest packages on npm).

```ts
import { listenPad, sheetOpened } from "@nano133/nanoterra/input";

const pad = listenPad((button) => {                // once, when the page starts
  if (button === options.get("pad.jump")) jump();  // a one-time action; padBinding("jump", "Jump", "South") in your options
  if (button === "Start") optionsPanel.open();     // in a sheet, B and Start go back
});
// each frame:
const walk = pad.stick("left");                    // x and y from -1 to 1, y +1 down; the dead zone is taken out
const look = pad.stick("right");                   // a speed: multiply by the frame's seconds
const sprint = pad.down("LeftShoulder");           // a hold
// a screen of your own over the game, after it shows; done() when it goes:
const done = sheetOpened({ root: pausedCard, back: resume });
```

- **Call it once, when the page starts**, before the player's first press: a browser shows a pad to the page only after a press on it, and on Android a
  press before the call can act as the system's Back. A menu or a module that calls it too shares the same poll; the newest listener hears a press
  first, and a listener that opens a sheet ends that press for the others. `off()` stops one listener. On a server, or in a browser with no Gamepad API,
  it returns a pad that reads nothing.
- **Buttons by place**, like `KeyboardEvent.code`: "South" (A, Cross), "East" (B, Circle), "West", "North", "LeftShoulder", "RightShoulder",
  "LeftTrigger", "RightTrigger", "Select", "Start", "LeftStickPress", "RightStickPress", "DpadUp", "DpadDown", "DpadLeft", "DpadRight". The logo button is
  not a name: the system takes it. `padGlyph(button)` gives the button's picture (the hints, below). `padLabel(button)` (`/options`) gives the words
  for a screen reader, the Xbox letters on every pad for now: "A", "LB", "D-pad ↑".
- **One press acts once.** A button or a stick that is held when you start listening, when the player leaves and comes back, when you call `release()`,
  or when a sheet opens or closes does nothing until it is let go. A pad that leaves lets go of all it held. Add `pad.release()` to your own `release`
  (the one that `releaseWhenLost` calls). A trigger is down from half way. The sticks have a dead zone of 0.15, and read 1 from 0.95 out.
- **The first press counts** outside a sheet: the press that shows the pad to the page reaches `onPress`. On a page that a pad press opened, it can be
  that press, still held (the A on Play). A first screen that must not act on it is a sheet: in a sheet the first press only shows the focus.
- **A screen over the game is a sheet.** While a sheet is open, the D-pad or the left stick move the focus, A presses the focused key, B and Start
  call `back`, and your `listenPad` hears nothing. With the focus on no key (a title, a tap where the sheet has no key), the first A or direction
  shows the ring on the nearest key and clicks nothing (B and Start still go back). The kit's sheets (the sign-in, the shop, Options, the emote wheel,
  the friends panel) do this themselves. Call `sheetOpened` when your screen shows, and its close when it goes (a `<dialog>`: with
  `dialog.close()` and at its `cancel` event, not at its `close` event, which comes later and leaves a shut dialog on the list). Focus the key that A should press
  first (Resume) when your screen shows. If you do not, the kit picks the key nearest the middle of its top edge: at once when the pad opened the
  screen with the focus outside it, so the first A presses that key; with the focus on its root, the first A or direction only shows the ring. A
  forgotten close is healed only when the root leaves the page or is hidden (the `hidden` attribute, `display: none`, `visibility: hidden`, a closed
  `<dialog>`): the list drops it with one warning in the console. A screen that only fades to `opacity: 0` or moves off the screen stays open for the
  pad: call the close. A root that has not shown yet (a fade-in with a `visibility` transition) stays for up to 1 s while the page shows: the time in
  a hidden tab does not count, so a Paused card that you show as the player leaves the tab stays until it shows after the return. `sheetsOpen()` and
  `onSheets(fn)` count every sheet, the kit's and yours.
- **A sheet behind a modal waits** (since 0.36.0). The pad never drives a screen that a `<dialog>` from `showModal()` covers, however new it is: a
  result card that comes on a timer under an open menu takes the pad when the menu closes. The kit's Options and sign-in panels cover the page the same
  way. A panel of your own that covers the page and is not such a `<dialog>` says so: `sheetOpened({ root, back, modal: true })`.
- **A game in a frame** reads the pad from its start, also before the player clicks into it. A page that calls `listenPad` reads nothing while the
  focus is in one of its frames that shows (a game that it frames, a video, an ad; also a frame inside a web component's open shadow root; a closed
  one hides its frame from the kit, so never put a game's frame in one): the pad goes where the keys go. A frame in its open sheet, like the friends
  window, does not count. The pad comes back when the focus does, or when that frame leaves the page or hides (the page then takes the focus back from
  it, so the keys come back too). A page that frames a game gives the frame the focus while the game plays (`frame.focus()`), or both pages act on one
  press. The play view is not a sheet: never call `sheetOpened` with a root that holds a game's own frame (the page's sheet would take the pad from
  the game, and one B would act in both). Give the frame the focus instead.
- **The pads it reads:** pads that the browser maps ("standard"), all as one, so Steam's second copy of a pad adds nothing. `pad.connected` says that one
  is there; say "Press any button" until then. `pad.gamepad` is the browser's own object: rumble is one line,
  `pad.gamepad?.vibrationActuator?.playEffect("dual-rumble", { duration: 120, strongMagnitude: 0.6, weakMagnitude: 0.3 }).catch(() => {})` (keep it
  under 500 ms, never start one each frame, and put it behind your own option). A pad that the browser does not map is yours to read there.
- **The ring:** while the pad is the last input, `<html>` has `data-n133-input="pad"`, and the kit's sheets show their focus ring. Give your own screens
  the same rule, and write a rule of yours for a kit key's ring in the kit's form (SPEC step 20).
- **The hints** (since 0.30.0): a small picture of a pad button on a key that the button presses DIRECTLY, shown only while the pad is the last input.
  The ring already shows the key that A presses, so a hint is for the buttons a player cannot guess: Start on the menu's key, the button that opens the
  emote wheel, B for Back. The picture shows the button's PLACE, right on every make: four dots in a diamond with one filled for a face button, a cross
  with one arm filled for the D-pad, a round button with three lines for Start and one with two squares for Select; a shoulder, a trigger and a stick
  press are a cap with their letters ("LB"). The kit's own keys take the button as an option, because your `listenPad` press is what opens them:
  `mountOptions(el, store, { padHint: "Start" })` and `mountEmotes(el, { padHint: () => options.get("pad.emotes") })` (a function follows the player's
  own button). The kit's sheets (Options, the shop, the emote wheel, and since 0.30.1 the sign-in and the friends panel) say "Back" with B's picture at their bottom right while the pad is the last input.
  For a key or a screen of your own: `key.append(padHint("Start"))`, or `card.append(padHint("East", "Back"))` for the picture with a word, and load
  `@nano133/nanoterra/input/style.css` once. A hint is made hidden, and that file's one rule shows it under `data-n133-input="pad"`: without the file
  a hint never shows, so a player with a finger, a mouse or a keyboard never sees a pad's button. `padGlyph(button, size)` is the picture alone (an
  inline SVG in the text colour), for a line of your own ("[picture] Dig"). A screen reader reads neither: the key's own words say what it does. Put a
  hint only on a key that a button presses directly, never on every key of a sheet.
- **Sound in Safari:** a pad starts a sound only inside the browser's `gamepadconnected` event. Resume your audio in
  `listenPad(onPress, { onConnect: (on) => on && void ctx.resume() })`.
- **Back from another tab in Chrome on an iPad or iPhone** (since 0.41.2): Chrome there can show the page again without the focus, and then the
  controller does nothing until a touch. `listenPad` asks for the focus again by itself: the address gets a `#_pad…` part for half a second, then
  the old address comes back, with no reload and no new history entry. Your `popstate` and `hashchange` listeners do not hear it (one that you added
  with `capture: true` can). Only that browser, only a page that has seen a controller, never while the player types in a field. A Chrome update can
  end what this rests on; then it does nothing. A page that reads the controller with its own code and never calls `listenPad` does not get it.
- **Out of reach:** the passkey prompt, a wallet app, Turnstile, the Nanoterra friends window, a text field with no on-screen keyboard, and the connect
  and "Back soon" pages. In Safari a pad press may not copy or open a wallet link: a Copy that fails says "Copy failed", a wallet link that does not
  open says nothing, and a tap works for both.
- `usedAt` is when a hand last used the pad: for a "Still there?" check and the hints of the device used last.

## The sign-in ticket

`@nano133/nanoterra/ticket` reads and checks a sign-in ticket in the player's browser. It is for a game on a **static site**: no server, no secret.
A player who is signed in at nanoterra.party presses Play in Nanoterra, agrees once on a card, and arrives at your game with a signed ticket after
the `#` of its address. This package checks the ticket and gives you the player's **username**, **Nano address** and **character** (the five colours,
the whole record, and the cosmetics the player owns).

If your game has a server, use the code exchange instead (the [game starter](https://github.com/nano133-com/nano-game-starter) does): a server that
holds a secret can know who is at the other end. A ticket cannot.

`readTicket()` does four things, in this order:

1. Finds `#nanoterra=<ticket>` in the page's address. With none, it answers `{ ok: false, reason: "none" }` and does nothing else (no network call).
2. **Takes the ticket out of the address bar** (`history.replaceState`), so a reload, a copied link, a screenshot or a bookmark never carries it.
3. Reads the public keys from `https://nanoterra.party/api/nanoterra/keys` (once for the session, and again if a ticket names a key it does not know; it waits 5 seconds at most, then the player is a guest).
4. Checks the signature, the kind, that the ticket is **for this origin** and that it has not run out. It never throws.

Call it once, when the page loads.

### Rules

- **A ticket proves nothing to your server.** The ticket sits in an address bar: anyone who sees it can use it for two minutes. Use it to show the
  player's name and character. **Never give a sale, a prize or a score on a ticket alone.**
- **Ask before you treat the player as that name.** Anyone can send a link that holds their *own* ticket (login CSRF). Show "Sign in as *name*? Continue / Not me"
  and keep the player a guest until Continue.
- **Show the name** wherever the player is "signed in", and say whose account it is before a payment.
- **The username comes from another site.** Put it in the page as text, never as HTML.
- A guest is a normal visit. Every refusal (`reason`) means "play as a guest".

### What you get

```ts
type Ticket = {
  username: string;
  address: string; // the whole Nano address; also the player's id
  look: { skin: string; hair: string; shirt: string; pants: string; shoes: string }; // "#rrggbb": every ticket has these
  record?: LookRecord; // the whole character, when the ticket carries one (see below); a ticket from before it has no `record` at all
  items: string[]; // the Nanoterra cosmetics the player owns, in the character's slots
  game: string; // your game's id on Nanoterra
  audience: string; // the origin the ticket is for
  issuedAt: number; // ms since 1970
  expiresAt: number;
  id: string;
};
```

`record` is read with care: the ticket's claim is two numbers, and it is kept only when both are whole numbers on the closed lists (`unpackRecord`).
A ticket without a record, or with one that is not whole, is still a good ticket and reads **exactly as the `@nano133/ticket` 0.1.0 ticket did**: the field is not there.
`createCharacter({ record: ticket.record, look: ticket.look })` takes both.

### Refusals

| `reason` | Meaning |
|---|---|
| `none` | no ticket in the address: a plain visit |
| `unsupported` | this browser has no Ed25519 in Web Crypto (Chrome 137, Safari 17, Firefox 129 and later have it) |
| `malformed` | not a ticket, or (since 0.21.2) a ticket whose signature is not in the one spelling a signer writes |
| `keys` | the public keys could not be read (offline, or nanoterra.party did not answer) |
| `unknown-key`, `signature` | signed with a key that is not Nanoterra's, or the signature does not hold |
| `wrong-kind` | signed right, but not a version 1 ticket from nanoterra.party (or from the one site that `site` names) |
| `audience` | a ticket for another origin |
| `expired`, `early`, `life` | the time does not hold. A player's clock may be a minute off, either way |

### Options

```ts
readTicket({
  keys, // pin the public keys: no fetch at all
  site, // Nanoterra's site: leave it out (nanoterra.party); with any other site no ticket passes
  keysUrl, // another place for the keys (tests)
  keysTimeoutMs, // how long to wait for the keys; default 5,000 (a slow Nanoterra never holds your first screen)
  audience, // the origin to expect; default: this page's own
});
```

`verifyTicket(token, { audience, keys })` checks a ticket you already hold, and `fetchKeys()`, `ticketFromHash(hash)` and `hashWithoutTicket(hash)` are the parts.

### The format

For any language. A ticket is `base64url(JSON claims) "." base64url(signature)`: an Ed25519 signature over the ASCII of the first part, made with the key whose `kid` the claims name.

```json
{ "v": 1, "typ": "ticket", "iss": "nanoterra.party", "kid": "fe812c12f3ab4ce6", "aud": "https://game.example",
  "game": "gem-island", "sub": "nano_3i7m…", "name": "Ann",
  "look": { "skin": "#f2c29b", "hair": "#3a2a1e", "shirt": "#2a9df4", "pants": "#1e2a4a", "shoes": "#ffffff" },
  "record": { "v": 2, "k": [2359336, 1642] },
  "items": ["hub.sun-hat"], "iat": 1800000000, "exp": 1800000120, "jti": "AAAAAAAAAAAAAAAA" }
```

`record` is optional: `k` is the two numbers of `packRecord`. `GET https://nanoterra.party/api/nanoterra/keys` answers
`{ "keys": [{ "kid", "kty": "OKP", "crv": "Ed25519", "x", "alg": "EdDSA", "use": "sig" }] }` and may be read from any page.
A ticket lives two minutes (`exp - iat` is 120; a longer life is refused).

### Turn it on

Your `nano-game.json` says `"signin": "ticket"`. Nanoterra's Play key then sends signed-in players to your play address with a ticket.
A player who has not agreed, or who plays as a guest, arrives with no ticket.

## The looks ladder

`@nano133/nanoterra/looks` is the code behind the **Looks** tab (the Shelf before 0.21.0) in the game starter's `/admin`. Use it in any game that sells looks for Nano (XNO).
It has no dependencies, runs in a Worker, a browser and Node, and never makes a network call. **It never takes part in a sale:** nothing here sends a price, a sale or a
player to Nanoterra. Your game is the seller.

```ts
import { checkLooks, removalProblems, looksJson, PRICE_LADDER } from "@nano133/nanoterra/looks";

const looks = checkLooks(JSON.parse(fileText)); // throws an Error with the first mistake in plain words
const problems = removalProblems(looks, newLooks, ownedLookIds); // a look that a player owns must stay
const text = looksJson(newLooks); // the new looks.json: one look on each line
```

(A shop look here, `Look` of `/looks`, is a thing a player can buy. It is not the five colours `Look` of the small part: they live on different paths.)

```ts
type Look = {
  id: string; // 1 to 40 lowercase letters, digits or dashes: "mint-cap"
  name: string; // 1 to 40 characters
  priceUsd: number; // US dollars, at most 4 decimals (0.005 is half a cent; since 0.10.0); 0 is the free look
  wear?: string; // the wear slot it fills: none (an outfit), or your game's own slot ("shovel"): see "Wear slots" below
  change?: { body: string; hat?: "cap" | "beanie" | "crown" | "tophat"; hatColor?: string }; // an outfit's colours ("#rrggbb"); an item of another slot has none
  slots?: Record<string, string>; // what YOUR game defines for itself: see "Slots" below. Optional.
};
```

### Wear slots: an outfit, and the items beside it

A look fills one **wear slot**, and a player wears one look in each slot at once. An **outfit** (no `wear`, or `"wear": "outfit"`) is the character's own look: its body colour and
its hat (`change`). Every other wear slot is **your game's own**: a tool's skin, a charm, a trail. An item there has **no `change`** (it does not change the body); your game knows
what it is from its id or its `slots`:

```json
{ "id": "classic", "name": "Classic", "priceUsd": 0, "change": { "body": "#4aa8ff" } },
{ "id": "toy-spade", "name": "Toy Spade", "priceUsd": 0.1, "wear": "shovel" },
{ "id": "echo-bat", "name": "Echo Bat", "priceUsd": 1, "wear": "pinger", "slots": { "ring": "ripples" } }
```

- A wear slot's name is like a slot's: 1 to 24 lowercase letters, digits or dashes, starting with a letter (`SLOT_NAME_PATTERN`); `outfit` (`OUTFIT`) is the outfit's.
- **Keep one free OUTFIT:** every player starts with it. A free item is fine beside it, but it does not count.
- `"change"` on an item is a mistake (`lookProblems`, field `change`): an item never changes the body. An outfit still needs its `change.body`.
- `checkLooks` leaves `wear` out for an outfit (no `wear` and `"wear": "outfit"` are the same look) and `change` out for an item; `looksJson` writes `wear` after `priceUsd`, on the
  look's own line. `wearOf(look)` gives the slot (`OUTFIT` for an outfit); `isOutfit(look)` tells an outfit (with its `change`) from an item.
- **Players own a look by its id, so the wear slot of a look that a player owns must not change:** a shovel that a player owns stays a shovel. `removalProblems` reports it with the
  field `"wear"`; `diffLooks` lists it as `"wear"`.
- The admin's Looks tab draws an item as a small mark (a spade, a clover, a star or a tag) in place of the character picture (give the panel your own `lookPicture` to draw the real
  item), and the look's sheet has a **Worn as** field (locked for an owned look and the last free outfit) in place of the body and hat of an outfit.
- What a player wears in each slot is your game's to keep (the starter keeps the outfit in the browser); ownership stays by id, as before.

A file of outfits only reads and writes exactly as it did. `change` is optional in the type now: read an outfit's colours after `isOutfit(look)` (or `look.change?.body`). This is a
minor change (0.5.0); a game on 0.4 or before drops `wear`, so a game with items must move to the new version in the game, the server and the admin.

### Slots: what your game defines on a look

A game with its own parts (a pair of wings, a trail colour) needs a place for them on a look. That place is `slots`, an optional object of names and values:

```json
{ "id": "ember-wings", "name": "Ember wings", "priceUsd": 0.25, "change": { "body": "#ff7a3d" }, "slots": { "wings": "ember", "trail": "#ffcf5a" } }
```

- A **name** is 1 to 24 lowercase letters, digits or dashes, starting with a letter (`SLOT_NAME_PATTERN`).
- A **value** is a **word** (1 to 40 lowercase letters, digits or dashes, `SLOT_WORD_PATTERN`) or a **colour** (`#rrggbb`). Nothing else: no number, no list, no nested object. A game that needs
  a number writes it as a word it understands (`"size": "large"`).
- **At most 8 slots** on a look (`SLOTS_MAX`), so at most 512 characters of names and values. The names `constructor` and `prototype` are reserved (`RESERVED_SLOT_NAMES`).
- **A colour is written in lower case** by `checkLooks`, `cleanSlots` and `looksJson` (`#FFCF5A` becomes `#ffcf5a`), so the game reads one text for one colour and a change of only the case is no change.
- A look with no `slots`, or with an empty one, is **the same look**. A file from before slots reads and writes exactly as it did. Any other unknown field of a look is still dropped by `checkLooks`.
- Your game reads `look.slots` from the checked looks; the package gives them no meaning.
- `lookProblems` names a bad slot with the look, the field (`slots` or `slots.wings`) and plain words. `checkLooks` keeps the slots (a clean copy). `looksJson` writes them after `change`, on the
  look's own line, in your order of names. `diffLooks` lists a change as the field `"slots"` (the same names and values in any order are not a change; a colour in upper or lower case is the same).
- **Players own a look by its id, so the slots of a look that a player owns must not change:** the game reads the slots of the id, and a new slot would change what they own. `removalProblems`
  reports a changed slot on an owned look as a mistake with the field `"slots"` ("Add a new look with the new slots"), as it reports a removed owned id. A price, a name, a body colour or a hat of an
  owned look may still change. The free look is every player's and no order owns it, so its slots may change; a look that nobody owns may change its slots too. The Looks tab never gives an id that a
  player owns to a NEW look (when an owned look is no longer in the file, a new look named like it gets the next free id, such as `mint-cap-2`).
- The Looks tab (`/admin/panel`) keeps the slots in its draft, and each look's sheet has a "Slots" fold (only for a game with slots): rows of a name and a value, "Add a slot" and
  Remove, with the count of 8. A name used twice, a bad name and a bad value are shown before anything can be copied.

A game on version 0.1.0 of this package drops `slots` when it checks a file: use the version that has them (a minor change, 0.2.0) in the game, the server and the admin.

The rules (the same as the starter's `AGENTS.md`):

- A look only changes how the character looks. **It never changes a score, a speed or a rule.**
- Every look shows its price before the player buys. **Nothing is random: no loot boxes, no mystery looks.**
- The list has **at least one free look** (`priceUsd: 0`): every player starts with it.
- **Never change or remove the `id` of a look that someone owns.** Owned looks are kept by id. To stop selling a look, keep it in the file.

| | |
|---|---|
| `lookProblems(raw)` | Every mistake in a list of looks, as `{ look, field, message }`. An empty array is a good list. |
| `checkLooks(raw)` | The looks, or an `Error` with the first mistake in plain words. |
| `removalProblems(before, after, owned)` | The looks in `before` that a player owns (`owned` is a set of ids) and that `after` leaves out, or whose slots `after` changes. |
| `diffLooks(before, after)` | `{ added, removed, changed }` by id. A new order is not a change. |
| `looksJson(looks)` | The text of `looks.json`, one look on each line, as the starter writes it. A change of one look is a change of one line. |
| `slugId(name, taken)` | A free id for a name: `"Mint Cap"` gives `mint-cap`, then `mint-cap-2`. |
| `PRICE_LADDER`, `rungOf(usd)`, `priceText(usd)` | The six steps nano133.com uses, from 1¢ to $1, and a price as a page writes it (`0.5¢`, `25¢`, `$1.10`). |
| `usdText(usd)`, `usdDecimals(usd)`, `priceStepOk(usd)`, `PRICE_STEP_USD`, `wholeCents(usd)`, `HATS` | `"$0.25"`, `"$0.005"` (2 to 4 decimals); the same without `$`, as an order keeps it; whether a price has at most 4 decimals (the looks rule since 0.10.0); `0.0001`, the smallest price above 0; whether a price has no fraction of a cent; the hats. |
| `sameSlots(a, b)`, `cleanSlots(slots)`, `slotValueOk(v)`, `SLOTS_MAX` | Whether two looks have the same slots; a clean copy (none when empty); whether a value is a word or a colour; 8. |

| Step | Price | For |
|---|---|---|
| dye | 1¢ | a colour |
| charm | 2¢ | a small mark or a badge |
| piece | 5¢ | one worn thing, like a hat or a scarf |
| statement | 25¢ | a bigger piece that people notice |
| set | 50¢ | a few pieces that go together |
| outfit | $1 | a whole look |

The ladder is a suggestion. Any price with at most 4 decimals, up to $1000, is good: there is no minimum, so a fraction of a cent works ($0.005, $0.0001;
since 0.10.0, before it whole cents). The shop rounds the Nano amount up to a step of 0.0001 XNO and asks for at least one step, so a creator never gets
less than the price. `priceStepOk` and `wholeCents` compare a price with its own decimal text (the starter's old check, `Math.round(x * 100) === x * 100`,
refused $0.07, $0.29, $0.57 and $1.10 because of floating point).

## The admin (`/admin`; since 0.2.0)

The admin of a game that sells Nanoterra looks for Nano, in the package: one panel for the game, its looks and its orders. It has two parts that never load each other:
the **server part** (`/admin`: the guard, the routes and a test suite) and the **panel** (`/admin/panel`: the page, drawn in the browser). Neither has Three.js. The package has no
database and reads no cookie: **the game gives a session and a store**.

```ts
import { createAdminHandler } from "@nano133/nanoterra/admin";

const admin = createAdminHandler({
  store,                                   // your database: readSettings(), saveSettings(patch, now), summary(now)  (a memory store is in the package, for tests)
  defaults: { character: "nanoterra", signin: "exchange", friends: "nanoterra", emotes: "on", freePlay: "on" },   // what the switches are until /admin sets them (your game.config.json; friends, emotes and freePlay may be left out)
  owner: ownerAddress,                     // "nano_..." lowercase, its checksum checked by you; null when none is set
  session: (req, now) => readAdminSession(req, now),          // YOUR admin login: its own cookie; return { address, createdAt, via: "wallet" } or null
  status: (now, summary) => ({ address: ownerAddress, testMode, warnings }),   // what only your game knows (the store's numbers come too, for a warning like "2 payments came late")
  lookName: (id) => looks.find((l) => l.id === id)?.name,
  check: (now) => checkPayments(now),      // optional: the payment check
  plays,                                   // optional (since 0.15.0): plays.json, for the plays' numbers (see "Plays: charge for a round")
  unmatched: shop.unmatched,               // optional (since 0.15.0): Sales > "Payment with no sale" (the Worker shop's, or findUnmatched)
  testers: true,                           // optional (since 0.32.0): Settings > Testers (see "Testers: keep a part of your game hidden")
});

const answer = await admin.handle(request);   // null when the request is not for /api/admin
if (answer) return answer;
```

**The status and the setup facts** (since 0.21.0). `status` may also say `turnstile`, `nodeKey` (payments are checked on more than the public nodes:
a `NODE_API_KEY`, or the game's own nodes) and `nanoterraId` (the game has its id on Nanoterra), each a boolean. The summary (`GET {base}/summary`) gives them
as **`setup`**: `{ testMode, turnstile, nodeKey, nanoterraId }`, the facts that Home's setup steps read. A fact the status gives wins; one it leaves out is read
from the kit's own warning lines, so a game that passes the shop's `status()` changes nothing. The summary also gives **`notes`**: `warnings` as data, in the
same order and word for word, `{ code?, text }[]`. A line the kit wrote, or that the game starter wrote and every game copied, has a `code` (`KIT_NOTES`):

| `code` | The line | Where the panel says it |
|---|---|---|
| `test_mode` | "Test mode is on (TEST_MODE). …" | the header's tag "Test mode", the step "Go live" |
| `no_address` | "Test mode: no receive address is set." | the step "Owner address" |
| `no_turnstile` | "Turnstile is OFF: …" (both of the kit's lines) | the step "Bot check" |
| `no_node_key` | "No NODE_API_KEY: …" | the step "Node key" (Advised) |
| `no_nanoterra_id` | the starter's "Friends list: add "nanoterraId" to game.config.json …" | the step "Nanoterra id" |
| `paid_late`, `rounds_back` | the starter's "N payments came late. …" and "N paid rounds go back …" | none: the To do says it, from the marks |
| (none) | a line of the game's own | the closed fold "Notes from your game", word for word |

The panel reads the codes and the facts, never the English of `warnings`, which stays as it was. A game may stop sending its late and rounds-back lines, or
keep them: the panel drops them by their codes. `notesOf(warnings)` and `setupOf(status, notes)` are exported from `/admin`.

**The guard** is `adminAccess({ owner, session, now, maxAgeMs? })`, one pure function with the same five checks as the game starter's `adminGuard`, in the same order: the
game has a real owner address; there is a login; it was made with a wallet signature (a player's sign-in from Nanoterra names an address but proves no key, so it never opens the
admin; the two other ways in are a linked passkey, since 0.12.0, and the admin's own sign-in from Nanoterra, since 0.27.0, each off unless the game turns it on); it is the owner's address; it is not more than a day old. **It only refuses more than the starter does, never less**: a bad owner, a time that is not a number
or lies more than five minutes in the future, a login word that is not exactly one of the three and a limit that is not a real number are refusals, a limit above one day is cut
to one day, and a fault inside the guard is a refusal. A test runs the starter's guard and this one over 10,000 inputs and proves that this one allows what the
starter refuses only by those two rules.

**The handler** refuses a request that says it comes from another page, for a read as for a write: an `Origin` that is not the game's (also `"null"`), or `Sec-Fetch-Site` `cross-site` or `same-site`
(a sibling subdomain has the game's cookies). The admin API is called only by its own page, so whatever CORS headers a game's router might add, the answer is not for another page. A tool with
neither header (curl) and the browser's own address bar (`Sec-Fetch-Site: none`) are not foreign.

**The handler** sends every request under the base path (`/api/admin` by default) through the guard first, before the route is looked up: a visitor who is not the owner
gets 401 or 403 for any path, so nothing about the routes leaks. A POST must come from the game's own page (`Origin`, else `Sec-Fetch-Site: same-origin`). It sets no CORS
header, always sends `Cache-Control: no-store`, reads at most 2048 bytes of a press (512 before 0.15.0), and limits presses to 30 a minute. A fault in your store gives a plain 500 that shows
nothing of the fault (`onError` hears it). The only writes are the settings, the Game switches' five and (since 0.15.0) the five rules of Paid rounds, (since 0.21.0) the marks of the payments sent back (the owner's note beside an order, never a change of it: see "I sent it"), (since 0.32.0, with `testers`) the Testers list (and, when the game turns on the sign-in list, the deletion of the admin sessions), **never a look, a play, a price, an order or a credit**: a change of looks or plays stays a change of your repository.

**Your own routes read the switches** with `loadGameSettings(store, defaults)` (for the listing file's `signin` and `freePlay` words, the character, the friends list and the emotes): the stored word, else your default,
and your defaults when the store fails.

**Free play** (since 0.14.0). The switch "Free play" (Settings > Game switches) is On by default. Off says that the game has no free play: a player must pay in the game to play. The switch only
says so, and your game asks for the payment. Your listing file carries it as `"freePlay": freePlayOn(settings)` (`true` or `false`; a file without it is a free game), and
Nanoterra's listing then says "Paid" in place of "Free to play". Like the sign-in word, a change of a listed game's file waits for Nanoterra's review. Your paid game, its prices
and its risk are yours, and every payment goes to a wallet that you hold the key for.

```ts
const settings = await loadGameSettings(store, defaults);
const listing = { nanoGame: 1, /* name, line, play, art, creator, ... */ signin: settings.signin, freePlay: freePlayOn(settings) };
```

**The admin page's path** (since 0.21.3). Your listing file names where your admin page is: `"admin": "/admin"`, a path on your game's own
site (it starts with `/`; letters, digits, `.`, `_`, `~`, `-` and `/`; 100 characters at most). Nanoterra's Launch my game then shows you an
Admin key beside your game, and the key opens that page. A file without the word says that the game has no admin page: no Admin key. The word is
for you alone: no listing shows it, and a change of it does not wait for Nanoterra's review. The page is still yours to guard (the admin's
sign-in, below): the word opens nothing by itself.

```ts
const listing = { nanoGame: 1, /* name, line, play, art, creator, ... */ signin: settings.signin, freePlay: freePlayOn(settings), admin: "/admin" };
```

**The conformance suite** proves your whole chain, not only the guard: the cookie you read, the session lookup, the owner you pass.

```ts
import { adminConformance } from "@nano133/nanoterra/admin/conformance";

const host = { routes: admin.routes, basePath: admin.basePath, origin: "https://game.example", request: (who, req) => sendAs(who, req) };
for (const c of adminConformance(host)) it(c.name, c.run, c.timeoutMs);   // vitest; node:test: test(c.name, { timeout: c.timeoutMs }, c.run)
```

Pass `c.timeoutMs`: the heavy cases (other spellings of a path, a request from another page, OPTIONS and HEAD) each send every visitor with every
method, a few hundred requests, and say they may need `HEAVY_CASE_MS` (120 s) on a slow machine. They are one case for each route (since 0.10.1),
so a game with many routes has many short cases, not one long one.

`sendAs(who, req)` makes a request as one of eleven visitors from YOUR sessions: `signed_out`; `game_login` (a login made for your players, which must NOT open the admin);
`game_token_as_admin` (the token of that player login put in the ADMIN cookie: your store must keep the two scopes apart, not only the cookie names); `nanoterra_login`;
`unknown_via_login` (an admin login whose `via` is a word you do not know, like `"ticket"`: it must fail closed); `other_wallet`; `no_address`;
`expired_login` (made LESS than a day ago and expired by your own store, so only your store can refuse it: a game that ignores its own expiry fails); `signed_out_login` (a login that your own
sign-out ended); `old_valid_row` (an admin login more than a day old whose stored row is still valid, so only the guard's age check can refuse it); and `owner`. **Support `req.again`:** when it
is true, send the SAME login as the last request of that kind and do not make a new one. The suite sends `old_valid_row` three times, the last two with `again`, and requires 401 each time: a
session that renews its creation time on every read is a rolling session, and a stolen cookie would then live for ever.
The suite checks every route in `admin.routes` for each, and also: an unknown path gets the same refusal; **OPTIONS and HEAD** on every route are refused like any other method and no
preflight is ever answered; other spellings of EVERY admin path (upper case, a doubled slash, a percent code, a backslash, a dot segment) open nothing with any method; **a request from another
page** (a foreign Origin, `"null"`, a sibling subdomain, Sec-Fetch-Site cross-site or same-site) is refused on every route with every method, for the owner too, and never gets a CORS header; a POST
from another site is refused; a method that a route does not have is refused; a body that is too big is refused; and **every answer is `no-store` with no CORS header**, for every method and
status. A route that someone adds later cannot skip the guard, because the suite walks the route list.

**Three more things a host should support**, so that the suite can catch the wirings that a security read invented against it: `host.endLogin(who)` (end the login of the last request of that kind with
your REAL sign-out route: the suite then sends the same login again and requires a refusal, so a game that keeps sessions in a cache fails); `req.tokenAt` (send a player's login token as a Bearer
header, in the query or in another header instead of the cookie: a game that also reads a player's token from there fails); and the suite sends every refused visitor again right after the owner was
served on the same URL (a game that caches answers by URL fails) and uses the login that did "Sign out everywhere" again (it must be refused at once).

**The sign-in chain contract** (`adminSigninConformance(host, { signOutEverywhere })`, in the same path) tests the code that MAKES the logins, which the suite above cannot see. Give it a host that drives your own sign-in:
`start(scope)` (a new browser starts a request for the game or for the admin), `sign(request)` (the owner's wallet signs it; it MUST throw when the signature is refused, so a signature that stops working
cannot make the contract pass), `finish(request, as, credentials)` (a browser asks to finish it as a scope with its own credentials, as another browser, or with its credentials "retyped" for the other
scope: a cookie copied to the other scope's name, a value that the other scope's hashing would match), optionally `advance(ms)` (moves the game's clock; the cross-scope asks then repeat 10 and 55 minutes after the start, after the admin's
request life has ended and inside the game's hour of delivery) and optionally `signOutEverywhere()`. It requires: a request started for the game never makes an admin login, a request started for the admin never makes a game login (a cross-scope
ask gives NO login of either kind, and the request still signs in its own browser afterwards), each signs in once in its own scope (a request that was collected gives no other browser a login either), a request signs in only the browser that started it (also inside the same
scope), and Sign out everywhere ends the admin's pending requests, those that are signed and those still waiting for a signature, and leaves a player's request alone. Pass `{ signOutEverywhere: true, advance: true }`
when your store has the call and your host can move its clock: a host that then has none fails the contract, so the case cannot be skipped by leaving the call out.

**List the other routes that your own router serves under the admin base** in `host.otherRoutes` (`{ method, path }`: an old `/api/admin/orders`, a debug route, a route kept for an old page).
The suite sends each one as every visitor who is not the owner and requires a refusal. It cannot find a route that your router hides from it, so a route that answers BEFORE the handler with no
guard is a fault only if you list it. **What the suite cannot see:** the code that CREATES admin logins (your wallet sign-in). Test that separately (the sign-in chain contract above;
the package's own sign-in, `/admin-signin`, passes it): only a wallet signature started from the admin may make an admin login, and never from another sign-in. A security read found these gaps in the first version of this suite, and each one is a test now.

### The store (an adapter for your database)

`createAdminHandler` needs a store: three calls, `readSettings()`, `saveSettings(patch, now)` and `summary(now, options?)`. Two adapters come with the package, and **both write only the settings** (the Game switches' five, and since 0.15.0 the five rules of Paid rounds: `SETTING_KEYS`) (the D1 store also deletes the admin sessions, but only when the game turns on the sign-in list: see below)
(`setting:character`, `setting:signin`, `setting:friends`, `setting:emotes` and `setting:freePlay`) and (since 0.21.0) the marks of the payments sent back (one row `sentback:<order id>` each, in
the same meta table or collection: see "I sent it") and (since 0.32.0) the Testers list (`testers`, there too); every other call they make is a read. Both must pass the same **store contract**, `adminStoreConformance(make)` in
`@nano133/nanoterra/admin/conformance`: the settings are kept and accumulate, saving changes no order, no owned look and no other row, an open order past its expiry counts as expired,
the money is totalled right, the newest 500 orders come first (and, since 0.21.0, a late payment older than all of them is still in `late`), a bad rate row is ignored, and (since 0.21.0, for a
store that keeps the marks) one mark per id is read back with its time and its maker, the owner's Undo is kept as not sent, 120 marks are all read, and a mark changes no order, no owned look,
no credit, no rate and no setting. A game with another database writes its own store and runs the same contract.

```ts
import { createD1Store } from "@nano133/nanoterra/admin/d1";            // the game starter's tables: meta, orders, owned (migrations/0001_init.sql)
const store = createD1Store(env.DB);                                      // Cloudflare's D1Database fits; { plays: true } reads the plays too (the shop's d1-plays.sql)

import { createFirestoreStore } from "@nano133/nanoterra/admin/firestore";   // Firestore (the Admin SDK's `Firestore` fits the small interface)
const store = createFirestoreStore(db);                                   // meta/{key} (also meta/sentback:<order id>, since 0.21.0), orders/{id}, owned/{player__lookId}, credits/{orderId}; the four names can be changed
```

The D1 adapter uses the starter's own queries (the counts and the totals over all orders; the list is the newest 500). The Firestore adapter reads the newest 5000 orders and every owned look,
so it is for a small game; its data model is in the file's top comment. **The Firestore adapter was tested against an in-memory fake of the interface, not against real Firestore.** The D1 adapter
was tested on SQLite with the starter's tables, not on Cloudflare's D1.

### Who signed in, and "Sign out everywhere" (optional)

A creator can see who opened the admin lately, and end every admin login at once. Both are optional: they exist only when the game's store has `recentLogins(limit)` and `signOutEverywhere()`.
With them the panel has **Sign-ins** in Settings > Sometimes (the last 10 admin sign-ins, newest first, three at first and then "Show 7 more", with the sort by time: the time, the
rough country, or "Country unknown", and a short browser name such as "Chrome on macOS") and a **Sign out everywhere** danger key, which asks first ("This ends every admin sign-in, in every
browser, this one too. You will sign in again.", with "Stay signed in" first). The handler gets the route `POST {base}/signout-all` (behind the same guard, the same
origin rule and a limit of 5 a minute). It deletes the admin sessions and **no player session**, and says how many.

**What is kept, and for how long.** For each admin sign-in the game keeps three things: the **time**, the **country** that the request's country header gave (two letters, or none) and a **short
browser name** that the game makes from the browser text (a family and a system from fixed lists: "Chrome on macOS"). It keeps **no address, no IP and no browser text**. The handler sends only those
three things to the page, whatever the store gives. How long the game keeps them is the game's choice: **30 days is the suggestion**, and the game's `loginsNote` option says it in the "?" tip
beside Sign-ins (the starter deletes a row older than 30 days). The package cannot write a sign-in: the game writes one when it makes an admin login.

With D1: `createD1Store(db, { logins: true })` needs the table `admin_logins (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, country TEXT, browser TEXT NOT NULL)`, a `scope` column on
`sessions` (`'admin'` for an admin login) and a `scope` column and a `delivered` column on `signin_requests` ("Sign out everywhere" also marks every admin request that was started and not delivered as
delivered and ends it (`expires_at = 0`, so the wallet app does not show "Signed in" for it either), so a request that the owner signed a moment ago, or signs a moment later, cannot make a new admin login afterwards). The panel shows a browser name only when it is words (letters and spaces, 40 at most): anything else
a store gives, such as a raw browser text or an address, is shown as "Unknown browser". Without the option the store has neither call, so a game without those tables is not broken. The store contract has cases for both calls.
The Firestore store does not have them yet (a game's sessions are its own): a game with Firestore gives it the admin sign-in's (`store.recentLogins = signin.recentLogins;
store.signOutEverywhere = signin.signOutEverywhere`, see "The admin's sign-in"), or writes its own.

### "I sent it": the payments sent back (since 0.21.0)

The kit holds no key, so the owner sends each payment back by hand (see "Refunds, late payments and "Delete my data""). Since 0.21.0 the owner marks it
after the send: Sales > Send back > **I sent it**. The row moves to the fold **Sent back**, with **Undo**. Home's To do and `totals.sendBack` count only
what is still to send back, so the To do empties when every payment went back. The route exists only when the store keeps the marks: `sentMarks()` and
`markSentBack(mark)`, both or neither (the kit's memory, D1 and Firestore stores have both).

| Route | What it does |
|---|---|
| `POST {base}/sendback` `{ id, sent }` | `id` is the `orderId` of a payment of `late` or `sendBack`; `sent: true` is "I sent it", `sent: false` is "Undo"; no other key, 512 bytes at most. 200 `{ id, sent, sentAt, sentBy, summary }`: the payment's state now and the whole new summary (draw from it). 400 for a body that is not that; 404 "No payment to send back has this id. Reload the page." (a sale, an unknown id, a payment no longer to send back); 405 for a GET; 413 over 512 bytes; 429 "Too many presses. Wait a minute." after 30 a minute (`ADMIN_LIMITS.sendBack`, a count of its own) |

It is behind the same guard and the same origin rule as every route. A press of the state the payment already has writes nothing: the first mark and its
time stay. An Undo is kept as the owner's word (`"undone"`), and the owner can press "I sent it" again.

**The chain's mark.** When the owner presses "Check the address" (`POST {base}/unmatched`) and the read sees the game's own send to a payer, the handler
marks that payment sent, by `"chain"`, only when all of these are true: the payment has no mark at all (the chain never changes the owner's mark or Undo);
exactly ONE order is a payment of that amount by that payer (two, such as a late payment and a sale of the same amount, make the send ambiguous, so none
is marked and the owner's key decides); the send is of exactly that amount, to that payer, at or after the payment, with both times known; and the read
did not pair that send with a payment with no sale. The answer then also has `marked: ["<orderId>", …]`, and the panel reads the summary again; with
nothing marked the answer is `{ unmatched }`, as before. The read gives the sends since 0.21.0 (`findUnmatched`'s `sends`, type `UnmatchedSend`: `to`,
`amountRaw`, `at`, `paired`); the handler reads them and never sends them to the page. In Sent back a chain's mark says "Seen on the chain", and it has
its own Undo (the chain can be wrong).

**The summary** (`GET {base}/summary`):

- **`late`** (new): every late payment (status `paid_late`), oldest payment first, with no cap (`orders` still holds the newest 500). Each has `orderId`,
  `why: "paid_late"`, `lookId` (with `kind: "play"`, the id of a play), `name`, `player`, `payer`, `xno`, `usd`, `paidAt` and `hash`.
- **`sendBack`**: the paid rounds to send back, as before. Each item of both lists has **`sent`**, **`sentAt`** (the press, or the send on the chain)
  and **`sentBy`** (`"owner"` or `"chain"`); not sent, they are `false`, `null` and `null`. Build one list from `[...late, ...sendBack]`.
- **`totals.sendBack`** counts only the payments NOT marked sent (before 0.21.0: all of them). **`totals.sentBack`** (new) counts the sent ones.
  `totals.paidLate` and `counts.paid_late` stay all-time (the Sales filter "Paid late 3").
- **`canSendBack`**: true when the route exists. The panel shows "I sent it" and "Undo" only then; without it every item reads `sent: false`.

**The store.** D1 keeps a mark as the `meta` row `sentback:<order id>` (value `owner`, `chain` or `undone`; `at` is the mark's time), Firestore as the
document `meta/sentback:<order id>` `{ value, at }`, the memory store in a `Map`. **No migration:** every game has the meta table (the starter's
`0001_init.sql`). A mark is not a setting, so `SETTING_KEYS` still has 13 keys. A store of your own adds `sentMarks(): Promise<SentMark[]>` and
`markSentBack(mark): Promise<void>` (`SentMark` is `{ id, sent, at, by: "owner" | "chain" }`, one per id, a new one in place of the old), and gives
`late` in its summary if it can (one that does not gets the late orders of its `orders`, the newest 500 only). `adminStoreConformance` holds the marks,
and `adminConformance` the route (a GET is 405 for the owner too, a bad body 400, an unknown id 404). A game test that pins the list of admin routes adds
`POST /api/admin/sendback`.

### Testers: keep a part of your game hidden (since 0.32.0)

A creator can ship a part that is not finished (a mode, a new map) and let only some players see it. Give the handler `testers: true`. Settings >
Set once then has **Testers**: one Nano address on each line, and Save. Your own owner address is always a tester.

**The game asks one question, on its server**, for its own signed-in player:

```ts
import { isTester } from "@nano133/nanoterra/admin";

// in the route that tells the page who is signed in
const session = await signin.session(request);                            // never an address from a request body
return Response.json({ address: session?.address, tester: await isTester(store, session?.address, owner) });
```

The page shows the part only when `tester` is true. A player who is signed out, or not on the list, is not a tester, and a fault in the store says no.
The list is not a setting: `loadGameSettings` never holds it, and no route gives it to anyone but the owner. **This hides a part; it does not protect
it.** The part's code still ships to every browser, so never put a secret in it, and never let a tester's flag give money, a prize or a look.

| Route | What it does |
|---|---|
| `GET {base}/testers` | 200 `{ testers: ["nano_…"] }` |
| `POST {base}/testers` `{ testers, was }` | `testers` is the whole list as one text (lines, spaces or commas part the addresses). `was` is the list as it was read, one address a line: 409 when the list changed since, so an old page removes nobody. Each address needs a right checksum; at most 100. 200 `{ testers }`, as kept. 400 names the first entry that is not an address, and keeps the old list; 413 over 8192 bytes; 429 after 30 a minute (`ADMIN_LIMITS.testers`) |

Both are behind the same guard and origin rule as every route. The summary has `canSetTesters: true`, never the list. D1 keeps it as the `meta` row
`testers`, Firestore as the document `meta/testers`: **no migration**. A store of your own adds `readTesters(): Promise<string[]>` and
`saveTesters(list, now): Promise<void>`, and passes `adminStoreConformance`. A game test that pins the list of admin routes adds `GET` and
`POST /api/admin/testers`.

A sign-in from Nanoterra and a passkey purse have addresses of their own: a tester lists the address that the game shows for the account they use.

### Later ideas (not built)

- **A second signature for a write.** The admin's server writes are only settings, the marks of payments sent back and the Testers list (and the Looks tab never writes), so asking the owner to sign again for
  each press adds friction for little gain. A later version could ask for it if the admin ever writes more.
- **An optional passkey for the admin, bound to the domain.** Built in 0.12.0: see "A passkey for the owner" under "The admin's sign-in". A passkey (WebAuthn) belongs to the domain it was
  made for, so a sign-in request that a stranger relays to the owner from another page cannot be answered with it. The owner's wallet stays the way to make the first admin login, to link a
  passkey and to recover.

### The panel

```ts
import { mountAdmin } from "@nano133/nanoterra/admin/panel";
import "@nano133/nanoterra/admin/style.css";

mountAdmin(document.getElementById("admin")!, {
  looks,                                        // your looks.json as the game has it now: the Looks tab starts from it
  signIn: (into, done) => showWalletSignIn(into, done),   // YOUR wallet sign-in for the ADMIN login; call done() when the owner has signed in
  signOut: () => signOutOfAdmin(),              // sign out of the ADMIN login only (the game's own login stays)
  header: { name: "Hive Run", back: "/" },      // since 0.21.0: the game's name on a sign, and "Back to the game"
  theme: "kiln",                                // since 0.21.0: the theme until the owner picks one (see "Themes")
  defaultsFile: "game.config.json",             // optional: where your switches' defaults are written
});
```

Since 0.21.0 the panel has Nanoterra's look: its paper panels and green board, its block keys, its fonts (see "The fonts") and ten themes. It draws,
from the top, the **header** (below), then five tabs. Their words changed in 0.21.0; their ids (`TabId`, and the element ids `n133-tab-<id>` and
`n133-panel-<id>`) did not:

| Tab | id | What it holds |
|---|---|---|
| **Home** (Overview before 0.21.0) | `overview` | Two modes. **Setup**, while a needed step is not done and no payment came yet: "No sales yet" and the numbered steps, each "Done" or with "How to fix" (what to set, and "Deploy again"), "Open Looks" or "I confirm": 1 Owner address, 2 Looks for sale, 3 Bot check, 4 Node key (Advised: it never keeps Home in setup), 5 Go live, 6 Nanoterra id, and 7 Paid round rules for a game that sells rounds. **Run**: the money as the page title ("9.7252 XNO earned", then "≈ $10.31 · 31 sales · 24 players"), one **To do** ("2 payments to send back" with their reasons and "Send them back"; the paid-round rules to confirm; a step that is no longer done), the **Latest sales** (five, and "All sales") and the **Best sellers** (three, with a sort). The game's own lines of `warnings` stay word for word in the closed fold "Notes from your game" (see "The status and the setup facts"). |
| **Looks** (Cosmetics before 0.21.0; its Shelf) | `cosmetics` | The looks as tiles, a look's sheet, the rounds under the tiles and one Draft bar: see "The Looks tab". |
| **Sales** (Orders before 0.21.0) | `orders` | **Send back** across the top, while a payment is to send back or was sent back: each row with its reason ("Paid late"; "Not used in time", "No longer sold", "Player deleted their data"), when it was paid, the exact amount and the full address in copy boxes, and "I sent it"; under them the fold "Sent back", each with Undo, and "Nothing left to send back" once every one went (see ""I sent it": the payments sent back"). Then **Sales**: the filter keys Paid, Paid late, Waiting and Expired with their counts, "Find a sale" (a look, an address or a block), the sort, 6 rows and "Show 25 more" (25 more at each press), each row a fold (the player, the block, a round's state), and "Check payments" when the game gave a check. Beside it **Payment with no sale** when the handler has `unmatched` ("Check the address", then "Check again"; each payment a fold with From and Block; the tag "Sent back" when the game's own send paid it back). |
| **Players** | `players` | "Find a player", the filter keys All, Own a look and Round ready, the sort, 12 players and "Show 12 more", each with the looks they own and a Copy key for the full address. |
| **Settings** | `settings` | **Sometimes** (on paper): the Maintenance switch (see "Maintenance"), **Sign-ins** (see "Who signed in") and **Theme** (see "Themes"). **Set once** (on the board): folds that close to a state tag. **Game switches** (the five switches; the fold's tag says "Set here" when any switch was set in /admin, else "From defaults"), **Paid rounds** (only for a game that sells rounds: see "Plays: charge for a round"), the game's own `cards` (each a fold titled by its heading; the owner's passkeys card is the fold "Passkeys") and **Game details** (the owner address with a Copy key, the nodes payments are checked on, the last price). |

A "?" beside a title opens its tip; a press outside or Escape closes it. The tabs are real tabs (the arrow keys, Home and End work); every tab is made
once, so a draft, a search, a sort and an open fold keep their state, and the panel never writes the page's address. A visitor who is signed out gets
the gate (`#n133-gate`): one panel, "Sign in", up to three of the game's looks standing on its top edge, "Only the owner of this game's Nano address can
sign in." and the game's sign-in. A wrong wallet ("This wallet is not the owner"), a Nanoterra sign-in ("Use your wallet"), a missing owner address
("No owner address yet"), a refusal ("This page is closed to you") and a fault ("Something went wrong") each get their own screen and see no data (a
sign-out takes the drawn data off the page). A server that does not answer gets one line, "The game's server did not answer. Try again.", and the data
drawn before stays under it. Options: `api` (the handler's base path), `header` and `theme` (since 0.21.0, below), `noAddressHelp`, `lookPicture(look)`
(your own picture of a look for the Looks tab and the Best sellers), `repoHelp` (what the Draft bar's "?" says when the status gives no repository),
`loginsNote`, `playerPasskeys` (the game offers its players a passkey: on `*.workers.dev`, "Notes from your game" and the Passkeys fold say that
the players' passkeys turn on with the game's own domain), `cards` (since 0.12.0: cards of the game's own for Settings, `{ el, refresh? }`, each a fold of "Set once"
titled by its `h2` or `h3`; `refresh()` runs at each sign-in; the owner's passkeys card is one), `plays` (since 0.15.0: plays.json) and `fetch`.

**The header** (since 0.21.0). With `header: { name, back? }`, the panel draws the game's name on a sign, the tag **Live** or **Test mode**, and at the
right "Back to the game" (a link to `back`, default `/`; "Game" on a phone) and "Sign out". While maintenance is on, one line takes the tag's place on
every tab: "Maintenance", "Players see "Back soon".", since when, "Nanoterra is told." or "Nanoterra not told yet." with **Tell again**, and **Turn
off**. Without `header` the game's own heading stays above the panel (an admin page of 0.20 works unchanged), and the header keeps only the tag, the
Maintenance line and "Sign out". On the gate the header shows only the sign and "Back to the game", and nothing at all without `header`.

**The Looks tab** (the Shelf before 0.21.0) shows the looks your game sells now as tiles, each drawn as the game draws it (`lookPicture`, or a flat
picture on a tint of the look's colour), with its name, its price and what it sold; the filter keys All, For sale, Free and Not sold yet with their
counts, and the sort. There is no edit mode: a press on a tile opens its **sheet** beside the tiles (in their place on a phone) with the name, the
price (the ladder's steps as keys, and Other), for an outfit the body colour, the hat and its colour, "Worn as" (the outfit, or an item's slot of
wear), the fold "Slots" for a game with slots
("Add a slot"; a slot used twice is "Used twice"), and Done, Duplicate and Remove. A look that players own ("Owned by 5 players") cannot be removed
("Players own it, so it stays."), nor can the last free outfit. Each change goes into the draft at once: the tile gets the tag "Changed" or "New", and
a removed look leaves a dashed "Removed" tile with "Put back". The game's rounds stand under the tiles when the game passes `plays`, also an empty one ("Your game sells no
rounds." and "Add a round"); a game that passes no `plays` has no Rounds panel. **One Draft bar**, once the draft differs from the game's files, holds its state: the tag Draft, "2 changes" and what
they are, its "?", "Fix these first" while a change breaks a rule, **Start over** (it asks first: "Keep my changes"), "Copy for my AI", "Open on
GitHub", "Copy plays.json" when the rounds changed and **Copy looks.json** (the main key, last) when the looks changed. The pure helpers are exported
for a game's own page: `shelfFilter`, `shelfSort` (the 0.20 Shelf's orders), `bestSellers`, `orderMatches`, `playerMatches`, `playerFilter`,
`playerSort`.

**The pictures on the real character** (since 0.3.0). The panel has no Three.js, so it takes the pictures from you, lazily:

```ts
// admin.ts
import { mountAdmin, previewPicture } from "@nano133/nanoterra/admin/panel";
mountAdmin(el, { looks, signIn, signOut, lookPicture: previewPicture(() => import("./lookPreview").then((m) => m.render)) });

// lookPreview.ts (loaded only when the Looks tab shows a look)
import { createLookPreview } from "@nano133/nanoterra/character";
const preview = createLookPreview({ body: () => yourDressedCharacter() }); // left out: the package's character, its shirt in the look's colour
export const render = (look) => preview.render(look);
```

`previewPicture(load)` shows the flat picture at once and puts the drawn one in its place when it is ready; with no WebGL, or when `load` fails, the
flat picture stays. `createLookPreview({ size?, body?, record?, background?, key? })` draws each look once with ONE shared offscreen WebGL renderer
(one context for the whole Looks tab; a page may have about 16), one picture at a time, and keeps each picture (a PNG data URL) by the look's text.
`body()` gives `{ object, dress(look), dispose() }`: your own character dressed in the look (a hat, a model that loads: `dress` may return a promise).
`dispose()` frees the renderer and its context. The page's Content-Security-Policy must allow `img-src data:`.

**The Looks tab never writes.** It edits a draft in the owner's browser and gives text to copy (`looks.json`, `plays.json`, or a message for an AI
assistant): there is no call in the panel that changes a look, a price or an order, and a test proves that editing the looks sends no request. A
change of looks is a change of your repository. The **Game switches** write only the five settings. The stylesheet is scoped under `.n133-admin`, so
it cannot leak into your page. **Since 0.21.0 the admin reads none of the `--n133-*` colour tokens** (`--n133-ink`, `--n133-paper`, `--n133-gem` and
the others, and their `--n133-dark-*` twins): a game that set them on the admin passes `theme` instead (below). The player-facing panels (the shop,
the sign-in, friends, options, emotes) keep them. Every key, tab, "?" tip, swatch, colour field, tile, fold and field is 44 px high or more, in every
layout (`test/panel-css.test.ts`). The layout follows the panel's own width (a container query), not the window's: under 568 px the phone's layout
(the five tabs as equal cells with the icon over the word, the sheet in the tiles' place, the filter keys in one row that scrolls); the panel's frame
is at most 1120 px wide (the starter's admin page gives it 1120 px).

The panel never signs anyone in: `signIn` draws the sign-in. Since 0.11.0 the package has one, `adminSignIn()` from `@nano133/nanoterra/admin-signin/panel` (see "The admin's
sign-in"); a game with its own keeps giving its own.

**Themes** (since 0.21.0; before it, Light and dark). Settings > Theme has a tile for each theme, each a small picture in its own colours:

| id | Name | Ground |
|---|---|---|
| `nanoterra` | Nanoterra (the default) | dark |
| `kiln` | Kiln | dark |
| `low-tide` | Low Tide | dark |
| `grape-soda` | Grape Soda | dark |
| `coal` | Coal | dark |
| `sunroom` | Sunroom | light |
| `frost` | Frost | light |
| `sorbet` | Sorbet | light |
| `newsprint` | Newsprint | light |
| `cyanotype` | Cyanotype | dark |

Every one passes the contrast checks below. A game's own themes (the option `theme`) come first, and the owner's own theme ("Your theme", `own`) last.
**Make my own** ("Change my theme" once there is one) puts the theme editor in the Settings tab's place: Name, "Start from" (one of the ten), six
colours, the fold "More colours" (six more and the title font: Bungee, Serif, Mono or Heavy), "Copy as JSON", **Use this theme**, and a small admin drawn
in the theme being made. The theme is one JSON object of 2 KB at most (`OWN_THEME_MAX_BYTES`):

```json
{
  "format": "n133-admin-theme/1",
  "name": "Hive Run night",
  "base": "kiln",
  "titleFont": "bungee",
  "colours": { "ground": "#1f1405", "words": "#b0975b", "panel": "#fff3d1", "ink": "#2a1a03", "board": "#4a3208", "mainKey": "#ffb51f" }
}
```

`name` is 1 to 32 characters (plain text on the tile), `base` one of the ten, `titleFont` one of `bungee`, `serif`, `mono` and `heavy` (left out: the
base's), and `colours` any of the twelve (`OWN_COLOURS`), each `#rrggbb`; a colour left out is the base's:

| Colour | What it paints |
|---|---|
| `ground`, `words` | the page behind the panels, and the words on it |
| `panel`, `panelWords` | the paper panels (a plain key's face too), and their words |
| `ink` | every outline and every drop |
| `board`, `boardWords` | the board ("Set once"), and its words |
| `mainKey` | the main key, a picked key and price tags (see "The main key") |
| `focus` | the ring round a key you reach with the keyboard |
| `good`, `warning`, `danger` | the tags; `danger` is also the face of a key that cannot be undone |

The editor runs every check at each change (`checkTheme(theme)` gives the failures), WCAG 2 contrast ratios: 4.5:1 for words (on the ground, the panel,
the board, a key, the main key, the danger key and each tag), 3:1 for an outline, a key on the ground or the board, and the focus ring. A colour that
fails gets its ratio and one line on its row, and **Fix** (`fixColour`) moves its lightness until every check it is in passes. "Use this theme" stays off
until nothing fails: the panel never uses a theme that fails. A kept theme that fails a check of a later version draws its base, and Settings says
"Your theme failed a new check. Open it to fix it."

**The main key** (since 0.21.0). Under the tiles, the owner picks the main key's colour over any theme: a colour wheel, a field that takes `#ffd34d`,
`ffd34d` or `rgb(255, 211, 77)`, and **Reset** (the theme's own). It paints the main key, a picked key, a picked tab, filter key and tile, and the
price tags (`--dlg-accent`). The words on it turn to the theme's panel words or its paper, whichever reads 4.5:1 or more (else black or white). A
colour is never refused; Settings says what it does: **under 3:1 on the ground** ("Faint on the ground": the key keeps its ink outline, the focus ring
there stays the theme's own), **under 3:1 on the board** ("Faint on the board"), and **like the paper** (a CIEDE2000 distance under 10 from the paper,
the face of every plain key: "The main key and a picked key look like plain keys"). `checkMainKey(colour)` gives `{ colour, words, wordsContrast,
groundContrast, faint, boardContrast, faintOnBoard, paperDistance, likePaper }` on the theme drawn now. Nanoterra's own sun, `#ffd34d`, is 22.4 from
its paper (with only 1.3:1 of luminance: a ratio says nothing here) and nothing is flagged; `#fff6dc` is like the paper; `#6e6e6e` is faint on
Nanoterra's board.

Everything is kept in this browser only, in `localStorage`: the pick under `n133-admin-theme` (`THEME_KEY`: one of the ten, `own` or a game theme's
id), the owner's theme under `n133-admin-own-theme` (`OWN_THEME_KEY`) and the main key under `n133-admin-main-key` (`MAIN_KEY_KEY`; `none` after Reset
over a game's default). No server call and no admin setting. The 0.20 values `device`, `light` and `dark` read as no pick. A browser that refuses
storage (some private windows) reads the default, and a pick there holds for the page.

**A game's own theme.** The option `theme` is one of the ten ids (`theme: "sunroom"`) or `{ default?, themes?, mainKey? }`. Which wins: the pick
stored in this browser, then `default`, then `nanoterra`. `mainKey` is the main key's colour when this browser has none:

```ts
mountAdmin(document.getElementById("admin")!, {
  looks, signIn, signOut,
  header: { name: "Hive Run", back: "/" },
  theme: {
    default: "hive-run",
    themes: [
      {
        id: "hive-run",
        name: "Hive Run",
        base: "kiln",
        titleFont: "bungee",
        colours: { ground: "#1f1405", words: "#e8d6a8", panel: "#fff3d1", ink: "#2a1a03", board: "#4a3208", mainKey: "#ffb51f" },
      },
    ],
  },
});
```

A game theme is an owner's theme with an `id` (lowercase letters, digits and `-`, 40 at most: `GAME_THEME_ID`; not one of the ten and not `own`);
its `format` may be left out. The panel checks each one at mount: one that fails is left out, with a console line that names the failing pairs
(`[nanoterra admin] The game theme "hive-run" fails …: it is left out.`), and a `default` that names no theme the panel has is Nanoterra. Call
`checkTheme` on it in your tests, so a bad colour fails in CI and not on the live admin:

```ts
import { checkTheme, parseOwnTheme } from "@nano133/nanoterra/admin/panel";
assert.deepEqual(checkTheme(parseOwnTheme({ format: "n133-admin-theme/1", ...hiveRun })!), []);
```

The theme API, all from `/admin/panel`: `THEME_IDS`, `ThemeId`, `THEMES` (each `{ id, name, ground }`), `DEFAULT_THEME`, `ThemeChoice` (one of the
ten, `own` or a game theme's id), `THEME_KEY`, `OWN_THEME_KEY`, `MAIN_KEY_KEY`, `OWN_COLOURS`, `TITLE_FONTS`, `OWN_THEME_FORMAT`, `OwnTheme`,
`OWN_THEME_MAX_BYTES`, `THEME_COLOURS`, `THEME_TITLE_FONTS`, `THEME_RINGS`, `GAME_THEME_ID`, `GameTheme`, `CheckedGameTheme`, `ThemeOption`,
`parseColour(text)` (`#rrggbb` or null), `contrastRatio(a, b)`, `parseOwnTheme(value)`, `themeColours(theme)`, `baseTheme(id)`, `checkTheme(theme)`
(`ThemeFailure[]`: `{ check, colour, ratio, needs, line }`), `fixColour(theme, colour)`, `MainKeyCheck`, `PAPER_DISTANCE_MIN` (10),
`readThemeChoice(storage?, gameIds?)` and `createTheme(root, option?, { storage?, host? })`, which gives the `ThemeControl`: `choice()`, `drawn()`,
`set(choice)`, `gameThemes()`, `own()`, `setOwn(theme)`, `mainKey()`, `setMainKey(colour)`, `checkMainKey(colour)`, `resolved()` (the ground,
`"dark"` or `"light"`), `onChange(fn)` (`fn` gets no arguments: it reads `choice()` and `resolved()`) and `destroy()`. Gone in 0.21.0: `THEME_CHOICES`, `resolveTheme`, `themeKey`, `themeLabel` and the type `Theme`;
the `data-theme` of the panel's root is now the theme's id (or `own`), not `light` or `dark`.

**The page around the panel.** While the panel is mounted, `mountAdmin` also sets `data-n133-theme="light" | "dark"` on the page's `<html>`: the
ground of the theme in use (dark for Nanoterra, Kiln, Low Tide, Grape Soda, Coal and Cyanotype; light for Sunroom, Frost, Sorbet and Newsprint), so your
page can follow it with CSS alone, and the sheet sets the page's `color-scheme` to match. Nanoterra is dark, so since 0.21.0 a game's dark rules apply
by default. `destroy()` (on what `mountAdmin` returns) takes the attribute off. `theme` on the same object reads and sets the pick (`theme.choice()`,
`theme.resolved()`, `theme.set("frost")`, `theme.onChange(fn)`). Since 0.21.0 the panel's root is the page: it paints the theme's ground, is at
least the window's height and centres its frame (1,120 px at most), so the page needs no box and no ground of its own (inside the 0.20 starter's
`.admin` box of 1,120 px the frame gets 1,056 px, and the page's own ground shows around it). An admin page that loads the game page's `style.css`
(the starter's, which locks `html` and `body`) needs only this in its `src/client/admin.css`, so that the page scrolls:

```css
html:has(.admin-page),
body.admin-page {
  height: auto;
  overscroll-behavior: auto;
}
html:has(.admin-page) {
  overflow: auto;
}
body.admin-page {
  overflow: visible;
}
```

A page with no game sheet on it needs only `body.admin-page { margin: 0; }`.

The pictures: a look's flat picture and the character previews (`createLookPreview` draws with a clear background) stand on a tint of the look's own
colour over the paper, so a dark outfit and the outlines still show. The panel draws no QR code.

**The fonts** (since 0.21.0). The sheet draws the signs and the page titles in **Bungee** and every word and key in **Inter** (a variable font: a key's
800 is a true ExtraBold), Nanoterra's own faces, served from the game's own origin: a game serves the admin under `font-src 'self'`, so a font host
would be refused. The files ship in the package, in `src/admin/fonts/`, with their licences beside them (the SIL Open Font License 1.1: `OFL-Bungee.txt`,
Copyright 2023 The Bungee Project Authors; `OFL-Inter.txt`, Copyright 2020 The Inter Project Authors):

| File | Bytes | Drawn for |
|---|---:|---|
| `bungee-latin.woff2` | 14,296 | the signs and titles |
| `inter-latin.woff2` | 73,016 | every word and key |
| `inter-cyrillic-ext.woff2` | 41,372 | the XNO sign (U+04FE), which the admin does not draw |

Each face has its `unicode-range`, so a browser loads a file only when the page draws a letter in its range, and `font-display: swap` shows the words
at once in the fallback face. `style.css` names them as `url("../fonts/<file>.woff2")`. **Vite** follows the `url()`, copies the files and serves them
from `'self'`: nothing to do. **Plain esbuild** refuses them (`No loader is configured for ".woff2" files`): give it `loader: { ".woff2": "file" }`, and
it copies them next to the bundle. A page that links `style.css` by hand serves `src/admin/fonts/` at `../fonts/` from the sheet.

**Amounts** (since 0.21.0). The panel writes an XNO amount with 4 decimals, rounded half up as text ("0.058" is "0.0580", "9.725183" is "9.7252"):
`xno(amount)`. A copy box shows the exact amount, padded to 4 decimals and never rounded (`padXno`: "0.5" shows "0.5000"; an amount with more decimals
stays whole), and copies the exact text the summary gives. `exactXno(raw)` writes a raw amount as the exact XNO (it throws a `RangeError` on text
that is not a raw amount), `rawXno(raw)` with 4 decimals; `usd(amount)` writes "$10.31", "$0.005". The dates: `time`, `day` ("Today", "Yesterday",
"Dec 9"), `dayTime`, `date`, `timeAgo`, each with an optional `Clock` (`{ now?, timeZone? }`) for a test.

**Sorting** (since 0.21.0). Six lists have the word "Sort", a select of fields and a direction key (an arrow; pressed while descending; its label says
"Sort ascending" or "Sort descending"): the Best sellers (XNO earned, Number sold, Name), the Looks (Best selling, Price, Name, Newest), Send back
(Date paid, Amount), Sales (Time, Amount, Name), the Players (Looks owned, Address) and the Sign-ins (Time). A new field starts in its own direction
(a name ascending, money and time descending). With fewer than 2 rows, the sort of Send back, Sales, Players and Sign-ins hides. The direction key
has the picked key's face when pressed, as a picked tab has (since 0.21.1; the plain face in 0.21.0), and its arrow turns. `sortControl({ label, fields, field, dir, onChange })` and
`sortRows(rows, keyOf, dir)` (stable; amounts as decimal text, exactly; "Look 2" before "Look 10"; a row with no key last) are exported.

**The shared pieces** (since 0.21.0), for a card of the game's own (`cards`) that should look like the rest: `key(label, options)` (a block key; it
sets its strip), `dangerKey`, `copyKey`, `copyIconKey`, `copyBox`, `confirmStep`, `filterKeys`, `fold`, `panel`, `listRow`, `rowFold`, `cell`,
`chevron`, `searchField`, `selectBox`, `stateTag`, `switchKey`, `tip`, `adminIcon` and `ADMIN_ICONS`, with their types; `GameHub`, `GateState`,
`GateView`, `PanelCtx` and `TabView`; and the Settings tab's words, so a game's test can pin them (`SWITCH_WORDS`, `ROUNDS_WORDS`, `SIGNINS_WORDS`,
`MAINTENANCE_ROW`, `THEME_WORDS`, `EDITOR_WORDS`, `COLOUR_WORDS`, `DETAILS_WORDS`). Changed in 0.21.0: `ordersView(api, onSummary)` and
`playersView()` take no `colourOf`; `unmatchedCard(api, onMarked?)`; `bestSellers(summary, looks)` needs only the summary's `orders` and gives every
look and round that sold, `{ id, name, sold, xno, usd, round }`, best first (the money as exact XNO text). Gone: `overviewView` and `OverviewView`
(Home is drawn inside `mountAdmin`).

**The block key on your own page** (`@nano133/nanoterra/keys.css`, since 0.21.0). Nanoterra's block key for a page of the game's own, without the
admin: import the sheet, put the class `n133-keys` on the element that holds the keys (or on `<body>`), and write each key as
`<button type="button" class="bk bk--s">Play</button>`:

```ts
import "@nano133/nanoterra/keys.css";
import { key } from "@nano133/nanoterra/admin/panel";
document.querySelector(".menu")!.classList.add("n133-keys");
document.querySelector(".menu")!.append(key("Play", { variant: "main" }));
```

The sizes and faces: `bk` (52 px), `bk--s` (44 px), `bk--big` (68 px), `bk--icon` (44 x 44, no words), `bk--tile` (a picture over a word),
`bk--switch` (On/Off) and `bk--main` (the main key), and the tag `bk-tag`. Each key needs its strip, `--bk-strip`, made from its name; `key()` sets it
(with `style.setProperty`, so a strict CSP allows it), and a key you write by hand has no strip until you set one. A game changes the key through the
inputs `--n133-key-ink`, `-face`, `-band`, `-words`, `-hover`, `-main`, `-sky`, `-ring` and `-font`, on that element or any element around it; the
defaults are Nanoterra's. The rule that reads the inputs is in `:where()`, so a game's own rule on that element wins whatever order the sheets load
in. The key's own rules (`.bk`, `.bk--s`, …) are plain class rules: a game's rule of the same weight wins only when its sheet loads later. The
sheet loads Inter from `../admin/fonts/` (the build follows it, as above). The admin does not need this file: `admin/style.css` has the key and its
themes.

**Moving a game's admin to 0.21.0.** Update to `^0.21.0` (the caret of `^0.20.0` does not take it). If the page draws its own heading and back link
over the panel (the starter's `<header class="admin-head">`), take them out and pass `header`. Serve the fonts (Vite does; plain esbuild needs the
loader above). In your `admin.css`, take out the `.admin` width box and its padding (the starter's `width: min(1120px, 100%)`; Sunk Cost's
900 px), the `.admin-head` rules and the page's background rules, and keep only what lets the page scroll (see "The page around the panel"): the
panel's root paints the ground and centres its own frame. `<html>` now has `data-n133-theme="dark"` by default. A game that set the admin's `--n133-*` tokens passes
`theme` instead. A page that imported `/admin-signin/style.css` for the admin's sign-in no longer needs it (see "The admin's sign-in"). A test that
pins the list of admin routes adds `POST /api/admin/sendback`.

## The admin's sign-in (`/admin-signin`; since 0.11.0)

The wallet sign-in that makes the ADMIN login, in the package, on **one fixed route in every game: `/api/admin-signin`** (`ADMIN_SIGNIN_BASE`). Before it, every game put it
somewhere else (the game starter: `/api/signin` with `scope: "admin"` in the body; AI helpers: their own `/api/admin-signin`). It is the game starter's admin sign-in moved into
the package, **with every check and every signed text unchanged**; only the paths are new. The checks are `@nano133/signin`'s (install it with this package).

```ts
// The Worker (D1)
import { createAdminSignin } from "@nano133/nanoterra/admin-signin";
import { createD1AdminSignin } from "@nano133/nanoterra/admin-signin/d1";
import { createAdminHandler } from "@nano133/nanoterra/admin";
import { createD1Store } from "@nano133/nanoterra/admin/d1";

const adminSignin = createAdminSignin({
  store: createD1AdminSignin(env.DB),           // the starter's own tables: no migration (a new game adds "@nano133/nanoterra/admin-signin/d1.sql")
  owner: receiveAddress(env),                    // the game's own address, or null: ONLY it makes an admin login
  limit: (key, n, ms, now) => d1Limit(env.DB, key, n, ms, now),   // optional: your limiter for the starts (default: this copy's memory)
  visitor: (req) => visitorKey(env.DB, req),     // optional: a keyed hash of the IP address
  personCheck: (token, req) => turnstileCheck(env, token, req.headers.get("CF-Connecting-IP")),   // optional (Turnstile)
});
const admin = createAdminHandler({
  store: createD1Store(env.DB, { logins: true }),   // Sign-ins and "Sign out everywhere", on the same tables
  defaults, owner: receiveAddress(env),
  session: (req, now) => adminSignin.session(req, now),   // the ADMIN cookie only
  status, lookName, check,
});
const answer = (await adminSignin.handle(request)) ?? (await admin.handle(request));   // null: not theirs; the game goes on
// the cron: await adminSignin.clean();

// The admin page
import { mountAdmin } from "@nano133/nanoterra/admin/panel";
import { adminSignIn, adminSignOut } from "@nano133/nanoterra/admin-signin/panel";
import "@nano133/nanoterra/admin/style.css";   // since 0.21.0 it styles the sign-in too: admin-signin/style.css is not needed here
mountAdmin(el, { looks, signIn: adminSignIn({ personCheck }), signOut: adminSignOut() });
```

| Route (`base` "/api/admin-signin") | Who calls it | What it does |
|---|---|---|
| `POST {base}/start` `{ way, turnstile? }` | the admin page | starts an admin request (`way` "berry", the default, or "nautilus"): `{ way, id, link, walletLink?, code?, expiresAt }` and the starter cookie `starter-admin` (30 minutes) |
| `GET`, `POST {base}/nano/:id` | Berry Wallet | reads the request; posts its signature (204 and no body when accepted, 401 and the words when refused) |
| `POST {base}/nautilus?id=` | Nautilus | its signature (always 200: Nautilus shows only a 200's words) |
| `POST {base}/check` `{ id, way }` | the admin page, every 2 s | `{ status }`: `waiting`, `expired`, `elsewhere`, `used`, `not_owner` (with `address`: another wallet signed; no login, the request stays unused), or `signedin` with `address` and the admin cookie |
| `POST {base}/signout` | the admin page | ends this browser's ADMIN login only: `{ ok: true }` |

**What the wallet signs names the ADMIN**, so a link that a stranger sends to the owner does not look like any sign-in. Berry Wallet signs the page `https://<host>/admin`
(`page`, with **no query**: Berry refused `/admin?from=US`); Nautilus signs the label `ADMIN of <host> sign-in ABCD-EFGH from <country>` and shows "Sign in to the ADMIN of
<host>. Started <time> UTC from <country>. If you did not start this, do not sign." It names the owner's address (no key, no payment). An admin request **lives 2
minutes**, is delivered for **one more minute**, and works **once**; only the browser that started it gets the login.

**NanChat never opens the admin** (since 0.39.0). A start with `way: "nanchat"` is refused, whatever `nanchat` says: the option stays so that a game's code
still compiles, and does nothing. A player cannot sign in with NanChat either (since 0.39.1): `"nanchat"` in `ways` is ignored.
**Berry Wallet is first** in every list of wallets. A passkey opens /admin only when the owner linked it (`passkeys: true`, see "A passkey for the owner" below), and Nanoterra only for a game that turns it
on (`nanoterra`, see "The owner's Nanoterra account" below).

**The two logins stay apart, on the server.** The admin login is its own cookie, `admin` (`__Host-admin` on https; HttpOnly, SameSite=Lax, **one day**), beside the player's
`session`, so the game and /admin can have different people signed in at once. The database keeps the SHA-256 of `"admin:"` and the token (`adminKey`), and the player's
session its plain hash: a player's token put in the admin cookie opens nothing, a player's starter copied to `starter-admin` finishes nothing, and an admin request never
makes a player's login (the store reads only its own scope's rows). **Only the game's own address (`owner`) makes an admin login**; the guard (`adminAccess`) decides again
on every call of /admin. `session(request)` gives `{ address, createdAt, via }` (a stored word other than `"wallet"`, `"nanoterra"`, `"nanoterra-admin"` or `"passkey"` is `"unknown"`: refused, as `"nanoterra"` is;
a `"passkey"` session also carries `linkedTo`, only while its link exists: see below).

**What it keeps.** Each admin login writes one row of the sign-in list: the time, the country of Cloudflare's country header (two letters, or none) and a short browser
name from fixed lists ("Chrome on macOS"): no address, no IP and no browser text. A row is kept 30 days. `signOutEverywhere()` deletes every admin login and ends every admin
request that was not delivered; `recentLogins(limit)` reads the list (give both to an admin store that has neither: the Firestore one, or the memory one in a test).

**On your own computer.** There is no local way to sign in to /admin, and no switch for one, on purpose: only a signature of the owner's
wallet makes an admin login, and the wallet (Berry Wallet or Nautilus, on a phone) must reach your server, which `http://localhost` is not. A
passkey opens /admin only after a wallet login linked it. So:

- **In a test,** give `createAdminHandler` your own `session` hook (`session: async () => ({ address: owner, createdAt, via: "wallet" })`), as the
  kit's `test/admin-panel-harness.ts` does, or sign with a key made in the test (the kit's `test/admin-signin-helpers.ts`, the starter's
  `test/helpers.ts`: `berryAnswer`, `nautilusAnswer`). Never ship such a hook: in the deployed Worker, `session` is `adminSignin.session`.
- **To see the real panel,** deploy a preview (`*.workers.dev`) with your own address as `RECEIVE_ADDRESS` and `TEST_MODE` on, open `/admin` there
  and sign in with Berry Wallet or Nautilus. The owner's passkeys work there too, for that address only.

**The stores** read and write only their three tables or collections, and only the admin's rows:

- **D1:** `createD1AdminSignin(env.DB)` works on the game starter's own tables and columns: `signin_requests` (`scope = 'admin'`), `sessions` (`scope = 'admin'`)
  and `admin_logins (id, at, country, browser)`. **The starter needs no migration**, and every creator who is signed in stays signed in. A new game adds
  `@nano133/nanoterra/admin-signin/d1.sql` to its migrations (the same tables, `CREATE TABLE IF NOT EXISTS`; beside the player sign-in's d1.sql it adds only `admin_logins`).
  "Sign out everywhere" is the same two statements as `createD1Store(db, { logins: true })`. Other table names: `createD1AdminSignin(db, { requests, sessions, logins })`.
- **Firestore:** `createFirestoreAdminSignin(db, { requests, sessions, logins })` (default `signin_requests`, `sessions`, `admin_logins`; the player sign-in's
  adapter keeps its own documents in the first two with `scope: "play"`). Each document carries `deleteAt`: set a TTL policy on it.
- **Your own database:** an `AdminSigninStore` that passes `adminSigninStoreConformance` from `@nano133/nanoterra/admin-signin/conformance`. The whole chain (the
  player's sign-in and the admin's, side by side) passes `adminSigninConformance` from `@nano133/nanoterra/admin/conformance`: the package runs it on the memory store and on D1,
  with Berry Wallet and Nautilus.

**The rest:** `base` (keep the default), `page` (default `/admin`), `domain` (the host every text names; a call to another host is refused), `cookies`
(default `{ session: "admin", starter: "starter-admin" }`), `now`, `onError`. Starts: 20 in 10 minutes per visitor (the player's key: one count for both);
checks 90 a minute and the wallets' calls 30 a minute per IP address. **The panel** (`adminSignIn(options)`, `adminSigninView(options)`, `adminSignOut(options)`): the
wallets as tiles (Berry Wallet first), on a phone one key that opens the app, on a computer a QR code (the package's own; since 0.17.1 it holds Nautilus's link too; a `qr` hook that throws shows the link), since 0.26.0 a small key under the step that swaps the two ("Show a QR code", "Open on this device": the wallet of an owner at a tablet is often on their phone), the
check every 2 seconds, and `done()` once the owner has signed in. Options: `base`, `personCheck(box)`, `qr(text)`, `touch`, `fetch`. **Since 0.21.0** it is drawn in the
admin's gate (the "Sign in" panel) with Nanoterra's block keys, 44 px or more: "Use my passkey" first when passkeys are on, the divider "or a wallet", the tiles and the foot
line (`ADMIN_SIGNIN_INTRO`, new words: "No password and no payment: your wallet signs a short message. Sign only what you started here."). The admin's sheet
(`/admin/style.css`) styles it. Its root has no `.n133-signin` now, so `/admin-signin/style.css` (the player sheet's) and a game's own `.n133-signin .n133s-*` rules
no longer reach it; the `n133s-*` classes stay as hooks. Its keys get their strips from the admin's painter, so a view drawn outside `mountAdmin` has keys with no strip.

**Moving the game starter onto it:** use `createD1AdminSignin(env.DB)` (no migration), answer `adminSignin.handle(request)` before the player's sign-in, give the admin handler
`session: adminSignin.session`, and in `admin.ts` `signIn: adminSignIn(...)`, `signOut: adminSignOut()`. The player's sign-in then needs no `sharedPaths`, and
`src/worker/signin.ts` and `src/client/ui/signin.ts` go. Old requests started on `/api/signin` with `scope: "admin"` are 2 minutes long: none outlive the deploy.

### A passkey for the owner (since 0.12.0)

The owner may **link passkeys** to the game's address (at most 10, `ADMIN_PASSKEY_LIMIT`) and then open /admin with Face ID, Touch ID or the device PIN, without
the wallet. **A passkey is only a key to /admin: the money stays in the owner's wallet.** It is off unless the game turns it on.

**The security rule, in plain words.** A link counts only when each side proves its key, as nano133.com's account links do:

1. **Only the owner's wallet writes a link.** `POST {base}/passkey/link` needs a live admin session made by the **wallet** of the game's own address. A passkey's
   session cannot add a passkey, and neither can a player's login, a Nanoterra sign-in or another wallet.
2. **The passkey proves its key** in the same call: its purse signs `Link this passkey to the ADMIN of <host>: sign in as <address> at <ms>`.
3. **A linked passkey opens /admin** with its own signature of `ADMIN of <host>: sign in as <address> at <ms>`. It never names the host alone: a player's passkey
   signature (`<host>: sign in as ...`) never opens /admin, a link signature is not a sign-in, and a sign-in signature links nothing. Each signature counts
   **once** (the admin's own table) and within **5 minutes**.
4. **The link is read on every request**, with the **current** owner address. Remove the link, or change the game's address, and the passkey's access ends at
   the next request; a removal also deletes that passkey's admin sessions. The guard's one new rule (Wes, 2026-11-01): a session with `via: "passkey"` opens
   /admin only with `linkedTo` equal to the owner address, and `session(request)` sets `linkedTo` only after it read the link. Every other check (the owner
   address, one day, the clock) is the same as for the wallet.

```ts
// The Worker: the same createAdminSignin, with passkeys on
const adminSignin = createAdminSignin({ store: createD1AdminSignin(env.DB), owner: receiveAddress(env), passkeys: true, limit, visitor, personCheck });

// The admin page: "Use my passkey" in the gate, and the owner's passkeys card (the fold "Passkeys" in Settings > Set once)
import { mountAdmin } from "@nano133/nanoterra/admin/panel";
import { adminSignIn, adminSignOut, ownerPasskeys } from "@nano133/nanoterra/admin-signin/panel";
import { SCHEME } from "./scheme";   // the game's FROZEN passkey scheme: the same one the player sheet takes
mountAdmin(el, {
  looks,
  signIn: adminSignIn({ personCheck, passkeys: true, scheme: SCHEME, name: "My Game" }),
  signOut: adminSignOut(),
  cards: [ownerPasskeys({ scheme: SCHEME, name: "My Game" })],
});
```

| Route (with `passkeys: true`) | Who may call it | What it does |
|---|---|---|
| `POST {base}/passkey/link` `{ address, at, signature }` | a live **wallet** admin session of the owner | links the passkey that signed the link text: `{ ok, address, passkeys, limit, via, canChange, you }`; 409 `full` or `exists` |
| `POST {base}/passkey/unlink` `{ address }` | a live **wallet** admin session of the owner | removes the link and ends that passkey's admin sessions: `{ ok, removed, passkeys, ... }` |
| `POST {base}/passkeys` | any session the guard accepts | `{ passkeys: [{ address, createdAt }], limit, via, canChange, you }` (`canChange` only for the wallet) |
| `POST {base}/passkey` `{ address, at, signature, turnstile? }` | the admin page | the passkey's ADMIN signature (the person check and the start limit, like `start`); 403 `not_linked` unless linked; else a new admin session `{ via: "passkey" }` of one day, the sign-in list row and the admin cookie: `{ status: "signedin", address, linkedTo }` |

All four are POSTs from the game's own page (`Origin` checked) and are not routes at all while `passkeys` is off. The list, a link and a removal count 30 a minute
per IP address; a link and a passkey sign-in also count with the starts (`limit`, 20 in 10 minutes per visitor). A refusal of a link from a passkey's session has
`reason: "wallet_only"`. "Sign out everywhere" ends the passkeys' sessions too, and keeps the links (Remove ends one).

**The panel.** `adminSignIn({ passkeys: true, scheme, name })` adds **Use my passkey**, since 0.21.0 the gate's main key, first, before "or a wallet" (it was a
Passkey tile after the wallets). `ownerPasskeys({ scheme, name })` is a card for `mountAdmin`'s `cards` option (since 0.21.0 the fold **Passkeys** of Settings >
Set once, with the count of its passkeys; its `refresh()` runs at every sign-in): the list (each passkey named by the day it was added, and "This passkey"), **Add a
passkey** ("Make a new passkey" or "Use a passkey I have") and **Remove**, a danger key that asks first ("Remove this passkey?", with **Keep it** first), both shown
only with a wallet session; a passkey's session sees "You signed in with a passkey. Sign in with your wallet to add or remove a passkey." The passkey code and the purse load only when a passkey
is used. Keys 44 px or more. The passkey comes from the
game's frozen scheme (the player sheet's), so a passkey the owner also uses to play may be linked too: its PLAYER signature still opens nothing here.

**On a preview address** (`*.workers.dev`) offer it too (since 0.27.0; before, the starter hid it there). A passkey belongs to one domain for good, so one added
there opens nothing after the move to the game's own domain: the card says so, and the owner signs in there once with the wallet and adds a new one. The owner
loses nothing with it (it is only a key to /admin). A PLAYER's passkey is the player's account, so the player's sheet still offers none there (`previewHost`).

**The store** needs the passkey methods (`createSession`, `linkPasskey`, `unlinkPasskey`, `passkeys`, `linked`, `useOnce`; the package's three stores have them, and
`createAdminSignin({ passkeys: true })` refuses a store without them); `adminSigninStoreConformance(make, { passkeys: true })` proves them. **D1** keeps them in two
new tables at the end of `d1.sql`. **A starter-shaped game adds this migration** (the starter: `migrations/0009_admin_passkeys.sql`); a game that already ran
`d1.sql` before 0.12.0 adds the same two statements:

```sql
CREATE TABLE IF NOT EXISTS admin_passkeys (
  owner TEXT NOT NULL,
  address TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (owner, address)
);
CREATE TABLE IF NOT EXISTS admin_once (
  key TEXT PRIMARY KEY,
  until INTEGER NOT NULL
);
```

Without it, the wallet sign-in and `clean()` work as before (the clean-up skips the missing table); only `passkeys: true` needs it. **Firestore** keeps one document
per owner in `admin_passkeys/{owner}` (`{ owner, passkeys: [{ address, createdAt }] }`, no `deleteAt`) and the used signatures in `admin_once/{key}` (`{ until,
deleteAt }`: add it to the TTL policy). Other names: `createD1AdminSignin(db, { passkeys, once })`, `createFirestoreAdminSignin(db, { passkeys, once })`.

### The owner's Nanoterra account (since 0.27.0)

A creator whose Nanoterra account is a passkey has no wallet app that holds the game's address, so neither a wallet nor a linked passkey can open their
/admin. **"Continue with Nanoterra"** can: the page goes to Nanoterra and comes back signed in. It is off unless the game turns it on.

**What it means, in plain words.** Nanoterra says "this is the game's creator", and the game believes it. So whoever is signed in to Nanoterra as that creator
opens /admin: the game's settings, prices and sales list. Turn it on only when the owner accepts that. **No money can move with it**: the key is in the
owner's wallet, and /admin never holds it.

**The rules that keep it narrow.**

1. **Nanoterra answers only for the game's creator there**, and only about the one address the game's server asks about (its receive address): the account's
   own, or a wallet the account linked with its key. The game must be listed and take sign-ins from Nanoterra (`"signin": "exchange"`). A Nanoterra sign-in
   that was agreed to in Nautilus or Berry Wallet opens no admin: anyone can send such a request, and it says nothing about an admin. The creator
   signs in there with a passkey; a creator with one of those wallets uses it on /admin itself.
2. **Only the game's own /admin page starts it** (a POST that another site's page cannot send), with a state in a cookie of its own
   (`__Host-admin-nanoterra-state`, 10 minutes, once). A callback link that someone else made has a state that is not in this browser's cookie, and nothing is
   traded for it. **The creator's Admin key on Nanoterra** opens `/admin#from=nanoterra`, and the page then makes the same POST by itself, once (since 0.28.0; the
   address loses the word first, and a refusal, a reload or a sign-out starts nothing). That word is no proof and gives nothing: a stranger who sends the link
   only makes the reader's own browser ask Nanoterra "is this the creator?", and everybody but the creator reads "Sign in at nanoterra.party as this game's creator".
3. **A player's sign-in from Nanoterra stays a player's.** It has another start, another cookie, another question to Nanoterra and the word `"nanoterra"`, which the
   guard refuses as before. The admin's session has the word `"nanoterra-admin"`, which only this code writes.
4. **It counts one day, and only while the game has it on.** Take `nanoterra` (or the secret) away, or change the owner address, and it ends at the next request.
   "Sign out everywhere" ends it too, but a browser that is still signed in to Nanoterra as the creator can press the key again: after a lost or stolen device,
   sign out on Nanoterra first. It cannot add or remove a passkey: that needs the wallet.

```ts
// The Worker: the same client id and secret as the player's connect takes
const adminSignin = createAdminSignin({ store: createD1AdminSignin(env.DB), owner: receiveAddress(env), passkeys: true, limit, visitor, personCheck,
  nanoterra: { clientId: env.NANOTERRA_CLIENT_ID, secret: env.NANOTERRA_SECRET, site: env.NANOTERRA_ORIGIN } });
// The router: the admin's sign-in BEFORE the player's connect. Both answer /nanoterra/callback; this one takes only an admin sign-in of this browser.
const answer = (await adminSignin.handle(request)) ?? (await connect.handle(request));
// The page needs to know whether the key works here: put `adminSignin.nanoterra` (true when the client id and the secret are set) in a public route,
// with the game's switch "Players can sign in with Nanoterra" (while it is off, Nanoterra makes no codes for the game).

// The admin page: the key shows when the promise says true
signIn: adminSignIn({ personCheck, nanoterra: configOf().then((c) => c.nanoterraAdmin) }),
```

| Route (with `nanoterra`) | Who may call it | What it does |
|---|---|---|
| `POST {base}/nanoterra` `{ turnstile? }` | the admin page | the person check and the start limit, then `{ url }` (Nanoterra's authorize address with `for=admin`) and the state cookie |
| `GET /nanoterra/callback` | the browser, back from Nanoterra | only with this browser's admin state (else `null`: the player's connect answers). Trades the code with `for: "admin"` and the owner address; `{ admin: true, address }` for exactly that address gives a new admin session, the sign-in list row and /admin. A fault gives `/admin#nanoterra=not_owner`, `by_link` or `failed`, which the gate says in words |

The store needs `createSession` (the package's three have it); **no migration**. A game's Content Security Policy needs nothing: the page goes there, it loads nothing from there.

## The friends list (`/friends`; since 0.6.0)

A Friends key for the game, and a list behind it. The admin's **Game switches** (Settings > Set once) choose which list, under "Friends list" (`friends` in the settings; Nanoterra by default):

| Choice | The word | What the player gets |
|---|---|---|
| Nanoterra | `"nanoterra"` | their **Nanoterra friends**, in a small Nanoterra window in the game. Friends on Nanoterra see "Playing <game>" with Join. The friends stay on Nanoterra: the game gets none of them. |
| Your own ("The game's own" before 0.21.0) | `"own"` | a friends list of **the game's own players**, on the game's own database (this package's handler and stores). Nanoterra friends do not show. |
| Off | `"off"` | nothing. |

```ts
import { mountFriends } from "@nano133/nanoterra/friends/panel";
import "@nano133/nanoterra/friends/style.css";

const settings = await (await fetch("/api/settings")).json();       // your route: loadGameSettings(store, defaults) from "@nano133/nanoterra/admin"
const friends = mountFriends(document.getElementById("friends")!, {
  mode: settings.friends,          // "nanoterra" | "own" | "off"
  game: "my-game",                 // your game's id on Nanoterra (its listing's id: Echo Island's is "gem-island")
  where: "Lobby",                  // where the player is, in your words: friends see it
  lang: "ja",                      // optional (since 0.42.0): language for the Nanoterra window; leave out to use the browser's
  onJoin: (target) => go(target),  // optional: "nanoterra" gives a friend's https address, "own" an invite's place (and the friend's name)
});
friends.setWhere("Level 2");       // when the player moves; null for no place
// friends.open(), friends.close(), friends.destroy()
```

The key is 44 px, with a badge (the requests, or else the friends online). The panel is a sheet from the bottom on a phone held upright and from the right on a wide or sideways screen,
over a scrim (since 0.15.0); Escape, its close key and a press on the scrim close it. Theme it with the `--n133-*` properties (see "The colour tokens of the panels"; since 0.21.0 the admin panel no longer reads them), and `--n133-friends-z` for its z-index (default 1000).
`--n133-scrim` (a colour, since 0.15.1; default `rgb(16 24 40 / 0.4)`) is the dim over the game; the options panel reads it too, so one value sets both.

**Its words** (since 0.40.0). `words` on `mountFriends` takes any key of `FriendsWords` over the defaults (`FRIENDS_WORDS`): the key and its name for a
screen reader (`keyName(requests, online)`), the group heads, every key, the questions, the lines and `refusal(text, status)` for the server's words
(they are English). A line with a value in it is a function, and each is a whole sentence. They cover the key, the sheet and the game's own list; pass
`lang` (since 0.42.0, for example `"ja"`, `"pt-BR"`, `"zh-Hans"`) to tell the Nanoterra window which language to show (otherwise it follows the
browser). Do not rewrite the panel's text in the page: give `words`.

### The Nanoterra window (contract v1 with the site)

In `"nanoterra"` mode the panel holds an `<iframe>` of `https://nanoterra.party/embed/friends?game=<gameId>&v=1` (with `&lang=<lang>` when `lang` is
passed, since 0.42.0). The site lets
only a **listed** game's own address frame it. This is the contract between the kit and the site, version 1 (accepted by the site on 2026-10-30):

- **Loaded at once, kept while closed.** The window is made when `mountFriends` runs (no lazy loading) and stays while the panel is closed: it holds the player's
  live connection to Nanoterra's room server, which shows "Playing <game>" to their friends and keeps the badge true. Closed, it is hidden (`visibility: hidden`, moved
  off the screen, `aria-hidden="true"` and `tabindex="-1"`), never `display: none` and never removed. `open` and `closed` change only the window's own view.
  `destroy()` removes it.
- **The frame:** `title="Friends"`, `referrerpolicy="origin"`, `allow="storage-access"`, and
  `sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-storage-access-by-user-activation"`: no top navigation,
  so the window can never move the game's page.
- **The game's policy:** a game with a Content-Security-Policy allows the frame with `frame-src https://nanoterra.party`, that one origin. Leave
  `origin` (an option of `mountFriends`) out: it is for a test's stand-in on this computer, and any other address draws nothing.
- **Messages** are objects `{ source: "nanoterra-friends", v: 1, type, ... }`, both ways. The window sends with `parent.postMessage(msg, <the game's origin>)`; the kit
  sends with `iframe.contentWindow.postMessage(msg, <Nanoterra's origin>)`. Both sides check `event.origin` and `event.source`. A message with another `source`, another
  `v`, another type or a bad field is ignored. **No message carries an address, a pass or a player id.**

| Direction | `type` | Fields | What the other side does |
|---|---|---|---|
| window → game | `ready` | | the window has loaded. The kit answers at once with `where`, then `open` or `closed` (it sends nothing before `ready`). |
| window → game | `size` | `height` (CSS pixels its content needs) | the kit sets the frame's height to it, at most the panel's own height |
| window → game | `badge` | `online`, `requests` (each 0 to 99) | the key's badge shows the requests (the thing to do) when there are any, else the friends online in the gem colour; "9+" from 10. The key's name says both ("Friends, 2 requests, 5 online"). |
| window → game | `join` | `url` | the player chose Join on a friend. The kit asks "Leave this game to join your friend?" (the window sends no name), then calls `onJoin(url)`, or goes to the address when there is no `onJoin`. |
| window → game | `signin` | | the window needs a tap for Storage Access, inside itself. The panel stays as it is; the kit does nothing else. |
| game → window | `where` | `where` (text or null) | after `ready`, and again on each `setWhere` |
| game → window | `open`, `closed` | | after `ready` (after `where`), and when the panel opens or closes |

- **`where` is plain text, and friends see it.** The kit removes control characters, trims it and cuts it to 64 characters before it sends it; it may send null (no
  place). The site does the same again and shows it as text only.
- **Join:** `url` is **https only** (no user name or password in it): an island friend gives `https://nanoterra.party/?room=<code>`, a friend in a game gives that
  game's listed address.
- **Safari, and any browser that blocks third-party cookies:** the window needs one "Show my friends" tap (the Storage Access API) on each page load of the game
  before the player shows online there (the window says `signin` when it shows that tap). Chrome with third-party cookies on needs none.

### The game's own list

The server part, `@nano133/nanoterra/friends`, has no database and reads no cookie: **the game gives a store, a directory of its players and its signed-in player**.

```ts
import { createFriendsHandler } from "@nano133/nanoterra/friends";
import { createD1Friends } from "@nano133/nanoterra/friends/d1";

const friends = createFriendsHandler({
  store: createD1Friends(env.DB),                  // or createFirestoreFriends(getFirestore()), or createMemoryFriends() for a test
  directory: {
    byName: (name) => findPlayerIdByName(name),    // your players: an id for a name, or null
    names: (ids) => namesOf(ids),                  // a Map of id -> the name to show
  },
  player: (req) => signedInPlayerId(req),         // YOUR player's sign-in (not the admin's): an id, or null
  base: "/friends",                                // the default
});
const answer = await friends.handle(request);      // null when the request is not for /friends
if (answer) return answer;
```

- `GET /friends` gives `{ showOnline, people }`: one row a person, `{ edge, name, state, online, where, invite }`, `state` one of `"friend"`, `"incoming"`,
  `"outgoing"`, `"blocked"`. **No answer holds a player id:** a row names a player by the directory's name and an opaque `edge`.
- `POST /friends` takes one `{ op, ... }`: `request { name }`, `accept`, `decline`, `remove`, `block`, `unblock { edge }`, `invite { edge, where }`, `pulse { where, lease }`
  (`where` null: this tab leaves) and `visibility { showOnline }`. It answers the new view (a pulse answers `{ ok: true }`), or `{ error }` with words a player can read.
- A visitor who is not signed in gets 401. A POST must come from the game's own page and a read must not come from another page (403). Each player has 30 calls a
  minute (429); a body is at most 1 KB. A fault in the store is a plain 500 that shows nothing of it (`onError` hears it).

**The rules** (every store keeps them; `friendsStoreConformance` proves it):

- A pair of players has at most one edge: a request (from one of them), a friendship or a block. A request to a player who already asked you is an accept.
- **A block wins** over a friendship or a request, and hides the pair from the player who is blocked, both ways. The player who blocked sees a "blocked" row, to
  unblock it; unblock leaves no edge (not friends again). Neither can ask while a block stands.
- `FRIEND_LIMIT` (100) live rows a player (friends, requests both ways, blocks): a full list refuses a new request, on either side.
- A request nobody answers goes after `FRIEND_REQUEST_MS` (30 days): not shown, not counted.
- An invite is only between friends, and the friend sees it for `FRIEND_INVITE_MS` (10 minutes). Its place is plain text, cut to 64 characters.
- A friend is online only for `FRIEND_LIVE_MS` (2 minutes) after a pulse, and only while they show online. A pulse carries a lease for each tab, so an old tab that
  leaves cannot clear a newer tab's place.
- `forget(player)` (for "Delete my data") leaves no row of the player.

**The stores.** Each writes ONLY its friend rows, presence rows and the show-online choice:

- **D1:** add `@nano133/nanoterra/friends/d1.sql` to your migrations (the tables `friend_edges`, `friend_presence`, `friend_prefs`). D1 has no transaction that reads and
  then writes, so each write is one statement with its own check: a change says which `rev` it read (a row that changed in between is refused, 409, "Try again"), and a
  new edge counts both players' rows in the same INSERT.
- **Firestore:** `createFirestoreFriends(db, { edges, presence, prefs })` (the default names `friend_edges`, `friend_presence`, `friend_prefs`). A pair is one document named
  by a SHA-256 digest, so two requests at the same moment meet in their transactions; the indexes Firestore makes by itself are enough.
- **Your own database:** write a `FriendsStore` and run the rules on it:

```ts
import { friendsStoreConformance } from "@nano133/nanoterra/friends/conformance";
for (const c of friendsStoreConformance(async () => ({ store: newEmptyStore(), dump: () => allRowsAsText() }))) it(c.name, c.run);
```

**The panel in `"own"` mode** reads the view at once, every 20 s while open and every 60 s while closed (for the badge), pulses every 45 s while it has a `where`, and
sends a leaving pulse when the page goes away. It draws Requests (Accept, Decline), Friends (online and the place, Invite to your `where` and Join an invite, both only when you
give `onJoin`, Remove, Block), Sent (Cancel) and Blocked (Unblock), an add-by-name field and the "show friends when I am online" choice. The game's own friends have
no live connection: only Nanoterra's do.

**Questions.** Remove, Block and (in both modes) Join ask the player first, in the panel itself: the question and a key for each answer; Escape or closing the
panel answers no. The kit never opens a browser dialog. To ask in your game's own dialog, pass `confirm(question)`, which returns a boolean or a promise of one.

## The options menu (`/options`; since 0.8.0)

A game's settings as data, kept in the player's browser, and a ready Options key and panel. A game declares its settings; the kit resolves their defaults for
the device, keeps only what the player changed, and draws them on one page: the **Basic** rows, then the **Advanced** rows behind one row that opens them. A game with its own menu uses the store alone.

```ts
import { common, createOptions, keyBinding, mountOptions, reflectOptions } from "@nano133/nanoterra/options";
import "@nano133/nanoterra/options/style.css";

const options = createOptions({
  game: "my-game",                                         // the storage key is n133-options:my-game
  defs: [
    ...common("masterVolume", "musicVolume", "effectsVolume", "cameraSensitivity", "invertLook", "stickSide", "reducedMotion", "quality"),
    { kind: "toggle", key: "hints", label: "Show hints", help: "Arrows to the next gem", tab: "basic", group: "Game", default: true },
    keyBinding("jump", "Jump", "Space"),                   // keys.jump: a KeyboardEvent.code
  ],
});
music.volume = (options.get<number>("musicVolume") / 100) ** 2;
options.subscribe((key, value) => apply(key, value));      // every change: the panel, the game, a reset, a default that moved
reflectOptions(options, ["reducedMotion"]);                // <html data-n133-opt-reduced-motion="true|false"> for your CSS
const panel = mountOptions(document.getElementById("options")!, options);   // the gear key and the panel
// panel.open(), panel.close(), panel.isOpen, panel.destroy()
```

**The defs.** Each has a `key`, a `label` (short: the player reads it), an optional `help` line, a `tab` (`"basic"` or `"advanced"`), an optional `group` heading, a
`default`, and optionally `devices` (show the row only on `"phone"`, `"tablet"` or `"desktop"`; the value is kept everywhere).
A `help` line may name a key binding as the player has it: `"{key:keys.dig} digs"` reads "E digs", and "H digs" after the player moves it (the panel draws the line
again). `"{key:keys.dig|KeyE}"` says E when the store has no such binding; with no fallback it says "Its key". `helpText(help, store)` gives the words for a menu of
your own.

| `kind` | Value | Drawn as | Its own fields |
|---|---|---|---|
| `"toggle"` | `true` or `false` | a switch: the whole row is the key | |
| `"choice"` | one of `choices[].value` (text or a number) | a row of keys (at most 4 labels of 10 characters), else a drop-down | `choices: [{ value, label }]` (two or more), `display?: "buttons" \| "list"` |
| `"range"` | a number on a step from `min` to `max` | a slider, its value and unit beside the label | `min`, `max`, `step`, `unit?` (put after the number as written: `"%"`, `" s"`) |
| `"key"` | a `KeyboardEvent.code` (`"KeyE"`, `"Space"`): the key's place, the same on every layout | a key cap; pressed, it waits for the next key (Escape keeps the old one) | |
| `"pad"` (since 0.29.0) | a pad button by its place (`"South"`, `"DpadUp"`; never `"Start"`), the same on every pad | a controller cap on its key binding's row, while a pad is there; pressed, it waits for the next button (Start keeps the old one) | |

A bad def (an empty label, a default that does not fit, a choice with one value) and a key that is there twice throw a `TypeError` or an `Error` when the store is
made or `add` is called, with what is wrong; nothing of that list is added.

**Defaults for each device.** A default is one value, or one for each device class: `{ phone?, tablet?, desktop?, reducedMotion?, default }`. The class: a coarse
pointer (a finger) with a screen whose short side is under 600 px is a **phone**, any other coarse pointer a **tablet**, anything else a **desktop**
(`detectDevice`; pass `device: () => "phone"` to choose it yourself). `reducedMotion` wins while the device asks for less motion
(`prefers-reduced-motion: reduce`), and the kit follows that setting **live**: a player who never set the option follows the device when it changes.
`store.redetect()` reads both again (a game that passes its own `reducedMotion` function calls it).

**What the browser keeps.** One `localStorage` key, `n133-options:<game>`, holds **only the values that differ from this device's default**, so a better default you
ship later reaches every player who never changed that setting. A kept value that no longer fits (the wrong type, out of range, a choice you removed) is dropped
when it is read, and so is a key that no def has, unless it has a dot: a module's section (`emotes.show`) may be added later, so its kept values wait for it. A
browser that refuses storage (some private windows) keeps the values for the page. `migrate(stored, storage)` (optional) changes what was kept before it is read:
a renamed key, or a game's old save under another key (read it when `stored` is empty, then remove it).

**The store** (`createOptions` returns it; no DOM): `get(key)` (throws for an unknown key), `set(key, value)` (a range's number goes to its nearest step inside min
and max; a wrong type or an unknown choice throws a `TypeError`), `reset(key?)`, `values()`, `defs()`, `def(key)`, `defaultOf(key)`, `isDefault(key?)`,
`subscribe(fn(key, value))` (returns the call that stops it), `subscribeDefs(fn)`, `add(defs)`, `redetect()`, `game` and `device`. **Two key bindings never share
a key:** setting one to a key that another has gives the other this one's old key, and both changes are heard. Two pad bindings never share a button, in the
same way; a key never swaps with a pad button.

**The common settings** (`common(...keys)` gives copies; `COMMON_OPTIONS` holds them, to spread and change: `{ ...COMMON_OPTIONS.quality, default: "low" }`). They are
plain defs: your game does what they say.

| Key | Label | Tab, group | Kind | Default |
|---|---|---|---|---|
| `masterVolume` | Volume | Basic, Sound | range 0 to 100, step 5, `%` | 100 |
| `musicVolume` | Music | Basic, Sound | range 0 to 100, step 5, `%` | 100 |
| `effectsVolume` | Sound effects | Basic, Sound | range 0 to 100, step 5, `%` | 100 |
| `cameraSensitivity` | Camera speed | Basic, Camera | range 10 to 100, step 5 | 50 (the game's own speed) |
| `stickSide` | Move stick | Basic, Controls (a phone and a tablet only) | choice `"left"`, `"right"` | `"left"` |
| `invertLook` | Invert look | Advanced, Camera | toggle | off |
| `reducedMotion` | Less motion | Advanced, Comfort | toggle | the device's setting |
| `quality` | Quality | Advanced, Graphics | choice `"low"`, `"medium"`, `"high"` | `"medium"` on a phone, else `"high"` |
| `showFps` | Show frame rate | Advanced, Graphics | toggle | off |

A volume's square is a fair loudness curve (`(v / 100) ** 2`: Echo Island's). `keyBinding(action, label, code)` makes a `"key"` def `keys.<action>` in Advanced,
under "Keys", on a desktop only.

**A controller button** (since 0.29.0): `padBinding("jump", "Jump", "South")` beside `keyBinding("jump", "Jump", "Space")`. The panel draws its cap on the
key's row while a pad is there, on every device (a phone or a tablet with a pad gets the row with the controller cap only). The row shows the key
binding's label and help, never the pad binding's: keep that help free of keyboard words. A pad binding with no key binding has a row of its own. A press
on the cap waits for the next button ("Press a button", `PRESS_A_BUTTON`); Start keeps the old one. Two bindings never share a button. The value is the
button's place, kept as `pad.jump`; Start is never one. Since 0.30.0 the cap shows the button's picture by its place (`padGlyph`; a shoulder, a trigger
and a stick press keep their letters), and a screen reader hears the words. `{key:pad.jump}` in a help line gives the button's words ("A"). The cap on the key's row and
these words work only for a `padBinding` in the game's own defs: in an `optionSection` its key starts with the section's name, so its cap gets a row of
its own and `{key:...}` gives the place ("West"), not the words. The panel never reads the pad itself: with no `listenPad` on the page there is no
controller cap. Read the binding in `onPress` (`button === options.get("pad.jump")`) or in the frame (`pad.down(options.get<PadButton>("pad.jump"))`).
Two pad bindings with the same default button print one warning in the console.

**A section from another module.** A kit module (the emotes) or a part of your game adds its own settings later, beside the others:
`options.add(optionSection("emotes", defs, "Emotes"))` puts `emotes.` before each key and the group "Emotes" on each def that has none. Its keys are namespaced
(`emotes.show`), a key that is already there throws at once, a value kept before the section came is read when it comes, and a mounted panel draws the new rows.

**The panel.** `mountOptions(el, store, { title?, key?, onOpen?, onClose?, onRangeDone?, confirm? })` puts a 48 px key (a gear and "Options") in `el`, and a panel: a
sheet from the bottom on a phone held upright, from the right on a wide or sideways screen, over a scrim (a press on it closes the panel), as tall as its rows on a phone. **One page, no tabs** (since 0.15.0): the Basic rows first,
then one fold row that opens the Advanced rows under it (`aria-expanded`); it says the Advanced rows' group when they are one group (keyBinding's "Keys"), else
`MORE_WORDS` ("More options"). With no Basic row there is no fold: the Advanced rows are the page. Each part draws its rows without a group first, then each
group under its heading. **Reset to defaults** is a small key at the end of the page. **A change applies
at once** (there is no Save key), and a change from elsewhere shows in place: the rows are drawn once, a slider under a finger is never drawn again, and the panel
never scrolls back to the top. **Reset to defaults** asks in the panel ("Put every option back to its default?", Reset and Cancel), never in a browser dialog;
Escape answers the question first, then closes the panel. `key: false` draws no key, for a game that puts "Options" in its own pause menu and calls `open()`.
`padHint: "Start"` (since 0.30.0) shows that pad button's picture on the key while the pad is the last input: name the button that opens the panel in your
`listenPad` press (the panel does not read the pad).
**When it closes, the focus leaves the key and the panel** (to the page), so Space and the game's other keys reach the game again: a focused key would take
Space and open the panel again. The friends panel and the emote wheel do the same. `focusAfterClose: "key"` gives the focus back to the key (or, with no
key, to what had it before), for a page with no keys of its own. `onOpen` and `onClose` let a game pause under the panel; `onRangeDone(key, value)` hears a slider let go (play a sound at the new
level). The panel holds the focus while it is open. Every key, switch, choice and slider is 48 px or more (the switch's whole row is its key), and a row's label is 16 px.

**Its words** (since 0.40.0). `words` on `mountOptions` takes any key of `OptionsWords` over the defaults (`OPTIONS_WORDS`): the close key's name
(`close(title)`), "More options", the reset question and its keys, the lines of a key that waits (`keyName(code)`, `keyCap(label, key)`,
`padName(button)`, `padCap(label, button)`), the "Its key" of a help line and the pad's "Back". The rows' labels, help lines, choices and group names are the game's defs already: give a common setting
its words as a copy, `{ ...common("masterVolume")[0], label: "Volume", group: "Sound" }`.

**Light and dark.** The panel follows `data-n133-theme="light" | "dark"` on the page's `<html>` when the page sets it (the admin panel does), else the device's
`prefers-color-scheme`. Every colour is a variable: `--n133-ink`, `--n133-ink-soft`, `--n133-paper`, `--n133-ground` (a choice's well and a key cap),
`--n133-line`, `--n133-gem`, `--n133-gem-dark`, `--n133-on-gem` and `--n133-on-gem-dark` (since 0.17.1: the text on a chosen key) set the light theme, and each has a `--n133-dark-*` twin; `--n133-radius`, `--n133-font` and
`--n133-options-z` (default 1100, above the friends panel) too. `--n133-scrim` (a colour, since 0.15.1) is the dim over the game while the panel is
open, the same property as the friends panel's; its dark twin is `--n133-dark-scrim` (defaults: `rgb(16 24 40 / 0.4)`, and `rgb(0 0 0 / 0.4)` in the
dark theme). The stylesheet is scoped under `.n133-options`.

**Less motion in your CSS.** `reflectOptions(store, keys, target?)` keeps each key's value on `<html>` (or `target`) as `data-n133-opt-<key in kebab case>`, and
returns the call that stops it:

```css
html[data-n133-opt-reduced-motion="true"] .my-hud * { animation: none !important; transition: none !important; }
```

## Emotes (`/emotes`; since 0.8.0)

Nano Island's emotes for a game: the same eleven, on the same character, with the same wheel. **The Wave** is the character's own `wave()`; **Cheer, Clap,
Dance, Bow, Shrug, Laugh, Point, Sit, Facepalm and Spin** are clips made in Blender on the character's own skeleton (the island makes them from this package's
`BONES`), so they fit every base. The wheel also plays **a game's own animations**: give it your list and an `onPlay`.

```ts
import { createEmotes, loadEmotes, playRemote } from "@nano133/nanoterra/emotes/player";
import { emoteMessage, readEmoteMessage } from "@nano133/nanoterra/emotes";
import { mountEmotes } from "@nano133/nanoterra/emotes/wheel";
import "@nano133/nanoterra/emotes/style.css";

const emotes = createEmotes(hero, { onEmote: (e) => net.send(emoteMessage(e)) });  // hero: createCharacter(...); onEmote only for a multiplayer game
const wheel = mountEmotes(document.getElementById("emotes")!, {
  game: "my-game",                       // the wheel's places are kept per game, in this browser
  onPlay: (id) => emotes.play(id),       // the player picked one
  onOpen: () => void loadEmotes(),       // the clips load when the wheel first opens, not with the game
  nanoterraEmotes: settings.emotes,      // the admin's switch "Nanoterra emotes": "on" (the default) or "off"
});
// Each frame: nothing new. hero.update(dt, motion) plays the emote over the walk.
// Another player's emote, from your network:
net.on("message", (m, from) => { const id = readEmoteMessage(m); if (id) playRemote(characterOf(from), { id }); });
```

**The clips.** A clip turns each bone from its parent, 30 frames a second, and the hips' place; the game runs no IK for it. It plays as a layer over the
character's pose: `update` solves the walk, then the clip blends over it (a fade in of 0.12 s, a fade out of 0.22 s at its end), then the tail, the wings and the
long hair follow. The rules are the island's:

| Emotes | Kind | What stops it |
|---|---|---|
| Cheer, Dance, Bow, Laugh, Sit, Spin | the whole body | a move (the pose's speed over 0.4 m/s), a jump, the water, or `stop()`, with a fade of 0.18 s |
| Clap, Shrug, Point, Facepalm | the spine, the arms and the head: they play over the walk | their end, the water, or `stop()` |
| Dance, and Sit (its sitting down plays once, then its seated part) | loops | as above: a loop plays until the player moves |
| The Wave | the character's own wave (1.8 s) | its end |

With `reducedMotion` on the character, an emote shows its one picture (the clip's hold frame) for its time. Point never raises a straight arm: the hand stays
below the shoulder with the elbow bent (Wes's rule on the island). A clip's time is the sum of the steps `update` took, so a paused game pauses its emotes.
The kit's pose has no swim: a game with water calls `emotes.stop()` (or `stopEmote(character)`) when a character goes in.

**Loaded only when needed.** The clips (84 kB, 18.8 kB gzip) are in a module that only `import()` reaches (`loadEmotes`), so a bundler puts them in a chunk of
their own; `onOpen` loads them when the wheel first opens, and a clip that plays before they arrive (another player's) loads them and starts when they come. The
pictures (`icons.webp`, one strip of eleven 128 px squares, 34 kB) are found with `new URL("…", import.meta.url)` and load when the wheel first shows them. Checked
on Vite 8 (`vite build`: a `clips-<hash>.js` chunk and an `icons-<hash>.webp` file, neither fetched before the wheel opens; `vite` dev with the package
pre-bundled: the same) and in plain ESM with an import map. A bundler that does not follow `new URL(…, import.meta.url)` can pass the picture's address itself
(`icons`), e.g. Vite's `import icons from "@nano133/nanoterra/emotes/icons.webp?url"`.

| Call (`/emotes/player`) | What it does |
|---|---|
| `createEmotes(character, { onEmote?, onStop? })` | The local player's emotes. `play(id)` plays a Nanoterra emote (false, and nothing happens, for another id); `stop()` stops the clip with its fade; `playing` is the emote on show or null: a clip's id, or `"wave"` for the Wave's 1.8 s (the character's own wave: `stop()` does not end it); `destroy()` stops the events. |
| `onEmote({ id, loop, at, again })` | The player played an emote; while a loop plays, it fires again every 10 s (`LOOP_AGAIN_MS`) with `again: true`, so a player who comes later sees it. Send `emoteMessage(e)`, which is `{ emote: id }`. |
| `onStop({ id, at, why })` | The player's clip ended: `"end"`, `"move"` (a move, a jump or the water) or `"stop"`. Nothing to send for a move: the others see the character move, and that ends it on their screens too. Send a stop only for `"stop"`, and call `stopEmote` on their side. |
| `playRemote(character, { id, at? }, { options? })` | Another player's emote on their character. An id that is not one of the eleven is ignored (false). The same play twice (the same `at`) is one, so you may pass the last one each frame; a loop that is on show goes on through a repeat. `at` is when it came (`performance.now()`; left out: now). |
| `stopEmote(character)` | Stops any character's clip, with its fade. |
| `loadEmotes()`, `emotesLoaded()` | Loads the clips (once; a failed load may be tried again), and says whether they are here. |

**The wheel** (`/emotes/wheel`) is Nanoterra's island wheel in plain DOM. `mountEmotes(element, options)` puts an **Emotes** key (44 px) in `element`; a press opens the
wheel in the middle of the screen over a dim page: eight round places (76 px or more), slot 1 at the top and on clockwise, each the emote's picture and name, and a
middle disc with the name of the place under the finger and **Edit**. The places (and Edit's tiles, 78 px or more) grow to the longest name in your font, so a game
that sets the names to 16 px still shows "Facepalm" whole: the wheel measures them when it opens, up to 96 px a place (and only as far as the wheel still fits the
screen's short side) and 92 px a tile. Since 0.40.1 the middle disc grows for a long word on **Edit**, and Edit's list takes a column off while its tiles
do not fit, so a game writes no CSS for them.

- A tap on the key opens it and a tap on a place plays it; or a **hold on the key and a slide** onto a place and a let-go plays that one (a slide under 14 px is a tap; a
  let-go in the middle leaves the wheel open). A press beside the wheel or Escape closes it.
- On a keyboard **B** opens and closes it (not while a field has the keys, or when your `keyAllowed(e)` says no: B bound to an action, a dialog of your own) and **1 to
  8** play its places while it is open; the places show their numbers only where there is a mouse.
- **Edit** shows every emote of the list (it may hold more than eight; it scrolls): a tap puts one on the wheel in its first empty place or takes it off; a ninth says
  "Your wheel is full. Take one off first."; a tap on a place takes its emote off. The places are kept in this browser per game (`n133-emotes:<game>`); a browser
  that refuses storage keeps them for the page. Nanoterra's first wheel is the island's: Wave, Cheer, Clap, Dance, Laugh, Point, Sit, Spin.
- `emotes`: the list, Nanoterra ids (`"dance"`) and your own (`{ id, label, icon? }`, `icon` a square picture's address) in the order Edit shows them; default
  Nanoterra's eleven. `defaults`: your first wheel. `nanoterraEmotes: "off"` (the admin's switch) leaves Nanoterra's out and keeps yours; with nothing left
  there is no key. `keys: false` turns B and 1 to 8 off. `theme`: `"light"`, `"dark"` or `"device"` (the default: the page's `data-n133-theme`, which the admin
  panel sets too, else `prefers-color-scheme`). It returns `open()`, `close()`, `isOpen`, `slots` and `destroy()`.
- **Its words** (since 0.40.0): `words` takes any key of `EmotesWords` over the defaults (`EMOTES_WORDS`), and `words.names` names Nanoterra's emotes
  (`{ wave: "Winken" }`); your own emotes have your `label`. The wheel sizes its places from these words. A name longer than the largest place ends
  in "…": pick a short word.
- `layerIn: document.body` puts the open wheel and its dim page in that element, not beside the key. Use it when the key sits in a box of yours with its own
  `z-index` or `transform` (a HUD slot): inside such a box the wheel stays under whatever covers the box, a top bar for one. The key stays where it is; the wheel
  takes your `--n133-*` values from the key's holder each time it opens. Your own rules for the wheel must not need the holder around it then.
- `layerClass: "my-emotes"` (since 0.15.1) puts your class names on the element that holds the open wheel: with `layerIn` the wheel's own holder there,
  else the key's holder. Write your rules for the wheel under that class (`.my-emotes .n133e-wheel`), and they work with `layerIn` or without it.
- With the options store, the common **Less motion** (`reducedMotion`) on opens the wheel with no pop-in, as the device's `prefers-reduced-motion` does.
- `keyCap: true` shows the wheel's key as a key cap beside the word ("Emotes [G]"): the player's own `keys.emotes`, and it follows a change. Only with `keys` on;
  a touch screen with no keyboard shows no cap. The cap says the key as the options' Keys settings do (`keyLabel`: "↑", "Num 1", since 0.15.1).
  `keyLabel: (code) => words` gives your own words; an empty answer or a fault gives the kit's.
- `padHint` (since 0.30.0) shows the pad button that opens the wheel in your game on the key, in the key cap's place, while the pad is the last input:
  a button (`"Select"`), or a function that is asked again at each change of the options (`() => options.get("pad.emotes")` follows the player's own
  button). The wheel does not read the pad: your `listenPad` press calls `open()`.
- The places and Edit's tiles grow to the longest name. The measure reads each box's own padding and edges, so a tile with a 3 px edge of yours stays
  whole (since 0.15.1).
- Theme it with the `--n133-*` properties (and their `--n133-dark-*` twins; see "The colour tokens of the panels"), and `--n133-emotes-z` for its z-index (default 1000).
  The **Emotes key alone** has its own, so it can look like your other keys while the wheel stays as it is: `--n133e-key-edge` (the edge's width, 1px),
  `--n133e-key-edge-color` (`--n133-line`'s colour), `--n133e-key-radius` (999px), `--n133e-key-shadow` (none), `--n133e-key-font` (`--n133-font`) and
  `--n133e-key-weight` (650). Set them on the element that holds the key or a parent: they are inherited, so they win whichever stylesheet loads last (the wheel's
  stylesheet loads with `import()`, after yours), and you need no `#id` selectors.

The clips and the icons are nano133's own work, made in Blender for Nano Island, and are part of the package under its MIT licence.

**The admin's switch.** Settings > Game switches has **"Nanoterra emotes"** ("Allow Nanoterra emotes" before 0.21.0; `emotes` in the settings: `"on"`, the default, or `"off"`). Read it with
`loadGameSettings` and pass it to the wheel as `nanoterraEmotes`. When it is off, also do not call `playRemote` and do not send the player's emotes: the game shows no
Nanoterra emote. Your own emotes may still use the wheel.

**The player's options.** For the options menu (`/options`), `/emotes` exports three settings: `emotes.show` "Show the Emotes key" (Basic, on),
`emotes.others` "Show other players' emotes" (Advanced, on) and the wheel's key, `keys.emotes` "Emotes wheel" (Advanced, under Keys, B, a desktop only: what
`keyBinding("emotes", "Emotes wheel", "KeyB")` makes). `EMOTE_OPTIONS` holds all three with their whole keys, for `createOptions({ defs: [...yours, ...EMOTE_OPTIONS] })`
or `store.add(EMOTE_OPTIONS)`; `EMOTE_OPTION_DEFS` holds the two toggles with short keys, for `store.add(optionSection("emotes", EMOTE_OPTION_DEFS, "Emotes"))`, and
`EMOTE_KEY_OPTION` the key. Pass the store as `options` to `mountEmotes` (the key hides, live; B, or the player's own key, still opens the wheel) and to `playRemote`
(the others' emotes do not play). With no store, both toggles are on and the key is B. `/emotes` imports only the options module's types, none of its code.

**The message on the wire** is yours to carry: one small object, `{ emote: id }`. Nanoterra's island is one example, not a rule: its room server takes
`{ t: "react", k: "dance" }` from a player, checks the id against its own list and sends the others `{ t: "react", id: <player>, k: "dance" }`; an old server that
does not know an id drops it, and nothing breaks.

## The player's sign-in (`/player-signin`; since 0.9.0)

The PLAYER's sign-in for a game with a server, in one path: **a passkey** (Face ID, Touch ID or the device PIN: no app to install) and the
**wallet apps** (Berry Wallet, Nautilus). No password, no email and no payment, and **the server holds no key**: every way is a signature from a
key the player holds, and the server checks it with [`@nano133/signin`](../signin), an optional peer of this package:

```sh
npm install @nano133/nanoterra @nano133/signin
```

A player is a **Nano address**, whichever way they sign in. The shop (`/shop`) and the friends list key a player by it, so a look a player buys stays with
that address. The admin's sign-in is another thing (`/admin`): this path never makes an admin login.

### The passkey: the passkey purse

The passkey gives the page 32 secret bytes (its **PRF** extension), and those bytes become the seed of a Nano account in the browser: the player's
address. The browser signs a short text that names the game's host with that account, and the server checks the signature (`POST {base}/passkey`). The
server keeps no credential and checks no assertion: the proof is the signature, as for a wallet. The seed never leaves the page and is never stored.

- **The scheme is the game's own, and it is FROZEN.** A player's account (and so their looks) lies at the address these exact texts give:

  ```ts
  // FROZEN: never edit. A new scheme is a new versionByte with new texts.
  export const SCHEME = { input: "mygame.com player v1", salt: "mygame.com", info: "mygame.com player seed v1", versionByte: 1 };
  ```

  Write it once, in one file, and test it with **fixed vectors** that must never change (a PRF output, its seed, its address):

  ```ts
  import { schemeVector } from "@nano133/nanoterra/player-signin";
  assert.deepEqual(await schemeVector(SCHEME, "0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20"), { seed: "…", address: "nano_…" });
  ```

  Run it once to read the seed and the address, write them into the test, and never change them. The kit gives no default scheme on purpose.
- **A passkey belongs to one domain** (its relying party id: the page's host, or `rpId`). Moving the game to another domain gives every player another
  account. Choose the domain before the first player. So the sheet offers **no passkey on a preview address** (`*.workers.dev`, `previewHost`), where the game
  starter runs first: the wallet apps only, until the game has its own domain (`passkey: true` offers it there anyway). The admin says so when `mountAdmin`
  gets `playerPasskeys: true` (since 0.21.0 in Home's fold "Notes from your game" and in the Passkeys fold of Settings): "Your players' passkeys turn on when your game has its own domain."
- **It needs PRF** in the browser and in the passkey's provider. Where the browser says it has none, the passkey shows last ("Not on this browser"); where a
  passkey gives no PRF answer, the sheet says so in plain words and offers the wallet apps. As known in 2026-11, not tested here on each device (the sheet
  asks the browser, `getClientCapabilities`, and never guesses):
  Safari on iOS 18 and macOS 15 and later with iCloud Keychain, Chrome on Android with Google Password Manager, Chrome on a computer with Google Password
  Manager or iCloud Keychain (macOS 15), 1Password and recent Bitwarden: yes. Windows Hello and older systems: often no. Firefox: from 135, where the system's
  provider has it. A phone used through the computer's QR code (hybrid) gives its own PRF.
- **The spare key.** The player's looks belong to the passkey's address. A synced passkey (iCloud Keychain, Google Password Manager) survives a lost phone;
  a lost passkey with no sync loses the address and its looks (no XNO is in it: the payments go straight to the creator). So after a NEW passkey the sheet
  shows **"Keep a spare key"**: the seed, at the press only, and how to use it (import it as a seed in a Nano wallet such as Nautilus, then sign in with that
  wallet: the same address). It can be skipped, not missed, EXCEPT for a passkey with no copy (a security key, a passkey that stays on one PC; the
  copy mark of `@nano133/signin` 0.5.2, since 0.24.0): the step then says "This passkey has no copy", has no "Later", and shows "Continue" only with
  the code, and it also shows at such a passkey's first sign-in in a browser. `spareKey: false` turns it off (a game for small children, say). Signing in with the wallet that
  PAID does not bring the looks back: a look belongs to the address that was signed in when it was bought. Linking a wallet to a passkey account (one
  player, two ways in) is planned for a later version.

### The server

```ts
import { createPlayerSignin } from "@nano133/nanoterra/player-signin";
import { createD1PlayerSignin } from "@nano133/nanoterra/player-signin/d1";

const signin = createPlayerSignin({
  store: createD1PlayerSignin(env.DB),         // or createFirestorePlayerSignin(getFirestore()), or createMemoryPlayerSignin() for a test
  siteAddress: env.RECEIVE_ADDRESS,             // Nautilus only NAMES it in its request; no key, no payment
  // ways: ["berry", "nautilus"],                // the default (since 0.39.0); give the sheet the same list
  limit: (key, n, ms, now) => d1Limit(key, n, ms, now),   // your limiter (default: this copy's memory)
  visitor: (req) => visitorKey(req),            // a keyed hash of the IP address (default: the CF-Connecting-IP header)
  personCheck: (token, req) => turnstileOk(token, req),   // optional (Turnstile)
});
const answer = await signin.handle(request);    // null when the request is not a sign-in route
if (answer) return answer;
const player = await signin.player(request);    // the signed-in player's address, or null: the shop's and the friends' `player` hook
```

| Route (`base` "/api/signin") | Who calls it | What it does |
|---|---|---|
| `POST {base}/start` `{ way, turnstile? }` | the page | starts a wallet request: `{ way, id, link, walletLink?, code?, expiresAt }` and the starter cookie (30 minutes) |
| `GET`, `POST {base}/nano/:id` | Berry Wallet | reads the request; posts its signature (204 and no body when accepted, 401 and the words when refused) |
| `POST {base}/nautilus?id=` | Nautilus | its signature (always 200: Nautilus shows only a 200's words) |
| `POST {base}/check` `{ id, way }` | the page, every 2 s | `{ status }`: `waiting`, `expired`, `elsewhere` (another browser started it), `used`, or `signedin` with `address` and the session cookie |
| `POST {base}/passkey` `{ address, at, signature, turnstile? }` | the page | the passkey purse's signature: `{ status: "signedin", address }` and the session cookie |
| `POST /api/signout` | the page | ends this browser's session: `{ ok: true }` (since 0.34.0 it also drops the starter cookie) |

These are the game starter's own routes and answers, so its page works unchanged. The rules:

- The signed texts name the game's **host** (the request's, or `domain`: with `domain` set, a call to another host is refused, 403). A signature made for
  another site counts nowhere here.
- **Only the browser that started a wallet request is signed in by it** (its starter cookie), **once**: the delivery and its session are one step of the store.
- A passkey signature counts **once** (by the hash of its text) and only within 5 minutes either way of its time: a replay is 409, a stale one 400.
- The page's calls must come from the game's own page (Origin), 403 otherwise; the wallets' calls have no cookie and no Origin. Starts and passkey sign-ins:
  20 in 10 minutes per visitor (`limit`); checks 90 a minute; the wallets' calls 30 a minute per IP address. A store's fault is a plain 500 (`onError` hears it).
- **The session** is the starter's: the cookie `session` (`__Host-session` on https; HttpOnly, SameSite=Lax, 30 days). The store keeps only the SHA-256 of
  its token and `via`: `"wallet"`, `"passkey"` or `"nanoterra"`.
- `signin.session(request)` gives `{ address, createdAt, via }`; `signin.signIn(request, address, "nanoterra")` makes a session for the game's own code
  exchange and returns the Set-Cookie value; `signin.signOut(request)` likewise (its value clears the session only; the `POST` route drops the starter cookie too); `signin.forget(player)` is for **"Delete my data"** (every session, signed
  request and once-only row of the player); `signin.clean()` is for a cron.
- **`sharedPaths: true`** for a game whose own admin signs in on the same paths (the starter's `scope: "admin"`): the admin's calls, and a wallet's call for a
  request this store does not hold, answer null, and the game's admin code answers them. A game that uses the package's admin sign-in (`/admin-signin`, on its own
  route) does not need it.
- `ways` (default Berry Wallet and Nautilus), `passkey: false`, `base`, `signOutPath`, `cookies`, `sessionDays` change the rest.

**The stores** read and write only their three tables or collections, and only the player's rows:

- **D1:** add `@nano133/nanoterra/player-signin/d1.sql` to the migrations. Its `signin_requests` and `sessions` are the game starter's own tables (`CREATE
  TABLE IF NOT EXISTS`): on the starter it adds only `signin_once` and three indexes, and **every player stays signed in**. Rows of the scope `'admin'` are
  never read, delivered, ended or deleted. Other table names: `createD1PlayerSignin(db, { requests, sessions, once })`, and the same names in the SQL.
- **Firestore:** `createFirestorePlayerSignin(db, { requests, sessions, once })` (default `signin_requests`, `sessions`, `signin_once`). Each document
  carries `deleteAt`: set a TTL policy on it for each collection. Firestore's own single-field indexes are enough.
- **Your own database:** a `PlayerSigninStore` that passes `playerSigninStoreConformance` from `@nano133/nanoterra/player-signin/conformance`.
  Give each case its own test and an EMPTY store; `dump` gives every row that the store keeps (requests, sessions, once-only keys) as one text:

  ```ts
  import { playerSigninStoreConformance } from "@nano133/nanoterra/player-signin/conformance";
  for (const c of playerSigninStoreConformance(async () => ({ store: newEmptyStore(), dump: () => allRowsAsText() }))) it(c.name, c.run);
  ```

  The suite runs on the kit's own stores too. A game on D1 can run it on `createD1PlayerSignin(db)`, on a test database made from the game's own
  migrations, to prove that its migrations hold the kit's tables: empty `signin_requests`, `sessions` and `signin_once` before each case, and let
  `dump` read those three tables. The suite exports no time limit: the test runner's own is enough (the shop's `SHOP_CASE_TIMEOUT_MS` fits too).

### The sheet

```ts
import { mountPlayerSignin } from "@nano133/nanoterra/player-signin/panel";
import "@nano133/nanoterra/player-signin/style.css";
import { SCHEME } from "./scheme";                // the frozen scheme above

const signin = mountPlayerSignin(document.body, {
  name: "My Game",                               // the device shows it next to the passkey: "My Game · 1 Nov 2026"
  scheme: SCHEME,
  qr: (text) => qrSvg(text, "QR code"),          // a QR code for a wallet's link on a computer (no hook: the link as text); qrSvg is the shop panel's
  personCheck: (box) => turnstileToken(box),     // optional
  onSignedIn: (player) => refresh(),             // { address, via: "wallet" | "passkey" }
});
const player = await signin.open();              // the shop's "sign in first": the player, or null when the sheet closed
```

- **The title names the game** (since 0.41.3): "Sign in to My Game", from `name`. The first screen draws no line over the key: one stands there only while the page waits for the wallet. A game with its own `title` word keeps
  it until it gives `titleFor` too: `words: { title: "Entrar", titleFor: (name) => `Entrar en ${name}` }`. The option `title` still wins over both.
- **One key first** (since 0.34.0): "Sign in with Berry Wallet", then "QR code", "Other ways" and "Get Berry Wallet". The wallet's request is made when
  the sheet shows, so the key is the wallet's `berrypay:` link and one press opens the app; the page asks the server only after that press, or while the
  QR code shows. With a mouse (and a `qr` hook) the first screen is the QR code; since 0.35.0 a Mac has "Open on this Mac" under it too. The key's request is kept for 4 minutes over a close and an open, then
  replaced. A QR code that shows is never swapped: it ends after 5 minutes with "Try again". A game whose `ways` leave out Berry Wallet gets the older first screen: the passkey, then the wallet apps as tiles.
- **A reload during the wallet visit** (since 0.34.0): a phone can drop the page while the wallet app is in front. The page remembers the request that
  was opened and `mountPlayerSignin` finishes it when it is mounted: it calls `onSignedIn`, else it loads the page once more (the game's own reads are
  from before the sign-in). Mount the sheet when the page starts. While an opened request waits, the sheet offers that one again.
- **Other ways:** "Use a passkey" ("Face ID, Touch ID or your device PIN"), Nautilus and "Another wallet" (Berry's request as a `nano:`
  link). The passkey step has "Use my passkey" and
  "Make a passkey" (on a phone held sideways they share a row, so both show: since 0.39.0). "Use my passkey" is the main key in every browser (since 0.37.0), and a browser that remembers no passkey says that a new one starts
  a new account (`words.firstPasskey`). The device refuses a second passkey here ("This device has your
  passkey already. Use it."). A new passkey is used at once (its seed comes from a USE, never from the answer at create); a browser that allows one prompt
  per press shows one key, "Open my passkey".
- The faults, in plain words: no passkey used, no PRF, no passkeys in this browser, a password manager's answer in a form the kit does not read, another
  game's passkey, another passkey than the one just made, two answers for one passkey, the wrong host. None names a seed or a key; none says to delete a passkey.
- A wallet: on a touch screen one key that opens the app; with a mouse its QR code. The page asks every 2 s, at most 5 minutes. Since 0.26.0 a
  touch screen with the `qr` hook has a quiet key under the step, "Show a QR code" (the words `showQr`, `openHere` and `scanOther`): the wallet of a
  player at a tablet is often on their phone. It draws the same request's link, and "Open on this device" brings the key back.
- **The QR code** (since 0.17.1). `qrSvg` (from `@nano133/nanoterra/shop/panel`) holds every wallet's sign-in link: versions 1 to 40, level M up to
  213 bytes (every `nano:` link: the same code as before), level L above (up to 2,953 bytes). The links, measured with the package's handlers on a host of
  28 characters: Berry Wallet 129 bytes, Nautilus 540 (the admin's: 135 and 612); Nautilus's is a code of 81 to 85 modules. The sheet
  gives the code a size of about 336 px with crisp edges, each module a whole number of CSS pixels (the nearest, never wider than the sheet): Nautilus's
  player link is 356 px at 4 px a module, the admin's 372 px, which a phone's camera reads from a laptop's screen. Set `--n133-qr-size` to change it,
  or a rule of your own (the kit's has the weight of one class). A `qr` hook that throws (a text
  longer than its code holds) gets the sheet's own words, "Open this page on your phone to use <wallet>." (`openOnPhone`), never its message.
- **No passkey:** `passkey: false` leaves the passkey out, and the sheet shows the wallet apps only. `scheme` is not needed then (it is checked
  only while the passkey is offered). Say it in both places: with `passkey: false` in `createPlayerSignin` too, the server has no passkey route (`handle` gives null for `POST {base}/passkey`).
  ```ts
  const signin = mountPlayerSignin(document.body, { name: "My Game", passkey: false, qr: (text) => qrSvg(text, "QR code") });
  ```
- **What `mountPlayerSignin` gives:** `open()` (above; a second call while the sheet is open gets the same promise), `close()`, `isOpen` (read it in
  the game's own key handler: the sheet has no `onOpen` or `onClose` hook) and `destroy()` (removes the sheet and stops every wait).
- **The game's own keys.** The sheet is a `div`, not a `<dialog>`: a key pressed in it still reaches a listener on `window`. A game that listens
  there must not act while `signin.isOpen` (or the shop's sheet) is true. The first focus is on the Berry Wallet key, so Enter chooses it.
- `signInView(options)` is the same content for a game with a sheet of its own (`{ node, stop, reset, resume }`). Call `reset()` each time the sheet
  shows, `stop()` when it closes and `resume()` once when the page starts (it gives the player of a sign-in that a reload cut off, or null).
- The focus stays in the sheet (since 0.17.1): when a screen is drawn again (the request comes, the passkey check answers), the same choice gets the focus back; a
  focus on another control is never taken. A game's own focus keeper (Coin Bees' `holdFocus`) can go.
- Phone first (since 0.9.3 by default): every text 16 px or more, and every key, wallet tile, link, the back key and the close key 48 px or more each way
  ("Last used" sits in the flow, under a wallet's name or at the end of the passkey's row). The sheet comes from the bottom on a phone held upright, and is
  a card in the middle on a wide or sideways screen; Escape, the close key and the scrim close it; no browser dialog. Light and dark like the options panel (`data-n133-theme` on `<html>`, else the device), every colour a
  `--n133-*` variable with a `--n133-dark-*` twin; `--n133-signin-z` (default 1200) for its z-index. Since 0.17.1 the text on the passkey's row and the main
  keys is `--n133-on-gem-dark`, and the links and "Signed in as" are `--n133-gem-text` (see "The colour tokens of the panels").
- The page loads the purse's signing code (`@nano133/signin/purse`, 40 kB gzip) only when a passkey signs in. **A bundler still writes that file
  with `passkey: false`** (a `purse-*.js` of about 105 kB: the import is in the sheet's code), and the page never asks for it. On each build Vite
  (Rollup) can print "Use of direct `eval`" for `nanocurrency-web`, the purse's Nano library. That is a warning, not a failed build.
- The browser remembers, in `localStorage["n133.player-signin.v1:<rpId>"]`, the ids of its passkeys, which were made here and never opened, the last
  way, and the id and link of a wallet request that was opened and has no answer yet: no secret and no address of the player.

**Its words** (since 0.9.3). `words` on `mountPlayerSignin` and `signInView` changes any word of the sheet, for the game's own words or language: the keys
of `PlayerSigninWords` (the defaults are `PLAYER_SIGNIN_WORDS`), any of them, over the defaults. A text with a value in it is a function of that value, and
`faults` changes the words of any passkey fault (`faultWords(code, rpId, words)` gives them). The wallets' names stay. `refusal(text, status)` turns the
server's refusals (in English) into the game's words. A wallet request that does not start, because no answer came or only a proxy's error page, gives
`refusal` the status 0 and the one sentence `NO_ANSWER` (since 0.40.0).

**Another wallet** (since 0.40.0). The defaults build that step's sentences around "a wallet" or "your wallet", and many languages have no good form
for it. `words.anyWallet` gives each sentence whole: `waiting`, `open`, `openLink`, `openOnPhone`, `qrLabel`, `scanWith`, `scanOther` and `comeBack`;
a key left out keeps the built sentence. A game that sells no looks should replace `spareAlone` and `spareText`, which name looks.

The sign-in message that the wallet app shows stays in English: the wallet signs those exact words and the server checks them.

```ts
mountPlayerSignin(document.body, {
  name: "My Game",
  scheme: SCHEME,
  words: { otherWays: "More ways", waitingFor: (wallet) => `Waiting for ${wallet}…`, faults: { cancelled: { title: "Stopped", text: "No passkey was used." } } },
});
```

## The shop (`/shop`; since 0.9.0)

A shop that sells **looks** (and since 0.15.0 **plays**, see below) for Nano (XNO), the way the [game starter](https://github.com/nano133-com/nano-game-starter) sells them. A game
installs it instead of copying the starter's shop.

**The money model.** The money goes **straight from the player's wallet to the creator's address**. The server holds **no key** and sends
nothing: it only reads the Nano ledger to see that a payment came. Each order asks for a unique, clean amount (the price rounded up to
0.0001 XNO, one step more while another order holds that amount), and a payment counts only when it is a confirmed send of exactly that
amount to exactly that address, first seen after the order was made. (This is not `@nano133/checkout`'s address for each checkout: that
one puts a key on the server.)

| Path | What |
|---|---|
| `@nano133/nanoterra/shop` | the rules (amounts in raw text and BigInt, the reservation, the match, the price, the nodes, the address checksum), the routes (`createShopHandler`), the payment scan (`scanPayments`), a memory store, the CSP lists. No DOM, no database, no package. |
| `@nano133/nanoterra/shop/d1`, `/shop/d1.sql`, `/shop/d1-plays.sql` | the store on Cloudflare D1, on the starter's own tables (`createD1Shop`), the plays' migration, and `d1Limit`, `visitorKey` and `limitKey` |
| `@nano133/nanoterra/shop/firestore` | the store on Firestore (a small interface, no Firebase dependency): `createFirestoreShop` |
| `@nano133/nanoterra/shop/worker` | the shop for a Worker with D1, set up from the starter's settings: `createShop(env, { catalogue, player })` |
| `@nano133/nanoterra/shop/panel`, `/shop/style.css` | the Looks key, the looks sheet and the pay sheet (QR code, test stamp), in plain DOM: `mountShop` |
| `@nano133/nanoterra/shop/tryon.css` | the try-on stage's rules (since 0.18.0): only a game with `tryOn` imports it, after `/shop/style.css` |
| `@nano133/nanoterra/shop/viewer` | the looks sheet's try-on stage (Three.js), loaded by `mountShop`'s `tryOn` when the sheet opens (since 0.18.0) |
| `@nano133/nanoterra/shop/conformance` | the money rules as test cases, for a store a game writes itself |

### On a Worker with D1 (the starter's way)

```ts
import { createShop } from "@nano133/nanoterra/shop/worker";
import looks from "../../looks.json";

// In the Worker's fetch, after the game's own sign-in has read the PLAYER session:
const shop = createShop(env, { catalogue: looks, player: async () => session?.address ?? null });
const answer = await shop.handle(request);  // the orders' routes under /api/orders and the plays' routes under /api/plays; null for any other path
if (answer) return answer;

// The cron (wrangler.jsonc "triggers": { "crons": ["*/10 * * * *"] }): finds a payment of a player who closed the page.
async scheduled(_event, env, ctx) { ctx.waitUntil(createShop(env, opts).scan()); }
```

The Workers Free plan gives one Cloudflare account 5 cron triggers: on an account with more than 5 games, one small Worker holds one trigger and
starts this scan in every game (see "The clock").

**A game with no cron trigger at all** (`"crons": []` and no clock; since 0.33.0) finds a payment only while a pay screen is open: a player who
paid and closed the page waits for the next buyer. Give such a game one line in a route that every page load reaches (the starter's `GET /api/me`):

```ts
shop.touch(ctx);   // after the route's own work: a payment scan in the background (ctx.waitUntil); on another server: void shop.touch();
```

`touch` never throws and never slows the answer. One copy of the server starts at most one such scan in 30 seconds (`TOUCH_GAP_MS`; also when
the game makes a new shop for each request, as a Worker does), it asks no node when no order is held or in test mode, and the whole game still
starts one scan every 4 seconds at most. It is not a cron: a payment is found when anyone next opens the game. A payment that was sent in time and
is found inside the order's hold (the hour after it ended) still gives the look. A payment that nobody's page load finds in that time, 75 minutes
from the order's start, matches no order: the creator sends it back by hand (once the wallet received it, the admin's "Payment with no sale"
lists it, when the game gives the admin `unmatched` and it is among the address's newest 200 entries). A game that sells keeps a trigger or the clock when it can.

`shop.handle` answers `POST /api/orders`, `GET /api/orders/{id}`, `POST /api/orders/{id}/check`, and the three plays' routes (`GET /api/plays`,
`POST /api/plays/use`, `POST /api/plays/adult`). **It answers the plays' routes in a game with no plays too:** 401 "Sign in first." for a visitor, and
`{ plays: [] }` for a signed-in player's `GET /api/plays`. So a game's own route must not live under `/api/orders` or `/api/plays` (`base` and
`playsBase` move them), and a test that expects a 404 there fails.

`createShop` reads the starter's settings: `RECEIVE_ADDRESS` (the creator's address), `TEST_MODE`, `NODE_API_KEY` (a secret, optional),
`NANO_NODES` (optional), `TURNSTILE_SITE_KEY` and the secret `TURNSTILE_SECRET` (both, or no person check). `"none"`, `"skip"`, `"off"` and
`"-"` mean "not set". It also gives `shop.owned(player)` (for the game's `/api/me`), `shop.config()` (`{ testMode, turnstileSiteKey }`, for
the game's `/api/config`), `shop.status()` (the address, test mode, the bot check, the nodes and the warnings, for the admin's Home steps and Game
details), `shop.scan()` (the admin's "Check payments" in Sales: `createAdminHandler({ ..., check: (at) => shop.scan(at) })`) and
`shop.touch(ctx)` (since 0.33.0: the scan from a route of the game's own, for a game with no cron trigger).

On any other server, use the handler and a store:

```ts
import { createShopHandler } from "@nano133/nanoterra/shop";
import { createFirestoreShop } from "@nano133/nanoterra/shop/firestore";

const shop = createShopHandler({
  store: createFirestoreShop(getFirestore()),  // or createD1Shop(env.DB), or createMemoryShop() for a test
  catalogue: looks,                            // looks.json as it was read: checked with checkLooks (a bad file throws here)
  payee: process.env.RECEIVE_ADDRESS,          // the creator's address: payments go straight there
  testMode: process.env.TEST_MODE === "on",
  player: async (req) => signedInPlayerId(req),  // YOUR player's sign-in (never the admin's): an id, or null
  nodes: nodesFor({ NODE_API_KEY: process.env.NODE_API_KEY }),  // optional: the public nodes by default
  personCheck: async (token, req) => myTurnstileCheck(token, req), // optional
});
```

### The routes and the answers

The starter's paths and JSON, so the starter's page keeps working. `base` is `"/api/orders"`.

- `POST {base}` `{ lookId, turnstile? }`: a new order. 201 and the **pay view**; 200 and the same open order again (one waiting order per look).
  The browser sends a look's id and nothing else: **the server decides every price**.
- `POST {base}` `{ lookIds, turnstile? }` (since 0.31.0): ONE order for several looks (1 to 8, each for sale, named once and not owned). One amount,
  the sum of their prices, and one payment gives every one of them. Its pay view's `lookId` is the ids sorted and joined with "+"
  (`"blue-cap+red-coat"`: a look's id never has a "+"), and `lookIds` lists them; the stores keep that text where a look's id is (no migration), and
  `looksOf(order)` reads it. 409 "You already own one of these looks." when the player owns one.
- `GET {base}/{id}`: the pay view of the player's own order. Another player's order looks like no order at all (404).
- `POST {base}/{id}/check`: a payment scan first (at most one for the whole game every 4 s), then the pay view.
- The pay view: `{ id, lookId, usd, amount, status, createdAt, expiresAt, xno, test, prices }`, and **only outside test mode** `address` and
  `uri` (`nano:<address>?amount=<raw>`, every digit). `status` is `"open"`, `"paid"`, `"expired"` or `"paid_late"`.
- `owned` (since 0.33.0), only on the order's own view (the `GET` and the check): the looks of an open order that its player owns already, because
  another order of theirs gave them meanwhile. The view's `status` is then `"expired"` whatever the clock says, and the pay sheet takes every way to
  pay away and says "You own a look of this order already. Do not pay it." (`words.ownedAlready`); the game's `onOwned` hears those looks.
- Refusals are `{ error }` with the starter's words: 401 "Sign in first.", 403 (a POST from another page, or a failed person check), 400
  (no such look, a free look, a body that is not readable), 409 "You already own this look.", 429 (10 new orders in 10 minutes for one
  visitor; three waiting orders for one player), 503 (no believable price, or every amount of the price held), a plain 500 for a fault
  (`onError` hears it; the player sees nothing of it).
- **`onError`** hears every fault of a store or a node in the routes, and (since 0.33.0) a scan that failed, whoever asked for it (a pay screen's
  check, the cron's `shop.scan()`, the admin's "Check payments", `touch`), and three things that need the creator: an order refused because every
  amount of its price is held, a scan that did not read a list to its end (`full`, below), and an order paid for a look its player owned already.
  With no `onError` the message goes to `console.error` (since 0.33.0), so it is in the server's log. The kit's own messages hold no player's id,
  no address and no secret; a fault that a store, a node or the game's own hook throws is passed on with its own text.

### The money rules (every store keeps them: `shopStoreConformance` proves it)

- An order holds its amount from its start to **an hour after** it ends (15 minutes; a play's order too): **no two held orders ever hold the same amount**, even
  when they are made at the same instant. A late payment is then still recognised, and never counts for a newer order.
- Amounts are text and BigInt, never floats. Prices round **up** (the creator never gets less than the price). At most a tenth of the price
  more (and at most 100 amounts); then the player is asked to try again later (503; `onError` hears each refusal).
- A payment is ONE step: the order becomes `"paid"` and the look goes to **the order's player** (once), or `"paid_late"` (sent more than 2
  minutes after the order ended: no look; the creator sends it back by hand from their wallet: the server has no key). The hash is recorded:
  **one payment pays one order, once**, and a paid order is never paid twice. An order whose hold has ended can never be paid.
- The scan **fails closed**: when no node answers, nothing is credited and the next scan tries again.
- **What one scan reads** (since 0.33.0). The server never receives a payment (it has no key), so a payment waits on the address until the
  creator's wallet receives it, and a node lists the waiting payments in the order of their hashes, not newest first. The scan asks for 50
  entries, as before; when that read comes back full it reads on in pages, up to `WAITING_MAX` (1,000) waiting payments, and it reads the address's
  history back to the oldest held order's start, up to `HISTORY_MAX` (1,050) entries. Before 0.33.0 a new payment behind 50 waiting ones could
  stay unseen for good. The payments of the first reads are settled before any page is asked, and a page that no node
  answers ends the read: a later page never takes away what an earlier read found.
- **`full`: a list that one scan did not read to its end** (the scan's result; since 0.33.0), so a payment in it can be missed. `"waiting"`: 1,000
  or more payments wait, or the node gave no further page. `onError` hears it and the admin's "Check payments" says "Many payments wait in your
  wallet: receive them there, or a new payment can be missed." **The repair is the creator's: open the wallet and receive, before the list is
  long.** `"received"`: the address got 1,050 or more new entries since the oldest held order's start (a wallet that received very many payments
  at once; each receive is a new entry), or the node gave no further page. That state ends by itself when the held orders are newer than those
  entries, 77 minutes at most. No later scan reads further back: a payment below those entries matches no order, and the creator sends it back by
  hand. So the admin says "Your wallet received
  many payments lately, and one can be missed. If this stays, compare your wallet with Sales." `"both"`: the two. `onError` hears each list once in 10 minutes (in
  one copy of the server).
- **A second node** (since 0.33.0). A node that answers but is behind the network gives an old list with no error, so the next node was never
  asked. In the first 10 seconds of each minute (`SECOND_NODE_MS`), a scan that read both lists to their end and left an order unpaid reads them
  again with another node of the game's list first (another address: two nodes may have one name). A cron's run falls there, and so does a check
  of an open pay screen. With one node in the list there is no second read. So the list's other nodes are believed too, also when a
  `NODE_API_KEY` puts the game's own node first: list only nodes you trust (`NANO_NODES`).
- **One receive address for each game.** The match is the address, the exact amount and the time, and nothing else: the shop cannot tell which
  game a payment on a shared address is for. Two games (or a game and a preview of it that sells) on one address both read every payment, so one
  payment can count in both. An address that other people pay for other reasons fills the lists too. Make a new account in the creator's wallet
  for each game (the same seed; it costs nothing). To move a live game to its own address, change `RECEIVE_ADDRESS` while no order is held (the
  admin's Sales shows none "Waiting"; an hour after the last one ended): the scan reads only the address of now, so a payment sent to the old
  address after the change is never found. The admin's owner is `RECEIVE_ADDRESS`: after the change the owner signs in to /admin with the new
  address (and, for "Continue with Nanoterra", links the new address to their Nanoterra account first; a passkey linked for the old address
  stops opening /admin, and is linked again after a wallet sign-in with the new one).
- **A look is given once.** An order of looks that the player owns one of already is refused (409), and an open order ends for the player when
  another order of theirs gives one of its looks first (`owned` in the pay view, above). A payment of such an order all the same is recorded as
  paid, gives the looks the player did not own, and names the others in the scan's result (`settled[].twice`) and to `onError` ("send that part
  back"), with the payment's block. The admin's "Send back" does not list it: find the sale in Sales by that block, and send the price of that look
  back by hand.
- The price is the median of CoinGecko, Kraken and KuCoin (no keys), kept 5 minutes; the last good one for up to 6 hours when every feed
  fails; then nothing is sold. The pay sheet says "Powered by CoinGecko" (CoinGecko's terms).

### Test mode

**On until the owner's own address is set AND test mode is off.** With no payee, the example address
(`nano_1111…hifc8npp`), an address with a wrong checksum (`validAddress` checks it) or `testMode: true`, the pay view carries **no address
and no link**, and the pay sheet shows **"TEST MODE: DO NOT PAY"** where the QR code would be, with the wallet key off. The sheet decides it
from the order, never from a setting of the page. A payment to an address that nobody holds the key for is lost for good.

#### The paid state: in your tests only

Test mode has no way to show the paid state on a screen, on purpose: no "pretend pay" key, no switch and no page that pays a mock node. **Never
draw a pay screen that a person could pay** for a test address or a mock node, and never turn test mode off on your own computer to see "Paid".
To check what a payment does (a look owned, a round ready, the Play key), pay the order **in a test**, where no person sees a screen:

- **The memory store**, with no node at all: `await store.settle(order, { hash, payer, seenMs }, now)` marks an order paid, as the scan does
  (the kit's `test/shop-panel.test.ts` pays this way and then checks the panel's "1 round ready").
- **A mock Nano node** on 127.0.0.1, to test the whole path (the order, the scan, the check, the credit, the use). The kit's tests use
  `MockNode` (`test/shop-helpers.ts` in the kit's repository; the game starter has the same class in its `test/helpers.ts`): it answers
  `receivable`, `account_history` and `block_info` from a list of sends. The payee is an address made in the test from a random key that nobody
  holds (`testAccount().address` in the starter's `test/helpers.ts`, `testAddress()` in the kit's): nothing can be paid to it, and nothing is
  sent.

The game starter runs its tests with Vitest; this one goes in its `test/` folder as it is:

```ts
// test/paidRound.test.ts: a pretend payment, in a test only. No real node, no real money, no screen.
import { afterAll, beforeAll, expect, it } from "vitest";
import { SCAN_GAP_MS, createMemoryShop, createShopHandler } from "@nano133/nanoterra/shop";
import looks from "../looks.json" with { type: "json" };
import { MockNode, hash64, testAccount } from "./helpers";   // the starter's test helpers

const payee = testAccount().address;   // made from a random key: nobody holds it
const node = new MockNode();
beforeAll(() => node.start());
afterAll(() => node.stop());

it("a paid play order gives the player one round", async () => {
  let clock = Date.now();
  const shop = createShopHandler({
    store: createMemoryShop(),
    catalogue: looks,               // your looks.json
    plays: [{ id: "extra-round", name: "Extra round", priceUsd: 0.05, use: "round" }],
    legal: () => ({ adultsOnly: false, sellLives: false, refundDays: 14, refundWords: "Ask within {days} days.", lawsConfirmedAt: 1 }),
    payee,
    player: async (req) => req.headers.get("X-Test-Player"),
    nodes: [{ name: "mock", url: node.url }],
    rate: { feeds: [{ name: "Test feed", url: "https://feed.test/", read: (j) => j.usd }], fetch: async () => Response.json({ usd: 1 }) },
    now: () => clock,
  });
  const post = (path: string, body: unknown) =>
    shop.handle(new Request(`https://game.test${path}`, { method: "POST", headers: { Origin: "https://game.test", "X-Test-Player": "p1", "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  const order = await (await post("/api/orders", { playId: "extra-round" }))!.json();
  node.sends.push({ hash: hash64(), from: testAccount().address, to: payee, amount: order.amount, seenMs: clock + 1000, confirmed: true });
  clock += SCAN_GAP_MS + 1;                                   // the scan runs at most once a gap
  expect((await (await post(`/api/orders/${order.id}/check`, {}))!.json()).status).toBe("paid");
  expect(await shop.ready("p1")).toEqual([{ playId: "extra-round", ready: 1 }]);
  expect(await (await post("/api/plays/use", { playId: "extra-round", ref: "round-1" }))!.json()).toEqual({ used: true, again: false });
});
```

A test like this one may run with a payee and test mode off, because nothing in it is drawn for a person. The game's real pages keep
`TEST_MODE` on until the owner turns it off.

### The stores

- **D1** (`createD1Shop(env.DB)`): the starter's tables `orders`, `owned` and `meta` (the keys `rate`, `scan`; `salt` for `visitorKey`), column
  for column. `@nano133/nanoterra/shop/d1.sql` creates them with `IF NOT EXISTS` (and `hits` for `d1Limit`): a new game adds it to its
  migrations; **a game made from the starter needs no migration** (its `migrations/0001_init.sql` made them). The names can be changed
  (`{ tables: { orders, owned, meta } }`), but the admin's D1 store reads the starter's names. The rules are in the statements:
  `amount_lock` and `hash` are UNIQUE, a payment and its grant are one batch, the scan's claim is one upsert.
- **No code made from an IP address stays on an order** (since 0.39.0). The handler uses the code for its limit and writes none, and `tidy` takes an
  older order's off after a day, in every store here (a store of your own does the same: the conformance suite checks it). A game that did this in its
  own timed job can drop that step. The limits' counts are in `hits`, under salted hashes, and go with the game's clean-up of old windows.
- **Firestore** (`createFirestoreShop(db, { orders, owned, meta, amounts, hashes })`): `orders/{id}`, `owned/{player__lookId}` and `meta/rate`
  are what the admin's Firestore store reads; `shop_amounts/{amount}` holds each held amount and `shop_hashes/{hash}` each recorded payment, so a
  transaction can keep the two unique rules. The indexes Firestore makes by itself are enough.
- **Your own database:** write a `ShopStore` and run the rules on it (each case is short; give each its own test, with `SHOP_CASE_TIMEOUT_MS`):

```ts
import { shopStoreConformance, SHOP_CASE_TIMEOUT_MS } from "@nano133/nanoterra/shop/conformance";
for (const c of shopStoreConformance(async () => ({ store: newEmptyStore(), dump: () => allRowsAsText() }))) it(c.name, c.run, SHOP_CASE_TIMEOUT_MS);
// A game that sells no plays: shopStoreConformance(make, { plays: false }). The suite runs on the kit's own createD1Shop(db) too, on a test
// database made from the game's migrations (empty the store's tables before each case; dump reads them all).
```

**"Delete my data":** `store.forget(player, now)`. While an order of the player may still be paid (its amount is held) it deletes nothing and
answers `waitUntil` (try again then). Else the owned looks and the orders that were never paid go; a paid order stays as the creator's sales
record with the player (and its payer) replaced by `"deleted"`, and its payment's hash kept (so it never counts again); a **late** payment keeps
its payer, because the creator must send it back. (The plays' credits: see "Plays: charge for a round".)

### The panel

```ts
import { mountShop } from "@nano133/nanoterra/shop/panel";
import "@nano133/nanoterra/shop/style.css";

const shop = mountShop(document.getElementById("shop")!, {
  looks,                                        // looks.json: the list (the server still decides every price)
  owned: () => me.owned,                        // the look ids the player owns (your /api/me: shop.owned(player))
  signedIn: () => Boolean(me.address),
  signIn: () => mySignIn(),                     // YOUR sign-in sheet: true when a player is signed in after it. The shop draws no sign-in.
  worn: (look) => wornIn(look.wear ?? "outfit") === look.id,
  wear: (look) => wearIt(look),
  takeOff: (slot) => takeOffIt(slot),           // optional: each item tab starts with its plain choice
  onOwned: (lookId, look) => { me.owned.push(lookId); wearIt(look); },  // a paid order gave this look
  personCheck: (box) => turnstileToken(box),    // optional: Turnstile drawn in `box`
  slots: { shovel: { tab: "Shovels", plain: "Plain shovel" } },        // optional words for the tabs
});
// key: false draws no Looks key: open it from your own key with shop.open(), or shop.buy("mint-cap") from your own Buy.
```

- The looks sheet: a tab for each wear slot (the outfits first) when the game sells items, each look with its price before any step; Wear,
  Wearing, or Buy. `picture(look)` gives the game's own picture instead of the swatch. **For a test:** the sheet opens on the first tab (the
  outfits), so the looks of another slot ("Shirts", "Hats") are not in the page until the test clicks their tab (`.n133s-tab`); or the test
  calls `buy(lookId)`, which needs no tab.
- Buy in the kit's own list: the offer step first (since 0.16.0; `offer: false` leaves it out): the look large, its line and one key with the price.
  Nothing is ordered before that key. **A behaviour change in 0.16.0:** a game that moves from 0.15 gets one more press before each purchase in the
  kit's own Looks list; `offer: false` keeps the 0.15 flow. A game's own Buy (`buy(lookId)`) and a play never have it: the game's shelf showed the item.
- Then the game's sign-in (`signIn`) when nobody is signed in, the person check, and the pay sheet (see "The pay sheet" below): the item's picture
  and line, the amount with its copy key, "Open wallet", the QR code of the exact `nano:` link (drawn by the package as SVG: no QR library, no outside
  service), the address by hand, the time left (live only), and a check every 5 seconds for 2 minutes ("Check again" after). Paid: `onOwned`, then the
  success, which stays until its key. Paid late: no look, and the creator sends it back. Ended: a payment sent in time still counts.
- Phone first (since 0.9.3 by default): every text 16 px or more (the price-source line, the time left, "Enter by hand"'s address and labels too), and
  every key, tab, the Looks key, the close key, the fold "Enter by hand" and its copy keys 48 px or more each way. On a phone held upright the sheet
  rises from the bottom; on a wide screen it stands in the middle; on a phone held sideways the QR code (or the stamp) stands alone on the left and
  the wallet key stays in view. A game that wants smaller text sets it in its own stylesheet, after the kit's.
- Light and dark: `theme: "light" | "dark" | "device"` (the default: the page's `data-n133-theme`, else the device's setting). Every colour is a
  `--n133-*` variable with a `--n133-dark-*` twin (and `--n133-sun` for Buy, `--n133-warn` for the stamp). The QR code stays dark on white.
- **A shop that is a modal `<dialog>` of the game's own** (its own sheet around `open()`) closes it in its `signIn` hook before it opens the sign-in
  sheet, or the sign-in sheet stays hidden behind it. The game starter's `src/client/main.ts` does this.
- **Buy from a game's own `<dialog>`** (its own looks sheet calls `shop.buy(lookId)`): close the game's dialog first, and let it finish closing (its
  `close` event) before the kit's sheet opens, or the game's close handler takes the focus and the Escape key from the kit's sheet. Since 0.9.2 the
  kit does this itself: `buy(lookId)` starts on the next frame (Chromium fires a dialog's `close` event at the frame, after a `setTimeout(0)`; a
  hidden page has no frames and starts at once), so `dialog.close(); shop.buy(id)` is safe. `shop.isOpen` is false until that frame. `open()` still opens at once.
- **`buyMany(lookIds)`** (since 0.31.0): as `buy`, for several looks in one order ("Buy 3 items"): one amount, one payment, `onOwned` for each
  look. The sheet names it "3 items" (`words.items`, `words.paidMany`, `words.wearingMany`).
- **`onSessionEnd()`** (since 0.9.3): the server refused an order with 401 (the player's session ended, though `signedIn()` said yes). The
  game marks the player signed out. The sheet's "Sign in" key then calls `signIn()` without asking `signedIn()` first, so a stale "yes" cannot
  post the refused order again.
- **`onSignInCancel(lookId, look)`** (since 0.9.3): when the game's own Buy (`buy(lookId)`) asks for a sign-in and the player closes it without signing
  in, the kit opens nothing (it closes its sheet if it was open) and calls this hook: the game shows its own looks sheet again. A Buy in the kit's own
  list goes back to that list, as before, and does not call it.

  ```ts
  const shop = mountShop(el, { ...options, key: false, onSignInCancel: () => myLooksDialog.showModal() });
  myBuyKey.onclick = () => { myLooksDialog.close(); shop.buy(look.id); };
  ```

**Its words** (since 0.9.3). `words` on `mountShop` (and on `looksView` and `payPanel`) changes any word of the looks sheet and the pay sheet: the
titles, the lines, every key, the states (waiting, paid, paid late, ended), the refusals (`refusal(text, status)`: the server's words are English) and
the names for a screen reader. Give the keys of `ShopWords` you want, over the defaults (`SHOP_WORDS`); a text with a value in it is a function of
that value:

```ts
mountShop(el, { ...options, words: { sendExactly: "Pay exactly", buyTitle: (look) => `Get ${look}` } });
```

The defaults are short: the pay sheet shows at most 30 words of its own (TEST MODE and live) beside the kit's fixed lines (the trust line and the
price line), and no sentence has more than 10 (`test/panel-words.test.ts`). Three things are not the game's words: the stamp **"TEST MODE: DO NOT
PAY"**, **"Powered by CoinGecko"** while CoinGecko is one of the price feeds (its API terms; `priceLine` adds it when the game's `prices` leaves it
out), and the trust line **"Paid straight to the creator. No network fee."** (`TRUST_LINE`, since 0.16.0). Keep the meaning of the safety lines in any language: live, send the
**exact** amount, and the order ends at the timer; in test mode nothing can be paid and the wallet key is off; a late payment gives no look and
the creator sends it back.

**The two lines that a game cannot write, in the player's language** (since 0.40.0). `lang` on `mountShop` (and on `payPanel`) takes the page's
language (`"pt-BR"`, `"ja"`): the stamp and the trust line are then the kit's own translation (Spanish, Portuguese, Simplified Chinese, Japanese,
Russian). Any other language, Traditional Chinese included, keeps the English. `moneyLines(lang)` gives the two. Give `lang` with your `words`.

**Errors and long words** (since 0.40.0). An order that does not start, because no answer came or only a proxy's error page, gives `refusal` the
status 0 and the one sentence `NO_ANSWER`; a waiting payment that cannot be checked shows `noConnection`. A play's `use` is always `"round"`, `"level"`, `"life"` or `"continue"`: `playReady`, `playLine`, `playPaid`, `playLate` and `playSignIn`
get it, so switch on it and write each as a whole sentence. The copy key has a line of its own, the tabs and a long look name wrap, and a full-width
key wraps its words: a game needs no CSS of its own for a long language.

### The pay sheet (since 0.16.0)

Wes, 2026-11-14: design A ("Tidy") with the success of design B. The amount, the address, the QR code, the time, the price line, the test stamp and the
trust line are the kit's. A creator gives three hooks, the offer step's switch and CSS tokens, and nothing else:

```ts
const shop = mountShop(el, {
  ...options,
  // the item's picture at a size in CSS px (64 beside its line, 128 on the success, 240 on the offer); null: picture(look), else the kit's swatch
  preview: (item, size) => (item.kind === "look" ? myLookPicture(item.look, size) : myRoundPicture(item.play, size)),
  // the success's key: the sheet closes, then run() runs. Null: "Keep playing", which only closes
  next: (item) => (item.kind === "play" ? { label: "Play now", run: () => startRound(item.play.id) } : null),
  // the game's own moment as the success shows (a sound); calm: reduced motion (the device's, or the options' "Less motion")
  celebrate: (item, calm) => { if (!calm) mySounds.chime(); },
  offer: false,   // a game with its own shelf; the kit's own list has the offer step by default
});
```

- **The main way to pay goes by the device.** A phone or a tablet (a coarse pointer) cannot scan its own screen: "Open wallet" leads, and the QR code
  and the address wait in the fold "Pay from another device". A computer shows the QR code first, the address in "Enter by hand", and "Open wallet"
  as the second key. A phone on its side has two columns, so most orders fit one screen.
- **The amount** has its own copy key (48 by 48). **The time** is a thin bar and its digits; a screen reader reads "Time left 14:50" (`endsIn`).
  **The state** has a dot that pulses while the sheet waits.
- **The order ended** (the server's `expired` or `paid_late`, or the clock at the order's `expiresAt`): the wallet key, its link, the QR code and the
  copy key go, and they never come back for that order: when this device's clock ends it before the server does, a later "open" answer keeps the
  sheet ended (the checks go on, so a payment the server still takes shows as paid). A wallet opened after the end would only make a late payment.
  "Check again" stays: a payment sent in time still counts. A press starts no second chain of checks. A screen reader hears the ended words (the
  state is a polite live region).
- **Paid:** `onOwned` (or `onCredit`) runs first, then the success: the item large on its stage, a tick and a burst in the creator's three colours.
  The sheet stays open until the player presses its key (or closes the sheet). A look says "You are wearing it now." only when the game's
  `worn(look)` says yes after `onOwned`. A screen reader hears "Paid." and the focus goes to the success's title. A game whose `onOwned` closes the
  sheet (the 0.15 way) still works: it closes, and `celebrate` does not run.
- **The trust line** "Paid straight to the creator. No network fee." shows only while the sheet offers a way to pay, on a live order whose `nano:`
  link pays the order's own address (`trustShown`): the link pays the game's `RECEIVE_ADDRESS`, the creator's, with no key on the server and no hop
  between; Nano has no network fee. The amount is the price, rounded up to 0.0001 XNO, plus at most a tenth of that price (never more than
  0.0099 XNO) to make the amount unique, and that extra goes to the creator too; nothing is added for the network. Never in test mode, never on the
  offer step (no order yet), and never on "Time ran out", "Paid too late" or the success (no way to pay is offered there). Do not write "no account":
  a player signs in before a purchase.
- **Reduced motion** (the device's setting, or the options' "Less motion" through `reflectOptions(store, ["reducedMotion"])`): the dot, the bar, the
  pop and the burst stand still; the success is the same picture. **High contrast:** `prefers-contrast: more` darkens the soft words and the lines,
  and `forced-colors` gives every key, the sheet, the bar and the dot a system colour. The QR code stays dark on white.
- **The focus:** the `<dialog>` is modal (the page under it takes no focus); when it closes, the focus goes back to the element that had it before it
  opened, when that is still on the page and can take it.

**Its look, with no class name of the kit's** (each with a `--n133-dark-*` twin for the colours):

| Token | What | Default |
|---|---|---|
| `--n133-display` | the face of the title, the keys, the amount and the success | `--n133-font` |
| `--n133-edge` | the edge of a key, a border value | `2px solid` the line colour |
| `--n133-key-radius` | a key's corners | `999px` |
| `--n133-key-shadow` | the step under a key (a press sets it down) | none |
| `--n133-sheet-edge`, `--n133-sheet-shadow` | the sheet's edge and shadow | none, a soft shadow |
| `--n133-head`, `--n133-title-size` | the head's background (a line of `--n133-edge` under it), the title's size | none, `21px` |
| `--n133-scrim` | the dim behind the sheet (the options and the friends panels read it too) | `rgb(10 20 35 / 0.45)` |
| `--n133-stage` | the background behind the item on the success and the offer | light sky to mint |
| `--n133-time` | the time bar and the dot | `--n133-gem-dark` |
| `--n133-burst-1`, `-2`, `-3` | the success's burst | gold, gem, pink |

A game's display face with one weight (Lilita One) is never made bold by the browser (`font-synthesis: none`). A game's CSS that hides a part of the
pay sheet hides a part of a payment: do not.

**The pay sheet comes back** (since 0.36.0). A phone can drop the page while the wallet app is in front. While a pay sheet is open, the browser keeps the
order's id in `localStorage["n133.shop.v1:<base>"]` (`base`: the shop's routes, `/api/orders`): the id and the time, nothing else. When the next page
mounts the shop, it asks the server for that order and shows the sheet again: "paid" (and `onOwned` or `onCredit` hears it), or the ways to pay. The
entry goes when the player closes the pay sheet or has seen it paid, and it counts for 75 minutes. **Add it to your privacy page's list of what the browser keeps.** A game
that loads the shop's code late mounts it, with its stylesheet, when the page starts, or the sheet comes back only when the player opens the shop.

### The try-on stage (`/shop/viewer`; since 0.18.0)

Wes, 2026-11-16: "when I'm trying on an item before I buy it, there's a way to see my character model up close with that item ... It should be larger
and inspectable." With `tryOn`, the looks sheet shows a large stage of the player's character over the list (beside it on a wide screen). Each look's
picture and name become one **Try on** key. The stage frames the tried item whole, as large as the stage allows. The player turns it all the way
round, zooms, and opens **Up close**. The tray under the stage holds what is tried on, its price, **Take off** and **Buy**.

Turn it on (the kit's own character, no hook): the `tryOn` option, and the stage's stylesheet after the shop's:

```ts
import "@nano133/nanoterra/shop/style.css";
import "@nano133/nanoterra/shop/tryon.css";                       // the stage's rules: only a game with tryOn loads them
const shop = mountShop(el, {
  ...options,                                                    // looks, owned, signedIn, worn, wear, ...
  tryOn: () => import("@nano133/nanoterra/shop/viewer"),         // loaded when the sheet first opens; needs three (an optional peer)
});
```

Without `tryon.css` the sheet goes on with no stage (as without `tryOn`), loads no viewer, and the console says once:
`the try-on stage needs its stylesheet. Add this line after the shop's style.css: import "@nano133/nanoterra/shop/tryon.css";`.
Import it beside `style.css` in the page's own entry, not in the module that `tryOn` loads: the sheet looks for it before it loads the viewer
(a stylesheet that comes later is read at the next open).

With the game's own character, give a **body**: the same shape as `createLookPreview`'s body, and two optional parts (the framing, the idle
pose). `examples/own-character.ts` is a whole game file in this shape (its own toon character, a hat framed up close), and the package's tests
type-check it. The body's parts:

```ts
tryOn: async () => (await import("@nano133/nanoterra/shop/viewer")).tryOnViewer({
  body: () => ({
    object: avatar.group,                                         // a THREE.Object3D: feet at y = 0, facing +Z
    dress: (look) => avatar.wear(look),                           // ONE look, in its wear slot (a promise waits for a model)
    part: (look) => avatar.thingOf(look),                         // optional: the item's object (or a THREE.Box3); null: the whole character
    update: (dt) => avatar.animate(dt),                           // optional: the idle pose
    dispose: () => avatar.release(),
  }),
}),
```

- **One renderer while the sheet is open.** The viewer makes one small WebGL renderer in the stage when the sheet opens, and frees it (and the body)
  when the sheet closes. It never draws with the game's renderer: a DOM sheet over the game needs its own canvas.
- **The body is made for each stage.** `dress(look)` is called for the looks the player wears (the outfit first), then for the tried ones. A tried
  look that is taken off, with nothing worn in its slot, makes a new body. Keep `dress` to drawing: it never saves or sends a look.
- **The framing comes from the item's real box** on this character and the stage's real shape (no fixed numbers per slot). `part(look)` gives the
  item's object: the stage measures its vertices, skinned as drawn, hidden meshes too. A hat and a scarf read best with the head: add a hidden
  head-sized sphere to the object (the kit's character does this). A round item (a hat) is framed whole at every turn; another item (a pack, a tool)
  from the side the stage shows (a pack from the back). The item keeps 8% of the stage clear on each side. A tiny item gets the closest view.
- **The fallback.** With no `tryOn` the sheet is as on 0.17.1: the same DOM and the same `/shop/style.css` (no stage, no Three.js, no try-on CSS).
  With `tryOn` and no WebGL (or a viewer that does not load), the stage shows the look's still picture, large (`preview`, else `picture`, else the
  swatch). With `tryOn` and no `/shop/tryon.css`, the sheet has no stage, and the console names the line to add.
- **What loads.** A game without `tryOn` loads the 0.17.1 `/shop/style.css` and no try-on CSS; its `/shop/panel` grows 0.8 kB gzip (0.7 kB brotli:
  the try-on's hook). The sheet's try-on part (2.2 kB gzip), the viewer (7.0 kB), `/shop/tryon.css` (1.5 kB) and the kit's character for the viewer
  (20.5 kB, shared with `/character` in a game that has it) load only with `tryOn`.
- **A game's own viewer** (another engine) passes the same contract: `tryOn: async () => ({ mount: (box, ctx) => myStage(box, ctx) })`.

**A game with its own looks sheet.** The supported way is the kit's sheet: `mountShop` with `tryOn` (and `picture`, `slots`, `takeOff`, `worn`
and `wear` for the game's own wear slots). The kit tests the stage only there. A game that keeps its own sheet (it calls `buy(lookId)`) can mount
the viewer in it, and then it does all of this itself (`examples/own-sheet.ts` is a complete one that the package's typecheck covers):

1. Load both stylesheets: `/shop/style.css` and `/shop/tryon.css`.
2. Put the stage's box in an element with the class `n133-shop`: `<div class="n133-shop"><div class="n133s-tryon-stage"></div></div>`. Without the
   class the stage's keys have no style (38x31 px, under the canvas). The box gets its height from `tryon.css` (220 to 380 px); a box in a
   layout of the game's own needs a width and a height of its own.
3. Mount it when the sheet opens: `const stage = await (await import("@nano133/nanoterra/shop/viewer")).tryOnViewer({ body }).mount(box, context)`.
   `context` is `{ calm, onTap, words, failed }` (`TryOnContext`): `calm()` says "less motion" now, `onTap()` is a tap on the stage, `words` names
   the 4 keys, `failed(look)` (optional) is a look that did not draw. `mount` throws with no WebGL: show the look's still picture instead.
4. Keep what is tried on: one look a wear slot, in the order tried. Call `stage.show({ worn, tried, focus })` on each change, and
   `stage.dispose()` when the sheet closes (that frees the WebGL renderer).
5. Draw the rest: the tray (each tried look, its price, Take off and Buy; Buy is the game's `buy(lookId)`), the stage's name for a screen reader,
   Up close if the game wants it, Escape (Up close first, then the sheet), and the focus (never on the page while the sheet is open).
6. Never wear, save or send a tried look.
7. For a pad (since 0.29.0): `sheetOpened({ root: sheet, back })` from `/input` after the sheet shows, with the game's own Escape as `back`, and its
   close when the sheet closes. The pad then moves through the sheet, and the game hears nothing behind it (see "A game controller").

The controls (the stage is a focusable group named "Your character, wearing Classic, trying on Mint Cap"):

| Action | Touch | Mouse | Keyboard (the stage focused) |
|---|---|---|---|
| Turn | drag sideways | drag | Left and Right (Shift: a bigger step) |
| Zoom | pinch; the + and - keys | the wheel (beside the list), a trackpad's pinch; the keys | + and - |
| Move up or down (zoomed in) | drag up or down (Up close, or beside the list) | drag up or down | Up and Down |
| The whole character | the person key | the person key | Home or 0 |
| Turn to the back | the turn key | the turn key | the turn key |
| Up close | the Up close key, or a tap on the stage | the key, or a click | Enter or Space on the stage, or the key |
| Leave Up close | Back to the list | Back to the list | Escape (the next Escape closes the sheet) |

- On a phone held upright the stage stays at the top of the list; a vertical swipe on it scrolls the list. Up close gives it the whole screen.
- The idle turn runs only until the player touches the stage, and never with reduced motion (the device's, or the options' "Less motion"); with
  reduced motion every change of view is a cut.
- The focus stays in the sheet: a key at a limit says so with `aria-disabled` and keeps the focus; Take off moves the focus to the stage; Escape in
  Up close gives the focus back to the key (or the stage) that opened it. A game's walk keys never act behind the sheet.
- Every key is 44 px or more; the colours are the `--n133-*` tokens (`--n133-stage` behind the character), dark and light.
- Every word is the game's through `words`: `tryOn`, `tryOnLook`, `tryingOn`, `upClose`, `backToList`, `takeOff`, `stageLabel`, `stageHint`,
  `trayLine`, `trayPrice`, `zoomIn`, `zoomOut`, `whole`, `turnAround`, `notShown`.
- **Money is untouched.** A tried look is never worn (`wear` is not called), never saved and never sent: no request leaves the page for a try-on.
  The tray's Buy is the sheet's own Buy (the same order, the pay sheet), with no offer step (the stage showed the look).
- A demo with a character of boxes and spheres (a hat, a scarf, a pack): `node test/tryon-demo/serve.mjs 18911`, then `http://127.0.0.1:18911/`
  (`?body=kit` for the kit's character, `?theme=dark`). `test/tryon-demo/check.mjs` checks it in Chrome.
- **Not an API:** the stage's `data-view`, `data-whole`, `data-focus`, `data-ready` and `data-keys` attributes and its `n133Stage()` method are a
  probe for the kit's own checks. They can change or go in any version: never read them in a game.

### The page's Content Security Policy

The shop needs no other origin, except Turnstile when the game turns it on. Merge its lists into the game's own policy; never replace the game's:

```ts
import { SHOP_CSP, mergeCsp } from "@nano133/nanoterra/shop";
const CONTENT_SECURITY_POLICY = mergeCsp(MY_POLICY, SHOP_CSP);  // adds Turnstile to script-src and frame-src; keeps every source of yours
```

### Moving the game starter onto the package

The tables, the routes and the answers are the starter's, so the switch keeps **every order, owned look, price, scan time and limit
counter** as they are, and the page needs no change for the server part.

1. `npm install @nano133/nanoterra@<this release>`. No migration: the starter's `0001_init.sql` already made `orders`, `owned`, `meta` and
   `hits` (the shop's only tables; 0002 to 0007 hold sign-in, Nanoterra, admin and friends tables).
2. `src/worker/index.ts`: after `const session = await sessionOf(db, req, now)`, make the shop and let it answer (it replaces `createOrder`, the
   two order routes and `payView`): `const shop = createShop(env, { catalogue: looks, player: async () => session?.address ?? null, now: () => now });`
   then `const answer = await shop.handle(req); if (answer) return answer;`. In `/api/me`, `owned` is `await shop.owned(session.address)`. In
   `/api/config`, `testMode` and `turnstileSiteKey` can come from `shop.config()` (the same rules). In `scheduled`, `shop.scan(now)` replaces `sweep`.
   Keep the router's own per-visitor memory limits, its `sameOrigin` check and `secure()` as they are.
3. `src/worker/admin.ts`: `check: (at) => shop.scan(at)` and `nodes: nodesFor(env).map((n) => n.name)` (`nodesFor` from `@nano133/nanoterra/shop`).
4. Delete `src/worker/{orders,match,sweep,price,nodes}.ts` and their tests (`orders`, `sweep`, `price`, `nodes`, `amount`): the package carries
   them and their tests. `turnstile.ts` and `ratelimit.ts` stay while the sign-in uses them (or use `turnstileCheck`, `d1Limit` and `visitorKey`
   from the package: the same rows). `src/shared/amount.ts` goes when nothing else imports it.
5. The page: `mountShop` with `key: false` (the starter's own Looks keys call `shop.open()`), `signIn` opening the starter's sign-in sheet,
   `onOwned` reading `/api/me` again and wearing an outfit, `personCheck` with the starter's Turnstile. Delete `src/client/ui/{looks,pay}.ts`
   and the looks and pay rules of `style.css`; set the `--n133-*` variables from the starter's `:root`. `ui/qr.ts` (and `qrcode-generator`)
   stays while the sign-in sheet draws its QR code (or use `qrSvg` from `@nano133/nanoterra/shop/panel`).
6. Keep the starter's route tests (`admin.test.ts` "test mode" and "never shows one player's order to another"): they pass unchanged.

### Plays: charge for a round (since 0.15.0)

A **play** is one thing a player buys and uses **once**: a round, a level, a life or a continue. A player never owns a play. A paid order of a
play gives the player ONE **credit**, and the game's round start uses it. A play goes through the same path as a look: the same orders, the
same amount reservation, the same payment scan and the same test mode. Only the grant differs.

**The rule is pay to play only.** A play buys one use of the game and nothing else. Read "Pay to play: the rules" below before you sell one.

#### `plays.json`

A file beside `looks.json`, checked with `checkPlays` (from `@nano133/nanoterra/looks`, and `/shop`). No DOM, no network.

```json
[
  { "id": "extra-round", "name": "Extra round", "priceUsd": 0.05, "use": "round" },
  { "id": "level-2", "name": "Level 2", "priceUsd": 0.1, "use": "level", "useWithinDays": 7 }
]
```

| Field | Rule |
|---|---|
| `id` | 1 to 40 lowercase letters, digits or dashes. Never the id of a look (plays and looks share one id space: an order keeps either id). Never change it after a sale. |
| `name` | what the player reads, 1 to 40 characters |
| `priceUsd` | above 0, at most 1000, at most 4 decimals (the looks' rule). A free play is not a play. |
| `use` | one of `"round"`, `"level"`, `"life"`, `"continue"` (`PLAY_USES`, a closed list). The shop sells a `"life"` or a `"continue"` only while the admin's "Sell lives and continues" (Settings > Paid rounds) is on. |
| `useWithinDays` | optional: how long a credit waits for its use, a whole number from 1 to 365. Default 30 (`PLAY_WAIT_DAYS`). |

`checkPlays` is stricter than `checkLooks`. **A field it does not know is a mistake**, never dropped. The fields of a prize, a draw or a reward
(`prize`, `reward`, `odds`, `chance`, `random`, `tickets`, `tokens`, `cash`, `bonus`, in any case or form) are refused with the words "a play buys
one use of the game, nothing else". `playProblems(raw, looks)` gives every mistake; `checkPlays(raw, looks)` throws with the first. An empty list
is good: the game sells no play.

**The listing file.** `paidRoundsOn(plays)` is `true` when the game's plays hold at least one play. Put it in your listing file beside free play:

```ts
import { checkPlays, paidRoundsOn } from "@nano133/nanoterra/looks";
const plays = checkPlays(rawPlaysJson, looks);
const listing = { nanoGame: 1, /* name, line, play, art, creator, ... */ signin: settings.signin, freePlay: freePlayOn(settings), paidRounds: paidRoundsOn(plays) };
```

A listing file without `paidRounds` says that the game sells no paid rounds. Nanoterra's listing reads the word: that part is Nanoterra's, not the
kit's. Like the other words, a change of a listed game's file waits for Nanoterra's review.

#### The server: plays.json, Paid rounds and the admin

```ts
import { createShop } from "@nano133/nanoterra/shop/worker";
import { createAdminHandler, loadLegal } from "@nano133/nanoterra/admin";
import { createD1Store } from "@nano133/nanoterra/admin/d1";
import looks from "../../looks.json";
import plays from "../../plays.json";

const adminStore = createD1Store(env.DB, { plays: true });   // the admin reads the play orders and the credits (needs d1-plays.sql)
const shop = createShop(env, {
  catalogue: looks,
  plays,                                                     // checked with checkPlays: a bad file throws here, before any sale
  legal: () => loadLegal(adminStore),                        // the creator's Paid rounds rules, read at each order of a play
  player: async () => session?.address ?? null,
});
const admin = createAdminHandler({
  store: adminStore, defaults, owner, session,               // as in "The admin"
  plays,                                                     // names the play orders and lists every play
  check: (at) => shop.scan(at),
  unmatched: shop.unmatched,                                 // optional: Sales > "Payment with no sale"
});
```

On another server, give `createShopHandler` the same `plays` and `legal`. Without `legal` (or when it fails: `onError` hears it) the shop uses
the careful defaults, `DEFAULT_LEGAL`: 18 and up, no life or continue, and no owner's confirmation, so **no play order outside test mode**.
`legal` is never read for a look.

#### The routes and the answers

`playsBase` is `"/api/plays"` (an option of the handler and the panel). Every route needs the PLAYER's sign-in (401 without it, never the
admin's login), and every POST must come from the game's own page.

| Route | Answer |
|---|---|
| `POST {base}` `{ playId, turnstile? }` | a new order of a play (exactly one of `lookId` and `playId`): 201 and the pay view, with `kind: "play"`, `playId` and `refund: { days, text }` (the creator's words with the days filled in); 200 and the same open order again. Test mode: still no `address` and no `uri`. |
| `GET {playsBase}` | `{ plays: [{ playId, ready, forSale }] }`: the signed-in player's own ready credits of every play, and whether an order of it can be made now |
| `POST {playsBase}/use` `{ playId, ref }` | the round's start uses one credit: 200 `{ used: true, again: false }`; 200 `{ used: true, again: true }` for a ref this player used before; 402 "No round is ready. Buy one first."; 409 the ref used another play; 400 no such play, or a bad ref (1 to 64 letters, digits, `:`, `_` or `-`); 429 after 60 uses a minute for one player |
| `POST {playsBase}/adult` `{ adult: true }` | the player says "I am 18 or older": 200 `{ adult: true }`, kept for the player until "Delete my data"; 429 after 10 in 10 minutes |

The refusals of a play's order, before anything is counted or written (no order, no held amount, no limit used):

- 403 `{ reason: "owner" }`: outside test mode, the owner has not confirmed "You are responsible for the laws where you sell." yet.
- 403 `{ reason: "not_for_sale" }`: a life or a continue while "Sell lives and continues" is off. Credits paid before stay usable.
- 403 `{ needs: "age" }`: "18+ only" is on and the player has not said yes. The panel then shows the "18 or older" step.
- 409: the player has 5 ready credits of the play, or ready credits and open orders of it that make 5 (`MAX_READY_PER_PLAY`). This keeps the
  money that waits in credits small. The check is not one step: orders made at the same instant can pass it together.
- The other refusals are a look's (400, 429, 503).

**The answer of a use carries only `used` and `again`**: nothing about the round (no number, no level, no bonus). The kit never tells the game
to change a rule.

#### The round's start uses the credit

**A credit is used at the START of a round, never at the buy.** A round that could not start costs nothing. Make a new `ref` (the round's own id)
for each round, and start the round only after the answer says `used`.

- **A ref answers `"again"` for good**, also days later and after the credit's end. The same ref never uses a second credit, also when many calls
  with it come at once. So a game server that starts its own rounds keeps its own map of ref to round, and starts the round of a ref only once.
- A game whose server starts its rounds calls the handler from its own round route: `shop.use(player, playId, ref)` gives `{ used: true, again }`
  or `{ used: false, why }` (`"none"`, `"other-play"`, `"no-play"`, `"bad-ref"`). `shop.ready(player)` gives `[{ playId, ready }]` for every play,
  and `shop.refusal(player, playId)` says why an order would be refused now (or null).
- **A paid round must not pause**: its deadline must not move. Keep `releaseWhenLost` and leave `pauseWhenLeft` out (see "Leaving the page").
- **The kit guards the money, not the round.** A round that runs in the browser can be cheated: a player who changes the page can play without a
  credit. A round that must be trusted (a board score, a reward) needs a server that replays it, as nano133.com's arcade does.

#### The money rules of a play (every store keeps them: `shopStoreConformance` proves it)

- A `"paid"` play order gives **one credit**, keyed by the order, in the SAME step as the payment. A second settle writes nothing. The credit
  belongs to **the order's player**, whoever paid. A `"paid_late"` order gives no credit, as a late look gives no look.
- Looks and plays share the reservation: a look's order and a play's order never hold one amount.
- **A play's order holds its amount 15 minutes, then 60 minutes more**, as a look's does (`PLAY_LATE_HOLD_MS`, equal to `LATE_HOLD_MS`). A payment
  in that hour is "paid late" (no credit; it is in Sales > "Send back"). A payment later than that is not this order's: a newer order of the same
  amount may take it, or it shows in "Payment with no sale" (below).
- A use takes the player's oldest ready credit of the play, **exactly once**, in ONE step. Twenty uses with twenty refs and three credits use
  exactly three.
- **Each credit keeps its own end**, fixed when it is paid: the time the payment is recorded plus the play's `useWithinDays` when the order was made. A later
  change of `plays.json` never moves the end of a credit already paid. An unused credit past its end cannot be used, and the admin lists it.
- A credit of a play that left `plays.json` cannot be used either: the admin lists it to send back ("No longer sold").
- **WARNING: a very small price has few free amounts.** The kit has no minimum price, but a price can ask for only a tenth more than itself, in
  steps of 0.0001 XNO (at most 100 amounts). At $1 a XNO, a 1¢ play has 11 amounts and a 5¢ play 51. A paid order frees its amount at once, but
  an order nobody pays holds its amount **75 minutes** (15, then the late hour). So at 1¢, 11 players who open the pay sheet and leave it make the
  price busy for 75 minutes. When every amount of a price is held, the next player gets 503 "Many players are paying this price right now. Try
  again later." (before 0.33.0 it said "in a minute", which was not true), and `onError` hears "order refused: every amount of 0.01 dollars is
  held". **A price under about 5¢ can be busy.** Test it with your expected number of players, and count the ones who leave the sheet.

#### The stores

- **D1:** add `@nano133/nanoterra/shop/d1-plays.sql` as the game's next migration (for example `migrations/0012_plays.sql`), after the shop's
  tables. **Apply it BEFORE you deploy the Worker that sells plays** (`wrangler d1 migrations apply`, which runs each file once: its `ALTER TABLE`
  has no `IF NOT EXISTS`). It adds the orders' `kind`, `use_days` and `forgot_unused`, and the tables `credits` and `play_adults`. Every order made
  before reads as a look. `createD1Shop` reads the schema (the orders' `kind` column) to know that the migration is there, never `plays.json`:
  without it the store sells looks only, and a play order throws before it is written. `createShop` passes `plays: true` when `plays.json` has a
  play. The admin's D1 store needs `createD1Store(db, { plays: true })` to read the plays. A game that sells only looks needs none of it.
- **Firestore:** no migration. `credits/{orderId}` (one credit per paid play order), `shop_uses/{player|ref}` (one ref of a player uses one
  credit) and `play_adults/{player}` (the "18 or older" yes). The names can be changed: `createFirestoreShop(db, { credits, uses, adults })`, and
  `createFirestoreStore(db, { credits })` for the admin. The indexes Firestore makes by itself are enough.
- **Your own database:** the `ShopStore` adds `credits(player, now)`, `useCredit(player, playId, ref, now)`, `adult(player)` and
  `keepAdult(player, now)`. `shopStoreConformance(make)` runs the plays' cases too; `shopStoreConformance(make, { plays: false })` leaves them out
  for a store that sells looks only.

#### The panel

```ts
const shop = mountShop(el, {
  ...options,                                    // as for the looks
  plays,                                         // plays.json (the server still decides every price)
  onCredit: (playId, play) => showReady(play),   // a paid order gave one credit
});
hud.append(shop.playKey("extra-round", (playId) => startPaidRound(playId))!);
await shop.ready();                              // the credits and what is for sale, once a player is signed in

async function startPaidRound(playId: string) {
  const ref = crypto.randomUUID();               // the round's own id: a new one for each round
  const res = await fetch("/api/plays/use", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ playId, ref }) });
  if (res.ok) startRound(ref);                   // { used: true, again }: start the round of this ref once
  await shop.ready();                            // the key reads the credits again
}
```

- `playKey(playId, start)`: a Play key for the game to place. "Play for 5¢" while no credit is ready (a press buys one); "1 round ready" while
  one is (a press calls your `start`). It hides while the play is not for sale and none is ready. 48 px high, 16 px text. Null for an id that
  is not a play. A press with no round ready reads `GET {playsBase}` again before it buys, and the page's return to view (`visibilitychange`)
  reads it too: a credit paid meanwhile (the scan's cron, another tab) starts the round, never a second order.
- `buyPlay(playId)`: the same pay sheet as a look's, on the next frame: the price before any step, the exact amount, the QR code, "TEST MODE: DO
  NOT PAY" with the wallet key off. Its line says "1 round. Used once." **The creator's refund words stand before any step**, above the QR code,
  the address and the wallet key. Paid: "Paid. Your round is ready." and `onCredit`. A refusal shows the server's words, and Back closes the sheet.
- **The "18 or older" step.** When the order answers `needs: "age"`, the sheet shows "Paid rounds are for players 18 and up." with "I am 18 or
  older" and "Not now". Yes posts `{playsBase}/adult` and orders again; Not now closes the sheet and orders nothing. The server keeps the yes, so a
  player sees the step once.
- `ready()`: `GET {playsBase}`, and the Play keys drawn again. Call it after a round used a credit.
- The words (`SHOP_WORDS`): `playFor`, `playReady`, `playTitle`, `playLine`, `playPaid`, `playLate`, `playSignIn`, `ageLine`, `ageYes`, `ageNo`;
  `playPrice` and `useWord` make the price and the use word. A play's sheets keep at most 30 of the kit's words (the creator's refund words are
  counted apart) and no sentence over 10 (`test/panel-words.test.ts`).

#### Paid rounds (the admin's Settings tab; the Legal card before 0.21.0)

The creator decides the rules of paid rounds in /admin, in the fold **Paid rounds** of Settings > Set once, after Game switches (no sixth tab). The fold
shows only for a game with plays: `mountAdmin({ plays })` has one, or the store has a play's orders (a play that left `plays.json`). A game that sells no
play sees no Paid rounds (since 0.15.1). A switch saves at once and the refund rule with **Save** (the admin's `POST /api/admin/game`, the same press
as the Game switches'), and the shop reads the rules at each order of a play. The fold closes to a tag: "Confirmed Nov 20" or "Not confirmed".

| Setting | Default | What the kit does |
|---|---|---|
| 18+ only (`adultsOnly`; "Paid rounds for 18 and up only" before 0.21.0) | **On** | before a player's first paid play: the "I am 18 or older" step, kept for the player |
| Sell lives and continues (`sellLives`; "Sell an extra life or a continue" before 0.21.0) | **Off** | an order of a play whose use is `"life"` or `"continue"` is refused (403 `not_for_sale`); credits already paid stay usable |
| Refund days and Refund words (`refundDays`, `refundWords`) | 14 days, "Not used? Ask for your money back within {days} days. Write to the game's owner." | the pay sheet of a play shows the words before any step (`{days}` stands for the days; 0 to 365 days; 1 to 280 characters of plain text on one line, never `<` or `>`); "Players read:" shows them as a player will |
| The owner's confirmation (`confirmLaws: true`) | none | "You are responsible for the laws where you sell." **I confirm** asks first ("Confirm it once?", with "Not now" first), and Home's step 7 and the To do have the same key. Pressed once; the store keeps the time of the first press. **Until then a live game sells no plays** (403 `owner`); test mode is not affected, and looks are never affected. |

The fold also says what the kit holds fixed, with no switch: no cash prize, no prize of value, nothing random is bought, no round is converted or
moved. A setting that allowed them would make the kit a tool for gambling games. The store keeps the five settings of Paid rounds beside the five
Game switches (`SETTING_KEYS`); `loadLegal(store)` reads them alone, and a fault gives the defaults. The long words stay in `LEGAL_WORDS` (from
`/admin`); the fold's short words are `ROUNDS_WORDS` (from `/admin/panel`).

#### The admin: Rounds, Send back, Payment with no sale

`mountAdmin(el, { ...options, plays })` with the same `plays.json`:

- **Looks:** the Rounds stand under the look tiles (since 0.21.0 also with an empty `plays.json`: the game sees "Your game sells no rounds." and "Add a round").
  Each round shows its name and price, "6 sold · 2 ready" and its wait when it is not the default; "Change" opens its sheet in the same draft as the looks, and the Draft bar
  gives "Copy plays.json" and a message for an AI to copy. The draft offers a life or a continue as a use only while "Sell lives and continues" is
  on; a play that has one keeps it, with a note that it is not sold while the switch is off. **The admin never writes a play or a price**: a change
  of plays is a change of your repository.
- **Sales:** a play's sale shows its name and, in its fold, the rounds still ready (Round: "1 ready"). **Players:** each player's ready rounds, and the
  filter "Round ready".
- **Sales, "Send back"** (Overview's "To send back" before 0.21.0): every payment to send back by hand, with its payer, its exact amount and why: a
  late payment ("Paid late"), a credit not used in time ("Not used in time"), a credit of a play no longer sold ("No longer sold"), and the unused
  credit of a player who used "Delete my data" ("Player deleted their data"). After the send, the owner presses "I sent it" (see ""I sent it": the
  payments sent back"); the chain's mark may do it for them. Home's To do counts only those still to send back.
- **Sales, "Payment with no sale"** (Overview's "Unmatched payments" before 0.21.0; only with the handler's `unmatched` option: `shop.unmatched` on a
  Worker, or `findUnmatched` from `/shop`): the receives on the game's address that **no order recorded**. A second payment of an amount after its
  order was paid, a wrong amount, a payment with no order, or a play's payment after its hold. The panel reads nothing until the owner presses "Check
  the address" (`POST {base}/unmatched`, at most 6 a minute; then "Check again"). One read asks the game's own nodes for the newest 200 entries of
  the address (`UNMATCHED_ENTRIES`), and lists only receives the node saw since the oldest order that the summary lists (the newest 500 orders). It
  leaves out receives smaller than 0.0001 XNO, receives with no time, and receives whose amount an open order still holds (the payment check decides
  them). The tag "Sent back" is a guess: a later send of the same amount went back to that address. The same read marks the payments to send back that
  the game's own send paid back (`marked` in the answer). **A read that fails lists nothing** ("Could not read your address"), never an empty list
  that looks true. The address may get other payments too: **check each one before you send it back.**

#### Refunds, late payments and "Delete my data"

**The kit holds no key, so it sends nothing back.** A late payment, a credit not used in time and every refund are by hand: the creator sends
the amount from their own wallet to the address it came from, and the admin lists each one. (`@nano133/late-returns` sends money back by itself,
but it needs a wallet key on your server. A game may run it outside the kit, at its own risk; the kit never will.)

"Delete my data" (`store.forget(player, now)`) deletes the player's credits and the "18 or older" yes. A paid play whose credit was **unused**
keeps its order with its payer, and the admin lists it to send back by hand. A paid play whose credit was used keeps no payer: the round was
played. While an order of the player may still be paid, `forget` deletes nothing and answers `waitUntil`, as for looks.

### What the shop does not do

- **Sign a player in.** It takes the game's signed-in player (`player(request)`) and asks the game for a sign-in (`signIn()`); the kit's
  player sign-in (wallets and a passkey) is its own path.
- **Send money back.** It holds no key: a late payment, a credit not used in time and a refund are listed in /admin, and the creator sends each
  one back by hand.
- **Sell anything random**, or a look that changes a score, a speed or a rule: a look only changes how the character looks. A play buys one use
  of the game and nothing else (see the rules below).
- **Check a player's age.** The "I am 18 or older" step keeps the player's own word.
- **Trust a round.** It guards the money, not the round: a round that runs in the browser can be cheated. A trusted round needs a server replay.

### Pay to play: the rules

**Pay to play only.** A play buys one use of the game: a round, a level, a life or a continue. A round never pays out money or a prize of value.
Nothing bought is random. Nothing bought changes the odds. Tickets and prizes are never bought. No credit is converted, moved, given to another
player or sold back.

This part is not legal advice. Some places have laws about paid games. **Ask a lawyer before you turn test mode off.** Each row marked "Lawyer
sees" is a question for your lawyer.

| Rule | The code enforces | The code cannot | Docs only (your game's part) | Lawyer sees |
|---|---|---|---|---|
| A play buys one use of the game | `checkPlays`: `use` is a closed list of four words; a field it does not know fails | what the round gives: that is your game's code | this README and the SPEC | yes |
| No cash prize | the kit holds no key and sends nothing; a test fails a shop file with key or send code | a game's own payouts | a kit game never pays out money | yes |
| No prize of value (an item to trade, tickets, tokens, crypto, a gift card) | `checkPlays` refuses `prize`, `reward`, `tickets`, `tokens`, `cash` and `bonus` fields | what your round gives at its end | a round gives nothing of value | yes |
| Nothing bought is random | a play has no odds, chance or random field; the pay sheet names the one play and its price before any step | the chance inside your round | the round's chance comes only from a public seed, a committed seed or the player's input | yes |
| Nothing bought changes the odds | the answer of a use carries only `used` and `again`: no number, no difficulty, no bonus | what your game does with a paid life or continue | a paid life or continue keeps the same rules | yes |
| A paid life or continue counts for nothing | Paid rounds: a life or a continue is on sale only while "Sell lives and continues" is on (off by default) | see the round | **a round that used a paid life or continue posts no board score and earns nothing** | yes |
| Tickets and prizes are never bought; a credit never turns into anything | no route converts, moves, gives or sells back a credit; a credit belongs to the order's player | — | — | yes |
| A credit has no cash value and is not transferable | the same as the row above | — | your game's terms say it | yes |
| Age | with "18+ only" on (the default), an order needs the player's "I am 18 or older", kept once | know a player's real age: **the yes is the player's own statement** | nano133.com sells its own paid rounds to players 18 and up only | yes |
| A kids page never sells a play | — | know which page is for children | never put a Play key on a page for children (nano133.com's kids pages have no money at all) | yes |
| A round that could not start costs nothing | the use comes at the round's start, never at the buy | — | — | yes |
| An unused credit goes back | the refund words before any step; the admin lists each payment to send back, with its payer | send money: the kit holds no key | the creator sends each refund by hand | yes |
| The owner takes on the laws where they sell | outside test mode, no play order until the owner confirms "You are responsible for the laws where you sell." | — | — | yes |
| The price shows before any step; the server decides it | an order takes an id only; the Play key and the pay sheet show the price | — | — | no |
| Test mode: "TEST MODE: DO NOT PAY", no address, no QR code | the handler and the pay sheet | — | — | no |
| A paid round never pauses; its deadline never moves | — | see your round's clock | leave `pauseWhenLeft` out of a paid round | no |

The rows of money, prizes, chance and transfer are fixed in the kit, never a switch: a setting that allowed them would make the kit a tool for
gambling games, and Nanoterra lists kit games. Your paid game, its prices and its risk are yours, and every payment goes to a wallet that you hold
the key for.

## Nanoterra connect (`/connect`; since 0.17.0)

**Sign in from Nanoterra** for a game with a server: a player who is signed in at nanoterra.party presses Play and arrives at the game signed in.
It is Nanoterra's code exchange (its `docs/agents/launch.md`, "Signed-in Play" and "The arrival field"), as the game starter's
`src/worker/nanoterra.ts` did it, moved into the package with every check. Four routes, next to the game's play address:

| Route | What it does |
|---|---|
| `GET /nanoterra/start` | makes a new state (24 random bytes), keeps it in a `__Host-nanoterra-state` cookie (Secure, HttpOnly, Path=/, SameSite=Lax, no Domain, 10 minutes) and sends the browser to `https://nanoterra.party/api/nanoterra/authorize?client_id=…&state=…` |
| `GET /nanoterra/callback` | accepts the link's state ONLY when it equals this browser's cookie; trades the code from the server with the client id, the secret and the cookie's state; drops the state cookie; shows "Sign in as <name>?" (Continue / Not me), or, for a press (`arrival: "press"`), signs in at once, or asks "Switch to <name>?" when another account is signed in here |
| `POST /nanoterra/confirm` | Continue or Switch: from the game's own page only (Origin), with the signed pending cookie (5 minutes) and the screen's `bind`; works once; makes the game's session |
| `POST /nanoterra/cancel` | Not me or Stay: uses the pending cookie up, makes no session |

The secret stays on the server: no page, cookie, log line or error holds it, or a code, a state or a cookie. A session it makes proves no key
and no payment: name it `via: "nanoterra"` and never let it open the game's admin.

**The player's language** (since 0.40.0). When Nanoterra's link has `?lang=` (two letters, with or without a region or script: `ja`, `pt-BR`,
`zh-Hans`), the start route keeps it in a `__Host-nanoterra-lang` cookie for 15 minutes at most, and the way back to the game (`after`) carries
`?lang=` again, after Continue, Cancel and a press. A value of another shape is dropped. No check reads it. The two screens between ("Sign in as
<name>?") keep the words that the game gives `screens`. **Name this cookie on your Privacy page**: it holds the language, nothing else.

### Connect my game (since 0.41.0)

One press on nanoterra.party ("Connect my game") gives the game its client id and secret. The creator copies nothing and needs no terminal. **The
game makes the secret, keeps it in its own database (one row of `meta`: no migration) and sends Nanoterra only its hash.** It is off until your code
turns it on. A game on a Worker adds two things:

```ts
import { createWorkerConnectGame, withNanoterraPair } from "@nano133/nanoterra/connect/worker";

// In fetch(), for /nanoterra/, /api/admin* and /api/config: FIRST. A secret set by hand wins; else the stored pair.
env = await withNanoterraPair(env);

// Under /nanoterra/, before the player's connect.
const pressed = createWorkerConnectGame(env, {
  address: receiveAddress(env),                                        // the address that nano-game.json names (creator.nano), or null
  enabled: async () => signinOn((await settingsOf(env)).signin),       // only when the game reads the admin's switch
});
const answer = (await adminSignin(env).handle(req)) ?? (await pressed.handle(req)) ?? (await connect(env).handle(req));
```

Everything that reads `env.NANOTERRA_CLIENT_ID` and `env.NANOTERRA_SECRET` then works with either pair: the player's connect, the admin's sign-in
("Continue with Nanoterra"), the page's flags and `nanoterraTeller`. **A connection turns on the admin's sign-in from Nanoterra, as a secret set by
hand does** (a game that does not give `nanoterra` to `createAdminSignin` has none).

| `GET /nanoterra/connect?code=nc_…` answers | When |
|---|---|
| `ok` | The game kept the new pair. The old secret stops. |
| `set-by-hand` | `NANOTERRA_SECRET` is set by hand. Nothing changes. (A client id alone is not a hand setup: the stored pair stays.) |
| `set-up-wrong` | The game has no pay address or no database. |
| `sign-in-off` | The admin switch "Players can sign in with Nanoterra" is Off. |
| `refused` | Nanoterra did not take the code, the address or the pay address. |
| `store-failed` | The game kept nothing: its database failed, or Nanoterra did not answer. The old pair stays. |
| 500, no word | The database failed during the save and would not say what it keeps. Nanoterra drops no secret and says to press again. |

- **Only Nanoterra can use the route.** It calls it from its server with a one-use code. Any other call makes at most one call out, which Nanoterra
  refuses, and changes nothing. The route takes 10 calls a minute from a visitor.
- **A copy of the database signs nobody in.** The secret is also the key of the pending sign-in cookie, so the game writes each pending sign-in in
  `hits` and Continue takes no other. The admin's sign-in needs a code that only Nanoterra can make. A copy can still send Nanoterra a maintenance
  notice as your game: press Connect my game again to stop the old secret.
- Never log `env` after `withNanoterraPair`: it holds the secret.
- A host that is not a Worker calls `answerConnectGame(request, { byHand, address, save, origin, … })` from `@nano133/nanoterra/connect`, keeps the
  pair where `save` says and reads it on each request, sets `origin` behind a proxy, and gives the connect a `made` store.

### On a Worker (the starter, Echo Island, Banano, Ananos, Sunk Cost)

```ts
import { createWorkerConnect } from "@nano133/nanoterra/connect/worker";

// NANOTERRA_CLIENT_ID (a setting) and NANOTERRA_SECRET (`npx wrangler secret put NANOTERRA_SECRET`) come from env; "works once" is D1's `hits`.
const connect = (env: Env) =>
  createWorkerConnect(env, {
    signIn: (req, player) => playerSignin(env).signIn(req, player.address, "nanoterra"), // the game's own session: its Set-Cookie
    session: async (req) => {                                                             // the session here, for a press
      const here = await playerSignin(env).session(req);
      return here ? { address: here.address, name: here.via === "nanoterra" ? (await playerOf(env.DB, here.address))?.username : undefined } : null;
    },
    keep: (player) => keepPlayer(env.DB, player),                                          // optional: what Nanoterra said, after the exchange
    enabled: async () => signinOn((await settingsOf(env)).signin),                         // optional: the admin's switch
  });

// in fetch(): before the game's other routes
const answer = new URL(req.url).pathname.startsWith("/nanoterra/") ? await connect(env).handle(req) : null;
if (answer) return answer;
```

**Serving the stylesheet.** The screens are plain HTML from the Worker: they link `screens.stylesheets` (default `["/nanoterra.css"]`), and the
page's policy (`CONNECT_CSP`) allows only the site's own files. So the package's `@nano133/nanoterra/connect/style.css` must be a file of the game's
own site, of the INSTALLED version: never a copy in the repository (a new kit version brings its own). A Worker built with Vite (its static files in
`dist/client`, served by Workers' assets) writes it at the build, with a small plugin (the game starter's, `vite.config.ts`):

```ts
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { defineConfig, type Plugin } from "vite";

/** Writes dist/client/nanoterra-kit.css: the installed package's stylesheet of the connect screens. */
function nanoterraKitCss(): Plugin {
  return {
    name: "nanoterra-kit-css",
    generateBundle() {
      const file = createRequire(import.meta.url).resolve("@nano133/nanoterra/connect/style.css");
      this.emitFile({ type: "asset", fileName: "nanoterra-kit.css", source: readFileSync(file, "utf8") });
    },
  };
}

export default defineConfig({ plugins: [nanoterraKitCss()] /* and the game's own */ });
```

Then link it first and the game's own tokens after it: `screens: { stylesheets: ["/nanoterra-kit.css", "/nanoterra.css"] }`, with
`public/nanoterra.css` holding only the `--n133-*` values. `createRequire(...).resolve` works on this path because it is a plain file in the exports map
(the JavaScript paths export only `import`, so `resolve` fails on those). `vite dev` does not run `generateBundle`: on a local dev server, run the build
once (or `vite build --watch`). Without Vite, copy the file into the folder of static files in the build script (`cp
node_modules/@nano133/nanoterra/src/connect/style.css public/nanoterra-kit.css`, and keep `public/nanoterra-kit.css` out of git). A Node server serves
it from the same path with its static files.

### On Node (Nano Arcade: Express and React Router, Firestore)

```ts
import { createNodeConnect } from "@nano133/nanoterra/connect/node";
import { createFirestoreOnce } from "@nano133/nanoterra/connect/firestore";

export const connect = createNodeConnect({
  clientId: process.env.NANOTERRA_CLIENT_ID,
  secret: process.env.NANOTERRA_SECRET,
  origins: ["https://nanoarcade.party", "https://www.nanoarcade.party"], // the public origins: a press must come from one
  once: createFirestoreOnce(firestore),                                  // nanoterra_once/{id}, create() once; TTL on deleteAt
  limit: (scope, req) => myLimits(scope, req),                           // the game's own limits (or `visitor` for the default 20 a minute)
  signIn: (req, player, how) => arcadeSignIn(req, player, how),          // its session cookie(s), or a page (a rule said no)
  session: (req) => arcadeSession(req),                                  // { address: the account, name }
  same: (here, player) => sameAccount(here.address, player.address),     // combined accounts: one account, many addresses
  arrived: (req, player) => arcadeArrival(req, player),                  // its own rules before any screen, or null
});
// React Router resource routes:  export const loader = ({ request }) => connect.start(request);   (and callback)
//                                export const action = ({ request }) => connect.confirm(request); (and cancel)
// Express:  app.use(connectMiddleware(connect, "https://nanoarcade.party"));
```

### What the game writes, and what it never writes

The game writes: where its client id and secret come from, `signIn` (its own session for the proved address), `session` (to let a press skip the
screen), its "works once" store (D1 and Firestore are in the package), and, if it wants, `keep`, `enabled`, `after` (a fixed path on its own site,
"/" by default), its words or its whole screen. It never writes a state, a cookie of this flow, a token call, a compare or a screen's form.

| Option | Default | What it is |
|---|---|---|
| `clientId`, `secret` | (none: "not set up", 503) | `ng_` and 20 hex digits; the secret as Nanoterra makes it (see "The secret and the key" below). The Worker reads `NANOTERRA_CLIENT_ID` and `NANOTERRA_SECRET` ("none", "skip", "off", "-" are not set) |
| `once(id, until, use)` | D1 `hits` on a Worker | true the first time only. `createD1Once`, `createFirestoreOnce`, `createMemoryOnce` (tests) |
| `made` | D1 `hits` on a Worker with a stored pair; else none | since 0.41.0: the pending sign-ins that the game wrote down (`{ add(id, until), has(id, until) }`, `createD1Made`). Continue then takes only one of those. Give it when the secret is kept in a database, or when `hits` has another name (`createD1Made(db, { hits })`) |
| `signIn(req, player, how)` | (required) | the game's session: one or more Set-Cookie values, or a `Response` that is sent instead (this flow's cookies are dropped on it). `how.via` is `"press"` or `"confirm"`, `how.id` a new 24-hex id. `player.items` (the owned cosmetics) is there on a press only; after a screen it is `undefined` (the pending cookie does not hold them): keep what you need of them in `keep` |
| `session(req)` | none: a press never skips the screen | `{ address, name? }` of the session here, or null; a throw shows the old screen |
| `same(here, player)` | the same address | whether the session here is the account Nanoterra named |
| `keep(player, req)` | none | runs after the exchange, before any screen, with the whole answer (the items too) |
| `arrived(req, player)` | none | the game's own rule before the press: a `Response` to send instead, or null; a throw shows the old screen and the press is not used |
| `enabled(req)` | on | false: start, callback and confirm answer "is off" (503); Not me always works |
| `limit(scope, req)` | 20 a minute a visitor, in memory | `scope` is `"start"`, `"callback"` or `"confirm"` |
| `visitor(req)` | CF-Connecting-IP (IPv6 by its /64) | the default limit's visitor. On Node give `limit` or `visitor` |
| `after` | `"/"` | where the player goes; a path on this site only (another site, `//host`, a backslash or a space throws) |
| `origins` | the request's origin | the game's public origins (required on Node: a proxy hides the https address). They decide the cookies' names, never the request's Host header: plain names only when EVERY origin is plain http on localhost; else `__Host-` |
| `signingKey` | the client secret itself | the pending cookie's HMAC key: at least 32 characters of random text |
| `localDevSecret` | false | a local dev server only: accept a weak secret or key (see below) |
| `screens` | the starter's | `words`, `errors`, `stylesheets` (default `["/nanoterra.css"]`), `head`, `logoLabel`, `render`, `csp` |
| `log(message, detail)` | `console.warn("Nanoterra sign-in: …")` | fixed messages, with at most a status or an error's name |
| `site` | `https://nanoterra.party` | Nanoterra's site (see "The site" below; `NANOTERRA_ORIGIN` on a Worker): leave it out. Tests and a local dev server only: a stand-in on localhost, 127.0.0.1 or [::1]; anything else is "not set up" |

### The site (since 0.20.0)

Nanoterra is on `https://nanoterra.party` (`NANOTERRA_SITE`): set no site. Before 0.20.0 it was on `https://nano133.com`. That site no longer
answers Nanoterra's addresses, and since 0.38.0 a game that names it is "not set up": take `NANOTERRA_ORIGIN`, `site` and `origin` out of such a game.

- **No other site.** The site is compared letter for letter (no `http:`, no `www.`, no path): whoever answers there can say who a player is. Anything else,
  but a stand-in on this computer, is "not set up" (503), and nothing is sent.

### The secret and the key

The pending cookie is signed with the client secret itself (with a fixed label in front of what is signed), or with the game's `signingKey`. Anyone
who knows or guesses that key can sign a pending cookie for ANY address and, in a game with no `made` store, sign in as that player. So the part
refuses a weak one, and fails closed:

- **The secret** must have the shape Nanoterra makes: `ns_` and 32 random bytes in base64url (43 letters, digits, `-` or `_`; at most 100
  characters in all), with 16 or more different characters after `ns_`. Every secret Nanoterra made passes (43 random characters have fewer than
  16 different ones in about 1 of 10^13 secrets). `dev`, `changeme`, `ns_test`, `ns_` and 43 x's, and anything short fail. `strongSecret(secret)`
  tells a game in advance.
- **A `signingKey`** of the game's own must be at least 32 characters, with 8 or more different ones (`strongSigningKey`).
- **What the game sees.** `createConnect` and `createNodeConnect` throw a `ConnectSetupError` at once, whose message names the setting and never
  its value. A Worker reads its secret at each request, so `createWorkerConnect` answers the four routes with a 500 page instead ("Nanoterra
  sign-in is set up wrong ... You can play as a guest"), logs one fixed line, and `ready` is false; the rest of the game goes on. A missing secret
  is still "not set up" (503).
- **A local dev server** with a made-up secret sets `localDevSecret: true`. It also needs `site` (on a Worker, `NANOTERRA_ORIGIN`): a stand-in for
  Nanoterra on this computer, because a weak secret can never trade with Nanoterra. With `origins` that name another site it throws. Every
  request that is not plain http on localhost, 127.0.0.1 or [::1] then gets the 500 page, so the setting cannot open a deployed game, and the pending cookie is signed with a random key of the process, never the weak secret. A test needs
  no opt-in: use `connectTestSecret()` from `/connect/conformance` (a new random secret of the right shape).

### The screens and their look

The markup and the words are the starter's, with the same stable class names, so a game's own `public/nanoterra.css` keeps working with no
change: `main.nt` (the page), `.nt-logo` (an optional CSS picture), `.nt-card`, `h1`, `p`, `code` (the short address), `.nt-guard` (the line
against a stranger's link), `form > button.primary` (Continue, Switch), `form > button` (Not me, Stay), `.nt-go a` (Play as a guest).

- **The package's stylesheet**, `@nano133/nanoterra/connect/style.css`: the starter's layout on the package's tokens (`--n133-ink`, `--n133-ink-soft`,
  `--n133-paper`, `--n133-ground`, `--n133-line`, `--n133-gem`, `--n133-gem-dark`, `--n133-on-gem`, `--n133-radius`, `--n133-key-radius`,
  `--n133-font`, `--n133-display` and the `--n133-dark-*` twins). Serve it at the address in `screens.stylesheets` (see "Serving the stylesheet" above). Light and
  dark follow the device; `prefers-contrast: more` draws plain edges.
- **The page behind the card** (since 0.17.1; the connect screens are the package's only full pages: every other part sits in the game's own page):

  | Token | What | Default |
  |---|---|---|
  | `--n133-page` (`--n133-dark-page`) | the page's colour behind the card | `--n133-ground` (`--n133-dark-ground`), as before |
  | `--n133-page-picture` | a picture or a gradient over that colour (`url("/art/wide.jpg")`: a file of the game's own site) | none |
  | `--n133-page-picture-tall` | the picture on a screen held upright | `--n133-page-picture` |
  | `--n133-page-dim` | a layer over the picture, so the card stands out (`linear-gradient(rgb(0 0 0 / 0.3), rgb(0 0 0 / 0.3))`) | none |

  `--n133-ground` still paints the tiles inside the card (the address, the guard line): set `--n133-page` for a page of another colour. The names
  of 0.17.0 (`--nt-picture`, `--nt-picture-tall`, `--nt-dim`) still work.
- **Words**: `screens.words` (over `CONNECT_WORDS`) and `screens.errors` (over `CONNECT_ERRORS`): plain text, `{name}`, `{current}`, `{address}`,
  and `**strong**`. Everything is escaped.
- **Head and logo**: `screens.head` (the game's own tags, for example a font's preload) and `screens.logoLabel` (the logo's name for a screen reader).
- **The whole page**: `screens.render(screen)` returns the game's own HTML (or null for the kit's). `screen.html` holds every part ESCAPED (the title,
  the name, the lead, the guard, the two forms, the guest link) and `screen.page` the kit's own page. Keep `screen.html.confirm` and
  `screen.html.cancel` as they are. A page with an inline style also sets `screens.csp`.
- **The policy** of every page: `CONNECT_CSP` (only the kit's fixed controller script `CONNECT_PAD_SCRIPT` by its SHA-256 hash — no other script, no `'unsafe-inline'`, no `'self'` — this site's own styles, pictures and fonts, forms to this site, no frame around it), and
  `X-Frame-Options: DENY`, `no-store`, no Referer (`same-origin` on the two screens, so the press carries the Origin).

### The rules, and the suite that holds them

`connectConformance(make)` from `@nano133/nanoterra/connect/conformance` runs each rule against a game's MOUNTED routes, with Nanoterra's token
route replaced by the suite's stand-in (no request leaves the computer). The package runs it on its Worker adapter (D1 on SQLite) and on its Node
adapter (a real `node:http` server through `connectMiddleware`), and `scripts/connect-mutants.mjs` proves each rule: it makes a broken copy for each
(87 copies: 48 for the rules, the 21 of the security review of 2026-11-15, 14 that each undo a part of its fixes, and 4 for Nanoterra's site), and every copy but one fails a
case (the one that lives sends the link's state instead of the cookie's, which are the same text after the compare).

| Rule | Source | What the suite checks |
|---|---|---|
| S1 | checker "callback" (2) | start redirects (302, 303 or 307) to Nanoterra's authorize route with exactly `client_id` and `state` |
| S2 | arrival field rule 3; `pressProblem` | the state is 16 to 128 of `A-Z a-z 0-9 - _`, at least 22 characters (32 when hex only) |
| S3 | rule 3; `pressProblem` (`again`) | a new state at each start |
| S4 | rule 2; `pressProblem` | the state cookie: `__Host-`, Secure, HttpOnly, Path=/, SameSite=Lax, no Domain, at most 600 s; it holds the state |
| S5 | the starter | start takes GET only; `no-store`; no Referer; no secret in the redirect or the cookie |
| C1 | checker "callback" (1) | 43 A's and no state: 400, 401, 403 or 422, and no token call |
| C2 | the starter | a code of the wrong shape: 400, no token call |
| C3 | rule 1; "The state flow" (3) | the link's state equals THIS browser's `__Host-` cookie, or 400 and no token call (no cookie, another state, no state, a planted plain name; a name with a no-break space before or after it, or in another case: a reader with `trim()` or without case fails) |
| C4 | rule 1; "The exchange" | one POST of JSON `{client_id, client_secret, code, state}` with the cookie's state to the token route, no redirect followed |
| C5 | rule 2 | the state cookie is dropped in every answer after the compare; the same link again trades nothing |
| C6 | "The exchange" | only a 200 with a whole answer signs in: a refusal, a fault, more than 32 KB, a bad or `xrb_` address, `playerId` not the address, a name that is empty, over 60 characters or holds a control or direction character, a bad look, an address with a bad checksum |
| C7 | the starter | the secret, the code, the state and the pending cookie are in no page, no other header and no log line |
| P1 | rules 4 and 5 | no `arrival`, or not exactly `"press"`: the screen, no session |
| P2 | the starter; rule 2 | the screen: the pending cookie `__Host-`, HttpOnly, Lax, at most 300 s; `no-store`; Referrer-Policy `same-origin`; no frame; the name escaped; the bind a hash, never the token |
| P3 | rule 4 | a press with no session: the session at once, to `after`, no pending cookie |
| P4 | rule 4 | a press with a session of the same account: it stays, no new one |
| P5 | rule 4 | a press with another account here: "Switch to <name>?"; Stay keeps it, Switch changes it |
| F1 | the starter | Continue makes the session for the address Nanoterra named and drops the pending cookie |
| F2 | the starter; Arcade's `ownOriginPost` | Continue: POST only; the Origin is exactly this site's (another site, `null`, a subdomain, an origin that only starts with this one: 403); `Sec-Fetch-Site`, when sent, is `same-origin`; with no Origin, nothing but `Sec-Fetch-Site: same-origin` passes |
| F3 | the starter | Continue needs this browser's pending cookie, whole and signed with the game's key (changed, forged, unsigned, too long, the plain name, a no-break space before the name, the name in lower case: 400) |
| F4 | the starter | the bind ties the press to its screen: after a second callback, the old screen's Continue, no bind or a wrong bind sign nobody in |
| F5 | the starter | a pending cookie works once: a second Continue, or Continue after Not me, signs nobody in |
| N1 | the starter; Arcade's | Not me: POST only, from this site's page only (exactly), no session, the pending cookie dropped; a refused Not me uses nothing up (the player's Continue still works) |
| R1 | the starter | every redirect goes to `after`, never to an address from the request |
| L1 | the starter | 20 tries a minute a visitor on start, callback and Continue, then 429 |

A game runs the suite on its own routes (a dev dependency in practice):

```ts
import { connectConformance, connectTestSecret } from "@nano133/nanoterra/connect/conformance";
const secret = connectTestSecret();                                 // a test value of the right shape: never the real secret
const testEnv = { ...env, NANOTERRA_SECRET: secret };
for (const c of connectConformance(async (token) => ({
  handle: (req) => withFetch(token, () => worker.fetch(req, testEnv)), // the token route goes to the suite's stand-in
  clientId: "ng_00000000000000000002", secret,
  signedIn: async (cookie) => (await playerSignin(env).session(new Request("https://game.test/", { headers: { Cookie: cookie } })))?.address ?? null,
  sessionFor: async (address) => (await playerSignin(env).signIn(new Request("https://game.test/"), address, "wallet")).split(";")[0],
}))) it(`${c.rule} ${c.name}`, c.run);
```

### Where the six copies differed, and what the package does

| What differed | Copies | The package |
|---|---|---|
| The state: 16 bytes in hex, or 24 bytes in base64url | starter, Echo, Banano, Ananos, Sunk Cost: hex; Arcade: base64url | 24 bytes in base64url (192 bits; the same length) |
| The token answer's bound: 4,096 characters read whole, or 32 KB read with a bound | starter copies: 4,096; Arcade: 32 KB | 32 KB, read with a bound (the owned cosmetics grow with the catalogue) |
| A name with a control or direction character | starter copies: shown; Arcade: refused | refused |
| The address: `nano_` only (`@nano133/signin`), or any checksum | the same in all six | `nano_` only, with the package's own checksum |
| Continue with no Origin and `Sec-Fetch-Site: same-origin` | starter copies: accepted; Arcade: refused | accepted (the starter's: a browser that hides its Origin still sends `Sec-Fetch-Site`, and a page cannot set it); no Origin with anything else: refused |
| Continue with the right Origin and `Sec-Fetch-Site: cross-site` | starter copies: accepted; Arcade: refused | refused (Arcade's `ownOriginPost`) |
| Not me from another site | starter copies: accepted; Arcade: refused | refused |
| The bind compared in constant time | starter copies: no; Arcade: yes | yes |
| A refusal of Continue drops the pending cookie | starter copies: no; Arcade: yes | yes |
| The press's form body read with a bound | starter copies: by Content-Length; Arcade: and by its length | read with a bound of 1,024 bytes |
| The pending cookie holds the address, or the address, name, look and record | starter copies: address; Arcade: the four | the four (never the items); at most 1,024 characters |
| The cookies' names without `__Host-`: on plain http to localhost, or whenever NODE_ENV is not "production" | starter copies: localhost; Arcade: NODE_ENV | localhost only |
| The pages' policy | starter copies: the game's own (from `secure()`); Arcade: its own, with inline styles | `CONNECT_CSP` on every page (no inline style; a game may set its own) |
| Not set up | starter copies: a 503 page; Arcade: to the Arcade as a guest | a 503 page (`connect.ready` tells a game, so it can send players on first) |
| The client id's shape and the secret's length | starter copies: any; Arcade: `ng_` + 20 hex, at most 100 | the Arcade's id; the secret of Nanoterra's shape (`ns_` and 43 characters), else a setup error |
| The pending cookie's key | starter copies: the secret, any length; Arcade: its `SIGNING_SEED` (its development text locally) | the secret, or `signingKey` of 32 characters or more |
| The stand-in for Nanoterra (`NANOTERRA_ORIGIN`) | starter copies: any address; Arcade: any, but not in production | localhost, 127.0.0.1 or [::1] only |
| The frame of the screens | starter: `.nt` frame; Echo: the same with a font preload and a logo label; Sunk Cost: no frame; Arcade: its own page | the starter's frame; `head`, `logoLabel` and `render` for the rest |
| The game's own rules (the Arcade's key on another device, its limit for each account, the deletion lock, the same account by its root) | Arcade only | hooks: `arrived`, `same`, `signIn` may answer a page |

### Moving the game starter onto the part

The starter's `src/worker/nanoterra.ts` (375 lines) becomes about 60 lines: the routes for one request, `keep` (its `nanoterra_players` row) and
`playerOf`, unchanged. Its tables, its cron and its sessions stay as they are (the "works once" rows are the same `hits` rows).

1. Install `@nano133/nanoterra@^0.17.0`.
2. Replace the file's checks with `createWorkerConnect(env, { now, visitor, enabled, signIn, session, keep })` (the example above). Keep `playerOf`.
   Re-export `bindOf`, `pressOf`, `readPlayer` and the types from `@nano133/nanoterra/connect` if the game's code or tests use them.
3. In `src/worker/index.ts`, replace the five lines of the four routes and the switch with one: `if (path.startsWith("/nanoterra/")) { const answer =
   await nanoterraRoutes(...).handle(req); if (answer) return secure(answer, false); }`. `signinOff()` is gone: the switch is `enabled`.
4. Keep `public/nanoterra.css`: the markup and the class names are the same. (Or serve the package's `style.css` and set the `--n133-*` tokens.)
5. The game's tests: `exchangeCode(setup, code, state, fetch)` and `pendingToken(key, player, now)` have new arguments; a state is 32 base64url
   characters now (was 32 hex digits); the pending cookie is under 600 characters (was under 400); Not me needs the game's own Origin; a test
   secret must have Nanoterra's shape (`connectTestSecret()`; `"ns_test"` is refused).
6. Run `connectConformance` on the game's mounted Worker (the example above), then the game's whole check.
7. Check that the live secret is the one Nanoterra showed (`ns_` and 43 characters). A made-up one now gives the 500 page.

**A gap the move closes.** In the game's own copy, another site's page can POST to `/nanoterra/cancel`: Chrome does not send the pending cookie
(SameSite=Lax), so nothing is used up, but it keeps the answer's Set-Cookie, so the page drops the player's open screen (the player presses Play
again). The part refuses that request (403, the cookie stays). The kit closes this when a game moves; there is no need to fix the old copy first.

The proof (2026-11-15, the starter at 5409723 in a scratch copy, the package packed from this branch): the file went from 375 to 59 lines
(359 out, 43 in); `index.ts` 7 lines out, 6 in; two test files 11 lines out, 14 in (11 changes, each for a reason in step 5); one new test file
of 45 lines (the suite). The whole check passed: the types, 381 tests (356 and the suite's 25), the build. The page's build did not change (the
same files, names and sizes): the connect is server code. Again after the security review's fixes (the same scratch copy, the package packed
again): the three test files that named a made-up secret (`"ns_test"` and two more) now use `connectTestSecret()` (3 files, 4 lines out, 10 in);
the whole check passed (the types, 381 tests, the build), and Nanoterra's own `pressProblem` on the start route gives no problem.

### Known limits

- **The play address is the root of the game's origin.** `handle` answers `/nanoterra/start`, `/callback`, `/confirm` and `/cancel` at the root only.
  Nanoterra builds the start and callback addresses next to the play address (`new URL("nanoterra/start", play)`), so a game played at
  `https://host/game/` gets `/game/nanoterra/start`, which the part does not answer: Launch's "callback" check fails, and nobody is signed in (it
  fails closed). Put the game at the root of its origin.
- **The answer's `character.v` must be 1**, with `look` and `items` present (Nanoterra sends all three today). An answer with `v: 2` is refused,
  so a change of that version at Nanoterra stops the sign-in of every game on this part at once, until the part learns the new version. The
  starter's copies have the same rule. Nanoterra keeps it as part of its contract (`docs/agents/launch.md`).
- **A name with a control or direction character is refused** (the player cannot sign in from Nanoterra). Nanoterra's names are 3 to 16 of
  `A-Z a-z 0-9 _` today, so this cannot happen now.

## Maintenance (`/maintenance`; since 0.19.0)

The owner puts the game under maintenance from `/admin` (since 0.21.0 the switch "Maintenance", first in Settings > Sometimes; On asks first:
"Close <game> to players?", with "Keep it open" first and "Close the game"; Off saves at once). Wes,
2026-11-17: "our nanoterra kit (/admin page for gamers) should have a button to put a game into maintenance mode". While it is on:

- **Players see "Back soon"** on the game's own site: a short page with the game's name and one line, in the game's own look (its stylesheets),
  answered with 503 and `Retry-After: 300`, never kept by a cache.
- **Nanoterra shows "Under maintenance"** on the game's plot, in the games list, on its page and on `/play`, and turns every Play key of the
  game off. The game's server tells nanoterra.party at the press.
- **What still works:** `/admin`, the admin's calls and its sign-in (`MAINTENANCE_OPEN`), and every request that is not a player's page load: the
  game's API, its files, its listing file and its health answers. So a round that is under way finishes and keeps its result, and a paid play is
  never lost: a credit is used only at a round's start, and a player whose page is open can still start, play and finish a round. The gate stops
  only the next page load.

```ts
import { createAdminHandler, loadMaintenance } from "@nano133/nanoterra/admin";
import { backSoonPage, maintenanceGate, nanoterraTeller } from "@nano133/nanoterra/maintenance";

// The Maintenance switch, and nanoterra.party told at each press (`tell` is null while the game has no Nanoterra client id and secret, or names another `site`).
// Give the option only with the gate below: without it there is no switch.
const admin = createAdminHandler({ ...options, maintenance: { tell: nanoterraTeller({ clientId: env.NANOTERRA_CLIENT_ID, secret: env.NANOTERRA_SECRET }) } });

// The router asks the gate FIRST, for every request.
const closed = await maintenanceGate(request, await loadMaintenance(store), { page: () => backSoonPage({ name: "My Game", stylesheets: ["/back-soon.css"] }) });
if (closed) return closed;
```

A game whose pages are static files served without its server (a Worker's `assets`) must let the server run first for its pages: on Cloudflare,
`"run_worker_first": ["/", "/index.html"]` in `wrangler.jsonc` and an `ASSETS` binding that the Worker answers with when the gate says go on.

**The signature.** The game proves who it is with the client secret it already has for Nanoterra connect: there is no second key. Nanoterra keeps
only the SHA-256 of that secret, so the HMAC-SHA256's key is that hash as lowercase hex text. The signed text is
`"@nano133/nanoterra maintenance, v1\n<client id>\n<on|off>\n<time in ms>"`; the request is `POST https://nanoterra.party/api/nanoterra/maintenance`
with `{ client_id, on, at, sig }`. Nanoterra refuses a time more than five minutes from its clock, a time that is not later than the last one it
kept for the game (a request sent again changes nothing), an unknown client id, a wrong signature, a game whose sign-in Nanoterra stopped and a game
that is not listed. The handler makes each press's time later than the last, even when the clock goes back. The secret never leaves the server.

**Nanoterra not told yet.** The switch is saved first, so the game's own site follows it at once. While maintenance is on, the admin's header shows
one line on every tab: "Players see "Back soon".", since when, "Nanoterra is told." or "Nanoterra not told yet.", and **Turn off** (since 0.21.0).
When Nanoterra does not answer or refuses, the line says "Nanoterra not told yet." (the reason is under the switch in Settings), the panel tells it
again by itself every 30 seconds while the page is open (10 times at most), and **Tell again** in the header does it now (a press of the state the game
already has). A game with no Nanoterra secret says that Nanoterra is not told, and its own site still shows "Back soon".

The settings are three rows of the admin store (`setting:maintenance`, `setting:maintenanceAt`, `setting:maintenanceToldAt`): the D1 and Firestore
adapters keep them with no change of tables, and `adminStoreConformance` holds them. There is no note ("Back at 3 PM") in this first version: one
short label, the same words everywhere.

## The clock (`/clock`; since 0.22.0)

**One timed job for all your games.** A game that sells for Nano needs a timed job. Every 10 minutes the shop's scan (`shop.scan()`) looks for a
payment that arrived after the player closed the pay screen, and the game deletes rows that nobody needs any more (`signin.clean()`). On Cloudflare a
timed job is a **cron trigger**, and the Workers Free plan gives one account **5** of them. Your sixth game gets none.

The clock is one small Worker. It holds one cron trigger and starts the timed job of every game of the account. Each game keeps its own code, its
own database and its own limits. A new game costs one line in the clock's `wrangler.jsonc`. This is the whole clock:

```ts
import { createClock } from "@nano133/nanoterra/clock";
export default createClock();
```

The clock moves no Nano and holds no key. It has no database and no address on the internet. Six games of nano133 run from one clock on the Free
plan since 2026-12-13.

### Who needs the clock

| You have | Do this |
|---|---|
| 1 to 5 games on one Cloudflare account | Nothing. Give each game its own trigger: `"triggers": { "crons": ["*/10 * * * *"] }` (see "On a Worker with D1"). |
| 6 games or more, on the Free plan | Use the clock. Or pay for Workers Paid (5 USD each month at least, 1,000 triggers). |
| Any number, and you want one log that shows every game's timed job | Use the clock. |

The clock is for games on Cloudflare Workers. A game on another server (Node) uses that server's own timer.

### How the clock works

- Each game exports a named entry, a class `Clock` with one method, `tick()`. The method runs the game's timed job and answers with a small result.
- The clock has one **service binding** to each game, named `GAME_<NAME>`, with `"entrypoint": "Clock"`. A service binding is a call from one
  Worker to another inside your account. It does not go over the internet, and nobody else can make it.
- Every 10 minutes Cloudflare starts the clock, and the clock calls every `tick()` at the same time. Cloudflare starts each game's Worker for its
  call, so the work counts against that game (its CPU time, its subrequests, its database), not against the clock.
- A game that fails, throws or is slow does not stop the others. The clock writes one log line for each game and one for the run.

There are two parts to set up: 10 lines in each game, then the clock Worker.

### In each game

About 10 lines in the Worker's entry file (the starter's `src/worker/index.ts`): a function `timedJob`, and the class `Clock`. The game's own cron
handler and the new entry call the one function, so the two can never drift apart.

```ts
import { WorkerEntrypoint } from "cloudflare:workers";
import { createShop } from "@nano133/nanoterra/shop/worker";

/** What one run of the timed job tells its caller. Never a secret: it goes into the clock's log. */
export type TimedJobResult = { scanError: string | null };

/** The game's timed job. Safe to run again at any time: the pay screen's check runs the same scan. */
export async function timedJob(env: Env, now: number): Promise<TimedJobResult> {
  const scan = await createShop(env, shopOptions).scan(now); // the shop: finds a payment of a player who closed the page
  await playerSignin(env).clean(now);                        // the game's clean-ups: the two sign-ins' old rows,
  await adminSignin(env).clean(now);                         // and everything else that its cron did
  return { scanError: scan.error ?? null };
}

/** The entry for the clock. Only a Worker of the same Cloudflare account with a service binding to it can call this. */
export class Clock extends WorkerEntrypoint<Env> {
  tick(): Promise<TimedJobResult> {
    return timedJob(this.env, Date.now());
  }
}

export default {
  async fetch(request, env) { /* the game, as before */ },
  // Keep this. It costs nothing, and the game still works alone on an account with a free trigger.
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(timedJob(env, Date.now()));
  },
} satisfies ExportedHandler<Env>;
```

`shopOptions`, `playerSignin` and `adminSignin` stand for the game's own (`createShop(env, { catalogue, player })`, `createPlayerSignin`,
`createAdminSignin`): put in `timedJob` exactly what the game's `scheduled` handler did before. A game with no shop yet has no scan: answer
`{ scanError: null }` after its clean-ups.

**Why the package does not ship the class.** `Clock` extends `WorkerEntrypoint` from the module `cloudflare:workers`. That module exists only
inside Cloudflare. Node cannot load it from a dependency, so a package that imported it would break every test that runs in Node: this package's,
and many games'. So these lines stay in the game, and `@nano133/nanoterra/clock` imports nothing at all.

Rules for the entry:

- **One method.** Every public method of the class is callable through the binding. Keep `tick()` the only one.
- **No argument.** `tick()` takes none. The clock can start the work; it cannot steer it.
- **The result holds no secret.** It goes into the clock's log. The clock reads only `scanError` (a text or null) and cuts it at 300 characters; a
  game may answer more, or nothing.
- **Keep `scheduled`.** It calls the same function. A game that moves to an account with a free trigger needs no change.

**A test in Node needs a stand-in** for `cloudflare:workers`, because the game's entry file now imports it. One small file, for example
`test/cloudflare-workers.ts`. Cloudflare makes an entry with the call's context and the Worker's bindings; so does a test:

```ts
export class WorkerEntrypoint<Env = unknown> {
  constructor(
    protected ctx: unknown,
    protected env: Env,
  ) {}
}
```

Point the module at that file in the test runner. In Vitest (`vitest.config.ts`):

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "cloudflare:workers": new URL("./test/cloudflare-workers.ts", import.meta.url).pathname } },
  // and the game's own test settings
});
```

With Node's own test runner and tsx, in a package with `"type": "module"`, a small hook does the same (`test/cloudflare-hook.mjs`, then
`node --import tsx --import ./test/cloudflare-hook.mjs --test test/*.test.ts`; checked on Node 24):

```js
import { register } from "node:module";

const standIn = new URL("./cloudflare-workers.ts", import.meta.url).href;
register(`data:text/javascript,export const resolve = (s, c, next) => next(s === "cloudflare:workers" ? ${JSON.stringify(standIn)} : s, c);`);
```

Then test that the entry and `scheduled` do the same work, and that the entry has one method (`testEnv()` stands for the bindings that the game's
other tests already make):

```ts
import worker, { Clock } from "../src/worker/index";

it("the clock's entry does the timed job and answers with its result", async () => {
  const clock = new (Clock as unknown as new (ctx: unknown, env: Env) => Clock)({}, testEnv());
  expect(await clock.tick()).toEqual({ scanError: null });           // no order waits: no node is asked
  expect(Object.getOwnPropertyNames(Clock.prototype).sort()).toEqual(["constructor", "tick"]);
});

it("the game's own cron trigger runs the same job in the background", async () => {
  const waited: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void waited.push(p), passThroughOnException() {} } as unknown as ExecutionContext;
  await worker.scheduled({ cron: "*/10 * * * *", scheduledTime: Date.now(), noRetry() {} } as ScheduledController, testEnv(), ctx);
  expect(await waited[0]).toEqual({ scanError: null });
});
```

Deploy the game. The entry does nothing until a clock calls it, and nothing on the internet can call it: it has no address.

### The clock Worker

A folder of its own with three files (its own repository, or a folder beside the games).

**`src/index.ts`**, the whole Worker:

```ts
import { createClock } from "@nano133/nanoterra/clock";
export default createClock();
```

**`wrangler.jsonc`**, with one line in `services` for each game:

```jsonc
// The clock's Cloudflare setup. Docs: https://developers.cloudflare.com/workers/wrangler/configuration/
{
  "name": "my-clock",
  "main": "src/index.ts",
  "compatibility_date": "2026-10-01",

  // No address on the internet: no workers.dev name, no preview address, no route. The cron trigger needs none.
  "workers_dev": false,
  "preview_urls": false,

  // One log line for each game and each run (Workers Logs).
  "observability": { "enabled": true },

  // One line for each game. The binding's name is GAME_<NAME>; the service is the game's Worker name (the "name" of
  // the game's own wrangler.jsonc); the entry is the class that the game exports.
  "services": [
    { "binding": "GAME_MY_FIRST_GAME", "service": "my-first-game", "entrypoint": "Clock" },
    { "binding": "GAME_MY_OTHER_GAME", "service": "my-other-game", "entrypoint": "Clock" }
  ],

  // The account's one cron trigger for timed work: every 10 minutes.
  "triggers": { "crons": ["*/10 * * * *"] }
}
```

**`package.json`**, with two scripts:

```json
{
  "name": "my-clock",
  "private": true,
  "type": "module",
  "scripts": {
    "check": "wrangler deploy --dry-run --outdir dist",
    "deploy": "npm run check && wrangler deploy"
  }
}
```

Then install and deploy:

```sh
npm install @nano133/nanoterra
npm install --save-dev wrangler
npx wrangler login       # the first time
npm run deploy
```

`check` builds the Worker and reads the setup without a deploy. Wrangler prints the bindings, one line for each game
(`env.GAME_MY_FIRST_GAME (my-first-game#Clock)`). A deploy fails when a named Worker does not exist or has no `Clock` entry, so deploy a game with
its entry before you name it here. Keep `dist/`, `.wrangler/` and `node_modules/` out of git.

- **The names.** The clock finds its games by the binding's name: every binding that starts with `GAME_` is a game, and nothing else is. The rest
  of the name is the game's name in the log, in small letters with `-` for `_`: `GAME_MY_FIRST_GAME` is `my-first-game`.
- **To add a game later:** deploy the game with its `Clock` entry, add its line to `services`, `npm run deploy`.
- **To take a game out:** delete its line and deploy the clock. Give the game its own trigger again first if it still sells.

`createClock(options)` takes four options. A clock needs none of them.

| Option | Default | What |
|---|---|---|
| `prefix` | `"GAME_"` (`CLOCK_PREFIX`) | what the name of a game's binding starts with |
| `timeoutMs` | `25_000` (`CLOCK_TIMEOUT_MS`) | how long one game may take to answer before the run counts it as failed |
| `log` | `console.log` | gets each log line as JSON text |
| `runKey` | `"RUN_KEY"` (`CLOCK_RUN_KEY`) | the name of the secret that turns "Run now" on (see "Run now, by hand") |

What the path exports:

| Export | What |
|---|---|
| `createClock(options?)` | the clock Worker, `{ scheduled, fetch }` (`ClockWorker`): the default export of the clock's entry file. `scheduled` starts one run in the background (`ctx.waitUntil`) and returns at once; `fetch` is "Run now" and a plain 404 for everything else |
| `runClock(env, options?)` | one run, for a Worker of your own that does more than the clock: every game at the same time, the log lines, and the results (`Promise<ClockResult[]>`). A game's failure never makes it throw |
| `clockGames(env, prefix?)` | the games of the bindings, by name: `[name, binding][]` |
| `CLOCK_TIMEOUT_MS`, `CLOCK_PREFIX`, `CLOCK_RUN_KEY` | the three defaults: `25_000`, `"GAME_"`, `"RUN_KEY"` |
| `ClockTick` | the type of what a game's `tick()` answers, as far as the clock reads it: `{ scanError?: string \| null }` |
| `ClockResult` | the type of one game's result: `{ game, ok, ms, scanError?, error? }` |
| `ClockOptions`, `ClockGame`, `ClockContext` | the types of the options, of a game's binding (`{ tick() }`) and of the part of the Worker's context that the clock uses (`{ waitUntil }`) |

The path needs no type package. `env` is typed open (`unknown`), so the clock fits Cloudflare's `ExportedHandler` with any `Env` type of yours, or
with none.

### Moving a game that has its own trigger

The order matters when the game sells. In this order it is never without a timed job:

1. Deploy the game with its `Clock` entry. Its own trigger stays.
2. Add its line to the clock and deploy the clock. Run the clock by hand (see "Run now, by hand") and read the result.
3. The game now runs from both: its own trigger and the clock. That is safe. The scan claims a payment one time, and the pay screen already runs
   the same scan beside the timed job.
4. After a day of clean log lines, set `"triggers": { "crons": [] }` in the game's `wrangler.jsonc` and deploy the game.

**Read the game's Privacy page before a game gets a timed job for the first time.** A page that says "we keep this with no end date" becomes false
on the day the timed job starts to delete those rows. One of our own games had such a page: its three times changed on the day the clock got the game
(a sign-in request: 2 hours after its time ends; a sign-in record: 30 days at most; a limit counter: 1 day).

**If the account has no free trigger for the clock** (five games hold all five): move one game first that sells nothing yet. Take its trigger away
(step 4 for that game), then give the clock its trigger.

**The 5-minute offset.** During the days when games run from both, put the clock 5 minutes apart from them: `"crons": ["5-59/10 * * * *"]` in
the clock (minutes 5, 15, 25 …) while the games run at minutes 0, 10, 20 …. A late payment is then found in 5 minutes, not 10. When the games'
own triggers are off, set the clock back to `"*/10 * * * *"`.

### Run now, by hand

The clock has no address. For a trial, give it one for a few minutes:

1. Set `"workers_dev": true` in the clock's `wrangler.jsonc` and deploy.
2. Set a secret of 16 characters or more: `npx wrangler secret put RUN_KEY`. Make it with a random tool (`openssl rand -hex 32`); never type a word.
3. `curl -X POST https://my-clock.<your-subdomain>.workers.dev/run -H "Authorization: Bearer <the key>"`
4. Close it again: delete the secret (`npx wrangler secret delete RUN_KEY`), set `"workers_dev": false`, deploy.

The answer is the run's results:

```json
{"results":[{"game":"my-first-game","ok":true,"ms":213},{"game":"my-other-game","ok":true,"ms":287}]}
```

"Run now" is off unless the secret is set and has 16 characters or more. The request must be `POST /run` with `Authorization: Bearer <the key>`;
the key is compared in constant time. Without the secret, with a wrong key, with another method or another path, the answer is a plain `404`
("Not found"): a stranger cannot tell that a clock is there. The answer is never kept by a cache (`Cache-Control: no-store`) and never holds the key.

### The clock's log

Cloudflare dashboard, the clock's Worker, Logs. Each run writes one line for each game and one for the run:

```json
{"game":"my-first-game","ok":true,"ms":213}
{"game":"my-other-game","ok":true,"ms":9011,"scanError":"no node answered"}
{"game":"my-third-game","ok":false,"ms":25000,"error":"no answer in 25000 ms"}
{"run":"done","games":3,"failed":["my-third-game"],"ms":25004}
```

| Line | Meaning | What to do |
|---|---|---|
| `"ok":true` | The game's timed job ran. | Nothing. |
| `"ok":true` with `scanError` | The game ran, and its scan could not ask a Nano node. Nothing was credited; the next scan tries again. | Look at the game's nodes if it repeats. |
| `"ok":false` with `error` | The game's Worker threw, Cloudflare refused it (a limit), it has no `Clock` entry, or it gave no answer in 25 s. | Read the game's own log for the same minute. |
| `"failed":[...]` not empty | The same, for the whole run. | Filter the log on `failed` to see how often. |

`ms` is the time the game took to answer, as the clock saw it. A text in `scanError` or `error` is cut at 300 characters.

### What breaks, and what it costs

| Failure | Loss in Nano | What happens, and the check |
|---|---|---|
| The clock is down, or its trigger is gone | None | No game scans on a timer. A player who closed the pay screen early waits for the item. The pay screen's own check and the admin's "Check payments" still work. Check: the log has a `"run":"done"` line every 10 minutes. |
| One game fails every run | None | The other games run. That game's late payments wait. Check: `failed` in the log. |
| A game is deployed without its `Clock` entry | None | The clock logs `"ok":false` for it; a later deploy of the clock fails until the entry is back. |
| A game's `Clock` gets a second method that changes state | Depends on the method | Only your own Workers can call it, but keep the entry to one method: the clock should start work, not steer it. |
| The scan runs two times close together | None | The shop's scan claims each payment once (one upsert, and a unique payment hash: "The money rules"). Test this in your own game if you wrote the scan. |

### The clock's limits

- **31 games for one clock.** Cloudflare allows 32 Worker invocations for one request: the clock and 31 games. For more, make a second clock.
- **Each game's work has the game's own limits** (on Free: about 10 ms of CPU time and 50 subrequests for a call). A real timed job with no order
  waiting sits near that CPU line already, with or without a clock.
- **The clock uses 144 runs a day**, and each game gets 144 calls a day from it. The Free plan gives 100,000 requests a day.
- **25 seconds for a game to answer** (`CLOCK_TIMEOUT_MS`). After that the clock counts the game as failed for this run. The game's Worker may still
  finish.

### What was measured, and what was not tested

Before a real game moved, two throwaway Workers stood in for the clock and a game (2026-12-13, Workers Free):

| Question | What we saw |
|---|---|
| How heavy is a real timed job? | 8 to 10 ms of CPU time and 0.8 to 0.9 s of wall time, on two live games with no order waiting. |
| Whose CPU time pays for a game's work? | The game's. The clock used 0 to 5 ms while the games it called used about 1 s together. |
| Whose subrequest limit (50 on Free) pays? | The game's. One Worker alone stopped at 50 fetches. Through the clock, 7 games did 40 fetches each, 280 in one run. |
| Does a failing game stop the clock? | No. The call throws in the clock ("Worker exceeded CPU time limit."), the clock catches it and goes on. |
| Is the Free plan's 10 ms a hard cut? | No. A call with about 610 ms of CPU time passed; one with 1,425 ms failed. After heavy use Cloudflare refused that Worker for 20 s and more. Do not plan on the slack. |

With real games (the same day): five games answer one run in 0.2 to 0.4 s each.

Those numbers are from the clock Worker that this path was made from (the same code for a run, in a repository of its own). The path itself is held
by the package's tests in Node, and its build ran in Cloudflare's local runtime (workerd, with `wrangler dev`) against three games with a real
`WorkerEntrypoint` class.

**Not tested:** more than 7 games, a Durable Object alarm in place of the trigger, a schedule on a Workflow, and this path's build on a deployed
Worker (the six live games still run from the Worker it was made from).

### The other way, and why not

A plain service binding, with no `entrypoint`, can call `env.GAME.scheduled({ ... })`, and today that runs the game's own `scheduled` handler with
no change to the game. We saw it work. It is a remote call to the method named `scheduled` on the game's default export. Cloudflare's documentation
says that RPC needs a class that extends `WorkerEntrypoint`, and the type file has `scheduled()` on a binding only in its experimental part. So
nothing promises that it stays. A payment scan should stand on documented behaviour, and the named entry is 10 lines.

### Cloudflare's own pages

- [Workers limits](https://developers.cloudflare.com/workers/platform/limits/): 5 cron triggers on Free and 1,000 on Paid; CPU time; subrequests; 15 minutes for a timed run.
- [Service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/): 32 Worker invocations for one request.
- [Service bindings: RPC](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/rpc/): `WorkerEntrypoint`, the `entrypoint` field.
- [Cron triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)

## A game engine's web build: Unreal Engine or Unity (`/engine`, `/engine/body`; since 0.22.0, with this name since 0.25.0)

**The same bridge serves every engine that builds for the web.** It was made for Unreal Engine first, and this section says "Unreal" in most places. A Unity web
game uses the same two paths with no change: its game half is three files of the public starter
[nano133-com/nano-unity-starter](https://github.com/nano133-com/nano-unity-starter) (`NanoPage.jslib`, `NanoPage.cs`, `NanoBody.cs`) in place of the C++ plugin.
Before 0.25.0 the paths were `/unreal` and `/unreal/body`; those names are gone.

**Nano in an Unreal Engine game that runs in the browser.** Unreal Engine 5.9 can build a game for the web (WebAssembly and WebGPU; Epic calls the
target Experimental). In such a build the game is a canvas inside a web page. This package is JavaScript, and it runs in that page, over the canvas:
the shop, the pay sheet, the sign-in, the player's character. The game and the page must tell each other a few things. These two paths are the
**page's half** of that bridge:

```ts
import { stateLine, tellGame, onGame, readWhole, holdPointer } from "@nano133/nanoterra/engine";

tellGame(stateLine(wornLook(), sheetOpen));              // the page tells the game: "body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0"
onGame("round", (w) => ({ result: readWhole(w.result) }), (round) => { /* the game told the page: show it */ });
holdPointer(sheetOpen);                                  // a sheet of the page gets the pointer back from the game
```

**What it is not.** The package ships no C++ and no Unreal plugin. The **game's half** is the Nano Page plugin: the folder `Plugins/NanoPage` of the
public starter [nano133-com/nano-unreal-starter](https://github.com/nano133-com/nano-unreal-starter) (MIT). Copy that folder into your project. The
paths also do not serve the game, sell anything or sign anyone in: the shop is `/shop`, the sign-in is `/player-signin`, and the starter's `web`
folder is a whole example of a server for an Unreal web build.

**One line each way, never a command.** Two rules keep the bridge safe. They are the reason for its shape:

- **The page tells the game only how things look.** A player can type any line into the browser's console. So no word of a line may change a rule,
  a score or a speed.
- **The game tells the page only what already happened, for the page to show.** A player can make any event in the browser's console too. Never give
  a sale, a prize or a score on a line alone. A sale is the server's: the shop reads the Nano ledger.

### The two halves

```
the browser
  the page (Epic's own index.html, from the engine's build)
    the canvas            Unreal Engine: your game (WebAssembly, on a Worker thread)
    over the canvas       this package: the Looks sheet, the pay sheet, the sign-in sheet       your page's script
    between them          one line each way

  the page's half   @nano133/nanoterra/engine        tellGame(line)   ->  window.nanoPage.set(line)        ->  NanoPage::Poll(Line)
  (JavaScript)                                       onGame(name, …)  <-  'nano-game' window event         <-  NanoPage::Tell(Line)
                    @nano133/nanoterra/engine/body   startBody(look)  ->  window.nanoPage.body(bytes)      ->  UNanoBodyComponent
                                                     each frame       ->  window.nanoPage.pose(floats)         (draws the body)
                                                     each frame       <-  window.nanoPage.motion()

  the game's half   Plugins/NanoPage (C++, from nano133-com/nano-unreal-starter; not in this package)
```

The plugin puts `window.nanoPage` on the page when the game starts (`NanoPage::Install()`), and then sends the window event `nano-page`. That is some
seconds after your page's script runs, so `tellGame` keeps the line until then.

The game's thread is a Worker in the browser, and the page is on the browser's main thread. A call that waits across the two stops the game. So
neither side waits for the other: each writes into a buffer in the game's memory and sets a flag, and the other reads when the flag is set (the
plugin's `NanoPage.h` says so, and `NanoPage.cpp` does it).

### What you need

| What | Where from |
|---|---|
| An Unreal Engine 5.9 project in C++ that builds for the web | The steps are a guide: [Put an Unreal Engine 5.9 game on the web](https://nano133.com/guides/put-an-unreal-game-on-the-web). The starter's README lists the computer and the programs. |
| The Nano Page plugin | Copy `Plugins/NanoPage` from the [starter](https://github.com/nano133-com/nano-unreal-starter) into your project's `Plugins` folder. |
| A page script | A JavaScript module of your own that the game's page loads. See "Where the page lives". |
| `three` | Only for the player's character (`/engine/body`). The bridge needs none. |

**In the project**, three small changes name the plugin (the starter's files show each one):

```jsonc
// MyGame.uproject: the plugin, and the engine plugin that draws the body
"Plugins": [
  { "Name": "ProceduralMeshComponent", "Enabled": true },
  { "Name": "NanoPage", "Enabled": true }
]
```

```cs
// Source/MyGame/MyGame.Build.cs: add the two modules to PublicDependencyModuleNames
"ProceduralMeshComponent", "NanoPage"
```

```ini
; Config/DefaultGame.ini, under [/Script/UnrealEd.ProjectPackagingSettings]: only for the player's character. The plugin's
; code loads its two materials by name, so nothing else tells the cook to take them.
+DirectoriesToAlwaysCook=(Path="/NanoPage/Materials")
```

**Where the page lives.** The game's page is Epic's own `index.html`, a file of the packaged build. Your script is one more module on that page. The
starter's server (a Cloudflare Worker, its `web` folder) reads the page from a bucket and adds two tags to its `<head>`: a stylesheet and
`<script type="module" src="/shop/shop.js"></script>`. So a new engine build needs no change to the script, and the script's build never needs the
engine. Any server can do the same, but it must send what the engine needs: the starter's README says that the page must be cross-origin isolated
(`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`) or the engine does not start. This package does not send
headers for an Unreal page: copy the starter's `web/src/shared/security.ts`, or write your own.

### Install for an Unreal game

```sh
npm install @nano133/nanoterra          # the bridge: /engine
npm install @nano133/nanoterra three    # with the player's character: /engine/body
```

**Why two paths.** `three` is an optional peer dependency of this package (`>=0.174.0`), as it is for `/character`. `/engine` imports no Three.js
and no other code of the package: 0.9 kB. A game that shows its own character loads that and nothing more. `/engine/body` is the part that draws the
kit's character: it imports Three.js and the character's builder (22.0 kB without Three.js). In the starter's build that chunk, with Three.js in it,
is 395 kB (99 kB gzip). Load it with `import()` after the game is on the page, so that it never slows the first screen. A test of the package proves
that `/engine` loads with Three.js refused, and that the same loader stops `/engine/body`.

### The least that works

**In the game (C++).** Once, when the game starts, and then each frame:

```cpp
#include "NanoPage.h"

// Once (the starter: its game mode's InitGame; a BeginPlay is as good). A second call does nothing.
NanoPage::Install();

// Each frame, on the game thread: the page's newest line.
FString Line;
if (NanoPage::Poll(Line))
{
	FColor Body;
	if (NanoPage::Color(Line, TEXT("body"), Body)) { /* paint the character */ }
	FString Hat;
	if (NanoPage::Word(Line, TEXT("hat"), Hat)) { /* "cap", "beanie", "crown", "tophat", or "none" */ }
	const bool bSheetOpen = NanoPage::Flag(Line, TEXT("sheet"));   // a sheet of the page is over the game: wait
}

// When something happened:
NanoPage::Tell(TEXT("round result=1 seconds=12.5"));
```

The plugin works in a web build only. On every other platform each call does nothing, so the same game still builds for a desktop.

**In the page (your script):**

```ts
import { holdPointer, onGame, readWhole, stateLine, tellGame } from "@nano133/nanoterra/engine";

let sheetOpen = false;
function showInGame() {
  holdPointer(sheetOpen);
  tellGame(stateLine(wornLook(), sheetOpen));            // safe before the game has started
}
showInGame();                                            // at the start, and again after every change

// A line of your own game. "round" and its words are an example: your C++ chooses them.
type Round = { result: number; seconds: number };
onGame("round", (w): Round => ({ result: readWhole(w.result), seconds: Number(w.seconds) || 0 }), (round) => {
  // Show it. A round's result is for the screen only: never give a prize or a sale on it.
});
```

`wornLook()` stands for your page's own choice: see "A look from the shop to the character".

### The line of state: the page tells the game

One line of words, each `key=value`, with one space between two words. The page sends the whole state each time: there is no "change" message.

```
body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0
body=4aa8ff hat=none sheet=1
```

| Rule | Why |
|---|---|
| The newest line wins. | The game reads the line once a frame (`Poll`). A line that came between two frames is gone, and that is right: it is state. |
| A line sent twice changes nothing. | Send it whenever something may have changed. |
| Printable ASCII, 255 characters at most (`STATE_LIMIT`). | The plugin writes `?` for any other character and cuts a longer line. |
| The words are your game's own. | The plugin's `Word`, `Color` and `Flag` read one word each. A word that the game does not know is left out. |
| Every word is a fact about how things look, or about the page. | A player can type `window.nanoPage.set("…")` in the console. |

`stateLine(look, sheetOpen)` writes the line for an outfit of this package's looks (`/looks`: `change.body`, `change.hat`, `change.hatColor`):

| Word | Value | From |
|---|---|---|
| `body` | six hex digits in lower case, no `#` | `look.change.body`. A text that is not `#rrggbb` is said as `4aa8ff`, the first body colour of the admin's look editor. |
| `hat` | `cap`, `beanie`, `crown`, `tophat` (the package's `HATS`) or `none` | `look.change.hat` |
| `hatcolor` | six hex digits; only with a hat | `look.change.hatColor`. With no colour, or one that is not `#rrggbb`: `ffffff`. |
| `sheet` | `1` or `0` | a sheet of the page is open: the game waits |

```ts
stateLine({ change: { body: "#3ddc97", hat: "cap", hatColor: "#1C6E4F" } }, true);   // "body=3ddc97 hat=cap hatcolor=1c6e4f sheet=1"
stateLine({ change: { body: "#4AA8FF" } }, false);                                   // "body=4aa8ff hat=none sheet=0"
```

A game with words of its own adds them to the line: ``tellGame(`${stateLine(look, open)} trail=ember`)``. Keep the whole line at 255 characters or fewer.

`tellGame(state)` keeps the newest line. With the game on the page it calls `window.nanoPage.set` at once. With no game yet it waits for the
`nano-page` event and gives the game the newest line then.

### The lines of the game: the game tells the page

A name, then words of `key=value`:

```
round result=1 seconds=12.50 crates=0
worn body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0
body ok=1 toon=10596 ink=8940 bones=28
```

The plugin's `NanoPage::Tell(Line)` takes printable ASCII, 200 characters at most (`TOLD_LIMIT`; it writes `?` for another character and cuts the
rest). The lines wait in a short queue in the game (past 64 waiting lines the oldest is dropped), and the page takes them every 16 ms. Each line
arrives as a window event named `nano-game`, with the line as the event's `detail`, in the order told.

```ts
import { onGame, readColor, readFlag, readLine, readWhole } from "@nano133/nanoterra/engine";

readLine("round result=1 seconds=12.50 crates=0");
// { name: "round", words: { result: "1", seconds: "12.50", crates: "0" } }

const stop = onGame("round", (w) => ({ result: readWhole(w.result), crates: readWhole(w.crates) }), (round) => { /* show it */ });
stop();   // stops the listening
```

`onGame(name, read, heard)` hears only the lines with that name. `read` makes a value of the words; `heard` gets the value. The newest value is also
on `<html data-game-NAME>` as JSON (for a name of small letters, digits and dashes), so a test that drives a browser can read what the game said.

A line is another program's text, so the three readers of a word never throw. They mirror the plugin's `Word`, `Color` and `Flag`:

| Reader | Takes | Anything else |
|---|---|---|
| `readWhole(word)` | a whole number, as `3` or `-1` | `0` |
| `readColor(word)` | six hex digits: the answer is in lower case, with no `#` | `null` |
| `readFlag(word)` | exactly `1`: `true` | `false` |

Two lines have a reader in the package:

| Reader | The line | Who tells it |
|---|---|---|
| `onBody(heard)` | `body ok=1 toon=10596 ink=8940 bones=28` (the game took the page's body: its counts of vertices and bones), or `body ok=0 toon=0 ink=0 bones=0` (it let the body go, or refused it) | The plugin's body component. |
| `onWorn(heard)` | `worn body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0`: the words of `stateLine`, said back, with `none` for no colour. `heard` gets `{ body, hat, hatColor, sheet }`. | **Your game's C++, not the plugin.** One `Tell` after the game took a look. |

The starter's game tells `worn` so that a test can see that the look arrived:

```cpp
NanoPage::Tell(FString::Printf(TEXT("worn body=%s hat=%s hatcolor=%s sheet=%d"), *BodyHex, *HatWord, *HatHex, bSheetOpen ? 1 : 0));
```

`hat` in `onWorn`'s answer is the game's word as it came. Show a word of a line as text, never as HTML.

### A look from the shop to the character

The whole path of a look that a player buys, with the part of the package that does each step:

| Step | Where | What |
|---|---|---|
| 1. The player buys a look | `/shop/panel` (`mountShop`) and the server's `/shop` | The pay sheet, the payment check on the Nano ledger. No part of this is the bridge's. |
| 2. The player owns it | the server: `GET /api/me` in the starter gives `owned`, the ids of the looks | `mountShop` calls your `onOwned(lookId, look)` when a paid order gave the look. |
| 3. The player wears it | your page: the starter keeps the worn look's id in `localStorage` | Wear a look only while the player owns it, or it is free. |
| 4. The page says it | `stateLine(look, sheetOpen)`, then `tellGame(line)` | `body=3ddc97 hat=cap hatcolor=1c6e4f sheet=0` |
| 5. The game reads it | the plugin: `NanoPage::Poll`, then `Color`, `Word`, `Flag` | Your C++ paints the character and gives it the hat. |
| 6. The game says it back (optional) | your C++: `NanoPage::Tell("worn …")`; the page: `onWorn` | For a test, and for nothing else. |

```ts
import { checkLooks, isOutfit, type Change, type Look } from "@nano133/nanoterra/looks";
import { mountShop } from "@nano133/nanoterra/shop/panel";
import { holdPointer, stateLine, tellGame } from "@nano133/nanoterra/engine";
import list from "../looks.json" with { type: "json" };

type Outfit = Look & { change: Change };
const LOOKS = checkLooks(list);
const OUTFITS: Outfit[] = LOOKS.filter(isOutfit);
const FREE = OUTFITS.find((l) => l.priceUsd === 0)!;      // checkLooks makes sure that there is one free outfit

let me = { signedIn: false, owned: [] as string[] };      // from your server (the starter: GET /api/me)
let chosen = FREE.id;                                     // the player's choice (the starter keeps it in localStorage)
let sheetOpen = false;

/** The look that the player wears: the one they chose, while they own it; else the free one. */
function wornLook(): Outfit {
  const look = OUTFITS.find((l) => l.id === chosen);
  return look && (look.priceUsd === 0 || me.owned.includes(look.id)) ? look : FREE;
}

/** Tells the game what to show, and that it waits while a sheet is open. Call it after every change. */
function showInGame() {
  holdPointer(sheetOpen);
  tellGame(stateLine(wornLook(), sheetOpen));
}

function wear(look: Look) {
  if (!isOutfit(look)) return;
  chosen = look.id;
  showInGame();
}

mountShop(document.body, {
  looks: LOOKS,
  owned: () => me.owned,
  signedIn: () => me.signedIn,
  worn: (look) => wornLook().id === look.id,
  wear,
  onOwned: (lookId, look) => { me = { ...me, owned: [...me.owned, lookId] }; wear(look); },   // a paid order gave this look
  onOpen: () => { sheetOpen = true; showInGame(); },
  onClose: () => { sheetOpen = false; showInGame(); },
});
showInGame();
```

`examples/engine-page.ts` in the package is this page script whole, with a line of the game's own and the kit's character. The package's tests
type-check it against the package's own types. The starter's `web/src/client/main.ts` is the same shape with a sign-in sheet and an account menu.

**The check in step 3 is for honesty of the screen, not for safety.** A player can type any `body=` and `hat=` into the console and see that look on
their own screen. That costs nobody anything, because a look changes no rule. What must stay on the server is the sale, and it does: the shop gives a
look only for a payment that it found on the ledger.

A game with the kit's character (the next sections) gives the look to the body too: the body colour is the shirt (`body.set({ record, shirt:
look.change.body })`), and the hat stays the game's own mesh on the head's frame.

### The pointer and the sheets

The engine holds the pointer while the player looks around (pointer lock). A sheet of the page needs it back, and a click in the canvas must not take
it again while the sheet is open.

```ts
holdPointer(true);    // a sheet opened: the engine's page stops asking for the pointer, and the pointer is free now
holdPointer(false);   // the last sheet closed: the next click in the canvas takes the pointer again
```

`holdPointer(sheetOpen)` sets the engine page's own switch, `Module.ueWebPage.wanted`, to `!sheetOpen`. With `true` it also calls
`document.exitPointerLock()` when an element holds the pointer. With `false` it never takes the pointer for the game: the player's next click does.
On a page with no such switch it only gives the pointer back. The starter's source names the switch as a hook of the engine's own page (its
`PageContract.md`, "Page hooks a game may use"); it is the engine's, not this package's, and another engine version may not have it.

Tell the game too (`sheet=1` in the line), so that the game waits. The starter's game pauses on `sheet=1`. A paused game must still hear the page say
`sheet=0`: the actor that calls `Poll` must tick while the game is paused (the starter: `PrimaryActorTick.bTickEvenWhenPaused = true`).

Count every sheet. The starter's `sheetOpen` is true while the shop, the sign-in sheet or its account menu is open.

`sheetsOpen()` from `/input` counts them for you (since 0.29.0): the kit's sheets and the page's own, each with `sheetOpened`.
Call `listenPad()` once on the page, and the kit's sheets move with a pad while the engine reads the pad in play. The engine hears a controller press a
few frames after the page does, so the press that closes a sheet must not reach the game: tell the game `gameWaits()`, not the count (since 0.36.0).

```ts
import { gameWaits, onGameWaits, onSheets, sheetsOpen } from "@nano133/nanoterra/input";

onSheets((n) => holdPointer(n > 0));                              // the page's pointer: the true count
onGameWaits((waits) => tellGame(stateLine(wornLook(), waits)));   // the game: true until the button that closed the sheet is up, and 100 ms more
// and at every change of the look: tellGame(stateLine(wornLook(), gameWaits()))
```

### The player's character (`/engine/body`)

A player who arrives from Nanoterra brings a character (a `record`: see "The record"). This path builds that character in the page, with the
package's own code, and the game draws it. The game has no copy of the character's code: the page sends the finished shapes once, and then a pose
(one matrix a bone) each frame.

**In the game**, the plugin's component on the player's actor:

```cpp
#include "NanoBodyComponent.h"

// On the player's actor. Its place is at the FEET (for a Character: the bottom of the capsule).
NanoBody = CreateDefaultSubobject<UNanoBodyComponent>(TEXT("NanoBody"));
NanoBody->SetupAttachment(GetCapsuleComponent());
NanoBody->Height = 180.f;   // centimetres: the height that the kit's first body gets in your game
```

`NanoBody->Head()` is the frame of the head, for a hat. `NanoBody->OnBody` fires after each body that the component took (true) or let go (false): a
game hides or shows its own character there. With no body from the page the component draws nothing, and the game shows its own character.

**In the page**, after the game is there:

```ts
import { onBody, whenGameIsThere } from "@nano133/nanoterra/engine";
import type { Body } from "@nano133/nanoterra/engine/body";

let body: Body | null = null;

whenGameIsThere(() => {
  void import("@nano133/nanoterra/engine/body")           // Three.js loads now, not with the first screen
    .then(({ startBody }) => {
      body = startBody({ record: null, shirt: "#4aa8ff" });   // the kit's first body, at once
      body?.set({ record: playerRecord, shirt: null });       // then the player's own, when you have it
    })
    .catch(() => { /* the game keeps its own body */ });
});

onBody((shown) => { /* { ok: 1, toon: 10596, ink: 8940, bones: 28 }: the game shows the page's body */ });
```

| Call | What it does |
|---|---|
| `startBody(first, options?)` | Builds the character (`quality: "high"`), gives the game its shapes and starts the frames. `null` when the game has no room for a body: `window.nanoPage` is not there yet, the build has no body calls, or the first record is not whole. The game then keeps its own body. |
| `body.set({ record, shirt })` | Another body or another colour. `record` is the player's character, or `null` for the kit's first body. `shirt` is a `"#rrggbb"` colour painted over the record's shirt (the worn look's body colour), or `null` for the record's own. The game gets the shapes again in both cases: the colours are in them. A record that is not whole (`recordProblem`) changes nothing and answers `false`. `true`: `window.nanoPage.body` took the bytes. |
| `body.wave()` | The kit's wave. |
| `body.stop()` | Takes the body away: the page gives the game an empty body, the game shows its own again, and the frames end. |
| `options.head` | `{ lift?, scale? }`: the head's frame that the game gets after the bones (the plugin's `Head()`). It is the kit's head socket (round the middle of the head), lifted by `lift` (default `HEAD_LIFT`, 0.3: the top of the head) and made `scale` times larger (default 1). The starter's hats are made for a smaller head, and it gives `{ head: { scale: 0.42 / 0.34 } }`. |
| `options.frames` | Since 0.25.0. More of the kit's sockets as frames, after the head's and in this order: `["hand"]` (the right hand's grip: a held thing stands along its +Y, which points the way the body faces), `"back"`. The game gets one matrix more for each. Default: none. |
| `options.ink` | Since 0.25.0. `false`: no ink hull, and the kit's shapes at quality "low", for a game that is not drawn in the toon look. The bytes are about half the size. Default `true`. |

Each frame (`requestAnimationFrame`) the page reads `window.nanoPage.motion()` (the game says how the actor moves: metres a second over the ground,
in the air or not, metres a second up), moves the character with the kit's own walk, run and jump, and writes the pose. It sets the
character's `reducedMotion` from the browser's `prefers-reduced-motion`.

**A body is a drawing and nothing more.** It has no collision and no mass. Keep the actor's collider, weight, speed and jump the same for every
body, so that a player's choice of body never changes a rule.

**The bytes** (`bodyBytes(parts, options)`; little-endian; the plugin's reader is `NanoSkin.cpp`):

| Part | What |
|---|---|
| 16 fields of 4 bytes | `RBD1`, the byte count, the bones, the toon vertices, the ink vertices, the height of the kit's first body in centimetres (229), the ink line's width in pixels, the ink's colour (3 floats, linear), 6 spare |
| the toon mesh | places (3 floats a vertex), normals (3 floats), colours (4 bytes: sRGB and 255), bones (2 bytes), the first bone's weight (1 byte; the second bone has the rest) |
| the ink hull | places, normals, bones, weight |

Each run of bytes ends on a multiple of 4. Three vertices are one triangle, in the order given. Every change of space is done in the page, so that
the game only copies numbers: Three.js has x to the character's left, y up, z forward, in metres; the engine has X forward, Y to the right, Z up, in
centimetres. The kit's flat shadow disc is left out: the engine casts a real shadow.

**The pose** (`writePose(out, skeleton, frames, scratch)`): the count of matrices, then 12 numbers a matrix (three rows of a 3 x 4, in the engine's
space; `writeMatrix` writes one). One matrix for each bone, then one for the head's frame. A bone's matrix moves a vertex from its place at rest to
its place in the pose. A test of the package holds this against Three.js itself: for five characters in a walk and a wave, every vertex that the
numbers give is within 0.2 cm of where Three.js draws it.

| Limit | Number | Where |
|---|---|---|
| The bones of a body | 96 (`MAX_BONES`); the kit's bodies have 28, and a look may add a few | `NanoSkin.h`; `bodyBytes` throws a `RangeError` for more |
| The vertices of a mesh | 90,000 (`MAX_VERTICES`) | the same |
| The bytes of a body | 4 MiB (`window.nanoPage.bodyLimit`); the kit's first body is 569,920 bytes | `NanoPage.cpp`; a larger body is not sent |
| The matrices of a pose | 100 (`window.nanoPage.poseLimit` is 1 + 12 × 100 numbers) | `NanoPage.cpp`; a pose that does not fit is not sent |

The game checks all of it again: the page is another program. It reads every count against the byte count before it reads anything, and it takes a
pose only when every number in it is finite.

### What the paths export

`@nano133/nanoterra/engine` (no Three.js):

| Export | What |
|---|---|
| `tellGame(state)` | tells the game the line of state; it waits for the game |
| `stateLine(look, sheetOpen)` | the line for an outfit's `change` and the sheet |
| `onGame(name, read, heard)` | hears the game's lines of one name; the answer stops the listening |
| `onWorn(heard)`, `onBody(heard)` | the readers of the lines `worn` and `body`; the types `Worn` and `BodyShown` |
| `readLine(told)` | a line as `{ name, words }` |
| `readWhole(word)`, `readColor(word)`, `readFlag(word)` | the readers of one word |
| `whenGameIsThere(ready)` | calls `ready` once the game put `window.nanoPage` on the page (at once, when it is there already) |
| `holdPointer(sheetOpen)` | the pointer, for a sheet of the page |
| `STATE_LIMIT`, `TOLD_LIMIT` | 255 and 200: the plugin's two line lengths |

`@nano133/nanoterra/engine/body` (Three.js):

| Export | What |
|---|---|
| `startBody(first, options?)` | the player's body; the types `Body`, `BodyLook` and `StartBodyOptions` |
| `HEAD_LIFT` | 0.3: from the head socket to the top of the head |
| `bodyBytes(parts, options)` | a character's two skinned meshes as the bytes above; the types `BodyParts` and `BodyBytesOptions` |
| `writePose(out, skeleton, frames, scratch)`, `writeMatrix(out, at, elements, scale?)` | the pose, and one matrix of it |
| `corners(mesh, flip, skip)` | the vertices of a mesh in the order that the game gets them |
| `BODY_MAGIC`, `HEADER_FIELDS`, `MAX_BONES`, `MAX_VERTICES`, `MATRIX_FLOATS`, `TOON_FLIP` | the numbers of the format |

A game that only uses `startBody` needs none of the lower rows. They are there for a game that builds the body's frames itself.

### Test it

**In the browser's console, with the game running.** These test the game's C++ alone:

```js
typeof window.nanoPage                                                // "object": the plugin is installed. "undefined": see "What breaks".
window.nanoPage.set("body=ff8a3d hat=cap hatcolor=1c6e4f sheet=0");   // the character changes at once
addEventListener("nano-game", (e) => console.log(e.detail));          // every line that the game tells
document.documentElement.dataset.gameWorn                             // the newest "worn", as JSON (with onWorn in the page)
window.nanoPage.body(new Uint8Array(0));                              // takes the page's body away: the game shows its own
```

**In your page's tests, with no engine.** A stand-in for the game is one object and two events. This is how the package's own tests do it:

```ts
import { onGame, readWhole, stateLine, tellGame } from "@nano133/nanoterra/engine";

const got: string[] = [];
tellGame(stateLine({ change: { body: "#ff8a3d" } }, false));          // before the game: it waits
window.nanoPage = { set: (state: string) => void got.push(state) };   // the game starts…
window.dispatchEvent(new CustomEvent("nano-page"));                   // …and says so
// got is ["body=ff8a3d hat=none sheet=0"]

const rounds: number[] = [];
onGame("round", (w) => readWhole(w.result), (result) => void rounds.push(result));
window.dispatchEvent(new CustomEvent("nano-game", { detail: "round result=1 seconds=12.5" }));   // the game tells a line
// rounds is [1], and <html data-game-round> is "1"
```

**Hold the two halves together.** The words of a line are in two languages, and nothing but a test keeps them the same. The starter has such tests
(`web/test/page.test.ts`, `web/test/body.test.ts`): they read the game's C++ as text and check that every word that the page reads is a word that
the C++ writes, that the page's line names only words that the C++ reads, and that the numbers of the body's format (`BODY_MAGIC`, `MAX_BONES`,
`MAX_VERTICES`, `MATRIX_FLOATS`) are the plugin's. Copy them when you copy the plugin.

### What breaks, and the check

| What you see | The cause | The check |
|---|---|---|
| `window.nanoPage` is `undefined` for some seconds after the page loads | Nothing is wrong. The game puts it there when it starts. | Use `tellGame` and `whenGameIsThere`; never call `window.nanoPage` from the page's own start. |
| `window.nanoPage` stays `undefined` | The game never called `NanoPage::Install()`, or the plugin is not in the build. | The console: `typeof window.nanoPage`. The project: the three changes of "What you need". |
| The game does not show the look | The game's C++ reads other words than the page writes, or it does not call `Poll` each frame. | The console: `window.nanoPage.set("body=ff0000 hat=none sheet=0")`. If that works, the fault is in the page; if not, in the C++. |
| A `?` in a line, or a line that ends early | A character that is not printable ASCII, or a line over 255 characters (200 for a line of the game). | A test: `/^[\x20-\x7e]*$/` and `length <= STATE_LIMIT` for every look of `looks.json`. |
| The page never hears a line of the game | The line's first word is not the name that `onGame` got (the two are compared exactly). | The console: `addEventListener("nano-game", (e) => console.log(e.detail))`. |
| A line of the game is missing after many at once | More than 64 lines waited: the oldest is dropped. | Tell a fact when it happens, not each frame. |
| The game stays paused after a sheet closed | The actor that calls `Poll` does not tick in a pause. | `bTickEvenWhenPaused = true` on it. |
| A click in the canvas takes the pointer while a sheet is open | `holdPointer(true)` was not called for that sheet, or the page has no `Module.ueWebPage`. | The console: `Module.ueWebPage`. |
| `startBody` answers `null` | It ran before the game was there; or the game's build has no body calls; or the first record is not whole. | Call it inside `whenGameIsThere`. The console: `typeof window.nanoPage.body`. |
| `startBody` answers a body, and no body shows | No `UNanoBodyComponent` on the player's actor: nothing takes the bytes, and no `body` line comes. Or the game refused the bytes: it tells `body ok=0`, and its log says why. | `onBody`, or `<html data-game-body>`. |
| The body has no ink line, and not the toon look | The cook left the plugin's two materials out. | The `+DirectoriesToAlwaysCook` line of "What you need". |
| The hat is too large or too small | The hat's mesh is made for another head. | `options.head.scale`: the page builds in a second, the engine does not. |
| The ink line is too wide or too thin | The page's first `<canvas>` is not the engine's. | The engine's canvas must come first in the page. |
| A player wears a look that they did not buy | They typed the line in the console. | Nothing to fix: a look changes no rule. Never read a line to decide a sale, a prize or a score. |

### The bridge's limits

- **Unreal Engine 5.9.0, a C++ project.** The plugin and the starter were made for that. Another engine version and a Blueprint-only project are not
  tested.
- **One game on one page.** The bridge keeps one line of state, for the one `window.nanoPage`.
- **Lines are short ASCII text**: 255 characters to the game, 200 to the page. There is no channel for a file, a picture or JSON, and none is planned:
  a narrow bridge is the point. (The engine's own `window.ueExec` runs any console command, and the plugin's notes say that Epic leaves it out of a
  Shipping build for that reason.)
- **The page's line is state, not a queue.** The game sees the newest line only.
- **The body is the kit's character only**, at quality `"high"`, with a shirt colour. Worn things on the kit's sockets (`setWorn`) and the emotes are
  not sent to the game. A hat is the game's own mesh on the head's frame.
- **The first `<canvas>` of the page is taken as the engine's**, for the ink line's width.
- **The pose is written in `requestAnimationFrame`.** A browser runs no such frame for a hidden tab, so the body stands while the tab is hidden.
- **Which way round a triangle goes** (`TOON_FLIP`) was measured in the engine's web build, not reasoned. Another renderer may need the other way.

### What was tested, and what was not

| What | How |
|---|---|
| The bridge: the line that waits, the newest line, the readers, the attribute, the pointer | 17 tests of the package, in Node, with a stand-in for the game in a fake DOM (happy-dom) |
| The bytes and the pose | 17 tests: the format read back as the plugin's header says, and the pose against Three.js itself for five characters |
| `startBody` | 13 tests, with a stand-in for `window.nanoPage` and frames run by hand |
| The starter on these paths | A copy of the starter's `web` folder, with its own bridge and body files replaced by imports of these paths: its type checks, its tests (they read the plugin's C++) and its build pass |

**Not tested:** these paths' own build in a browser with a real engine build. The code was moved from the starter's `web` folder (the starter's
`LEARNED.md` describes it in the engine's web build). Some things changed on the way, and each has a test in Node only. The `nano-page` listener
starts at the first `tellGame`, not when the file loads. `onGame` writes the attribute with `setAttribute` and answers a function that stops the
listening. `readColor` takes hex digits of both cases. The head's scale is an option with the default 1. The changelog of 0.22.0 lists every one.
Also not tested: a phone, a browser other than the ones the starter names, a second engine version, a Blueprint-only project, and a page that is not
Epic's own `index.html`.

### Links

- The starter, with the plugin and a whole server: [nano133-com/nano-unreal-starter](https://github.com/nano133-com/nano-unreal-starter). Its
  `LEARNED.md` lists what went wrong in two Unreal web games, with the cause and the fix of each fault.
- The guide to the engine's web build: [Put an Unreal Engine 5.9 game on the web](https://nano133.com/guides/put-an-unreal-game-on-the-web).
- The guide to the shop in such a game: <https://nano133.com/guides/sell-looks-in-an-unreal-web-game>.
- In this README: "The shop" (the Looks sheet, the pay sheet, the server), "The looks ladder" (`looks.json`), "The character" and "The record" (what
  `/engine/body` builds), "The player's sign-in".

## The colour tokens of the panels (since 0.17.1)

Every sheet and panel of the package reads the same `--n133-*` tokens (each list above names its own), each with a `--n133-dark-*` twin for the dark
theme. **The admin panel is the one exception since 0.21.0:** it reads none of them (its themes and its main key replace them: see "Themes"), and the
admin's sign-in, drawn in its gate, reads none either. The dark gem colour has two jobs, and since 0.17.1 each job has a token of its own, so a light sheet can pass 4.5:1 both ways. A game that sets
neither of the new tokens sees no change: each defaults to the value it had.

**The base tokens.** The shop's sheets and the player's sign-in sheet read these. The first comment of each stylesheet has that sheet's own list
(`src/shop/panel/style.css`, `src/player-signin/panel/style.css`); the pay sheet's skin tokens (`--n133-display`, `--n133-edge`, `--n133-key-radius`
and the others) are in "The pay sheet".

| Token | What it paints | Default (light; dark) |
|---|---|---|
| `--n133-ink` | the text | `#16202e`; `#e7edf5` |
| `--n133-ink-soft` | the quieter text | `#4a5568`; `#a9b5c5` |
| `--n133-paper` | a sheet's background | `#ffffff`; `#171f2b` |
| `--n133-ground` | a well inside a sheet (a tile, the address) | `#eef2f7`; `#0f151e` |
| `--n133-line` | the thin lines and the keys' edges | `#dbe4ee` (the sign-in: `#d3dce7`); `#34415a` |
| `--n133-gem` | the main colour as a fill | `#20c9a6`; `#20c9a6` |
| `--n133-on-gem` | the text on a `--n133-gem` fill | the shop `#062b23`, the sign-in `#ffffff`; `#062b23` |
| `--n133-sun` | the shop's Buy key | `#ffd23f`; `#ffd23f` |
| `--n133-on-sun` | the text on the Buy key | `#3a2a00`; `#3a2a00` |
| `--n133-warn` | the shop's test stamp | `#d6223b`; `#ff5d73` |
| `--n133-radius` | a sheet's corners | `18px` |
| `--n133-font` | the font | the system's |

Each colour has a twin for the dark theme with `dark-` in its name (`--n133-dark-ink`, `--n133-dark-paper`, …). **Where to set them:** on `:root`,
or on any element that holds the sheets. A sheet reads a token from its own parents, and `mountShop` and `mountPlayerSignin` put a sheet where their
first argument says (often `document.body`): a token set on an inner element of the game (`#app`) does not reach a sheet that is mounted on the body.
A game with one colour scheme holds every sheet to it with `data-n133-theme="light"` (or `"dark"`) on the page's `<html>`; else the device's
setting chooses.

**The gem's two jobs.**

| Token | What it paints | Default |
|---|---|---|
| `--n133-gem-dark` | a FILL (the passkey's row, the main keys, a chosen Settings key), and the edges, the focus rings, a switch, a slider and the pay sheet's time bar | `#0e8a72` (dark `#3fd8b6`) |
| `--n133-on-gem-dark` | the TEXT on a `--n133-gem-dark` fill | `--n133-on-gem` (the friends panel: `#ffffff`, as before) |
| `--n133-gem-text` | the gem colour as TEXT on the paper or the ground: a link, "Signed in as", the worn ✓, the friends' invite line | `--n133-gem-dark` |
| `--n133-on-gem` | the text on a `--n133-gem` fill (the shop's main keys, the emote wheel's chosen place) | per sheet, as before |

Where each new token is used:

- `--n133-on-gem-dark`: the player's sign-in sheet (`.n133s-pk`, the passkey's row; `.n133s-primary`, the main keys; in the light
  theme only: the dark theme fills them with `--n133-dark-gem` and writes `--n133-dark-on-gem`); the options panel (`.n133o-seg-key[aria-checked="true"]`,
  a chosen choice; `.n133o-keycap[aria-pressed="true"]`, a key being set; `.n133o-primary`); the friends panel (`.n133f-primary`; `.n133f-badge.is-online`).
- `--n133-gem-text`: the player's sign-in sheet (`a:not(.n133s-btn)`: "open a wallet", "open Nautilus on this computer" and the other links; `.n133s-done`,
  "Signed in as nano_…"); the shop (`.n133s-look-worn` ✓); the friends panel (`.n133f-invite`). (The admin panel's marks and the admin's sign-in read it
  from 0.17.1 to 0.20.1.)
- Unchanged, on `--n133-gem-dark`: every edge, focus ring and outline; the options' switch, slider and key-cap edges; the shop's time bar; the connect
  screens (their main key is a `--n133-gem` fill with `--n133-on-gem` text, and `--n133-gem-dark` is only its edge and the focus ring); the emote wheel.

For example, a light sheet with a gold fill and navy text on it, and a darker gold for the links:

```css
:root {
  --n133-gem-dark: #b07a10;       /* the fill */
  --n133-on-gem-dark: #121b33;    /* navy on the gold fill */
  --n133-gem-text: #7a5208;       /* a darker gold, as text on the cream sheet */
}
```

## Moving from the three old packages

| Before | Now |
|---|---|
| `npm i @nano133/character` | `npm i @nano133/nanoterra three` |
| `import { createCharacter } from "@nano133/character"` | `import { createCharacter } from "@nano133/nanoterra/character"` |
| `import { defaultLook, isLook, LOOK_PARTS } from "@nano133/character"` | `import { defaultLook, isLook, LOOK_PARTS } from "@nano133/nanoterra/character/record"` (no Three.js) |
| `createCharacter({ look })` | the same; or `createCharacter({ record })` for the whole character |
| `scene.add(c.object, c.shadow)` | `scene.add(c.object)`: the shadow is a disc in the body and stays on the ground by itself (`c.shadow` is gone) |
| `c.setLook({ ...look, shirt: "#c8461a" })` (a colour not on the island's lists) | `c.setColors({ shirt: "#c8461a" })`. `setLook` takes a record or the five colours of the lists |
| `import { readTicket } from "@nano133/ticket"` | `import { readTicket } from "@nano133/nanoterra/ticket"`: the same answer, and `ticket.record` when the ticket has one |
| `import { checkLooks } from "@nano133/looks"` | `import { checkLooks } from "@nano133/nanoterra/looks"` |

## What it does NOT do yet

- The island's item art (see "Worn things and sockets"): a game brings its own things.
- A pose for a held thing: the arms swing free, so a two-handed thing (a `grip_L` as well as a `grip_R`) is held in the right hand only.
- The katana, the saya, the headband and the dojo look of the island's Ananos game. (The skeleton keeps their bones, with no vertices.)
- First-person arms, swimming, climbing and the room's other moves: only idle, walk, run, jump and wave, and the emotes (`/emotes`, which sit too).
- Shared geometry for many characters at once, and a react-three-fiber wrapper.
- `WebGPURenderer`: the ink is a GLSL `ShaderMaterial`, so use `WebGLRenderer`.
- A creator option to accept Berry Wallet only.
- A pad: rumble, a pad that the browser does not map, two players on two pads, a smooth stick on the try-on stage and the emote wheel, the Nanoterra
  friends window, and the PlayStation and Nintendo words on a cap.
- Move money. The shop (`/shop`) reads the Nano ledger to see a payment to the creator's address; no part of the package holds a key or sends.

## Build and test

```sh
npm install      # at the kit's root
npm run build -w @nano133/nanoterra
npm test -w @nano133/nanoterra
```

The connect's broken copies (each rule taken out, the connect tests run on each: every copy but the one named in the script must fail):

```sh
cd packages/nanoterra && node scripts/connect-mutants.mjs
```

MIT license.
