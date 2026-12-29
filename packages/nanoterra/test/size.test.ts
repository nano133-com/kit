// How big each path is, minified and gzipped, without Three.js (esbuild comes with tsx). The numbers are printed so that a change of size is seen in the test
// output, and each path has a ceiling a little over today's size: a size that grows by accident fails here. The paths that load no Three.js must not name it in their bundle.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist/");
const esbuild = await import("esbuild").catch(() => null);
const ready = !!esbuild && existsSync(join(dist, "index.js"));

// The connect's ceilings (0.17.0): measured 10,959 B, 10,953 B and 11,402 B here (10,113, 10,158 and 10,492 before the security review's fixes: the
// secret's floor, the setup page, the Node body's time bound). Server code: a game's page loads none of it. The core holds the record's closed lists
// (about 4.4 kB) and the address check; the Worker's adapter adds the D1 counter (shop/adapters/d1-limit.ts) and nothing of the shop.
// 0.41.0: "Connect my game" (connect/game.ts: the route, and on a Worker the pair's row and the pending sign-ins written down) brought them to 11,986 B
// and 12,478 B here.
// 0.43.0: controller auto-focus, navigation and iPad Chrome focus recovery on the connect screens (connect/pad.ts, hash-pinned in CONNECT_CSP)
// brought them to 13,647 B, 14,185 B and 13,438 B here.
const CONNECT_CEILING = 13_900;
const CONNECT_WORKER_CEILING = 14_450;
const CONNECT_NODE_CEILING = 13_700;

/** The path, the files it bundles, the ceiling in bytes (gzip) and whether it may import Three.js. */
const PATHS: [string, string[], number, boolean][] = [
  ["@nano133/nanoterra", ["index.js"], 200, false],
  ["@nano133/nanoterra/character/record", ["character/pure.js"], 6_500, false],
  ["@nano133/nanoterra/ticket", ["ticket/index.js"], 7_000, false],
  // Since 0.15.0 the looks path holds the plays too (checkPlays, plays.json).
  ["@nano133/nanoterra/looks", ["looks/index.js"], 4_100, false],
  ["@nano133/nanoterra/character", ["character/index.js"], 28_000, true],
  ["@nano133/nanoterra/emotes", ["emotes/index.js"], 2_500, false],
  // The wheel: 6.8 kB since layerIn (the wheel in document.body, with the theme copied), the options' "Less motion" and the places that fit the longest name.
  // 0.15.1: 7.1 kB here and 7.2 kB on CI (its gzip gives about 100 B more), the options' keyLabel for the key cap (the Keys settings' words), the tiles'
  // measured edges and layerClass.
  // 0.29.0 (2026-12-16): 7,922 B here (+673 B): the open wheel is a sheet for the pad (the list of open sheets, input/sheets.js, with its heal; a game
  // with Options or the shop pays for it once). No poll: the wheel never reads the pad. The review's fixes gave the heal its wait for a root that has
  // not shown yet and a warning for each cause (+109 B; 7,724 B before), then the root's check at the open and the 1 s warning's words (+14 B), then
  // the wheel back on top of the list after the game's onOpen (+43 B), then the wait that counts only while the page shows (+32 B).
  // 0.30.0 (2026-12-18): 8,901 B here (+979 B): a pad's hints (input/glyph.js: the pictures of the 16 buttons by their place, `padHint`, and the
  // buttons' names and letters of input/buttons.js). The wheel shows "Back" in the corner and, with `padHint`, the button on its key. A game with
  // Options or the shop pays for it once.
  // 0.40.0: 9,173 B here (+175 B): the wheel's words and Nanoterra's emotes' names in a game's language (emotes/panel/words.ts).
  // 0.40.1: 9,575 B here (+402 B): the middle disc and the Edit list are measured, so that long words fit.
  ["@nano133/nanoterra/emotes/wheel", ["emotes/panel/index.js"], 9_750, false],
  ["@nano133/nanoterra/emotes/player", ["emotes/player.js"], 3_500, true],
  // Since 0.15.0 the shop sells plays too (checkPlays, the credits, the plays' routes; the Worker's D1 store with the plays' statements), with the creator's
  // Legal card (the age step, a life or a continue, the refund words, the owner's confirmation).
  // Since 0.15.0 both hold the plays' security fixes (the schema read, each credit's own end, forget's mark, the open orders in the cap, the hashed limit
  // keys) and findUnmatched (the admin's "Unmatched payments": one history read, about 0.85 kB).
  // 0.31.0: 13,065 B here (+ about 250 B): one order for several looks (the route's checks and sum, the grant of each look, the conformance case).
  // 0.33.0: 14,783 B here (+1,718 B): the payment scan reads on in pages (the waiting payments and the history), asks a second node, and names a look
  // paid twice; the handler's `touch`, the pay view of an order whose look the player owns, and the reports of what needs the creator.
  ["@nano133/nanoterra/shop", ["shop/index.js"], 14_950, false],
  // 0.21.0: 14,497 B here (+28 B): findUnmatched gives the address's own sends too, for the admin's automatic mark of a payment sent back (decision D2).
  // 0.31.0: 14,732 B here: one order for several looks, as the shop's path above.
  // 0.33.0: 16,365 B here (+1,633 B): the scan and the handler, as the shop's path above.
  ["@nano133/nanoterra/shop/worker", ["shop/worker.js"], 16_550, false],
  // Since 0.15.0 the panel sells plays too (buyPlay, the "18 or older" step, the Play key, ready()).
  // 0.16.0: 13.1 kB, the pay sheet of design A (the item's picture, the main way by the device, the success that stays, the offer step, the trust line,
  // the ended order without its ways to pay); the design note estimated about +1.4 kB.
  // 0.17.1: 13.6 kB (13,550 B here), the QR code's versions 11 to 40 and level L (a wallet's sign-in link; +0.32 kB: the tables are four strings of 40 characters).
  // 0.18.0: 14.3 kB (14,348 B here, +0.80 kB): the try-on's hook (the layout that keeps the stage while the list is drawn again, the Try on keys of the
  // rows, Escape and Up close's switch, three words, the sheet's check for /shop/tryon.css). The try-on's sheet part (./tryon.js) and the viewer are chunks
  // of their own (below, and the next row); the try-on's CSS is a file of its own (CSS, below).
  // 0.29.0 (2026-12-16): 15,139 B here (+711 B): the open sheet is a sheet for the pad (the list of open sheets, input/sheets.js, with its heal). No poll.
  // The review's fixes gave the heal its wait for a root that has not shown yet and a warning for each cause (+104 B; 14,933 B before), then the root's
  // check at the open and the 1 s warning's words (+21 B), then the sheet back on top of the list after the game's onOpen (+42 B), then the wait
  // that counts only while the page shows (+39 B).
  // 0.30.0 (2026-12-18): 16,056 B here (+917 B): a pad's hints (input/glyph.js and the buttons' names of input/buttons.js), for the sheet's "Back" line.
  // 0.31.0: 16,217 B here: `buyMany` and its three words.
  // 0.33.0: 16,497 B here (+280 B): the pay sheet's state for a look that the player owns already, and its words.
  // 0.36.0 (2026-12-25): 17,068 B here: the pay sheet comes back after a new page (shop/panel/pending.js and the restore).
  // 0.40.0: 18,140 B here (+727 B): the trust line and the test stamp in five more languages (shop/panel/money.ts) and the kit's sentence for a call with
  // no answer.
  ["@nano133/nanoterra/shop/panel", ["shop/panel/index.js"], 18_300, false],
  // 0.18.0: the try-on stage (Three.js, an optional peer): loaded by the game's `tryOn` when the sheet opens. The kit's character is a chunk of its own (below).
  // 7.0 kB here (6,977 B): the renderer, the pointer, the wheel, the keys and the framing (inspect.ts); since the fixes of 2026-11-16 (+0.57 kB) the keys'
  // fit in the stage, a look that does not dress, the game's faults said once in the console, and the stylesheet's check.
  ["@nano133/nanoterra/shop/viewer", ["shop/viewer/index.js"], 7_300, true],
  // The admin's sign-in: the server part without @nano133/signin (an optional peer, outside the bundle), the stores, and the panel with its QR code.
  // Since 0.12.0 each holds the owner's passkeys too (the routes, the link's store methods, the Passkey tile and the Owner passkeys card; the passkey code itself stays outside).
  // 0.27.0: the owner's sign-in from Nanoterra (8,506 B here, +1.3 kB; server code).
  ["@nano133/nanoterra/admin-signin", ["admin-signin/index.js"], 8_700, false],
  ["@nano133/nanoterra/admin-signin/d1", ["admin-signin/adapters/d1.js"], 1_950, false],
  ["@nano133/nanoterra/admin-signin/firestore", ["admin-signin/adapters/firestore.js"], 2_300, false],
  // 0.17.1: the QR code's versions 11 to 40, so Nautilus's admin link (about 540 to 740 bytes) is a code too (9,793 B here, +0.33 kB).
  // 0.26.0: the key that swaps a wallet's key and its QR code, and the checks that go on after Back (10,040 B here, +0.17 kB).
  // 0.27.0: "Continue with Nanoterra", its words, and the passkeys card's line on a preview address (10,592 B here, +0.55 kB).
  ["@nano133/nanoterra/admin-signin/panel", ["admin-signin/panel/index.js"], 10_800, false],
  // Since 0.17.0 the connect (Sign in from Nanoterra): server code only (no byte of it reaches a page); the core holds the record's lists and the address
  // check, the Worker's adapter the D1 store too.
  ["@nano133/nanoterra/connect", ["connect/index.js"], CONNECT_CEILING, false],
  ["@nano133/nanoterra/connect/worker", ["connect/worker.js"], CONNECT_WORKER_CEILING, false],
  ["@nano133/nanoterra/connect/node", ["connect/node.js"], CONNECT_NODE_CEILING, false],
  // Since 0.19.0 the maintenance part (the gate, the Back soon page, the signed teller): server code, imports only the list of Nanoterra's sites (since 0.20.0; 1,973 B here).
  ["@nano133/nanoterra/maintenance", ["maintenance/index.js"], 2_100, false],
  // The clock (one Worker with one cron trigger that starts every game's timed work): the whole clock Worker, server code that imports nothing
  // (988 B here, 1,664 B minified).
  ["@nano133/nanoterra/clock", ["clock/index.js"], 1_100, false],
  // The Unreal bridge (the page's half of the bridge to an Unreal Engine web game): the lines both ways and the pointer, with no Three.js and no other
  // file of the package (896 B here, 1,654 B minified). A game with its own character loads this and nothing of the body.
  ["@nano133/nanoterra/engine", ["engine/index.js"], 1_000, false],
  // The Unreal body: the kit's character built in the page, with its bytes and its pose for the engine (21,992 B here, 61,632 B minified). The
  // character's builder is nearly all of it, shared with /character in a page that has both; the bytes, the pose and startBody are 2.5 kB of it
  // (2,493 B with the character's files kept outside). A game loads it with import(), after the game is on the page.
  ["@nano133/nanoterra/engine/body", ["engine/body.js"], 22_600, true],
];
/** The emote clips: their own chunk, loaded on the first emote (never in a path's bundle above: "./clips.js" stays outside). */
/** The name, the file, the ceiling (gzip), whether it has a default export, and the files it shares with the path that loads it (a bundler keeps those in that path's chunk). */
const LAZY: [string, string, number, boolean, string[]?][] = [
  ["the emote clips (loaded on the first emote)", "emotes/clips.js", 21_000, true],
  // 0.18.0: the sheet's try-on part (what is tried on, the stage's box, Up close, the tray), loaded by mountShop only when the game gives `tryOn`.
  ["the sheet's try-on part (loaded with tryOn)", "shop/panel/tryon.js", 3_000, false, ["./pay.js", "./words.js", "../../admin/panel/dom.js", "../../looks/look.js"]],
  // 0.18.0: the kit's character as a try-on body (the viewer with no `body`): the character's builder (shared with /character in a game that has it) and the hats.
  ["the viewer's kit character (loaded with no body)", "shop/viewer/kit.js", 24_500, false, ["../../looks/look.js"]],
];

/** The kit's stylesheets, minified as a game's build ships them: the path, the file and the ceiling in bytes (gzip). 0.18.0: the try-on stage's rules are a
 *  file of their own, so a game without `tryOn` loads the same /shop/style.css as on 0.17.1 (4,654 B here). */
const CSS: [string, string, number][] = [
  // 0.29.0 (2026-12-16): 4,678 B here (+24 B): the focus ring while the pad is the last input (data-n133-input="pad").
  // 0.30.0 (2026-12-18): 4,777 B here (+99 B): a pad's hint and the sheet's "Back" line, only while the pad is the last input.
  ["@nano133/nanoterra/shop/style.css", "src/shop/panel/style.css", 4_900],
  // only a game with `tryOn` loads it (1,514 B here; 0.29.0, 2026-12-16: 1,544 B, the focus ring while the pad is the last input)
  ["@nano133/nanoterra/shop/tryon.css", "src/shop/panel/tryon.css", 1_650],
  // 0.21.0: the admin's new sheet (scripts/admin-css.mjs): Nanoterra's block key, the ten themes and the owner's, and every tab. The base was 10,367 B
  // here; the six tabs' own rules (the look sheet and the Draft bar, the theme editor and the main key row, the gate, the setup steps, the sort rows of
  // decision D5) and the root's safe-area padding brought it to 11,493 B (65,572 B minified); 0.21.1 took away the plain face of the direction key (11,474 B, 65,403 B). Only the admin's
  // page loads it. The ceiling has room for a fix and for CI's gzip, not for another theme.
  ["@nano133/nanoterra/admin/style.css", "src/admin/panel/style.css", 11_700],
  // 0.21.0: the block key for a game's own page: the tokens and Nanoterra's key (1,845 B here). A page that loads it pays this, and the Inter font file.
  ["@nano133/nanoterra/keys.css", "src/keys/keys.css", 1_950],
];

async function bundle(files: string[], whole = true, withDefault = false, shared: string[] = []) {
  const contents = files.map((f) => `export * from ${JSON.stringify(dist + f)};${withDefault ? ` export { default } from ${JSON.stringify(dist + f)};` : ""}`).join("\n");
  const r = await esbuild!.build({ stdin: { contents, resolveDir: dist }, bundle: true, minify: true, format: "esm", external: ["three", "./clips.js", "./tryon.js", "./kit.js", "@nano133/signin", ...shared], write: false, treeShaking: !whole, logLevel: "silent" });
  return r.outputFiles[0].text;
}

test("each path's size is under its ceiling, and the paths with no Three.js do not name it", { skip: !ready && "run npm run build first (and have esbuild)" }, async () => {
  const rows: string[] = [];
  for (const [path, files, ceiling, three] of PATHS) {
    const text = await bundle(files);
    const gz = gzipSync(text, { level: 9 }).length;
    rows.push(`${path.padEnd(40)} ${String(text.length).padStart(7)} B minified ${String(gz).padStart(6)} B gzip`);
    assert.ok(gz <= ceiling, `${path} is ${gz} B gzipped, over its ceiling of ${ceiling} B`);
    if (!three) assert.doesNotMatch(text, /["']three["']/, `${path} names three`);
    else assert.match(text, /["']three["']/, `${path} is the one that draws`);
  }
  const all = gzipSync(await bundle(PATHS.slice(0, 5).flatMap(([, f]) => f)), { level: 9 }).length;
  rows.push(`${"all five paths".padEnd(40)} ${String(all).padStart(7)} B gzip (the shared record counted once)`);
  for (const [name, file, ceiling, withDefault, shared] of LAZY) {
    const text = await bundle([file], true, withDefault, shared);
    const gz = gzipSync(text, { level: 9 }).length;
    rows.push(`${name.padEnd(40)} ${String(text.length).padStart(7)} B minified ${String(gz).padStart(6)} B gzip`);
    assert.ok(gz <= ceiling, `${name} is ${gz} B gzipped, over its ceiling of ${ceiling} B`);
  }
  for (const [path, file, ceiling] of CSS) {
    const text = (await esbuild!.transform(readFileSync(join(root, file), "utf8"), { loader: "css", minify: true })).code;
    const gz = gzipSync(text, { level: 9 }).length;
    rows.push(`${path.padEnd(40)} ${String(text.length).padStart(7)} B minified ${String(gz).padStart(6)} B gzip`);
    assert.ok(gz <= ceiling, `${path} is ${gz} B gzipped, over its ceiling of ${ceiling} B`);
  }
  console.log(`\n${rows.join("\n")}`);
});
