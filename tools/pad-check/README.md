# Pad check

Try a game controller with the Nanoterra kit: **https://nano133-com.github.io/kit/pad-check/**

One page with the kit's controller support (`listenPad` and the kit's sheets) as a game uses it: a square that walks, looks and jumps, the kit's
Options, Looks (the shop), emote wheel, Friends and sign-in, and a Paused card of the page's own. "The pad now" shows what the browser gives and what
the game reads. "What to try" is a list to tick. To add a controller to a game, read
[A game controller](../../packages/nanoterra/README.md#a-game-controller-nano133nanoterrainput-since-0290) and
[SPEC step 20](../../packages/nanoterra/ai/SPEC.md#20-a-game-controller-any-game-that-a-player-can-play-with-a-pad-since-0290).

The page on GitHub Pages runs the newest `@nano133/nanoterra` and `@nano133/signin` on npm. Each release of either publishes it again.

## What it does not do

- **No passkey**, on any address. The import map gives the sign-in `no-passkey.js` for `@nano133/signin/passkey`: its `makePasskey`, `firstUse` and
  `openPasskey` refuse at once, before `navigator.credentials`. As a second wall (`passkey-wall.js`, up before any kit code runs),
  `navigator.credentials.create` and `.get` refuse too. The passkey keys stay, so the pad can move through them, and they say "No passkey here".
- **No payment.** Looks runs the kit's shop handler in the page, on a memory store, in TEST MODE with no payee: the pay sheet says "TEST MODE: DO NOT
  PAY", with no address and no QR code.
- **No network beyond its own origin.** Its Content-Security-Policy allows only `'self'`. There is no server: the sign-in's requests get "This page
  has no sign-in server", and Friends runs the kit's handler in the page ("own" mode, a memory store). The Nanoterra friends window is not here.
- It keeps only the ticks of "What to try", its options and the emote wheel, in the browser's local storage.

## Run it on your computer

```sh
npm ci
npm run build
node tools/pad-check/build.mjs --from local
node tools/pad-check/serve.mjs
```

Open http://127.0.0.1:8934/. After a change in a package, run `npm run build` and `node tools/pad-check/build.mjs --from local` again, and reload.
`PORT=8935` picks another port. With no `--from`, `build.mjs` takes the newest packages on npm, as GitHub Pages does;
`--nanoterra 0.29.0 --signin 0.5.2` takes other versions.

The server listens on 127.0.0.1 only. It answers only the Host `127.0.0.1:<port>` or `localhost:<port>` (any other gets 421), and only GET and HEAD
of the site's files.

### On a tablet or a phone

A browser gives a page the controller only on a secure address, and `127.0.0.1` is one only on this computer. A tunnel gives an https address, for
as long as it runs. A Cloudflare quick tunnel, for example:

```sh
cloudflared tunnel --url http://127.0.0.1:8934 --http-host-header 127.0.0.1:8934
```

Open the `https://<name>.trycloudflare.com` address that it prints. `--http-host-header` is needed: without it the server sees the tunnel's name as
the Host and answers 421. Anyone with the address can open the page while the tunnel runs: stop it (Ctrl-C) when you are done.

## What build.mjs writes

| In the site (default `tools/pad-check/_site`, or `--out <folder>`) | What |
|---|---|
| `index.html` | sends the visitor to `./pad-check/` |
| `pad-check/index.html` | this folder's page, with its Content-Security-Policy in a meta tag (with the import map's hash) |
| `pad-check/pad-check.js`, `no-passkey.js`, `passkey-wall.js`, `no-purse.js` | this folder's scripts |
| `pad-check/info.json` | the two versions, and `npm` or `local` |
| `pad-check/kit/dist/` | `@nano133/nanoterra`'s `dist` (`.js` only) |
| `pad-check/kit/src/` | its stylesheets and pictures (`.css` and `.webp` only) |
| `pad-check/signin/dist/` | `@nano133/signin`'s `dist` (`.js` only) |

The page loads them as plain ES modules, with no bundler. From npm, `build.mjs` packs both packages (npm checks their integrity) and stops when the
sign-in's version is not in nanoterra's peer range. It also stops when a module that the page loads imports a file that is not in the site, a package
that is not in the import map, or a name that the file does not export (of a kit module's `import("...")` it checks only the file): a release that
breaks the page fails the build, and the page that is live stays. And it stops when a file other than the sign-in's passkey code, `no-passkey.js` and
`passkey-wall.js` names `navigator.credentials`, when a module other than `no-passkey.js` imports that code, or when the walls do not come first. A
build that stops leaves the last one in place: the new site replaces it only after these checks.

## GitHub Pages

`.github/workflows/pad-check.yml` builds the site from npm and deploys it to GitHub Pages:

- after the Release workflow publishes a `nanoterra-v*` or `signin-v*` tag: it waits up to 10 minutes for npm to show that version, and builds that
  version with the newest of the other package;
- after a push to `main` that changes this folder or the workflow;
- by hand: Actions, "Pad check", "Run workflow".

The repository's Pages source is "GitHub Actions" (Settings, Pages).
