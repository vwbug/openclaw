#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Load repo .env so OPENCLAW_CONFIG_DIR matches Docker bind mounts (tool-trace.jsonl lives there).
if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi
# Prefer explicit viewer dir; else follow OPENCLAW_CONFIG_DIR/logs (same as gateway in compose).
export OPENCLAW_LOG_VIEWER_DIR="${OPENCLAW_LOG_VIEWER_DIR:-${OPENCLAW_CONFIG_DIR:+$OPENCLAW_CONFIG_DIR/logs}}"

PORT="${OPENCLAW_LOG_VIEWER_PORT:-4891}"
PIDS=""

if command -v lsof >/dev/null 2>&1; then
  PIDS="$(lsof -ti tcp:"$PORT" -sTCP:LISTEN 2>/dev/null || true)"
fi

if [[ -z "$PIDS" ]] && command -v pgrep >/dev/null 2>&1; then
  PIDS="$(pgrep -f "node scripts/log-viewer.mjs" || true)"
fi

if [[ -n "$PIDS" ]]; then
  echo "Stopping existing OpenClaw log viewer process(es): $PIDS"
  kill $PIDS
  sleep 1
fi

exec node scripts/log-viewer.mjs
