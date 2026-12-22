#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "[1/4] Building frontend..."
npm run build

echo "[2/4] Bundling Express backend server..."
mkdir -p desktop/dist-server
npx esbuild server.ts --bundle --platform=node --format=cjs --target=node20 --external:vite --outfile=desktop/dist-server/server.cjs

echo "[3/4] Copying dist to desktop/app-dist..."
rm -rf desktop/app-dist
cp -r dist desktop/app-dist

echo "[4/4] Building Electron Windows Portable + Setup EXE..."
cd "$ROOT_DIR/desktop"
npm install
npm run dist:all

echo "Done! Check desktop/release/ for AdPilot-Portable-1.0.0.exe and AdPilot-Setup-1.0.0.exe."
