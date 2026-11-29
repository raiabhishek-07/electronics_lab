# Builds the C++ engine to WebAssembly (Emscripten) and installs it into web/public/wasm/app/
# Prerequisites: Emscripten SDK activated in PATH (emcmake / emcc), git, cmake
$ErrorActionPreference = "Stop"

$EngineRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$RepoRoot = Resolve-Path (Join-Path $EngineRoot "..")
Push-Location $EngineRoot
try {
    if (-not (Get-Command emcmake -ErrorAction SilentlyContinue)) {
        throw "emcmake was not found in PATH. Install and activate emsdk first (https://emscripten.org)."
    }

    if (-not (Test-Path "external/SDL")) {
        git clone --depth 1 -b release-3.4.x https://github.com/libsdl-org/SDL.git external/SDL
    }
    if (-not (Test-Path "external/SDL_ttf")) {
        git clone --depth 1 --recursive --shallow-submodules -b release-3.2.x https://github.com/libsdl-org/SDL_ttf.git external/SDL_ttf
    }

    if (Get-Command ninja -ErrorAction SilentlyContinue) {
        emcmake cmake -S . -B build-web -G Ninja -DCMAKE_BUILD_TYPE=Release
    } else {
        emcmake cmake -S . -B build-web -DCMAKE_BUILD_TYPE=Release
    }
    cmake --build build-web --parallel

    $TargetDir = Join-Path $RepoRoot "web\public\wasm\app"
    New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
    Copy-Item "build-web\designElectronics.js" $TargetDir -Force
    Copy-Item "build-web\designElectronics.wasm" $TargetDir -Force
    Copy-Item "build-web\designElectronics.data" $TargetDir -Force

    Push-Location (Join-Path $RepoRoot "web")
    node scripts/sync-assets.mjs
    Pop-Location

    Write-Host "WASM build ready in web/public/wasm/app/" -ForegroundColor Green
} finally {
    Pop-Location
}
