#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo "Runtime .env is missing. Run scripts/bootstrap-local.sh first." >&2
  exit 1
fi

docker compose up -d --force-recreate backend frontend
