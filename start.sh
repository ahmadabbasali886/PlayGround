#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "$0")" && pwd)}"
PORT="${PORT:-3000}"
DIST_DIR="$PROJECT_DIR/dist"
META_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"

cd "$PROJECT_DIR"
/usr/bin/time -p test -f public/index.html
/usr/bin/time -p mkdir -p "$DIST_DIR" "$META_DIR"
# This project is dependency-free static HTML/JS; copying its entry point is the build.
/usr/bin/time -p cp public/index.html "$DIST_DIR/index.html"
PROJECT_DIR="$PROJECT_DIR" DIST_DIR="$DIST_DIR" META_DIR="$META_DIR" /usr/bin/time -p node -e '
const fs = require("node:fs");
fs.writeFileSync(`${process.env.META_DIR}/deployment-output.json`, JSON.stringify({
  project: process.env.PROJECT_DIR,
  directory: process.env.DIST_DIR
}));
'

export PORT DIST_DIR
/usr/bin/time -p node -e '
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(process.env.DIST_DIR);
const mime = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  let requested;
  try { requested = decodeURIComponent(new URL(req.url, "http://localhost").pathname); }
  catch { res.writeHead(400).end("Bad request"); return; }
  let file = path.resolve(root, `.${requested}`);
  if (file !== root && !file.startsWith(`${root}${path.sep}`)) { res.writeHead(403).end("Forbidden"); return; }
  try {
    if (fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    const body = fs.readFileSync(file);
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(body);
  } catch { res.writeHead(404).end("Not found"); }
});
server.listen(Number(process.env.PORT), "0.0.0.0", () => console.log(`Static game ready on port ${process.env.PORT}`));
'
