#!/usr/bin/env bash
# Starts the backend and the frontend for development. Ctrl+C stops both.
# Use another backend port with: BACKEND_PORT=8010 ./dev.sh
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d backend/.venv ]; then
  python3 -c 'import sys; sys.exit(sys.version_info < (3, 11))' || {
    echo "Python 3.11 or newer is needed." >&2
    exit 1
  }
  python3 -m venv backend/.venv
  backend/.venv/bin/pip install -r backend/requirements.txt
fi
[ -d frontend/node_modules ] || (cd frontend && npm ci)

# backend/app/config.py decides the address. Vite needs the port for its proxy.
address="$(cd backend && .venv/bin/python -c 'from app.config import HOST, PORT; print(HOST, PORT)')"
read -r BACKEND_HOST BACKEND_PORT <<<"$address"
export BACKEND_PORT

if lsof -nP -iTCP:"$BACKEND_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $BACKEND_PORT is already in use. Try: BACKEND_PORT=8010 ./dev.sh" >&2
  exit 1
fi

trap 'kill $(jobs -p) 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# The video stream never ends by itself, so shutdown only waits 1 s for it.
(cd backend && exec .venv/bin/uvicorn app.main:app --reload --timeout-graceful-shutdown 1 --host "$BACKEND_HOST" --port "$BACKEND_PORT") &
(cd frontend && exec node_modules/.bin/vite) &
wait
