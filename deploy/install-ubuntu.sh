#!/usr/bin/env bash
set -euo pipefail

# Run from the extracted SchoolTime project directory on Ubuntu Server 22.04/24.04.
sudo apt update
sudo apt install -y curl ca-certificates build-essential nginx
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt install -y nodejs
fi

npm install
cp -n .env.example .env || true
npx prisma generate
npx prisma db push
npm run build

echo "Build completed. Configure deploy/schooltime.service and deploy/nginx-schooltime.conf."
echo "Do not expose port 3000 directly to the internet; use Nginx and HTTPS."
