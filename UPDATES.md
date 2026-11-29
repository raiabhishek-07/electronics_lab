# Seko Labs Circuit Studio — Production Update Checklist

This document tracks production updates for **Seko Labs Circuit Studio** (`web/` + `engine/` + `assets/`).

> **Explicit Scope Decisions (Not Included):**
> - No user authentication / accounts
> - No cloud storage / remote database (designs stay offline in browser IndexedDB + `.dez` files)
> - No AI assistants

---

## Completed Updates

### 1. Rebranded C++ / WASM Core Strings to Seko Labs
- Updated [engine/src/app.cpp](engine/src/app.cpp) (`SDL_SetAppMetadata`, window title, `showAbout`), [engine/src/panels.cpp](engine/src/panels.cpp), [engine/src/panels_video.cpp](engine/src/panels_video.cpp), and [engine/src/web.cpp](engine/src/web.cpp) (`kWebBase`, embed tooltips, embed iframe title).
- Kept `.dez` format identifiers (`"designElectronics"`) unchanged for full file compatibility.

### 2. Seko Labs Brand Icons & OpenGraph Assets
- Created Seko Labs vector mark [assets/icons/logo.svg](assets/icons/logo.svg) and generated `favicon.png`, `apple-touch-icon.png`, and `social-preview.png` synced into `web/public/assets/`.

### 3. Live WASM ↔ React Document Sync (`postMessage`)
- Exported `_de_web_get_design` and `_de_web_load_json` in [engine/src/web.cpp](engine/src/web.cpp) and [engine/CMakeLists.txt](engine/CMakeLists.txt).
- Added same-origin `postMessage` bridge (`seko:wasm-ready`, `seko:get-design`, `seko:load-design`) in [web/wasm-shell/app/loader.js](web/wasm-shell/app/loader.js) and [web/src/components/studio/WasmEditorHost.tsx](web/src/components/studio/WasmEditorHost.tsx) so live canvas edits save into local IndexedDB Workspace.

### 4. Browser Hardware Serial Monitor (WebSerial)
- Added [web/src/components/studio/WebSerialMonitor.tsx](web/src/components/studio/WebSerialMonitor.tsx) (`navigator.serial`) so users can connect over USB directly from Chromium browsers without servers or accounts.

### 5. Security Hardening, Rate Limiting & Production Containerization
- Added Emscripten-compatible `Content-Security-Policy` (`'wasm-unsafe-eval'`), `Permissions-Policy` (`serial=(self)`), `Strict-Transport-Security`, `X-Frame-Options: SAMEORIGIN`, and `output: "standalone"` in [web/next.config.ts](web/next.config.ts).
- Added sliding-window rate limiter [web/src/lib/security/rateLimit.ts](web/src/lib/security/rateLimit.ts) applied to `/api/health` and `/api/examples/[index]`, with Vitest coverage.
- Added [web/Dockerfile](web/Dockerfile), [web/.dockerignore](web//.dockerignore), [web/.env.example](web/.env.example), structured client error telemetry hook in [web/src/app/error.tsx](web/src/app/error.tsx), and updated [.github/workflows/pages.yml](.github/workflows/pages.yml).

### 6. Self-Hosted WebAssembly Engine Compiled
- Compiled `engine/` with Emscripten (`emsdk 7.0.1`) via [engine/scripts/build-wasm.ps1](engine/scripts/build-wasm.ps1) (adding missing `#include <cstdlib>` headers for strict LLVM `libc++`).
- Generated `designElectronics.js`, `designElectronics.wasm`, and `designElectronics.data` in `web/public/wasm/app/` (`localWasmReady: true`).
- Removed all upstream `rorretbolt.github.io` CSP/fallback references so Seko Labs runs 100% on `'self'`.

---

## Remaining / Optional Items

- **Custom Screenshots (`assets/img/*.webp`):** Optionally re-capture screenshots/videos from the Seko Labs branded studio build.
- **Playwright Browser E2E Suite:** Optional headless Chromium E2E test suite if full browser UI automation is desired in CI.
