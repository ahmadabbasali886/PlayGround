#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR must point to the worker metadata directory}"
PORT="${PORT:-3000}"
/usr/bin/time -p test -f "$PROJECT_DIR/index.html"
/usr/bin/time -p test -f "$PROJECT_DIR/game.js"
[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT > 0 && PORT < 65536 )) || { echo "PORT must be between 1 and 65535." >&2; exit 1; }

BUILD_DIR="$PROJECT_DIR/dist"
/usr/bin/time -p mkdir -p "$BUILD_DIR" "$OPENCODE_WEB_DIR"
/usr/bin/time -p cp "$PROJECT_DIR/index.html" "$PROJECT_DIR/game.js" "$BUILD_DIR/"
PROJECT_DIR="$PROJECT_DIR" BUILD_DIR="$BUILD_DIR" OPENCODE_WEB_DIR="$OPENCODE_WEB_DIR" /usr/bin/time -p node --input-type=module -e 'import { mkdirSync, writeFileSync } from "node:fs"; import { resolve, join } from "node:path"; const project = resolve(process.env.PROJECT_DIR); const directory = resolve(process.env.BUILD_DIR); const metadata = resolve(process.env.OPENCODE_WEB_DIR); mkdirSync(metadata, { recursive: true }); writeFileSync(join(metadata, "deployment-output.json"), JSON.stringify({ project, directory }) + "\n");'
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$BUILD_DIR"
