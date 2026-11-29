# Seko Labs Electronics Studio — Architecture & Migration Roadmap

> **Purpose:** Complete step-by-step execution track to evolve the current Seko Labs codebase (`web/`, `engine/`, `assets/`) into the browser-based **Electronics Engineering Development Environment (EDE)** combining 2D/3D circuit design, schematic capture, Blockly visual programming, Monaco C/C++ editing, analog + MCU + digital simulation, virtual laboratory instruments, interactive guided labs, and physical hardware compilation/flashing.
>
> **Non-Negotiable Product Constraints:**
> - **No Authentication / Accounts:** Zero sign-up gates, zero OAuth/JWT flows, zero user databases.
> - **No Cloud Storage or Backend Simulation Servers:** All projects, circuits, code, firmware, and simulations run locally in the user's browser (IndexedDB / OPFS + Web Workers / WebAssembly) with optional local hardware bridge execution on the user's own machine.
> - **No AI Assistants:** Zero LLM APIs, chat copilot widgets, or AI code/circuit generation features.

---

## 1. Current Verified Baseline vs. Target Vision

We are **not** starting from zero. Our existing repository already provides a working Next.js 16 frontend, a validated `.dez` project schema, IndexedDB persistence, a WebSerial monitor, and a compiled C++17/Emscripten WASM engine (`localWasmReady: true`).

| Capability Area | Current Verified Status | Target Seko Labs EDE Vision | Gap & Migration Strategy |
|---|---|---|---|
| **Frontend Shell & UI** | `web/` (Next.js 16.4.6 App Router, React 19.3.1, TS strict, Tailwind v4, Zod 4.6.7, Lucide, Vitest). `output: "standalone"` with `/api/health` and `/api/examples/[index]`. | Static-first Next.js + Tailwind + shadcn/ui + Zustand workspace shell hostable on CDN/Pages with zero required backend. | Add Zustand state stores, shadcn/ui primitives, split-pane studio shell; decide static-export compatibility (`public/examples/` JSON instead of `/api/examples/[index]`). |
| **Workspace Canvas (2D / Schematic / 3D)** | Entire interactive canvas currently lives inside an SDL3 `<canvas>` WASM iframe (`WasmEditorHost.tsx` via `postMessage`: `seko:get-design`, `seko:load-design`). | Independent native React layers: **2D Breadboard** (Konva.js / PixiJS), **Schematic Editor** (SVG), **3D Workspace** (Three.js + React Three Fiber). | Extract UI out of the monolithic iframe into React panels while keeping `CircuitEngineAdapter` (`wasm-iframe` -> `wasm-worker` / native JS) so old & new workspaces can coexist during migration. |
| **Data Model & Connectivity** | `.dez` JSON validated by Zod (`web/src/types/dez.ts`, `web/src/lib/dez/validator.ts`) + DEFLATE `#d=` URL codec (`web/src/lib/dez/codec.ts`) + C++ union-find netlist inside `engine/`. | Unified browser-side **Circuit Graph Model** (components, pins, union-find netlist, breadboard rail/strip rules, `.seko` ZIP bundle + `.dez` import/export). | Implement pure TypeScript netlist + union-find engine in a shared package; write lossless `.dez` ↔ unified circuit graph converter. |
| **Block Coding & C/C++ Editor** | Code editing only inside C++ SDL editor; no visual block coding in React. | **Google Blockly** (blocks → Arduino C++) + **Monaco Editor** (C/C++, syntax/diagnostics, bidirectional sync markers). | Embed Blockly + Monaco inside the Next.js workspace, writing directly to the local project virtual filesystem. |
| **Simulation Engines** | C++ engine already provides a **1 ms MNA analog/mixed transient solver** (`engine/src/sim.cpp`) + **interpreted Arduino C/C++ bytecode VM** (`engine/src/arduino.cpp`). | Three dedicated simulation tracks in Web Workers: **ngspice WASM** (analog SPICE), **Event-driven Digital** (logic/timing), **AVR8js** (compiled `.hex` machine-code MCU) + **ESP32 emulation** / behavioral MCU option. | Keep existing `engine/` C++ MNA + Arduino bytecode VM as our **Phase 1–3 bridge engine** (already works offline with zero server compiler!), then replace/augment per domain with Web Worker **AVR8js**, **ngspice WASM**, and **event-driven digital**. |
| **Universal Component Library** | `engine/parts/` + `.dezpart` schema + `FILE_FORMAT.md` behavioral `sim` models (`logic`, `opamp`, `555`, `mcu`, `reg`, `sensor`, etc.). | Modular `components/<id>/` directory (`manifest.json`, `schematic.svg`, `breadboard.svg`, `model.glb`, `footprint.json`, `simulation.ts`) + importers for Wokwi Elements, KiCad (`.kicad_sym`/`.kicad_mod`), Fritzing (`.fzp`/`.fzpz`). | Build component manifest schema + loader + build-time conversion tools (e.g., STEP → GLB, Fritzing/KiCad metadata extraction with license manifest tracking). |
| **Virtual Laboratory** | Basic probe/waveform features inside C++ WASM canvas only. | Dedicated **Virtual Lab** instruments bound to netlist nodes: **Oscilloscope**, **Multimeter**, **Function Generator**, **Bench Power Supply**, **Logic Analyzer**, plus guided **Interactive Labs**. | Stream time-series sample buffers from Simulation Web Worker via `SharedArrayBuffer` / batched `postMessage` into canvas/SVG instrument scopes and step-verified lab rubrics. |
| **Local Storage & Offline PWA** | `BrowserProjectRepository` (`web/src/lib/storage/projectStore.ts`) using raw IndexedDB (`designElectronics-workspace`) + `localStorage` fallback. | **Dexie.js** structured IndexedDB (`ElectronicsStudioDB`), **OPFS** for larger binary/3D/firmware assets, `.seko` archive export/import, and **PWA Service Worker** offline mode. | Migrate `BrowserProjectRepository` implementation behind the existing `ProjectRepository` interface to Dexie.js + OPFS without breaking existing saved `.dez` projects. |
| **Hardware Compile & Upload** | `WebSerialMonitor.tsx` (`navigator.serial` raw RX/TX console only). | **Local Hardware Bridge** (`127.0.0.1` Node.js/Rust daemon wrapping `arduino-cli`) + WebSerial **AVR STK500/Optiboot** `.hex` flasher + **`esptool-js`** ESP32 flasher. | Ship standalone open-source local bridge CLI/installer for compilation (`arduino-cli`) + direct browser flashing fallback where compiled `.hex`/`.bin` exists. |
| **Repository Organization** | Clean 3-folder layout: `web/`, `engine/`, `assets/`. | Scalable monorepo (`pnpm` workspaces + Turborepo): `apps/web`, `apps/hardware-bridge`, `packages/*`, `labs/*`. | Promote incrementally only once shared TypeScript packages (`circuit-core`, `component-library`, `simulation-core`) split out from `web/`. |

---

## 2. Key Architectural Decisions & Honest Technical Trade-Offs

Before writing code for Phase 1, lock these engineering decisions in:

### 2.1 Coexistence Strategy: Evolve, Don't Discard `engine/`
- Right now, `engine/src/sim.cpp` and `engine/src/arduino.cpp` give Seko Labs something rare: **zero-backend instant Arduino C++ execution** without requiring a server compiler or local CLI just to run a basic sketch.
- **Decision:** Do not delete `WasmEditorHost` or `engine/` on Day 1. Use `CircuitEngineAdapter` (`web/src/lib/engine/types.ts`) to transition gracefully:
  1. **Stage A (Current):** `wasm-iframe` (`WasmEditorHost.tsx`).
  2. **Stage B (Hybrid):** Native React UI (Monaco, Blockly, Component Palette, Virtual Lab scopes, 3D viewer) synchronized with headless/worker simulation and `.dez`/unified graph state.
  3. **Stage C (Full Native Studio):** Pure React + Konva/SVG/Three.js UI + Web Worker simulation orchestrator (`AVR8js` + `ngspice` WASM + Digital Event Engine).

### 2.2 Compiling Arduino/ESP32 C++ in a "Zero-Cloud-Server" Architecture
- **Crucial reality check:** `AVR8js` executes compiled AVR machine code (`.hex`), **not** raw `.ino`/`.cpp` source text, and full `avr-gcc` / `xtensa-esp32-elf-gcc` toolchains + Arduino core libraries are multi-hundred-MB binaries that do not run cleanly or fast inside standard browser storage alone.
- **How Seko Labs handles this with zero cloud servers:**
  1. **Zero-install browser mode:** Fast subset execution via our existing **Arduino bytecode VM** (`engine/src/arduino.cpp`) or Blockly-generated behavior for instant student onboarding + precompiled `.hex` demos in `AVR8js`.
  2. **Full C++ / Library / Hardware mode:** Optional **Local Hardware & Compiler Bridge** (`127.0.0.1` Node.js/Rust process running `arduino-cli` locally on the student/teacher machine) returning `.hex`/`.bin` to `AVR8js` or flashing directly over USB / WebSerial.
- **ESP32 Simulation Reality Check:** Running full QEMU Xtensa/RISC-V inside browser WASM is heavy (memory, binary size, Wi-Fi/BLE peripheral coverage) compared to `AVR8js`. Plan a **two-tier ESP32 path**:
  - Tier 1 (Immediate): Peripheral + Pin-state + C++/Arduino behavioral emulation (GPIO/PWM/ADC/I2C/SPI/OLED/UART) running smoothly in any browser.
  - Tier 2 (Advanced): Experimental WASM QEMU worker or optional local bridge QEMU runner for full ESP-IDF/FreeRTOS firmware binaries.

### 2.3 Hosting Mode: Static Export vs. `output: "standalone"`
- Currently `web/next.config.ts` uses `output: "standalone"` (Node server runtime) to serve `/api/health` and `/api/examples/[index]`.
- If Seko Labs deploys primarily to static edge hosting (Cloudflare Pages, GitHub Pages, S3/CDN) as envisioned:
  - Replace dynamic `/api/examples/[index]` fetches with static assets under `web/public/examples/` + `manifest.json`.
  - Keep `next.config.ts` clean so `output: "export"` works with `trailingSlash` and COOP/COEP headers (needed if `SharedArrayBuffer` is enabled for multi-threaded WASM engines like `ngspice` or QEMU) configured at the CDN/host layer.

### 2.4 Open-Source License Hygiene
Track license compatibility in every component `manifest.json` (`source`, `license`, `attribution`, `version`) before bundling external assets:
- **Permissive (Safe for commercial/proprietary bundling):** MIT / Apache-2.0 / BSD (`Next.js`, `Konva`, `Three.js`, `Blockly`, `Monaco`, `AVR8js`, `Wokwi Elements`, `Dexie.js`, `Zustand`, `esptool-js`).
- **Share-Alike / Copyleft (Requires compliance isolation or attribution):**
  - **Fritzing parts / KiCad symbols:** Usually CC-BY-SA 4.0 / CERN-OHL / KiCad exceptions — verify each part pack and attribute properly.
  - **ngspice (Modified BSD / mixed SPICE legacy) & QEMU (GPLv2):** Load cleanly as isolated WASM artifacts/subprocesses with required source-availability notices if redistributed; **do not** statically link GPL code into proprietary closed-source JS bundles without meeting license obligations.

---

## 3. Target Monorepo Architecture (End-State)

Once shared packages separate from `web/`, organize the workspace cleanly under `pnpm` + Turborepo:

```text
seko-labs-studio/
├── apps/
│   ├── web/                        # Evolved from current web/ (Next.js App Router, React, Tailwind, shadcn/ui, PWA)
│   └── hardware-bridge/            # Local Node.js/Rust daemon wrapping arduino-cli + serial discovery (127.0.0.1)
├── packages/
│   ├── circuit-core/               # Unified circuit graph, union-find netlist engine, .dez <-> .seko codecs
│   ├── component-library/          # Universal manifest schema, KiCad/Fritzing/Wokwi importers, asset registry
│   ├── editor-2d/                  # Konva.js breadboard workspace, wire routing, snap rules
│   ├── editor-schematic/           # SVG schematic capture, pin labels, ERC checks
│   ├── editor-3d/                  # Three.js / React Three Fiber workspace + GLB loader
│   ├── code-blockly/               # Google Blockly custom electronics/Arduino toolbox + C++ generator
│   ├── code-monaco/                # Monaco C/C++ editor, diagnostics, Arduino/ESP32 templates
│   ├── sim-orchestrator/           # Web Worker coordinator + SharedArrayBuffer / message bus
│   ├── sim-analog/                 # ngspice WASM bridge + fallback MNA solver
│   ├── sim-digital/                # Event-driven logic & timing simulator
│   ├── sim-mcu/                    # AVR8js runner + Arduino VM fallback + ESP32 emulator adapter
│   ├── virtual-lab/                # Oscilloscope, multimeter, function generator, logic analyzer UI
│   ├── hardware-flash/             # WebSerial STK500/Optiboot + esptool-js + Local Bridge client
│   └── storage-local/              # Dexie.js ElectronicsStudioDB + OPFS + .seko ZIP packager
├── engine/                         # Preserved C++/SDL3/Emscripten legacy & reference MNA/Arduino VM
├── assets/                         # Brand icons, fonts, verified sample .dez/.seko starter circuits
└── labs/                           # Structured curriculum JSON packs (LED blink -> PWM -> I2C -> robotics)
```

---

## 4. Phased Execution Track (Current Baseline → Full EDE)

### Phase 0 — Monorepo, Hosting Alignment & Shared Data Foundation
**Goal:** Establish workspace infrastructure, clean state management, Dexie storage, and unified circuit graph **without breaking** the existing `/editor`, `/projects`, or `/wasm/app` experience.

- **Deliverables:**
  1. Introduce **Zustand** store architecture (`circuitStore`, `uiStore`, `codeStore`, `simStore`, `labStore`) inside `web/` (or `packages/circuit-core`).
  2. Define the **Unified Circuit Model** (`ComponentInstance`, `PinRef`, `WireSegment`, `Net`, `BreadboardGrid`) plus lossless converters to/from existing `.dez` Zod schemas (`web/src/types/dez.ts`).
  3. Implement pure TypeScript **Union-Find Netlist Engine** supporting component pins, wire junctions, power/ground rails, and breadboard 5-hole terminal strip continuity.
  4. Upgrade `BrowserProjectRepository` (`web/src/lib/storage/projectStore.ts`) to **Dexie.js (`ElectronicsStudioDB`)** storing `projects`, `circuits`, `components`, `wires`, `source_files`, `block_workspaces`, and `firmware` tables, plus `.seko` ZIP export/import (`jszip`).
  5. Convert example fetching to static JSON (`web/public/examples/`) so `web/next.config.ts` supports clean static export (`output: "export"`) as an option alongside Docker `standalone`.
- **Exit Criteria:**
  - Existing 7 `.dez` example files load into the new TypeScript netlist engine with 100% verified net equivalence (`vitest` unit tests passing).
  - Projects persist across reloads in Dexie IndexedDB and export/import as `.seko` files.

---

### Phase 1 — Universal Component Library & Asset Pipeline
**Goal:** Establish one canonical component format connecting 2D breadboard, schematic, 3D GLB, pins, and simulation models—plus import tooling for open hardware ecosystems.

- **Deliverables:**
  1. Define `components/<id>/manifest.json` specification (`id`, `name`, `category`, `version`, `properties`, `pins[]`, `assets: { schematic, breadboard, model3d }`, `simulation: { engine, type, spiceModel }`, `license`, `attribution`).
  2. Build initial **Core Starter Set (20+ components)** matching early labs:
     - Passive & Power: Resistor (dynamic color bands), Capacitor, Potentiometer, Pushbutton, Slide Switch, Half-Size Breadboard, 9V/5V Power Rail.
     - Active & Display: LED (Red/Green/Blue/RGB), 7-Segment, 16x2 I2C LCD, Buzzer, NPN Transistor, MOSFET, Diode.
     - Controllers & Sensors: Arduino Uno R3, ESP32 DevKit, HC-SR04 Ultrasonic, DHT22, LDR Photoresistor, Servo Motor.
  3. Integrate **Wokwi Elements** for high-craft Arduino/LED/sensor SVG/web-component graphics alongside custom SVGs.
  4. Build CLI import scripts (`scripts/importers/`) for:
     - **KiCad** `.kicad_sym` / `.kicad_mod` → `schematic.svg` + pin table.
     - **Fritzing** `.fzp` / `.fzpz` → `breadboard.svg` + connector mapping.
     - **STEP → GLB** optimization pipeline (CAD/KiCad 3D → compressed `.glb` with Three.js pin anchor coordinates).
- **Exit Criteria:**
  - Every starter component renders identically from one `manifest.json` in Breadboard preview, Schematic preview, Property Inspector, and Netlist Pin Resolver.

---

### Phase 2 — Native 2D Breadboard & Schematic Editors (Replacing Iframe Canvas)
**Goal:** Deliver responsive, crisp, browser-native 2D circuit and schematic design directly in Next.js without depending on the SDL iframe for authoring.

- **Deliverables:**
  1. **2D Breadboard Workspace (`editor-2d` via Konva.js):**
     - Pan/zoom, grid & breadboard-hole snapping, component rotation/mirroring, dynamic resistor color-band rendering, orthogonal/curved colored jumper wires, rubber-band drag, undo/redo history stack.
     - Live net highlighting on hover (hovering a breadboard row highlights all electrically connected holes & pins).
  2. **Schematic Editor (`editor-schematic` via SVG):**
     - Standard IEEE/IEC schematic symbols synchronized bidirectionally with the same `CircuitGraph` / netlist (placing/wiring in breadboard shows unrouted/rat's-nest or synced schematic nets, and vice versa).
     - Electrical Rules Check (ERC): short circuits (`VCC` ↔ `GND`), floating inputs, missing current-limiting resistor warnings.
  3. **UI Modernization:** Integrate **shadcn/ui** dockable studio layout (Left: searchable component palette; Center: 2D / Schematic / 3D tabs; Right: Code + Blockly + Virtual Lab; Bottom: Serial Monitor + Diagnostics).
- **Exit Criteria:**
  - User can wire `Arduino Uno -> Resistor -> LED -> GND` on the 2D breadboard, switch to Schematic view to inspect the circuit, and inspect live computed nets in real time.

---

### Phase 3 — Block Coding (Blockly) & Pro Code IDE (Monaco)
**Goal:** Enable beginners to program with visual blocks while giving intermediate/advanced users full Arduino C/C++ editing synced to the exact same project.

- **Deliverables:**
  1. **Google Blockly Workspace (`code-blockly`):**
     - Custom blocks: Setup/Loop, Digital Write/Read, Analog Read/PWM, Delays/Timers, Serial Print, Servo, Ultrasonic, LCD, Logic/Math/Variables.
     - Live Arduino `.ino` C++ code generator (`Blockly.Generator`).
  2. **Monaco Editor (`code-monaco`):**
     - C/C++ syntax highlighting, Arduino/ESP32 API snippets, error markers, multi-file sketch tabs (`sketch.ino`, `.h`, `.cpp`), split-view live generated C++ preview when in Blockly mode.
  3. **Pin Awareness:** Blockly/Monaco dropdowns and linting read directly from placed components in the active circuit (e.g., showing `"LED (D13)"` automatically).
- **Exit Criteria:**
  - Building a "Blink" program in Blockly produces valid compilable Arduino C++ in Monaco and persists both workspace XML/JSON and `.ino` source in Dexie.

---

### Phase 4 — Core Simulation Engine (Web Workers: Digital + AVR8js + Analog)
**Goal:** Execute real electrical behavior and microcontroller firmware smoothly in background Web Workers at interactive speeds without freezing the UI.

- **Deliverables:**
  1. **Simulation Orchestrator (`sim-orchestrator` in Web Worker):**
     - Unified `SimulationTick` bus decoupling UI frame rate (60 FPS) from simulation time step.
     - Co-simulation loop synchronizing digital pin edges between MCU/digital solver and analog circuit nodes.
  2. **Microcontroller Execution (`sim-mcu`):**
     - Integrate **AVR8js** to execute real compiled Arduino Uno/Nano `.hex` firmware (timers, interrupts, PWM, UART, ADC, I2C, SPI).
     - Keep our existing compiled C++ Arduino bytecode VM (`engine/src/arduino.cpp`) compiled cleanly as a zero-toolchain fallback for instant in-browser `.ino` simulation when no `.hex`/local compiler is present.
     - Add **ESP32 peripheral behavioral runner** (Phase 4) with architecture hook for WASM QEMU / native bridge runner (Phase 8).
  3. **Analog Circuit Simulation (`sim-analog`):**
     - Port/wrap **ngspice WASM** in a dedicated Web Worker; auto-generate SPICE netlists (`.cir`) from the `CircuitGraph` for passive RC/RLC, diodes, BJTs, op-amps, and voltage/current probes (with existing C++ MNA solver available as lightweight fast-step fallback).
  4. **Event-Driven Digital Simulator (`sim-digital`):**
     - Fast propagation solver for logic gates, 74xx ICs, flip-flops, shift registers, and counters.
  5. **Visual & Safety Feedback:** Live LED brightness/PWM glow, buzzer tone via Web Audio API, servo rotation animation, overloaded LED/resistor thermal warning icons.
- **Exit Criteria — First End-to-End Flagship Milestone ("Blink & Measure"):**
  - User drags Arduino Uno, Breadboard, 220 Ω Resistor, and LED → builds Blink in Blockly or edits C++ → clicks **Run Simulation** → LED blinks at exact frequency, Serial Monitor prints state, and Virtual Multimeter reads pin voltage toggling `0V ↔ 5V`.

---

### Phase 5 — Virtual Laboratory Instruments & Interactive Labs
**Goal:** Turn the studio into a true educational electronics lab (`labs/`) with test-bench instruments and self-paced guided experiments.

- **Deliverables:**
  1. **Virtual Instruments (`virtual-lab`):**
     - **Oscilloscope:** Dual-channel time/div, V/div, edge trigger, cursor delta measurements fed by worker waveform ring buffer.
     - **Multimeter:** DC/AC voltage, current (series shunt measurement), resistance, continuity beep.
     - **Function Generator & Bench PSU:** Sine/square/triangle/PWM injection and adjustable current-limited voltage rails.
     - **4-Channel Logic Analyzer:** UART/I2C/SPI protocol decoding on digital nets.
  2. **Interactive Guided Labs (`labs/`):**
     - Structured JSON lab format (`objectives`, `starterCircuit`, `stepChecks`, `expectedNetConditions`, `quizzes` — purely deterministic validation, zero AI).
     - Launch 6 foundational labs: *Ohm's Law & LEDs*, *Voltage Divider & LDR*, *Arduino Digital Blink & Button*, *PWM Dimming & Servo*, *HC-SR04 Distance Sensor*, *555 Timer Oscillator*.
- **Exit Criteria:**
  - Student opens Lab #1, wires a voltage divider, attaches the virtual oscilloscope + multimeter, and receives deterministic step-by-step verification against live simulated voltages/nets.

---

### Phase 6 — 3D Interactive Circuit Workspace (Three.js + R3F)
**Goal:** Provide a realistic 3D spatial view of the same breadboard circuit for mechanical intuition, enclosures, and immersive demos.

- **Deliverables:**
  1. **3D Viewport (`editor-3d` via Three.js + React Three Fiber + Drei):**
     - Renders `.glb` models from `components/<id>/model.glb` positioned on 3D breadboard coordinates synced from `CircuitGraph`.
     - Generates procedural 3D curved jumper wires (`TubeGeometry` / Catmull-Rom splines) matching 2D wire colors and pin anchors.
     - Live simulation materials (emissive LED shaders, animated servo horn rotation, 16x2 LCD dynamic canvas texture).
  2. **Asset Optimization:** Draco/meshopt compression, LOD instancing for repeated breadboard holes/pins, lazy-loading GLBs cached via **OPFS**.
- **Exit Criteria:**
  - Toggling `2D ↔ Schematic ↔ 3D` renders the identical circuit at smooth 60 FPS with live blinking LEDs and animated servos in 3D.

---

### Phase 7 — Physical Hardware Compilation, Local Bridge & Browser Flashing
**Goal:** Bridge simulated projects seamlessly to real Arduino and ESP32 boards on the student's desk with zero cloud compile servers.

- **Deliverables:**
  1. **Local Hardware & Compiler Bridge (`apps/hardware-bridge`):**
     - Lightweight standalone Node.js (or Rust) local CLI/tray service listening strictly on `127.0.0.1` with explicit origin allowlist & user pairing token.
     - Wraps bundled/installed **`arduino-cli`** to compile `.ino`/C++ sketches offline into `.hex`/`.bin` binaries, list USB serial ports, install board cores/libraries, and return compiler diagnostics directly to Monaco.
  2. **Direct Browser Flashing (`hardware-flash`):**
     - **Arduino AVR:** WebSerial **STK500v1 / Optiboot** uploader flashing `.hex` directly from Chrome/Edge without native driver steps when bridge compiles or prebuilt `.hex` is loaded.
     - **ESP32:** **`esptool-js`** flashing `.bin` (bootloader + partitions + app) over WebSerial.
     - Seamless upgrade of `WebSerialMonitor.tsx` (`web/src/components/studio/WebSerialMonitor.tsx`) with baud selection, plot/oscilloscope serial plotter (`Serial.println` CSV graphing), and DTR/RTS reset controls.
- **Exit Criteria:**
  - Same "Blink" or "Servo Sweep" project simulated in Phase 4 compiles via Local Bridge (when running) and flashes directly to a physical Arduino Uno and ESP32 DevKit over USB, then streams live serial plotter data back into the browser.

---

### Phase 8 — Offline PWA, Polish, Performance & ESP32 Emulation Expansion
**Goal:** Harden Seko Labs Electronics Studio for classroom deployments (low-bandwidth schools, offline USB/LAN labs, Chromebook support).

- **Deliverables:**
  1. **Full Offline PWA:** Service Worker caching app shell, Monaco/Blockly bundles, WASM binaries (`ngspice`, `AVR8js`, legacy `engine`), core GLBs, and guided `labs/`.
  2. **OPFS Asset Cache:** Store large component 3D packs and optional compiled core caches locally in Origin Private File System.
  3. **PCB View Parity:** Keep/upgrade PCB layout, DRC, and Gerber export (`engine/` currently provides PCB/Gerber/BOM export—bridge or port `.dez`/PCB exporter cleanly so no existing functionality regresses).
  4. **ESP32 Advanced Simulation:** Add optional ESP32 WASM QEMU runner (loaded lazily on demand due to binary weight) alongside the fast behavioral ESP32 simulator.
  5. **Automated E2E & Regression Suite:** Playwright browser tests covering circuit creation, netlist validation, Blockly code generation, simulation state changes, Dexie persistence, and `.seko`/`.dez` round-trips.

---

## 5. Recommended Execution Order & First Sprint

To deliver visible user value quickly while avoiding "big bang" rewrites:

1. **Sprint 1 (Phase 0):** Zustand stores + TypeScript `CircuitGraph` + Union-Find netlist + `.dez` converter + Dexie.js `ProjectRepository` + static examples (`public/examples/`).
2. **Sprint 2 (Phase 1 + Phase 2 MVP):** 10 starter components (`manifest.json` + Wokwi/SVG) + Konva 2D breadboard editor for `Uno + Breadboard + Resistor + LED + Button`.
3. **Sprint 3 (Phase 3 + Phase 4 MVP):** Blockly + Monaco split editor + Web Worker `AVR8js`/Arduino VM simulation → **achieve the End-to-End "Blink & Measure" Milestone**.
4. **Sprint 4 (Phase 5 + Phase 7 MVP):** Virtual Multimeter/Oscilloscope + Local `arduino-cli` Bridge + WebSerial AVR/ESP32 uploader.
5. **Sprint 5+ (Phase 2 Schematic, Phase 6 3D R3F, Phase 8 PWA & Labs):** Complete Schematic ERC, Three.js 3D workspace, curriculum labs, and offline PWA packaging.
