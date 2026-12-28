# Nanoterra for a game: implementation spec

Package: `@nano133/nanoterra` (0.1.0 or later). Follow these steps in order. Each step ends with a check. Ask the owner when a step says
"ask". The package has five parts: the sign-in ticket (`/ticket`), the player's character (`/character`, Three.js), the
looks ladder (`/looks`), held input that does not stick, and a game controller (`/input`), the friends list (`/friends`, with its panel), the options menu (`/options`), the emotes (`/emotes`, with the wheel), the player's sign-in (`/player-signin`: a passkey or a wallet app, with
`@nano133/signin`), the admin's sign-in (`/admin-signin`, with `@nano133/signin`), Nanoterra connect (`/connect`, for a game with a server: step 16) and the shop (`/shop`, with its panel; it sells looks, and plays: a round, a level, a life or a continue, used once). Use only the parts the game needs. Only the two sign-ins and the shop have Nano code; the shop holds no key and sends nothing: it reads the ledger. Read the package README first.

## 0. What the owner decides (ask)

1. Does the game have a server? If yes, sign the player in with the code exchange (`/connect`, step 16) and do **not** use `/ticket`: a ticket cannot prove
   who is at the other end. If no (a static site), use `/ticket`.
2. Where the character comes from: the player's own Nanoterra character (the default), or the game's own character. Keep that choice in **one** place:
   in the game starter it is `"character": "nanoterra" | "own"` in `game.config.json` (nothing else reads it).
3. The quality: `"high"` (toon body and ink outline, 2 draws) or `"low"` (no outline, 1 draw, for slow phones).
4. How the game moves the character: speed in metres a second, gravity and jump. The package animates; it does not move the object.
5. Does the game sell looks? If yes, the game is the seller; see step 7 (the looks file), step 12 (the player's sign-in) and step 13 (the shop). Ask for the creator's own Nano address (it
   receives every payment), and whether the game runs on a Cloudflare Worker with D1 (the starter's way) or another server with Firestore or its own database.
6. The friends list (step 9): Nanoterra's (the default), the game's own, or none. It is the admin's `friends` setting; ask which one the game starts with.
7. The options menu (step 10): which settings the game can really honour (a game with no music offers no Music slider), and whether the game opens it from its own
   pause menu or shows the kit's gear key.

8. The player's sign-in (step 12), for a game with a server: which ways (a passkey, Berry Wallet and Nautilus by default), the game's DOMAIN for good (a
   passkey belongs to one domain), the game's frozen passkey SCHEME (the owner approves its texts: they can never change), and whether the sheet offers the
   spare key (yes by default; "no" for a game for small children).
9. Does the game charge for a round (step 15)? Only for a game with a server, the shop and /admin. Ask what a player pays for: a round, a level, a
   life or a continue. Stop if the owner names money, a prize of value, tickets or anything random as what a round gives.

**Check:** the owner has named the server (yes or no), the source of the character and the quality.

## 1. Install

```sh
npm install @nano133/nanoterra three
```

`three` is an optional peer (`>=0.174.0`): leave it out for a game that only reads a ticket.

**Check:** `import { createCharacter } from "@nano133/nanoterra/character"` builds and runs.

## 2. The ticket (a static site only)

In `nano-game.json` set `"signin": "ticket"`. Call once, when the page loads:

```ts
import { readTicket } from "@nano133/nanoterra/ticket";
const result = await readTicket();
```

- It takes the ticket out of the address bar first. If `result.ok` is false the player is a guest (`result.reason` is `"none"` for a plain visit).
- Show "Sign in as *name*? Continue / Not me" before you treat the player as that name. Anyone can send a link that holds their own ticket. Put the name in the page as text, never as HTML.
- `result.ticket`: `username`, `address`, `look` (five `#rrggbb` colours), `record` (the whole character, when the ticket has one), `items` (catalogue ids).
- **Never give a sale, a prize or a score on a ticket alone.**

**Check:** a plain visit makes no network call; a ticket for another origin, a changed ticket and an old ticket each give a guest; the address bar has no ticket after the page loaded.

## 3. The scene

- Draw with no tone mapping (the Three.js default). The toon material needs at least one light. The island's look is a
  `HemisphereLight("#d6e9ff", "#e2b98c", 1.8)` and a `DirectionalLight("#fff0c8", 2.75)` from up, front and to one side.
- The character is 2.29 m tall (`HEIGHT`) for the default Classic. Size the game's world to metres, or scale `object` and pass `speed / scale` to `update`.

**Check:** a character added to the scene shows its toon colours and an outline.

## 4. Make the character

```ts
import { createCharacter } from "@nano133/nanoterra/character";
const c = createCharacter({ record: ticket.record, look: ticket.look, quality: "high" }); // a guest: createCharacter()
scene.add(c.object);
```

- `c.object` has its feet at y = 0 and faces +Z. Set `c.object.position` to the player's feet and `c.object.rotation.y = Math.atan2(dx, dz)` for a direction.
- The blob shadow is in the body. It lies on the ground under a jump by itself. There is no `c.shadow`.
- A record that comes from a ticket, a server or a file is data you did not write. `createCharacter` throws a `TypeError` for one that is not whole; check it first
  with `recordProblem(record)` (the reason as a sentence, or `null`) from `@nano133/nanoterra/character/record`. A look: `isLook(look)` or `lookProblem(look)`.
- The body is **display only**. Use the same collider, jump and reach for every base and size: a player's choice of body must never change a rule. For the Classic, `RADIUS` is 0.49 m.

**Check:** the character stands on the ground, faces the way it walks, and its shadow lies under it.

## 5. Drive it

Call once each frame, before the render:

```ts
c.update(dt, { speed, airborne, verticalSpeed });
```

- `dt` is in seconds, not milliseconds. A frame longer than 0.05 s counts as 0.05 s.
- `speed`: metres a second over the ground. 0 is idle, from 0.25 a walk (full swing at 3), from 3.4 to 5 a run. The island walks at 3.75 and runs at 6.5.
- `airborne`: true while off the ground. `verticalSpeed`: metres a second, up is positive; it sizes the shadow in a jump.
- Set `c.reducedMotion = true` when the player asks for less motion. `c.wave()` waves the left arm for 1.8 s.

**Check:** idle, walk, run and jump each look different, on every base. The legs do not slide on the ground at the game's walking speed.

## 6. Change and clean up

- `c.setLook(record)` (or five colours): the same body only repaints; another base or clothes builds new geometry and frees the old.
- `c.setColors({ shirt: "#c8461a" })`: any colour over the record's (a shop dye). `c.setColors(null)` gives the record's own back.
- `c.dispose()` when a character leaves the game: it frees the geometries, materials and textures that it made.

**Check:** after `dispose`, the renderer's `info.memory` counts fall.

## 7. Looks (only if the game sells them)

```ts
import { checkLooks, lookProblems, removalProblems, diffLooks, looksJson } from "@nano133/nanoterra/looks";
export const LOOKS = checkLooks(rawLooksJson); // throws with the first mistake in plain words
```

- Before a change goes live: `[...lookProblems(next), ...removalProblems(current, next, ownedLookIds)]`; show `diffLooks(current, next)`; write the file with `looksJson(next)`.
- One free look (`priceUsd: 0`) at least. Never change or remove the id of a look that someone owns. Prices in US dollars with at most 4 decimals (no minimum: 0.005 is half a cent); the server reads the price from the file.
- A look only changes how the character looks. No random look, no loot box, no look that changes a score.
- `slots` (optional, at most 8: a name and a word or a `#rrggbb` colour) is where the game keeps its own parts of a look. Read `look.slots` from `checkLooks`. Never change the slots of a look that someone owns: add a new look.
- `wear` (optional) is the wear slot a look fills: none for an outfit (the character's colours and hat, `change`), or the game's own slot (`"shovel"`, `"charm"`) for an item, which has no `change`. A player wears one look in each slot. Keep one free outfit. Never change the wear slot of a look that someone owns. Read outfits with `isOutfit(look)`.
- The game is the seller. Never send looks, prices or sales to another site.

**Check:** `checkLooks` passes at start; a removed look that is owned is refused; a changed slot or wear slot on an owned look is refused.

## 8. Leaving the page (any game that a player walks in with keys or a stick, and any game with sound)

```ts
import { pauseWhenLeft, quietWhenHidden, releaseWhenLost, swallowsKeyup } from "@nano133/nanoterra/input";
```

- A key that is down when the player leaves the page never sends its keyup, so the character walks on by itself on return. Call `releaseWhenLost(release)` once; in `release`
  clear every held key, stick, drag and queued jump. A keydown with `swallowsKeyup(e)` true (Cmd is down) is never held. After a leave the helper drops key repeats until a key goes down again.
- Call `pauseWhenLeft(pause)` for a **free** round: stop the clock, show a Resume key, start nothing until it is tapped. A round that costs money must **not** pause (its deadline must not move): keep `releaseWhenLost`, leave `pauseWhenLeft` out.

- **A hidden tab is silent** (since 0.23.0; every game with sound, a paid round too). Call `const quiet = quietWhenHidden(() => [ctx, voiceElement])` once: the function
  returns every `AudioContext` and every audio or video element that the game has now (null entries are fine). It stops them when the tab is hidden and starts them again on
  return: only what it stopped, and only what is still in the list (take a sound out of the list when the game stops it for good). Nothing stops for a window that only loses the focus. With a Paused card, call `quiet.hold()` in `pause`
  and `quiet.letGo()` at the Resume key. Do not write a `visibilitychange` handler of your own for the sound.

**Check:** hold a move key, hide the tab or switch windows, come back: the character stands still until the key is pressed again. With music on, go to another tab: the
music stops within a second, on the title screen and with a sheet open too; come back: it plays on from where it was.

## 9. The friends list (the admin's `friends` setting)

```ts
import { mountFriends } from "@nano133/nanoterra/friends/panel";
import "@nano133/nanoterra/friends/style.css";
```

- Read the setting on the server with `loadGameSettings(store, defaults)` (`friends` is `"nanoterra"`, `"own"` or `"off"`) and pass it as `mode`. Do not read it in a
  second place.
- `"nanoterra"`: `mountFriends(el, { mode, game })` with the game's id on Nanoterra. Mount it when the game starts, not when the key is pressed: the window holds the
  player's live connection. Never hide its element with `display: none` or remove it; `destroy()` is for the end of the game. Call `setWhere(text)` when the player moves
  (plain text, friends see it). Give `onJoin` only to save the game before it leaves; the kit asks the player first and accepts only https addresses.
- `"own"`: add `createFriendsHandler({ store, directory, player })` from `@nano133/nanoterra/friends` to the server, with `createD1Friends(env.DB)` (add
  `@nano133/nanoterra/friends/d1.sql` to the migrations) or `createFirestoreFriends(db)`. `player(req)` reads the game's own PLAYER sign-in, never the admin's.
  `directory.byName` and `directory.names` read the game's own player names. Call `store.forget(player)` from the game's "Delete my data".
- A store of the game's own (another database) passes `friendsStoreConformance` from `@nano133/nanoterra/friends/conformance` before it is used.
- `"nanoterra"` with a Content-Security-Policy: add `https://nanoterra.party` to `frame-src` (that one origin). Set no `origin`.

**Check:** with `"nanoterra"`, the key shows and the window loads at once (the network tab shows `/embed/friends` before the key is pressed). With `"own"`, two players
in two browsers: one adds the other by name, the other accepts, both show online with their place, an invite shows, a block hides the blocker from the other. With
`"off"`, no key.

## 10. The options menu (any game with settings)

```ts
import { common, createOptions, keyBinding, mountOptions, reflectOptions } from "@nano133/nanoterra/options";
import "@nano133/nanoterra/options/style.css";
```

- Make ONE store when the game starts: `createOptions({ game, defs })`, with `game` the game's id. Take the common settings the game honours by key
  (`common("masterVolume", "musicVolume", ...)`) and add the game's own defs (`kind` `"toggle"`, `"choice"`, `"range"`, `"key"` or `"pad"` (since
  0.29.0); a short `label`; `tab` `"basic"` for what most players want, `"advanced"` for the rest; a `group`; a `default`, one value or
  `{ phone?, tablet?, desktop?, reducedMotion?, default }`).
- Read values with `get(key)` where the game uses them, and apply a change at once in `subscribe((key, value) => ...)`: a volume, the camera speed, the quality.
  Never keep a second copy of a setting in the game's own storage.
- `mountOptions(el, store)` for the gear key, or `mountOptions(el, store, { key: false })` and `open()` from the game's pause menu. Pause a free round in
  `onOpen` and go on in `onClose`.
- With `reducedMotion`: honour it in the game's code (no shakes, no camera swings, no flashes) and call `reflectOptions(store, ["reducedMotion"])` so the page's
  CSS can calm its own animations (`html[data-n133-opt-reduced-motion="true"]`).
- A kit module or a part of the game that comes later adds a section: `store.add(optionSection("name", defs, "Heading"))`. Its keys start with `name.`; never
  use a key twice (the store throws).
- A controller button (since 0.29.0): `padBinding(action, label, button)` beside `keyBinding` (step 20). The panel draws it on the key's row while a pad is
  there, on every device.
- Do not use a setting for a game's rules, a score or a payment: a setting only changes how the game looks, sounds and is controlled.

**Check:** change a setting, reload: it holds; set it back: the browser keeps nothing for it (`localStorage["n133-options:<game>"]` has no such key). On a
phone held upright the panel is a sheet from the bottom, on a desktop a sheet on the right; the tabs work by touch; Reset asks in the panel.

## 11. Emotes (any game with the kit's character, or its own animations; the admin's `emotes` setting)

```ts
import { createEmotes, loadEmotes, playRemote } from "@nano133/nanoterra/emotes/player";
import { emoteMessage, readEmoteMessage, EMOTE_OPTIONS } from "@nano133/nanoterra/emotes";
import { mountEmotes } from "@nano133/nanoterra/emotes/wheel";
import "@nano133/nanoterra/emotes/style.css";
```

- Read `emotes` with `loadGameSettings` (`"on"` by default, or `"off"`) and pass it to the wheel as `nanoterraEmotes`. When it is `"off"`, do not call
  `playRemote` and do not send the player's emotes. Do not read it in a second place.
- With the kit's character: `const emotes = createEmotes(hero)` once, and `mountEmotes(el, { game, onPlay: (id) => emotes.play(id), onOpen: () => void
  loadEmotes() })`. Change nothing in the frame loop: `hero.update(dt, motion)` plays the emote. Never import the clips yourself: `loadEmotes` loads them.
- With the game's own animations: `mountEmotes(el, { game, emotes: [{ id, label, icon? }, ...], onPlay })`; Nanoterra's ids may be in the same list.
- Multiplayer: send `emoteMessage(e)` from `onEmote` (a loop fires again every 10 s: send it again); on the other side, `readEmoteMessage(m)` and
  `playRemote(characterOf(sender), { id })`, which ignores an id that is not an emote. Nothing to send when the player moves: the move ends it everywhere.
  A server that relays emotes checks the id against the list (`EMOTES`) and drops any other.
- With an options menu (step 10): add `EMOTE_OPTIONS` to the store and pass the store as `options` to `mountEmotes` and `playRemote`.
- A game with water calls `emotes.stop()` (or `stopEmote(character)`) when a character goes in: the kit's pose does not swim.
- The key in a HUD box of the game's own that has a `z-index` or a `transform`: pass `layerIn: document.body`, or the game's top bar can cover the wheel.
  Give `layerClass` a class of the game's own and write the game's wheel rules under it, so they hold with `layerIn`.

**Check:** the network tab shows no `clips` chunk and no `icons` picture before the wheel first opens. On a phone held upright: a tap on Emotes opens the wheel in
the middle; a hold on the key and a slide onto a place plays it; Edit refuses a ninth with "Your wheel is full. Take one off first."; the wheel holds after a
reload. A walk ends Dance; Clap goes on over the walk. On a keyboard: B opens it, 2 plays the second place, Escape closes it.

## 12. The player's sign-in (a game with a server)

```sh
npm install @nano133/nanoterra @nano133/signin
```

1. **The scheme, frozen.** Write it once in one file of the game, with the game's domain in its texts:
   `export const SCHEME = { input: "<domain> player v1", salt: "<domain>", info: "<domain> player seed v1", versionByte: 1 }`. Add a test with two fixed vectors:
   `assert.deepEqual(await schemeVector(SCHEME, "<64 hex>"), { seed, address })` (run it once to read the values, write them in, never change them). Never edit
   the scheme after the first player: a new scheme is a new `versionByte` with new texts. Never take a default from anywhere.
2. **The store.** D1: add `@nano133/nanoterra/player-signin/d1.sql` to the migrations (on the game starter it keeps every table and session and adds
   `signin_once`) and `createD1PlayerSignin(env.DB)`. Firestore: `createFirestorePlayerSignin(db)` and a TTL policy on `deleteAt` for the three collections.
   Another database: a store that passes `playerSigninStoreConformance`.
3. **The handler.** `createPlayerSignin({ store, siteAddress, limit, visitor, personCheck })`; call `handle(request)` first for every request under `/api/`
   (null: not its route). Give `limit` a limiter that counts for the whole game (D1), and `visitor` a keyed hash of the IP address. A game whose admin signs in
   on the same paths (the starter) passes `sharedPaths: true`. Set `domain` once the game has its own domain.
4. **The player.** Everything that needs the player reads `signin.player(request)` (the shop's and the friends' `player` hook): never an address from the
   body, and never the admin's login. The game's code exchange makes its session with `signin.signIn(request, address, "nanoterra")`.
5. **"Delete my data"** calls `signin.forget(player)` with the other stores' `forget`. A cron calls `signin.clean()`.
6. **The sheet.** `mountPlayerSignin(document.body, { name, scheme: SCHEME, qr, personCheck, onSignedIn })` and the stylesheet; the account key and the
   shop's "sign in first" call `open()`. Its first screen is one key, "Sign in with Berry Wallet"; the passkey and the other wallets are under "Other
   ways" (since 0.34.0). Mount it when the page starts, not at the first press: it also finishes a wallet sign-in that a reload cut off. On `*.workers.dev` the sheet offers no passkey (it would be lost at the move to the game's own
   domain); give `mountAdmin` `playerPasskeys: true` so the admin says so. Do not write your own passkey or wallet code, and never store, log or send the seed.
7. **The words.** For the game's own words or language, give the sheet `words` (keys of `PlayerSigninWords`, over `PLAYER_SIGNIN_WORDS`; `anyWallet`
   gives the "Another wallet" step's sentences whole); never edit the kit's files. The title is "Sign in to <name>" (since 0.41.3): another language
   gives `titleFor` with `title`, else the sheet keeps the plain `title`. Give no `title` option and no line of your own over the key.

**Check:** on the game's real https address, with a phone (iOS 18 or a recent Android): Make a passkey, see "Keep a spare key", sign in, reload: still
signed in; sign out, "Use my passkey": the same address. The passkey is under "Other ways"; a desktop browser with no PRF shows it last there, with its plain words. A wallet sign-in works only
on a public https address (a wallet cannot reach localhost). The tests hold the scheme's vectors.

## 13. The shop (only if the game sells looks)

```ts
import { createShop } from "@nano133/nanoterra/shop/worker";           // a Worker with D1; else createShopHandler from "@nano133/nanoterra/shop"
import { mountShop } from "@nano133/nanoterra/shop/panel";
import "@nano133/nanoterra/shop/style.css";
```

- The money goes straight from the player's wallet to the creator's address. The server holds **no key**: never add a seed, a private key or a send. The
  shop reads the ledger and matches a unique, clean amount exactly. Do not copy the starter's `orders`, `match`, `sweep`, `price` or `nodes` files: install them.
- D1: add `@nano133/nanoterra/shop/d1.sql` to the migrations (a game made from the starter has the tables already: no migration). Firestore:
  `createFirestoreShop(db)`. Another database: write a `ShopStore` and pass `shopStoreConformance` (each case its own test, `SHOP_CASE_TIMEOUT_MS`).
- `player(req)` reads the game's own PLAYER sign-in (never the admin's). The shop draws no sign-in: give the panel `signIn()`, which opens the game's
  sign-in and answers true when a player is signed in.
- Settings (a Worker): `RECEIVE_ADDRESS` (the creator's address), `TEST_MODE` (`"on"` until the owner says sell), `NODE_API_KEY` (a secret, optional),
  `TURNSTILE_SITE_KEY` and the secret `TURNSTILE_SECRET` (optional, both). Secrets go in the platform's secret store, never in code or a log.
- **Test mode stays on until the owner's own address is set AND test mode is off.** In test mode the pay sheet says "TEST MODE: DO NOT PAY", with no QR
  code, no address and the wallet key off. Never show a pay screen to an address nobody holds the key for without that stamp.
- Add the cron (`*/10 * * * *`) that calls `shop.scan()`, and give the admin `check: (at) => shop.scan(at)`. (A Cloudflare account with more than
  5 games has no trigger left for it: step 18, the clock.) A game with no cron trigger and no clock calls `shop.touch(ctx)` at the end of a route
  that every page load reaches (`GET /api/me`; since 0.33.0): without it a player who paid and closed the page waits for the next buyer.
- **One receive address for each game** (since 0.33.0 the README says why): the shop cannot tell which game a payment on a shared address is for.
  Ask the owner for an address that no other game, shop or person is paid on; never reuse the address of another game of the same owner. Tell the
  owner to receive the payments in the wallet from time to time: a scan that cannot read every waiting payment says `full`.
- Give `createShopHandler` (or `createShop`) an `onError` that writes to the server's log, or none (the default writes to `console.error` since
  0.33.0). Never an `onError` that drops the message: it is how the owner hears of a payment to send back.
- Mount the panel with `onOwned(lookId)` (the game adds the look and wears it); `key: false` and `open()` when the game has its own Looks key.
  A game with its own looks sheet calls `buy(lookId)` after it closes that sheet, and gives `onSignInCancel` to show the sheet again when the player
  closes the sign-in without signing in. Several looks in one order, with one payment (since 0.31.0): `buyMany(lookIds)`, at most 8 looks that
  are for sale and not owned; `onOwned` is called for each.
- The pay sheet's creator part (since 0.16.0), and nothing more: `preview(item, size)` (the item's picture), `next(item)` (the success's key: the
  sheet closes, then its `run`), `celebrate(item, calm)` (a sound; nothing when `calm`), `offer` (false for a game with its own shelf) and the
  `--n133-*` tokens (README "The pay sheet"). Never style the kit's inner class names, and never hide a part of the pay sheet. `onOwned` wears the
  look and leaves the sheet open: the success stays until the player presses its key.
- The try-on stage (since 0.18.0; README "The try-on stage"): ask the owner first. With the kit's character, `tryOn: () => import("@nano133/nanoterra/shop/viewer")`;
  with the game's own, `tryOnViewer({ body })` from the same path, where `body` is the `createLookPreview` body (`object`, `dress`, `dispose`) with
  `part(look)` (the item's object; add a hidden head-sized sphere to a hat's or a scarf's) and `update(dt)`; `examples/own-character.ts` in the
  package is a whole, type-checked file in this shape. Use the kit's sheet; a game's own sheet does all the work of `examples/own-sheet.ts`. Always a dynamic import, never a static one:
  a game with no try-on must not load Three.js for the sheet. Add `import "@nano133/nanoterra/shop/tryon.css";` after the shop's `style.css` (the
  stage's rules are only there; without it the sheet shows no stage and the console names this line). `dress` only draws: never call the game's `wear`, save or send from it. A tried look
  is never worn, saved or sent; the tray's Buy is the sheet's own Buy. Keep the stage's keys and Escape order as they are (Escape closes Up close first).
- The game's own words or language: `words` on `mountShop` (keys of `ShopWords`, over `SHOP_WORDS`). Keep each safety line's meaning; the stamp
  "TEST MODE: DO NOT PAY", "Powered by CoinGecko" and the trust line "Paid straight to the creator. No network fee." are not the game's to change.
  In another language, give `mountShop` `lang` (the page's language) too: the kit translates the stamp and the trust line.
  Never write "no account": a player signs in before a purchase. A shop in a modal `<dialog>` of the game's own closes it in `signIn`
  before the sign-in sheet opens, or the sheet stays hidden behind it.
- Merge `SHOP_CSP` into the game's Content Security Policy with `mergeCsp`; never replace the game's policy.
- "Delete my data" calls `store.forget(player, now)`; with `waitUntil`, ask the player to try again then.
- Tests: the shop's money tests are the package's. The game's tests read the game's own looks file and test only the game's own routes and wiring.

**Check (the try-on, when on):** the console has no "needs its stylesheet" line; the network tab shows no `three` and no viewer chunk before the Looks sheet opens; Try on a hat, a scarf and a pack:
each is whole on the stage at 390x844 and 1440x900, a pack from the back; Escape closes Up close first; the network tab shows no request for a try-on.

**Check:** with `TEST_MODE` on, Buy shows the stamp, no QR code and no trust line, and the answer of `POST /api/orders` holds no `address` and no `uri`. With the owner's
address and `TEST_MODE` off, the pay sheet shows the QR code and the exact amount; a second player gets the next step (0.0001 XNO more); another player's
order id answers 404; a payment of one raw too little is not matched. Test with a small real payment only when the owner says so, to the owner's own address.

## 14. The admin's sign-in (a game with /admin)

```sh
npm install @nano133/nanoterra @nano133/signin
```

The admin's sign-in is the package's, on ONE fixed route in every game: `/api/admin-signin`. Do not write your own admin sign-in, do not put it on another path, and
do not change what the wallet signs.

1. **The store.** D1: `createD1AdminSignin(env.DB)` from `@nano133/nanoterra/admin-signin/d1` (a game made from the starter has the tables already: no migration; a
   new game adds `@nano133/nanoterra/admin-signin/d1.sql` to its migrations). Firestore: `createFirestoreAdminSignin(db)` with a TTL policy on `deleteAt`. Another
   database: a store that passes `adminSigninStoreConformance`.
2. **The server.** `const adminSignin = createAdminSignin({ store, owner, limit, visitor, personCheck })`, where `owner` is the creator's own address (RECEIVE_ADDRESS) or
   null. Answer `adminSignin.handle(request)` under `/api/`, and give the admin handler `session: (req, now) => adminSignin.session(req, now)`. Only the owner's wallet
   makes an admin login; a player's login never does. A cron calls `adminSignin.clean()`.
3. **"Sign out everywhere" and the Sign-ins card.** D1: `createD1Store(env.DB, { logins: true })` for the admin handler (the same tables). Another store: give it
   `recentLogins: adminSignin.recentLogins` and `signOutEverywhere: adminSignin.signOutEverywhere`.
4. **The page.** `mountAdmin(el, { looks, header: { name, back: "/" }, signIn: adminSignIn({ personCheck }), signOut: adminSignOut() })`, with `mountAdmin` from
   `@nano133/nanoterra/admin/panel`, `adminSignIn` and `adminSignOut` from `@nano133/nanoterra/admin-signin/panel`, and ONE stylesheet,
   `@nano133/nanoterra/admin/style.css` (since 0.21.0 it styles the sign-in too; `/admin-signin/style.css` no longer reaches it). `header` is the game's name
   and the address of "Back to the game" (default `/`): the panel draws the page's header (the name on a sign, Live or Test mode, "Back to the game", "Sign
   out"), so the page draws no heading and no back link of its own (take out a 0.20 `<header class="admin-head">`). The stylesheet's fonts (Bungee, Inter)
   are files in the package that it links with `url()`, and the game serves them from its own origin (`font-src 'self'`): Vite copies them by itself, plain
   esbuild needs a file loader for `.woff2`, and a page that links `style.css` by hand serves the package's `src/admin/fonts/` at `../fonts/` from it.
5. **NanChat never opens the admin** (since 0.39.0). Pass no `nanchat` option: it does nothing.
6. **The owner's passkeys (only if the owner asks; since 0.12.0).** A passkey is only a key to /admin: the money stays in the owner's wallet. Pass `passkeys: true` to
   `createAdminSignin`; give `adminSignIn` the same `passkeys: true` with the game's frozen `scheme` (the player sheet's) and `name`, and give `mountAdmin`
   `cards: [ownerPasskeys({ scheme, name })]`. D1: add the two tables at the end of `@nano133/nanoterra/admin-signin/d1.sql` as a new migration (the starter:
   `migrations/0009_admin_passkeys.sql`, `admin_passkeys` and `admin_once`); Firestore: add `admin_once` to the TTL policy. Only a WALLET admin session of the owner links
   or removes a passkey (at most 10), each passkey proves its key when it is linked, and a passkey's login counts only while its link to the current owner address
   exists. Never write your own passkey check for /admin, never let a passkey session link another passkey, and never give `linkedTo` to a session yourself.
   Offer it on a `*.workers.dev` address too: the card says that a passkey made there works on that address only.
   **"Continue with Nanoterra" (only if the owner asks; since 0.27.0)**, for a creator with no wallet app: it trusts Nanoterra with /admin. Pass
   `nanoterra: { clientId, secret, site }` (the connect's own settings) to `createAdminSignin`, ask `adminSignin.handle` BEFORE the connect in the router, put
   `adminSignin.nanoterra` in the game's public config, and give `adminSignIn` the same as `nanoterra` (a boolean or a promise of one). No migration.
   Since 0.28.0 the creator's Admin key on Nanoterra opens `/admin#from=nanoterra` and the panel starts that sign-in by itself, once. Nothing to write for it:
   never read that word yourself, and never treat it as a sign-in.
7. **Tests.** Run `adminSigninConformance` (`@nano133/nanoterra/admin/conformance`) on the game's own chain (its player sign-in and the admin's), and `adminConformance` with
   the admin handler and `adminSignin.session`. A store of your own runs `adminSigninStoreConformance(make, { passkeys: true })` when the passkeys are on.
   A test that pins the handler's route list (`admin.routes`) has `POST /api/admin/sendback` at the end since 0.21.0 ("I sent it", step 15): the route is
   there when the store has `sentMarks` and `markSentBack`, as the kit's D1 and Firestore stores do; a store of your own adds both and passes `adminStoreConformance`.
8. **The theme (since 0.21.0).** The panel has ten themes, and Nanoterra's (`nanoterra`) is the default for every game. The owner picks another in Settings,
   Theme, or makes one ("Make my own"); the pick is kept in that browser and wins. Leave `theme` out unless the owner asks for another default. Then give
   `mountAdmin` one of the ten, `theme: "sunroom"` (`nanoterra`, `kiln`, `low-tide`, `grape-soda`, `coal`, `sunroom`, `frost`, `sorbet`, `newsprint`,
   `cyanotype`), or the game's own colours, `theme: { default: "<id>", themes: [{ id, name, base, colours }], mainKey: "#ffb51f" }` (each part optional; an
   `id` is lowercase letters, digits and `-`; "Copy as JSON" in "Make my own" gives the rest). The panel checks each game theme at mount: one that fails is
   left out, and the console names it. The `--n133-*` tokens no longer reach the admin: never set them for /admin.
9. **The listing file (since 0.21.3)** names the admin page's path: `"admin": "/admin"` (the path your page is on, on the game's own site). Nanoterra's
   Launch my game then shows the owner an Admin key that opens it. Leave the word out of a game with no admin page.
10. **Testers (only if the owner asks to hide a part of the game; since 0.32.0).** Give `createAdminHandler` `testers: true` (a store of your own adds
    `readTesters` and `saveTesters`). Where the server tells the page who is signed in, add `tester: await isTester(store, session?.address, owner)`
    with `isTester` from `@nano133/nanoterra/admin`, and the address from your own session, never from the request. The page shows the part only when
    `tester` is true. Never give money, a prize or a look for it. The two new routes are `GET` and `POST /api/admin/testers` (README "Testers").

**Check:** on the game's public https address, Berry Wallet shows "URI: https://<host>/admin" and Nautilus "ADMIN of <host>"; the owner's wallet opens /admin; another
wallet gets "That wallet is not this game's address"; the player's login (the owner's own address too) does not open /admin. With passkeys on: the owner's wallet adds a passkey in Settings, Passkeys; that passkey then opens /admin with "Use my passkey" and cannot add
or remove a passkey; after Remove it opens nothing. /admin shows one header (the game's name on a sign and "Back to the game"), the network tab loads the font
files from the game's own origin, and the console shows no refusal of the page's Content-Security-Policy.

## 15. Plays: charge for a round (only if the game sells plays; since 0.15.0)

A play is one thing a player buys and uses ONCE: a round, a level, a life or a continue. It needs the shop (step 13) and /admin (step 14). Read the
README parts "Plays: charge for a round" and "Pay to play: the rules" first.

1. **The rule, pay to play only.** A play buys one use of the game and nothing else. A round never pays out money or a prize of value (an item to
   trade, tickets, tokens, crypto, a gift card). Nothing bought is random. Nothing bought changes the odds. No round is converted, moved, given or
   sold back. **Ask** the owner what a player pays for, and what a round gives at its end. If the owner names money, a prize of value, tickets or
   anything random: stop, and say why in plain words. Tell the owner: "Some places have laws about paid games. Ask a lawyer before you turn test
   mode off." Give no legal advice.
2. **`plays.json`** beside `looks.json`: `[{ "id": "extra-round", "name": "Extra round", "priceUsd": 0.05, "use": "round" }]`. `use` is `"round"`,
   `"level"`, `"life"` or `"continue"`; `useWithinDays` is optional (1 to 365, default 30). Never give a play another field, and never the id of a
   look. Check it with `checkPlays(raw, looks)` from `@nano133/nanoterra/looks`. A price under about 5¢ has few free amounts and can be busy (an order nobody pays holds its amount 75 minutes).
3. **The migration first (D1).** Add `@nano133/nanoterra/shop/d1-plays.sql` as the game's next migration, after the shop's tables, and apply it
   BEFORE the Worker that sells plays is deployed. Firestore needs no migration.
4. **The server.** `createShop(env, { catalogue: looks, plays, legal: () => loadLegal(adminStore), player })` (or `createShopHandler` with the same
   `plays` and `legal`), where `adminStore` is the admin's store: `createD1Store(env.DB, { plays: true })` on D1. Give the admin handler
   `plays` and, on a Worker, `unmatched: shop.unmatched`. Give `mountAdmin` the same `plays`.
5. **The Paid rounds fold** (the admin's Settings tab, under "Set once"; the Legal card before 0.21.0) holds the creator's rules: "18+ only" (on),
   "Sell lives and continues" (off), the refund rule ("Refund days", 14, and "Refund words", shown before any pay step) and the owner's one
   confirmation, "You are responsible for the laws where you sell." ("I confirm"). Outside test mode no play is sold until the owner confirms. Do not
   change these defaults yourself, and never press the confirmation for the owner.
6. **The age step.** With "18+ only" on, the shop answers an order with 403 `needs: "age"` until the player says "I am 18 or older"; the
   kit's pay sheet shows the step. A game with its own sheet shows the same step and posts `{ "adult": true }` to `/api/plays/adult`. Never say
   yes for the player. Never put a Play key on a page for children.
7. **The round's start.** Mount the panel with `plays` and `onCredit`; place `shop.playKey(playId, start)` ("Play for 5¢", "1 round ready") and
   call `shop.ready()` once a player is signed in. `start` makes a NEW round id (`ref`: 1 to 64 letters, digits, `:`, `_` or `-`) and posts
   `{ playId, ref }` to `/api/plays/use`; the round starts only after `{ used: true }`, and starts once for each ref. Then `shop.ready()` again.
   The credit is used at the start, never at the buy. A game whose server starts its rounds calls `shop.use(player, playId, ref)` in its own round
   route and keeps its own map of ref to round (a ref answers "again" for good).
8. **A paid round never pauses**: its deadline never moves. Keep `releaseWhenLost` (step 8) and leave `pauseWhenLeft` out of a paid round.
9. **What a paid round may not do.** A round that used a paid life or continue posts no board score and earns nothing. A paid round gives no
   ticket, prize or reward, and its chance comes only from a public or committed seed or the player's input. The kit guards the money, not the
   round: a round in the browser can be cheated, so a trusted score needs a server replay.
10. **Refunds are by hand.** The kit holds no key and sends nothing back. The admin's Sales tab lists each payment to send back ("Send back": the exact
    amount and the payer's address, each with a Copy key) and the payments that match no sale ("Payment with no sale"). The owner sends each one from
    the wallet, then presses "I sent it" (since 0.21.0; "Undo" takes the mark back); the server also marks a payment sent when "Check the address" finds
    the owner's send of that exact amount to that payer. Never add a key or a send to return them. "Delete my data" calls `store.forget(player, now)`
    as in step 13: it deletes the credits and the yes, and keeps a paid play's payer while its credit was unused.
11. **The listing file** carries `"paidRounds": paidRoundsOn(plays)` beside `"freePlay"`.

**Check:** with `TEST_MODE` on, the Play key shows its price, the pay sheet says "TEST MODE: DO NOT PAY" with no QR code and shows the refund words
before any step, and `POST /api/orders { playId }` holds no `address` and no `uri`. With the default Paid rounds rules, the first order shows the "18 or
older" step. `POST /api/plays/use` with no credit answers 402; with one credit (a test only: `createMemoryShop()` and `store.settle` with a pretend payment),
the same ref twice answers `again: true` and a new ref answers 402. A paid round does not pause when the tab is hidden. `plays.json` passes
`checkPlays`. Never turn test mode off, and never deploy: the owner does both.

## 16. Nanoterra connect: sign in from Nanoterra (a game with a server; since 0.17.0)

A player signed in at nanoterra.party presses Play and arrives at the game signed in. Use the package's part; never write a state, a state cookie,
a token call, a compare or a confirm screen of your own, and never copy the starter's old `src/worker/nanoterra.ts`.

1. **The pair.** A Worker takes **Connect my game** (since 0.41.0; README, "Connect my game"): the owner presses one button on nanoterra.party
   and copies nothing. Call `env = await withNanoterraPair(env)` first for `/nanoterra/`, `/api/admin*` and `/api/config`, and add
   `createWorkerConnectGame(env, { address }).handle(request)` under `/nanoterra/`, before the connect (`address`: the one that the listing file
   names). It also turns on the admin's sign-in from Nanoterra, where the game gives `createAdminSignin` its `nanoterra`: tell the owner. Another
   host, or an owner who wants it by hand: **ask the owner** for the client id (a setting) and the secret, which Nanoterra shows once after Send.
   The secret goes in the game's secret store (`npx wrangler secret put NANOTERRA_SECRET`, or the host's secret manager). Never print, log, commit
   or send it. The part refuses a secret that is not of Nanoterra's shape (`ns_` and 43 characters): never put a placeholder there. Tests use
   `connectTestSecret()`.
2. **The routes.** A Worker: `createWorkerConnect(env, { signIn, session, keep, enabled })` from `@nano133/nanoterra/connect/worker` ("works once" is
   D1's `hits`: a new game adds `/shop/d1.sql`). Node: `createNodeConnect({ clientId, secret, origins, once, limit, signIn, session })` from
   `@nano133/nanoterra/connect/node`, with `createFirestoreOnce` or its own `once`. Answer `connect.handle(request)` for every path under
   `/nanoterra/`, before the game's other routes.
3. **`signIn(req, player, how)`** makes the game's OWN session for `player.address` and returns its Set-Cookie value(s); the session says
   `via: "nanoterra"` and never opens the admin. A rule of the game that says no returns a `Response` instead (never a session). `player.items`
   is `undefined` after a screen: save the owned items in `keep`, never in `signIn`.
4. **`session(req)`** returns `{ address, name }` of the session in this browser, or null. Without it a press never skips the screen.
5. **Rules of the game's own** (a key sign-in elsewhere, a limit for each account, combined accounts) go in `arrived`, `same` and `signIn`.
   Never change a check of the part, its cookies, its words' forms or the order of its screens.
6. **The look**: keep the game's `public/nanoterra.css` (the class names are the starter's), or serve `@nano133/nanoterra/connect/style.css` and
   set the `--n133-*` tokens; the words through `screens.words`; a whole page through `screens.render`, keeping `screen.html.confirm` and
   `screen.html.cancel`.
7. **The listing file** says `"signin": "exchange"`.
8. **The game's play address is the root of its origin** (the four routes answer there only). When Nanoterra's link has `?lang=`, the game's `after`
   gets it back (since 0.40.0); a `__Host-nanoterra-lang` cookie holds it for the sign-in, so name that cookie on the game's privacy page.
9. **Nanoterra's site** is nanoterra.party: set no `site` and no `NANOTERRA_ORIGIN`. Any other site, `https://nano133.com` (the site before) too,
   is "not set up" (README, "The site").

**Check:** run `connectConformance` from `@nano133/nanoterra/connect/conformance` on the game's mounted routes (test values for the client id and
secret; the token route goes to the suite's stand-in): every case passes. `GET /nanoterra/start` answers a 302 to
`https://nanoterra.party/api/nanoterra/authorize` with a `__Host-nanoterra-state` cookie. Never sign in to a live site to test it: the owner does the real run.

## 17. Maintenance (a game with /admin and a server; since 0.19.0)

The owner's Maintenance switch in /admin (Settings, first; On asks first, and the header's "Turn off" ends it) puts the game under maintenance: players
get "Back soon", and Nanoterra shows "Under maintenance".

1. **The admin handler** gets `maintenance: { tell: nanoterraTeller({ clientId, secret }) }` from `@nano133/nanoterra/maintenance`, with the SAME
   client id and secret as Nanoterra connect. Give it only together with step 2: without the option there is no switch. Never add a second key, and never print, log or send the secret.
2. **The gate first.** The game's router calls `maintenanceGate(request, await loadMaintenance(store), { page })` before any other route, and returns
   its answer when it is not null. `page` is `backSoonPage({ name, stylesheets })` with the game's own stylesheet (its look), or a Response of the
   game's own. Never stop the game's API, its files or its listing file in maintenance: a round under way must finish and keep its result.
3. **Static pages** (a Worker's `assets`): let the Worker run first for the game's pages (`run_worker_first`), and serve the files through the
   `ASSETS` binding when the gate says go on. Check that `/admin` still opens with maintenance on.
4. Never change the gate's open paths for the admin, its 503 or its no-store.

**Check:** with maintenance on, a page load of `/` answers 503 with "Back soon"; `/admin` opens; a POST to the API works. The header's Maintenance line
says "Nanoterra is told." after a press on a listed game (the owner does the real run; a test uses a stand-in for Nanoterra on 127.0.0.1).

## 18. The clock: one timed job for an account with more than 5 games (Cloudflare Workers; since 0.22.0)

The Workers Free plan gives one Cloudflare account 5 cron triggers. With 6 games or more, one small Worker (the clock) holds one trigger and starts
each game's timed job through a service binding. Ask the owner how many games the account has. With 5 or fewer, do nothing: each game keeps its own
trigger (step 13). README "The clock" has every file in full.

1. **In each game** (the Worker's entry file): move what `scheduled` did into `export async function timedJob(env, now)`, which answers
   `{ scanError: scan.error ?? null }`. `scheduled` stays and calls it: `ctx.waitUntil(timedJob(env, Date.now()))`. Add the entry, with
   `WorkerEntrypoint` from `cloudflare:workers`: `export class Clock extends WorkerEntrypoint<Env> { tick() { return timedJob(this.env, Date.now()); } }`.
   One method, no argument, no secret in the result (it goes into the clock's log). The package does not ship this class.
2. **The game's tests in Node** need a stand-in for `cloudflare:workers` (that module exists only inside Cloudflare): the README's small file and
   the Vitest alias. Never import `cloudflare:workers` in a file of the kit, or in a package.
3. **The clock Worker** (a folder of its own): `src/index.ts` is `import { createClock } from "@nano133/nanoterra/clock"; export default createClock();`.
   Its `wrangler.jsonc`: `"workers_dev": false`, `"preview_urls": false`, `"observability": { "enabled": true }`, one `services` line for each game
   (`{ "binding": "GAME_<NAME>", "service": "<the game's Worker name>", "entrypoint": "Clock" }`) and `"triggers": { "crons": ["*/10 * * * *"] }`.
   At most 31 games for one clock.
4. **The order, for a game that sells:** the game with its entry first (its own trigger stays); then the clock with the game's line; then read one
   run's result; only after a day of clean log lines set the game's `"crons": []`. Never take a selling game's trigger away before the clock runs
   the game. The owner deploys.
5. **"Run now" stays off**: never set the secret `RUN_KEY` or `"workers_dev": true` unless the owner asks, and close both again after the trial.
   Never print, log or commit the key.

**Check:** the game's tests show that `tick()` and `scheduled` do the same work, and that `Object.getOwnPropertyNames(Clock.prototype)` is
`["constructor", "tick"]`. `wrangler deploy --dry-run` of the clock prints one binding for each game (`my-game#Clock`). After the owner's deploy the
clock's log has one line for each game and a `"run":"done"` line every 10 minutes.

## 19. An Unreal Engine web game: the page's half of the bridge (`/engine`, `/engine/body`; since 0.22.0)

In an Unreal Engine 5.9 web build the game is a canvas inside a web page, and the kit runs in that page, over the canvas. The game's half of the
bridge is C++: the Nano Page plugin, the folder `Plugins/NanoPage` of the public starter nano133-com/nano-unreal-starter. The package ships no C++:
copy the plugin's folder into the project, and never copy kit code into the C++. README "An Unreal Engine web game" has every step, and
`examples/engine-page.ts` is a whole page script.

1. **Ask the owner** whether the player is the kit's character (the player's Nanoterra character, drawn by the game) or the game's own. The game's
   own: import only `/engine`, which loads no Three.js. The kit's: `/engine/body` too, with `import()` inside `whenGameIsThere`, never with a static
   import; the game's C++ puts the plugin's `UNanoBodyComponent` on the player's actor.
2. **The page tells the game one line of state:** `tellGame(stateLine(look, sheetOpen))`, after every change (a look worn, a sheet opened or closed,
   the player read again). Never call `window.nanoPage` at the page's start: the game puts it there seconds later, and `tellGame` keeps the line.
3. **Every word of the line is a fact about how things look, or about the page.** Never a rule, a score, a speed or a price: a player can type any
   line into the browser's console. Printable ASCII, 255 characters at most (`STATE_LIMIT`).
4. **The game tells the page lines** (the plugin's `NanoPage::Tell`: a name, then words of key=value, 200 characters at most). The page hears one name
   with `onGame(name, read, heard)` and reads a word with `readWhole`, `readColor` or `readFlag`. A line is a fact for the screen only: never give a
   sale, a prize or a score on a line alone, and never send a line to the server as proof. Show a word as text, never as HTML.
5. **A sheet of the page:** `holdPointer(true)` and `sheet=1` in the line when it opens; `holdPointer(false)` and `sheet=0` when the last one closes.
   The actor that calls `NanoPage::Poll` must tick while the game is paused, or the game never hears that the sheet closed.
   - With a pad (since 0.29.0): call `listenPad()` once on the page, so the kit's sheets move with the pad while the engine reads it in play. Tell the
     game `stateLine(look, gameWaits())` and again at each `onGameWaits` (both from `/input`, since 0.36.0): the engine hears a press a few frames after
     the page, so the press that closes a sheet must not reach the game. `holdPointer` keeps the true count (`onSheets`).
6. **The body** (`startBody`) is a drawing only: keep the actor's collider, weight, speed and jump the same for every body. `startBody` and `set`
   check a record themselves (`recordProblem`) and answer null or false. A hat is the game's own mesh on the plugin's `Head()` frame.
7. **Hold the two halves together with a test** that reads the game's C++ as text, as the starter's `web/test/page.test.ts` and `body.test.ts` do: the
   words that the page writes are words that the C++ reads, and the words that the page reads are words that the C++ writes.

**Check:** in the page's tests a stand-in game (`window.nanoPage = { set }`, then the window event `nano-page`) gets the newest line one time, and a
window event `nano-game` with a line as its `detail` reaches `onGame`. In the browser's console with the engine's build: `typeof window.nanoPage` is
`"object"`, and `window.nanoPage.set("body=ff0000 hat=none sheet=0")` changes the character.

## 20. A game controller (any game that a player can play with a pad; since 0.29.0)

```ts
import { listenPad, sheetOpened } from "@nano133/nanoterra/input";
import { padBinding } from "@nano133/nanoterra/options";
```

- Call `const pad = listenPad(onPress)` **once, when the page starts**, before the player's first press (a browser shows a pad only after a press on it,
  and on Android a press before the call can act as the system's Back). Never read `navigator.getGamepads()` yourself: `pad.gamepad` is there for rumble
  and the pad's name.
- Name a button by its place: `"South"` is A on an Xbox pad and Cross on a PlayStation pad. Give one-time actions (jump, open Options) to `onPress`. In the
  frame, read `pad.stick("left")` and `pad.stick("right")` (x and y from -1 to 1, **y is +1 down**) and `pad.down(button)` for a hold. A stick is a speed:
  multiply the right stick by the frame's seconds.
- **A screen over the game is a sheet.** The kit's sheets join by themselves. Each screen of the game's own (a Paused card, a menu, a title screen, a
  result card) calls `const done = sheetOpened({ root, back })` after it shows and `done()` when it goes. `root` holds its keys; `back` does what Escape
  does there. Focus the key that A should press first (Resume) when it shows. If not, the kit picks the key nearest the middle of its top edge: at
  once when the pad opened it with the focus outside it, so the first A presses that key; with the focus on its root, the first A only shows the
  ring. Then the pad moves through it, and the game hears nothing behind it. The press that shows the
  pad to the page reaches `onPress`; in a sheet it only shows the focus. Always call `done()`: the list drops a forgotten sheet only when its root
  leaves the page or is hidden (`hidden`, `display: none`, `visibility: hidden`), never when it only fades to `opacity: 0`.
- A page that frames a game (a play view): give the frame the focus while the game plays (`frame.focus()`). The play view is not a sheet: never call
  `sheetOpened` with a root that holds a game's own frame (the page's sheet would take the pad from the game, and one B would act in both).
- Add `pad.release()` to the game's own `release` (the one that `releaseWhenLost` calls). The pad lets go by itself when the player leaves.
- Write no focus fix of your own: since 0.41.2 `listenPad` gets the controller back after another tab in Chrome on an iPad (it changes the address's
  `#` for half a second, with no reload). Take such a fix of the game's own out when the game takes this version.
- A button that the player can change: `padBinding("jump", "Jump", "South")` beside `keyBinding("jump", "Jump", "Space")`; read `options.get("pad.jump")`.
  Start is never a binding: it opens your menu, and in a sheet it goes back. Put it in the game's own defs, not in an `optionSection`: there it gets no
  place on the key's row, and `{key:...}` gives no button words.
- Give your own screens the pad's ring: `:root[data-n133-input="pad"] .my-card :focus { outline: 3px solid <your colour>; outline-offset: 2px; }`.
  A rule of yours for a kit key's ring (its colour) takes the kit's form, `.x:is(:focus-visible, :where(:root[data-n133-input="pad"]) :focus)`. A rule
  for `:focus-visible` alone misses the ring of a sheet's first focus after a mouse click or a tap: that ring has the kit's colour until the first move.
- A hint (since 0.30.0) is a pad button's picture on a key that the button presses directly; it shows only while the pad is the last input. Name
  the buttons that open the kit's keys: `mountOptions(el, store, { padHint: "Start" })`, `mountEmotes(el, { padHint: () => options.get("pad.emotes") })`.
  On a key or a screen of your own: `key.append(padHint("Start"))` or `card.append(padHint("East", "Back"))` from `/input`, and load
  `@nano133/nanoterra/input/style.css` once (without it a hint never shows). Never draw a button's letter yourself ("Press A"): the same button has
  another letter on another make, and `padGlyph(button)` draws its place. Never put a hint on every key of a sheet: the ring shows what A presses.
- Every sheet closes with B. Never need Home.

Before the Check, try a controller with the kit at the pad check: https://nano133-com.github.io/kit/pad-check/.

**Check:** with a pad, in Chrome and one more browser: walk, look and jump. Hold the stick, go to another tab, come back: the character stands still
until the stick is let go. Start opens Options; the D-pad moves the focus and the ring shows; left and right move a slider; on Jump's row press A on the
controller cap, then another button: the row shows it. B closes Options, and that B does not jump. Open each screen of your own with the pad: the pad
presses its keys, and the character does not move behind it. Pull the pad's cable while walking: the character stops.

## 21. Do not

- Do not edit the geometry, the skeleton or the toon and ink materials.
- Do not add the katana, the headband or other brands' art. A game's own worn model goes on a socket (`c.socket("head" | "hand" | "back")` or
  `c.setWorn([{ socket, object }])`), and is checked first with `checkModel(bytes, HAND_ITEM)` (or `HEAD_ITEM`, `BACK_ITEM`) from `@nano133/nanoterra/model`.
  A hand thing has an empty `grip_R` node where the hand holds it and stays inside 0.96 x 0.68 m, from 1.17 m below that grip to 0.43 m above. A back
  thing gives `hideTail: true` and `hideWings: true`, so a tail or wings do not poke through it.
  The game loads the model and frees it; the character never does.
- Do not use a look or a record for a game's rules, a score or a payment: it is display only.
- Do not give a look on anything but a paid order (`"paid"`), and never give one on a sign-in or a ticket alone.
- Do not save, send or wear a tried look (the try-on stage): it is the sheet's state only, forgotten when the sheet closes.
- Do not sell a play that pays out money, a prize of value or tickets, that is random, or that changes the odds (step 15).
- Do not give a sale, a prize or a score on a line that an Unreal game tells the page, and do not put a rule, a score or a speed in the line that
  the page tells the game (step 19): a player can make either in the browser's console.
- Do not send fake keyboard events to move through a sheet: a browser runs no default for them, and a key binding that waits takes them as its key (step 20).
- Do not show a screen of your own over the game without `sheetOpened` in a game with `listenPad`: the pad would play the game under it, and a held button
  could act in a step that pays or confirms (step 20).
