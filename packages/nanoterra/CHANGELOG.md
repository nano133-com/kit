# Changelog

## 0.43.0 (2026-12-29)

**For a game maker: game controller auto-focus and navigation on the Sign in from Nanoterra screens (`"Switch to <name>?"`, `"Sign in as <name>?"`, and error pages).** No code change needed; games using `CONNECT_CSP` and `@nano133/nanoterra/connect/style.css` get this on update.

- **Auto-focus and navigation (`/connect`):** When a standard controller is connected on a `/connect` screen, the page automatically focuses and highlights the primary button (`button.primary`, `[autofocus]`, or the guest link) with `data-n133-input="pad"`. D-pad and left stick move between buttons, and **A** activates the focused button only after a fresh release-and-press (never on a held button carried over from Nanoterra or a Safari/WebKit waking press). Any form submission locks out further controller clicks so a slow response cannot double-submit a one-time bind token.
- **iPad Chrome (`CriOS/`) focus recovery:** If Chrome on iPad opens or returns to a `/connect` screen without WebView focus, the page runs the same 500 ms `#_pad…` same-document fragment nudge as `listenPad` (zero reload of `/nanoterra/callback`, original URL restored cleanly) so the controller works without tapping the screen first.
- **Strict hash-pinned CSP (`CONNECT_CSP`, `CONNECT_PAD_SCRIPT`):** `CONNECT_CSP` allows only this fixed inline controller script by its exact SHA-256 hash (no `'unsafe-inline'`, no `'self'`, no request data). `/connect` exports `CONNECT_PAD_SCRIPT` for games that build custom HTML via `screens.render`.
- **Stylesheet (`/connect/style.css`):** Shows the 3 px focus ring on `:root[data-n133-input="pad"] button:focus` and `.nt-go a:focus` so WebKit/iPad Chrome displays the focus ring reliably.

## 0.42.0 (2026-12-29)

**For a game maker: Friends frame language option, landscape QR sign-in layout, and cleaner line breaks.** No code change needed unless your game passes `lang` to `mountFriends`.

- **Friends panel `lang`:** `mountFriends` and `windowUrl` accept an optional `lang` (for example `"ja"`, `"pt-BR"`, `"zh-Hans"`) and append `&lang=...` to Nanoterra's `/embed/friends` URL. Omitting `lang` keeps the existing URL unchanged.
- **Sign-in QR code on a sideways phone:** in landscape (`max-height: 520px`), the QR screen widens and places the QR code beside the text, capped to the sheet's height in whole pixels per module so both Berry Wallet and Nautilus codes fit whole without scrolling.
- **Line breaks:** Options row help lines use `word-break: auto-phrase` and `text-wrap: pretty` to avoid lone trailing characters in Japanese and Chinese. Multi-word wallet names ("Berry Wallet") stay together on one line in the sign-in sheet.

## 0.41.5 (2026-12-28)

**For a game maker: three controller fixes in sheets and Options.** No code change.

- **Options — Reset to defaults:** confirming Reset disables the button and now keeps the focus on the last enabled control in the panel (or Close)
  instead of dropping it to the page.
- **Scrolled sheets:** Up and Down unfold vertical scroll containers inside a sheet, so rows scrolled behind a fixed header stay in on-screen order
  and never jump between Close and the rows out of order. Scrolling up to a slider, choice or list row in Options also brings its label into view.
- **Left and Right in a sheet:** pressing Left or Right moves only to a key beside the focused key on screen (and never to one clipped behind a
  scroll container), so the end of a row never jumps to a key far above or below.

## 0.41.4 (2026-12-28)

**For a game maker: a long sign-in title keeps your game's name together.** No code change.

- The sheet's title balances its lines: "Sign in to / Rumble Raft", not "Sign in to Rumble / Raft".

## 0.41.3 (2026-12-28)

**For a game maker: the player's sign-in card names your game, and is shorter.** No code change, if your game gives no `title` of its own and styles nothing on the first screen's line.

- The sheet's title is "Sign in to <name>", from the mount's `name`.
- The line "Free. No password." over "Sign in with Berry Wallet" is gone, also with your own `lead`. "Approve it, then come back." still shows while
  the page waits. `lead` now stands only where the wallets are tiles (`ways` with no Berry Wallet).
- **A style on that line:** it is hidden until a press. A game that draws a picture or a border on `.n133s-lead` must hang it on another element.
- Less room under "Get Berry Wallet"; a card in the middle of a wide screen keeps no room for a home bar.
- **Own words:** a game with its own `title` word keeps it. Add `titleFor: (name) => …` to name the game there too. A game that gives the `title`
  option keeps that title.

## 0.41.2 (2026-12-28)

**For a game maker: a fix for a controller that does nothing after another tab, in Chrome on an iPad.** No code change in a game that calls
`listenPad`.

- Chrome on an iPad or iPhone can show a page again without the focus, and then the controller does nothing until a touch. `listenPad` now asks for
  the focus again: the address gets a `#_pad…` part for half a second, then the old address comes back. No reload, no new history entry, and your
  `popstate` and `hashchange` listeners do not hear it.
- Only that browser, only a page that has seen a controller, and never while the player types in a field. Safari is not changed.
- A game that reads the controller with its own code and never calls `listenPad` does not get this.

## 0.41.1 (2026-12-28)

**For a game maker: three small faults of "Connect my game" are gone.** No code change in your game.

- A `NANOTERRA_CLIENT_ID` set by hand with no `NANOTERRA_SECRET` no longer turns off the pair from the button. Only a secret set by hand does.
- A save that the database did and still reported as an error now answers `ok`, so sign-in does not stop until a second press. When the database
  does not say what it keeps, the route answers 500 with no word, and Nanoterra drops no secret.
- `/admin` on a phone: the "Saved." note beside a long switch name stays on one line.

## 0.41.0 (2026-12-28)

**For a game maker: your game can take "Connect my game" from nanoterra.party. One press gives it Sign in from Nanoterra, with nothing to copy.
It is off until your code turns it on** (README, "Connect my game"). It also turns on the admin's sign-in from Nanoterra, as a secret set by hand
does.

- **New** (`/connect/worker`): `withNanoterraPair(env)` (the hand settings first, then the stored pair) and `createWorkerConnectGame(env, …)` (the
  route `GET /nanoterra/connect`). The game makes its secret, keeps it in one row of `meta` (no migration) and sends Nanoterra only its hash.
  `/connect` has `answerConnectGame` for another host, and `/connect/d1` has `createD1Made`, `readD1Pair` and `saveD1Pair`.
- **Sign in from Nanoterra with a stored pair:** the game writes down each pending sign-in, and Continue takes only one of those, so that a copy of
  the database signs nobody in. A Worker does this by itself (the `hits` table). A secret set by hand works as before.

## 0.40.1 (2026-12-27)

**For a game maker: a few long words no longer break or stick out. Your code does not change.**

- **Options:** the keys of a choice share the row, a longer word takes the room it needs, and a key whose word does not fit goes to the next line.
  A word such as "Medium" no longer breaks in two on a small phone.
- **Emote wheel:** the middle disc grows for a long word on Edit. In Edit, the list takes a column off while its tiles do not fit (long names, or a
  game's wider gaps). A game's own CSS for three columns, or for a larger place size, can go.
- **Shop:** the two lines of the test stamp break evenly (Japanese left one character alone). The Portuguese trust line has no gendered word.

## 0.40.0 (2026-12-27)

**For a game maker: every panel that a player sees can now be in your game's language.** (The admin stays in English.) A game that gives no words sees
the layout changes, the two bug fixes, the new words for a call with no answer and the `/connect` cookie below.

- **Options, Friends and the emote wheel take `words`** (`/options/panel`, `/friends/panel`, `/emotes/panel`): `OPTIONS_WORDS`, `FRIENDS_WORDS` and
  `EMOTES_WORDS` are the defaults. A game that swapped the panel's text in the page can stop: give `words`.
- **The shop takes `lang`** (`/shop/panel`): "TEST MODE: DO NOT PAY" and the trust line in Spanish, Portuguese, Simplified Chinese, Japanese and
  Russian. A game cannot change these lines; the kit translates them.
- **The sign-in sheet takes `words.anyWallet`**: the "Another wallet" step's sentences, each whole.
- **One sentence for no answer** (`NO_ANSWER`): an order or a wallet request that does not start gives it to `refusal` with status 0, also for a
  proxy's error page. The browser's own words ("Failed to fetch") and "The server answered 502" no longer show in the player's panels: a waiting
  payment, the passkey and the Friends list show their own no-answer lines for such a page.
- **Long words fit.** The copy key has a line of its own under the address (also in English). Shop tabs, a long look name and full-width keys wrap.
  A Buy key that leaves a name no room goes below it.
  The "last used" mark stays in its tile, and Nautilus's code never breaks in two. Take your CSS workarounds out.
- **The language of Nanoterra's link comes back** (`/connect`): `?lang=` on the start route is on `after` again. It waits in a new cookie,
  `__Host-nanoterra-lang` (15 minutes at most). **Name it on your Privacy page.**
- **Fixed:** a friend who was online with no place read "Online · Online". The Friends list keeps the focus on the same key after a refresh, also with
  other words.
- Builds grow a little: the emote wheel by about 0.2 kB and the shop panel by about 0.7 kB (gzip).

## 0.39.1 (2026-12-27)

**For a game maker: nobody signs in with NanChat, also in a game that names it.** Update both packages: `@nano133/nanoterra` 0.39.1 and
`@nano133/signin` 0.5.4.

- **Player's sign-in** (`/player-signin`, server and panel): `"nanchat"` in `ways` is ignored. The sheet has no NanChat choice, there is no `/nanchat`
  route, and a start or a check that names it is refused. A game that names it still builds: take it out of `ways`.
- **If your game's list of wallet routes names `/api/signin/nanchat`** (the paths that skip the Origin check), take that path out. It is not a route now.
- A player who signed in with NanChat keeps the account: the same Nano address signs in with a wallet app that holds its key. A session that was made
  before lasts until it ends.
- `WAYS` is Berry Wallet and Nautilus. The type `Way` still has `"nanchat"`, and the `nanchat` limits and `PlayerSigninWords.scanCamera` stay, unused,
  so that a game's code still builds.
- `playerSigninStoreConformance` no longer asks a store to keep a NanChat request.

## 0.39.0 (2026-12-27)

**For a game maker: the sign-in no longer offers NanChat.** A game that names no wallet apps now offers Berry Wallet and Nautilus. If your game
passes its own `ways` with `"nanchat"` in it, take it out. A player who signed in with NanChat before keeps the account: the same Nano address signs
in with a wallet app that holds its key.

- **Sign-in** (`/player-signin`): the default wallet apps are Berry Wallet and Nautilus, on the server and in the panel (`DEFAULT_WAYS`). `ways` still
  takes `"nanchat"`, so a game that names it keeps building and working until you take it out.
- **Admin sign-in** (`/admin-signin`): NanChat never opens the admin. The `nanchat` option is ignored, a start with it is refused and there is no
  `/nanchat` route. `ADMIN_NANCHAT_NOTE` is gone from `/admin-signin/panel`, and `ADMIN_SIGNIN_LIMITS` has no `nanchatRoute`, `nanchatAll` or
  `nanchatNonce`: a game that uses one of these has to drop it.
- **No code made from an IP address stays on an order** (`/shop`). The shop writes none on a new order, and its `tidy` takes an older order's off
  after a day, in D1 and in Firestore. An order and its sale stay as they were. A game that has its own job for this can drop it. **Change your privacy
  page** if it says an order keeps such a code. A game with its own shop store has to do the same in its `tidy`: `shopStoreConformance` asks for it.
  A game in test mode now runs this clean-up on `shop.touch()` too.
- **Fewer rows that nothing removes** (`/shop`). A game with no plays counts nothing at `/api/plays/use`. D1's short counts (under 10 minutes) are
  now kept under keys that the games' 10-minute clean-up of `hits` deletes. Rows that are already there under `use|...` stay: delete them in your clean-up.
- **Both passkey keys show on a phone held sideways** (`/player-signin/panel`). Since 0.37.0, **Make a passkey** could be below the edge of the
  screen. The step is wider there and the two keys share a row.

## 0.38.0 (2026-12-26)

- **A game can no longer name `https://nano133.com` as Nanoterra's site** (`/connect`, `/maintenance`, `/friends/panel`, `/ticket`, the admin's
  "Continue with Nanoterra"). That site no longer answers Nanoterra's addresses. A game that names it is now "not set up", and the package trusts one
  site less. Leave the setting out: take `NANOTERRA_ORIGIN`, `site` and `origin` out of a game that has them.
- **`NANOTERRA_OLD_SITE` is gone.** It was an export of `/connect`. A game that imports it has to drop the import.
- **The Options panel is easier to use on a phone** (`/options/panel`). The key that opens it, the close key, the choices, the sliders, the key caps
  and the buttons are 48 px (they were 44). The help, the group titles, the choices and the buttons have text 1 px larger. The rows have less padding, so the
  panel is about as tall as before. A game that dresses these parts keeps its own sizes.
- **The try-on's price takes the game's words** (`/shop/panel`): new `trayPrice`. A game that writes a dollar its own way gives it. A game that
  declares its try-on words as a complete `TryOnWords` adds it.

## 0.37.0 (2026-12-26)

- **A returning player is not led into a second account** (`/player-signin/panel`). On a new device, or after cleared site data, the passkey step
  had **Make a passkey** as its main key. A new passkey is a new account with none of the looks, so a player could buy a look twice. Now **Use my
  passkey** is the main key in every browser, and a browser that remembers no passkey says: "First time here? Make a passkey. It starts a new
  account."
- **The pay sheet says what a payment needs** (`/shop/panel`). A player with no wallet app had no way on from the sheet. It now says "Need a wallet
  with XNO?" with **Get Berry Wallet** (the store of the player's device, in a new tab).
- **Words:** new `firstPasskey` (the sign-in sheet), `needWallet` and `getWallet` (the pay sheet). A game that translates the sheets' words adds
  them. A game whose own `passkeyText` already warns about a second passkey can shorten it.
- Nothing to change on the server.

## 0.36.0 (2026-12-25)

- **The pay sheet comes back** (`/shop/panel`). A phone can drop the page while the wallet app is in front, and the new page showed nothing about the
  payment. Now the next page shows the sheet again: "paid" (`onOwned` or `onCredit` hears it), or the ways to pay while the order waits. The player's
  own close of a pay sheet ends it, and so does "paid" on the screen. **The browser keeps one new entry**, `localStorage["n133.shop.v1:<base>"]` (the open order's id and the time): add
  it to your privacy page. Nothing to change on the server. A game that loads the shop's code late mounts it at the start.
- **A screen behind a modal no longer takes the controller** (`/input`). A result card that came on a timer under an open menu got the pad, could not
  take the focus, and left a player with only a controller stuck. The pad now stays in the `<dialog>` (or the kit's Options or sign-in panel) until it
  closes. `sheetOpened` takes `modal: true` for a covering panel of your own. The Options panel lets the pad go to your own `confirm` card.
- **Engine games: the press that closes a sheet no longer acts in the game** (`/input`). New `gameWaits()` and `onGameWaits(fn)`: true while a sheet is
  open and until the controller button that closed it is up, then 100 ms. Unreal, Godot and Unity pages use them in place of `sheetsOpen() > 0`.

## 0.35.0 (2026-12-24)

- **A Mac can open Berry Wallet from the QR screen** (`/player-signin/panel`). With a mouse on a Mac, the first screen has "Open on this Mac" next to
  "Other ways": the same request as the QR code. Berry Wallet runs on the Macs with an Apple chip.
- **Words:** new `openMac`. A game that translates the sheet's words adds it.

## 0.34.0 (2026-12-24)

- **The player's sign-in: one key** (`/player-signin/panel`). The first screen is "Sign in with Berry Wallet", then "QR code", "Other ways" and
  "Get Berry Wallet". The wallet's request is made when the sheet shows, so the key is the wallet's own link and one press opens the app (it was two:
  the tile, then "Open Berry Wallet"). With a mouse the QR code shows at once. The passkey, NanChat, Nautilus and "Another wallet" are under "Other
  ways". A game whose `ways` leave out Berry Wallet gets the older first screen.
- **A reload no longer loses a wallet sign-in.** A phone can drop the page while the wallet app is in front. The page remembers the request that was
  opened (its id and link; a session still needs the server's cookie), and `mountPlayerSignin` finishes it when the page starts: it calls `onSignedIn`, else
  it loads the page once more. While an opened
  request waits, the sheet offers that one again and makes no new one until the player presses the key.
- **A game with a sheet of its own** (`signInView`): call `reset()` each time the sheet shows (it makes the request) and `resume()` once when the page
  starts.
- **Words:** the default `lead` is "Free. No password.". New: `signInWith`, `qrKey`, `otherWays`, `getWallet`, `approveBack`, `scanShort`,
  `scanOnlyYours`, `usedAlready`. A game that set a long `lead` can drop it.
- **Sign-out** (`/player-signin`): `POST /api/signout` also drops the starter cookie, so a request that was approved and never delivered cannot sign
  the browser in again.
- **Server code:** nothing to change. A start now counts when the sheet shows with no young request (20 in 10 minutes for one visitor, as before).

## 0.33.0 (2026-12-23)

- **The payment scan reads every waiting payment** (`/shop`). The server never receives a payment (it holds no key), so each one waits on the
  creator's address until their wallet receives it, and a node lists the waiting payments in the order of their hashes, not newest first. The scan
  asked for 50 entries: with 50 or more waiting, a new payment could be absent from every answer, and its player never got the look. Now a first
  read that comes back full is followed by pages (`sorting` and `offset`), up to `WAITING_MAX` (1,000) waiting payments, and the address's history
  is read on with `head`, back to the oldest held order's start, up to `HISTORY_MAX` (1,050) entries. A game with fewer than 50 waiting payments
  and fewer than 50 new entries on its address makes the same two reads as before (the second node, below, repeats them in the first 10 seconds
  of a minute).
  - A list that was not read to its end (the bounds, a node that gives the same page again, a page that no node answered) is named in the scan's
    result: `full` is `"waiting"`, `"received"` or `"both"`. What was read is settled all the same. `onError` hears each list once in 10 minutes,
    and the admin's "Check payments" says "Many payments wait in your wallet: receive them there, or a new payment can be missed." (the waiting
    payments) or "Your wallet received many payments lately, and one can be missed. If this stays, compare your wallet with Sales." (the history alone).
  - The payments of the first reads are settled before any page is asked, and a node that
    refuses a page is not put to rest, so it never hides one of them.
  - Measured on the three public nodes of `PUBLIC_NODES` on 2026-12-23: each gives sorted pages with an `offset`. One refuses the text `"0"` as an
    offset, so the first page names none.
- **A second node.** A node that answers but is behind the network gives an old list with no error, so the next node was never asked. In the first
  10 seconds of each minute (`SECOND_NODE_MS`) a scan that read both lists to their end and left an order unpaid reads again with another node of
  the game's list first. When no other node answers, the first read stands. When the first node knows the send too, its
  time for it counts as well: a node that caught up a moment ago gives old sends a new time. `rpc()` gives the answering node's `url` beside its name.
- **`shop.touch(ctx)`: a scan from the game's own route.** A game with no cron trigger and no clock found a payment only while a pay screen was
  open. One line at the end of a route that every page load reaches (the starter's `GET /api/me`) runs the scan in the background. It never throws,
  asks no node when no order is held or in test mode, and one copy of the server starts one such scan in 30 seconds at most (`TOUCH_GAP_MS`).
- **A look is not sold twice to one player.** A player with two open orders that share a look (one for the look, one for it with others) could pay
  both, and the second payment gave nothing for that look. Now an open order ends for its player when another order of theirs gives one of its
  looks: the pay view has `status: "expired"` and `owned` (the looks), and the sheet takes every way to pay away and says "You own a look of this
  order already. Do not pay it." (`words.ownedAlready`); `onOwned` hears those looks, and "Check again" stays. A payment of such an order all the
  same is paid, gives the other looks, and names the owned ones in `settled[].twice` and to `onError` ("send that part back"),
  with the payment's block (`settled[].hash`): the admin's "Find a sale" finds it by that.
- **Faults are no longer silent.** `onError` hears a scan that failed, whoever asked for it (before: only a pay screen's check; the cron's
  `shop.scan()` and the admin's check gave the error only in their result). With no `onError`, the shop's faults go to `console.error`. A game
  that logs `scan.error` itself now has two lines for one fault: remove its own.
- **A node that moved is a node that failed.** `rpc()` read every error with "not found" in it as "this account does not exist", so a first node that
  answers HTTP 404 with `{ "error": "Not Found" }` gave an empty list with no error, and no other node was asked. Now only the node's own "Account not
  found" and "Block not found" mean that.
- **True words when a price is busy.** "Try again in a minute." was not true: an amount is held for up to 75 minutes. The 503 says "Many players
  are paying this price right now. Try again later.", and `onError` hears each refusal ("order refused: every amount of 0.01 dollars is held").
- **The docs: one receive address for each game.** The match is the address, the exact amount and the time: the shop cannot tell which game a
  payment on a shared address is for. See the README's money rules.
- **What a game must change:** nothing to keep working. Three things to check: a game with `"crons": []` and no clock adds `shop.touch(ctx)`; a
  game whose test expects the words "Try again in a minute." changes it; and a mock node of the game's own that gives 50 or more waiting payments
  must answer `count`, `offset` and `sorting` (the kit's `MockNode` in `test/shop-helpers.ts` does). No migration, and no change of a store: the
  scan uses `owned(player)`, which every `ShopStore` has.

## 0.32.0 (2026-12-23)

- **Testers** (`/admin`). A creator had no way to ship a part of a game that is not finished and let only some players see it. With the handler's
  `testers: true`, Settings has **Testers**: a list of Nano addresses. `isTester(store, player, owner)` answers the game's server with one yes or no
  for its signed-in player; the owner is always a tester.
  - The routes: `GET` and `POST {base}/testers`, behind the same guard and origin rule as every route. An address needs a right checksum; 100 at most.
    A save carries the list that the page read (`was`), and is refused (409) when the list changed since.
  - The stores: `readTesters()` and `saveTesters(list, now)`, both optional. D1 keeps the list as the `meta` row `testers`, Firestore as
    `meta/testers`. **No migration.** The store contract has a case for them.
  - The list is not a setting: `loadGameSettings` never holds it, the summary says only `canSetTesters`, and no route gives it to anyone but the owner.
- **What a game must change:** nothing. Without the option there is no route and no card.

## 0.31.0 (2026-12-18)

- **One order for several looks** (`/shop`). A player who tried on three items met three orders and three payments, and a player who paid one of
  them thought the other two were paid too. Now one order can hold several looks: one amount (the sum of their prices), one payment, and every
  look is the player's in the same step.
  - The route: `POST {base}` `{ lookIds: ["red-coat", "blue-cap"] }` (1 to `MAX_LOOKS_PER_ORDER`, 8; each a look for sale, named once, that the
    player does not own). The server adds the prices, as it decides each one. The pay view's `lookId` is the ids sorted and joined with "+"
    (`"blue-cap+red-coat"`), and `lookIds` lists them. The same looks in any order give the same open order again.
  - The panel: `shop.buyMany(lookIds)`, beside `buy(lookId)`. The sheet names the order "3 items" (`words.items`), its success says "3 items are
    yours" (`words.paidMany`, and `words.wearingMany`), and `onOwned` is called for each look.
  - The stores: an order of several looks keeps the joined text in its `lookId` (D1: the `look_id` column). **No migration**: no new column, no
    new table. `joinLooks(ids)` writes the text and `looksOf(order)` reads it. A look's id never has a "+" (lowercase letters, digits and dashes).
    `settle` gives every look of the order in its one step (D1: one batch; Firestore: one transaction), each once, and a late payment gives none.
  - The conformance suite has the case ("an order of several looks: ..."): a game with its own store runs it, and must give each look of
    `looksOf(order)`. A store that is not changed would keep ONE owned row with the joined id, which is no look: run the suite before 0.31.0 is used.
  - The admin: such an order's name is its looks' names joined with " + ". On the shelf it counts as one sale of each look; its money is one sum,
    so it is in the totals and in the best sellers (as its own row), not in one look's own money.
- **What a game must change:** nothing. A game that wants it calls `shop.buyMany(ids)` from its own Buy key. A game with its own `ShopStore`
  changes its `settle` first.

## 0.30.1 (2026-12-18)

- **The sign-in and the friends panel say "Back" too.** 0.30.0 gave the line with B's picture to Options, the shop and the emote wheel; a player
  with a pad met two sheets without it. Now every sheet of the kit has it, at its bottom right, only while the pad is the last input. In the friends
  panel it is under the list, and under Nanoterra's window when the panel shows that.
- The shop's and the sign-in's line say the game's own word (`words.back`), so a game in another language has no English word there. Options, the
  emote wheel and the friends panel have no words of the game's: they say "Back".
- Seen in Chrome and WebKit with a stand-in pad on the pad check, at 390 x 844, 844 x 390, 1180 x 820 and 1280 x 800, light and dark. No real pad
  was used.
- **What a game must change:** nothing.

## 0.30.0 (2026-12-18)

- **A pad's hints** (`/input`). A player with a controller could not know that Start opens the menu, which button opens the emote wheel, or that B
  goes back: nothing on the screen said so. Now a small picture of the button shows on the key that it presses, only while the pad is the last
  input (`<html data-n133-input="pad">`). A finger, a mouse click or a key takes every hint away again.
  - `padGlyph(button, size?)`: the button's picture, an inline SVG in the text colour. It shows the button's PLACE, as `PadButton` names it, so it is
    right on every make: four dots in a diamond with one filled (a face button), a cross with one arm filled (the D-pad), a round button with three
    lines (Start) or two squares (Select). A shoulder, a trigger and a stick press are a cap with their letters ("LB", "RT", "LS").
  - `padHint(button, words?)`: the picture, with a word beside it when given (`padHint("East", "Back")`), for a key or a screen of the game's own.
    It is made hidden; the one rule of the new `@nano133/nanoterra/input/style.css` shows it while the pad is the last input. Without that file a
    hint never shows.
  - `mountOptions(el, store, { padHint: "Start" })` puts the picture on the Options key. `mountEmotes(el, { padHint })` puts it on the Emotes key, in
    the key cap's place; a function there is asked again at each change of the options, so `() => options.get("pad.emotes")` follows the player's own
    button. Both name the button that the game's own `listenPad` press uses: the panels still do not read the pad.
  - Options, the shop and the emote wheel say "Back" with B's picture at their bottom right. In Options and the shop it is a line under the rows (the
    rows end above it); on the wheel it is a pill in the corner of the dim page, out of the wheel's way, and not in Edit.
  - The controller caps of the Options panel show the picture of the button's place where they showed a letter ("A"). A screen reader hears the same
    words as before (`padLabel`). `{key:pad.jump}` in a help line still gives the letter.
- **Sizes:** the emote wheel 8,901 B gzipped (+979 B) and the shop's panel 16,056 B (+917 B): both now hold the pictures of the 16 buttons. A page
  with more than one of the kit's sheets pays for them once.
- Seen in Chrome and WebKit with a stand-in pad on the pad check, at 390 x 844, 844 x 390, 667 x 375, 1180 x 820 and 1280 x 800, light and dark. No
  real pad was used.
- The README says how a `<dialog>` of the game's own closes as a sheet: the `sheetOpened` close with `dialog.close()` and at its `cancel` event. At
  its `close` event, which comes later, a pad's read in between meets a shut dialog and warns ("a sheet's root is hidden, and nothing closed it").
- **What a game must change:** nothing. To show the hints on its keys, a game names the buttons (`padHint` above). The pad check does.

## 0.29.2 (2026-12-17)

- **The game's own Friends list keeps the focus.** The open panel reads the list every 20 seconds and drew every row again, so a focused key in a row
  (Accept, Invite, Remove and the others) was removed and the focus fell to the page: a game controller's ring went away and its next press started
  from the top of the panel, and a keyboard or a screen reader lost its place. It was so since the list came (0.6.0). Now a view that shows the same
  is not drawn again, and when it does change, the focus stays on the same key of the same person. When that key is gone (an accepted or declined
  request), the focus goes to the first key of the person's row, else of the row now in its place, else to Add. A focus outside the list does not
  move. Seen in Chrome and WebKit with a stand-in pad on the pad check, for 75 seconds and with a list that changes. The Nanoterra window
  (`mode: "nanoterra"`) is not the kit's list and does not change.
- **What a game must change:** nothing.

## 0.29.1 (2026-12-17)

- **Up and down in a sheet go to the next row first.** In Options with More options open and Reset to defaults shown (any option changed), Down
  from Quality's chosen key skipped both rows of the Keys group (the Jump and Emotes wheel controller caps, at the right edge) and went to Reset to
  defaults, at the left far below; Up from Reset went back to Quality. So the D-pad went down past the controller caps. It happened with Quality on
  Medium (a phone's default) on a phone and on a tablet, upright or sideways, and with Low at every size. The old score (the distance along, plus
  twice the distance across, 0 when the boxes overlap across the move) let a key far down the same column win over the next row's key at the side.
  A review of the pad check page found it.
  - Up and down from a key take the beam rule of Android's FocusFinder, as a TV or a console moves, in four steps: a key of the same row (out of the
    beam, and not wholly ahead) counts only when no key in the beam lies ahead; a key drops out when another lies wholly between it and the focused
    key; a key in the beam (its box overlaps the focused key across the move) wins over one outside it; else the lower 13 x gap² + offset² wins (the
    gap between the edges along the move, the offset between the centres across it). Each step looks at all the keys, so their order in the page
    changes the answer only in a tie. A key still counts only when its centre is 1 px or more ahead. Left and right keep the old score: no left or
    right move of the probes below passes over a key of its row or leaves the row while one is ahead, and Android's weights there took a key three
    rows up over the next row's key.
  - **From a key, two boxes that overlap by 6 px or less are apart.** The square boxes of the emote wheel's round places overlap the next place's
    across the move by up to 4.3 px. So in the wheel's Edit on a phone, upright or sideways, no move went to Done: once the ring left Done, the D-pad
    never came back to it, and only B (which closes the whole wheel) got out. In the wheel at 360x780 and 844x390, Down from the top place and Up from
    the bottom one went to a place beside them, not to Edit. Both were so in 0.29.0. Now Down from the top place, Up from the bottom one, and Left and
    Right from the side places go to Edit, or to Done in the Edit; in the Edit, Down from a lower place (on a phone upright) and Right from a place at
    the right (on a phone held sideways) go to the list of emotes, not to the next place on the ring. Along the move: in Looks on a phone held
    sideways, the list can scroll the tabs 3 px under the header line, and the tabs are still between the first Buy and Close, so Up from that Buy
    and Down from Close go to them there too.
  - Where the ring lands with the focus on no key (a tap on a title, the focus on `<body>`, a sheet of the game's own that focuses no key) does not
    change: it keeps the old score, with any overlap as the beam. From the middle of the sheet's top edge, the new rule would take a small Close in a
    corner before the first key under the title, and the first A would close the sheet. The probes below found no change in 1,245 such landings (the
    focus on `<body>`, on the sheet or on a title, then A or a direction) and in 1,625 more of the second, and a Paused card of the game's own with a
    Close in its corner still gets the ring on Resume.
  - Two probes walked every sheet of the pad check with a stand-in pad: Options (More options shut and open, Quality Low, Medium and High, Reset to
    defaults shown and not), the sign-in's first screen and its wallet list, Looks, its offer and its pay sheet, the emote wheel and its Edit, Friends
    and the Paused card. The first pressed each direction on each key with the lists at their top, in Chrome at 360x780, 390x844, 430x932, 844x390,
    932x430, 1032x1376, 1376x1032, 1280x800 and 1024x600 and in WebKit at 390x844, 844x390 and 1032x1376 (180 sheets in all): every key is reached
    from where the ring lands. Of 5,200 moves (each key, each direction), 233 changed: 206 up or down, and 27 left or right (all 27 in the emote wheel
    and its Edit). 134 up or down moves passed over a key before, none now. The second pressed each direction on each key at every scroll state of the
    list, in the same browsers and sizes and in Chrome at 744x1133 (with Looks on Spade and Friends with its Block confirm too): in 0.29.0, 363 of
    9,528 moves went up or down over a key; now none of 9,556 does, and from every key at every scroll state every key is reached. Down from Quality
    goes to Jump's cap, the Emotes wheel cap, then Reset to defaults, at every size. The other changes take the next row too (Close and the last
    wallet go to Back in the wallet list; Close in Looks goes down to the tabs, and the first Buy up to them), or the key most in line in the next row
    (the middle wallet under "Use a passkey", Decline over Remove in Friends, Cheer under Point in the wheel's Edit).
- **The pad check:** try a game controller with the kit at https://nano133-com.github.io/kit/pad-check/ (README "A game controller", SPEC step 20).
  Each release of `@nano133/nanoterra` or `@nano133/signin` publishes it again with the newest packages on npm (`tools/pad-check` in the repository).
- **What a game must change:** nothing. A sheet of the game's own moves by the same rule.
- Size (gzip): `listenPad` +172 B (4,531 B alone); `sheetOpened` and the kit's sheets do not change.

## 0.29.0 (2026-12-17)

- **New: a game controller** (`listenPad`, on the path `@nano133/nanoterra/input`; README "A game controller"; SPEC step 20). The owner asked for a
  controller in every game of the kit (2026-12-16). Only three places in the games read a pad, each its own way, and the Arcade's two found different
  faults: its menus lost the first press, and Feeless Freeway leaked a hold for two buttons of one action, kept a button down after the pad left, acted
  again on a held button after a pause, and could open Options but not close it. `listenPad(onPress)` reads the pads that the browser maps, once a frame
  for the whole page, only while a pad is there, the tab shows and the window has the focus. `down`, `stick` (a dead zone of 0.15) and `onPress` name the
  buttons by place: `"South"` is A on an Xbox pad.
  - **One press acts once.** A button or a stick that is held when the game starts listening, when the player leaves and comes back, when the game calls
    `release()`, or when a sheet opens or closes does nothing until it is let go. A pad that leaves lets go of all it held.
  - The browsers differ, and the pad takes the strictest rule in each: it copies the numbers each frame (Firefox changes one pad object in place, so a
    kept object never shows a press), never reads a hidden tab (Chrome freezes the last sample there), and reads no pad in a window without the focus
    (Safari's rule). A trigger is down from half way: Chrome says "pressed" at a light touch. A game in a frame reads the pad from its start; a page
    reads nothing while the focus is in one of its frames that shows (a game that it frames, a video; also inside a web component's open shadow root):
    the pad goes where the keys go, so a page and the game in its frame never both act on one press. With a pad there, a page takes the focus back
    from a frame that it hides. A page's play view is not a sheet (README "A game controller").
  - The press that shows the pad to the page counts; in a sheet it only shows the focus. `onConnect(true)` runs inside `gamepadconnected`, where Safari
    lets a pad start a sound. `usedAt` says when a hand last used the pad, and `pad.gamepad` is the browser's own object (rumble, the pad's name). On a
    server it returns a pad that reads nothing.
- **New: the kit's sheets move with a pad** (`sheetOpened`, `sheetsOpen`, `onSheets`). The sign-in, the shop and its pay sheet, Options, the emote wheel
  and the friends panel each say when they open and close. While one is open, the D-pad or the left stick move the focus, A presses the focused key, B and
  Start do what Escape does there, and the game hears nothing. With the focus on no key (the shop's title, a tap where a sheet has no key), the first
  A or direction shows the ring on the nearest key and clicks nothing (B and Start still go back). A screen of the game's own joins with
  `sheetOpened({ root, back })`, and `sheetsOpen()` counts every sheet (README "The pointer and the sheets"). A kit sheet stays on top for the pad when
  the game shows a screen of its own in the sheet's `onOpen` (a Paused card). A sheet that nothing closed drops off the list with one warning in the
  console when its root leaves the page or is hidden (`hidden`, `display: none`, `visibility: hidden`, a closed `<dialog>`); a root that fades in with
  a `visibility` transition has 1 s to show, counted only while the page shows (a Paused card that the game shows as the player leaves the tab shows
  after the return). No fake key events.
  - A ring shows the focus while the pad is the last input (`data-n133-input="pad"` on `<html>`): each sheet's own ring rule, with no new look. The
    pad's part of each rule adds no weight (`:where()`). A game's own ring rule for a kit key wins when it has the pad's part too (SPEC step 20); a rule
    for `:focus-visible` alone misses the ring of a sheet's first focus after a mouse click or a tap, which keeps the kit's colour until the first move.
  - `examples/own-sheet.ts` is a sheet too: `ownSheet` takes one more parameter, the game's `back`.
- **New: a controller button beside each key** (`padBinding("jump", "Jump", "South")` on `@nano133/nanoterra/options`; `PRESS_A_BUTTON` on
  `/options/panel`). Options draws it on the key's row while a pad is there, on a phone and a tablet too. A press on it waits for the next button; Start
  keeps the old one, and Start is never a binding. Two bindings never share a button. It is kept as `pad.<action>`: nothing that is stored today changes,
  and an older kit keeps it. `OptionDef` has one more kind, `"pad"`. `padLabel` and `{key:pad.jump}` in a help line give a button's words, the Xbox
  letters on every pad ("A", "LB"); the PlayStation and Nintendo words wait for a check of each brand in each browser. The key's row and the words
  are for a `padBinding` in the game's own defs, not in an `optionSection`.
- **Fixed:** a focused key cap in Options lost the focus when the panel drew again.
- **What a game must change:** nothing. A game that wants a pad follows SPEC step 20 (the game starter's change is under 40 lines). A game that switches
  on `def.kind` with an exhaustive check adds `"pad"`.
- Not in it: rumble (one line with `pad.gamepad`), a pad that the browser does not map, the PlayStation and Nintendo words, a dead-zone setting, two
  players on one page.
- `test/gamepad.test.ts` holds the press rule across a leave, a sheet and a disconnect, and "one press of A clicks once"; nine broken copies each failed it
  (the last frame read from a kept pad object; no block at a leave; no block at a change of the sheets; the state kept when the pad goes; a level, not a
  press, clicks; a driver for each listener; `down()` with no check of the sheets; a new poll that blocks nothing; a new poll that does not block the
  driver). Its two tests take about 20 ms.
- Looked at by an agent in Chrome 159 with a stand-in pad (a script in place of `navigator.getGamepads`), on the built package, on a phone and a desktop:
  each sheet, the ring, the controller caps, a capture and a swap, a sheet of the game's own that fades in, a page that frames a game with a pad
  of its own, and a page whose focused frame hides or leaves the page. On a bundle of the source, on a desktop: a game's frame inside a web component,
  a Paused card that fades in as the player leaves the tab (the page's own `document.hidden` stood in: the agent's headless Chrome has no hidden tab),
  and a sheet whose focus is on a wrapper around its one key. A real pad was not used.
- Played with a real pad (the owner, 2026-12-17): a USB-C controller grip with the Xbox layout on an iPad, in Safari, on a check page that runs the
  built package through an https tunnel (the game, each kit sheet, Options with the controller caps, and a Paused card of the page's own): "works
  well". Not played with a real pad: Chrome and Firefox (the owner's pad works only on the iPad), a PlayStation or a Nintendo pad, and a passkey or
  "Open wallet" from a pad press (the check page makes no passkey and has no wallet).
- Size (gzip): `/input` 4.3 kB more with the pad (`listenPad` alone 4.3 kB; `sheetOpened` alone 0.4 kB), nothing more for a game that does not call it.
  Each kit sheet carries the list of sheets: +0.3 to +0.4 kB each for `mountShop`, `mountEmotes`, `mountFriends` and `mountPlayerSignin` alone, +1.1 kB
  for `mountOptions` with the controller caps, +1.3 kB for all five together. As the size test bundles each whole path: `/shop/panel` +711 B
  (15,139 B), `/emotes/wheel` +673 B (7,922 B), `/friends/panel` +691 B, `/player-signin/panel` +663 B; `createOptions` alone +213 B (the buttons'
  names for the check, the shared-default warning). The ring: +19 to +40 B in each sheet's stylesheet (`/shop/style.css` +24 B, `/shop/tryon.css`
  +30 B). Ceilings raised: `/shop/panel` 15,200 B, `/emotes/wheel` 8,000 B, `/shop/style.css` 4,800 B, `/shop/tryon.css` 1,650 B.

## 0.28.0 (2026-12-16)

- **The Admin key on Nanoterra signs the creator in.** It opened the game's /admin, which then asked for a sign-in again (the owner, 2026-12-16: "aren't we
  transferring the sign in of the creator?"). The key now opens `/admin#from=nanoterra`, and the panel makes the press on "Continue with Nanoterra" itself.
  - It is the same POST, state cookie, code and owner check as the press. The word is no proof: the server never sees it. No check changed.
  - Once: the address loses the word before anything starts. A refusal shows its words and never tries again; a reload, Back and "Sign out" start nothing; an
    owner who is signed in already just sees the admin. A game that has "Continue with Nanoterra" off shows its usual sign-in.
- **What a game must change:** nothing. The panel's new test holds the rule "once", and five broken copies of it were tried: four failed the test, and the
  fifth took away one of two guards that each hold the same rule.

## 0.27.0 (2026-12-16)

- **"Continue with Nanoterra" for /admin** (`createAdminSignin({ nanoterra: { clientId, secret } })` and `adminSignIn({ nanoterra })`; off unless the game turns it
  on). A creator whose Nanoterra account is a passkey has no wallet app that holds the game's address, and could not open their own /admin at all. Nanoterra
  now answers the question "is this the creator of this game, and is this address theirs?" (`for=admin`, nanoterra.party 1.29.0), and a yes is an admin session
  of one day, `via: "nanoterra-admin"`. **It trusts Nanoterra with the admin page** (never with money): README, "The owner's Nanoterra account".
  - **The guard's second approved rule** (Wes, 2026-12-16): `adminAccess` accepts `"nanoterra-admin"` with the owner's address. A player's sign-in from Nanoterra
    (`"nanoterra"`) is refused as before, and the grid test proves that nothing else changed. Such a session links no passkey.
  - `AdminSignin.nanoterra` says whether it works here (for the page). New routes: `POST {base}/nanoterra`, and `GET /nanoterra/callback` only for an admin sign-in
    that this browser started. The store needs `createSession` (the package's have it); no migration.
- **The owner's passkeys work on a preview address** (`*.workers.dev`): the Passkeys card says there that a passkey works on that address only. A game whose page
  hides them there (`previewHost`, as the starter did) takes that condition out. The players' passkeys stay off there, and the admin's note says "Your players'
  passkeys turn on when your game has its own domain." (was "Passkeys turn on ...").
  - Nanoterra makes no admin code for a sign-in there that came from a wallet app's request (NanChat, Nautilus, Berry Wallet): anyone can send such a request. It
    says one word for "signed out" and "another account", so a game never learns who is signed in there. The old site, nano133.com, has no such way.
- The connect's paths, setup checks, state, compare and `visitorIp` moved to a file of their own (`connect/setup.ts`), with no change; every export stays where
  it was.
- **What a game must change:** nothing, if it wants neither. For "Continue with Nanoterra": the option on the server and in the panel, `adminSignin.handle` asked
  before the connect, and its value in the game's public config.
- `test/admin-signin-nanoterra.test.ts` holds the ways in that must stay shut; ten broken copies of the rules each failed it or the guard's grid.

## 0.26.0 (2026-12-16)

- **A touch screen can show the QR code** (the admin's sign-in and the player's sign-in sheet). A wallet's step showed one thing by the device: on a
  touch screen the key that opens the wallet app, with a mouse the QR code. A person at a tablet whose wallet is on their phone had no code to scan
  (the owner, 2026-12-16, at his game's /admin on an iPad). A small key under the step now swaps the two, for the same request: "Show a QR code" and
  "Open on this device".
  - **The admin's sign-in** (`adminSignIn`, `adminSigninView`): the key is on every screen, a small block key in the middle under the step. On a
    computer it gives the key that opens the wallet on that computer. Under the code a touch screen says "on another device", not "on your phone".
  - **The player's sign-in sheet** (`mountPlayerSignin`, `signInView`): the key is on a touch screen only, and only when the game gives the `qr`
    hook (a screen with a mouse keeps its line "On this computer: open a wallet"). Three new words, each with a default: `showQr`, `openHere` and
    `scanOther(wallet)`.
  - "Try again" keeps the side. Back and the ways' screen start at the device's own side again.
- **Fixed: Back, then the same wallet again, waited for ever** (both sign-ins, since the first version of each). Back stopped the page's checks, and
  the step that showed again for the same request never started them: a wallet's signature was not seen. The step asks the game again now, and
  never with two loops at once.
- **Fixed: the admin's gate said "Waiting for Berry Wallet…" under the wallet tiles after Back.** Back clears the line.
- **What a game must change:** nothing. A game with its own words for the sheet (`words`) gives the three new ones in its language; a game that
  writes a whole `PlayerSigninWords` object (not the `words` option, which takes any part) must add them. A game whose stylesheet dresses the sheet
  may style `.n133s-swap` (a quiet `.n133s-btn`, underlined).
- Two existing panel tests hold the new key. The admin's: the same request with no second start, the focus on the key, and a check that follows
  Back and the same wallet. The player's: the drawn link and the words. Looked at in Chrome, the admin's gate and the sheet, on 1024x768 and 390x844
  with a touch screen and on 1280x800 with a mouse: Berry Wallet, NanChat and Nautilus.

## 0.25.0 (2026-12-15)

- **The engine bridge has a neutral name: `/engine` and `/engine/body`** (they were `/unreal` and `/unreal/body`). The contract is one line each way
  and a body as bytes, and it serves any engine that builds for the web: Unreal Engine (the public starter `nano-unreal-starter`) and Unity (the public
  starter `nano-unity-starter`: its game half is `NanoPage.jslib`, `NanoPage.cs` and `NanoBody.cs`). No name of a function, a type or a word of a line
  changed, and neither did the bytes.
- **`startBody` has two new options.** `frames: ["hand"]` sends more of the kit's sockets as frames after the head's (the right hand's grip, the
  back), so that the game can put a held thing in the hand. `ink: false` leaves the ink hull out and builds the kit's shapes at quality "low", for a
  game that is not drawn in the toon look: the bytes are about half the size.
- **What a game must change:** the two import paths, `@nano133/nanoterra/unreal` to `@nano133/nanoterra/engine` and
  `@nano133/nanoterra/unreal/body` to `@nano133/nanoterra/engine/body`. **The old paths are gone**: there is no alias. `examples/unreal-page.ts` is
  `examples/engine-page.ts`. Nothing else changes.

## 0.24.1 (2026-12-15)

- **No bar at the left.** Two of the package's default looks marked a line with a 4 px bar at its left, the stock look of a generated page. Both are a
  tile with a thin edge all round now, as the spare code's box and the short address are.
  - The sign-in sheet's fault line and the spare key's "This passkey has no copy." (`.n133s-fault`, in `player-signin/style.css`, which is the admin's
    sign-in style too): the edge has the warning colour, and a small disc with "!" stands at the left. The disc is CSS (`::before`), and a screen reader
    does not read it. The line is a grid now: it holds plain text only.
  - "Sign in as <name>?" of Sign in from Nanoterra, the line against a stranger's link (`.nt-guard`, in `connect/style.css`): the edge has the line
    colour. Its text keeps its width, so no line of it breaks at another word.
- **What a game must change:** nothing. No word, no part's name and no token changed. A game whose own stylesheet dresses `.n133s-fault` or
  `.nt-guard` keeps its look where its rules name the same properties; one that only set `border-left` on them now adds to an edge all round, and
  should look at the two places once.
- Looked at in Chrome 159, light and dark, on 390x844 and 320x568: the sheet in the game starter with a virtual passkey device (a passkey with no copy,
  and a device with no PRF), and the "Sign in as" screen from `signInHtml`. Each box is 2 px higher than before, and every key stays where it was.

## 0.24.0 (2026-12-15)

- **The sign-in sheet says where a passkey lives.** The Passkey step said "The passkey stays on your device." That is not true for most passkeys: Apple
  Passwords, Google Password Manager and a password manager copy a passkey to the player's other devices, and that is the kind a player should make. The
  step now says "Keep the passkey in your phone, browser or password manager." (`passkeyText`).
- **A passkey with no copy must see the spare key.** A passkey on a security key, or one that stays on one PC, is lost with its device, and the
  player's looks with it. After such a NEW passkey, "Keep a spare key" says so in plain words (the new word `spareAlone`: "This passkey has no copy.
  Lose it, and only this code brings your looks back."), has no "Later", and shows "Continue" only with the code. The step also shows when such a
  passkey signs in for the first time in a browser (it was made in another one, or the step was closed there). A player who closes the sheet at the
  step is not signed in, and the step comes back. A passkey with a copy, and one that gives no data, keep the step as it was: it can be skipped.
  `spareKey: false` still turns the step off for every passkey. After "Show my code" the focus goes to "Copy the code" (it fell out of the sheet).
- **It needs `@nano133/signin` 0.5.2** (`npm install @nano133/signin@^0.5.2`), which reads the passkey's copy mark. With 0.5.0 or 0.5.1 the sheet works as
  before: every new passkey may skip the step.
- **What a game must change:** nothing. A game that gives its own `words` may add `spareAlone` (the default is English), and should read its own
  `passkeyText` again if it kept "stays on your device".
- Proved in Chrome 159 with a virtual passkey device (CDP WebAuthn, PRF on) on the game starter: a device that reports a copy gets "Later", one that
  reports none does not, and both sign in.

## 0.23.0 (2026-12-14)

- **New: a hidden tab is silent** (`quietWhenHidden`, on the path `@nano133/nanoterra/input`; README "Leaving the page"; SPEC step 8). A browser stops a hidden
  tab's frames but not its sound, so a game's music played on behind another tab. The games of nano133 each had their own answer, and Echo Island's stopped the
  music only during a round (on the title screen, with a sheet open and on the result card it played on). `quietWhenHidden(() => [ctx, voiceElement])` stops every
  `AudioContext` (suspend) and every audio or video element (pause) of the list when the tab is hidden or the page is put away, and starts them again on return.
- **The rules it keeps:** it starts only what it stopped itself, and only what is still in the list at the return (a sound that the game stopped, or a voice line
  that the game ended meanwhile, stays stopped). The list is asked again at each tick of a timer while the sounds must stay stopped (a hidden tab, a hold), so a
  sound that starts there stops at the next tick: a second, and a browser may make it a minute in a tab that was hidden for some minutes.
  A context that WebKit holds `interrupted` is suspended too. A page that starts in a hidden tab is silent from the start. Nothing stops for a `blur`: a window that
  only lost the focus is still in view.
- **With a Paused card:** the returned `hold()` stops the sounds and keeps them stopped until `letGo()`, also when the tab comes back and for a sound that starts
  meanwhile; `off()` takes the listeners away. The new types are `Sound` and `Quiet`.
- **It is for every round, a paid round too:** it moves no clock. `pauseWhenLeft` is as before, and still only for a free round.
- **What a game must change:** nothing. A game with sound adds the one call, and takes its own `visibilitychange` handler for the sound away. An Unreal Engine 5.9
  web build needs nothing: its page already suspends the engine's audio context in a hidden tab.
- Proved in Chrome 159 against a real `AudioContext` and two real audio elements (18 cases: hidden and back, a blur, a sound that the game stopped, a sound that
  left the list, a sound that starts in the hidden tab or under a hold, hold and letGo in a tab that shows and in a hidden one, `pagehide` with and with no
  `pageshow`, `off`). The hidden state was set by the page's own
  flag and event: a headless browser's tab is never hidden.
- Size (gzip): `quietWhenHidden` alone 0.4 kB; with the three other calls of the path 0.8 kB.

## 0.22.1 (2026-12-14)

- New: the package has an `AGENTS.md`, the short rules for an AI coding agent that uses it. An agent
  that works in your project reads `node_modules/@nano133/nanoterra/AGENTS.md`; it names `ai/SPEC.md`,
  which the package already had. No code changed.

## 0.22.0 (2026-12-13)

- **New: the clock** (the new path `@nano133/nanoterra/clock`; README "The clock"; SPEC step 18). The Workers Free plan gives one Cloudflare account
  5 cron triggers. A game that sells for Nano needs a timed job (the shop's payment scan and the clean-ups), so the sixth game of an account has
  none. The clock is one small Worker that holds one cron trigger and calls `tick()` on a named entry `Clock` of each game, through a service binding
  named `GAME_<NAME>` with `"entrypoint": "Clock"`. Each call is the game's own invocation: its code, its database, its limits. The whole clock Worker
  is `import { createClock } from "@nano133/nanoterra/clock"; export default createClock();`. Six games of nano133 run this way since 2026-12-13,
  from the Worker that this path was made from.
- **The exports:** `createClock(options?)` (the Worker: `scheduled` starts one run in the background, `fetch` is "Run now"), `runClock(env, options?)`
  (one run and its results, for a Worker of your own), `clockGames(env, prefix?)` (the bindings that are games, by name), the types `ClockTick` (a
  game's answer), `ClockResult` (one game's result), `ClockOptions`, `ClockGame`, `ClockWorker` and `ClockContext`, and the defaults
  `CLOCK_TIMEOUT_MS` (25 s), `CLOCK_PREFIX` (`"GAME_"`) and `CLOCK_RUN_KEY` (`"RUN_KEY"`). The options: `prefix`, `timeoutMs`, `log`, `runKey`.
- **The rules it keeps:** every game runs at the same time, and one game's failure never stops another. A game that does not answer in 25 s is failed
  for that run. A scan error is the game's own report: the game counts as run. One JSON log line for each game and one for the run. "Run now" is a
  plain 404 unless the secret `RUN_KEY` is set (16 characters or more) and the request is `POST /run` with `Authorization: Bearer <key>`, compared in
  constant time; the answer is never kept by a cache and never holds the key. The clock moves no Nano, holds no key and has no database.
- **In each game: 10 lines that the package does not ship** (README "In each game"): a `timedJob(env, now)` that the game's own `scheduled` handler
  and `Clock.tick()` both call, and the class `Clock extends WorkerEntrypoint<Env>`. The class needs the module `cloudflare:workers`, which exists
  only inside Cloudflare: Node cannot load it from a dependency, and the package's tests and many games' tests run in Node. So the path imports
  nothing and names no Cloudflare type package; a test of the package holds that no source file names a `cloudflare:` module.
- **What a game must change:** nothing. An account with 5 games or fewer keeps a trigger in each game. For more, the README has every step: the 10
  lines, the clock's `wrangler.jsonc`, the order that never leaves a selling game without a timed job, "Run now" by hand, the log, the limits (31
  games for one clock) and what was measured.
- Size (gzip, the size test): `/clock` 988 B (ceiling 1.1 kB).
- **New: an Unreal Engine web game** (the new paths `@nano133/nanoterra/unreal` and `@nano133/nanoterra/unreal/body`; README "An Unreal Engine web
  game"; SPEC step 19). The page's half of the bridge between a web page and an Unreal Engine 5.9 game built for the web. It was moved from the
  public starter nano133-com/nano-unreal-starter (its `web/src/client/bridge.ts` and `body.ts`, its `web/src/shared/body-bytes.ts` and `line.ts`,
  and `stateLine` of its `looks.ts`). The game's half stays in the starter: the C++ plugin `Plugins/NanoPage`. The package ships no C++.
- **`/unreal`, with no Three.js:** `tellGame(state)` (the one line of state: it waits for the game, and the newest line wins), `stateLine(look,
  sheetOpen)` (the line for an outfit's `change`: `body=3ddc97 hat=cap hatcolor=1c6e4f sheet=1`), `onGame(name, read, heard)` (the game's lines of
  one name, with the newest value on `<html data-game-NAME>`), `onWorn`, `onBody`, `whenGameIsThere`, `holdPointer` (the pointer, for a sheet of the
  page), `readLine`, the three readers of a word (`readWhole`, `readColor`, `readFlag`), `STATE_LIMIT` (255) and `TOLD_LIMIT` (200), and the types
  `Worn` and `BodyShown`.
- **`/unreal/body`, with Three.js** (the optional peer, as for `/character`): `startBody(first, options?)` builds the kit's character in the page
  and gives the game its shapes as bytes one time and a pose each frame; with it `bodyBytes`, `writePose`, `writeMatrix`, `corners`, `HEAD_LIFT`
  and the numbers of the format (`BODY_MAGIC`, `HEADER_FIELDS`, `MAX_BONES`, `MAX_VERTICES`, `MATRIX_FLOATS`, `TOON_FLIP`). Two paths, so that a
  game with its own character loads no Three.js: a test holds that `/unreal` loads with Three.js refused and that the same loader stops the body.
- **The rules it keeps** (the starter's): one line each way, never a command. The page's line says only how things look, because a player can type
  any line into the browser's console. A line of the game is a fact for the screen only: never give a sale, a prize or a score on a line alone.
- **What is not as in the starter's files** (each has a test): the bridge touches the page only inside a call (the `nano-page` listener starts at the
  first `tellGame`, not when the file loads: the package says `"sideEffects": false`, and the path loads in Node). `onGame`, `onWorn` and `onBody`
  answer a function that stops the listening. `onGame` writes the attribute with `setAttribute`: a name with a dash no longer throws, and a name
  that cannot be an attribute is heard with no attribute. `readColor` takes hex digits of both cases, as the plugin's `Color` does. The head
  frame's scale is an option of `startBody` (`head: { lift, scale }`; the default scale is 1, and the starter's own hats need `0.42 / 0.34`). The
  ink's colour and width are the character's own constants, not copies. The starter's own line `round` is not in the package: `onGame` reads any
  line, and the README shows `round` as the example.
- `examples/unreal-page.ts`: a whole page script (the Looks sheet, the line of state, a line of the game's own, the kit's character), type-checked
  by the package's tests.
- Size (gzip, the size test): `/unreal` 896 B (ceiling 1.0 kB); `/unreal/body` 21,992 B with the character's builder, which `/character` shares
  (ceiling 22.6 kB; the body's own part is 2.5 kB).
- **Not tested:** the two paths' own build in a browser with an engine build. Their tests run in Node with a stand-in for the game, and a copy of
  the starter's `web` folder passes its type checks, its tests and its build on them (README "What was tested, and what was not").
- **Unchanged:** every path that 0.21.3 has. `shop.scan()`, `signin.clean()` and a game's own cron trigger work as before.
## 0.21.3 (2026-12-13)

- **New word in the listing file: `"admin"`** (the README, "The admin page's path"; `ai/SPEC.md`, step 14). A game says where its admin page is,
  `"admin": "/admin"`, and Nanoterra's Launch my game shows its owner an Admin key that opens it. A file without the word says that the game has no
  admin page. No code of the kit changed: the listing file is the game's own. **What a game changes:** one word in its listing file, then a deploy.
  Nanoterra reads the word at its next check of the game (Send, or the review's Re-check); a change of it does not wait for a review.

## 0.21.2 (2026-12-12)

- **Fixed: one token has one text** (`/ticket`: `verifyTicket`, `readTicket`; `/connect`: the pending sign-in's cookie). The checks decoded a
  signature with `atob`, which drops the unused bits of the last character and takes `=` padding: 15 other texts of a ticket and 3 other texts of a
  pending cookie decoded to the same signature, and each was valid. Nobody could make a token or change a claim with that, and one-time use is kept by
  an id inside the signed claims, so nothing is known to have been passed. A signature in another spelling is now refused (a ticket: `malformed`)
  before it is read. A token as Nanoterra or the kit signs it is unchanged. A game changes nothing.

## 0.21.1 (2026-12-12)

- **Changed: the sort's direction key has the picked face while the order is descending** (the main key's colour, as a picked tab or a picked filter
  has; Wes, 2026-12-12). In 0.21.0 it kept the plain face and only its arrow turned. A game changes nothing: update and deploy.

## 0.21.0 (2026-12-12)

- **New: the admin panel in Nanoterra's look** (`/admin/panel`, `/admin/style.css`; Wes, 2026-12-11: the design "Setup, then run"). A header (the
  game's sign, "Live" or "Test mode", "Back to the game", "Sign out"; while maintenance is on, a line with "Turn off"), then five tabs, ids unchanged.
  **Home**: numbered setup steps with "How to fix" for a game that cannot earn yet; else its money as the title, one To do, the Latest sales and the
  Best sellers. **Looks**: the tiles, a sheet, the Rounds (for a game that passes `plays`), one Draft bar (still no request). **Sales**: Send back, the sales, "Payment with no sale".
  **Players**: a search, filters, Copy. **Settings**: "Sometimes" (Maintenance, which asks first; Sign-ins; Theme) and "Set once" (Game switches, Paid
  rounds, the game's cards, Game details). The gate: one "Sign in" panel, "Use my passkey" first. Every key is a Nanoterra block key.
- **What a game must change:**
  1. Update to this version (the caret of `^0.20.0` does not take it) and deploy.
  2. **If it draws its own admin heading** (`<header class="admin-head">`): take it away and pass the new `header: { name, back }` to `mountAdmin`
     (the sign, and "Back to the game" to `back`). Without it the panel draws neither, so a page of 0.20 still works.
  3. **If a test pins the admin's route list** (Don't Tip the Raft, the Unreal starter): add `"POST /api/admin/sendback"`.
  4. **The fonts:** Vite follows the sheet's `url()` and copies them. Plain esbuild needs `loader: { ".woff2": "file" }`. A page that links the sheet
     by hand serves `src/admin/fonts/` at `../fonts/` from it.
  5. **If it set the admin's `--n133-*` colour tokens** (Coin Bees, Nano Puzzles, Sunk Cost): they no longer reach it. Pass
     `theme: { default, themes }`.
  6. **If its CSS styled the admin's sign-in by `.n133-signin .n133s-*`:** the gate has no `.n133-signin` now. `/admin-signin/style.css` no longer
     styles it either.
  7. **The page's box** (the starter's `src/client/admin.css`): take away the `.admin` width box and its padding (Sunk Cost's is 900 px), the
     `.admin-head` rules and the page's background rules; keep only what lets the page scroll (and the body's `margin: 0`). The panel's root is the
     page now: it paints the theme's ground, is at least the window's height and centres a frame of 1,120 px at most. With the old box the frame is
     1,056 px (5 look tiles a row, not 7) and the old ground shows around the panel. The root pads for a phone's notch and home bar
     (`env(safe-area-inset-*)`), so the old box's safe-area padding goes too. `<html>` has `data-n133-theme="dark"` by default (Nanoterra's
     ground), so the page's own dark rules apply.
  8. **The Content-Security-Policy:** nothing. No inline style (`style.setProperty` only), no `data:` URL, the fonts from `'self'`.
- **New: ten themes and the owner's own** (Settings > Theme; per browser, in `localStorage`): `nanoterra` (the default), `kiln`, `low-tide`,
  `grape-soda`, `coal`, `sunroom`, `frost`, `sorbet`, `newsprint`, `cyanotype`. "Make my own" checks its twelve colours at each change ("Fix" moves a
  failing one) and keeps a theme only when nothing fails; "Copy as JSON" gives the format `"n133-admin-theme/1"`. The mount option `theme`: an id, or
  `{ default, themes, mainKey }` with the game's own themes, each checked at mount (one that fails is left out, with a console line).
- **New: the main key's colour** (Settings > Theme): a colour wheel, a field for `#ffd34d`, `ffd34d` or `rgb(255, 211, 77)`, and Reset. Its words turn
  dark or light (4.5:1). Never refused: under 3:1 on the ground or the board, or near the paper, Settings warns (`checkMainKey()`).
- **New: sorting**: a "Sort" select and a direction key on Best sellers, Sales, Send back, Players, Looks and Sign-ins.
- **New: "I sent it".** Send back shows the exact amount and the full address in copy boxes; "I sent it" moves a payment to "Sent back", with "Undo":
  `POST {base}/sendback` `{ id, sent }` (30 a minute, `ADMIN_LIMITS.sendBack`) answers its state and the summary. **The chain's mark:** when "Check
  the address" sees the owner's own send of that exact amount to the payer after the payment (and no other order of that payer has that amount), the
  payment is marked `"chain"` and the answer has `marked`. An owner's mark or Undo always wins. `findUnmatched` gives `sends` (`UnmatchedSend`).
- **New in the store:** `sentMarks()` and `markSentBack()`, both or neither (`SentMark`: `id`, `sent`, `at`, `by`). D1 keeps a mark as the `meta` row
  `sentback:<order id>` (value `owner`, `chain` or `undone`; its time in `at`), Firestore as `meta/sentback:<order id>`, memory in `marks`; both
  conformance suites test it. **In the summary:** `late` (every late payment, no cap) and `sendBack` items carry `sent`, `sentAt`, `sentBy`;
  `totals.sentBack`; `canSendBack`; `setup` (`testMode`, `turnstile`, `nodeKey`, `nanoterraId`); `notes` (`warnings` as `{ code?, text }`). The panel
  reads the codes, not the English: a line with no code shows in "Notes from your game"; the starter's late and rounds-back lines are dropped.
- **New:** amounts with 4 decimals ("0.0580 XNO"; a copy box shows "0.5000 XNO" and copies the exact "0.5"). `@nano133/nanoterra/keys.css`:
  Nanoterra's block key for a game's own page. Bungee and Inter in `src/admin/fonts/`, with their licences (`OFL-Bungee.txt`, `OFL-Inter.txt`).
  Exports for a game's own card (`key`, `panel`, `copyBox`, `sortControl`, `xno`, …) and the summary's parts (`notesOf`, `setupOf`, `rawOfXno`, …).
- **Changed: the legal words say "round"**: "A round that a player already paid for stays usable.", "No round is converted or moved" and "The Sales
  tab lists the payments to send back." The data names stay (`credits`, `notUsedInTime`).
- **Changed:** `totals.sendBack` counts only what is not marked sent. Retired: `overviewView`, `OverviewView`, `THEME_CHOICES`, `resolveTheme`,
  `themeKey`, `themeLabel`, `Theme`, `TabBar.setCount`. New shapes: `playersView()`, `ordersView(api, onSummary)`, `unmatchedCard(api, onMarked?)`,
  `bestSellers(s, looks)` (`{ id, name, sold, xno, usd, round }`), `createTheme(root, option?, options?)` (its options lose `matchMedia`),
  `readThemeChoice(storage?, gameIds?)` (null for no pick), and `MountedAdmin.theme`'s `choice()` and `resolved()` (calls now, not values).
  `ThemeChoice` is one of the ten, `own` or a game theme's id (`set("dark")` changes nothing). `onChange(fn)` calls `fn()` with no arguments: read
  `choice()` and `resolved()` in it. A stored `device`, `light` or `dark` counts as no pick.
- **Changed: the gate's words** ("Sign in", "This wallet is not the owner", "Use your wallet", `ADMIN_SIGNIN_INTRO`); the Passkey tile is gone; "Owner
  passkeys" is "Passkeys". The admin sheet retires the 0.20 tokens (`--n133-*`, `--n133-dark-*`, `--tabs-room`) and classes (`btn`, `admin-card`,
  `topbar`, `kpi*`, …).
- Sizes (gzip, the size test): `/shop/worker` 14,497 B (ceiling 14.6 kB, was 14.5 kB). New ceilings: `/admin/style.css` 11.7 kB (11,493 B),
  `/keys.css` 1.95 kB (1,845 B). `/admin-signin/panel` 9,870 B (ceiling 10.0 kB, unchanged).
- **Unchanged:** the money, the shop, the plays, the sign-in's checks, the player panels and their tokens, the tab ids, `#n133-gate`, the other mount
  options. The stores add only the `sentback:` rows of `meta`: no table, no migration, `SETTING_KEYS` still 13; no order, owned look or credit
  changes.

## 0.20.1 (2026-12-10)

- **Fixed: the closed sign-in sheet (`/player-signin/panel`) covered the game** in a game with no `[hidden]` rule of its own: the dark
  scrim and the sheet showed from the start, and Close did not take them away. A game with a rule such as `[hidden] { display: none !important }` never
  had it, and needs no change.

## 0.20.0 (2026-12-10)

- **Nanoterra has its own site, [nanoterra.party](https://nanoterra.party).** It was on nano133.com. The sign-in from Nanoterra (`/connect`), the press of
  Maintenance (`/maintenance`), the friends window (`/friends/panel`), the sign-in ticket (`/ticket`) and the admin's link to the launch page all go to
  nanoterra.party now, with no change in a game's code. A game's client id and secret, its players' addresses and everything it keeps of them stay
  the same.
- **What a game must change:**
  1. Update to this version and deploy.
  2. **Only if it uses the Nanoterra friends list:** its Content-Security-Policy names the frame's site, so change `frame-src https://nano133.com` to
     `frame-src https://nanoterra.party`. Without it the browser shows an empty friends window.
  3. Only if it wrote the address itself: a test that expects `https://nano133.com/api/nanoterra/...`, a setting `NANOTERRA_ORIGIN` or an option
     `site` or `origin` that says `https://nano133.com` (take it away), the player's words and its own privacy or cookie page.
- **Old versions stop signing players in after the move.** 0.19.0 and older go to nano133.com only (the caret of `^0.19.0` does not take 0.20.0).
  They work until nano133.com stops answering for Nanoterra; after that their players play as guests, and a press of Maintenance does not reach Nanoterra.
  Their friends window stays on nano133.com too, and may show a player as signed out from the move on.
- **A way back, by a setting.** A game may name the site before, `https://nano133.com`, in place of the default: `site` of `createConnect`,
  `createNodeConnect` and `nanoterraTeller`, `NANOTERRA_ORIGIN` on a Worker, `origin` of `mountFriends`, and the new `site` of `readTicket` and
  `verifyTicket`. A game uses one site at a time: the one it names, or the default. These two, letter for letter, and a stand-in on this computer are
  the only sites the package takes; the list is one new file (`src/sites.ts`), exported as `NANOTERRA_SITE` and `NANOTERRA_OLD_SITE` from `/connect`.
- **Changed: the friends list's `origin`** (`mountFriends`) took any address ("for a test"). Now it takes only those: anything else draws nothing, and the
  console says so. The window's messages are read from that one site only, as before.
- **Changed: the ticket's issuer.** `ISSUER` is `nanoterra.party` and `DEFAULT_KEYS_URL` is nanoterra.party's: a ticket that nano133.com issued is refused
  (`wrong-kind`) unless the game passes `site: "https://nano133.com"`, and then only those pass. The keys read from one site never check the other's tickets.
- **Changed:** `localDevSecret` refuses both of Nanoterra's sites (it needs a stand-in on this computer, as before). `connectConformance` expects
  nanoterra.party; a harness of a game that is set to the site before says `site: "https://nano133.com"`.
- **Unchanged:** every check of the sign-in, the cookies, the screens, the signature of Maintenance, the money, the shop and the plays.

## 0.19.0 (2026-11-17)

- **New: maintenance** (the new path `@nano133/nanoterra/maintenance` and its stylesheet `@nano133/nanoterra/maintenance/style.css`; README
  "Maintenance"; SPEC step 17). Wes, 2026-11-17: "our nanoterra kit (/admin page for gamers) should have a button to put a game into maintenance
  mode". The owner's new **Maintenance card** (first in /admin's Settings, and "Under maintenance" in the top bar while it is on) turns it on and off.
- **Players see "Back soon"**: `maintenanceGate(request, on, { page })` answers a player's page load with `backSoonPage({ name, stylesheets })`
  (503, `Retry-After: 300`, `no-store`; no script, no inline style, so it fits a strict CSP) in the game's own look. It never stops the admin page,
  the admin's calls and sign-in, the API, the files or the listing file: a round under way finishes and keeps its result.
- **Nanoterra is told at once**: the admin handler's new option `maintenance: { tell }` (`nanoterraTeller({ clientId, secret })`) posts the state to
  nano133.com's `/api/nanoterra/maintenance`, signed with HMAC-SHA256 keyed with the SHA-256 of the game's Nanoterra secret (the hash that nano133.com
  keeps; no second key; the secret never leaves the server). The time of each press is later than the last; nano133.com refuses an old or repeated
  one. While nano133.com did not accept the state the card says "Nanoterra not told yet" with the reason, tells it again every 30 seconds while the
  page is open (10 times at most) and offers "Tell Nanoterra again".
- **The store:** three more setting rows (`setting:maintenance`, `setting:maintenanceAt`, `setting:maintenanceToldAt`; `SETTING_KEYS` has 13), with no
  change to the D1 tables or the Firestore collections. `adminStoreConformance` has a case for them. **A game's store harness that lists the
  setting keys by hand** (its `snapshot` leaves out the setting rows) must take the three new ones: read them from `SETTING_KEYS`, as the
  kit's own harnesses do (Sunk Cost's listed ten and failed the new case until it did). `GameState` has `maintenance` (`on`, `at`,
  `told`, and from the handler `canTell` and a press's `error`); `parsePatch` takes `{ maintenance: "on" | "off" }` and never the two times. The
  new `loadMaintenance(store)` reads the switch for the router (a store fault reads as off).
- **Unchanged:** the money, the shop, the plays, the sign-ins, the Legal card and its defaults. A game that does not give the handler its `maintenance`
  option has no Maintenance card, and a `{ maintenance }` press is refused (400): a switch that changed nothing for players would mislead the owner.
  Give the option only with the gate in the game's router.

## 0.18.0 (2026-11-16)

- **New: the try-on stage** (`mountShop`'s `tryOn`; the new path `@nano133/nanoterra/shop/viewer` and the new stylesheet
  `@nano133/nanoterra/shop/tryon.css`; README "The try-on stage"). Wes, 2026-11-16: "when I'm trying on an item before I buy it, there's a way to
  see my character model up close with that item ... It should be larger and inspectable." The looks sheet shows a large stage of the player's
  character over the list (beside it on a wide screen). Each look's picture and name become one Try on key; the tray holds what is tried on, its
  price, Take off and Buy. The player turns the character all the way round (drag, the arrows, the turn key), zooms (pinch, the wheel, + and -),
  moves up and down when zoomed in, shows the whole character (Home), and opens Up close (the phone's whole screen; a larger sheet and stage on a
  wide screen, the list beside it).
- **Turn it on: two lines.** The option, and the stage's stylesheet after the shop's:

  ```ts
  import "@nano133/nanoterra/shop/style.css";
  import "@nano133/nanoterra/shop/tryon.css";
  mountShop(el, { ...options, tryOn: () => import("@nano133/nanoterra/shop/viewer") });
  ```

  Without `tryon.css` the sheet goes on with no stage (as without `tryOn`; no viewer loads), and the console names the line to add, once a page. The sheet looks again at the next open (a stylesheet that came late).
- **A game without `tryOn` pays no CSS:** `/shop/style.css` is the same file as in 0.17.1, and the sheet's DOM is the 0.17.1 DOM (the offer
  step's still picture stays 176 px). Its `/shop/panel` script grows by the try-on's hook: +0.70 kB brotli (`mountShop` alone; +0.80 kB gzip by the
  size test). It loads no Three.js, no viewer, no try-on chunk and no try-on CSS.
- **The framing comes from the item's real box** on this character and the stage's real shape: the tried item whole, with 8% of the stage clear on
  each side, as large as the stage allows. A round item (a hat) is framed whole at every turn, by the radius of its real vertices; another item
  from the side the stage shows (a pack from the back). After Take off the stage shows the whole character again, unless the player moved the view.
  The pure numbers (`src/shop/viewer/inspect.ts`) have no Three.js, and their tests check each framing through a real three.js camera.
- **The game gives the 3D, the kit gives the viewer.** `tryOnViewer({ body })` takes the same body as `createLookPreview` (`object`, `dress`,
  `dispose`), with `part(look)` (what to frame) and `update(dt)`, both optional. With no `body`, the kit's character: the player's `record`, an
  outfit's colour on the shirt and the four hats of looks.json. A game's own viewer passes the same contract (`TryOnViewer`: `mount(box, context)`
  answers `show` and `dispose`). `examples/own-character.ts` (a game with its own character) and `examples/own-sheet.ts` (a game with its own
  looks sheet; the supported way is the kit's sheet) ship in the package, and the package's tests type-check them.
- **A game's faults stay in the stage.** A look whose `dress` fails: the other looks still show, and the tray shows its still picture with "Could
  not show it". A `part` or an `update` that throws: the stage frames the whole character (or keeps its pose), and the console says it once; no
  error reaches the page.
- **Access and motion.** The stage is a focusable group named for what the character wears and tries on. Escape closes Up close before the sheet,
  and the focus goes back to the key (or the stage) that opened it. A key at a limit says so (`aria-disabled`) and keeps the focus; Take off moves
  the focus to the stage; Buy in the tray (and the offer's Buy, and Wear) moves it to the sheet's title: the focus never falls to the page, where a
  game's walk keys act. The stage's four keys stand whole in the stage, or all hide together (out of the Tab order) when it is too short. With no
  3D the how-to line ("drag, pinch, the wheel") leaves the page. No idle turn and no camera move with reduced motion (the device's, or the options'
  "Less motion"). Every key 44 px or more; the `--n133-*` tokens, dark and light; no sideways scroll at 320 px.
- **Money is untouched.** A tried look is never worn, saved or sent: no request, no `wear`, no storage (`test/tryon-panel.test.ts`). The tray's Buy
  is the sheet's own Buy (the same order and pay sheet), with no offer step. No file of the shop's server, orders, prices or pay sheet changed.
- **The fallback.** With `tryOn` and no WebGL, or a viewer that does not load, the stage shows the look's still picture, large.
- **One renderer while the sheet is open**, freed when it closes. The sheet's try-on part (`src/shop/panel/tryon.ts`) and the kit's character for the
  viewer (`src/shop/viewer/kit.ts`) are chunks of their own, loaded with `import()` only when needed.
- **New exports.** `/shop/viewer`: `mount` (the kit's character), `tryOnViewer`, `loadKitBody`, and the types `TryOnBody`, `TryOnViewerOptions`,
  `TryOnContext`, `TryOnShow`, `TryOnStage`, `TryOnViewer`. `/shop/panel`: the types `TryOnLoad`, `TryOnWords`, `TryOnContext`, `TryOnShow`,
  `TryOnStage`, `TryOnViewer`. `/shop/tryon.css`. `TryOnContext` has an optional `failed(look)` for a look the viewer could not draw.
- **Words.** New in `ShopWords` (and `SHOP_WORDS`): `tryOn`, `tryOnLook`, `tryingOn`. The stage's own words are a type of their own, `TryOnWords`:
  `upClose`, `backToList`, `takeOff`, `stageLabel`, `stageHint`, `trayLine`, `zoomIn`, `zoomOut`, `whole`, `turnAround`, `notShown` (their defaults
  are in the try-on chunk, not in `SHOP_WORDS`). `mountShop`'s `words` takes both (`Partial<ShopWords & TryOnWords>`).
- Sizes (gzip, the size test): `/shop/panel` 14.3 kB (14,348 B; was 13,550 B; ceiling 14.5 kB). New: `/shop/viewer` 7.0 kB (6,977 B; ceiling
  7.3 kB); the sheet's try-on chunk 2.2 kB (2,174 B, beside the panel's shared files); the viewer's kit character 20.5 kB (20,538 B; the
  character's builder, shared with `/character` in a game that has it); `/shop/tryon.css` 1.5 kB (1,514 B minified and gzipped);
  `/shop/style.css` 4.7 kB, as in 0.17.1 (4,654 B). The size test now holds both stylesheets.
- A demo page with a character of boxes and spheres (a hat, a scarf, a pack): `node test/tryon-demo/serve.mjs`; `test/tryon-demo/check.mjs` checks
  it in Chrome (the tray's Buy and a row's Buy open the same pay sheet in test mode).

- **What a game changes to take 0.18.0: nothing.** To turn the try-on on: `tryOn`, the `tryon.css` import, and `three` installed.

## 0.17.1 (2026-11-15)

- **Fix: the QR code holds every wallet's sign-in link** (`/shop/panel`: `qrSvg`, `qrModules`). It held versions 1 to 10 at level M (213 bytes), made
  for a `nano:` link (at most 117), but every game also gives it to the sign-in sheet, and Nautilus's sign-in link is 460 to 740 bytes (540 for the
  player on a host of 28 characters, 612 for the admin): on a computer the sheet showed "qrModules: the text is longer than this QR code holds (213
  bytes)" in place of the code. Now versions 1 to 40: level M up to 213 bytes, so every code that existed is the same, module for module (a fingerprint
  of 336 texts in the tests); level L above, two versions smaller than M at these lengths (Nautilus's player link: 81 modules, not 89), as a code on a
  screen needs larger modules more than it needs M's correction. Up to 2,953 bytes. `qrModules(text, mask, level)` takes a level; new in the module (not exported from `/shop/panel`): `qrLevelFor`,
  `qrBlocks`, `qrAlignment`, `QR_MAX_BYTES`; a text longer than any code holds throws an error that names its size, never the text. `qrVersionFor(length)` gives the version of the code `qrModules` makes
  (0 only above 2,953 bytes). The tables (ISO/IEC 18004's table 9 and annex E) are checked entry by entry against jsQR's and the `qrcode` package's,
  every version's modules against the `qrcode` package's at the same level and mask, and jsQR reads back every version at both levels with every mask
  (`test/qr-versions.test.ts`; both are dev dependencies only).
- **Fix: the sign-in sheet's QR code has a size** (`/player-signin/style.css`, also the admin's): about 336 px, crisp edges, a token `--n133-qr-size`; it
  was 0 by 0 px in a game with no rule of its own. `qrSvg`'s code gets a whole number of CSS pixels a module (the nearest, never wider than the sheet; it
  sets `--n133-qr-modules` on its SVG): Nautilus's player link 356 px at 4 px a module, the admin's 372 px. At 3.78 px a module the modules were 3 and
  4 px wide in turn on a 1x screen, and jsQR could not read that screenshot. A game's own rule wins (the kit's has the weight of one class).
- **Fix: a `qr` hook that throws** no longer puts its message in the player's sheet: the sheet shows its own words (`openOnPhone`) and the other steps.
- **New tokens: the dark gem colour's two jobs apart** (README, "The colour tokens of the panels"). The kit paints the passkey's row, a chosen Settings key
  and the main keys in `--n133-gem-dark` with `--n133-on-gem` text, and also wrote `--n133-gem-dark` as text on the sheet ("Signed in as nano_…", "open a
  wallet", the worn ✓). A light sheet could not pass 4.5:1 both ways with one colour (Coin Bees: 4.58:1 one way, 3.43:1 the other). Now
  `--n133-on-gem-dark` is the text on a `--n133-gem-dark` fill (default `--n133-on-gem`; the friends panel's white, as before) and `--n133-gem-text` the
  gem colour as text on the paper or the ground (default `--n133-gem-dark`), each with its `--n133-dark-*` twin, in the sign-in sheets, the options, the
  friends, the shop and the admin panel. A game that sets neither sees no change. The sign-in sheet's dark theme now names `--n133-on-gem` on its
  `--n133-gem` keys (the value it had).
- **New tokens: the page behind the connect card** (`/connect/style.css`): `--n133-page` (its colour, default `--n133-ground`, as before) with its dark
  twin, and `--n133-page-picture`, `--n133-page-picture-tall` and `--n133-page-dim` for a picture over it (default none). `--n133-ground` painted both the
  page and the tiles in the card, so a game that wanted another page colour used `--nt-picture`, a name the kit did not list; those names still work.
- **Fix: the sign-in sheet keeps the keyboard focus** (`/player-signin/panel`). It draws its ways again when the device's passkey check answers, a moment
  after it opens; the key that had the focus went with the old nodes, the focus fell to the page, and Escape and Tab no longer reached the sheet. Now the
  same choice gets the focus again (the passkey's row, or the same wallet's tile: the tiles have `data-way`), and a focus on any other control (the close
  key, the game's own) stays where it is. The same for the "Try again" screen of an ended wallet request.
- **Docs: serving the connect's stylesheet** (README, "Serving the stylesheet"): a Worker built with Vite writes the installed
  `@nano133/nanoterra/connect/style.css` into its static files at the build (the game starter's 15-line plugin), and links it before its own tokens;
  without Vite, a copy in the build script. A test reads every doc: no `ns_` text in them is a secret the connect would take.
- Sizes (gzip, size test): `/shop/panel` 13.6 kB (13,550 B; ceiling 13.7 kB, was 13,227 B), `/admin-signin/panel` 9.8 kB (9,793 B; ceiling 10.0 kB,
  was 9,459 B): the QR code's versions 11 to 40, level L and the whole-pixel size, +0.32 and +0.33 kB (the tables are four strings of 40 characters).
  `/player-signin/panel` holds no QR code (the game's `qr` hook draws it): +0.15 kB (the guard and the focus keeper).

- **What a game changes to take 0.17.1: nothing.** A game may drop its workarounds: a `qr` hook that catches the encoder's error, its own size rule for
  the sheet's QR code, and a focus keeper for the sign-in sheet (Coin Bees: the catch in `openSignin`, `.cbp-qr svg`, `holdFocus`). A game's test that
  pinned `qrModules` throwing at 214 bytes, or `qrVersionFor` giving 0 above 213, sees the new limits (2,953 bytes).

## 0.17.0 (2026-11-15)

- **New: Nanoterra connect** (`@nano133/nanoterra/connect`; "Nanoterra connect" in the README). Sign in from Nanoterra (nano133.com's code
  exchange) as a part of the package, for a Worker (`/connect/worker`: `createWorkerConnect`, the env's settings, D1's `hits`) and for Node
  (`/connect/node`: `createNodeConnect`, `webRequest`, `sendResponse`, `connectMiddleware`). The game starter's `src/worker/nanoterra.ts`
  (5409723), moved with every check: the state and its `__Host-` cookie, the code exchange, the press (`arrival: "press"`), "Sign in as
  <name>?", "Switch to <name>?", Continue and Not me. A game gives `signIn`, `session` and a "works once" store; its own rules go in `arrived`,
  `same` and `signIn` (which may answer a page).
- **Where the six copies differed, the stricter one** (README, "Where the six copies differed"): Nano Arcade's checks where they were stricter
  than the starter's: Continue needs the game's own Origin, exactly (`null`, another site, an origin that only starts with it, or
  `Sec-Fetch-Site` other than `same-origin`: 403; with no Origin at all only `Sec-Fetch-Site: same-origin` passes, the starter's rule, for a
  browser that hides its Origin); Not me only from the game's own page; a name with a control or direction character is refused; the client id
  must be `ng_` and 20 hex digits; the bind is compared in constant time; a refused Continue drops the pending cookie; the press's body is
  read with a bound. The state is 24 random bytes in base64url (was 16 in hex: both 32 characters). The token answer is read with a bound of 32 KB
  (the starter's 4,096 characters would refuse a player with many owned cosmetics). The pending cookie holds the address, the name, the look and
  the record (never the items). The stand-in for nano133.com (`NANOTERRA_ORIGIN`) may only be on localhost.
- **The screens** keep the starter's markup, words and class names (a game's `public/nanoterra.css` works with no change), with a policy of
  their own on every page (`CONNECT_CSP`: no script, no frame around the page); `@nano133/nanoterra/connect/style.css` is the starter's layout on
  the `--n133-*` tokens; `screens.words`, `errors`, `stylesheets`, `head`, `logoLabel`, `render` and `csp`.
- **The conformance suite** (`@nano133/nanoterra/connect/conformance`: `connectConformance`, `CONNECT_RULES`): 25 rules of the protocol and of the
  Launch checker, run on a game's mounted routes. The package runs it on the Worker adapter (D1 on SQLite) and the Node adapter (a `node:http`
  server); `scripts/connect-mutants.mjs` proves each rule on a broken copy.
- **What a game sees change** when it moves from its own copy (README, "Moving the game starter onto the part"): `exchangeCode(setup, code,
  state, fetch)` and `pendingToken(key, player, now)` take new arguments; a state is base64url; the pending cookie is longer (under 600
  characters); a press of Not me needs the game's own Origin; a test secret must have nano133.com's shape; `signinOff()` is gone (the switch is
  `enabled`). The routes, the cookies' names and the screens are the same.
- **The security review's fixes** (2026-11-15, before the first publish):
  - **A weak secret or key fails closed.** The client secret must have nano133.com's shape (`ns_` and 43 base64url characters, 16 or more of them
    different); a game's own `signingKey` at least 32 characters (8 or more different). Otherwise `createConnect` and `createNodeConnect` throw a
    `ConnectSetupError` that names no value, and a Worker's four routes answer a 500 page ("set up wrong", with the guest link). A missing secret is
    still "not set up" (503). A local dev server with a made-up secret sets `localDevSecret: true` with a stand-in for nano133.com (`site`); every
    request that is not plain http on localhost then gets the 500 page. New: `strongSecret`, `strongSigningKey`, `connectSetupProblem`,
    `ConnectSetupError`, `SIGNING_KEY_MIN`, and `connectTestSecret()` in `/connect/conformance` for tests.
  - **`signIn` after a screen gets no `items`** (`undefined`, never `[]`: the pending cookie does not hold them; type `SignInPlayer`). Keep the
    owned items in `keep`. On a press, `signIn` still gets them.
  - **With `origins`, the listed origins decide the cookies' names**, never the request's Host header (a proxy that sends `Host: localhost` no
    longer turns them into plain names): plain names only when EVERY origin is plain http on localhost; else `__Host-`. With `localDevSecret`
    the pending cookie is signed with a random key of the process, never the weak secret. `localDev`, `setCookie`, `readCookie` and `readPending` take `origins` as a last, optional argument.
  - **Node: the body of a press is read for at most 10 seconds** (`webRequest(req, origin, bodyMs)`), as well as at most 2,048 bytes.
  - **The suite holds more**: cookie names with a no-break space or in another case (C3, F3), an address with a bad checksum (C6), an Origin that
    only starts with the game's (F2, N1), a no-Origin press with any `Sec-Fetch-Site` but `same-origin` (F2), and a refused Not me that must use
    nothing up (N1). The kit's own tests hold the token call's timeout, the escaped name on the Switch screen, the order of the once check and
    `signIn`, the pending cookie's size bound and the Node body's bounds. `scripts/connect-mutants.mjs` makes 81 broken copies (the 48 before,
    the review's 21, 12 for its fixes): all but the one expected copy fail.
  - The README names the known limits: the play address is the root of the game's origin; the answer's `character.v` must be 1.
- `d1Limit` moved to `src/shop/adapters/d1-limit.ts` (unchanged), so the connect reaches no shop code; `@nano133/nanoterra/shop/d1` still exports it.

## 0.16.0 (2026-11-14)

- **Behaviour change: the kit's own Looks list has the offer step (one more press before a purchase); `offer: false` keeps the 0.15 flow.**
- **The pay sheet, new (Wes, 2026-11-14: design A "Tidy" with the success of design B; the design note "Payment screen designs").** The money logic,
  the routes, the amounts and the timing do not change; a game on 0.15 needs no code change.
  - The item's picture beside its line, a thin time bar, the amount with its own copy key (48 by 48), and a dot that pulses while the sheet waits.
  - The main way to pay goes by the device: a phone or a tablet (a coarse pointer) gets "Open wallet" first and the QR code in the fold "Pay from
    another device"; a computer gets the QR code first, the address in "Enter by hand" and "Open wallet" second. A phone on its side has two columns.
  - **The order ended: the ways to pay go.** On `expired`, `paid_late`, or the clock at the order's `expiresAt`, the wallet key (and its link), the QR
    code and the copy key leave the sheet, and they never come back for that order (a later "open" answer, from a server whose clock runs behind
    this device's, keeps the sheet ended; the checks go on, so a payment the server still takes shows as paid). "Check again" stays and starts no
    second chain of checks. (Before, "Open wallet" stayed on after the end and invited a late payment.)
  - **Paid: the sheet stays on the success until its key.** The item large on its stage, a tick and a burst in the creator's colours; "<name> is yours"
    (a look) or "Your round is ready" (a play); "You are wearing it now." only when the game's `worn(look)` says yes after `onOwned`. The key is the
    game's `next`, else "Keep playing". A screen reader hears "Paid." and the focus goes to the success's title.
  - **The trust line** "Paid straight to the creator. No network fee." (`TRUST_LINE`): the kit's, never a game's word. Only while the sheet offers a
    way to pay, on a live order whose link pays the order's own address (`trustShown`); never in test mode, never on the offer step, never on "Time
    ran out", "Paid too late" or the success.
  - The item's picture frame has `contain: paint`: a game's `preview` element (even `position: fixed`) stays in its frame and never covers the amount,
    the address or the QR code.
  - **The offer step** (`offer`, default true): Buy in the kit's own list first shows the look large with its price on one key; nothing is ordered and no
    sign-in is asked before it. Never for the game's own `buy(lookId)` or a play.
  - **The creator's part:** `preview(item, size)`, `next(item)`, `celebrate(item, calm)`, `offer`, and the tokens `--n133-display`, `--n133-edge`,
    `--n133-key-radius`, `--n133-key-shadow`, `--n133-sheet-edge`, `--n133-sheet-shadow`, `--n133-head`, `--n133-title-size`, `--n133-stage`,
    `--n133-time`, `--n133-burst-1`, `-2`, `-3` (colours with `--n133-dark-*` twins), and the shop's dim now reads `--n133-scrim` (as the options and
    friends panels do). A game can drop its rules on the kit's inner class names. The head has a line of `--n133-edge` under it.
  - Reduced motion: the device's setting or the options' "Less motion" (`data-n133-opt-reduced-motion` on <html>); `calmNow()`. High contrast:
    `prefers-contrast: more` and `forced-colors` rules. The focus goes back to the element that opened the sheet when it is still there.
  - New exports: `ShopItem`, `PayNext`, `TRUST_LINE`, `trustShown`, `calmNow`, `itemPicture`. `PayOptions` takes `preview`, `next`, `celebrate`,
    `wearing` and `main` (all optional).
- **What a game's own tests see change** (no code of the game must change, but a test that pins these does):
  - `SHOP_WORDS`: `buyTitle` is the name alone (was "Buy <name>"), `endsIn` is "Time left 14:52" for a screen reader (the digits show it),
    `stillWaiting` "Already paid? Check again.", `paid` "Paid.", `paidLine` "<name> is yours", `playPaid` "Your round is ready". New keys:
    `otherDevice`, `copyAmount`, `wearingNow`, `keepPlaying`. A game's own value of a key still wins.
  - The pay sheet's DOM: `.n133s-pay-main` and `.n133s-pay-side` are gone (`.n133s-pay-top`, `.n133s-pay-body`, `.n133s-pay-qr`, `.n133s-pay-words`,
    `.n133s-pay-act`); "Check again" is `.n133s-again`; the success is `.n133s-success` (also `.n133s-paid`) with `.n133s-success-title`; the amount's
    dollars are `.n133s-usd`. `.n133s-foot` still holds the wallet key, `.n133s-stamp` the stamp, `.n133s-amount strong` the XNO.
  - The kit's own list: a Buy press shows the offer step before the sign-in and the order (`offer: false` for the 0.15 flow).
  - The pay sheet's word count: 22 words of its own live and 23 in test mode, beside the fixed lines (the trust line, 8; the price line, 6).
- Sizes (gzip, size test): `/shop/panel` 13.1 kB (ceiling 13.3 kB, was 11.6 kB).

## 0.15.1 (2026-11-04)

- `/admin/panel`: the Legal card shows only for a game with plays (`mountAdmin({ plays })` has one, or the store has a play's orders). A game that sells
  no play sees nothing new in Settings (Echo Island, 2026-11-04).
- `/friends/panel` and `/options/panel`: `--n133-scrim`, one colour for the dim of both panels (the options' dark theme reads `--n133-dark-scrim` first).
  Defaults as before: `rgb(16 24 40 / 0.4)`, and black at 0.4 in the options' dark theme.
- `/emotes/wheel`: the key cap says the key as the Keys settings do (`keyLabel` of `/options`: "↑" for ArrowUp, "Num 1" for Numpad1); `emoteKeyLabel` is now
  that function. `keyLabel: (code) => words` lets a game give its own words. `keyLabel` has its own file, so the wheel still loads no other options code.
- `/emotes/wheel`: the fit to the longest name reads each place's and tile's own padding and edges (it took a 1 px edge), so a game's 3 px tile edge no
  longer cuts the name.
- `/emotes/wheel`: `layerClass` puts a game's class names on the holder of the open wheel (with `layerIn` the wheel's own holder, else the key's holder).
- Sizes (gzip, size test): `/emotes/wheel` 7.1 kB, 7.2 kB on CI (ceiling 7.4 kB, was 7.0 kB).

## 0.15.0 (2026-11-04)

- **The options panel is one page (Banano's UI pass, 2026-11-03; Wes: the less UI and text, the better).** No Basic and Advanced tabs: the Basic rows come
  first, then one fold row opens the Advanced rows under it. The row says the Advanced rows' group when they are one group (a game whose Advanced rows are
  only its keys shows "Keys"), else "More options" (`MORE_WORDS`). With no Basic row, the Advanced rows are the page. "Reset to defaults" moves from a footer
  pinned to the panel's foot to a small key at the end of the page, and on a phone the sheet is as tall as its rows (at most 85% of the screen), so a short
  page leaves the game in sight. Nothing changes in the store, the defs or the API; `TAB_WORDS` stays exported. A game that styled `.n133o-tabs` or
  `.n133o-tab` can drop those rules.
- **The friends panel has a scrim**, as the options panel has: the game dims under the open panel, and a press on it closes the panel.
- `/emotes/wheel`: the Emotes key has its own theme properties, `--n133e-key-edge`, `--n133e-key-edge-color`, `--n133e-key-radius`, `--n133e-key-shadow`,
  `--n133e-key-font` and `--n133e-key-weight` (defaults: today's look). They are inherited, so a game's value wins whichever stylesheet loads last.
- `/emotes/wheel`: `keyCap: true` shows the wheel's key as a key cap beside the word, the player's own key; no cap on a touch screen with no keyboard.
- `/emotes`: the help line of "Show the Emotes key" names the player's own key ("G still opens the wheel on a keyboard"), not always B (`EMOTE_SHOW_HELP`,
  `emoteKeyLabel`).
- `/emotes/wheel`: the places are 76 px or more and Edit's tiles 78 px or more (were 58 to 70 px), and both grow to the longest name in the game's font (measured
  when the wheel opens; up to 96 px and 92 px, and a place only as far as the wheel fits the screen's short side), so "Facepalm" in a game's 16 px words is whole.
  Checked in Chromium and WebKit on eight screens from 320 x 568 to 1440 x 900: no name cut, the wheel and Edit inside the screen, no two places touching.
- `/emotes/wheel`: `layerIn` (`document.body`) puts the open wheel in another element, so a game's HUD slot with its own `z-index` no longer holds it under the
  game's top bar. The theme's `--n133-*` values are copied from the key's holder when it opens (`EMOTE_THEME_VARS`).
- `/emotes/wheel`: the options' "Less motion" (`reducedMotion`) stops the wheel's pop-in, as the device's setting does (`EmoteSettings.calm`).
- `/emotes/player`: `playing` is `"wave"` for the Wave's 1.8 s (it was always null for the Wave), so a game or a test sees it play. `WAVE_SECONDS` has its own
  file (`character/wave.ts`), so the player loads none of the pose's code.
- `/options`: a `help` line may name a key binding with `{key:<binding>}` (and a fallback, `{key:<binding>|<code>}`); the panel draws it again when the binding
  changes. `helpText` and `helpKeys` give the words for a menu of your own.
- Sizes (gzip, size test): `/emotes/wheel` 6.8 kB (ceiling 7.0 kB, was 6.5 kB), `/emotes/player` 3.1 kB (3.5 kB).
- **Plays: charge for a round (Wes, 2026-11-03 and 2026-11-04).** A play is one thing a player buys and uses ONCE: a round, a level, a life or a continue.
  Pay to play only: a play buys one use of the game, never money or a prize of value, nothing bought is random or changes the odds, and no credit
  converts or moves. A play goes through the same orders, reservation, scan and test mode as a look; only the grant differs (one credit per paid order).
- **`plays.json` and `checkPlays`** (in `@nano133/nanoterra/looks`, and `/shop`): `id`, `name`, `priceUsd`, `use` (`PLAY_USES`: round, level, life,
  continue) and `useWithinDays` (1 to 365, default 30). An unknown field is a mistake; `prize`, `reward`, `odds`, `chance`, `random`, `tickets`,
  `tokens`, `cash` and `bonus` are refused with "a play buys one use of the game, nothing else". A play never takes a look's id. Also `playProblems`.
- **`paidRoundsOn(plays)`** (`/looks` and `/shop`): the listing file's word, `"paidRounds": paidRoundsOn(plays)`, beside `"freePlay"`. A file without it
  sells no paid rounds.
- **The routes** (`createShopHandler({ plays, legal })`, `createShop` passes them): `POST /api/orders { playId }`, `GET /api/plays` (`ready` and `forSale`
  of each play), `POST /api/plays/use { playId, ref }` (200 `{ used, again }`, 402, 409, 400; 60 a minute) and `POST /api/plays/adult`. The handler
  has `use`, `ready` and `refusal` for a game's own round route. A use comes at the round's start; a ref answers "again" for good. At most 5 credits
  of one play ready or waiting for a payment (`MAX_READY_PER_PLAY`).
- **The store contract** adds `credits`, `useCredit`, `adult` and `keepAdult`; `forget` deletes the credits and the yes, and keeps a paid play's payer
  while its credit was unused. Each credit keeps its own end, fixed when it is paid. Memory, D1 and Firestore keep the rules; `shopStoreConformance`
  has the plays' cases (`{ plays: false }` leaves them out).
- **A new migration file, `@nano133/nanoterra/shop/d1-plays.sql`:** the orders' `kind`, `use_days` and `forgot_unused`, the tables `credits` and
  `play_adults`. Apply it before the Worker that sells plays. A game that sells only looks needs none of it.
- **The D1 shop reads the schema** (the orders' `kind` column) to know whether it has the plays, never `plays.json`: a play order paid after the plays
  left the file is still a play. `{ plays: true }` skips the read. The D1 limits keep a salted hash of their keys in `hits` (`limitKey`), never a
  player's id. Firestore: `credits`, `shop_uses` and `play_adults`.
- **A play's order holds its amount as a look's does:** 15 minutes, then an hour after the order ends (`PLAY_LATE_HOLD_MS`, equal to `LATE_HOLD_MS`;
  Wes, 2026-11-04: "15+60 for plays too"). An order nobody pays holds its amount 75 minutes, so a price under about 5¢ can be busy (README, "Plays").
- **The Legal card in /admin** (the Settings tab, after the Game card): "Paid rounds for 18 and up only" (on), "Sell an extra life or a continue" (off),
  the refund rule (14 days and the creator's words, shown before any pay step) and the owner's one confirmation, "You are responsible for the laws where
  you sell." Outside test mode no play is sold until the owner confirms. Five more settings in `SETTING_KEYS`; `loadLegal(store)`, `DEFAULT_LEGAL`,
  `refundText`, `mergeLegal`, `parseLegalKey`. A press may be 2048 bytes (was 512).
- **The age step:** with "18 and up only" on, a play's order answers 403 `needs: "age"` until the player says "I am 18 or older" (kept once). The pay
  sheet shows the step.
- **The panel** (`mountShop({ plays, playsBase, onCredit })`): `buyPlay`, `playKey` ("Play for 5¢", "1 round ready"), `ready`, the refund words before
  any step, and new words in `SHOP_WORDS` (`playFor`, `playReady`, `playTitle`, `playLine`, `playPaid`, `playLate`, `playSignIn`, `ageLine`, `ageYes`,
  `ageNo`), `playPrice` and `useWord`.
- **The admin** (`createAdminHandler({ plays, unmatched })`, `mountAdmin({ plays })`, `createD1Store(db, { plays: true })`): the Cosmetics tab's
  "Looks / Rounds" switch and the plays' draft (text to copy: the admin writes no play); a "Round" mark in Orders; each player's ready rounds; the
  summary's `plays`, `sendBack` and `totals.sendBack`. "To send back" lists late payments, credits not used in time, credits of a play no longer sold
  and the unused credits of deleted players, each with its payer.
- **"Unmatched payments"** (the Overview tab; `POST {base}/unmatched`, 6 a minute; `findUnmatched` in `/shop`, `shop.unmatched` on a Worker): the
  receives on the game's address that no order recorded, from the newest 200 entries since the oldest listed order. It only reads, and a read that
  fails lists nothing. The creator checks each one and sends it back by hand.
- **What a game's own tests see change** (no code of the game must change, but a test that pins these does):
  - `GameState` (the admin's `GET /api/admin/game` and every press's answer) gains `legal` (`LegalState`): a test that builds a GameState by hand
    adds `legal: DEFAULT_LEGAL`.
  - The admin's press body may be 2048 bytes (`ADMIN_LIMITS.gameBodyMax`, was 512): a test that expects a 413 between 513 and 2048 bytes gets 200 or 400.
  - The admin conformance's `snapshot` leaves out ten settings (`SETTING_KEYS`), not five: a game store's own snapshot must leave out the five new
    keys too, `setting:adultsOnly`, `setting:sellLives`, `setting:refundDays`, `setting:refundWords` and `setting:lawsConfirmedAt`, or the
    conformance sees them as rows changed by mistake. `seed` takes `credits`, and `plays: true` runs the plays' case. The host conformance has a
    case for each `POST …/unmatched` route the host lists.
  - The admin summary gains `plays`, `sendBack` and `totals.sendBack` (a deep-equal of a summary sees them).
  - The Worker's D1 limits keep `limitKey`'s salted hash in `hits`: a test that reads a `hits` row by `order|<visitor>` finds none.
  - `SHOP_LIMITS` gains `use` and `adult`. The Worker's status warns "No NODE_API_KEY" only when the public nodes are asked: with `NANO_NODES` set
    and no key, the warnings are one fewer.
  - The panel's Play key: a press with no round ready reads `GET {playsBase}` before it orders (a test awaits the press, and sees that GET first).
  - `roundsView` (`/admin/panel`) gains `setSellLives(on)`.
- **Fixes from the phone check (2026-11-04):** on a phone on its side the pay sheet's refund words have their own row above the QR code (they fell
  under it, cut by the sheet); the Play key reads the credits again before it buys and when the page comes back into view, so a credit paid
  meanwhile starts the round, never a second order; the admin's Orders keep the name's width and wrap a long payer line (the price never runs over
  it); every admin key, tab, filter key and summary is at least 44 px high (and the Orders table's copy key, an icon alone there, 44 px wide); "To send back" stops under the sticky tabs, not behind them; the Rounds
  draft offers a life or a continue only while the Legal card sells them; "No NODE_API_KEY" is no longer said for the game's own `NANO_NODES`; the
  README's "paid state" test is the starter's Vitest file (`testAccount()`, `looks.json` imported) and runs there as it is.
- Sizes (gzip, size test): `/looks` 4.0 kB (ceiling 4.1 kB), `/shop` 12.7 kB (12.9 kB), `/shop/worker` 14.4 kB (14.5 kB), `/shop/panel` 11.3 kB (11.6 kB).

## 0.14.1 (2026-11-03)

- **The shop's Firestore adapter: a lost race is the next amount, never an error.** When many buyers of one price order at the same instant, they all race
  for one amount's document, and Firestore retries the losers. A loser that lost on every attempt got ABORTED (gRPC code 10), and `insert` let it through:
  `reserveOrder` threw a raw Firestore error, not the next amount and not `ShopBusy`. `insert` now answers an ABORTED (code `10`, or the web SDK's
  `"aborted"`) as "taken": an aborted transaction wrote nothing, so the order goes on to the next amount, and `ShopBusy` comes after the last one. Any other
  error still goes to the caller. Found by the conformance case "25 at the same instant" on the Firestore emulator (about 1 run in 6 failed). New tests: the
  adapter on the fake with an injected ABORTED, and on the emulator a burst of 25 at once that counts the ABORTED answers.

## 0.14.0 (2026-11-02)

- **"Free play" in /admin (Wes, 2026-11-02):** the Game card's fifth setting, a switch, On by default. Off says that the game has no free play: a player must pay in
  the game to play. The switch only says so; the game asks for the payment. `freePlay` ("on" or "off") is in `GameSettings`, `GamePatch` and `GameState` (with
  `fromAdmin.freePlay`), `POST {base}/game` takes `{ "freePlay": "on" | "off" }`, and the memory, D1 and Firestore stores keep it as `setting:freePlay`, with a
  store conformance case. `freePlayOn(settings)` gives the listing file's word, `"freePlay": true` or `false`: Nanoterra's listing then says "Paid" in place of
  "Free to play". The game's paid play, its prices and its risk are the creator's. The Overview lists the switch too.

## 0.13.0 (2026-11-01)

- **The camera's distance on one curve (`createZoom`, `listenZoom` in `@nano133/nanoterra/input`):** one number, the camera's distance from the eyes, moved by
  the mouse wheel, a trackpad's scroll or pinch, a touch pinch and the + and − keys, with nano133.com's island feel. A notch moves `0.35 + 0.14 × distance`
  metres (100 px of scroll, a line 16 px, a page 400 px, a trackpad pinch five times a scroll), and every bit of a scroll counts: Echo Island's dead zone and
  speed limit dropped most of a quick spin, and its wheel needed about five times the spins. The last notch in goes to the eyes, the first notch out past the
  switch. The touch pinch is the same curve as a ratio: twice the spread divides `distance + 2.5` by 2^1.3 (`pinchStart`, `pinch`, `pinchEnd`; the game wires
  the fingers). `createZoom(range, { read, write })` keeps the distance in the game's own storage (`read` at first use, never on the server), eases it
  (`step(dt, calm)`, at once with reduced motion), and has `set`, `by`, `eyes` and `subscribe`. `listenZoom(zoom, canvas, { skip })` stops the page's scroll
  over the canvas and leaves the browser's zoom keys and a field alone. The pure parts (`wheelNotches`, `zoomedBy`, `pinchedTo`) are exported. About 1.0 kB gzip.

## 0.12.0 (2026-11-01)

- **A passkey for the owner (`createAdminSignin({ passkeys: true })`): the owner's LINKED passkeys open /admin.** A passkey is only a key to /admin; the money stays
  in the owner's wallet. A link counts only when both sides prove their key: `POST /api/admin-signin/passkey/link` needs a live **wallet** admin session of the
  owner AND the passkey's own signature of "Link this passkey to the ADMIN of <host>: sign in as <address> at <ms>". A linked passkey then signs "ADMIN of <host>:
  sign in as ..." at `POST /api/admin-signin/passkey` (the person check and the start limit, like `start`) and gets a new admin session (`via: "passkey"`, one day,
  the admin cookie, a row of the sign-in list). Never the host alone: a player's passkey signature never opens /admin. Each signature counts once (the admin's own
  table) within 5 minutes. At most 10 passkeys per owner (`ADMIN_PASSKEY_LIMIT`); a passkey's session can list them (`POST /passkeys`) but not add or remove one;
  `POST /passkey/unlink` (wallet only) removes a link and ends that passkey's sessions. Off by default: no route, and no passkey session opens /admin.
- **`session(request)` reads the link on every request** with the CURRENT owner: a "passkey" session comes back as `{ address, createdAt, via: "passkey", linkedTo:
  owner }` only while its link exists, else as no session (401). A removed link, a new owner address, or the passkeys turned off end its access at the next request.
- **The guard's ONE new rule (Wes, 2026-11-01):** `AdminSession` has an optional `linkedTo`; check 3 accepts `via: "passkey"` only when `linkedTo` is a text, and
  check 4 then compares `linkedTo` with the owner (exact text) instead of the address. Every other `via` is refused as before; a wallet session is judged by its
  address (its `linkedTo` is not read). "DO NOT LOOSEN" stays. The grid test proves the kit is at least as strict as the starter for every input except a
  "passkey" session with `linkedTo === owner`.
- Stores: optional passkey methods on `AdminSigninStore` (`createSession`, `linkPasskey` → "linked" | "exists" | "full", `unlinkPasskey`, `passkeys`, `linked`,
  `useOnce`; `clean` drops used signatures); memory, D1 and Firestore have them, and `adminSigninStoreConformance(make, { passkeys })` has four new cases. **D1
  migration** for a game with the tables already (the starter: `migrations/0009_admin_passkeys.sql`): `admin_passkeys (owner, address, created_at, PRIMARY KEY
  (owner, address))` and `admin_once (key PRIMARY KEY, until)`, now at the end of `/admin-signin/d1.sql`. Without it the wallet sign-in and `clean()` work as before.
  Firestore: `admin_passkeys/{owner}` (one document per owner) and `admin_once/{key}` (TTL on `deleteAt`).
- The panel: `adminSignIn({ passkeys: true, scheme, name })` adds a **Passkey** tile after the wallets; `ownerPasskeys({ scheme, name })` is the **Owner passkeys**
  card (the list, Add a passkey and Remove, both only with a wallet session) for the new `mountAdmin` option `cards` (cards of the game's own in Settings,
  `{ el, refresh? }`, `AdminCard`). The passkey code and the purse load only when a passkey is used. The admin icons have a `key`.
- Sizes (gzip, size test): `/admin-signin` 6.9 kB (ceiling 7.3 kB), `/admin-signin/d1` 1.9 kB (1.95 kB), `/admin-signin/firestore` 2.2 kB (2.3 kB),
  `/admin-signin/panel` 9.3 kB (9.7 kB).

## 0.11.0 (2026-11-01)

- **New path `@nano133/nanoterra/admin-signin`: the admin's wallet sign-in, on one fixed route in every game, `/api/admin-signin`.** The game starter's admin
  sign-in moved into the package with every check and every signed text unchanged: Berry Wallet signs the page `https://<host>/admin` (no query), Nautilus the
  label "ADMIN of <host> sign-in ABCD-EFGH from <country>"; a request lives 2 minutes, is delivered one more minute and works once; only the browser that started it
  and only the game's own address (`owner`; another wallet gets `not_owner`) make an admin login; the cookie `admin` (`__Host-admin` on https, one day) and the
  database's `sha256("admin:" + token)` keep it apart from the player's login; each login writes the sign-in list (time, country, short browser name, 30 days).
  `createAdminSignin({ store, owner, ... })` gives `handle`, `session` (for `createAdminHandler`), `signOut`, `signOutEverywhere`, `recentLogins` and `clean`.
- **NanChat is off for the admin** (`nanchat: false`, the default): its text must start "Login to <host>" and cannot name the ADMIN, so a start is refused with
  "NanChat cannot open the admin yet. Use Berry Wallet or Nautilus." `nanchat: true` turns it on (its "Login to <host>" text, the same admin checks). Berry
  Wallet is first in every wallet list.
- Stores: `createD1AdminSignin` on the starter's own tables (`signin_requests` and `sessions` with `scope = 'admin'`, `admin_logins`: **no migration** for the
  starter; a new game adds `/admin-signin/d1.sql`), `createFirestoreAdminSignin`, `createMemoryAdminSignin`, and `adminSigninStoreConformance`
  (`/admin-signin/conformance`) for a store a game writes itself.
- The panel `/admin-signin/panel`: `adminSignIn()` and `adminSignOut()` fit `mountAdmin`'s `signIn` and `signOut`; Berry Wallet and Nautilus as tiles (NanChat with
  `nanchat: true`), one key on a phone, a QR code on a computer (the package's own; Nautilus's link is too long for it and shows as a link). Its stylesheet
  `/admin-signin/style.css` is the player sheet's (which gets a two-tile row).
- The package's tests run `adminSigninConformance` (the player's sign-in and the admin's side by side, Berry Wallet, Nautilus and NanChat turned on) and
  `adminConformance` (with `createAdminHandler` and the sign-in's `session`) on the memory store and on D1.

## 0.10.1 (2026-11-01)

- **The admin conformance suite's heavy checks are one case for each route.** "Other spellings of EVERY admin path" and "a request from another
  page" were each one case over every route, every visitor and every method: hundreds of requests, which timed out at the starter's 30 s under load
  and even alone on a game with more routes (the prompt pack's Echo Island runs). They are now "other spellings of GET /api/admin/summary ..." and
  "a request from another page to GET /api/admin/summary ...", one for each route; the checks are the same. `ConformanceCase` has an optional
  `timeoutMs`, and the heavy cases (these two and "OPTIONS and HEAD") set it to the new `HEAVY_CASE_MS` (120 s): pass it to the runner,
  `it(c.name, c.run, c.timeoutMs)`.
- README: a test of the shop's sheet clicks a slot's tab (`.n133s-tab`) before it looks for that slot's looks, or calls `buy(lookId)`.

## 0.10.0 (2026-11-01)

- **No minimum price: a fraction of a cent works.** A look's `priceUsd` may have up to 4 decimals (`0.005` is half a cent, `0.0001` the smallest price
  above 0); before, the looks check refused anything under a whole cent. New in `/looks`: `priceStepOk(usd)` (the new rule), `PRICE_STEP_USD`
  (`0.0001`) and `usdDecimals(usd)`; `wholeCents` stays as it was. The shop already rounded the Nano amount up to a step of 0.0001 XNO (at least one
  step), and the matcher compares exact amounts, so a half-cent order asks for 0.005 XNO at $1 and only that amount pays it.
- `usdText` writes 2 to 4 decimals (`"$0.25"`, `"$1.00"`, `"$0.005"`), so the Buy key and the pay sheet no longer show a sub-cent price as a rounded
  cent; `priceText` writes `0.5¢`. An order keeps its dollars as `usdDecimals` (`"0.25"` and `"1.00"` as before, `"0.005"`), not `toFixed(2)`.
- The admin counts sales in steps of $0.0001, not cents (the Shelf, Earned, the best sellers), its price box takes 4 decimals, and the message for an
  AI assistant says "at most 4 decimals".

## 0.9.3 (2026-11-01)

- **A session that ended at Buy.** A 401 from the server at Buy (the session ended, though the game's `signedIn()` still said yes) showed a
  "Sign in" key that asked `signedIn()` again, got yes, and posted the same refused order again. The key now calls `signIn()` without asking, and the
  new `onSessionEnd()` hook on `mountShop` lets the game mark the player signed out (the Echo Island worker found it).

## 0.9.2 (2026-11-01)

- Not published on npm: its changes reached npm in 0.9.3.
- **`onSignInCancel(lookId, look)` on `mountShop`** (the Echo Island worker found the gap while it moved Echo's shop to `/shop`). A game with its own
  looks sheet calls `shop.buy(lookId)`; when the player closes the sign-in without signing in, the kit now opens nothing (and closes its sheet if it
  was open) and calls the hook, so the game shows its own sheet again. Before, the kit's own looks list opened. A Buy in the kit's own list still
  goes back to that list and does not call the hook.
- **`buy(lookId)` starts on the next frame.** A game's own `<dialog>` that closed just before has had its `close` event by then (Chromium fires it at
  the frame), so the game's close handler can no longer take the focus and the Escape key from the kit's sheet. `dialog.close(); shop.buy(id)` is safe.
  `shop.isOpen` is false until that frame; `open()` still opens at once. The README says to close the game's dialog first.
- **Phone-first sizes by default** in the shop's sheets and the sign-in sheet: every text 16 px or more (was 11 to 15 px: the tabs, the Looks key,
  each look's line, the notes, the price-source line, the time left, the address and labels by hand, the copy keys, the wallet tiles' names, "Or a
  wallet app", the back key, the status, "Last used"), and every key, tab, close key, back key, fold summary, copy key, wallet tile and link 48 px or
  more each way (was 44 px; the inline "open a wallet" link was 17 px tall). "Last used" sits in the flow now (under a wallet's name, at the end of
  the passkey's row) so it never covers a word. A game that wants smaller text or keys sets them in its own stylesheet, after the kit's.

## 0.9.1 (2026-11-01)

- Not published on npm: its changes reached npm in 0.9.3.
- **The words of the shop's sheets and of the player's sign-in sheet are the game's to set** (the coordinator asked for it: Echo Island's move to
  `/shop` waited on it; Wes prefers fewer words). `words` on `mountShop`, `looksView` and `payPanel` (`ShopWords`, defaults `SHOP_WORDS`,
  `shopWords()` merges) and on `mountPlayerSignin` and `signInView` (`PlayerSigninWords`, defaults `PLAYER_SIGNIN_WORDS`, `PlayerSigninWordsOption`
  for a game's partial words and faults, `playerSigninWords()` merges). Every visible word, every key and every name for a screen reader; a text
  with a value is a function (`buyTitle(look)`, `endsIn(time)`, `prices(sources)`, `waitingFor(wallet)`). `refusal(text, status)` turns the
  server's refusals into the game's words. `faultWords(code, rpId, words?)` takes the words. Not the game's to change: the stamp "TEST MODE: DO
  NOT PAY", and "Powered by CoinGecko" while CoinGecko is a price feed (`priceLine` adds it back).
- **Shorter default words.** The pay sheet: 30 words in TEST MODE (was about 85) and 29 live (was about 47), no sentence over 10 words. Live:
  "Send exactly 0.25 XNO", "Ends in 14:59.", "Waiting for payment…", "Price: Kraken, KuCoin. Powered by CoinGecko."; by hand: "Another amount
  does not match." TEST MODE: the stamp, "Nothing can be paid here.", the wallet key "Wallet off: test mode", no timer and no status (nothing
  waits for a payment). Paid late: "Paid after the order ended, so no look. The creator sends it back." The looks sheet: "Looks never change
  play. Pay in Nano, straight to the creator." and "Sign in first to buy a look."; "Back" (was "Back to looks"). The sign-in sheet: the lines
  over 10 words split or cut, with the same meaning (the spare key's note, the password manager's and the "two answers" faults, the QR lines).
- `test/panel-words.test.ts` counts the words a player sees (happy-dom) and proves a game's words reach the page.

## 0.9.0 (2026-11-01)

- **The player's sign-in** (`@nano133/nanoterra/player-signin`, `/player-signin/conformance`, `/player-signin/d1` with `/player-signin/d1.sql`,
  `/player-signin/firestore`, `/player-signin/panel` and `/player-signin/style.css`). Wes: "start the player passkey sign-in too" (2026-11-01); the kit's change
  list asked for "a passkey sign-in for players" (a prompt-pack run found that players without a wallet app cannot buy).
  - **A passkey** (the passkey purse of `@nano133/signin`: a Nano account made in the browser from the passkey's PRF output, by the game's own FROZEN scheme)
    and the three **wallet apps** (Berry Wallet, NanChat, Nautilus), in one path. The server checks signatures only and holds no key; a player is a Nano
    address whichever way they sign in. `@nano133/signin` (`^0.5.0`) is a new **optional** peer, needed by this path only.
  - **The server** (`createPlayerSignin({ store, ... })`): the game starter's routes and answers (`/api/signin/start`, `/nano/:id`, `/nautilus`, `/nanchat`,
    `/check`, `/api/signout`) plus `POST /api/signin/passkey`; the starter's session cookie (`session`, `__Host-session` on https, 30 days, the token's SHA-256
    kept); `player(request)` for the shop and the friends list, `session`, `signIn` (the game's own code exchange), `signOut`, `forget` ("Delete my data") and
    `clean`. `sharedPaths` leaves the admin's calls to the game. `schemeVector` and `checkScheme` for the scheme's fixed vectors.
  - **The stores:** memory, D1 (the starter's own `signin_requests` and `sessions`, plus `signin_once`: a starter's players stay signed in; admin rows are never
    touched) and Firestore (a small interface, no Firebase dependency), with `playerSigninStoreConformance`.
  - **The sheet** (`mountPlayerSignin`, `signInView`): passkey first, then the wallet apps; no passkey on a preview address (`*.workers.dev`, `previewHost`;
    `passkey: true` offers it there), where a passkey would be lost when the game moves to its own domain; "Make a passkey" and "Use my passkey", "Keep a spare key" after a new
    passkey, the faults in plain words (no PRF and the rest), QR or one key per wallet, phone first, light and dark. The purse's signing code loads only at a
    passkey sign-in.
  - **The admin** (`mountAdmin`, `playerPasskeys: true`): on `*.workers.dev` its "Check these" banner says "Passkeys turn on when your game has its own domain."
- **A shop for a game's looks** (`@nano133/nanoterra/shop`, `/shop/d1`, `/shop/d1.sql`, `/shop/firestore`, `/shop/worker`, `/shop/conformance`,
  `/shop/panel` and `/shop/style.css`). Wes: "start the shop kit path" (2026-11-01). A game installs the game starter's shop instead of copying its
  2,600 lines. The starter's money model, unchanged: the money goes straight from the player's wallet to the creator's address, the server holds
  no key and only reads the ledger, and each order asks for a unique, clean amount (at most 4 decimals of XNO) that a payment must match exactly.
  - **The rules** (no DOM, no database): the starter's amounts (raw text and BigInt, prices rounded up), the reservation (one step more while
    another held order has the amount, at most a tenth more; an amount held until an hour after the order ends), the match (a confirmed send of
    exactly the amount to exactly the address, first seen after the order; late is "paid late", no look), the price (the median of three feeds,
    kept 5 minutes, the last good one for 6 hours), the nodes with failover (`nodesFor`: Nanswap first with a key, then the game's own list or
    the public nodes), and the payment scan (`scanPayments`: one scan for the whole game every 4 s, fails closed). The creator's address is
    checked with its checksum (`validAddress`, the package's own 5-byte BLAKE2b): a typo keeps test mode on.
  - **The routes** (`createShopHandler`): the starter's paths and JSON (`POST /api/orders`, `GET /api/orders/{id}`, `POST /api/orders/{id}/check`)
    and its words for each refusal, the game's player through `player(request)`, the same-origin check on POST, a limit of new orders and the person
    check as hooks. **Test mode** until the owner's own address is set AND test mode is off: no address and no link in the answer.
  - **The stores**, each keeping the rules in one step: memory, D1 on the starter's own tables (`createD1Shop`; `d1.sql` with `IF NOT EXISTS`: a
    game from the starter switches with no migration and keeps its orders and owned looks; `d1Limit` and `visitorKey` on the same rows), and
    Firestore (`createFirestoreShop`: the admin's orders, owned and meta, plus a document for each held amount and each recorded payment, in
    transactions). `forget(player)` for "Delete my data": waits while a payment may still come; deletes the owned looks and the unpaid orders;
    keeps a paid order as the sales record under "deleted", and a late payment's payer (the creator sends it back by hand).
  - **The conformance suite** (`shopStoreConformance`, 17 short cases with `SHOP_CASE_TIMEOUT_MS`): one owner per order, a paid order never paid
    twice, one payment for one order, an expired order past its hold never paid, unique amounts among held orders (25 at once), busy, 39-digit
    amounts, the scan's claim, the price, and `forget`.
  - **The Worker** (`createShop(env, { catalogue, player })`): the starter's settings (`RECEIVE_ADDRESS`, `TEST_MODE`, `NODE_API_KEY`, `NANO_NODES`,
    `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET`), Turnstile's check, the limit in D1, `scan()` for the cron, `config()` for the page and `status()`
    (with the starter's warnings) for the admin.
  - **The panel** (`mountShop`): the Looks key (or `key: false` and `open()`), the looks sheet with a tab for each wear slot, Buy through the
    game's `signIn()` (the shop draws no sign-in), the pay sheet with the package's own QR code (SVG, byte mode, level M; the same modules as
    the starter's qrcode-generator), the starter's "TEST MODE: DO NOT PAY" stamp with the wallet key off, a check every 5 s for 2 minutes, and
    `onOwned(lookId)`. Phone first; on a phone held sideways the QR code stands alone on the left and the wallet key stays in view. Light and
    dark with the `--n133-*` variables and their `--n133-dark-*` twins.
  - **The CSP lists** (`SHOP_CSP`, `mergeCsp`): Turnstile's origin for `script-src` and `frame-src`, merged into the game's own policy.
  - Ideas from Echo Island's shop (a tab for each wear slot with its plain choice first; the wallet key in a foot that stays in view) and from the
    prompt pack's runs (the shop's tests read a fixture, not a game's looks; the conformance cases are short and each its own test).

## 0.8.1 (2026-11-01)

- **A closed panel gives the keys back to the game.** The options panel, the friends panel and the emote wheel put the focus back on their key when they
  closed; Space (a game's jump) then pressed that key and opened the panel again (in the starter, after the player moved Jump off Space). Now the focus
  leaves the key and the panel. `focusAfterClose: "key"` (on `mountOptions`, `mountFriends` and `mountEmotes`) keeps the old way, for a page with no keys of
  its own.

## 0.8.0 (2026-11-01)

- **An options menu for a game** (`@nano133/nanoterra/options`, `/options/panel` and `/options/style.css`). Wes: "build options menu and emotes in kit"
  (2026-11-01).
  - **The store** (`createOptions({ game, defs })`, no DOM): a game declares its settings as data, of four kinds: `"toggle"`, `"choice"`, `"range"` and `"key"`
    (a key binding, a `KeyboardEvent.code`; two bindings never share a key: a taken key swaps). Each has a key, a short label, an optional help line, a tab
    (`"basic"` or `"advanced"`), an optional group and a default, one value or one for each device class `{ phone?, tablet?, desktop?, reducedMotion?, default }`
    (`detectDevice`: a coarse pointer with a short side under 600 px is a phone, another coarse pointer a tablet, else a desktop). The device's reduced-motion
    setting is followed live until the player sets the option. Only the values that differ from the default are kept, in `localStorage` under
    `n133-options:<game>`; a kept value that does not fit is dropped on read; a refused storage works in memory; `migrate` reads an old save. `get`, `set`,
    `reset`, `values`, `defs`, `def`, `defaultOf`, `isDefault`, `subscribe`, `subscribeDefs`, `add` (a module's section, keys like `emotes.show`; a key used twice
    throws) and `redetect`.
  - **The common settings** a game opts into by key (`common(...)`, `COMMON_OPTIONS`): `masterVolume`, `musicVolume`, `effectsVolume`, `cameraSensitivity`,
    `invertLook`, `stickSide` (a phone and a tablet only), `reducedMotion`, `quality` and `showFps`. `keyBinding(action, label, code)` and `optionSection(name, defs,
    group?)` make defs.
  - **The panel** (`mountOptions(el, store, { title?, key?, onOpen?, onClose?, onRangeDone?, confirm? })`): a gear key and a sheet (from the bottom on a phone held
    upright, from the right on a wide or sideways screen) with Basic and Advanced tabs (ARIA tabs, the arrow keys), groups, a switch, a row of keys or a
    drop-down, a slider with its value, a key cap that waits for a key. A change applies at once and shows in place (no Save key; the panel never scrolls back to
    the top). "Reset to defaults" asks in the panel, never in a browser dialog. `key: false` for a game's own pause menu. Light and dark: it follows
    `data-n133-theme` on `<html>`, else `prefers-color-scheme`; every colour is a `--n133-*` variable with a `--n133-dark-*` twin.
  - `reflectOptions(store, ["reducedMotion"])` keeps `data-n133-opt-reduced-motion` on `<html>` for the page's CSS.
  - Ideas from Echo Island's own draft (its key bindings with a swap, the live reduced motion, "Less motion" in the page's CSS, rows changed in place, a sound when
    a slider is let go).
- The admin panel's icons have a `gear`.

- **Emotes for a game** (`@nano133/nanoterra/emotes`, `/emotes/player`, `/emotes/wheel`, `/emotes/style.css` and `/emotes/icons.webp`). Wes: "build options
  menu and emotes in kit" (2026-11-01). Nano Island's eleven emotes, the same as nano133.com's (2026-10-30):
  - **The clips** (`/emotes/player`): the Wave is the character's own `wave()`; Cheer, Clap, Dance, Bow, Shrug, Laugh, Point, Sit, Facepalm and Spin are the
    island's Blender clips, made on this package's skeleton. `createEmotes(character, { onEmote, onStop })` gives `play(id)`, `stop()` and `playing`. A clip is a
    layer over the character's pose: `update` solves the walk, the clip blends over it, then the tail, the wings and the hair follow, so the frame loop does not
    change. The island's rules: fades of 0.12 s in, 0.22 s out at the end and 0.18 s on a stop; a whole-body clip stops on a move or a jump, an upper-body one
    (Clap, Shrug, Point, Facepalm) plays over the walk; Dance and Sit loop until a move; reduced motion holds one frame. `playRemote(character, { id, at? })`
    plays another player's emote and ignores an id that is not one; `stopEmote(character)`. The clips (84 kB, 18.8 kB gzip) load on the first emote
    (`loadEmotes`, a dynamic `import()`, so a chunk of their own).
  - **The wheel** (`/emotes/wheel`): `mountEmotes(el, { game, onPlay })`, the island's wheel in plain DOM: an Emotes key, the wheel in the middle over a dim
    page, eight places, a tap or a hold-and-slide, Edit ("Your wheel is full. Take one off first."), B and 1 to 8, Escape; kept per game in this browser
    (`n133-emotes:<game>`). Nanoterra's emotes, the game's own (`{ id, label, icon? }`), or both. Light and dark. The pictures load when it first opens.
  - **Multiplayer:** `onEmote({ id, loop, at, again })` (a loop again every 10 s, `LOOP_AGAIN_MS`), `onStop({ id, at, why })`, and the message
    `emoteMessage(e)` = `{ emote: id }`, read back with `readEmoteMessage`. The kit has no network.
  - **Options:** `EMOTE_OPTIONS` for `/options`: "Show the Emotes key", "Show other players' emotes" and the wheel's key (`keys.emotes`, B).
  - **Licence:** the clips and the icons picture are part of the package and under its MIT licence (Wes, 2026-11-01).
- **The admin's Game card: "Allow Nanoterra emotes"** (`emotes`: `"on"` by default, or `"off"`), kept as `setting:emotes` by the memory, D1 and Firestore stores
  (a fourth setting; the store contract has a case for it). `GameState.emotes`, `DEFAULT_EMOTES`, `isEmotes`; the Overview shows it.

## 0.7.1 (2026-10-31)

- **Friends: the panel asks in the panel, never in a browser dialog.** Remove, Block and Join (both modes) showed `window.confirm`; now the question and a key for
  each answer show at the top of the panel, which opens for it. Escape or closing the panel answers no. The `confirm` option stays, and may return a promise.
- **Friends, "own": no Invite key without `onJoin`.** A game with no way to join a friend gave an invite that led nowhere.

## 0.7.0 (2026-10-30)

- **The admin panel has a light and a dark theme** (`/admin/panel`, `/admin/style.css`). A theme key in the top bar (and on the signed-out screen) opens Device,
  Light and Dark; Device is the default and follows `prefers-color-scheme` live. The choice is kept in this browser (`localStorage`, `n133-admin-theme`); a refused
  storage reads Device. The panel gets `data-theme` and `color-scheme`; the page's `<html>` gets `data-n133-theme` while the panel is mounted, so the host page can
  follow (README, "Light and dark"). Every colour of the stylesheet is a variable now: `--n133-*` sets the light value as before, and each has a `--n133-dark-*`
  twin. `mountAdmin` returns `theme` and `destroy()` too. New exports: `createTheme`, `themeKey`, `resolveTheme`, `readThemeChoice`, `themeLabel`, `THEME_KEY`,
  `THEME_CHOICES` and their types.

## 0.6.1 (2026-10-30)

- **Friends: a name may be 80 characters** (it was 64), so a whole Nano address (65 with `nano_`) reaches the game's `PlayerDirectory`: the handler's
  `FRIENDS_LIMITS.nameMax` and the panel's name field.

## 0.6.0 (2026-10-30)

- **A friends list for the game's players** (`@nano133/nanoterra/friends`, `/friends/d1`, `/friends/firestore`, `/friends/conformance`, `/friends/panel` and
  `/friends/style.css`). The admin's Game card has a third choice, **"Friends list: Nanoterra / The game's own / Off"** (Nanoterra by default):
  - **Nanoterra:** `mountFriends(el, { mode: "nanoterra", game })` puts a Friends key in the game and holds nano133's friends window
    (`https://nano133.com/embed/friends?game=<id>&v=1`) in its panel. The friends stay on nano133; the game gets none of them, only the window's height, two
    counts for the badge (requests, else friends online) and a friend's https address to join (the kit asks the player first). The window
    is loaded at once and kept while the panel is closed, because it holds the player's live connection ("Playing <game>" for their friends). The messages
    are contract v1 with the site, `{ source: "nanoterra-friends", v: 1, type }` (README, "The nano133 window").
  - **The game's own:** a full friends list of the game's own players on the game's own database: requests (by name, through the game's `PlayerDirectory`),
    accept, decline, remove, block and unblock, invites ("come to Level 2"), and online with a place. `createFriendsHandler` gives the routes (GET the view,
    POST an op; same origin, 30 calls a minute for each player; no answer holds a player id). The stores: `createMemoryFriends`, `createD1Friends` (with the
    migration `@nano133/nanoterra/friends/d1.sql`) and `createFirestoreFriends` (a small interface the Admin SDK fits). `friendsStoreConformance` proves the
    rules on any store; the package runs it on all three (and on the Firestore emulator through the Admin SDK). The panel polls the view every 20 s while open
    and pulses every 45 s with a lease for each tab.
  - **Off:** nothing is drawn.
- **The admin's settings have a third word, `friends`** (`"nanoterra" | "own" | "off"`): `GameState` has `friends` and `fromAdmin.friends`, a press may send
  `{ friends }`, the stores keep `setting:friends` (D1 and Firestore beside the two settings), and `GameSettings.friends` is optional (Nanoterra when left out).
  A game that compares the whole `GameState` (a test with `deepEqual`) adds the two new fields.

## 0.5.0 (2026-10-30)

- **Wear slots** (`@nano133/nanoterra/looks`, and the Shelf of `/admin/panel`): a look fills one wear slot, and a player wears one look in each slot at once. An outfit (no
  `wear`, or `"outfit"`: `OUTFIT`) is the character's own look, with its `change` (the body colour and the hat), as before. Any other `wear` is the game's own slot (a tool's
  skin, a charm: `"wear": "shovel"`): an item there has no `change`. `lookProblems` refuses a bad slot name (field `wear`) and a `change` on an item (field `change`), and
  now asks for one free OUTFIT (a list of outfits only keeps the starter's words); `checkLooks` leaves `wear` out for an outfit and `change` out for an item; `looksJson`
  writes `wear` after `priceUsd`; `removalProblems` refuses a changed wear slot on an owned look (field `wear`); `diffLooks` lists `"wear"`. New: `OUTFIT`, `wearOf`,
  `isOutfit`, the type `Change`. **`Look.change` is optional in the type now** (read an outfit's colours after `isOutfit`): a game that reads `look.change.body` directly
  changes that line. The Shelf shows an item's slot and a tag picture, edits its wear slot (locked for an owned look and the last free outfit) in place of the body and hat,
  and its message for an AI assistant names the wear rule. A file of outfits only reads and writes exactly as before. Echo Island sells shovel and Pinger skins and charms
  with it (Wes, 2026-10-30).

## 0.4.0 (2026-10-30)

- **The admin panel (`@nano133/nanoterra/admin/panel`) has a new layout: the game at a glance, in tabs.** A top bar (who is signed in, Live or Test mode, the bot
  check, Sign out), the warnings as one banner, four numbers (Earned, Open now, To send back, Players; each opens its list), then five tabs: Overview (best sellers
  with their share of the money, the last five orders, the switches as On or Off, the shelf in numbers, first steps for a game with no order), Cosmetics (the
  Shelf), Orders (a filter with counts, a search, a table on a wide panel, 20 at a time), Players (with a search) and Settings (the Game card, the sign-ins, the
  facts). Wes asked for less scrolling and reading, clear sections, and a much better cosmetics screen (2026-10-30).
- **The Shelf**: a grid of cards with a big picture on a tint of the look's colour, the price with its ladder step, the share of the sales, slot chips; filters and a
  sort. Its editor opens one card at a time, with grouped fields (the ladder's seven steps as keys, colour swatches, the hats as pictures), "New", "Changed",
  "Owned" and problem marks on each card, a short change bar at the bottom of the screen, and "Put back" for a removed look. The editor's rules do not change: the
  Shelf still writes nothing, and an owned look's id and slots stay.
- New exports: `shelfFilter`, `shelfSort`, `BODY_COLOURS`, `ordersView`, `orderMatches`, `overviewView`, `bestSellers`, `playersView`, `playerMatches`, `tabBar`,
  `TABS`, `icon`, and their types. `gameCard` takes an optional fourth argument, `onChange(state)`. `mountAdmin`'s options and the handler's routes do not change.
- New CSS custom properties: `--n133-ground`, `--n133-warn`, `--n133-bad`, `--n133-shadow`. The stylesheet uses a container query on the panel (`container: n133`).
  Words that changed: the totals are "Earned", "Open now" and "To send back"; "Owned looks" is "Players who own a look"; "Copy a message for my AI" is "Copy for
  my AI" (its tooltip says the rest). A sign-out now takes the drawn data off the page.

## 0.3.2 (2026-10-29)

- **The Game card's character switch says what On means when a game offers a choice.** Echo Island lets a player choose between the Nanoterra character
  and the game's own character (On), or plays only its own (Off). The card's words now hold for that game and for one with no choice (the starter): the title
  is "Players can play as their Nanoterra character"; On adds "The game may also let a player switch to its own character."; Off says "with no choice";
  `CHARACTER_SIGNIN_OFF` says a player "starts as" the island's first character and adds the same sentence. The switch's values (`"nanoterra"`, `"own"`),
  `CHARACTER_NEEDS_SIGNIN` and the API do not change.

## 0.3.1 (2026-10-29)

- **`@nano133/nanoterra/input`: a character that does not walk on by itself.** A key that is down when the player leaves the page (another tab, another window, a pop-up,
  Cmd+Tab, another app on a phone) never sends its keyup to your game, so a "held keys" set kept it and the character walked on by itself on return (nano133.com's own
  island had it, and the starter: Wes, 2026-10-29). `releaseWhenLost(release)` calls your `release` at a blur, a focus, a page hide, a hidden tab, the Cmd key and a
  menu (keys only), and, new, drops every key REPEAT after a leave until a key goes down again (one more repeat could arrive after the release and put the key back: the
  player now presses the key again to walk on). `pauseWhenLeft(pause)` calls your `pause` when the tab is hidden or the window loses the focus to another window.
  `swallowsKeyup(event)` is for a keydown with Cmd, which is never held. No package, plain browser events. A round that costs money must not pause: keep the release
  and leave `pauseWhenLeft` out.
- **`ISLAND_MODEL`'s zone is a disc of 9 m radius** (18 m across), not 10 m (20 m across). nano133.com made its creator plots 30 m across instead of 36 m
  (Wes, 2026-10-28; the gates' standing places moved in, so the plot's free middle is 9 m). A model that reaches 9.0 to 10.0 m from its middle passed 0.3.0
  and fails now: the fix line names the zone as before (18.0 m across).

## 0.3.0 (2026-10-28)

- **Sockets** (`@nano133/nanoterra/character`): three attach points on the character, `c.socket("head" | "hand" | "back")`, each a `THREE.Object3D` on a bone
  (`head`, `grip_R`, `chest`) that follows the walk, the run, the jump and the wave. The head socket sits at the base's hat frame and scales with it and the head's
  size; the hand socket is in the middle of the drawn right hand (a wide build or base draws its hands further out than the bone) and holds a thing pointing
  forward (`HAND_HOLD`); the back socket is on the back of the torso at the chest. A socket is the same object for the character's whole life: a rebuild (a new
  base, hair or clothes) moves it, with what hangs on it, to the new bones. New: `SOCKETS`, `socketFrame`, `placeSocket`, `isSocketName`, `HAND_HOLD`, the types
  `SocketName`, `SocketFrame`, `SocketLook`; `BaseSpec` may set `handAt` and `back`.
- **A model on a socket**: `WornAdapter` takes an optional `socket` and `object` (and `add` is now optional). `createCharacter({ worn })` and `c.setWorn(worn)`
  hang each object on its socket; a model on a socket builds no geometry, and its `fit`, `hidesBadge`, `hideTail` and the new `hideWings` (a back item takes the Bee's wings off, shapes and bones, as `hideTail` takes a tail off) still apply. The character never frees an
  object that the game hung: `setWorn` takes the old ones off, and `dispose` takes the sockets off the dead bones.
- **`@nano133/nanoterra/model`**: the 3D model check, moved here from nano133.com (`app/launch/model`, which now keeps the same code). `checkModel(bytes,
  limits)` reads a `.glb` from its bytes, never throws, and answers the problems with a fix each, the facts and, new, **advice** (a large PNG or JPEG, 32-bit
  positions, parts that share a material). New facts: `draws` (each part of each drawn mesh instance), `materials`, `anchor`. New limits: `maxDraws`, and
  `anchor` (a marker whose origin is the attach point: the zone is measured from it). The cosmetic presets of Wes's table (2026-10-28): `HEAD_ITEM`,
  `HAND_ITEM` (its anchor is `grip_R`; `grip_L` is allowed; the zone is 0.96 x 0.68 m, from 1.17 m below the grip to 0.43 m above: Wes's choice A of 2026-10-28, so that a shovel held by its T-handle fits), `BACK_ITEM`, and `COSMETIC_LIMITS` by socket; `ISLAND_MODEL` is the island's (a disc of 10 m
  radius, 18 m high). A misspelt marker with capitals in its name (`Grip_R`) now gets its rename line too. A fix line gives a zone's number with two decimals when one is not exact (1.17 m), and as before otherwise (the island's 20.0 m).

- **The Shelf's pictures on the real character**: `createLookPreview` (in `@nano133/nanoterra/character`) draws a look on a character (the game's own
  `body`, else the package's character with its shirt in the look's colour) with one shared offscreen WebGL renderer, one picture at a time, kept by the
  look's text; with no WebGL it answers null. `previewPicture(load)` (in `@nano133/nanoterra/admin/panel`, which still loads no Three.js) is a Shelf
  `lookPicture` that shows the flat picture first and the drawn one when it is ready; `load` is called once, so a game imports its preview file only when
  the Shelf opens. New CSS: `.shelf-preview`.

## 0.2.0 (2026-10-27)

- **Slots** on a look (`@nano133/nanoterra/looks`, and the Shelf of `/admin/panel`): `slots?: Record<string, string>`, what a game defines for itself (a pair of wings, a trail colour). Names are 1 to 24
  lowercase letters, digits or dashes starting with a letter; values are words (1 to 40 lowercase letters, digits or dashes) or `#rrggbb` colours; at most 8 on a look. `lookProblems` checks them
  (`slots`, `slots.<name>`), `checkLooks` keeps them, `looksJson` writes them after `change`, `diffLooks` lists a change as the field `"slots"` (order and the case of a colour are not changes), and
  `removalProblems` reports a changed slot on a look that a player owns (players own a look by its id; a price, a name, a colour or a hat of an owned look stays allowed). New: `sameSlots`,
  `cleanSlots`, `slotValueOk`, `SLOTS_MAX`, `SLOT_NAME_PATTERN`, `SLOT_WORD_PATTERN`, the type `Slots`. A file from before slots reads and writes exactly as it did. The Shelf keeps the slots in its
  draft and has a Slots editor. This is a minor change (0.2.0); a game on 0.1.0 drops slots, so it must move to the new version.
- **`@nano133/nanoterra/admin`** (step 1 of the admin panel): the admin of a game, in the package, with no Three.js, no database and no cookie. The game gives a session and a store.
  - `adminAccess(input)`: the guard, ONE pure function. The same five checks as the game starter's `adminGuard`, in the same order (owner set, session present, wallet login,
    same address, not older than one day). It only refuses MORE than the starter does: a bad owner address, a time that is not a number or lies more than five minutes in the
    future, a login word that is not exactly "wallet", and a limit above one day are all refusals. A fault inside it is a refusal.
  - `createAdminHandler(options)`: the routes (summary, the two game switches, the payment check) on Web `Request` and `Response`. Every path under the base goes through the
    guard first, so a visitor learns nothing about the routes. A POST must come from the game's own page. No CORS header, always `no-store`, a body limit, a rate limit.
  - `AdminStore`: what a game gives (read the two settings, save a checked patch, the summary). The only writes are the two `setting:` values.
  - `loadGameSettings(store, defaults)`: the two switches for the game's own routes (the listing file, the character); the defaults when the store fails.
  - `createMemoryStore()`: a store in memory, for tests.
- **`@nano133/nanoterra/admin/panel`** (step 2): `mountAdmin(element, options)`, the admin page in plain DOM with no framework: the Game card, the status warnings, the totals, the Shelf (the
  starter's, moved here: it edits a draft and gives text to copy, and sends no request), the orders with "Paid late" and an optional "Check payments now", the looks that players own,
  and the screens for a visitor who is signed out, a wrong wallet, a Nanoterra sign-in and a missing owner address. The game gives `signIn`, `signOut` and its `looks`.
  `@nano133/nanoterra/admin/style.css`: its stylesheet, every rule under `.n133-admin`. The summary of the handler now says `canCheck`.
- **`@nano133/nanoterra/admin/d1`** and **`/admin/firestore`** (step 3): `createD1Store(db)` (the game starter's tables, with the starter's own queries) and `createFirestoreStore(db, names?)` (a small interface; no
  Firebase dependency). Both write ONLY the two settings. `adminStoreConformance(make)` (in `/admin/conformance`) is the store contract that every adapter passes: the memory store, D1 on SQLite and Firestore on a fake.
  The summary's numbers come from one file (`summarize`, `moneyOf`, `shapeOrders`), so every adapter says the same thing. The memory store now takes orders with a raw `amountRaw`, like a real database.
- **The Game card's words for sign-in Off** (Wes, "off means off"): "Sign-in from Nanoterra is Off, so every player plays as the island's first character, a player who signed in from Nanoterra before
  included." The card only says it: the game's own page must draw no Nanoterra character while sign-in is Off (the game starter's `src/client/ui/player.ts` does).
- **Who signed in, and "Sign out everywhere"** (optional, Wes's security ideas): `AdminLogin` (time, country, short browser name) and the optional store calls `recentLogins(limit)` and
  `signOutEverywhere()`. With them the summary has `logins` (the last 10, only those three things, whatever the store gives) and `canSignOutEverywhere`, the handler has `POST {base}/signout-all`
  (guarded, same origin, 5 a minute, deletes the admin sessions and no player session), and the panel has a Sign-ins card with a two-press "Sign out everywhere". `createD1Store(db, { logins: true })`
  reads `admin_logins` and deletes `sessions WHERE scope = 'admin'`. Memory store: `createMemoryStore({ logins: true })`. The store contract has cases for both. The panel option `loginsNote` says what
  the game keeps and for how long (30 days suggested).
- **`@nano133/nanoterra/admin/conformance`**: `adminConformance(host)` gives test cases that a game runs against its OWN session code and store: every route refuses a visitor
  who is signed out, a login made for the game's players (also its token in the admin cookie), a Nanoterra sign-in, a login made some way the game does not know, another wallet, a missing
  owner address, an expired login and a login that is old but still valid in the store; OPTIONS and HEAD are refused with no preflight answer; other spellings of an admin path open nothing with
  any method; the game's other routes under the base (`otherRoutes`) refuse a visitor; a POST from another site is refused; a body that is too big is refused; every answer is `no-store` with
  no CORS header. (The first version of this suite passed four wirings that leak everything; a security read found them, and each is a test now.)
- **A fourth security read** (the same fresh agent as the third, 2026-10-27, on the third-read fixes) found that `adminSigninConformance` still passed wrong chains: one with no binding of a request to its
  browser inside one scope, one whose cross-scope ask gave a login in the STORED scope, one whose `sign()` stopped landing (the checks then ran on an unsigned request), one that checked the scope only
  while the request was fresh, one whose Sign out everywhere left a request that was still waiting for a signature, and one with no `signOutEverywhere` at all (the case was skipped). Fixed: `sign()` must
  throw on a refusal; a cross-scope ask must give no login of either kind and the request must still sign in afterwards (the signature is proven to have landed); a same-scope ask from another browser gives
  none; the host may give `advance(ms)` to repeat the asks after the admin's request life; `adminSigninConformance(host, { signOutEverywhere: true })` fails a host that has no call; the store contract
  REQUIRES `seedRequests` and `pendingRequests` when the store has `signOutEverywhere`. `createD1Store(db, { logins: true })`'s `signOutEverywhere` also ends the pending admin requests
  (`expires_at = 0`). Eight fake chains (one good, seven wrong) run against the contract.
  A fifth read of these fixes (same agent) found four small gaps, fixed: `adminSigninConformance(host, { advance: true })` fails a host that cannot move its clock (the time case could be skipped);
  the late asks are made at 10 and at 55 minutes (a scope check that holds for 30 minutes passed); a collected request must give another browser no login either; and the kit's `dist` must be
  built before `npm pack` (a packed tarball of an unbuilt change tested the old code). Ten fake chains (one good, nine wrong).
- **A third security read** (another new fresh agent, 2026-10-27) found that the suite still passed four wirings that leak: a game that caches 200 answers by URL, one that keeps the sessions it has read
  in memory (a login that sign-out or Sign out everywhere ended still opens), one that also reads a player's token from a Bearer header, and one that reads it from the query. Fixed: the suite sends every
  refused visitor again right after the owner was served; `host.endLogin` and the login that used Sign out everywhere are used again and must be refused; `req.tokenAt` sends a player's token in other
  places than the cookie; and `adminSigninConformance(host)` is a contract for the code that MAKES the logins (a game request never makes an admin login and the other way round, for the browser that
  started it, another browser and retyped credentials; once; and a signed admin request makes no login after Sign out everywhere). `createD1Store(db, { logins: true })`'s `signOutEverywhere` also marks
  the admin sign-in requests that were not delivered as delivered (needs `signin_requests.scope` and `.delivered`). The list shows a browser name only when it is words. Four tests run the four wirings
  against the suite, and three fake sign-in chains run against the contract (one good, three wrong).
- **A second security read** (new fresh agent, 2026-10-27) found that the second conformance suite still passed some wirings that leak or act. Fixed: the suite sends a foreign Origin (another site,
  `"null"`, a sibling subdomain) and Sec-Fetch-Site cross-site and same-site on every route with every method, for the owner too; it sends an old login that is still valid THREE times (the last two
  with `req.again`) so a rolling session fails; `expired_login` is now made less than a day ago so only the game's own store can refuse it; new kind `signed_out_login`; the spelling tricks run on
  every route and method; the game's other routes must refuse with a refusal that carries no data. **The handler now refuses a read that says it comes from another page**, as it refused a write.
  Looks: `wholeCents` is exact (`0.300000001` and `1e-9` no longer pass); a slot colour is written in lower case (a change of only its case is no change); the names `constructor` and
  `prototype` are reserved; `checkLooks` checks and copies one snapshot; the Shelf never gives an id that a player owns to a new look.
- **Fixes from a security read of the first admin code:** odd spellings of the base path (a bad percent code, backslashes, many levels of encoding) now reach the guard instead of falling through;
  a fault in the game's `now()` or `onError()` can no longer reject `handle()` with the raw error; the default limiter is keyed by base path and owner, so two games in one process do not share a
  count; the message for an AI assistant takes only valid look ids, written as JSON strings (an id from a database cannot write a line into it); the summary counts only the four statuses it knows
  and reads a dollar text only when it is plain dollars.

## 0.1.0

First version (Pre-alpha). **One package for Nanoterra.** It replaces `@nano133/character` 0.1.0, `@nano133/ticket` 0.1.0 and
`@nano133/looks` 0.1.0 (their npm versions stay; they are deprecated and point here).

- **`@nano133/nanoterra/character`**: the character is now the one that nano133.com's island and 3D room draw, from the same code. Six bases
  (Classic, Round, Critter, Bee, Robot, Pineapple), faces, hair, clothes, sizes and colours, from a **record** of whole numbers on closed lists.
  `createCharacter({ record, look, colors, quality, reducedMotion })` gives `object`, `update(dt, { speed, airborne, verticalSpeed })`,
  `wave()`, `setLook(recordOrFiveColours)`, `setColors(colors)`, `record`, `look`, `reducedMotion` and `dispose()`. `setLook` to another body builds new
  geometry and frees the old; a new colour only repaints. The default Classic is the old package's character, vertex for vertex.
  Also exported: `buildCharacter` and `assemble` (the geometry and the skinned meshes on the island's 28-bone skeleton), the lists, `WornAdapter`.
- **Changed from `@nano133/character` 0.1.0:** the blob shadow is a disc in the body (on the skeleton's shadow bone), so there is no `c.shadow` and one
  `scene.add(c.object)` is enough; it stays on the ground under a jump. A colour that is not on the island's lists (a shop dye) goes through `setColors`
  (`setLook` takes a record or the five colours of the lists). `HEIGHT` and `RADIUS` are the default Classic's.
- **`@nano133/nanoterra/character/record`**: the record with no Three.js and no package at all: `packRecord` and `unpackRecord` (two whole numbers; `null` for
  anything off a list), `recordProblem`, `clean`, `fromLegacy` and `toLegacy` (the five colours; all 8,192 old looks come back whole), `withLegacy`, `withBase`,
  `diceRecord`, `fromBlob` and `toBlob` (the room's blob), the lists, `defaultLook`, `isLook`, `lookProblem`, `assertLook`, `LOOK_PARTS`.
- **`@nano133/nanoterra/ticket`**: `readTicket`, `verifyTicket`, `fetchKeys`, `ticketFromHash`, `hashWithoutTicket`, as in `@nano133/ticket` 0.1.0, and the
  ticket's **`record`** when it carries one (read with care; absent for a ticket from before it, and then the answer reads exactly as it did). The same pinned
  ticket is checked byte for byte here and in nano133.com's own test.
- **`@nano133/nanoterra/looks`**: `@nano133/looks` 0.1.0 as it was (`checkLooks`, `lookProblems`, `removalProblems`, `diffLooks`, `looksJson`, `slugId`,
  `PRICE_LADDER`, `rungOf`, `priceText`, `usdText`, `wholeCents`, `HATS`).
- **`@nano133/nanoterra`**: the types `Look` and `LookRecord`, and nothing that runs. Importing the record, the ticket, the looks or this path loads no Three.js
  (a test reads the built files and proves it). `three` is an optional peer dependency (`>=0.174.0`).
- Body only. The island's 14 worn items are not in this package: the builder takes them through the `WornAdapter` interface, and a later version (0.2.0) adds
  the item art. A player's item ids are in the sign-in answer.
