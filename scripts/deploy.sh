#!/usr/bin/env bash
# Runs on the server from the repository root. Touches nothing outside this folder.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f .env ] || { echo "Missing .env with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY" >&2; exit 1; }

npm ci --no-audit --no-fund
npx tsc -b
# Build next to the live folder, so a failed build leaves the site as it was.
rm -rf dist.new
npx vite build --outDir dist.new
mkdir -p dist
# Old hashed assets stay, for tabs that are still open on the previous version.
mkdir -p dist.new/assets
cp -rn dist/assets/. dist.new/assets/ 2>/dev/null || true
rm -rf dist.old
mv dist dist.old
mv dist.new dist
echo "Deployed $(git rev-parse --short HEAD)"
