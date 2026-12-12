// Nanoterra's block key in the kit (src/keys/): the copy is Nanoterra's app/components/block-key.css byte for byte (its hash is pinned here, and when a
// checkout of Nanoterra sits beside the kit the two files are compared), keys.css carries it unchanged after the tokens, and the tokens give a game's page
// everything the key reads.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

/**
 * sha256 of Nanoterra's app/components/block-key.css at origin/main 551172f2 (the file's last change: 801471de). scripts/sync-block-key.mjs brings a new
 * copy and prints its hash: put it here in the same change, after a look at what changed in the key.
 */
const BLOCK_KEY_SHA256 = "5b4dc1f74c1dda60d21a566353c16e6a7155bced7f3962441415bdae1e62690d";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const blockKey = read("src/keys/block-key.css");
const tokens = read("src/keys/tokens.css");
const keys = read("src/keys/keys.css");

test("block-key.css is the pinned copy of Nanoterra's block key", () => {
  assert.equal(createHash("sha256").update(blockKey).digest("hex"), BLOCK_KEY_SHA256);
  assert.match(blockKey, /^\.bk \{/m);
  assert.match(blockKey, /^\.bk-tag \{/m);
});

test("block-key.css equals Nanoterra's file when a checkout sits beside the kit", (t) => {
  // The workspace keeps Nanoterra's site (nanoterra-landing) beside the kit's checkout.
  const found = new URL("../../../../nanoterra-landing/app/components/block-key.css", import.meta.url);
  if (!existsSync(found)) {
    t.skip("no Nanoterra checkout beside the kit");
    return;
  }
  const theirs = readFileSync(found, "utf8");
  // A checkout on another branch may be ahead or behind: say so, and leave the pin above as the rule.
  if (createHash("sha256").update(theirs).digest("hex") !== BLOCK_KEY_SHA256) {
    t.skip(`the checkout's block-key.css differs from the pin (another branch?): run scripts/sync-block-key.mjs if Nanoterra changed the key`);
    return;
  }
  assert.equal(blockKey, theirs);
});

test("keys.css is the tokens, then the block key unchanged", () => {
  assert.ok(keys.startsWith("/* GENERATED FILE"), "keys.css has the generated file's header");
  assert.ok(keys.includes(tokens), "keys.css holds tokens.css");
  assert.ok(keys.endsWith(blockKey), "keys.css ends with block-key.css, byte for byte");
  assert.ok(keys.indexOf(tokens) < keys.indexOf(blockKey));
});

test("the tokens give a game's page every token the key reads, each with a --n133-key-* input", () => {
  const read = new Set([...blockKey.matchAll(/var\((--dlg-[\w-]+)/g)].map((m) => m[1]));
  const given = new Set([...tokens.matchAll(/^\s*(--dlg-[\w-]+):/gm)].map((m) => m[1]));
  // --dlg-ring falls back to --dlg-focus in the key (var(--dlg-ring, var(--dlg-focus))): a page sets it only for a ring of another colour.
  const optional = new Set(["--dlg-ring"]);
  for (const name of read) if (!optional.has(name)) assert.ok(given.has(name), `tokens.css does not set ${name}`);
  for (const input of ["ink", "face", "band", "words", "hover", "main", "sky", "ring", "font"]) assert.match(tokens, new RegExp(`var\\(--n133-key-${input},`), input);
  // No weight: a game's own rule wins.
  assert.match(tokens, /^:where\(\.n133-keys\) \{/m);
  // The font is the kit's file, from the page's own origin: no remote URL, no data: URL.
  const rules = tokens.replace(/\/\*[\s\S]*?\*\//g, "");
  const urls = [...rules.matchAll(/url\(([^)]*)\)/g)].map((m) => m[1]);
  assert.equal(urls.length, 2);
  for (const u of urls) {
    assert.match(u, /^"\.\.\/admin\/fonts\/[\w-]+\.woff2"$/);
    assert.ok(existsSync(new URL(`../src/keys/${u.slice(1, -1)}`, import.meta.url)), u);
  }
});
