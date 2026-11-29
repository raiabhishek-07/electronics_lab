# Seko Labs Circuit Studio — UI/UX Redesign Plan

> **Design Philosophy:** *Calm, simple at first glance; deeply capable one click away.*  
> Inspired by **Figma / Linear / VS Code / Wokwi** — maximize canvas & code space, remove redundant toolbars, and eliminate the friction students hit in traditional EDA tools.

---

## 1. Problems Students Face in Traditional Electronics UIs (and Our Solutions)

| Traditional UI Pain Point | Student Impact | Seko Labs Solution |
|---|---|---|
| **4–5 stacked toolbars** at the top of the screen | Less than 55% of a 1366×768 laptop screen is left for the circuit or code | **Single Unified Studio Header (48px)** + floating canvas pill toolbar (`100%` edge-to-edge workspace) |
| **Static, noisy 3-column layout** | Empty Inspector / Parts sidebar wastes horizontal space during coding or debugging | **Collapsible Drawers + Smart Auto-Inspector** (only expands when a part/wire is selected, or toggled via `I`) |
| **Separate modals & stacked drawers** for Serial, Scope, Logic Analyzer | Windows overlap the breadboard; students can't watch LEDs + Serial + Scope together | **Single VS Code-Style Bottom Lab Dock** with tabs: `Serial Monitor` · `Serial Plotter` · `Oscilloscope` · `Logic Analyzer` · `DMM / PSU` |
| **"Why isn't my circuit working?"** | No feedback on reversed LEDs, missing resistors, floating inputs, or unwired GND | **Live Circuit Preflight & Hover Telemetry**: polarity/short/missing-GND hints + live `V` / `mA` on hovered pins/wires |
| **Tiny pin targets & messy wire routing** | Frustrating misclicks on breadboard holes; spaghetti wires hide components | **Magnetic Pin Highlight + Live Wire Preview**, auto-colored power/GND/signal suggestions, & clean orthogonal routing |
| **Code & Circuit feel disconnected** | Switching screens breaks mental model between `pinMode(13, OUTPUT)` and physical pin `D13` | **Pin-to-Code Cross-Linking** + clean **3-Mode Switcher**: `Circuit` · `Split (Circuit + Code)` · `Code & Blocks` |
| **Intimidating blank canvas for beginners** | New students don't know which parts to grab first | **Starter Kit Cards** on blank canvas (`Blink`, `Button + Pull-Up`, `Pot Dimmer`, `Ultrasonic`, `Servo`) loading circuit + blocks in 1 click |

---

## 2. Proposed Screen Arrangement (Edge-to-Edge Studio Layout)

```text
+-----------------------------------------------------------------------------------+
| [Seko Logo]  Project: Arduino Blink ▾   [Circuit] [Split] [IDE]   [▶ Simulate] [Save] [Export] |  <- 48px Single Top Bar
+-----------------------------------------------------------------------------------+
| [Parts] |                                                       | [Inspector ✕]   |
| 🔍Search|   (Floating Canvas Pill: Select | Wire | Color | Fit) |  LED1 (Red)     |
|         |                                                       |  Color: [Red ▾] |
| • Basic |         Edge-to-Edge Interactive Breadboard           |  Pins:          |
| • MCU   |            + Photorealistic Components                |   • Anode -> R1 |
| • Sensor|            + Live Glow / Servo / LCD Overlays         |   • Cathode:GND |
| • Tools |                                                       |                 |
+---------+-------------------------------------------------------+-----------------+
| ⌄ Lab Dock: [Serial Monitor] [Plotter] [Oscilloscope] [Logic] [DMM/PSU]   [Clear] |  <- Collapsible Bottom Dock
| [UNO1] Blink started   |   TX: [____________________] [Send]                      |
+-----------------------------------------------------------------------------------+
```

### Key Arrangement Rules
1. **Viewport-Locked Full-Bleed Workspace (`h-screen` on `/editor`)**:
   - Eliminate outer page padding/cards (`max-w-7xl px-4 py-6`) on `/editor` so the canvas fills **100% of the screen width and height** with zero outer page scrollbars.
   - Fold the `Design` selector, `Simulate` CTA, `Save`, `Open/Export .seko`, and `Circuit | Split | IDE` switcher into **one clean 48px Studio Topbar**.
2. **Floating Canvas Pill (Top-Center / Top-Left inside Canvas)**:
   - Move `Breadboard / Schematic`, `Select / Wire`, wire color dots, `Undo / Redo`, `Rotate`, `Delete`, and `Fit` into a **compact translucent floating pill** over the canvas grid (like Figma/Excalidraw).
3. **Categorized Visual Parts Palette (Left Rail — 240px, Collapsible)**:
   - Group parts into clean collapsible sections instead of one long scroll list:
     - **Essentials** (`Breadboard`, `Resistor`, `LED`, `Pushbutton`, `Slide Switch`, `Potentiometer`)
     - **Microcontrollers** (`Arduino Uno`, `ESP32 DevKitC`)
     - **Sensors & Actuators** (`RGB LED`, `Buzzer`, `LDR`, `Servo`, `HC-SR04 Ultrasonic`)
     - **Power & Lab Tools** (`9V Battery`, `Bench PSU`, `Multimeter`, `Oscilloscope`, `Logic Analyzer`)
   - Show crisp mini SVG thumbnails + **drag-or-click** placement.
4. **Smart Contextual Right Inspector (280px, Auto-Collapsing)**:
   - When nothing is selected: shows **Circuit Summary & Quick Diagnostics** (e.g., *"Ready to simulate"* or *"Tip: Wire GND to complete circuit"*), or stays collapsed in `Split` mode so Blockly + Monaco get maximum room!
   - When a part is selected: shows clean **Properties**, **Connected Nets**, and a **1-click "Simulate / Open Sketch"** shortcut.
   - Replace `<select>` for `Potentiometer`, `LDR`, `Bench PSU`, and `HC-SR04` with **smooth live sliders** (`0–100%`, `10–1000 Lux`, `0–12V`, `2–400 cm`) so students can sweep values smoothly during simulation!
5. **Unified Bottom Lab Dock (Shared by All Modes)**:
   - Merge `SerialMonitorDrawer` and `LabInstrumentsDrawer` into **one unified collapsible bottom dock** with tabs:
     - `Serial Monitor` (with TX input + baud)
     - `Serial Plotter`
     - `Oscilloscope` (2-Ch + Vpp/Freq/Duty)
     - `Logic Analyzer` (4-Ch timing)
     - `Multimeter & PSU`
   - Automatically displays a subtle pulse/badge when new Serial data or instrument readings arrive.

---

## 3. Implementation Phases (Incremental & Safe)

1. **Phase A — Full-Bleed Studio Shell & Single Topbar**
   - Make `/editor` full-viewport (`100dvh`) with a unified 48px header combining Design selector, `Circuit | Split | IDE`, `▶ Simulate`, `Save`, and `Import/Export`.
   - Convert canvas controls (`Breadboard/Schematic`, `Select/Wire`, colors, `Undo/Redo/Fit`) into a floating canvas pill.
2. **Phase B — Categorized Parts Palette & Live Slider Inspector**
   - Group `STARTER_COMPONENTS` into clean categories with SVG previews.
   - Upgrade `potentiometer`, `ldr`, `bench_psu`, and `ultrasonic_hcsr04` inspector controls to smooth interactive range sliders.
3. **Phase C — Unified Bottom Lab Dock (`Serial` + `Instruments`)**
   - Combine `SerialMonitorDrawer` and `LabInstrumentsDrawer` into one sleek tabbed bottom dock accessible from **every** mode (`Circuit`, `Split`, `IDE`).
4. **Phase D — Student-Friendly Smart Guidance**
   - Hover telemetry on pins/wires during simulation (`5.00 V`, net name).
   - Non-intrusive preflight hints (e.g., reversed LED, missing `GND`, overcurrent alert) + beginner Starter Kit cards on empty canvas.

---

**Constraints Preserved:** 100% offline/local-first (no auth, no cloud DB, no AI, strict `'self'` CSP).
