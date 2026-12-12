// The two generated stylesheets (scripts/admin-css.mjs): each file on disk must be what the script makes from its parts, so a hand edit of a generated file,
// or a changed partial without a rebuild, fails here. Run `node scripts/admin-css.mjs` in packages/nanoterra to make them again.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import test from "node:test";
// @ts-expect-error: a plain .mjs script of the package, with no types of its own.
import { build, partials } from "../scripts/admin-css.mjs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const made = build() as Record<string, string>;

test("style.css and keys.css on disk are the script's output (run node scripts/admin-css.mjs)", () => {
  assert.deepEqual(Object.keys(made).sort(), ["src/admin/panel/style.css", "src/keys/keys.css"]);
  for (const [file, text] of Object.entries(made)) {
    assert.ok(read(file) === text, `${file} is not what scripts/admin-css.mjs makes from its parts: run node scripts/admin-css.mjs in packages/nanoterra`);
  }
});

test("the admin's sheet is its partials in name order, one owner each", () => {
  const names = (partials() as string[]).map((f) => basename(f));
  assert.deepEqual(names, [
    "00-fonts.css",
    "05-block-key.css",
    "10-nanoterra.css",
    "20-themes.css",
    "30-base.css",
    "31-header.css",
    "32-tabs.css",
    "40-home.css",
    "50-looks.css",
    "60-sales.css",
    "70-players.css",
    "80-settings.css",
    "90-gate.css",
  ]);
  const sheet = made["src/admin/panel/style.css"];
  assert.ok(sheet.startsWith("/* GENERATED FILE: do not edit it."));
  // Each partial's own header names it, in order.
  let at = 0;
  for (const n of names) {
    const i = sheet.indexOf(`   ${n.replace(/\.css$/, "")}:`, at);
    assert.ok(i > at, `${n} is not in its place`);
    at = i;
  }
});

test("the admin's sheet holds Nanoterra's block key byte for byte, in place of the include line", () => {
  const sheet = made["src/admin/panel/style.css"];
  const key = read("src/keys/block-key.css");
  assert.ok(sheet.includes(key), "style.css holds src/keys/block-key.css unchanged");
  assert.equal(sheet.split(key).length, 2, "the block key is in the sheet once");
  assert.ok(!sheet.includes("@include"), "no include line is left");
  // The key comes before the themes, so a theme's variables and hooks follow it.
  assert.ok(sheet.indexOf(key) < sheet.indexOf("20-themes:"));
});
