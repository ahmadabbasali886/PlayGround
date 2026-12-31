#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${RUNTIME_DIR:?RUNTIME_DIR must point to the worker runtime}"
: "${CAPTURE_URL:?CAPTURE_URL must be the exact preview URL to capture}"
: "${CAPTURE_DIR:?CAPTURE_DIR must be the evidence output directory}"

CAPTURE_READY_SELECTOR="${CAPTURE_READY_SELECTOR:-#start}" \
  /usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
