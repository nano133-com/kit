// Builds the pad check as a static site: this folder's page, and the kit's built files that it loads, from npm or from this repository. GitHub Pages
// serves it (.github/workflows/pad-check.yml); serve.mjs serves it on this computer.
//
//   node tools/pad-check/build.mjs                                     the newest @nano133/nanoterra and @nano133/signin on npm
//   node tools/pad-check/build.mjs --nanoterra 0.29.0 --signin 0.5.2   these versions from npm
//   node tools/pad-check/build.mjs --from local                        this repository's packages, after `npm run build`
//   node tools/pad-check/build.mjs --out <folder>                      another folder (default: tools/pad-check/_site)
//
// The site:
//   index.html               sends the visitor to ./pad-check/
//   pad-check/index.html     the page, with its Content-Security-Policy in a meta tag (GitHub Pages sends no headers of a site's own)
//   pad-check/info.json      the two versions, and "npm" or "local"
//   pad-check/kit/dist/      @nano133/nanoterra's built files (.js only)
//   pad-check/kit/src/       its stylesheets and pictures (.css and .webp only)
//   pad-check/signin/dist/   @nano133/signin's built files (.js only)

import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../..");
const VERSION = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const MARK = "<!-- build.mjs puts the Content-Security-Policy here -->";

class Stop extends Error {}
const fail = (message) => {
  throw new Stop(message);
};
const npm = (...a) => execFileSync("npm", a, { cwd: os.tmpdir(), encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

/** This repository's two packages, built. */
function fromLocal() {
  const nanoterra = path.join(REPO, "packages/nanoterra");
  const signin = path.join(REPO, "packages/signin");
  for (const dir of [nanoterra, signin]) if (!fs.existsSync(path.join(dir, "dist/index.js"))) fail(`no build in ${path.relative(REPO, dir)}/dist: run npm run build first`);
  return { nanoterra, signin };
}

/** Packs both packages from npm into `tmp` (npm checks each file's integrity) and unpacks them there. */
function fromNpm(args, tmp) {
  const nv = args.nanoterra ?? JSON.parse(npm("view", "@nano133/nanoterra", "dist-tags.latest", "--json", "--prefer-online"));
  const sv = args.signin ?? JSON.parse(npm("view", "@nano133/signin", "dist-tags.latest", "--json", "--prefer-online"));
  for (const v of [nv, sv]) if (typeof v !== "string" || !VERSION.test(v)) fail(`npm gave ${JSON.stringify(v)} as a version`);
  const packed = JSON.parse(npm("pack", `@nano133/nanoterra@${nv}`, `@nano133/signin@${sv}`, "--json", "--prefer-online", "--pack-destination", tmp));
  const dirs = {};
  for (const [name, want] of [["nanoterra", nv], ["signin", sv]]) {
    const p = packed.find((x) => x.name === `@nano133/${name}`);
    if (!p || p.version !== want) fail(`npm pack did not give @nano133/${name} ${want}`);
    const dir = path.join(tmp, name);
    fs.mkdirSync(dir);
    execFileSync("tar", ["-xzf", path.join(tmp, path.basename(p.filename)), "-C", dir]);
    // npm publish packs no links. A link (package, dist or src itself too) could lead copyKinds out of the package: stop at one.
    const link = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).find((e) => e.isSymbolicLink());
    if (link) fail(`@nano133/${name} ${want} holds a link: ${path.relative(dir, path.join(link.parentPath, link.name))}`);
    dirs[name] = path.join(dir, "package");
  }
  // The sign-in must be one that this nanoterra takes: npm itself lists the versions in nanoterra's range.
  const range = readJson(path.join(dirs.nanoterra, "package.json")).peerDependencies?.["@nano133/signin"];
  if (range) {
    let fits = [];
    try {
      fits = [JSON.parse(npm("view", `@nano133/signin@${range}`, "version", "--json"))].flat();
    } catch {
      // No version in the range: fits stays empty.
    }
    if (!fits.includes(sv)) fail(`@nano133/nanoterra ${nv} takes @nano133/signin ${range}, not ${sv}`);
  }
  return dirs;
}

/** Copies the files of the given kinds (extensions) from one folder to another, folder by folder. Links in it and other kinds stay behind; `from`
 * itself is no link (fromNpm stops at a package with one). */
function copyKinds(from, to, kinds) {
  let n = 0;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, entry.name);
    const b = path.join(to, entry.name);
    if (entry.isDirectory()) n += copyKinds(a, b, kinds);
    else if (entry.isFile() && kinds.includes(path.extname(entry.name))) {
      fs.mkdirSync(to, { recursive: true });
      fs.copyFileSync(a, b);
      n++;
    }
  }
  return n;
}

/** The page's policy: its own origin only ('self': nano133-com.github.io on GitHub Pages, the tunnel's address on a tablet), the inline import map by
 * its hash, the kit's inline styles, the emote pictures. serve.mjs sends the same in its header. */
function policy(importMap) {
  const hash = crypto.createHash("sha256").update(importMap).digest("base64");
  return [
    "default-src 'self'",
    `script-src 'self' 'sha256-${hash}'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

/** The page with its policy in a meta tag, before the import map and every stylesheet. */
function pageHtml() {
  const html = fs.readFileSync(path.join(HERE, "index.html"), "utf8");
  const maps = [...html.matchAll(/<script type="importmap">([\s\S]*?)<\/script>/g)];
  if (maps.length !== 1) fail(`index.html has ${maps.length} import maps, not 1`);
  const at = html.indexOf(MARK);
  if (html.split(MARK).length !== 2 || at > maps[0].index || at > html.indexOf("<link")) fail("index.html needs the policy's mark once, before the import map and the stylesheets");
  if (/<script(?![^>]*\b(type="importmap"|src=))/.test(html)) fail("index.html has an inline script other than the import map: the policy blocks it");
  return { html: html.replace(MARK, `<meta http-equiv="Content-Security-Policy" content="${policy(maps[0][1])}">`), imports: JSON.parse(maps[0][1]).imports };
}

const ROOT_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'">
<meta http-equiv="refresh" content="0; url=./pad-check/">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pad check</title>
</head>
<body>
<p><a href="./pad-check/">Pad check: try a game controller with the Nanoterra kit</a></p>
</body>
</html>
`;

/** An `import` or `export` statement with a module: its kind, the part before `from` (none in `import "x"`), and the module. */
const FROM = /^[ \t]*(import|export)\s+(?:([^;"'`]*?)\s+from\s+)?["']([^"']+)["']/gm;
/** Every export statement, and the forms that build.mjs reads: `export default`, a function, const, let, var or class, `export { a, b as c }` (with
 * `from` or not), `export * as x from` and `export * from`. */
const EXPORT = /^[ \t]*export\b/gm;
const EXPORT_FORM = /^[ \t]*export\s*(?:(default)\b|(?:async\s+)?function\s*\*?\s*([\w$]+)|(?:const|let|var|class)\s+([\w$]+)|\{([^}]*)\}|\*\s*as\s+([\w$]+)\s+from|\*\s*from\s*["']([^"']+)["'])/gm;
/** The names in `{ a, b as c }`: the first of each pair is the name taken (a, b), the last the name given (a, c). */
const listed = (list, which) =>
  list
    .split(",")
    .map((s) => s.trim().split(/\s+as\s+/))
    .filter((pair) => pair[0])
    .map((pair) => (which === "taken" ? pair[0] : pair.at(-1)));
/** An `import("...")` with a plain string. */
const DYNAMIC = /\bimport\(\s*["']([^"']+)["']\s*\)/g;
/** The three files that may name navigator.credentials: the sign-in's passkey code, the page's stand-in for it, and the page's wall. */
const PASSKEY = "signin/dist/passkey.js";
const STAND_IN = "no-passkey.js";
const WALL = "passkey-wall.js";

/**
 * Every module that the page loads, and every module those import, is in the site, with each name that is imported from it: a release of the kit
 * that imports a new package, or drops or renames a name that the page or one of its modules imports, fails here and not on the live page. A bare
 * name must be in the import map. An `import("...")` with a plain string counts too, for its file; the names that it takes are read only in the
 * page's own pad-check.js.
 *
 * And no release goes around the stand-in: only no-passkey.js imports the sign-in's passkey code, and no other file of the site names
 * navigator.credentials. And the walls come first: pad-check.js imports no-passkey.js first, no-passkey.js imports passkey-wall.js first, and
 * passkey-wall.js imports nothing.
 */
function checkModules(dir, html, imports) {
  const missing = [];
  const rel = (file) => path.relative(dir, file);
  const there = (file, from) => {
    if (fs.existsSync(file)) return true;
    missing.push(`${rel(file)} (named in ${from})`);
    return false;
  };
  /** A module's file: a relative path from the module `from`, or a bare name in the import map; else null. */
  const resolve = (spec, from) => (spec.startsWith(".") ? path.join(path.dirname(from), spec) : imports[spec] ? path.join(dir, imports[spec]) : null);
  for (const m of html.matchAll(/<(?:link rel="stylesheet" href|script type="module" src)="([^"]+)"/g)) there(path.join(dir, m[1]), "index.html");
  const own = fs.readFileSync(path.join(dir, "pad-check.js"), "utf8");
  const queue = Object.values(imports).map((f) => [path.join(dir, f), "the import map"]);
  queue.push([path.join(dir, "pad-check.js"), "index.html"]);
  /** Each name that a module takes from another: [the other's file, the name, the module]. */
  const takes = [];
  // pad-check.js's dynamic imports: `const { a } = await import("x")`, and `const [{ a }, { b }] = await Promise.all([import("x"), import("y")])`.
  let dynamic = 0;
  for (const [, left, right] of own.matchAll(/\bconst\s*(\{[^}]*\}|\[[^\]]*\])\s*=\s*await\s+(import\("[^"]+"\)|Promise\.all\(\[[^\]]*\]\))/g)) {
    const lists = [...left.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
    const specs = [...right.matchAll(/import\("([^"]+)"\)/g)].map((m) => m[1]);
    if (lists.length !== specs.length) continue;
    dynamic += specs.length;
    for (const [i, spec] of specs.entries()) for (const name of lists[i].split(",").map((s) => s.split(":")[0].trim()).filter(Boolean)) takes.push([path.join(dir, spec), name, "pad-check.js"]);
  }
  if (dynamic !== (own.match(/\bimport\(/g) ?? []).length) fail('pad-check.js: write each import() as `const { a } = await import("...")` or in `const [{ a }, { b }] = await Promise.all([...])`');
  const passkey = path.join(dir, PASSKEY);
  /** The file of a module that `file` imports, in the queue; or null, and it is missing. */
  const follow = (spec, file) => {
    const target = resolve(spec, file);
    if (!target) {
      missing.push(`"${spec}" (imported by ${rel(file)}; not in the import map)`);
      return null;
    }
    if (target === passkey && rel(file) !== STAND_IN) fail(`${rel(file)} imports ${PASSKEY}: only ${STAND_IN} may, so that the page makes no passkey`);
    queue.push([target, rel(file)]);
    return target;
  };
  const seen = new Set();
  while (queue.length) {
    const [file, from] = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!there(file, from)) continue;
    const text = fs.readFileSync(file, "utf8");
    for (const [, spec] of text.matchAll(DYNAMIC)) follow(spec, file);
    for (const [, kind, clause = "", spec] of text.matchAll(FROM)) {
      const target = follow(spec, file);
      if (!target) continue;
      const braces = clause.match(/\{([^}]*)\}/);
      const names = braces ? listed(braces[1], "taken") : [];
      if (kind === "import" && /^[\w$]+\s*(,|$)/.test(clause)) names.push("default");
      for (const name of names) takes.push([target, name, rel(file)]);
    }
  }
  if (missing.length) fail(`the page would not load:\n  ${missing.join("\n  ")}`);

  const given = new Map();
  /** The names that a module gives: its own exports, and through `export * from` those of another module (not its default). */
  const gives = (file) => {
    if (given.has(file)) return given.get(file);
    const names = new Set();
    given.set(file, names);
    const text = fs.readFileSync(file, "utf8");
    const forms = [...text.matchAll(EXPORT_FORM)];
    if (forms.length !== (text.match(EXPORT) ?? []).length) fail(`${rel(file)}: an export that build.mjs cannot read`);
    for (const [, def, fn, decl, list, ns, star] of forms) {
      if (list !== undefined) {
        for (const n of listed(list, "given")) names.add(n);
      } else if (star) {
        for (const n of gives(resolve(star, file))) if (n !== "default") names.add(n);
      } else {
        names.add(def ?? fn ?? decl ?? ns);
      }
    }
    return names;
  };
  for (const [file, name, by] of takes) if (!gives(file).has(name)) missing.push(`${name} (imported by ${by} from ${rel(file)}, which does not export it)`);
  if (missing.length) fail(`the page would not load:\n  ${missing.join("\n  ")}`);

  for (const f of fs.readdirSync(dir, { recursive: true })) {
    if (f.endsWith(".js") && ![PASSKEY, STAND_IN, WALL].includes(f) && /navigator\??\.credentials/.test(fs.readFileSync(path.join(dir, f), "utf8"))) {
      fail(`${f} names navigator.credentials: only ${PASSKEY} may, behind ${STAND_IN} and ${WALL}, so that the page makes no passkey`);
    }
  }
  // A module runs after the modules that it imports, in their order: so the walls are up before any kit code runs.
  for (const [file, want] of [["pad-check.js", `./${STAND_IN}`], [STAND_IN, `./${WALL}`], [WALL, undefined]]) {
    const text = fs.readFileSync(path.join(dir, file), "utf8");
    const first = [...text.matchAll(FROM)][0]?.[3] ?? [...text.matchAll(DYNAMIC)][0]?.[1];
    if (first !== want) fail(`${file} must ${want ? `import ${want} first` : "import nothing"}, so that the passkey walls are up before any kit code runs`);
  }
  return seen.size;
}

function build(args, tmp) {
  if (args.from !== "npm" && args.from !== "local") fail(`--from ${args.from}: use npm or local`);
  if (args.from === "local" && (args.nanoterra || args.signin)) fail("--nanoterra and --signin are for --from npm");
  for (const v of [args.nanoterra, args.signin]) if (v !== undefined && !VERSION.test(v)) fail(`${v} is not a version (like 0.29.0)`);
  const out = path.resolve(args.out ?? path.join(HERE, "_site"));
  if (out === HERE || HERE.startsWith(out + path.sep)) fail(`--out ${out}: pick a folder of its own`);
  // The folder is emptied first: only a folder that is empty or holds an older build.
  if (fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(path.join(out, "pad-check/info.json"))) fail(`--out ${out}: not empty, and not a pad check build`);

  const src = args.from === "npm" ? fromNpm(args, tmp) : fromLocal();
  const versions = { nanoterra: readJson(path.join(src.nanoterra, "package.json")).version, signin: readJson(path.join(src.signin, "package.json")).version };
  const { html, imports } = pageHtml();
  // The site is built and checked in the scratch folder, and only then replaces the one in --out: a build that stops leaves the last one there.
  const work = path.join(tmp, "site");
  const site = path.join(work, "pad-check");
  fs.mkdirSync(site, { recursive: true });
  for (const f of ["pad-check.js", "no-passkey.js", "passkey-wall.js", "no-purse.js"]) fs.copyFileSync(path.join(HERE, f), path.join(site, f));
  fs.writeFileSync(path.join(site, "index.html"), html);
  fs.writeFileSync(path.join(site, "info.json"), JSON.stringify({ ...versions, from: args.from }) + "\n");
  fs.writeFileSync(path.join(work, "index.html"), ROOT_HTML);
  const files =
    copyKinds(path.join(src.nanoterra, "dist"), path.join(site, "kit/dist"), [".js"]) +
    copyKinds(path.join(src.nanoterra, "src"), path.join(site, "kit/src"), [".css", ".webp"]) +
    copyKinds(path.join(src.signin, "dist"), path.join(site, "signin/dist"), [".js"]);
  const modules = checkModules(site, html, imports);
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(work, out, { recursive: true });
  console.log(`pad check: @nano133/nanoterra ${versions.nanoterra} and @nano133/signin ${versions.signin} (${args.from}), ${files} kit files, ${modules} modules`);
  const shown = path.relative(process.cwd(), out);
  console.log(`pad check: built in ${shown.startsWith("..") ? out : shown || "."}`);
}

const { values } = parseArgs({ options: { from: { type: "string", default: "npm" }, out: { type: "string" }, nanoterra: { type: "string" }, signin: { type: "string" } } });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pad-check-"));
try {
  build(values, tmp);
} catch (e) {
  if (!(e instanceof Stop)) throw e;
  console.error(`pad check: ${e.message}`);
  process.exitCode = 1;
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
