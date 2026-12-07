#!/usr/bin/env bash
# Runs on the server from the repository root. Touches this folder and this app's service only.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] || { echo "Missing .env (copy .env.example and fill it in)" >&2; exit 1; }
setting() { sed -n "s/^$1=//p" .env | tail -n 1 | tr -d '\r'; }

# A Node 24 folder just for this app, so the server's default Node stays as it is.
NODE_DIR=$(setting NODE_DIR)
[ -z "$NODE_DIR" ] || export PATH="$NODE_DIR:$PATH"
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 24 ] || { echo "Node 24 or newer is required" >&2; exit 1; }

npm ci --no-audit --no-fund
npx tsc -b
# Build next to the live folder, so a failed build leaves the site as it was.
rm -rf dist.new
npx vite build --outDir dist.new
npm run db:migrate

mkdir -p dist
# Old hashed assets stay, for tabs that are still open on the previous version.
mkdir -p dist.new/assets
cp -rn dist/assets/. dist.new/assets/ 2>/dev/null || true
rm -rf dist.old
mv dist dist.old
mv dist.new dist

SERVICE=$(setting SERVICE_NAME)
SERVICE=${SERVICE:-campus-lost-found}
if [ "$(id -u)" = 0 ]; then systemctl restart "$SERVICE"; else sudo -n systemctl restart "$SERVICE"; fi

PORT=$(setting PORT)
curl --fail --silent --show-error --retry 10 --retry-delay 1 --retry-connrefused "http://127.0.0.1:${PORT:-3001}/api/health"
echo
echo "Deployed $(git rev-parse --short HEAD)"
