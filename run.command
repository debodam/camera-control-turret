#!/usr/bin/env bash
# Frees port 8000, then starts the app. Double-click it, or run ./run.command in Terminal.
# It must run in Terminal, because that is the app with camera permission.
set -euo pipefail
cd "$(dirname "$0")"

# 1. Free the port. Only Docker containers are stopped, never an unknown program.
containers="$(docker ps --quiet --filter publish=8000 2>/dev/null || true)"
if [ -n "$containers" ]; then
  echo "Stopping the Docker container on port 8000:"
  # shellcheck disable=SC2086
  docker stop $containers
fi
for port in 8000 5173; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN; then
    echo "Port $port is in use by the program above. If that's this app, it's already running: http://localhost:5173" >&2
    exit 1
  fi
done

# 2. Start the app.
echo "Starting the app: http://localhost:5173 (Ctrl+C stops it)"
exec ./dev.sh
