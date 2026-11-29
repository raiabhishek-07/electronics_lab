# Documentation of All Changes — Seko Labs Circuit Studio

This document summarizes every structural, backend/engine, frontend, asset, security, and verification change made to transform the original `designElectronics` repository into the self-hosted **Seko Labs Circuit Studio** production web platform.

> **Scope Guardrails:** Per project requirements, this build intentionally includes **no user authentication**, **no cloud storage**, and **no AI assistants**. All circuit designs remain offline-first in the user's browser (IndexedDB / `localStorage`) and portable `.dez` JSON files.

---

## 1. Repository Cleanup & Three-Pillar Reorganization

### Removed Non-Web & Redundant Files
- Deleted native desktop, Android, iOS, macOS, and Linux packaging/installer files:
  - `platform/` (Android manifest snippet, Apple `.icns` / `Info.plist.in`, Linux `.desktop` / MIME XML)
  - `build/` (temporary Windows native desktop build output)
  - `.github/workflows/build.yml` and `.github/release-notes.md`
  - `docs/BUILDING.md`, `docs/index.html`, `docs/MCP.md`, `docs/.nojekyll`
  - `tools/` (datasheet/KiCad maintainer scripts), `tests/` (desktop CLI Python smoke tests), `CLA.md`, `CONTRIBUTING.md`, `.github/workflows/cla.yml`, and desktop icon PNGs (`icon_256.png`, `icon_512.png`, `icon_1024.png`).

### Reorganized Directory Layout
All remaining code and assets were consolidated into three purpose-built top-level directories:
- **`web/`** — All website-related code (Next.js App Router, TypeScript modules, WASM HTML/JS host shells, Vitest tests, Docker & CI configuration).
- **`engine/`** — All background C++17 / SDL3 / Emscripten engine code (`src/`, `parts/`, `cmake/`, `third_party/`, `CMakeLists.txt`, `FILE_FORMAT.md`, `scripts/build-wasm.{ps1,sh}`).
- **`assets/`** — All static media and data (`examples/*.dez`, `fonts/`, `icons/`, `img/`, `video/`).

---

## 2. C++17 / Emscripten WebAssembly Engine (`engine/`)

### CMake & Emscripten Build Updates
- **[engine/CMakeLists.txt](engine/CMakeLists.txt)**:
  - Removed `ANDROID`, `IOS`, `APPLE`, `WIN32`, `CURL`, and `platform/` install rules; updated font paths to `../assets/fonts/`.
  - Exported live-bridge C symbols (`_main`, `_de_web_opened`, `_de_web_get_design`, `_de_web_load_json`, `_free`) and runtime helpers (`FS`, `ccall`, `cwrap`, `UTF8ToString`, `callMain`).
- **[engine/scripts/build-wasm.ps1](engine/scripts/build-wasm.ps1)** & **[build-wasm.sh](engine/scripts/build-wasm.sh)**:
  - Added reproducible Emscripten build scripts (auto-selecting Ninja on Windows) that compile `engine/` into `web/public/wasm/app/designElectronics.{js,wasm,data}` and run `web/scripts/sync-assets.mjs`.
- **Standard C++ Header Fixes (`#include <cstdlib>`)**:
  - Added `#include <cstdlib>` to `agent.cpp`, `arduino.cpp`, `catalog.cpp`, `doc.cpp`, `export.cpp`, `main.cpp`, `panels.cpp`, `panels_code.cpp`, `partdata.cpp`, and `sim.cpp` for strict LLVM `libc++` compatibility under Emscripten 7.0.1.

### Seko Labs Rebranding & Live Bridge in C++
- **[engine/src/app.cpp](engine/src/app.cpp)**: Updated `SDL_SetAppMetadata`, window title, and `showAbout()` to **Seko Labs Circuit Studio** (preserving `.dez` format compatibility).
- **[engine/src/panels.cpp](engine/src/panels.cpp)** & **[engine/src/panels_video.cpp](engine/src/panels_video.cpp)**: Updated Help menu About label and exported video watermark text to **Seko Labs Circuit Studio**.
- **[engine/src/web.cpp](engine/src/web.cpp)**:
  - Changed `kWebBase` from the upstream GitHub Pages URL to `/wasm/` and updated embed iframe titles/tooltips to Seko Labs.
  - Added `de_web_get_design()` (serializes live in-memory `Document` JSON to JS) and `de_web_load_json(const char*)` (loads `.dez` JSON into the active studio without reloading WASM).

---

## 3. Seko Labs Brand Assets (`assets/`)

- **[assets/icons/logo.svg](assets/icons/logo.svg)**: Replaced with a custom geometric Seko Labs PCB trace/pad monogram SVG.
- Generated matching Seko Labs `favicon.png` (`64×64`), `apple-touch-icon.png` (`180×180`), and `social-preview.png` (`1200×630`) OpenGraph preview card.
- **[web/scripts/sync-assets.mjs](web/scripts/sync-assets.mjs)**: Automatically copies `assets/`, `web/wasm-shell/`, and `examples/*.dez` into `web/public/` on `npm run sync`, `npm run dev`, and `npm run build`, and writes `web/public/wasm/manifest.json` (`localWasmReady: true`).

---

## 4. Production Next.js Web Application (`web/`)

### Configuration, Schemas & Core Libraries
- **[web/src/config/site.ts](web/src/config/site.ts)**: Centralized `SITE_CONFIG` (company name `"Seko Labs"`, product name `"Seko Labs Circuit Studio"`, navigation links, `NEXT_PUBLIC_SITE_URL`).
- **[web/src/types/dez.ts](web/src/types/dez.ts)**: Strict TypeScript types and Zod schemas (`z.looseObject`) for `.dez` and `.dezpart` JSON files.
- **[web/src/lib/dez/validator.ts](web/src/lib/dez/validator.ts)**: Runtime validation (`parseDezDocument`, `parseDezPartFile`) and Bill of Materials / view summary extraction (`summarizeDezDocument`).
- **[web/src/lib/dez/codec.ts](web/src/lib/dez/codec.ts)**: RFC 1951 raw DEFLATE + base64url `#d=...` encoder/decoder compatible with `engine/src/web.cpp` and `loader.js`.
- **[web/src/lib/dez/examples.ts](web/src/lib/dez/examples.ts)**: Typed metadata for all 7 starter `.dez` circuits.
- **[web/src/lib/engine/](web/src/lib/engine/types.ts)**: `CircuitEngineAdapter` interface, `WasmIframeAdapter` (`/wasm/app/index.html` & `/wasm/embed/index.html`), and server WASM check (`hasLocalWasmBinary`).
- **[web/src/lib/storage/projectStore.ts](web/src/lib/storage/projectStore.ts)**: `ProjectRepository` interface implemented by `BrowserProjectRepository` (IndexedDB with automatic `localStorage` fallback).
- **[web/src/lib/security/rateLimit.ts](web/src/lib/security/rateLimit.ts)**: Sliding-window IP/route rate limiter used by API endpoints.

### Modular UI Components & Routes
- **Layout (`src/components/layout/`)**: [SiteHeader.tsx](web/src/components/layout/SiteHeader.tsx) (uses `useSyncExternalStore` for flicker-free theme persistence) and [SiteFooter.tsx](web/src/components/layout/SiteFooter.tsx).
- **Studio (`src/components/studio/`)**:
  - [WasmEditorHost.tsx](web/src/components/studio/WasmEditorHost.tsx): Same-origin `postMessage` bridge to [web/wasm-shell/app/loader.js](web/wasm-shell/app/loader.js) (`seko:wasm-ready`, `seko:get-design`, `seko:load-design`), example/view/simulate/viewer controls, `.dez` file upload, live save to IndexedDB Workspace, embed snippet copy, and fullscreen.
  - [DesignInspectorModal.tsx](web/src/components/studio/DesignInspectorModal.tsx): Offline BOM table, raw JSON viewer, and `#d=...` share link copier.
  - [WebSerialMonitor.tsx](web/src/components/studio/WebSerialMonitor.tsx): Client-side USB serial monitor via `navigator.serial`.
- **Workspace (`src/components/workspace/`)**: [ProjectWorkspace.tsx](web/src/components/workspace/ProjectWorkspace.tsx) for offline project management, starter circuit cloning, `.dez` import/download, BOM inspection, and launching directly into `/editor`.
- **Pages, Boundaries, SEO & API (`src/app/`)**:
  - Routes: `/`, `/editor`, `/projects`, `/docs`
  - Resilience & SEO: `error.tsx` (with structured `reportClientError`), `not-found.tsx`, `loading.tsx`, `robots.ts`, `sitemap.ts`
  - APIs: `/api/health` and `/api/examples/[index]` (Zod integer validation `0..6` + rate limiting)

### Security, Containerization & CI
- **[web/next.config.ts](web/next.config.ts)**:
  - `output: "standalone"`
  - Rewrites for `/wasm/app` and `/wasm/embed`
  - Strict headers: `Content-Security-Policy` (`'self'` + `'wasm-unsafe-eval'`, zero external origins), `Permissions-Policy` (`serial=(self)`), `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`.
- **[web/Dockerfile](web/Dockerfile)**, **[web/.dockerignore](web/.dockerignore)**, **[web/.env.example](web/.env.example)**, and **[.github/workflows/pages.yml](.github/workflows/pages.yml)**.

---

## 5. Verification Performed

- **Emscripten WASM Compile**: `.\engine\scripts\build-wasm.ps1` exited `0`, producing `designElectronics.js` (`171,420 B`), `designElectronics.wasm` (`4,734,184 B`), and `designElectronics.data` (`239,661 B`) in `web/public/wasm/app/` (`localWasmReady=true`).
- **TypeScript (`npm run typecheck`)**: `0` errors (`strict: true`, `noUncheckedIndexedAccess: true`).
- **ESLint (`npm run lint`)**: `0` errors, `0` warnings.
- **Vitest (`npm test`)**: `3` test files, `9/9` tests passed (`dez.test.ts`, `adapter.test.ts`, `rateLimit.test.ts`).
- **Production Build (`npm run build`)**: Succeeded cleanly with `Turbopack`.
- **Live `next start` Smoke Test**: Verified `HTTP 200` and security headers across `/`, `/editor`, `/projects`, `/docs`, `/robots.txt`, `/sitemap.xml`, `/wasm/app`, `/wasm/app/index.html`, `/wasm/embed/index.html`, `/wasm/app/loader.js`, `/wasm/app/designElectronics.{js,wasm,data}`, `/api/health` (`localWasmReady: true`), `/api/examples/4`, and `HTTP 400` on `/api/examples/99`.
