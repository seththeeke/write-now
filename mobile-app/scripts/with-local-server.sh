#!/bin/bash
# Runs a command while the backend local server answers on port 4000 with the ci preset,
# then stops the server whether the command passed or not (mobile-app/README.md section 3).
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOG="${TMPDIR:-/tmp}/writenow-local-server.log"

(cd "$ROOT/backend" && APP_PRESET=ci APP_PORT=4000 exec npx tsx src/local/start.ts) >"$LOG" 2>&1 &
SERVER=$!
trap 'kill "$SERVER" 2>/dev/null; wait "$SERVER" 2>/dev/null' EXIT

for _ in $(seq 1 60); do
  if curl -fsS -m 2 http://localhost:4000/v1/health >/dev/null 2>&1; then break; fi
  if ! kill -0 "$SERVER" 2>/dev/null; then echo "local server exited; see $LOG"; exit 1; fi
  sleep 0.5
done
curl -fsS -m 2 http://localhost:4000/v1/health >/dev/null || { echo "local server did not answer; see $LOG"; exit 1; }

"$@"
