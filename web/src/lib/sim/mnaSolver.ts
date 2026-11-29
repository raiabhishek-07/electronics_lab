import type { CircuitGraph, NetlistSolveResult } from "@/lib/circuit/types";
import { parseResistanceOhms } from "@/lib/components/resistorBands";
import type { BenchPsuSimState, LedSimState, MotorSimState, RgbLedSimState } from "./types";

export interface DynamicSimMemory {
  /** Capacitor previous step voltage (`partId` -> V_plus - V_minus). */
  capVoltages: Record<number, number>;
  /** Inductor previous step current (`partId` -> I from pin0 to pin1 in Amps). */
  inductorCurrents?: Record<number, number>;
  /** NE555 flip-flop Q output (`partId` -> boolean). */
  timer555High: Record<number, boolean>;
  /** Current simulation timestamp in ms for time-varying sources (Function Generator). */
  simTimeMs?: number;
}

export interface MnaSolveOutput {
  netVoltages: Record<string, number>;
  ledStates: Record<number, LedSimState>;
  rgbLedStates: Record<number, RgbLedSimState>;
  sevenSegStates: Record<number, Record<string, boolean>>;
  motorStates: Record<number, MotorSimState>;
  buzzerActive: Record<number, boolean>;
  benchPsuStates: Record<number, BenchPsuSimState>;
  multimeterReadings: Record<number, string>;
}

function parseVolts(label: string | undefined, fallback = 9): number {
  if (!label) return fallback;
  const m = /([0-9]+(?:\.[0-9]+)?)/.exec(label);
  return m ? Number(m[1]) || fallback : fallback;
}

function parseCapacitanceFarads(label: string | undefined): number {
  if (!label) return 10e-6;
  const cleaned = label.replace(/F|\s+/gi, "");
  const m = /^([0-9]+(?:\.[0-9]+)?)(p|n|u|µ|m)?$/i.exec(cleaned);
  if (!m) return 10e-6;
  const val = Number(m[1]);
  const unit = m[2]?.toLowerCase();
  if (unit === "p") return val * 1e-12;
  if (unit === "n") return val * 1e-9;
  if (unit === "u" || m[2] === "µ") return val * 1e-6;
  if (unit === "m") return val * 1e-3;
  return val;
}

function parseInductanceHenrys(label: string | undefined): number {
  if (!label) return 10e-3;
  const cleaned = label.replace(/H|\s+/gi, "");
  const m = /^([0-9]+(?:\.[0-9]+)?)(u|µ|m)?$/i.exec(cleaned);
  if (!m) return 10e-3;
  const val = Number(m[1]);
  const unit = m[2]?.toLowerCase();
  if (unit === "u" || m[2] === "µ") return val * 1e-6;
  if (unit === "m") return val * 1e-3;
  return val;
}

function computeFunctionGenVoltage(
  props: Record<string, string> | undefined,
  simTimeMs: number
): number {
  if (props?.output === "OFF") return 0;
  const waveform = props?.waveform ?? "Sine";
  const freqHz = Math.max(0.5, parseVolts(props?.frequency, 5));
  const ampVpp = Math.max(0.5, parseVolts(props?.amplitude, 5));
  const offset = parseVolts(props?.offset, 2.5);
  const halfAmp = ampVpp / 2;
  const phase = ((simTimeMs / 1000) * freqHz) % 1;

  if (waveform === "Square") {
    return offset + (phase < 0.5 ? halfAmp : -halfAmp);
  }
  if (waveform === "Triangle") {
    const tri = phase < 0.5 ? -1 + 4 * phase : 3 - 4 * phase;
    return offset + halfAmp * tri;
  }
  if (waveform === "Sawtooth") {
    return offset + halfAmp * (2 * phase - 1);
  }
  return offset + halfAmp * Math.sin(2 * Math.PI * phase);
}

function ledForwardDrop(color: string | undefined): number {
  if (color === "Blue" || color === "White") return 3.0;
  if (color === "Green") return 2.2;
  if (color === "Yellow") return 2.1;
  return 1.85;
}

/** Guesses a good 0 V reference net (`GND`, battery negative, or MCU GND). */
function findGroundNetId(graph: CircuitGraph, netlist: NetlistSolveResult): string | null {
  const namedGnd = netlist.nets.find((n) => n.name.toUpperCase() === "GND");
  if (namedGnd) return namedGnd.id;

  for (const part of graph.parts) {
    if (part.type === "battery" || part.type === "bench_psu") {
      const id = netlist.pinToNetId[`${part.id}:minus`];
      if (id) return id;
    }
    if (part.type === "function_generator") {
      const id = netlist.pinToNetId[`${part.id}:gnd`];
      if (id) return id;
    }
    if (
      part.type === "arduino_uno" ||
      part.type === "arduino_nano" ||
      part.type === "esp32_devkit" ||
      part.type === "esp8266_nodemcu"
    ) {
      const id = netlist.pinToNetId[`${part.id}:GND`] ?? netlist.pinToNetId[`${part.id}:GND_2`];
      if (id) return id;
    }
  }
  return netlist.nets[0]?.id ?? null;
}

/** Gaussian elimination with partial pivoting for dense small-to-medium nodal matrices. */
function solveLinearSystem(A: Float64Array, b: Float64Array, n: number): Float64Array {
  const x = new Float64Array(n);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let pivotVal = Math.abs(A[col * n + col] ?? 0);
    for (let row = col + 1; row < n; row++) {
      const v = Math.abs(A[row * n + col] ?? 0);
      if (v > pivotVal) {
        pivotVal = v;
        pivotRow = row;
      }
    }
    if (pivotVal < 1e-15) continue;
    if (pivotRow !== col) {
      for (let k = col; k < n; k++) {
        const tmp = A[col * n + k] ?? 0;
        A[col * n + k] = A[pivotRow * n + k] ?? 0;
        A[pivotRow * n + k] = tmp;
      }
      const tb = b[col] ?? 0;
      b[col] = b[pivotRow] ?? 0;
      b[pivotRow] = tb;
    }

    const diag = A[col * n + col] ?? 1;
    for (let row = col + 1; row < n; row++) {
      const factor = (A[row * n + col] ?? 0) / diag;
      if (Math.abs(factor) < 1e-15) continue;
      for (let k = col; k < n; k++) {
        A[row * n + k] = (A[row * n + k] ?? 0) - factor * (A[col * n + k] ?? 0);
      }
      b[row] = (b[row] ?? 0) - factor * (b[col] ?? 0);
    }
  }

  for (let row = n - 1; row >= 0; row--) {
    let sum = b[row] ?? 0;
    for (let col = row + 1; col < n; col++) {
      sum -= (A[row * n + col] ?? 0) * (x[col] ?? 0);
    }
    const diag = A[row * n + row] ?? 0;
    x[row] = Math.abs(diag) > 1e-15 ? sum / diag : 0;
  }
  return x;
}

/**
 * Pure TypeScript Modified Nodal Analysis (MNA) mixed transient solver for Seko Labs.
 * Solves resistors, potentiometers, pushbuttons, DC batteries, backward-Euler capacitors,
 * NE555 timers, piecewise-linear LEDs, MCU power/GPIO drivers, and virtual multimeters.
 */
export function solveCircuitStep(
  graph: CircuitGraph,
  netlist: NetlistSolveResult,
  dtMs: number,
  mcuPinVoltages: Record<string, number>,
  pressedPartIds: ReadonlySet<number>,
  memory: DynamicSimMemory,
  mcuPinModes: Record<string, "OUTPUT" | "INPUT" | "INPUT_PULLUP"> = {}
): MnaSolveOutput {
  const gndNetId = findGroundNetId(graph, netlist);
  const netIndex = new Map<string, number>();
  const activeNets = netlist.nets.filter((n) => n.id !== gndNetId);
  activeNets.forEach((n, idx) => netIndex.set(n.id, idx));

  const n = activeNets.length;
  if (n === 0) {
    return {
      netVoltages: gndNetId ? { [gndNetId]: 0 } : {},
      ledStates: {},
      rgbLedStates: {},
      sevenSegStates: {},
      motorStates: {},
      buzzerActive: {},
      benchPsuStates: {},
      multimeterReadings: {},
    };
  }

  const nodeOfPin = (partId: number, pinId: string): number => {
    const netId = netlist.pinToNetId[`${partId}:${pinId}`];
    if (!netId || netId === gndNetId) return -1;
    return netIndex.get(netId) ?? -1;
  };

  const isPinConnected = (partId: number, pinId: string): boolean =>
    Boolean(netlist.pinToNetId[`${partId}:${pinId}`]);

  const dtSec = Math.max(0.0005, dtMs / 1000);
  const A = new Float64Array(n * n);
  const b = new Float64Array(n);

  const stampConductance = (i: number, j: number, g: number) => {
    if (i >= 0) A[i * n + i] = (A[i * n + i] ?? 0) + g;
    if (j >= 0) A[j * n + j] = (A[j * n + j] ?? 0) + g;
    if (i >= 0 && j >= 0) {
      A[i * n + j] = (A[i * n + j] ?? 0) - g;
      A[j * n + i] = (A[j * n + i] ?? 0) - g;
    }
  };

  const stampCurrent = (fromNode: number, toNode: number, iVal: number) => {
    // Current flowing from `fromNode` -> `toNode`
    if (fromNode >= 0) b[fromNode] = (b[fromNode] ?? 0) - iVal;
    if (toNode >= 0) b[toNode] = (b[toNode] ?? 0) + iVal;
  };

  const stampVoltageSource = (posNode: number, negNode: number, v: number, rSeries = 0.5) => {
    const g = 1 / rSeries;
    stampConductance(posNode, negNode, g);
    stampCurrent(negNode, posNode, v * g);
  };

  // Track LED forward states across piecewise-linear iterations (8 iterations max)
  const ledConducting = new Map<string, boolean>();
  let voltages: Float64Array = new Float64Array(n);

  for (let iter = 0; iter < 8; iter++) {
    A.fill(0);
    b.fill(0);

    // Subtle leakage to ground prevents floating subcircuits from producing singular matrices
    for (let k = 0; k < n; k++) {
      A[k * n + k] = 1e-9;
    }

    for (const part of graph.parts) {
      if (part.type === "resistor") {
        const r = parseResistanceOhms(part.props?.resistance);
        stampConductance(nodeOfPin(part.id, "pin0"), nodeOfPin(part.id, "pin1"), 1 / r);
      } else if (part.type === "potentiometer") {
        const rTot = parseResistanceOhms(part.props?.resistance);
        const pct = Math.min(99, Math.max(1, parseVolts(part.props?.position, 50))) / 100;
        const n1 = nodeOfPin(part.id, "leg1");
        const nw = nodeOfPin(part.id, "wiper");
        const n2 = nodeOfPin(part.id, "leg2");
        stampConductance(n1, nw, 1 / (rTot * pct));
        stampConductance(nw, n2, 1 / (rTot * (1 - pct)));
      } else if (part.type === "pushbutton") {
        const closed = pressedPartIds.has(part.id) || part.props?.state === "closed";
        const g = closed ? 20 : 1e-9;
        stampConductance(nodeOfPin(part.id, "pin1"), nodeOfPin(part.id, "pin2"), g);
      } else if (part.type === "battery") {
        const v = parseVolts(part.props?.voltage, 9);
        stampVoltageSource(nodeOfPin(part.id, "plus"), nodeOfPin(part.id, "minus"), v, 0.5);
      } else if (part.type === "capacitor_electrolytic" || part.type === "capacitor_ceramic") {
        const c = parseCapacitanceFarads(part.props?.capacitance);
        const geq = c / dtSec;
        const nPlus = nodeOfPin(part.id, part.type === "capacitor_ceramic" ? "pin0" : "plus");
        const nMinus = nodeOfPin(part.id, part.type === "capacitor_ceramic" ? "pin1" : "minus");
        const vPrev = memory.capVoltages[part.id] ?? 0;
        stampConductance(nPlus, nMinus, geq);
        stampCurrent(nMinus, nPlus, geq * vPrev);
      } else if (part.type === "inductor") {
        const indH = parseInductanceHenrys(part.props?.inductance);
        const geq = dtSec / Math.max(1e-7, indH);
        const n0 = nodeOfPin(part.id, "pin0");
        const n1 = nodeOfPin(part.id, "pin1");
        const iPrev = memory.inductorCurrents?.[part.id] ?? 0;
        stampConductance(n0, n1, geq);
        stampCurrent(n0, n1, iPrev);
      } else if (part.type === "timer555") {
        const nGnd = nodeOfPin(part.id, "pin1");
        const nOut = nodeOfPin(part.id, "pin3");
        const nVcc = nodeOfPin(part.id, "pin8");
        const nDisch = nodeOfPin(part.id, "pin7");
        const q = memory.timer555High[part.id] ?? true;
        // VCC draw divider (~15k total)
        stampConductance(nVcc, nGnd, 1 / 15000);
        // Output stage pulls towards VCC (~20Ω) when Q=true or GND when Q=false
        if (q) {
          stampConductance(nOut, nVcc, 1 / 25);
        } else {
          stampConductance(nOut, nGnd, 1 / 20);
          // Discharge transistor shorts pin7 to GND when Q=false
          stampConductance(nDisch, nGnd, 1 / 10);
        }
      } else if (
        part.type === "arduino_uno" ||
        part.type === "arduino_nano" ||
        part.type === "esp32_devkit" ||
        part.type === "esp8266_nodemcu"
      ) {
        const is33v = part.type === "esp32_devkit" || part.type === "esp8266_nodemcu";
        const nGnd = nodeOfPin(part.id, "GND");
        if (part.type === "esp8266_nodemcu") {
          stampVoltageSource(nodeOfPin(part.id, "3V3"), nGnd, 3.3, 0.2);
          stampVoltageSource(nodeOfPin(part.id, "VUSB"), nGnd, 5.0, 0.2);
        } else if (part.type === "esp32_devkit") {
          stampVoltageSource(nodeOfPin(part.id, "3V3"), nGnd, 3.3, 0.2);
          stampVoltageSource(nodeOfPin(part.id, "5V"), nGnd, 5.0, 0.2);
        } else {
          stampVoltageSource(nodeOfPin(part.id, "5V"), nGnd, 5.0, 0.2);
          stampVoltageSource(nodeOfPin(part.id, "3V3"), nGnd, 3.3, 0.2);
        }
        // Drive active GPIO output voltages
        for (const [key, volts] of Object.entries(mcuPinVoltages)) {
          if (!key.startsWith(`${part.id}:`)) continue;
          const pinId = key.slice(`${part.id}:`.length);
          stampVoltageSource(nodeOfPin(part.id, pinId), nGnd, volts, 25);
        }
        // Apply ~30kΩ internal pull-up resistors for INPUT_PULLUP pins
        const logicV = is33v ? 3.3 : 5.0;
        for (const [key, mode] of Object.entries(mcuPinModes)) {
          if (mode !== "INPUT_PULLUP" || !key.startsWith(`${part.id}:`)) continue;
          const pinId = key.slice(`${part.id}:`.length);
          stampVoltageSource(nodeOfPin(part.id, pinId), nGnd, logicV, 30_000);
        }
      } else if (part.type === "led" || part.type === "diode") {
        const nA = nodeOfPin(part.id, "anode");
        const nC = nodeOfPin(part.id, "cathode");
        const vf =
          part.type === "diode"
            ? (part.props?.model?.includes("0.3V") ? 0.3 : 0.7)
            : ledForwardDrop(part.props?.color);
        const on = ledConducting.get(String(part.id)) ?? true;
        if (on) {
          stampVoltageSource(nA, nC, vf, part.type === "diode" ? 2 : 8);
        } else {
          stampConductance(nA, nC, 1e-8);
        }
      } else if (part.type === "rgb_led") {
        const nC = nodeOfPin(part.id, "cathode");
        const channels: Array<[string, number]> = [
          ["r", 1.85],
          ["g", 2.2],
          ["b", 3.0],
        ];
        for (const [pinId, vf] of channels) {
          const nA = nodeOfPin(part.id, pinId);
          const on = ledConducting.get(`${part.id}:${pinId}`) ?? true;
          if (on) {
            stampVoltageSource(nA, nC, vf, 8);
          } else {
            stampConductance(nA, nC, 1e-8);
          }
        }
      } else if (part.type === "ldr") {
        const lux = Math.max(5, Math.min(1000, parseVolts(part.props?.lux, 300)));
        const rLdr = Math.max(400, 500_000 / lux);
        stampConductance(nodeOfPin(part.id, "pin0"), nodeOfPin(part.id, "pin1"), 1 / rLdr);
      } else if (part.type === "slide_switch") {
        const isRight = part.props?.position === "right";
        const nCom = nodeOfPin(part.id, "common");
        stampConductance(nCom, nodeOfPin(part.id, "nc"), isRight ? 1e-9 : 20);
        stampConductance(nCom, nodeOfPin(part.id, "no"), isRight ? 20 : 1e-9);
      } else if (part.type === "bench_psu") {
        const isOn = part.props?.output !== "OFF";
        const v = isOn ? Math.min(12, Math.max(0, parseVolts(part.props?.voltage, 5))) : 0;
        stampVoltageSource(nodeOfPin(part.id, "plus"), nodeOfPin(part.id, "minus"), v, 0.2);
      } else if (part.type === "function_generator") {
        const vFg = computeFunctionGenVoltage(part.props, memory.simTimeMs ?? 0);
        stampVoltageSource(nodeOfPin(part.id, "out"), nodeOfPin(part.id, "gnd"), vFg, 50);
      } else if (part.type === "buzzer") {
        stampConductance(nodeOfPin(part.id, "plus"), nodeOfPin(part.id, "minus"), 1 / 32);
      } else if (part.type === "dc_motor") {
        stampConductance(nodeOfPin(part.id, "plus"), nodeOfPin(part.id, "minus"), 1 / 12);
      } else if (part.type === "seven_seg") {
        const nCom = nodeOfPin(part.id, "com");
        for (const seg of ["a", "b", "c", "d", "e", "f", "g"]) {
          stampConductance(nodeOfPin(part.id, seg), nCom, 1 / 220);
        }
      } else if (part.type === "npn_transistor") {
        const nB = nodeOfPin(part.id, "b");
        const nE = nodeOfPin(part.id, "e");
        const nC = nodeOfPin(part.id, "c");
        stampConductance(nB, nE, 1 / 1500);
        const on = ledConducting.get(`npn:${part.id}`) ?? false;
        stampConductance(nC, nE, on ? 1 / 2 : 1e-8);
      } else if (part.type === "multimeter") {
        const mode = part.props?.mode ?? "DC Voltage";
        const nV = nodeOfPin(part.id, "v");
        const nCom = nodeOfPin(part.id, "com");
        if (mode === "Current") {
          stampConductance(nV, nCom, 1 / 0.1);
        } else if (mode === "Resistance" || mode === "Continuity") {
          stampVoltageSource(nV, nCom, 1.0, 1000);
        } else if (mode === "Diode") {
          stampVoltageSource(nV, nCom, 3.0, 1000);
        }
      } else if (part.type === "ir_led") {
        const nA = nodeOfPin(part.id, "anode");
        const nC = nodeOfPin(part.id, "cathode");
        const on = ledConducting.get(String(part.id)) ?? true;
        if (on) {
          stampVoltageSource(nA, nC, 1.2, 8);
        } else {
          stampConductance(nA, nC, 1e-8);
        }
      } else if (part.type === "traffic_light") {
        const nC = nodeOfPin(part.id, "gnd");
        const channels: Array<[string, number]> = [
          ["r", 1.85],
          ["y", 2.1],
          ["g", 2.2],
        ];
        for (const [pinId, vf] of channels) {
          const nA = nodeOfPin(part.id, pinId);
          const on = ledConducting.get(`${part.id}:${pinId}`) ?? true;
          if (on) {
            stampVoltageSource(nA, nC, vf, 8);
          } else {
            stampConductance(nA, nC, 1e-8);
          }
        }
      } else if (part.type === "relay_module") {
        const nVcc = nodeOfPin(part.id, "vcc");
        const nGnd = nodeOfPin(part.id, "gnd");
        const nIn = nodeOfPin(part.id, "in");
        if (isPinConnected(part.id, "in") && isPinConnected(part.id, "gnd")) {
          stampConductance(nIn, nGnd, 1 / 10_000);
        }
        const energized = ledConducting.get(`relay:${part.id}`) ?? false;
        if (isPinConnected(part.id, "vcc") && isPinConnected(part.id, "gnd")) {
          stampConductance(nVcc, nGnd, energized ? 1 / 70 : 1 / 10_000);
        }
        const nCom = nodeOfPin(part.id, "com");
        if (isPinConnected(part.id, "com") && isPinConnected(part.id, "no")) {
          stampConductance(nCom, nodeOfPin(part.id, "no"), energized ? 20 : 1e-9);
        }
        if (isPinConnected(part.id, "com") && isPinConnected(part.id, "nc")) {
          stampConductance(nCom, nodeOfPin(part.id, "nc"), energized ? 1e-9 : 20);
        }
      } else if (part.type === "pir_sensor") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 2000);
        const outV = part.props?.motion === "true" ? 3.3 : 0;
        stampVoltageSource(nodeOfPin(part.id, "out"), nGnd, outV, 100);
      } else if (part.type === "vibration_sensor") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 2000);
        const outV = part.props?.vibrating === "true" ? 5.0 : 0;
        stampVoltageSource(nodeOfPin(part.id, "do"), nGnd, outV, 100);
      } else if (part.type === "touch_sensor") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 2000);
        const outV = part.props?.touched === "true" ? 5.0 : 0;
        stampVoltageSource(nodeOfPin(part.id, "sig"), nGnd, outV, 100);
      } else if (part.type === "flame_sensor") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 2000);
        const detected = part.props?.flameDetected === "true";
        stampVoltageSource(nodeOfPin(part.id, "do"), nGnd, detected ? 5.0 : 0, 100);
        stampVoltageSource(nodeOfPin(part.id, "ao"), nGnd, detected ? 0.4 : 4.6, 100);
      } else if (part.type === "mic_module") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 2000);
        const pct = Math.min(100, Math.max(0, parseVolts(part.props?.soundLevel, 20)));
        stampVoltageSource(nodeOfPin(part.id, "ao"), nGnd, (pct / 100) * 5.0, 100);
        stampVoltageSource(nodeOfPin(part.id, "do"), nGnd, pct >= 50 ? 5.0 : 0, 100);
      } else if (part.type === "water_level") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 2000);
        const pct = Math.min(100, Math.max(0, parseVolts(part.props?.level, 0)));
        stampVoltageSource(nodeOfPin(part.id, "sig"), nGnd, (pct / 100) * 5.0, 100);
      } else if (part.type === "soil_moisture") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 2000);
        const pct = Math.min(100, Math.max(0, parseVolts(part.props?.moisture, 30)));
        stampVoltageSource(nodeOfPin(part.id, "ao"), nGnd, (pct / 100) * 5.0, 100);
        stampVoltageSource(nodeOfPin(part.id, "do"), nGnd, pct >= 50 ? 5.0 : 0, 100);
      } else if (part.type === "rain_sensor") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 2000);
        const pct = Math.min(100, Math.max(0, parseVolts(part.props?.rain, 0)));
        stampVoltageSource(nodeOfPin(part.id, "ao"), nGnd, (pct / 100) * 5.0, 100);
        stampVoltageSource(nodeOfPin(part.id, "do"), nGnd, pct >= 50 ? 5.0 : 0, 100);
      } else if (part.type === "joystick") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 2500);
        const xPct = Math.min(100, Math.max(0, parseVolts(part.props?.xPos, 50)));
        const yPct = Math.min(100, Math.max(0, parseVolts(part.props?.yPos, 50)));
        stampVoltageSource(nodeOfPin(part.id, "vrx"), nGnd, (xPct / 100) * 5.0, 100);
        stampVoltageSource(nodeOfPin(part.id, "vry"), nGnd, (yPct / 100) * 5.0, 100);
        const pressed = part.props?.pressed === "true";
        if (isPinConnected(part.id, "sw") && isPinConnected(part.id, "gnd")) {
          stampConductance(nodeOfPin(part.id, "sw"), nGnd, pressed ? 20 : 1e-9);
        }
      } else if (part.type === "dht11") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "vcc"), nGnd, 1 / 1000);
        stampVoltageSource(nodeOfPin(part.id, "data"), nGnd, 5.0, 4700);
      } else if (part.type === "rfid_rc522") {
        const nGnd = nodeOfPin(part.id, "gnd");
        stampConductance(nodeOfPin(part.id, "3v3"), nGnd, 1 / 1000);
        stampVoltageSource(nodeOfPin(part.id, "miso"), nGnd, 3.3, 4700);
      }
    }

    voltages = solveLinearSystem(A, b, n);

    // Check diode forward conduction consistency
    let changed = false;
    for (const part of graph.parts) {
      if (part.type === "led") {
        const nA = nodeOfPin(part.id, "anode");
        const nC = nodeOfPin(part.id, "cathode");
        const vA = nA >= 0 ? (voltages[nA] ?? 0) : 0;
        const vC = nC >= 0 ? (voltages[nC] ?? 0) : 0;
        const vf = ledForwardDrop(part.props?.color);
        const shouldConduct = vA - vC >= vf - 0.02;
        const prevConduct = ledConducting.get(String(part.id)) ?? true;
        ledConducting.set(String(part.id), shouldConduct);
        if (prevConduct !== shouldConduct) {
          changed = true;
        }
      } else if (part.type === "ir_led") {
        const nA = nodeOfPin(part.id, "anode");
        const nC = nodeOfPin(part.id, "cathode");
        const vA = nA >= 0 ? (voltages[nA] ?? 0) : 0;
        const vC = nC >= 0 ? (voltages[nC] ?? 0) : 0;
        const shouldConduct = vA - vC >= 1.18;
        const prevConduct = ledConducting.get(String(part.id)) ?? true;
        ledConducting.set(String(part.id), shouldConduct);
        if (prevConduct !== shouldConduct) changed = true;
      } else if (part.type === "rgb_led") {
        const nC = nodeOfPin(part.id, "cathode");
        const vC = nC >= 0 ? (voltages[nC] ?? 0) : 0;
        const channels: Array<[string, number]> = [
          ["r", 1.85],
          ["g", 2.2],
          ["b", 3.0],
        ];
        for (const [pinId, vf] of channels) {
          const nA = nodeOfPin(part.id, pinId);
          const vA = nA >= 0 ? (voltages[nA] ?? 0) : 0;
          const shouldConduct = vA - vC >= vf - 0.02;
          const key = `${part.id}:${pinId}`;
          const prevConduct = ledConducting.get(key) ?? true;
          ledConducting.set(key, shouldConduct);
          if (prevConduct !== shouldConduct) {
            changed = true;
          }
        }
      } else if (part.type === "diode") {
        const nA = nodeOfPin(part.id, "anode");
        const nC = nodeOfPin(part.id, "cathode");
        const vA = nA >= 0 ? (voltages[nA] ?? 0) : 0;
        const vC = nC >= 0 ? (voltages[nC] ?? 0) : 0;
        const vf = part.props?.model?.includes("0.3V") ? 0.3 : 0.7;
        const shouldConduct = vA - vC >= vf - 0.02;
        const prev = ledConducting.get(String(part.id)) ?? true;
        ledConducting.set(String(part.id), shouldConduct);
        if (prev !== shouldConduct) changed = true;
      } else if (part.type === "traffic_light") {
        const nC = nodeOfPin(part.id, "gnd");
        const vC = nC >= 0 ? (voltages[nC] ?? 0) : 0;
        const channels: Array<[string, number]> = [
          ["r", 1.85],
          ["y", 2.1],
          ["g", 2.2],
        ];
        for (const [pinId, vf] of channels) {
          const nA = nodeOfPin(part.id, pinId);
          const vA = nA >= 0 ? (voltages[nA] ?? 0) : 0;
          const shouldConduct = vA - vC >= vf - 0.02;
          const key = `${part.id}:${pinId}`;
          const prevConduct = ledConducting.get(key) ?? true;
          ledConducting.set(key, shouldConduct);
          if (prevConduct !== shouldConduct) changed = true;
        }
      } else if (part.type === "relay_module") {
        const nVcc = nodeOfPin(part.id, "vcc");
        const nGnd = nodeOfPin(part.id, "gnd");
        const nIn = nodeOfPin(part.id, "in");
        const vVcc = nVcc >= 0 ? (voltages[nVcc] ?? 0) : 0;
        const vGnd = nGnd >= 0 ? (voltages[nGnd] ?? 0) : 0;
        const vIn = nIn >= 0 ? (voltages[nIn] ?? 0) : 0;
        const isActiveLow = part.props?.trigger === "active_low";
        const hasPower = vVcc - vGnd >= 3.5;
        const shouldEnergize = hasPower && (isActiveLow ? vIn - vGnd < 1.5 : vIn - vGnd >= 2.5);
        const key = `relay:${part.id}`;
        const prev = ledConducting.get(key) ?? false;
        ledConducting.set(key, shouldEnergize);
        if (prev !== shouldEnergize) changed = true;
      } else if (part.type === "npn_transistor") {
        const nB = nodeOfPin(part.id, "b");
        const nE = nodeOfPin(part.id, "e");
        const vB = nB >= 0 ? (voltages[nB] ?? 0) : 0;
        const vE = nE >= 0 ? (voltages[nE] ?? 0) : 0;
        const shouldOn = vB - vE >= 0.65;
        const key = `npn:${part.id}`;
        const prevOn = ledConducting.get(key) ?? false;
        ledConducting.set(key, shouldOn);
        if (prevOn !== shouldOn) changed = true;
      }
    }
    if (!changed) break;
  }

  // Build readable outputs
  const netVoltages: Record<string, number> = {};
  if (gndNetId) netVoltages[gndNetId] = 0;
  activeNets.forEach((net, idx) => {
    netVoltages[net.id] = Number((voltages[idx] ?? 0).toFixed(3));
  });

  const voltageOfPin = (partId: number, pinId: string): number => {
    const netId = netlist.pinToNetId[`${partId}:${pinId}`];
    return netId ? (netVoltages[netId] ?? 0) : 0;
  };

  // Update dynamic states (capacitors, inductors & 555 comparator thresholds)
  for (const part of graph.parts) {
    if (part.type === "capacitor_electrolytic" || part.type === "capacitor_ceramic") {
      const pPlus = part.type === "capacitor_ceramic" ? "pin0" : "plus";
      const pMinus = part.type === "capacitor_ceramic" ? "pin1" : "minus";
      memory.capVoltages[part.id] =
        voltageOfPin(part.id, pPlus) - voltageOfPin(part.id, pMinus);
    } else if (part.type === "inductor") {
      const indH = parseInductanceHenrys(part.props?.inductance);
      const geq = dtSec / Math.max(1e-7, indH);
      const iPrev = memory.inductorCurrents?.[part.id] ?? 0;
      const vDiff = voltageOfPin(part.id, "pin0") - voltageOfPin(part.id, "pin1");
      if (!memory.inductorCurrents) memory.inductorCurrents = {};
      memory.inductorCurrents[part.id] = iPrev + geq * vDiff;
    } else if (part.type === "timer555") {
      const vVcc = voltageOfPin(part.id, "pin8") - voltageOfPin(part.id, "pin1");
      if (vVcc > 2.5) {
        const vTrig = voltageOfPin(part.id, "pin2") - voltageOfPin(part.id, "pin1");
        const vThres = voltageOfPin(part.id, "pin6") - voltageOfPin(part.id, "pin1");
        const q = memory.timer555High[part.id] ?? true;
        if (q && vThres >= (2 / 3) * vVcc) {
          memory.timer555High[part.id] = false;
        } else if (!q && vTrig <= (1 / 3) * vVcc) {
          memory.timer555High[part.id] = true;
        }
      }
    }
  }

  const ledStates: Record<number, LedSimState> = {};
  const rgbLedStates: Record<number, RgbLedSimState> = {};
  const sevenSegStates: Record<number, Record<string, boolean>> = {};
  const motorStates: Record<number, MotorSimState> = {};
  const buzzerActive: Record<number, boolean> = {};
  const benchPsuStates: Record<number, BenchPsuSimState> = {};
  const multimeterReadings: Record<number, string> = {};

  for (const part of graph.parts) {
    if (part.type === "led") {
      const vDiff = voltageOfPin(part.id, "anode") - voltageOfPin(part.id, "cathode");
      const vf = ledForwardDrop(part.props?.color);
      const isOn = Boolean(ledConducting.get(String(part.id))) && vDiff >= vf - 0.02;
      const currentMa = isOn ? Math.max(0, ((vDiff - vf) / 8) * 1000) : 0;
      const brightness = Math.min(1.3, currentMa / 14);
      ledStates[part.id] = {
        brightness: Number(brightness.toFixed(3)),
        currentMa: Number(currentMa.toFixed(2)),
        overcurrent: currentMa > 35,
      };
    } else if (part.type === "rgb_led") {
      const vC = voltageOfPin(part.id, "cathode");
      const chIntensity = (pinId: string, vf: number): number => {
        const vDiff = voltageOfPin(part.id, pinId) - vC;
        const on = Boolean(ledConducting.get(`${part.id}:${pinId}`)) && vDiff >= vf - 0.02;
        const ma = on ? Math.max(0, ((vDiff - vf) / 8) * 1000) : 0;
        return Number(Math.min(1, ma / 14).toFixed(3));
      };
      rgbLedStates[part.id] = {
        r: chIntensity("r", 1.85),
        g: chIntensity("g", 2.2),
        b: chIntensity("b", 3.0),
      };
    } else if (part.type === "buzzer") {
      const vDiff = Math.abs(voltageOfPin(part.id, "plus") - voltageOfPin(part.id, "minus"));
      buzzerActive[part.id] = vDiff >= 1.5;
    } else if (part.type === "dc_motor") {
      const vDiff = voltageOfPin(part.id, "plus") - voltageOfPin(part.id, "minus");
      const rpm = Math.abs(vDiff) >= 0.4 ? Math.round((vDiff / 5) * 1800) : 0;
      motorStates[part.id] = { rpm, voltage: Number(vDiff.toFixed(2)) };
    } else if (part.type === "seven_seg") {
      const vCom = voltageOfPin(part.id, "com");
      const segs: Record<string, boolean> = {};
      for (const seg of ["a", "b", "c", "d", "e", "f", "g"]) {
        segs[seg] = voltageOfPin(part.id, seg) - vCom >= 1.8;
      }
      sevenSegStates[part.id] = segs;
    } else if (part.type === "bench_psu") {
      const isOn = part.props?.output !== "OFF";
      const setV = isOn ? Math.min(12, Math.max(0, parseVolts(part.props?.voltage, 5))) : 0;
      const limitMa = parseVolts(part.props?.currentLimit, 500);
      const vOut = voltageOfPin(part.id, "plus") - voltageOfPin(part.id, "minus");
      const currentMa = isOn ? Math.max(0, ((setV - vOut) / 0.2) * 1000) : 0;
      benchPsuStates[part.id] = {
        voltage: Number(vOut.toFixed(2)),
        currentMa: Number(currentMa.toFixed(1)),
        overcurrent: currentMa > limitMa,
      };
    } else if (part.type === "multimeter") {
      const mode = part.props?.mode ?? "DC Voltage";
      const vRead = voltageOfPin(part.id, "v") - voltageOfPin(part.id, "com");
      if (mode === "Current") {
        const ma = (vRead / 0.1) * 1000;
        multimeterReadings[part.id] = `${ma.toFixed(1)} mA`;
      } else if (mode === "AC Voltage") {
        const vRms = Math.abs(vRead) * 0.7071;
        multimeterReadings[part.id] = `${vRms.toFixed(2)} V~`;
      } else if (mode === "Diode") {
        multimeterReadings[part.id] =
          vRead >= 2.95 || vRead < 0.05 ? "OL" : `${vRead.toFixed(3)} Vf`;
      } else if (mode === "Resistance" || mode === "Continuity") {
        if (vRead >= 0.995 || vRead < -0.05) {
          multimeterReadings[part.id] = "OL";
        } else {
          const rOhms = Math.max(0, (vRead * 1000) / Math.max(1e-5, 1.0 - vRead));
          if (mode === "Continuity") {
            multimeterReadings[part.id] =
              rOhms <= 50 ? `BEEP (${rOhms.toFixed(1)} Ω)` : `OPEN (${rOhms.toFixed(0)} Ω)`;
          } else if (rOhms >= 1000) {
            multimeterReadings[part.id] = `${(rOhms / 1000).toFixed(2)} kΩ`;
          } else {
            multimeterReadings[part.id] = `${rOhms.toFixed(1)} Ω`;
          }
        }
      } else {
        multimeterReadings[part.id] = `${vRead.toFixed(2)} V`;
      }
    }
  }

  return {
    netVoltages,
    ledStates,
    rgbLedStates,
    sevenSegStates,
    motorStates,
    buzzerActive,
    benchPsuStates,
    multimeterReadings,
  };
}
