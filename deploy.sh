#!/usr/bin/env bash
set -euo pipefail
cd /opt/schooltime/schooltime

if ! git remote get-url origin >/dev/null 2>&1; then
  echo "No origin remote configured, skipping"
  exit 0
fi

git fetch origin main
LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)
if [ "${LOCAL}" != "${REMOTE}" ]; then
  git reset --hard origin/main
  docker compose up -d --build
  docker image prune -f
  echo "Deployed $(git rev-parse --short HEAD)"
else
  echo "No changes"
fi
