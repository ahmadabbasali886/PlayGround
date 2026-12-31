#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${RUNTIME_DIR:?RUNTIME_DIR must point to the worker runtime}"
: "${CAPTURE_URL:?CAPTURE_URL must be the exact preview URL to capture}"
: "${CAPTURE_DIR:?CAPTURE_DIR must be the evidence output directory}"
case "$CAPTURE_URL" in
  https://*|http://*) ;;
  *) echo "CAPTURE_URL must be an absolute HTTP(S) URL." >&2; exit 1 ;;
esac
/usr/bin/time -p test -f "$RUNTIME_DIR/scripts/default-capture.mjs"
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
CAPTURE_READY_SELECTOR='#game' \
CAPTURE_START_SELECTOR='#play' \
CAPTURE_STRICT=1 \
  /usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
