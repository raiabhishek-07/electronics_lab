# Seko Labs Circuit Studio (`web/`)

Production **Next.js (App Router + TypeScript + Tailwind CSS v4)** web platform for **Seko Labs**, built on the C++17 / SDL3 WebAssembly simulation and PCB core (`../engine/`).

## Directory Organization

```text
web/
├── scripts/
│   └── sync-assets.mjs             # Syncs ../assets/ and wasm-shell/ into public/
├── wasm-shell/                     # Emscripten WASM HTML/JS host shells (app/ & embed/)
└── src/
    ├── config/
    │   └── site.ts                 # Centralized Seko Labs branding, navigation & URLs
    ├── types/
    │   └── dez.ts                  # Zod runtime schemas & TS types for .dez / .dezpart
    ├── lib/
    │   ├── dez/                    # Validator, BOM summarizer, #d= DEFLATE codec, examples, tests
    │   ├── engine/                 # CircuitEngineAdapter boundary, WasmIframeAdapter, status & tests
    │   └── storage/                # ProjectRepository boundary & IndexedDB BrowserProjectRepository
    ├── components/
    │   ├── layout/                 # SiteHeader, SiteFooter
    │   ├── studio/                 # WasmEditorHost, DesignInspectorModal
    │   └── workspace/              # ProjectWorkspace
    └── app/                        # Pages (/, /editor, /projects, /docs), SEO (robots, sitemap),
                                    # error/loading/404 boundaries, API (/api/health, /api/examples/[index])
```

## Verification & Build Commands

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run start
```
