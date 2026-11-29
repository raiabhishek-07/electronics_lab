# Sprint 3A Plan — Blockly + Monaco Code IDE (Seko Labs Studio)

> **Goal:** Upgrade the current `Sketch` textarea in [NativeStudioWorkspace.tsx](file:///c:/Users/hp/Downloads/designElectronics-main/designElectronics-main/web/src/components/studio/NativeStudioWorkspace.tsx) into a production-grade **Visual Blockly + Monaco C/C++ IDE** wired directly to the active circuit, live Arduino/ESP32 simulator ([arduinoRunner.ts](file:///c:/Users/hp/Downloads/designElectronics-main/designElectronics-main/web/src/lib/sim/arduinoRunner.ts)), and Dexie `.seko` persistence ([electronicsDb.ts](file:///c:/Users/hp/Downloads/designElectronics-main/designElectronics-main/web/src/lib/storage/electronicsDb.ts))—with **zero external CDNs**, **zero authentication**, **zero cloud servers**, and **zero AI**.

---

## 1. Core Architectural Principles (Built for Future Upgrades)

To avoid rewriting the IDE when moving to **AVR8js (`.hex`)**, **ESP32**, or the **Local `arduino-cli` Bridge** (Phase 7), separate the IDE cleanly into 4 decoupled layers:

1. **Board Target Profile Registry (`BoardTargetProfile`):**
   - Abstracts board-specific capabilities (`arduino_uno`, `esp32_devkit`, future `arduino_nano` / `pico`) via data tables: digital pins, PWM pins, analog pins (`A0..A5` / ADC1), UART ports, logic voltage (`5.0V` vs `3.3V`), `LED_BUILTIN` mapping, and `analogWrite` vs `ledcWrite` code generation rules.
   - Adding a new microcontroller in Phase 4/7 only requires adding one profile object—no UI or generator rewrites.

2. **Circuit-Aware Pin Resolver (`getBoardPinChoices(graph, netlist, mcuPartId)`):**
   - Reads the active `CircuitGraph` and solved `NetlistSolveResult` to populate Blockly dropdowns and Monaco autocomplete hints with **real connected labels**, e.g.:
     - `D13 → LED1 (Green LED)`
     - `D2 → SW1 (Pushbutton)`
     - `A0 → RV1 (Potentiometer)`
   - Falls back cleanly to standard board pins (`D0..D13`, `A0..A5`) when pins are unwired.

3. **Strict Self-Hosted / Offline Bundling (CSP-Safe):**
   - [next.config.ts](file:///c:/Users/hp/Downloads/designElectronics-main/designElectronics-main/web/next.config.ts) enforces `script-src 'self'` and `worker-src 'self' blob:`.
   - `@monaco-editor/react` defaults to loading Monaco from `cdn.jsdelivr.net`, which our CSP blocks. **Requirement:** bundle `monaco-editor` locally via `loader.config({ monaco })` (and local worker bundles / offline service workers in Phase 8) so the IDE works 100% offline with zero external requests.

4. **Non-Destructive Blocks ↔ C++ Sync Model:**
   - **Rule:** Never break a user's hand-edited C++ code silently!
   - Support three clean modes inside the IDE:
     - **Blocks Mode:** Drag/snap Blockly blocks → auto-generates clean, commented Arduino C++ (`generatedCpp`) with live read-only C++ preview beside or below it.
     - **Split Mode (Education Killer Feature):** Side-by-side Blockly workspace + live highlighted Monaco C++ output (`blocks → code` synced on every block change, clicking a block highlights/scrolls to its generated C++ line).
     - **Pro Code Mode (`C++`):** Unlocks full multi-file Monaco editing (`sketch.ino`, `.h`, `.cpp`), libraries, and raw Arduino/ESP32 syntax. Switching from **Blocks → Code** converts/unlocks cleanly with a clear confirmation prompt if returning to **Blocks** would discard custom C++ edits.

---

## 2. Feature Specification

### 2.1 Google Blockly Visual Electronics Toolbox (`web/src/lib/ide/blockly/`)
| Category | Blocks Included | Generated Arduino C++ |
|---|---|---|
| **Program** | `setup` / `loop` lifecycle hat blocks, user functions | `void setup() { ... }`, `void loop() { ... }` |
| **Digital & Analog I/O** | `pinMode`, `digitalWrite`, `digitalRead`, `analogWrite (PWM 0–255)`, `analogRead` (circuit-aware pin dropdowns!) | `pinMode(...)`, `digitalWrite(...)`, `analogWrite(...)` |
| **Timing** | `delay (ms)`, `delayMicroseconds`, `millis()` | `delay(...)`, `millis()` |
| **Serial** | `Serial.begin(baud)`, `Serial.print`, `Serial.println` | `Serial.begin(9600); Serial.println(...);` |
| **Logic & Loops** | `if / else if / else`, comparisons, boolean ops, `repeat N times`, `while`, `for (i = ...)` | Standard readable C++ `if/else`, `for`, `while` |
| **Math & Variables** | Typed variables (`int`, `float`, `bool`), arithmetic, `map(val, a, b, c, d)`, `constrain`, `random` | Typed C++ declarations + Arduino math helpers |
| **Actuators & Sensors** *(Phase 3B/5 ready)* | `tone / noTone` (Buzzer), `Servo.attach / write`, `HC-SR04 Ultrasonic`, `I2C LCD print` | Standard `#include <Servo.h>` / clean driver helpers |

- **Serialization:** Persist Blockly state using Blockly's modern JSON serialization (`Blockly.serialization.workspaces.save/load`) alongside XML compatibility in `blockWorkspaces` (`ElectronicsStudioDB` + `.seko` archive).

### 2.2 Monaco C/C++ IDE (`web/src/lib/ide/monaco/`)
- **Core Editor:** C++ (`cpp`) language grammar, Seko Dark/Light theme matched to `globals.css`, bracket-pair colorization, minimap toggle, format/indent helpers, and keyboard shortcuts (`Ctrl/Cmd+S` save, `Ctrl/Cmd+Enter` run simulation).
- **Arduino & ESP32 Intelligence (`CompletionItemProvider` + `HoverProvider`):**
  - Offline IntelliSense snippets & hover docs for Arduino core API (`pinMode`, `digitalWrite`, `digitalRead`, `analogRead`, `analogWrite`, `Serial.*`, `millis`, `micros`, `map`, `constrain`, `attachInterrupt`).
  - Dynamic completions for pins currently wired in the active `CircuitGraph`.
- **Multi-File Sketch Tabs:**
  - `main.ino` / `A1.ino` + `+ New Header (.h)` / `.cpp` tab + MCU selector dropdown when a circuit contains multiple controllers (e.g. two Unos or Uno + ESP32).
- **Diagnostics Adapter (`MonacoDiagnostic` interface):**
  - Built immediately for local pre-flight checks (missing `setup()`/`loop()`, unbalanced braces, uninitialized pin warnings, live simulator runtime warnings).
  - Designed with exact `(line, col, severity, message)` marker schema so Phase 7's `arduino-cli` JSON compiler errors drop straight onto squiggly red underlines in Monaco with zero refactor!

### 2.3 Arduino Simulator Upgrades (`web/src/lib/sim/arduinoRunner.ts`)
To ensure **every** Blockly-generated and common beginner Arduino sketch runs smoothly right away in browser simulation:
- Upgrade `arduinoRunner.ts` from flat top-level semicolon splitting to a clean **AST / Recursive Block Interpreter** supporting:
  1. Nested `if / else if / else` control flow
  2. `for (...)` and `while (...)` loops (with per-tick step budget to avoid infinite browser hangs!)
  3. Expressions & string concatenation (`"Sensor = " + String(val)`, arithmetic `+ - * / %`, `map(...)`, `constrain(...)`)
  4. Real **`analogRead(pin)`** and **`digitalRead(pin)`** reading live **MNA solved net voltages** back from the circuit (`digitalRead` HIGH `> 2.5V`, `analogRead` scaled `0..1023` for 5V Uno or `0..4095` for 12-bit ESP32!) — enabling interactive **Pushbutton + Potentiometer + LDR** sketches immediately!
  5. `INPUT_PULLUP` weak pull-up resistor stamping (`~30kΩ` to `5V`/`3.3V`) in `mnaSolver.ts`!
  6. `tone(pin, freq)` audio feedback hook (for future Buzzer WebAudio support).

### 2.4 Unified Compiler/Executor Abstraction (`CodeExecutionBackend`)
Create a clean interface bridging Phase 3 → Phase 4 → Phase 7:
```ts
export interface CompileResult {
  ok: boolean;
  diagnostics: IdeDiagnostic[];
  artifact?: { format: "ast" | "hex" | "bin"; data: Uint8Array | string };
}
```
- **Sprint 3A (Immediate):** In-browser AST pre-check + `arduinoRunner.ts` live execution (`0` external tools needed).
- **Phase 4 Upgrade:** Plug **AVR8js** `.hex` runner behind the exact same simulation session when a `.hex` artifact exists.
- **Phase 7 Upgrade:** Plug Local **`arduino-cli` Bridge** (`127.0.0.1`) to compile any `#include` C++ library into `.hex`/`.bin` for AVR8js or physical USB upload.

---

## 3. UI & Layout Plan Inside Seko Labs Studio

Instead of cramping a full Blockly + Monaco IDE inside a 290px sidebar, upgrade the studio layout cleanly:
1. **Workspace Mode Switcher in Studio (`Design` | `Split (Circuit + Code)` | `Code IDE`):**
   - **Breadboard / Schematic** focus keeps the existing 3-column circuit studio + quick `Sketch` tab.
   - **Split View (50% Circuit Canvas / 50% Blockly+Monaco IDE):** Lets users click **Simulate**, drag a potentiometer or press a pushbutton on the Konva breadboard, and watch Blockly/Monaco + Serial Monitor react in real time side-by-side!
   - **Expanded Code IDE View:** Full-width **Blocks | Split Blocks+C++ | C++** editor for focused programming lessons.
2. **Per-MCU Persistence:**
   - Extend `useStudioStore` (`blockWorkspacesByPartId`, `editorMode: "blocks" | "code"`, `updateBlockWorkspace(partId, stateJson, xml, generatedCpp)`).
   - Persist seamlessly via `localProjectStore.save(...)` into Dexie `blockWorkspaces` + `sourceFiles`, and bundle into `.seko` ZIP (`blocks/workspace.json`, `blocks/workspace.xml`, `sketch/*.ino`).

---

## 4. Target Module Structure

```text
web/src/
├── lib/
│   ├── ide/
│   │   ├── boardProfiles.ts          # Arduino Uno, ESP32 DevKitC capability tables
│   │   ├── circuitPinHints.ts        # Reads CircuitGraph + Netlist -> human-readable pin labels
│   │   ├── diagnostics.ts            # Shared IdeDiagnostic type + local syntax/brace pre-checks
│   │   ├── blockly/
│   │   │   ├── toolbox.ts            # Categorized Seko Labs Arduino toolbox
│   │   │   ├── blocks.ts             # Custom hardware/serial/timing/IO block definitions
│   │   │   ├── cppGenerator.ts       # Clean Arduino C++ generator + block->line mapping
│   │   │   └── starterTemplates.ts   # Blink, Button LED, Analog Dimmer starter blocks
│   │   └── monaco/
│   │       ├── arduinoLanguage.ts    # C++ completions, pin hints & hover reference (offline)
│   │       └── monacoSetup.ts        # Self-hosted monaco-editor loader (zero CDN, CSP safe)
│   └── sim/
│       └── arduinoRunner.ts          # Upgraded AST interpreter (if/else, loops, analogRead, digitalRead, INPUT_PULLUP)
└── components/studio/ide/
    ├── CodeIdePanel.tsx              # Unified Blocks | Split | Code shell + MCU selector + compile/status bar
    ├── BlocklyWorkspace.tsx          # Responsive Google Blockly canvas bound to active MCU + circuit pins
    └── MonacoCodeEditor.tsx          # Offline Monaco C++ editor + multi-file tabs + diagnostic markers
```

---

## 5. Step-by-Step Implementation Checklist & Acceptance Criteria

1. **Step 1 — Offline Packages & CSP Verification:**
   - Install `blockly`, `monaco-editor`, `@monaco-editor/react`.
   - Configure self-hosted Monaco loader (`loader.config({ monaco })`) with `next build` verification ensuring zero requests to external CDNs under strict CSP.
2. **Step 2 — Board Profiles, Diagnostics & Store Integration:**
   - Build `boardProfiles.ts`, `circuitPinHints.ts`, `diagnostics.ts`, and extend `useStudioStore.ts` + `electronicsDb.ts` + `sekoArchive.ts` to store/round-trip Blockly JSON/XML + mode per MCU.
3. **Step 3 — Google Blockly Toolbox & Arduino C++ Generator:**
   - Implement core Arduino blocks (`setup/loop`, Digital/Analog I/O, Timing, Serial, Logic, Loops, Math, Variables) with dynamic connected-pin dropdowns and clean `.ino` code generation.
4. **Step 4 — Monaco C/C++ Editor & Unified `CodeIdePanel`:**
   - Build `MonacoCodeEditor.tsx` (offline IntelliSense, multi-file tabs, error markers) + `BlocklyWorkspace.tsx` + `CodeIdePanel.tsx` (`Blocks | Split | Code`), plus **Split (Circuit + Code)** studio view in `NativeStudioWorkspace.tsx`.
5. **Step 5 — Upgrade `arduinoRunner.ts` & Bidirectional Hardware Loop:**
   - Add `if/else`, `for/while`, expressions, `digitalRead`, `analogRead`, and `INPUT_PULLUP` into `arduinoRunner.ts` + `mnaSolver.ts`.
   - Verify end-to-end: Build a **Button-Controlled LED** or **Potentiometer Dimmer** in Blockly → watch live C++ generate in Monaco → click **Simulate** → press Pushbutton / adjust Potentiometer on Konva breadboard → LED & Serial Monitor respond immediately!
6. **Step 6 — Tests & Browser Verification:**
   - Unit tests for Blockly → C++ generation, upgraded `arduinoRunner` (`if/else`, `for`, `digitalRead`, `analogRead`), `.seko` Blockly JSON/XML round-trip, `tsc --noEmit`, `eslint .`, `vitest run`, `next build`, and headless Edge rendering verification of both Blockly SVG workspace and Monaco editor under strict CSP.
