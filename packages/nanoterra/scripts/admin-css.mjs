// Builds the kit's two generated stylesheets from their parts:
//
//   src/admin/panel/style.css  the admin panel's sheet ("@nano133/nanoterra/admin/style.css"): the partials of src/admin/panel/css/, in name order
//   src/keys/keys.css          the block key for a game's own page ("@nano133/nanoterra/keys.css"): src/keys/tokens.css, then src/keys/block-key.css
//
//   node scripts/admin-css.mjs          write both
//   node scripts/admin-css.mjs --check  write nothing; fail (exit 1) when a file is not what the parts give
//
// Why generated: the admin's sheet is one file a game imports (its export path cannot change), but it has one part for each tab so that each part has
// one owner; and the block key must be Nanoterra's text byte for byte in both sheets, from the one copy that test/keys-css.test.ts pins. A partial
// line `/* @include <path> */` is replaced by that file, verbatim (05-block-key.css uses it). test/admin-css-build.test.ts fails when a sheet on disk
// is not this script's output, so a hand edit of a generated file never ships.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PARTS = join(ROOT, "src/admin/panel/css");
const INCLUDE = /^\/\* @include (\S+) \*\/$/m;

const ADMIN_HEAD = `/* GENERATED FILE: do not edit it. scripts/admin-css.mjs writes it from the partials in src/admin/panel/css/, in name order, and from
   src/keys/block-key.css (Nanoterra's block key, byte for byte). Change a partial, then run \`node scripts/admin-css.mjs\` in packages/nanoterra;
   test/admin-css-build.test.ts fails when this file is not the script's output.
   The admin panel's styles (mountAdmin; a game imports "@nano133/nanoterra/admin/style.css"). Every rule is under the panel's root, .n133-admin,
   but the @font-face rules, Nanoterra's block key rules (they style only an element with the class bk or bk-tag) and the color-scheme of
   <html> while the panel is on the page. The fonts are files of the kit (../fonts/), served from the game's own origin. */
`;
const KEYS_HEAD = `/* GENERATED FILE: do not edit it. scripts/admin-css.mjs writes it from src/keys/tokens.css and src/keys/block-key.css (Nanoterra's block
   key, byte for byte). Change tokens.css, or bring the key again with scripts/sync-block-key.mjs, then run \`node scripts/admin-css.mjs\`.
   Nanoterra's block key for a game's own page: import "@nano133/nanoterra/keys.css", put the class n133-keys on the element that holds the
   keys, and give each key its strip (--bk-strip). The admin panel does not need this file: admin/style.css holds the key and its themes. */
`;

/** The file a partial includes, read relative to the partial. */
function expand(file) {
  const text = readFileSync(file, "utf8");
  const m = INCLUDE.exec(text);
  if (!m) return text;
  const included = readFileSync(resolve(dirname(file), m[1]), "utf8");
  return text.slice(0, m.index) + included + text.slice(m.index + m[0].length + (text[m.index + m[0].length] === "\n" ? 1 : 0));
}

/** The partials of the admin's sheet, in name order (NN-name.css). */
export function partials() {
  return readdirSync(PARTS)
    .filter((f) => /^\d\d-[\w-]+\.css$/.test(f))
    .sort()
    .map((f) => join(PARTS, f));
}

/** What each generated file must hold: { "src/admin/panel/style.css": text, "src/keys/keys.css": text }. */
export function build() {
  const admin = ADMIN_HEAD + partials().map((f) => `\n${expand(f)}`).join("");
  const keys = `${KEYS_HEAD}\n${readFileSync(join(ROOT, "src/keys/tokens.css"), "utf8")}\n${readFileSync(join(ROOT, "src/keys/block-key.css"), "utf8")}`;
  return { "src/admin/panel/style.css": admin, "src/keys/keys.css": keys };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const check = process.argv.includes("--check");
  let stale = 0;
  for (const [file, text] of Object.entries(build())) {
    const path = join(ROOT, file);
    let now = null;
    try {
      now = readFileSync(path, "utf8");
    } catch {}
    if (now === text) {
      console.log(`${file}: up to date (${Buffer.byteLength(text)} bytes)`);
      continue;
    }
    if (check) {
      console.error(`${file} is not what the parts give: run node scripts/admin-css.mjs`);
      stale++;
      continue;
    }
    writeFileSync(path, text);
    console.log(`${file}: written (${Buffer.byteLength(text)} bytes, from ${relative(ROOT, PARTS)}/ and src/keys/)`);
  }
  if (stale) process.exit(1);
}
