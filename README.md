<p align="center"><img src="assets/video/555-blinker.gif" width="720" alt="A 555 timer blinking an LED on a virtual breadboard in the designElectronics simulator"></p>

# designElectronics (Web Edition)

**A free breadboard, schematic, and PCB designer for the browser.**

- **Breadboard → schematic → PCB.** All three views stay linked, and you can export Gerber files ready for any PCB fab.
- **Live simulation.** 555s blink, LEDs glow, and meters read volts. Arduino and ESP32 sketches run line by line.
- **Free, offline-capable, no account.** A design is one `.dez` JSON file you can store in the browser workspace or share anywhere. MIT licensed.

## Folder Organization

Everything is grouped into three clean directories:

```text
web/      All website-related code (Next.js App Router, UI, API routes, WASM host shell, tests)
engine/   All background/core engine code (C++17 src/, parts/, cmake/, third_party/, CMakeLists.txt, build-wasm scripts)
assets/   All static assets (fonts/, icons/, img/, video/, examples/*.dez)
```

## Quick Start (Next.js Web App)

```sh
cd web
npm install
npm run dev
```

Open `http://localhost:3000`:
- `/` — Product overview & showcase
- `/editor` — WebAssembly Studio host
- `/projects` — Browser Workspace (IndexedDB storage, `.dez` import/export, BOM viewer, `#d=` share link generator)
- `/docs` — Documentation

### Verification

```sh
cd web
npm run typecheck
npm run lint
npm test
npm run build
```

## Building the Background C++ Core to WebAssembly (Optional)

With Emscripten (`emsdk`) activated:

```powershell
# Windows
.\engine\scripts\build-wasm.ps1
```

```sh
# macOS / Linux
./engine/scripts/build-wasm.sh
```

This compiles `engine/` to `designElectronics.js`, `designElectronics.wasm`, and `designElectronics.data` inside `web/public/wasm/app/`.

## License

Code: MIT, © 2026 Nesara Hippla (see [LICENSE](LICENSE)). Fonts: SIL Open Font License 1.1 (see [assets/fonts/OFL.txt](assets/fonts/OFL.txt)).
