// Copies Nanoterra's block key into the kit again: app/components/block-key.css from a Nanoterra checkout, byte for byte, to src/keys/block-key.css.
//
//   node scripts/sync-block-key.mjs <nanoterra checkout>                  the file in the checkout's work tree
//   node scripts/sync-block-key.mjs <nanoterra checkout> --ref origin/main the file at a commit of that checkout (git show), whatever is checked out
//
// The kit never edits the copy by hand: Nanoterra owns the key (docs/agents/design.md, "The block key"), and a key that differs from the site's is the
// thing the copy exists to prevent. test/keys-css.test.ts pins the copy's sha256, so a hand edit fails there; after a sync the script prints the new
// hash to put in that test. It then builds the two sheets that hold the copy (scripts/admin-css.mjs: src/admin/panel/style.css and src/keys/keys.css),
// so one command brings the whole kit up to the site's key.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, "../src/keys/block-key.css");
const SOURCE = "app/components/block-key.css";

const args = process.argv.slice(2);
const refAt = args.indexOf("--ref");
const ref = refAt >= 0 ? args[refAt + 1] : null;
const checkout = args.find((a, i) => !a.startsWith("--") && (refAt < 0 || i !== refAt + 1));
if (!checkout || (refAt >= 0 && !ref)) {
  console.error("Usage: node scripts/sync-block-key.mjs <nanoterra checkout> [--ref <git ref>]");
  process.exit(2);
}
const dir = resolve(checkout);

let bytes;
let from;
if (ref) {
  // The bytes git holds, not a text decoding of them: the copy must be exact.
  bytes = execFileSync("git", ["-C", dir, "show", `${ref}:${SOURCE}`], { maxBuffer: 1 << 20 });
  const commit = execFileSync("git", ["-C", dir, "rev-parse", "--short", ref], { encoding: "utf8" }).trim();
  from = `${ref} (${commit})`;
} else {
  const file = join(dir, SOURCE);
  if (!existsSync(file)) {
    console.error(`${file} does not exist: give the root of a Nanoterra checkout (the folder that holds app/).`);
    process.exit(1);
  }
  bytes = readFileSync(file);
  from = "the work tree";
}
if (!/^\.bk \{/m.test(bytes.toString("utf8"))) {
  console.error(`${SOURCE} at ${from} has no .bk rule: is this a Nanoterra checkout?`);
  process.exit(1);
}

const before = existsSync(OUT) ? readFileSync(OUT) : null;
writeFileSync(OUT, bytes);
const hash = createHash("sha256").update(bytes).digest("hex");
console.log(`${SOURCE} from ${from}: ${bytes.length} bytes, sha256 ${hash}`);
console.log(before && before.equals(bytes) ? "No change: the kit already had this key." : `Changed. Put the new hash in test/keys-css.test.ts (BLOCK_KEY_SHA256), and say so in CHANGELOG.md.`);

// The sheets that carry the copy are built from it: build them now, so they never hold an older key than src/keys/block-key.css.
execFileSync(process.execPath, [join(here, "admin-css.mjs")], { stdio: "inherit" });
