// What the package is made of: the exports map, what each path imports, and the proof that the paths that must not load Three.js do not.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { HEIGHT, RADIUS } from "../src/character/index.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(root, p), "utf8");
const hasDist = existsSync(join(root, "dist/index.js"));

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") ? [p] : [];
  });
}
const sources = walk(join(root, "src"));

/** Every module that a source file imports or exports from, or loads with import() or require(). */
function specifiers(text: string): string[] {
  const out: string[] = [];
  // The words between "import"/"export" and "from" never hold a quote: so a word "from" inside a string ("Start from") is not read as an import.
  for (const m of text.matchAll(/(?:^|\n)\s*(?:import|export)\b[^;"'`]*?\bfrom\s*["']([^"']+)["']/g)) out.push(m[1]);
  for (const m of text.matchAll(/(?:^|\n)\s*import\s*["']([^"']+)["']/g)) out.push(m[1]);
  for (const m of text.matchAll(/\b(?:import|require)\(\s*["']([^"']+)["']\s*\)/g)) out.push(m[1]);
  return out;
}

/** The files an entry reaches by relative imports, and the packages it names. */
function graph(entry: string) {
  const files = new Set<string>();
  const packages = new Set<string>();
  const visit = (file: string) => {
    if (files.has(file)) return;
    files.add(file);
    for (const spec of specifiers(readFileSync(file, "utf8"))) {
      if (spec.startsWith(".")) visit(resolve(dirname(file), spec.replace(/\.js$/, ".ts")));
      else packages.add(spec);
    }
  };
  visit(join(root, entry));
  return { files: [...files].map((f) => relative(join(root, "src"), f)), packages: [...packages] };
}

/** The files of the pure record part: they may be reached by the paths that load no Three.js. */
const PURE = /^character\/(look|lists|record|edit|color|pure)\.ts$/;

/** The one other package a source file may name: the sign-in's signature checks (an optional peer), from the player sign-in's files and the admin sign-in's server files only. */
const SIGNIN = /^@nano133\/signin(\/(passkey|purse))?$/;

test("every source file imports only Three.js, @nano133/signin (the player sign-in's files and the admin sign-in's server files only) or a file of the package, with its .js name", () => {
  assert.ok(sources.length >= 40);
  for (const file of sources) {
    for (const spec of specifiers(readFileSync(file, "utf8"))) {
      if (spec === "three") continue;
      if (SIGNIN.test(spec)) {
        const rel = relative(join(root, "src"), file);
        // The admin sign-in's panel may name the passkey code and the purse (the owner's passkeys, since 0.12.0): a type, or a dynamic import() only (checked below).
        const adminPanel = rel.startsWith("admin-signin/panel/") && spec !== "@nano133/signin";
        assert.ok(rel.startsWith("player-signin/") || adminPanel || (rel.startsWith("admin-signin/") && !rel.startsWith("admin-signin/panel/") && spec === "@nano133/signin"), `${relative(root, file)} names ${spec}: only the player sign-in, the admin sign-in's server part and its panel's passkeys may`);
        continue;
      }
      assert.match(spec, /^\.{1,2}\/.*\.js$/, `${relative(root, file)} imports ${spec}`);
      assert.ok(existsSync(resolve(dirname(file), spec.replace(/\.js$/, ".ts"))), `${relative(root, file)}: ${spec} is not a file of the package`);
    }
  }
});

test("the character's code and the admin's, the friends', the player sign-in's, the shop's, the connect's, the maintenance's and the clock's server code run in Node and in Workers: no window, no document, no storage, no clock of the page", () => {
  for (const file of sources.filter((f) => f.includes("/src/connect/") || f.includes("/src/maintenance/") || f.includes("/src/clock/") || f.includes("/src/character/") || (f.includes("/src/admin/") && !f.includes("/src/admin/panel/")) || (f.includes("/src/friends/") && !f.includes("/src/friends/panel/")) || (f.includes("/src/player-signin/") && !f.includes("/src/player-signin/panel/")) || (f.includes("/src/admin-signin/") && !f.includes("/src/admin-signin/panel/")) || (f.includes("/src/shop/") && !f.includes("/src/shop/panel/") && !f.includes("/src/shop/viewer/")))) {
    const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.doesNotMatch(code, /\b(?:window|document|localStorage|performance)\b/, `${relative(root, file)} reads a browser global`);
  }
});

test("the paths that must not load Three.js import no package at all (the record, the ticket, the looks, the small part)", () => {
  const record = graph("src/character/pure.ts");
  assert.deepEqual(record.packages, []);
  for (const entry of ["src/index.ts", "src/character/pure.ts", "src/ticket/index.ts", "src/looks/index.ts", "src/model/index.ts", "src/input/index.ts", "src/admin/index.ts", "src/admin/conformance.ts", "src/admin/adapters/d1.ts", "src/admin/adapters/firestore.ts", "src/maintenance/index.ts", "src/clock/index.ts", "src/engine/index.ts"]) {
    const g = graph(entry);
    assert.deepEqual(g.packages, [], `${entry} names ${g.packages.join(", ")}`);
    const drawing = g.files.filter((f) => !PURE.test(f) && f.startsWith("character/"));
    assert.deepEqual(drawing, [], `${entry} reaches the builder: ${drawing.join(", ")}`);
  }
  // The ticket reads the character's record, so the record is in its graph; the looks do not touch the character.
  assert.ok(graph("src/ticket/index.ts").files.includes("character/record.ts"));
  assert.ok(!graph("src/looks/index.ts").files.some((f) => f.startsWith("character/")));
  // The model check is pure: it reads bytes, with no Three.js and no other part of the package.
  assert.ok(graph("src/model/index.ts").files.every((f) => f.startsWith("model/")));
  // The maintenance part imports only the list of Nanoterra's sites, which imports nothing (the admin's server part names the maintenance's types).
  assert.deepEqual(graph("src/maintenance/index.ts").files, ["maintenance/index.ts", "sites.ts"]);
  assert.deepEqual(graph("src/sites.ts").files, ["sites.ts"]);
  // The clock imports nothing at all, and no other part of the package reaches it. It never names "cloudflare:workers" in code: that module exists only
  // inside Cloudflare, and Node cannot load it from a dependency. So the game's `Clock` entry (the class that extends WorkerEntrypoint) stays in the game.
  assert.deepEqual(graph("src/clock/index.ts").files, ["clock/index.ts"]);
  for (const file of sources.filter((f) => !f.includes("/src/clock/"))) assert.ok(!specifiers(readFileSync(file, "utf8")).some((spec) => /(^|\/)clock\/index\.js$/.test(spec)), `${relative(root, file)} reaches the clock`);
  for (const file of sources) {
    const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.doesNotMatch(code, /cloudflare:/, `${relative(root, file)} names a module that exists only inside Cloudflare`);
  }
  // The Unreal bridge (/engine) is one file. Its one import is a TYPE of the looks, so it loads no other code and no Three.js: a game with its own
  // character pays for the bridge only. The body (/engine/body) is the part that draws: it names Three.js and nothing else, as the character does, and
  // its bytes file names Three.js for its types only. No other part of the package reaches either.
  assert.deepEqual(specifiers(read("src/engine/index.ts")), ["../looks/look.js"]);
  assert.match(read("src/engine/index.ts"), /(?:^|\n)import type \{ Change \} from "\.\.\/looks\/look\.js";/);
  assert.ok(!graph("src/engine/index.ts").files.some((f) => f === "engine/body.ts" || f === "engine/bytes.ts"), "the bridge reaches the body");
  assert.deepEqual(graph("src/engine/body.ts").packages, ["three"]);
  assert.ok(graph("src/engine/body.ts").files.includes("character/create.ts"), "the body is the kit's own character");
  assert.deepEqual(specifiers(read("src/engine/bytes.ts")), ["three"]);
  assert.match(read("src/engine/bytes.ts"), /(?:^|\n)import type \* as THREE from "three";/);
  for (const file of sources.filter((f) => !f.includes("/src/engine/"))) assert.ok(!specifiers(readFileSync(file, "utf8")).some((spec) => /(^|\/)engine\//.test(spec)), `${relative(root, file)} reaches the Unreal path`);
  // The bridge reads the page only inside a call: the file loads in Node (the probe below), and the package says "sideEffects": false.
  assert.doesNotMatch(read("src/engine/index.ts").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1"), /(?:^|\n)(?:window|document)\b/, "the bridge touches the page when it loads");
  // The admin has no Three.js, no character and no looks code in its server part.
  assert.ok(!graph("src/admin/index.ts").files.some((f) => f.startsWith("character/")));
  // The server part never reaches the panel (which uses the DOM), and the panel imports no package and no drawing code.
  assert.ok(!graph("src/admin/index.ts").files.some((f) => f.startsWith("admin/panel/")));
  assert.ok(!graph("src/admin/conformance.ts").files.some((f) => f.startsWith("admin/panel/")));
  const panel = graph("src/admin/panel/index.ts");
  assert.deepEqual(panel.packages, []);
  assert.ok(!panel.files.some((f) => f.startsWith("character/")));
  // The friends: no package at all, the server part never reaches a panel, and the friends' panel reaches no drawing code.
  for (const entry of ["src/friends/index.ts", "src/friends/conformance.ts", "src/friends/adapters/d1.ts", "src/friends/adapters/firestore.ts", "src/friends/panel/index.ts"]) assert.deepEqual(graph(entry).packages, [], entry);
  for (const entry of ["src/friends/index.ts", "src/friends/conformance.ts", "src/friends/adapters/d1.ts", "src/friends/adapters/firestore.ts"]) assert.ok(!graph(entry).files.some((f) => f.includes("/panel/")), `${entry} reaches a panel`);
  assert.ok(!graph("src/friends/panel/index.ts").files.some((f) => f.startsWith("character/") || f.startsWith("looks/")));
  // The options: no package at all, no drawing code; the store's own files (core, common) reach no panel and name no document or window.
  for (const entry of ["src/options/index.ts", "src/options/panel/index.ts"]) {
    assert.deepEqual(graph(entry).packages, [], entry);
    assert.ok(!graph(entry).files.some((f) => f.startsWith("character/") || f.startsWith("looks/") || f.startsWith("friends/")), `${entry} reaches drawing or friends code`);
  }
  for (const entry of ["src/options/core.ts", "src/options/common.ts"]) {
    assert.ok(!graph(entry).files.some((f) => f.includes("/panel/")), `${entry} reaches a panel`);
    const code = read(entry).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.doesNotMatch(code, /\b(?:window|document)\b/, `${entry} reads the DOM`);
  }
  // The emotes: the core and the wheel import no package and reach no drawing code; the player names Three.js only. The clip data is reached only by a
  // dynamic import(), so a bundler puts it in a chunk of its own.
  for (const entry of ["src/emotes/index.ts", "src/emotes/panel/index.ts"]) {
    const g = graph(entry);
    assert.deepEqual(g.packages, [], entry);
    assert.ok(!g.files.some((f) => f.startsWith("character/") || f === "emotes/clips.ts" || f === "emotes/clip.ts" || f === "emotes/player.ts"), `${entry}: ${g.files.join(", ")}`);
  }
  assert.ok(!graph("src/emotes/index.ts").files.some((f) => f.includes("/panel/")), "the core reaches no panel");
  assert.deepEqual(graph("src/emotes/player.ts").packages, ["three"]);
  for (const file of sources) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /(?:^|\n)\s*(?:import|export)\s+(?!type\b)[^;]*?from\s*["']\.\/clips\.js["']/, `${relative(root, file)} imports the clips statically`);
  }
  assert.match(read("src/emotes/clip.ts"), /import\("\.\/clips\.js"\)/);
  // The player sign-in: its stores, adapters and conformance name no package at all (they run with no @nano133/signin installed); the handler and the
  // sheet name only @nano133/signin; no part of it reaches drawing, looks or friends code, and the server part reaches no panel.
  for (const entry of ["src/player-signin/types.ts", "src/player-signin/memory.ts", "src/player-signin/conformance.ts", "src/player-signin/adapters/d1.ts", "src/player-signin/adapters/firestore.ts"]) assert.deepEqual(graph(entry).packages, [], entry);
  for (const entry of ["src/player-signin/index.ts", "src/player-signin/panel/index.ts"]) {
    const g = graph(entry);
    assert.ok(g.packages.length > 0 && g.packages.every((p) => SIGNIN.test(p)), `${entry} names ${g.packages.join(", ")}`);
    assert.ok(!g.files.some((f) => f.startsWith("character/") || f.startsWith("looks/") || f.startsWith("friends/") || f.startsWith("options/") || f.startsWith("emotes/")), `${entry}: ${g.files.join(", ")}`);
  }
  assert.ok(!graph("src/player-signin/index.ts").files.some((f) => f.includes("/panel/")), "the server part reaches no panel");
  // The sheet loads the purse's signing code (and its library) only when a passkey signs in: never with a static import.
  for (const file of sources.filter((f) => f.includes("/src/player-signin/panel/"))) assert.doesNotMatch(readFileSync(file, "utf8"), /(?:^|\n)\s*import\s+(?!type\b)[^;]*?from\s*["']@nano133\/signin\/purse["']/, `${relative(root, file)} imports the purse statically`);
  assert.match(read("src/player-signin/panel/view.ts"), /await import\("@nano133\/signin\/purse"\)/);
  // The admin's sign-in: its stores, adapters and conformance name no package (they run with no @nano133/signin installed); the server part names only
  // @nano133/signin and reaches no panel; the panel names no package (no passkey code, no purse) and reaches no server file that names one; no part of it
  // reaches drawing, looks, friends, options or emotes code.
  for (const entry of ["src/admin-signin/types.ts", "src/admin-signin/memory.ts", "src/admin-signin/conformance.ts", "src/admin-signin/adapters/d1.ts", "src/admin-signin/adapters/firestore.ts"]) assert.deepEqual(graph(entry).packages, [], entry);
  // The panel names only the passkey code and the purse (the owner's passkeys), and loads them only when a passkey is used: a type import, or import().
  assert.deepEqual(graph("src/admin-signin/panel/index.ts").packages.sort(), ["@nano133/signin/passkey", "@nano133/signin/purse"]);
  for (const file of sources.filter((f) => f.includes("/src/admin-signin/panel/"))) assert.doesNotMatch(readFileSync(file, "utf8"), /(?:^|\n)\s*import\s+(?!type\b)[^;]*?from\s*["']@nano133\/signin[^"']*["']/, `${relative(root, file)} imports passkey or purse code statically`);
  assert.match(read("src/admin-signin/panel/passkeys.ts"), /await import\("@nano133\/signin\/purse"\)/);
  assert.match(read("src/admin-signin/panel/passkeys.ts"), /await import\("@nano133\/signin\/passkey"\)/);
  assert.deepEqual(graph("src/admin-signin/index.ts").packages, ["@nano133/signin"]);
  for (const entry of ["src/admin-signin/index.ts", "src/admin-signin/conformance.ts", "src/admin-signin/adapters/d1.ts", "src/admin-signin/adapters/firestore.ts"]) assert.ok(!graph(entry).files.some((f) => f.includes("/panel/")), `${entry} reaches a panel`);
  for (const entry of ["src/admin-signin/index.ts", "src/admin-signin/panel/index.ts"]) {
    const g = graph(entry);
    assert.ok(!g.files.some((f) => f.startsWith("character/") || f.startsWith("looks/") || f.startsWith("friends/") || f.startsWith("options/") || f.startsWith("emotes/")), `${entry}: ${g.files.join(", ")}`);
  }
  assert.ok(!graph("src/admin-signin/panel/index.ts").files.some((f) => f === "admin-signin/handler.ts" || f.startsWith("player-signin/panel/") || f.startsWith("player-signin/handler")), "the panel reaches server or passkey code");
  // The admin's server part does not load the admin sign-in, and the admin sign-in loads no admin panel.
  assert.ok(!graph("src/admin/index.ts").files.some((f) => f.startsWith("admin-signin/")));
  // The shop: no package at all (no QR library, no crypto library: the checksum's BLAKE2b and the QR code are the package's own), the server part never
  // reaches a panel, and neither part reaches drawing code. The shop holds no key: no file of it signs, derives a key or sends a block.
  for (const entry of ["src/shop/index.ts", "src/shop/conformance.ts", "src/shop/adapters/d1.ts", "src/shop/adapters/firestore.ts", "src/shop/worker.ts", "src/shop/panel/index.ts"]) {
    const g = graph(entry);
    assert.deepEqual(g.packages, [], entry);
    assert.ok(!g.files.some((f) => f.startsWith("character/") || f.startsWith("friends/") || f.startsWith("emotes/")), `${entry}: ${g.files.join(", ")}`);
  }
  for (const entry of ["src/shop/index.ts", "src/shop/conformance.ts", "src/shop/adapters/d1.ts", "src/shop/adapters/firestore.ts", "src/shop/worker.ts"]) assert.ok(!graph(entry).files.some((f) => f.includes("/panel/")), `${entry} reaches a panel`);
  // The plays (src/looks/play.ts) are money code too: a play is sold through the shop; and so are the Legal card's rules (src/admin/legal.ts, and their
  // checks in legalRules.ts), which the shop reads at each play order, and the kept price (src/admin/rate.ts), which the shop's D1 store reads.
  // The admin's "Unmatched payments" card (src/admin/panel/unmatched.ts) and its read (src/shop/unmatched.ts) list money to send back by hand: they hold no key and send nothing either.
  const moneyFiles = ["/src/looks/play.ts", "/src/admin/legal.ts", "/src/admin/legalRules.ts", "/src/admin/rate.ts", "/src/admin/panel/unmatched.ts", "/src/shop/unmatched.ts"];
  for (const f of moneyFiles) assert.ok(sources.some((s) => s.endsWith(f)), `${f} is read`);
  for (const file of sources.filter((f) => f.includes("/src/shop/") || moneyFiles.some((m) => f.endsWith(m)))) {
    const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.doesNotMatch(code, /\b(?:seed|privateKey|private_key|signBlock|"process"|action: "send"|work_generate)\b/i, `${relative(root, file)} looks like key or send code`);
  }
  // The connect (Sign in from Nanoterra, since 0.17.0): no package at all (the address check and the record are the package's own), no drawing, looks,
  // friends, options, emotes or panel code; the core reaches the shop's address check only, and the D1 store and the Worker's adapter the shop's d1Limit.
  for (const entry of ["src/connect/index.ts", "src/connect/worker.ts", "src/connect/node.ts", "src/connect/adapters/d1.ts", "src/connect/adapters/firestore.ts", "src/connect/conformance.ts"]) {
    const g = graph(entry);
    assert.deepEqual(g.packages, [], entry);
    assert.ok(!g.files.some((f) => f.includes("/panel/") || (f.startsWith("character/") && !PURE.test(f)) || f.startsWith("looks/") || f.startsWith("friends/") || f.startsWith("options/") || f.startsWith("emotes/") || f.startsWith("admin") || f.startsWith("player-signin/")), `${entry}: ${g.files.join(", ")}`);
    assert.ok(g.files.filter((f) => f.startsWith("shop/")).every((f) => f === "shop/address.ts" || f === "shop/adapters/d1-limit.ts"), `${entry}: ${g.files.join(", ")}`);
  }
  for (const entry of ["src/connect/index.ts", "src/connect/node.ts", "src/connect/adapters/firestore.ts", "src/connect/conformance.ts"]) assert.ok(!graph(entry).files.includes("shop/adapters/d1-limit.ts"), `${entry} reaches the D1 code`);
  // The shop's D1 module still holds d1Limit (moved to d1-limit.ts in 0.17.0, exported from "/shop/d1" as before).
  assert.ok(graph("src/shop/adapters/d1.ts").files.includes("shop/adapters/d1-limit.ts"));
  // The secret never reaches a log line: the connect's files log only through its `log` (fixed messages), never with a value of a request.
  for (const file of sources.filter((f) => f.includes("/src/connect/") && !f.endsWith("conformance.ts"))) {
    const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.doesNotMatch(code, /console\.(?:log|info|error|debug)\(/, `${relative(root, file)} logs past its log hook`);
    for (const m of code.matchAll(/\blog\(([^;]*)\);/g)) assert.doesNotMatch(m[1], /secret|code\b|state|cookie|token|req\b/i, `${relative(root, file)} logs a value: ${m[1]}`);
  }
  // The try-on (since 0.18.0): the sheet reaches only the viewer's contract (types), never the viewer that draws; the viewer path names Three.js
  // and nothing else, and its pure numbers (inspect.ts) and the contract name no package. The viewer reaches no money code.
  const shopPanel = graph("src/shop/panel/index.ts");
  assert.ok(shopPanel.files.includes("shop/viewer/contract.ts"), "the sheet knows the contract");
  assert.ok(!shopPanel.files.some((f) => f.startsWith("shop/viewer/") && f !== "shop/viewer/contract.ts"), `the sheet reaches the viewer: ${shopPanel.files.join(", ")}`);
  const viewer = graph("src/shop/viewer/index.ts");
  assert.deepEqual(viewer.packages, ["three"]);
  // (it reaches the character's builder through the kit's character, a chunk of its own; and the price's text, admin/amount.ts, through the looks)
  assert.ok(!viewer.files.some((f) => (f.startsWith("shop/") && !f.startsWith("shop/viewer/")) || (f.startsWith("admin") && f !== "admin/amount.ts") || f.startsWith("player-signin/") || f.startsWith("connect/")), `the viewer reaches: ${viewer.files.join(", ")}`);
  for (const entry of ["src/shop/viewer/inspect.ts", "src/shop/viewer/contract.ts"]) assert.deepEqual(graph(entry).packages, [], entry);
  // The sheet's try-on part is a chunk of its own: mount.ts loads it with import() (a type import is fine), so a game with no `tryOn` never loads it.
  for (const file of sources.filter((f) => f.includes("/src/shop/panel/"))) assert.doesNotMatch(readFileSync(file, "utf8"), /(?:^|\n)\s*(?:import|export)\s+(?!type\b)[^;]*?from\s*["']\.\/tryon\.js["']/, `${relative(root, file)} imports the try-on statically`);
  assert.match(read("src/shop/panel/mount.ts"), /import\("\.\/tryon\.js"\)/);
  // ... and only there: one import() of the try-on chunk, inside tryOnPart (which returns at once with no `tryOn`)
  const mountCode = read("src/shop/panel/mount.ts");
  const loads = [...mountCode.matchAll(/import\("\.\/tryon\.js"\)/g)].map((m) => m.index ?? -1);
  const part = mountCode.indexOf("function tryOnPart(");
  assert.equal(loads.length, 1, "one import() of the try-on chunk");
  assert.ok(part > 0 && loads[0] > part && loads[0] < mountCode.indexOf("\n  }\n", part), "the try-on chunk loads only in tryOnPart");
  assert.match(mountCode.slice(part, loads[0]), /if \(!load \|\| tryOnFailed\) return Promise\.resolve\(null\);/);
  assert.deepEqual(graph("src/shop/panel/tryon.ts").packages, []);
  // The viewer loads the kit's character (./kit.ts, the character's builder) with import() only, for a viewer with no `body`.
  for (const file of sources.filter((f) => f.includes("/src/shop/viewer/"))) assert.doesNotMatch(readFileSync(file, "utf8"), /(?:^|\n)\s*(?:import|export)\s+(?!type\b)[^;]*?from\s*["']\.\/kit\.js["']/, `${relative(root, file)} imports the kit's character statically`);
  assert.match(read("src/shop/viewer/index.ts"), /import\("\.\/kit\.js"\)/);
  assert.ok(graph("src/shop/viewer/inspect.ts").files.every((f) => f === "shop/viewer/inspect.ts"), "the pure numbers import nothing");
  // The character's path draws: it names Three.js and nothing else.
  assert.deepEqual(graph("src/character/index.ts").packages, ["three"]);
});

test("package.json: no runtime dependency, three and @nano133/signin are optional peers, version 0.34.0, MIT", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.name, "@nano133/nanoterra");
  assert.equal(pkg.version, "0.34.0");
  assert.equal(pkg.dependencies, undefined, "packages have no runtime dependencies");
  assert.deepEqual(pkg.peerDependencies, { three: ">=0.174.0", "@nano133/signin": "^0.5.0" });
  assert.deepEqual(pkg.peerDependenciesMeta, { three: { optional: true }, "@nano133/signin": { optional: true } }, "a game that reads tickets alone needs no Three.js, and one with no player sign-in needs no @nano133/signin");
  assert.equal(pkg.license, "MIT");
  assert.equal(pkg.publishConfig.access, "public");
  assert.equal(pkg.sideEffects, false);
  assert.equal(pkg.type, "module");
  // examples (0.18.0): whole files the README names, type-checked by test/examples.test.ts
  assert.deepEqual(pkg.files.slice().sort(), ["AGENTS.md", "CHANGELOG.md", "LICENSE", "README.md", "ai", "dist", "examples", "src"], "files holds no test, no script and no secret");
  assert.match(read("README.md"), /^# @nano133\/nanoterra\n\nStage: Pre-alpha\. What this means: https:\/\/nano133\.com\/stages\n/);
  assert.match(read("CHANGELOG.md"), /^# Changelog\n\n(## Unreleased\n[\s\S]*?\n)?## 0\.34\.0 \(2026-12-24\)\n[\s\S]*?\n## 0\.33\.0 \(2026-12-23\)\n[\s\S]*?\n## 0\.32\.0 \(2026-12-23\)\n[\s\S]*?\n## 0\.31\.0 \(2026-12-18\)\n[\s\S]*?\n## 0\.30\.1 \(2026-12-18\)\n[\s\S]*?\n## 0\.30\.0 \(2026-12-18\)\n[\s\S]*?\n## 0\.29\.2 \(2026-12-17\)\n[\s\S]*?\n## 0\.29\.1 \(2026-12-17\)\n[\s\S]*?\n## 0\.29\.0 \(2026-12-17\)\n[\s\S]*?\n## 0\.28\.0 \(2026-12-16\)\n[\s\S]*?\n## 0\.27\.0 \(2026-12-16\)\n[\s\S]*?\n## 0\.26\.0 \(2026-12-16\)\n[\s\S]*?\n## 0\.25\.0 \(2026-12-15\)\n[\s\S]*?\n## 0\.24\.1 \(2026-12-15\)\n[\s\S]*?\n## 0\.24\.0 \(2026-12-15\)\n[\s\S]*?\n## 0\.23\.0 \(2026-12-14\)\n[\s\S]*?\n## 0\.22\.1 \(2026-12-14\)\n[\s\S]*?\n## 0\.22\.0 \(2026-12-13\)\n[\s\S]*?\n## 0\.21\.3 \(2026-12-13\)\n[\s\S]*?\n## 0\.21\.2 \(2026-12-12\)\n[\s\S]*?\n## 0\.21\.1 \(2026-12-12\)\n[\s\S]*?\n## 0\.21\.0 \(2026-12-12\)\n[\s\S]*?\n## 0\.20\.1 \(2026-12-10\)\n[\s\S]*?\n## 0\.20\.0 \(2026-12-10\)\n[\s\S]*?\n## 0\.19\.0 \(2026-11-17\)\n[\s\S]*?\n## 0\.18\.0 \(2026-11-16\)\n[\s\S]*?\n## 0\.17\.1 \(2026-11-15\)\n[\s\S]*?\n## 0\.17\.0 \(2026-11-15\)\n[\s\S]*?\n## 0\.16\.0 \(2026-11-14\)\n[\s\S]*?\n## 0\.15\.1 \(2026-11-04\)\n[\s\S]*?\n## 0\.15\.0 \(2026-11-04\)\n[\s\S]*?\n## 0\.14\.1 \(2026-11-03\)\n[\s\S]*?\n## 0\.14\.0 \(2026-11-02\)\n[\s\S]*?\n## 0\.13\.0 \(2026-11-01\)\n[\s\S]*?\n## 0\.12\.0 \(2026-11-01\)\n[\s\S]*?\n## 0\.11\.0 \(2026-11-01\)\n[\s\S]*?\n## 0\.10\.1 \(2026-11-01\)\n[\s\S]*?\n## 0\.10\.0 \(2026-11-01\)\n[\s\S]*?\n## 0\.9\.3 \(2026-11-01\)\n[\s\S]*?\n## 0\.9\.2 \(2026-11-01\)\n[\s\S]*?\n## 0\.9\.1 \(2026-11-01\)\n[\s\S]*?\n## 0\.9\.0 \(2026-11-01\)\n[\s\S]*?\n## 0\.8\.1 \(2026-11-01\)\n[\s\S]*?\n## 0\.8\.0 \(2026-11-01\)\n[\s\S]*?\n## 0\.7\.1 \(2026-10-31\)\n[\s\S]*?\n## 0\.7\.0 \(2026-10-30\)\n[\s\S]*?\n## 0\.6\.1 \(2026-10-30\)\n[\s\S]*?\n## 0\.6\.0 \(2026-10-30\)\n[\s\S]*?\n## 0\.5\.0 \(2026-10-30\)\n[\s\S]*?\n## 0\.4\.0 \(2026-10-30\)\n[\s\S]*?\n## 0\.3\.2 \(2026-10-29\)\n[\s\S]*?\n## 0\.3\.1 \(2026-10-29\)\n[\s\S]*?\n## 0\.3\.0 \(2026-10-28\)\n[\s\S]*?\n## 0\.2\.0 \(2026-10-27\)\n[\s\S]*?\n## 0\.1\.0\n/);
});

test("Nanoterra's sites are named in one file (src/sites.ts): no other code of the package holds an origin of them, but the suite's own copy and the launch page's link", () => {
  const named: string[] = [];
  for (const file of sources) {
    const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    for (const m of code.matchAll(/https?:\/\/(?:[\w-]+\.)*(?:nano133\.com|nanoterra\.party)[^"'`\s)]*/g)) named.push(`${relative(join(root, "src"), file)} ${m[0]}`);
  }
  assert.deepEqual(named.sort(), [
    "admin/switches.ts https://nanoterra.party/launch",
    "connect/conformance.ts https://nano133.com",
    "connect/conformance.ts https://nanoterra.party",
    "sites.ts https://nano133.com",
    "sites.ts https://nanoterra.party",
  ]);
});

test("the exports map: the small part, the character, its record, the ticket, the looks, the model check, the admin, the friends, the emotes, the player sign-in and the shop, each with types", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.deepEqual(Object.keys(pkg.exports), [".", "./character", "./character/record", "./ticket", "./looks", "./model", "./input", "./input/style.css", "./admin", "./admin/conformance", "./admin/d1", "./admin/firestore", "./admin/panel", "./admin/style.css", "./keys.css", "./admin-signin", "./admin-signin/conformance", "./admin-signin/d1", "./admin-signin/d1.sql", "./admin-signin/firestore", "./admin-signin/panel", "./admin-signin/style.css", "./friends", "./friends/conformance", "./friends/d1", "./friends/d1.sql", "./friends/firestore", "./friends/panel", "./friends/style.css", "./options", "./options/panel", "./options/style.css", "./emotes", "./emotes/player", "./emotes/wheel", "./emotes/style.css", "./emotes/icons.webp", "./player-signin", "./player-signin/conformance", "./player-signin/d1", "./player-signin/d1.sql", "./player-signin/firestore", "./player-signin/panel", "./player-signin/style.css", "./shop", "./shop/conformance", "./shop/d1", "./shop/d1.sql", "./shop/d1-plays.sql", "./shop/firestore", "./shop/worker", "./shop/panel", "./shop/viewer", "./shop/style.css", "./shop/tryon.css", "./connect", "./connect/worker", "./connect/node", "./connect/d1", "./connect/firestore", "./connect/conformance", "./connect/style.css", "./maintenance", "./maintenance/style.css", "./clock", "./engine", "./engine/body"]);
  assert.equal(pkg.exports["./admin/style.css"], "./src/admin/panel/style.css");
  assert.ok(existsSync(join(root, "src/admin/panel/style.css")), "the stylesheet is shipped in src");
  // 0.21.0: Nanoterra's block key for a game's own page (src/keys/keys.css, made by scripts/admin-css.mjs), and the admin's fonts beside its sheet.
  assert.equal(pkg.exports["./keys.css"], "./src/keys/keys.css");
  for (const f of ["src/keys/keys.css", "src/keys/block-key.css", "src/admin/fonts/bungee-latin.woff2", "src/admin/fonts/inter-latin.woff2", "src/admin/fonts/inter-cyrillic-ext.woff2", "src/admin/fonts/OFL-Bungee.txt", "src/admin/fonts/OFL-Inter.txt"]) assert.ok(existsSync(join(root, f)), `${f} is shipped in src`);
  assert.ok(pkg.files.includes("src"), "the fonts ship with src");
  assert.equal(pkg.exports["./friends/style.css"], "./src/friends/panel/style.css");
  assert.equal(pkg.exports["./friends/d1.sql"], "./src/friends/adapters/d1.sql");
  assert.equal(pkg.exports["./options/style.css"], "./src/options/panel/style.css");
  assert.equal(pkg.exports["./input/style.css"], "./src/input/style.css");
  assert.ok(existsSync(join(root, "src/input/style.css")), "the pad hints' stylesheet is shipped in src");
  assert.equal(pkg.exports["./emotes/style.css"], "./src/emotes/panel/style.css");
  assert.equal(pkg.exports["./emotes/icons.webp"], "./src/emotes/icons.webp");
  assert.equal(pkg.exports["./player-signin/style.css"], "./src/player-signin/panel/style.css");
  assert.equal(pkg.exports["./admin-signin/style.css"], "./src/player-signin/panel/style.css", "the two sign-ins share one stylesheet");
  assert.equal(pkg.exports["./admin-signin/d1.sql"], "./src/admin-signin/adapters/d1.sql");
  assert.equal(pkg.exports["./player-signin/d1.sql"], "./src/player-signin/adapters/d1.sql");
  assert.equal(pkg.exports["./shop/d1.sql"], "./src/shop/adapters/d1.sql");
  assert.equal(pkg.exports["./shop/d1-plays.sql"], "./src/shop/adapters/d1-plays.sql");
  assert.equal(pkg.exports["./shop/style.css"], "./src/shop/panel/style.css");
  assert.equal(pkg.exports["./shop/tryon.css"], "./src/shop/panel/tryon.css", "the try-on stage's rules: a file of their own (0.18.0), so a game without tryOn loads none of them");
  assert.equal(pkg.exports["./connect/style.css"], "./src/connect/style.css");
  assert.equal(pkg.exports["./maintenance/style.css"], "./src/maintenance/style.css");
  for (const f of ["src/friends/panel/style.css", "src/friends/adapters/d1.sql", "src/options/panel/style.css", "src/emotes/panel/style.css", "src/emotes/icons.webp", "src/player-signin/panel/style.css", "src/player-signin/adapters/d1.sql", "src/admin-signin/adapters/d1.sql", "src/shop/adapters/d1.sql", "src/shop/adapters/d1-plays.sql", "src/shop/panel/style.css", "src/shop/panel/tryon.css", "src/connect/style.css", "src/maintenance/style.css"]) assert.ok(existsSync(join(root, f)), `${f} is shipped in src`);
  const want: Record<string, string> = { ".": "index", "./character": "character/index", "./character/record": "character/pure", "./ticket": "ticket/index", "./looks": "looks/index", "./model": "model/index", "./input": "input/index", "./admin": "admin/index", "./admin/conformance": "admin/conformance", "./admin/d1": "admin/adapters/d1", "./admin/firestore": "admin/adapters/firestore", "./admin/panel": "admin/panel/index", "./admin-signin": "admin-signin/index", "./admin-signin/conformance": "admin-signin/conformance", "./admin-signin/d1": "admin-signin/adapters/d1", "./admin-signin/firestore": "admin-signin/adapters/firestore", "./admin-signin/panel": "admin-signin/panel/index", "./friends": "friends/index", "./friends/conformance": "friends/conformance", "./friends/d1": "friends/adapters/d1", "./friends/firestore": "friends/adapters/firestore", "./friends/panel": "friends/panel/index", "./options": "options/index", "./options/panel": "options/panel/index", "./emotes": "emotes/index", "./emotes/player": "emotes/player", "./emotes/wheel": "emotes/panel/index", "./player-signin": "player-signin/index", "./player-signin/conformance": "player-signin/conformance", "./player-signin/d1": "player-signin/adapters/d1", "./player-signin/firestore": "player-signin/adapters/firestore", "./player-signin/panel": "player-signin/panel/index", "./shop": "shop/index", "./shop/conformance": "shop/conformance", "./shop/d1": "shop/adapters/d1", "./shop/firestore": "shop/adapters/firestore", "./shop/worker": "shop/worker", "./shop/panel": "shop/panel/index", "./shop/viewer": "shop/viewer/index", "./connect": "connect/index", "./connect/worker": "connect/worker", "./connect/node": "connect/node", "./connect/d1": "connect/adapters/d1", "./connect/firestore": "connect/adapters/firestore", "./connect/conformance": "connect/conformance", "./maintenance": "maintenance/index", "./clock": "clock/index", "./engine": "engine/index", "./engine/body": "engine/body" };
  for (const [path, file] of Object.entries(want)) {
    assert.deepEqual(pkg.exports[path], { types: `./dist/${file}.d.ts`, import: `./dist/${file}.js` }, path);
    assert.ok(existsSync(join(root, `src/${file}.ts`)), `${path} has its source src/${file}.ts`);
    if (hasDist) {
      assert.ok(existsSync(join(root, `dist/${file}.js`)), `${path}: dist/${file}.js is built`);
      assert.ok(existsSync(join(root, `dist/${file}.d.ts`)), `${path}: dist/${file}.d.ts is built`);
    }
  }
  assert.equal(pkg.main, "dist/index.js");
  assert.equal(pkg.types, "dist/index.d.ts");
});

test("the built paths load, and the ones that must not load Three.js do not (a loader that refuses 'three' stands in)", { skip: !hasDist && "run npm run build first" }, () => {
  const hook = `export async function resolve(s, c, n) { if (s === "three" || s.startsWith("three/")) throw new Error("THREE-LOADED"); return n(s, c); }`;
  const register = `import { register } from "node:module"; register("data:text/javascript,${encodeURIComponent(hook)}");`;
  const run = (entry: string, code: string) =>
    spawnSync(process.execPath, ["--import", `data:text/javascript,${encodeURIComponent(register)}`, "--input-type=module", "-e", `const m = await import(${JSON.stringify(pathToFileURL(join(root, "dist", entry)).href)}); ${code}`], { encoding: "utf8" });
  const probes: [string, string][] = [
    ["index.js", "process.stdout.write('ok')"],
    ["character/pure.js", "if (typeof m.packRecord !== 'function' || typeof m.fromLegacy !== 'function' || typeof m.toLegacy !== 'function' || typeof m.diceRecord !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["ticket/index.js", "if (typeof m.readTicket !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["looks/index.js", "if (typeof m.checkLooks !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["model/index.js", "if (typeof m.checkModel !== 'function' || !m.HAND_ITEM || !m.ISLAND_MODEL) throw new Error('missing'); process.stdout.write('ok')"],
    ["input/index.js", "if (typeof m.releaseWhenLost !== 'function' || typeof m.pauseWhenLeft !== 'function' || typeof m.swallowsKeyup !== 'function' || typeof m.createZoom !== 'function' || typeof m.listenZoom !== 'function' || typeof m.padGlyph !== 'function' || typeof m.padHint !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["admin/index.js", "if (typeof m.adminAccess !== 'function' || typeof m.createAdminHandler !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["admin/conformance.js", "if (typeof m.adminConformance !== 'function' || typeof m.adminStoreConformance !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["admin/adapters/d1.js", "if (typeof m.createD1Store !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["admin/adapters/firestore.js", "if (typeof m.createFirestoreStore !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["admin-signin/index.js", "if (typeof m.createAdminSignin !== 'function' || typeof m.createMemoryAdminSignin !== 'function' || m.ADMIN_SIGNIN_BASE !== '/api/admin-signin' || m.ADMIN_WAYS[0] !== 'berry') throw new Error('missing'); process.stdout.write('ok')"],
    ["admin-signin/conformance.js", "if (typeof m.adminSigninStoreConformance !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["admin-signin/adapters/d1.js", "if (typeof m.createD1AdminSignin !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["admin-signin/adapters/firestore.js", "if (typeof m.createFirestoreAdminSignin !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    // The panel loads in Node with no DOM (it builds its elements only when called).
    ["admin-signin/panel/index.js", "if (typeof m.adminSignIn !== 'function' || typeof m.adminSignOut !== 'function' || typeof m.adminSigninView !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["friends/index.js", "if (typeof m.createFriendsHandler !== 'function' || typeof m.createMemoryFriends !== 'function' || m.FRIEND_LIMIT !== 100) throw new Error('missing'); process.stdout.write('ok')"],
    ["friends/conformance.js", "if (typeof m.friendsStoreConformance !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["friends/adapters/d1.js", "if (typeof m.createD1Friends !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["friends/adapters/firestore.js", "if (typeof m.createFirestoreFriends !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    // The options path loads in Node with no DOM (the panel builds its elements only when mounted), and its store works there.
    ["options/index.js", "if (typeof m.createOptions !== 'function' || typeof m.mountOptions !== 'function' || typeof m.common !== 'function') throw new Error('missing'); const o = m.createOptions({ game: 'g', storage: null, defs: m.common('musicVolume') }); o.set('musicVolume', 42); if (o.get('musicVolume') !== 40) throw new Error('snap'); process.stdout.write('ok')"],
    ["emotes/index.js", "if (m.EMOTES.length !== 11 || typeof m.createWheel !== 'function' || m.EMOTE_OPTIONS.length !== 3) throw new Error('missing'); process.stdout.write('ok')"],
    ["emotes/panel/index.js", "if (typeof m.mountEmotes !== 'function' || !m.EMOTE_ICONS_URL.endsWith('/src/emotes/icons.webp')) throw new Error('missing'); process.stdout.write('ok')"],
    ["player-signin/index.js", "if (typeof m.createPlayerSignin !== 'function' || typeof m.schemeVector !== 'function' || m.WAYS.length !== 3) throw new Error('missing'); process.stdout.write('ok')"],
    ["player-signin/conformance.js", "if (typeof m.playerSigninStoreConformance !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["player-signin/adapters/d1.js", "if (typeof m.createD1PlayerSignin !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["player-signin/adapters/firestore.js", "if (typeof m.createFirestorePlayerSignin !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["player-signin/panel/index.js", "if (typeof m.mountPlayerSignin !== 'function' || typeof m.signInView !== 'function' || m.PLAYER_SIGNIN_WORDS.title !== 'Sign in' || m.faultWords('failed', 'x', { faults: { failed: { title: 'T', text: 'X' } } }).text !== 'X') throw new Error('missing'); process.stdout.write('ok')"],
    ["shop/index.js", "if (typeof m.createShopHandler !== 'function' || typeof m.createMemoryShop !== 'function' || m.priceRaw(0.25, 1) !== '250000000000000000000000000000' || m.payeeOf(m.EXAMPLE_ADDRESS) !== null) throw new Error('missing'); process.stdout.write('ok')"],
    ["shop/conformance.js", "if (typeof m.shopStoreConformance !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["shop/adapters/d1.js", "if (typeof m.createD1Shop !== 'function' || typeof m.d1Limit !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["shop/adapters/firestore.js", "if (typeof m.createFirestoreShop !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["shop/worker.js", "if (typeof m.createShop !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    // The panel loads in Node with no DOM (it builds its elements only when mounted); the QR code's matrix needs none.
    ["connect/index.js", "if (typeof m.createConnect !== 'function' || typeof m.createMemoryOnce !== 'function' || m.CONNECT_PATHS.callback !== '/nanoterra/callback' || m.NANOTERRA_SITE !== 'https://nanoterra.party') throw new Error('missing'); process.stdout.write('ok')"],
    ["connect/worker.js", "if (typeof m.createWorkerConnect !== 'function' || m.setting('none') !== undefined) throw new Error('missing'); process.stdout.write('ok')"],
    ["connect/node.js", "if (typeof m.createNodeConnect !== 'function' || typeof m.connectMiddleware !== 'function' || typeof m.webRequest !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["connect/adapters/d1.js", "if (typeof m.createD1Once !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["connect/adapters/firestore.js", "if (typeof m.createFirestoreOnce !== 'function') throw new Error('missing'); process.stdout.write('ok')"],
    ["connect/conformance.js", "if (typeof m.connectConformance !== 'function' || m.CONNECT_RULES.length !== 25) throw new Error('missing'); process.stdout.write('ok')"],
    // The clock loads in Node: it imports nothing (no "cloudflare:workers"), and a run with no game is an empty list.
    ["clock/index.js", "if (typeof m.createClock !== 'function' || typeof m.runClock !== 'function' || typeof m.clockGames !== 'function' || m.CLOCK_TIMEOUT_MS !== 25000 || m.CLOCK_PREFIX !== 'GAME_' || m.CLOCK_RUN_KEY !== 'RUN_KEY') throw new Error('missing'); const c = m.createClock({ log() {} }); if (typeof c.scheduled !== 'function' || typeof c.fetch !== 'function' || (await m.runClock({}, { log() {} })).length !== 0) throw new Error('shape'); process.stdout.write('ok')"],
    // The Unreal bridge loads in Node with no DOM and no Three.js: it reads the page only inside a call. Its pure parts work there.
    ["engine/index.js", "if (typeof m.tellGame !== 'function' || typeof m.onGame !== 'function' || typeof m.onWorn !== 'function' || typeof m.onBody !== 'function' || typeof m.whenGameIsThere !== 'function' || typeof m.holdPointer !== 'function' || m.STATE_LIMIT !== 255 || m.TOLD_LIMIT !== 200) throw new Error('missing'); if (m.stateLine({ change: { body: '#4AA8FF', hat: 'cap', hatColor: '#1c6e4f' } }, true) !== 'body=4aa8ff hat=cap hatcolor=1c6e4f sheet=1' || m.readLine('round result=1').words.result !== '1' || m.readWhole('7') !== 7 || m.readColor('FF8A3D') !== 'ff8a3d' || m.readFlag('1') !== true) throw new Error('shape'); process.stdout.write('ok')"],
    ["shop/panel/index.js", "if (typeof m.mountShop !== 'function' || m.SHOP_WORDS.tryOn !== 'Try on' || m.qrModules('nano:x').length !== 21 || m.SHOP_WORDS.title !== 'Looks' || m.shopWords({ title: 'L' }).title !== 'L') throw new Error('missing'); process.stdout.write('ok')"],
  ];
  for (const [entry, code] of probes) {
    const r = run(entry, code);
    assert.equal(r.stdout, "ok", `${entry}: ${r.stderr.slice(0, 300)}`);
  }
  // The control: the same loader stops the character path, so the proof above means something.
  const control = run("character/index.js", "process.stdout.write('ok')");
  assert.notEqual(control.stdout, "ok");
  assert.match(control.stderr, /THREE-LOADED/);
  // The Unreal body is a path that draws: the same loader stops it too.
  const body = run("engine/body.js", "process.stdout.write('ok')");
  assert.notEqual(body.stdout, "ok");
  assert.match(body.stderr, /THREE-LOADED/);
});

test("npm pack would ship the built files, the sources, the README, AGENTS.md, the changelog, the licence, the AI files and the examples, and nothing else", { skip: !hasDist && "run npm run build first" }, () => {
  const r = spawnSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], { cwd: root, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const files: string[] = JSON.parse(r.stdout)[0].files.map((f: { path: string }) => f.path);
  for (const f of ["package.json", "README.md", "AGENTS.md", "LICENSE", "CHANGELOG.md", "dist/emotes/index.js", "dist/emotes/player.js", "dist/emotes/clips.js", "dist/emotes/panel/index.js", "src/emotes/panel/style.css", "src/emotes/icons.webp", "dist/index.js", "dist/character/index.js", "dist/character/pure.js", "dist/ticket/index.js", "dist/looks/index.js", "dist/model/index.js", "dist/input/index.js", "dist/admin/index.js", "dist/admin/conformance.js", "dist/admin/adapters/d1.js", "dist/admin/adapters/firestore.js", "dist/admin/panel/index.js", "src/admin/panel/style.css", "src/keys/keys.css", "src/admin/fonts/bungee-latin.woff2", "src/admin/fonts/inter-latin.woff2", "src/admin/fonts/inter-cyrillic-ext.woff2", "src/admin/fonts/OFL-Bungee.txt", "src/admin/fonts/OFL-Inter.txt", "dist/admin-signin/index.js", "dist/admin-signin/conformance.js", "dist/admin-signin/adapters/d1.js", "dist/admin-signin/adapters/firestore.js", "dist/admin-signin/panel/index.js", "src/admin-signin/adapters/d1.sql", "dist/friends/index.js", "dist/friends/panel/index.js", "src/friends/panel/style.css", "src/friends/adapters/d1.sql", "dist/options/index.js", "dist/options/panel/index.js", "src/options/panel/style.css", "dist/player-signin/index.js", "dist/player-signin/conformance.js", "dist/player-signin/adapters/d1.js", "dist/player-signin/adapters/firestore.js", "dist/player-signin/panel/index.js", "src/player-signin/panel/style.css", "src/player-signin/adapters/d1.sql", "dist/shop/index.js", "dist/shop/worker.js", "dist/shop/panel/index.js", "dist/shop/viewer/index.js", "dist/shop/viewer/kit.js", "dist/shop/panel/tryon.js", "src/shop/panel/style.css", "src/shop/panel/tryon.css", "src/shop/adapters/d1.sql", "src/shop/adapters/d1-plays.sql", "dist/connect/index.js", "dist/connect/worker.js", "dist/connect/node.js", "dist/connect/adapters/d1.js", "dist/connect/adapters/firestore.js", "dist/connect/conformance.js", "src/connect/style.css", "dist/clock/index.js", "dist/clock/index.d.ts", "dist/engine/index.js", "dist/engine/index.d.ts", "dist/engine/body.js", "dist/engine/body.d.ts", "dist/engine/bytes.js", "src/engine/index.ts", "ai/PROMPT.md", "ai/SPEC.md", "examples/own-sheet.ts", "examples/own-character.ts", "examples/engine-page.ts"]) assert.ok(files.includes(f), `${f} is shipped`);
  for (const f of files) {
    assert.ok(/^(dist|src|ai|examples)\//.test(f) || ["package.json", "README.md", "AGENTS.md", "CHANGELOG.md", "LICENSE"].includes(f), `${f} would be published`);
    assert.doesNotMatch(f, /^test\/|\.env|\.tsbuildinfo|\.test\.|secret|\.key$/i, `${f} must not be published`);
  }
});

test("the README and the changelog say what the code says", () => {
  const readme = read("README.md");
  assert.ok(readme.includes(`HEIGHT\` = ${HEIGHT} m`), "the README states HEIGHT");
  assert.ok(readme.includes(`RADIUS\` = ${RADIUS} m`), "the README states RADIUS");
  for (const part of ["createCharacter", "update", "wave", "setLook", "setColors", "dispose", "readTicket", "record", "fromLegacy", "toLegacy", "packRecord", "unpackRecord", "diceRecord", "checkLooks", "PRICE_LADDER", "socket", "setWorn", "checkModel", "HAND_ITEM", "@nano133/nanoterra/model", "releaseWhenLost", "pauseWhenLeft", "@nano133/nanoterra/input", "@nano133/nanoterra/character", "@nano133/nanoterra/character/record", "@nano133/nanoterra/ticket", "@nano133/nanoterra/looks", "createClock", "runClock", "clockGames", "CLOCK_TIMEOUT_MS", "@nano133/nanoterra/clock", "tellGame", "stateLine", "onGame", "onWorn", "onBody", "whenGameIsThere", "holdPointer", "readLine", "readWhole", "readColor", "readFlag", "STATE_LIMIT", "TOLD_LIMIT", "startBody", "bodyBytes", "writePose", "writeMatrix", "HEAD_LIFT", "MAX_BONES", "MAX_VERTICES", "@nano133/nanoterra/engine", "@nano133/nanoterra/engine/body"]) {
    assert.ok(readme.includes(part), `the README names ${part}`);
  }
  assert.match(read("CHANGELOG.md"), /@nano133\/character`? 0\.1\.0/);
  assert.match(read("CHANGELOG.md"), /@nano133\/ticket`? 0\.1\.0/);
  assert.match(read("CHANGELOG.md"), /@nano133\/looks`? 0\.1\.0/);
});

test("the docs never show a client secret that the connect would take: every ns_ text in them fails strongSecret", async () => {
  const { strongSecret } = await import("../src/connect/index.js");
  const files = ["README.md", "CHANGELOG.md", ...readdirSync(join(root, "ai")).map((f) => `ai/${f}`), "../../README.md", "../../AGENTS.md"];
  const walkMd = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walkMd(join(dir, f)) : f.endsWith(".md") ? [join(dir, f)] : []));
  if (existsSync(join(root, "../../skills"))) files.push(...walkMd(join(root, "../../skills")).map((f) => relative(root, f)));
  let seen = 0;
  for (const f of files) {
    for (const m of read(f).matchAll(/ns_[A-Za-z0-9_-]+/g)) {
      seen++;
      assert.equal(strongSecret(m[0]), false, `${f}: ${m[0].slice(0, 6)}… is a secret the connect would take`);
    }
  }
  assert.ok(seen >= 3, "the check reads the docs");
});
