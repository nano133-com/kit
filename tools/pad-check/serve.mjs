// Serves the pad check's site (build.mjs writes it) on this computer, on 127.0.0.1 only. No package, no network.
//
//   node tools/pad-check/build.mjs --from local && node tools/pad-check/serve.mjs
//
// Then open http://127.0.0.1:8934/. Ctrl-C stops it. PORT=<port> picks another port; --dir <folder> serves a build in another folder.
//
// A tablet reaches it through a tunnel that sends the Host 127.0.0.1:<port>, for example
//   cloudflared tunnel --url http://127.0.0.1:8934 --http-host-header 127.0.0.1:8934
// Every address in the page is relative and its policy says 'self', so the page works at the tunnel's https address too.

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { values: args } = parseArgs({ options: { dir: { type: "string" } } });
const SITE = path.resolve(args.dir ?? path.join(HERE, "_site"));
const PORT = Number(process.env.PORT || 8934);
const HOST = "127.0.0.1";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webp": "image/webp", ".json": "application/json" };

if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`PORT ${process.env.PORT}: use a port from 1024 to 65535`);
if (!fs.existsSync(path.join(SITE, "pad-check/info.json"))) {
  console.error(`No pad check build in ${SITE}. Run: node tools/pad-check/build.mjs --from local (after npm run build), or --from npm`);
  process.exit(1);
}
const REAL = fs.realpathSync(SITE);

/**
 * The file for an address, with its bytes, or null: a file of a known kind in the site's folder, never outside it (no link leads out). A folder
 * gives its index.html. Any error of the file system is null too (a name too long for it, a file that a new build took away): it never stops the
 * server.
 */
function fileFor(pathname) {
  try {
    let file = path.resolve(SITE, "." + pathname);
    if (pathname.endsWith("/")) file = path.join(file, "index.html");
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (!stat || !fs.realpathSync(file).startsWith(REAL + path.sep)) return null;
    if (stat.isDirectory()) return { folder: true };
    if (!stat.isFile() || !TYPES[path.extname(file)]) return null;
    return { file, body: fs.readFileSync(file) };
  } catch {
    return null;
  }
}

const server = http.createServer((req, res) => {
  const send = (status, type, body, more = {}) => {
    res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...more });
    res.end(req.method === "HEAD" ? undefined : body);
  };
  // This computer's own names only. A tunnel must send the Host 127.0.0.1:<port> (cloudflared's --http-host-header); any other Host is refused, so a
  // web page whose name points at 127.0.0.1 cannot read this server.
  const host = req.headers.host ?? "";
  if (host !== `${HOST}:${PORT}` && host !== `localhost:${PORT}`) {
    return send(421, "text/plain", `Use http://${HOST}:${PORT}/ here, or a tunnel with --http-host-header ${HOST}:${PORT}\n`);
  }
  if (req.method !== "GET" && req.method !== "HEAD") return send(405, "text/plain", "GET only\n", { Allow: "GET, HEAD" });
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? "/", `http://${HOST}`).pathname);
  } catch {
    return send(400, "text/plain", "Bad address\n");
  }
  if (pathname.includes("\0")) return send(400, "text/plain", "Bad address\n");
  const found = fileFor(pathname);
  // A folder without its last slash: the page's relative addresses need it (GitHub Pages does the same).
  if (found?.folder) return send(301, "text/plain", "Moved\n", { Location: `./${encodeURIComponent(path.posix.basename(pathname))}/` });
  if (!found) return send(404, "text/plain", "Not found\n");
  const { body } = found;
  const type = TYPES[path.extname(found.file)];
  if (!type.startsWith("text/html")) return send(200, type, body);
  // The page's policy is in its meta tag (GitHub Pages sends no headers of a site's own); here it goes in the header too.
  const csp = body.toString("utf8").match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1];
  return send(200, type, body, csp ? { "Content-Security-Policy": csp } : {});
});

server.listen(PORT, HOST, () => {
  const info = JSON.parse(fs.readFileSync(path.join(SITE, "pad-check/info.json"), "utf8"));
  console.log(`Pad check: http://${HOST}:${PORT}/`);
  console.log(`@nano133/nanoterra ${info.nanoterra} and @nano133/signin ${info.signin} (${info.from})`);
  console.log(`Server pid ${process.pid}. Ctrl-C stops it.`);
});
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    server.closeAllConnections();
    server.close(() => process.exit(0));
  });
}
