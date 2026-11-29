# Seko Labs Circuit Studio — Production Architecture & Folder Guide

This repository is organized into **three clean pillars** for **Seko Labs**:

1. **`web/`** — Production Next.js web application (TypeScript, Tailwind CSS, Zod, Vitest, ESLint, SEO, CSP/security headers, rate limiting, standalone Docker build)
2. **`engine/`** — Background C++17 / SDL3 WebAssembly core (transient simulator, Arduino VM, 791-entry parts library, PCB autorouter, DRC, Gerber export)
3. **`assets/`** — All static assets (fonts, Seko Labs icons, screenshots, demo videos/GIFs, and sample `.dez` circuits)

---

## 1. Complete Folder Tree

```text
designElectronics-main/
├── .github/
│   └── workflows/pages.yml         # CI: compiles Emscripten WASM + verifies & builds Next.js app
├── .gitignore
├── README.md
├── code.md                         # This architecture & folder reference
├── UPDATES.md                      # Production checklist & scope decisions
├── CHANGES.md                      # Detailed log of all repository, C++, and web changes
├── LICENSE                         # MIT License (core engine)
│
├── web/                            # WEBSITE (Seko Labs Next.js App Router)
│   ├── package.json                # Next.js 16, React 19, Zod, Lucide, Tailwind CSS v4, Vitest, ESLint
│   ├── next.config.ts              # Standalone output, WASM rewrites, strict CSP & security headers
│   ├── Dockerfile                  # Multi-stage Node 22 standalone production image
│   ├── .dockerignore
│   ├── .env.example                # Environment variable template (NEXT_PUBLIC_SITE_URL, PORT)
│   ├── tsconfig.json               # Strict TypeScript (strict + noUncheckedIndexedAccess)
│   ├── eslint.config.mjs           # Next.js Core Web Vitals + TypeScript ESLint rules
│   ├── vitest.config.mjs           # Vitest unit test runner config
│   ├── scripts/sync-assets.mjs     # Single-source-of-truth asset & WASM shell sync into public/
│   ├── wasm-shell/                 # Emscripten HTML/JS shells (app/ & embed/) + postMessage bridge
│   └── src/
│       ├── config/site.ts          # Centralized Seko Labs branding, metadata & navigation
│       ├── types/dez.ts            # Zod schemas & TypeScript types for .dez & .dezpart
│       ├── lib/
│       │   ├── dez/                # validator.ts, codec.ts, examples.ts, __tests__/dez.test.ts
│       │   ├── engine/             # types.ts, wasmIframeAdapter.ts, wasmStatus.ts, __tests__/adapter.test.ts
│       │   ├── security/           # rateLimit.ts, __tests__/rateLimit.test.ts
│       │   └── storage/            # projectStore.ts (ProjectRepository + IndexedDB implementation)
│       ├── components/
│       │   ├── layout/             # SiteHeader.tsx, SiteFooter.tsx
│       │   ├── studio/             # WasmEditorHost.tsx, DesignInspectorModal.tsx, WebSerialMonitor.tsx
│       │   └── workspace/          # ProjectWorkspace.tsx
│       └── app/                    # /, /editor, /projects, /docs, error.tsx, not-found.tsx, loading.tsx,
│                                   # robots.ts, sitemap.ts, /api/health, /api/examples/[index]
│
├── engine/                         # BACKGROUND / CORE ENGINE (C++17 + Emscripten)
│   ├── CMakeLists.txt
│   ├── FILE_FORMAT.md
│   ├── scripts/build-wasm.{ps1,sh}
│   ├── cmake/embed_parts.cmake
│   ├── parts/
│   ├── third_party/
│   └── src/
│
└── assets/                         # ALL STATIC ASSETS
    ├── examples/
    ├── fonts/
    ├── icons/
    ├── img/
    └── video/
```
