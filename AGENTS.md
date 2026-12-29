# AGENTS.md

Instructions for AI coding agents (Codex, Gemini, Claude Code and others)
that use the nano133 Kit in a website.

## Late Payment Return (`@nano133/late-returns`)

Use it when a site that takes Nano (XNO) needs payments that no checkout
claimed to go back to their sender. Follow
`packages/late-returns/ai/SPEC.md` step by step.

- Ask the owner where the wallet seed lives. Never print, log or commit it.
- Use the owner's own Nano node for `rpc`.
- The claim must refuse a used payment hash and record its own in the same
  transaction.
- Never run returns against a test database with the real key.
- Test with the mock ledger (`packages/late-returns/test/mockLedger.ts`)
  before any real payment.

## Nano Checkout (`@nano133/checkout`)

Use it when a site wants to take Nano (XNO) payments. Follow
`packages/checkout/ai/SPEC.md` step by step.

- Recommend way A, an address for each checkout (a clean amount, an exact check,
  a sweep to the owner's address). It puts a seed on the server: ask the owner
  first, and keep the secret in their secret manager. Way B (one address, a unique
  amount) needs no key but a wallet that rounds the amount can never pay it.
- Way A: the sweep's `destination` is a fixed value in the code, never read from a
  record. Never change the secret or the label after the first checkout.
- Way B: ask for the receiving address and the node. The server holds no key.
- Prices come from the server, never from the browser.
- Rate-limit the checkout and claim routes per visitor.
- Give the receipt only to the browser that started the checkout.
- Never print, log or commit the receipt secret, the checkout secret or a key.

## Sign in with Nano (`@nano133/signin`)

Use it when a site wants Nano (XNO) sign-in: a passkey purse, Nautilus,
Berry Wallet or any key in the page. Follow `packages/signin/ai/SPEC.md` step by step. Do not offer NanChat: the package refuses it.

- Every way is a signature: no payment, and the server holds no key.
- Rate-limit every sign-in route (required).
- Only the browser that started a Nautilus or Berry Wallet request gets the session.
- The messages name the site's domain.
- A passkey scheme is frozen in the site's code, with a vector test.
- Never print, log or commit a key or secret.

## Nano for Three.js (`@nano133/three`)

Use it when a game needs a server-checked result and a small Nano (XNO)
prize. Follow `packages/three/ai/SPEC.md` step by step.

- Share one pure, versioned rule file between the browser and the server.
- Start the round and make its seed on the server. Replay inputs, not a score.
- Bind the player and trusted address on the server. Check ownership on every route.
- Rate-limit the routes. Set per-player and total daily prize limits.
- Keep the key in the owner's secret manager. The sender is the owner's code.
- Use one persistent store per prize wallet. Never clear an uncertain signing reservation to sign again.
- Test with no real money first.

## Nanoterra for a game (`@nano133/nanoterra`)

Use it when a game wants the player's Nanoterra identity: a sign-in ticket (a game on a
**static site**), the player's character in a Three.js scene, or the looks ladder for a game
that sells looks, a friends list, an options menu, emotes, the player's sign-in, or a shop for its looks. One package; the main paths: `/ticket`, `/character` (and `/character/record`
with no Three.js), `/looks`, `/friends`, `/options`, `/emotes`, `/player-signin`, `/admin-signin`, `/shop`, `/connect`, `/maintenance`, `/clock` and `/engine` (with `/engine/body`). Follow `packages/nanoterra/ai/SPEC.md` step by step.

- **Another language** (since 0.40.0): the Options, Friends, emote wheel, shop and sign-in panels take `words`; give the shop and Friends `lang` too (Friends `lang` since 0.42.0), and the kit
  translates the shop stamp and trust line and passes `lang` to the Nanoterra Friends frame. Never rewrite a kit panel's text in the page, and never add CSS for a long word: report it instead.

- **The ticket** (`/ticket`): a game with a server uses the code exchange, not this. A ticket
  proves nothing to a server: never give a sale, a prize or a score on it. Ask "Sign in as
  <name>? Continue / Not me" before treating the player as that name. Show the name as text,
  never as HTML.
- **The character** (`/character`): it draws a character only: no money, no sign-in, no server
  code. A character is a record of whole numbers on closed lists (`/character/record`); check
  every record with `recordProblem` and every five-colour look with `isLook` before it reaches
  `createCharacter` or `setLook`. It is display only: never use it for a game's rules, and give
  every base and size the same collider, jump and reach.
- `dt` is in seconds. Call `update` once each frame with the game's own speed, `airborne` and
  `verticalSpeed`. The shadow is in the body: add `c.object` to the scene and nothing else.
- Use `HEIGHT` and `RADIUS` (the Classic's) for the collider. Call `dispose` when a character
  leaves. Do not edit the geometry or the skeleton. The island's bone names are kept on purpose.
- Keep the choice between the Nanoterra character and the game's own in ONE place (the game
  starter: `"character"` in `game.config.json`).
- **The looks** (`/looks`): the game is the seller. A look only changes how the character
  looks: never a score, a speed or a rule, never random. Keep one free outfit. A look with `wear`
  is an item of the game's own wear slot (a tool's skin, a charm) and has no `change`. Never change or
  remove the id, or change the wear slot, of a look that someone owns. Never send looks, prices or
  sales to another site.
- **Leaving the page** (`/input`; SPEC step 8): `releaseWhenLost` lets go of held keys, `pauseWhenLeft` pauses a FREE round only, and
  `quietWhenHidden(() => [ctx, voiceElement])` (since 0.23.0) makes a hidden tab silent in every game with sound. Do not write a
  `visibilitychange` handler of your own for the sound. With a Paused card: `hold()` in `pause`, `letGo()` at the Resume key.
- **A game controller** (`/input`; SPEC step 20; since 0.29.0): `listenPad(onPress)` ONCE when the page starts; read `stick` and `down` in the frame and
  give one-time actions to `onPress`. Name buttons by place ("South"), never by letter. Never read `navigator.getGamepads()` yourself and never send fake
  key events to a sheet. Each screen of the game's own over the game calls `sheetOpened({ root, back })` after it shows and the returned function when it
  goes; the kit's sheets do it themselves. A button the player can change is `padBinding` beside `keyBinding` (`/options`); Start is never one.
  A game whose engine reads the controller itself (Unreal, Godot, Unity) tells the engine `gameWaits()` and follows `onGameWaits` (since 0.36.0), never
  the count of sheets.
  A hint (since 0.30.0): `padHint(button, words?)` on a key that a button presses directly, with `/input/style.css` loaded once; never write a button's letter.
- **The friends list** (`/friends`, `/friends/panel`): the admin's `friends` setting chooses it, `"nanoterra"`
  (the default: the Nanoterra window), `"own"` (the game's own players on the game's own database) or `"off"`. Mount
  the panel when the game starts and never hide it with `display: none`: the Nanoterra window holds the player's live
  connection. A game with a CSP names `frame-src https://nanoterra.party`, that one origin. `where` is plain text that friends see. For `"own"`, the handler's `player(req)` reads the game's
  PLAYER sign-in, never the admin's; call `forget(player)` from "Delete my data"; a store the game writes itself
  passes `friendsStoreConformance` first. Never send a player id to the browser.
- **The options menu** (`/options`, `/options/panel`): one store a game, `createOptions({ game, defs })`; offer only the settings the game
  really honours (`common(...)` and its own defs). Read with `get` and apply in `subscribe`; never keep a second copy in the game's own
  storage. The panel asks in itself, never with a browser dialog. A module's section goes in with `add(optionSection(name, defs))`: its
  keys start with `name.`, and a key used twice throws. Honour "Less motion" in the game's code, and `reflectOptions` it for the CSS.
  `padBinding` beside `keyBinding` in the game's own defs (not in a section) for a controller button. A setting never changes a rule, a score or a payment.
- **The emotes** (`/emotes`, `/emotes/player`, `/emotes/wheel`): the admin's `emotes` setting (`"on"` by default) says whether
  Nanoterra's emotes show; pass it to `mountEmotes` as `nanoterraEmotes`, and with `"off"` neither send nor `playRemote` them.
  `createEmotes(hero)` once; the frame loop stays `hero.update(dt, motion)`. Load the clips only through `loadEmotes` (the
  wheel's `onOpen`), never with a static import. Send only `{ emote: id }`; a relay checks the id against `EMOTES`. An emote
  is display only: never a score, a rule or a payment.
- **The shop** (`/shop`, `/shop/d1`, `/shop/firestore`, `/shop/worker`, `/shop/panel`): the money goes straight from the player's
  wallet to the creator's address. The server holds **no key**: never add a seed, a private key or a send; it reads the ledger and
  matches a unique, clean amount exactly. Install it; never copy the starter's order, match, sweep, price or node files. Keep test
  mode on until the owner's own address is set AND `TEST_MODE` is off; a pay screen in test mode says "TEST MODE: DO NOT PAY", with
  no QR code, no address and the wallet key off. The server decides every price. `player(req)` is the PLAYER sign-in, never the
  admin's; the shop draws no sign-in (the panel's `signIn()` hook). The pay sheet's look is the game's only through `preview`, `next`, `celebrate`,
  `offer` and the `--n133-*` tokens (since 0.16.0); the try-on stage (since 0.18.0) only through `tryOn` (a dynamic import of `/shop/viewer`, the game's
  `body` for its own character, and `/shop/tryon.css` after `/shop/style.css`), and a tried look is never worn, saved or sent; the trust line "Paid straight to the creator. No network fee." is the kit's: never change, hide or
  copy it, and never write "no account". A store of the game's own passes `shopStoreConformance`. Merge
  `SHOP_CSP` into the game's policy; never replace it. "Delete my data" calls `store.forget(player, now)`. One receive address for each game: never
  give two games (or a game and another shop) the same `RECEIVE_ADDRESS`. A game with no cron trigger and no clock calls `shop.touch(ctx)` in its
  `GET /api/me` (since 0.33.0). Never give the shop an `onError` that drops its message. Since 0.36.0 the panel keeps the open order's id in
  `localStorage` (`n133.shop.v1:<base>`), so a pay sheet comes back after the phone dropped the page: add it to the game's privacy page, and mount the
  panel when the page starts.
- **Plays: charge for a round** (`/shop`, `plays.json`; since 0.15.0; SPEC step 15): a play is a round, a level, a life or a continue that a player
  buys and uses ONCE. Pay to play only: a round never pays out money or a prize of value, nothing bought is random or changes the odds, and no
  bought round is converted or moved. Ask the owner what a player pays for; stop if the answer is money, a prize of value, tickets or anything random. Check
  `plays.json` with `checkPlays`. D1: apply `/shop/d1-plays.sql` BEFORE the Worker that sells plays. Wire the admin's Paid rounds rules (the Legal card
  before 0.21.0): `legal: () => loadLegal(adminStore)` and `createD1Store(db, { plays: true })`; give the admin `plays` (and `unmatched: shop.unmatched`).
  Never change their defaults or press the owner's confirmation. The round's start posts a NEW `ref` to `/api/plays/use` and starts only after `used`; a paid
  round never pauses, and one that used a paid life or continue posts no score and earns nothing. Refunds are by hand: never add a key to send
  them. The listing file carries `"paidRounds": paidRoundsOn(plays)`. Say "ask a lawyer before you turn test mode off"; give no legal advice.

- **The player's sign-in** (`/player-signin`, `/player-signin/d1`, `/player-signin/firestore`, `/player-signin/panel`): a passkey (the passkey purse:
  a Nano account made in the browser from the passkey's PRF) or a wallet app (Berry Wallet, Nautilus), for a game with a server. It needs
  `@nano133/signin` too. The game's passkey SCHEME is its own and FROZEN: write it once, test it with fixed vectors (`schemeVector`), never edit it, never take a
  default. Choose the game's domain before the first player (a passkey belongs to one domain). `player(request)` is the shop's and the friends' player hook,
  never the admin's login; call `forget(player)` from "Delete my data". A store the game writes itself passes `playerSigninStoreConformance` first. Never
  print, log, store or send the seed.

- **The admin's sign-in** (`/admin-signin`, `/admin-signin/d1`, `/admin-signin/firestore`, `/admin-signin/panel`): the wallet sign-in of /admin, on ONE fixed
  route in every game, `/api/admin-signin`. Never write an admin sign-in of your own or move it to another path. Berry Wallet and Nautilus sign a text that names
  the ADMIN; NanChat never opens the admin. Only the owner's address makes an admin login; give
  `adminSignin.session` to `createAdminHandler`. Do not change its checks or its signed texts. The owner's linked passkeys (`passkeys: true`, since 0.12.0) only if
  the owner asks: only a wallet admin session links one, and a passkey opens /admin only while its link to the current owner exists. Never set `linkedTo` on a
  session yourself, and never loosen `adminAccess` beyond its two approved rules (the linked passkey, and `"nanoterra-admin"`).
  "Continue with Nanoterra" (`nanoterra: { clientId, secret }`, since 0.27.0) only if the owner asks: it trusts Nanoterra with /admin. A PLAYER's sign-in
  from Nanoterra (`via: "nanoterra"`) never opens it, and only the package writes the word `"nanoterra-admin"`. Ask the admin's sign-in before the connect.

- **The admin page** (`/admin/panel`, `/admin/style.css`; its look since 0.21.0): give `mountAdmin` `header: { name, back }` and let the panel draw the
  header (the game's name, "Back to the game", "Sign out"); the page draws no heading of its own. Load only `/admin/style.css` (it styles the sign-in too)
  and serve its font files from the game's own origin (`font-src 'self'`). Nanoterra's theme is the default; a game's own default or colours go in
  `theme`, never in `--n133-*` tokens, which no longer reach the admin. To hide a part of a game from players (since 0.32.0): the handler's
  `testers: true` (Settings > Testers) and `isTester` for the server's own signed-in player, never an address from the request.

- **Nanoterra connect** (`/connect`, `/connect/worker`, `/connect/node`, `/connect/d1`, `/connect/firestore`, `/connect/conformance`; since 0.17.0):
  Sign in from Nanoterra for a game with a server. Install it; never write or copy a state, a state cookie, a token call, a compare or a confirm
  screen. The game gives the client id and the secret (a secret: never print, log or commit it; a placeholder secret is refused, and a test uses
  `connectTestSecret()`), `signIn` (its own session, `via: "nanoterra"`,
  never an admin login), `session`, and a "works once" store. Its own rules go in `arrived`, `same` and `signIn`; never change a check, a cookie,
  a form or the order of the screens. `after` is a fixed path on the game's site. Run `connectConformance` on the game's mounted routes with test
  values only; never sign in to a live site to test it. Since 0.40.0 the `?lang=` of Nanoterra's link waits in a `__Host-nanoterra-lang` cookie
  (15 minutes at most) and comes back on `after`: name that cookie on the game's privacy page. **Connect my game** (since 0.41.0, a Worker):
  `env = await withNanoterraPair(env)` first, then `createWorkerConnectGame(env, { address }).handle(request)` under `/nanoterra/`, before the
  connect. The game makes the secret and keeps it in `meta`; a `NANOTERRA_SECRET` set by hand wins. It turns on the admin's sign-in from Nanoterra too: tell the
  owner. Never log `env` after it, show the `nanoterra-pair` row or send it anywhere.

- **Maintenance** (`/maintenance`; since 0.19.0): the owner's Maintenance switch in /admin (Settings). Give the admin handler `maintenance: { tell:
  nanoterraTeller({ clientId, secret }) }` with the SAME client id and secret as the connect (never a second key; never print, log or send the secret).
  The game's router calls `maintenanceGate(request, await loadMaintenance(store), { page })` FIRST, with the game's own "Back soon" look; it stops
  only a player's page load, never the API, the files or the listing file, so a round under way finishes and keeps its result. A Worker with static
  pages lets the Worker run first for them (`run_worker_first`) and serves the files through `ASSETS`. Never stop `/admin` or the admin's sign-in.

- **The clock** (`/clock`; since 0.22.0; SPEC step 18): only for a Cloudflare account with more than 5 games (the Workers Free plan gives 5 cron
  triggers). The clock Worker is `export default createClock()` with one service binding for each game (`GAME_<NAME>`, `"entrypoint": "Clock"`) and
  the account's one cron trigger. Each game keeps its `scheduled` handler and adds the class `Clock extends WorkerEntrypoint<Env>` with ONE method,
  `tick()`: no argument, no secret in its result; both call one `timedJob(env, now)`. The class stays in the game: never import `cloudflare:workers`
  in a package, and give the game's Node tests the stand-in for it. Never take a selling game's own trigger away before the clock runs the game.
  "Run now" stays off (no `RUN_KEY`, `"workers_dev": false`) unless the owner asks; never print, log or commit the key.

- **An Unreal Engine web game** (`/engine`, `/engine/body`; since 0.22.0; SPEC step 19): the page's half of the bridge to an Unreal Engine 5.9 web
  build. The game's half is the C++ plugin `Plugins/NanoPage` of nano133-com/nano-unreal-starter: the package ships no C++, and no kit code goes into
  the C++. One line each way, never a command. `tellGame(stateLine(look, sheetOpen))` says only how things look: never a rule, a score or a speed (a
  player can type any line into the console). A line of the game (`onGame`) is a fact for the screen only: never a sale, a prize or a score on a line
  alone. Never call `window.nanoPage` at the page's start: `tellGame` keeps the line until the game is there. `/engine` loads no Three.js; import
  `/engine/body` only with `import()` inside `whenGameIsThere`, and only when the game draws the kit's character. The body is a drawing only: the
  same collider, speed and jump for every body.

## Working in this repository

- `npm test` runs every package's tests (mock ledger; no network, no money).
- Each package ships its part of this file as its own `AGENTS.md` (npm: `node_modules/@nano133/<name>/AGENTS.md`).
  After an edit of a package's part here, run `node scripts/agents-md.mjs`; `npm test` fails when one differs.
- Packages have no runtime dependencies; keep it that way. (`@nano133/nanoterra/player-signin` and `/admin-signin` name `@nano133/signin` as an optional peer, as the character
  names `three`; the root `build` builds `@nano133/signin` first for that.)
- Code comments and docs: plain, direct English.
