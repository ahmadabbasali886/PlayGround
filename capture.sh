#!/usr/bin/env bash
set -euo pipefail

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory}"
RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
# The runtime capture helper opens CAPTURE_URL verbatim, waits for load/fonts and
# a visible canvas, captures desktop/mobile PNGs, and closes its own browser.
# Enable its strict page-error checks and explicitly start the game for evidence.
CAPTURE_STRICT=1 \
CAPTURE_READY_SELECTOR="body canvas#c" \
CAPTURE_START_SELECTOR="#play" \
/usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
