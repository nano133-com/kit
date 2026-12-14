#!/usr/bin/env node
// Each package ships its own AGENTS.md on npm, so a coding agent finds the rules in the project it works in
// (node_modules/@nano133/<name>/AGENTS.md), with no visit to a website. The one source is the root AGENTS.md: a
// package's file is its part of it, with paths counted from the package's folder.
//
//   node scripts/agents-md.mjs          writes packages/<name>/AGENTS.md
//   node scripts/agents-md.mjs --check  fails when a file differs from the root's part (`npm test` runs it)

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "AGENTS.md"), "utf8");

/** The root file's parts by package name: "## Title (`@nano133/name`)" to the next "## ". */
const parts = new Map();
for (const part of source.split(/^(?=## )/m)) {
  const name = /^## .*\(`(@nano133\/[a-z0-9-]+)`\)\n/.exec(part)?.[1];
  if (name) parts.set(name, part.trim());
}

const fileFor = (dir, name) => {
  const part = parts.get(name);
  if (!part) throw new Error(`the root AGENTS.md has no part for ${name}: add "## <Title> (\`${name}\`)"`);
  return `# AGENTS.md

Instructions for AI coding agents (Codex, Gemini, Claude Code and others) that use
\`${name}\` in a website. This file is in the npm package
(\`node_modules/${name}/AGENTS.md\`). Its paths start at the package's folder.

<!-- Made by scripts/agents-md.mjs from the root AGENTS.md of nano133-com/kit. Edit that file, not this one. -->

${part.replaceAll(`packages/${dir}/`, "")}

## More

- The rules for every package of the kit: https://github.com/nano133-com/kit/blob/main/AGENTS.md
- Every specification and guide of nano133.com in one file: https://nano133.com/llms-full.txt
`;
};

const check = process.argv.includes("--check");
let stale = 0;
for (const dir of readdirSync(join(root, "packages")).sort()) {
  const pkgPath = join(root, "packages", dir, "package.json");
  if (!existsSync(pkgPath)) continue;
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const path = join(root, "packages", dir, "AGENTS.md");
  const text = fileFor(dir, pkg.name);
  if (!check) {
    writeFileSync(path, text);
    console.log(`wrote packages/${dir}/AGENTS.md`);
    continue;
  }
  const problems = [];
  if (!existsSync(path) || readFileSync(path, "utf8") !== text) problems.push("differs from the root AGENTS.md: run `node scripts/agents-md.mjs`");
  if (!pkg.files?.includes("AGENTS.md")) problems.push('package.json "files" does not name AGENTS.md, so npm would leave it out');
  if (text.includes("packages/")) problems.push("names a path of another package, which is not in this package on npm");
  for (const p of problems) console.error(`packages/${dir}/AGENTS.md: ${p}`);
  stale += problems.length;
}
if (check) {
  if (stale) process.exit(1);
  console.log("agents-md: every package's AGENTS.md is its part of the root file");
}
