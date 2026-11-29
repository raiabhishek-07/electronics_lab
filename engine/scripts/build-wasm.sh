#!/usr/bin/env bash
set -euo pipefail

ENGINE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$ENGINE_ROOT/.." && pwd)"
cd "$ENGINE_ROOT"

if ! command -v emcmake >/dev/null 2>&1; then
  echo "Error: emcmake not found in PATH. Activate emsdk first." >&2
  exit 1
fi

if [ ! -d external/SDL ]; then
  git clone --depth 1 -b release-3.4.x https://github.com/libsdl-org/SDL.git external/SDL
fi
if [ ! -d external/SDL_ttf ]; then
  git clone --depth 1 --recursive --shallow-submodules -b release-3.2.x https://github.com/libsdl-org/SDL_ttf.git external/SDL_ttf
fi

emcmake cmake -S . -B build-web -DCMAKE_BUILD_TYPE=Release
cmake --build build-web --parallel

mkdir -p "$REPO_ROOT/web/public/wasm/app"
cp build-web/designElectronics.js build-web/designElectronics.wasm build-web/designElectronics.data "$REPO_ROOT/web/public/wasm/app/"

(cd "$REPO_ROOT/web" && node scripts/sync-assets.mjs)
echo "WASM build ready in web/public/wasm/app/"
