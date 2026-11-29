import type { CircuitGraph, NetlistSolveResult } from "@/lib/circuit/types";
import {
  type ArduinoVmState,
  createArduinoVm,
  type PinModeKind,
  pushSerialRx,
  stepArduinoVm,
} from "./arduinoRunner";
import { type DynamicSimMemory, solveCircuitStep } from "./mnaSolver";
import type {
  BuzzerSimState,
  LcdDisplaySimState,
  LogicAnalyzerSimState,
  LogicChannelSample,
  OscilloscopeSimState,
  ScopeChannelSample,
  ScopeChannelStats,
  SerialPlotSample,
  SimulationSnapshot,
} from "./types";

const MAX_SCOPE_SAMPLES = 240;
const MAX_LOGIC_SAMPLES = 160;
const MAX_PLOT_SAMPLES = 120;

function computeScopeStats(
  samples: readonly ScopeChannelSample[],
  channel: "ch1" | "ch2"
): ScopeChannelStats | null {
  const pts: Array<{ t: number; v: number }> = [];
  for (const s of samples) {
    const val = s[channel];
    if (val !== null) pts.push({ t: s.timeMs, v: val });
  }
  if (pts.length === 0) return null;

  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (const p of pts) {
    if (p.v < min) min = p.v;
    if (p.v > max) max = p.v;
    sum += p.v;
  }
  const vpp = max - min;
  const avg = sum / pts.length;

  let freqHz: number | null = null;
  let dutyPct: number | null = null;
  if (vpp >= 0.4 && pts.length >= 6) {
    const mid = (min + max) * 0.5;
    let highCount = 0;
    const risingTimes: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      if (pts[i]!.v >= mid) highCount++;
      if (i > 0 && pts[i - 1]!.v < mid && pts[i]!.v >= mid) {
        risingTimes.push(pts[i]!.t);
      }
    }
    dutyPct = Number(((highCount / pts.length) * 100).toFixed(1));
    if (risingTimes.length >= 2) {
      const spanMs = risingTimes[risingTimes.length - 1]! - risingTimes[0]!;
      const periods = risingTimes.length - 1;
      if (spanMs > 0) {
        freqHz = Number(((periods * 1000) / spanMs).toFixed(1));
      }
    }
  }

  return {
    min: Number(min.toFixed(2)),
    max: Number(max.toFixed(2)),
    vpp: Number(vpp.toFixed(2)),
    avg: Number(avg.toFixed(2)),
    freqHz,
    dutyPct,
  };
}

function parsePlotNumbers(line: string): number[] {
  const nums: number[] = [];
  const matches = line.match(/-?\d+(?:\.\d+)?/g);
  if (!matches) return nums;
  for (const token of matches.slice(0, 4)) {
    const val = Number(token);
    if (Number.isFinite(val)) nums.push(val);
  }
  return nums;
}

/**
 * Stateful browser simulation session driving MCU sketches (`.ino`),
 * transient Modified Nodal Analysis (MNA), Serial Monitor/Plotter, and lab instruments.
 */
export class BrowserSimulationSession {
  private vms = new Map<number, ArduinoVmState>();
  private memory: DynamicSimMemory = { capVoltages: {}, timer555High: {} };
  private lastNetVoltages: Record<string, number> = {};
  private serialLogs: string[] = [];
  private serialPlotSamples: SerialPlotSample[] = [];
  private scopeBuffers = new Map<number, ScopeChannelSample[]>();
  private logicBuffers = new Map<number, LogicChannelSample[]>();
  private simTimeMs = 0;

  reset(): void {
    this.vms.clear();
    this.memory = { capVoltages: {}, timer555High: {} };
    this.lastNetVoltages = {};
    this.serialLogs = [];
    this.serialPlotSamples = [];
    this.scopeBuffers.clear();
    this.logicBuffers.clear();
    this.simTimeMs = 0;
  }

  sendSerialInput(partId: number | null, text: string): void {
    if (!text) return;
    const targetVm =
      (partId !== null ? this.vms.get(partId) : undefined) ??
      this.vms.values().next().value;
    if (targetVm) {
      pushSerialRx(targetVm, text);
    }
    this.serialLogs = [...this.serialLogs.slice(-99), `[TX] ${text.trimEnd()}`];
  }

  step(
    graph: CircuitGraph,
    netlist: NetlistSolveResult,
    dtMs: number,
    pressedPartIds: ReadonlySet<number>
  ): SimulationSnapshot {
    this.simTimeMs += dtMs;

    const codeByPart = new Map<number, string>();
    for (const file of graph.sourceFiles) {
      if (file.partId > 0 && (file.language === "ino" || file.language === "cpp")) {
        codeByPart.set(file.partId, file.content);
      }
    }

    const mcuParts = graph.parts.filter(
      (part) =>
        part.type === "arduino_uno" ||
        part.type === "arduino_nano" ||
        part.type === "esp32_devkit" ||
        part.type === "esp8266_nodemcu"
    );

    const mcuPinVoltages: Record<string, number> = {};
    const mcuPinModes: Record<string, PinModeKind> = {};

    const syncMcuOutputs = (partId: number, vm: ArduinoVmState) => {
      for (const [pinId, mode] of Object.entries(vm.pinModes)) {
        mcuPinModes[`${partId}:${pinId}`] = mode;
        if (mode === "OUTPUT" && !(pinId in vm.pinOutputs)) {
          mcuPinVoltages[`${partId}:${pinId}`] = 0;
        }
      }
      for (const [pinId, volts] of Object.entries(vm.pinOutputs)) {
        mcuPinVoltages[`${partId}:${pinId}`] = volts;
      }
    };

    const appendSerial = (label: string, line: string) => {
      this.serialLogs = [...this.serialLogs.slice(-99), `[${label}] ${line}`];
      const nums = parsePlotNumbers(line);
      if (nums.length > 0) {
        this.serialPlotSamples = [
          ...this.serialPlotSamples.slice(-(MAX_PLOT_SAMPLES - 1)),
          { timeMs: this.simTimeMs, values: nums },
        ];
      }
    };

    const readEchoDurationUs = (partId: number, echoPinId: string): number => {
      const echoNet = netlist.pinToNetId[`${partId}:${echoPinId}`];
      if (!echoNet) return 580;
      const sensor = graph.parts.find(
        (p) => p.type === "ultrasonic_hcsr04" && netlist.pinToNetId[`${p.id}:echo`] === echoNet
      );
      const cm = Number.parseFloat(sensor?.props?.distanceCm ?? "45");
      const validCm = Number.isFinite(cm) ? Math.max(2, Math.min(400, cm)) : 45;
      return Math.round((validCm * 2) / 0.0343);
    };

    const makePinCtx = (partId: number) => ({
      simTimeMs: this.simTimeMs,
      readPinVolts: (pinId: string) => {
        const netId = netlist.pinToNetId[`${partId}:${pinId}`];
        return netId ? (this.lastNetVoltages[netId] ?? 0) : 0;
      },
      readEchoDurationUs: (pinId: string) => readEchoDurationUs(partId, pinId),
    });

    if (mcuParts.length > 0) {
      for (const part of mcuParts) {
        const code = codeByPart.get(part.id) ?? part.code ?? "";
        let vm = this.vms.get(part.id);
        if (!vm) {
          vm = createArduinoVm(part.id, part.type, code);
          this.vms.set(part.id, vm);
        }
        stepArduinoVm(
          vm,
          code,
          0,
          (line) => appendSerial(part.label, line),
          makePinCtx(part.id),
          { setupOnly: true }
        );
        syncMcuOutputs(part.id, vm);
      }

      const preSolved = solveCircuitStep(
        graph,
        netlist,
        dtMs,
        mcuPinVoltages,
        pressedPartIds,
        {
          capVoltages: { ...this.memory.capVoltages },
          timer555High: { ...this.memory.timer555High },
        },
        mcuPinModes
      );
      this.lastNetVoltages = preSolved.netVoltages;

      for (const part of mcuParts) {
        const code = codeByPart.get(part.id) ?? part.code ?? "";
        const vm = this.vms.get(part.id);
        if (!vm) continue;
        stepArduinoVm(
          vm,
          code,
          dtMs,
          (line) => appendSerial(part.label, line),
          makePinCtx(part.id)
        );
        syncMcuOutputs(part.id, vm);
      }
    }

    this.memory.simTimeMs = this.simTimeMs;
    const solved = solveCircuitStep(
      graph,
      netlist,
      dtMs,
      mcuPinVoltages,
      pressedPartIds,
      this.memory,
      mcuPinModes
    );
    this.lastNetVoltages = solved.netVoltages;

    const voltageOf = (partId: number, pinId: string): number | null => {
      const netId = netlist.pinToNetId[`${partId}:${pinId}`];
      return netId ? (solved.netVoltages[netId] ?? 0) : null;
    };

    // Instrument capture: Oscilloscopes & Logic Analyzers
    const oscilloscopes: Record<number, OscilloscopeSimState> = {};
    const logicAnalyzers: Record<number, LogicAnalyzerSimState> = {};
    const buzzerStates: Record<number, BuzzerSimState> = {};
    const servoAngles: Record<number, number> = {};
    const lcdDisplays: Record<number, LcdDisplaySimState> = {};

    for (const part of graph.parts) {
      if (part.type === "lcd_16x2") {
        const vVcc = (voltageOf(part.id, "vcc") ?? 0) - (voltageOf(part.id, "gnd") ?? 0);
        const sdaNet = netlist.pinToNetId[`${part.id}:sda`];
        let l1 = part.props?.text1 ?? "Seko Labs";
        let l2 = part.props?.text2 ?? "Ready...";
        for (const vm of this.vms.values()) {
          const mcuHasWire =
            sdaNet &&
            (netlist.pinToNetId[`${vm.partId}:A4`] === sdaNet ||
              netlist.pinToNetId[`${vm.partId}:SDA`] === sdaNet ||
              netlist.pinToNetId[`${vm.partId}:GPIO21`] === sdaNet);
          if (mcuHasWire || (vm.lcdLines[0] || vm.lcdLines[1])) {
            if (vm.lcdLines[0] || vm.lcdLines[1]) {
              l1 = vm.lcdLines[0];
              l2 = vm.lcdLines[1];
            }
          }
        }
        lcdDisplays[part.id] = { line1: l1, line2: l2, powered: vVcc >= 3.0 };
      } else if (part.type === "oscilloscope") {
        const vGnd = voltageOf(part.id, "gnd") ?? 0;
        const v1 = voltageOf(part.id, "ch1");
        const v2 = voltageOf(part.id, "ch2");
        const buf = this.scopeBuffers.get(part.id) ?? [];
        const nextSample: ScopeChannelSample = {
          timeMs: this.simTimeMs,
          ch1: v1 !== null ? Number((v1 - vGnd).toFixed(3)) : null,
          ch2: v2 !== null ? Number((v2 - vGnd).toFixed(3)) : null,
        };
        const updated = [...buf.slice(-(MAX_SCOPE_SAMPLES - 1)), nextSample];
        this.scopeBuffers.set(part.id, updated);
        oscilloscopes[part.id] = {
          samples: updated,
          ch1Stats: computeScopeStats(updated, "ch1"),
          ch2Stats: computeScopeStats(updated, "ch2"),
        };
      } else if (part.type === "logic_analyzer") {
        const vGnd = voltageOf(part.id, "gnd") ?? 0;
        const thresholdStr = part.props?.threshold ?? "2.0V";
        const threshV = Number.parseFloat(thresholdStr) || 2.0;
        const bit = (pin: string): 0 | 1 => {
          const v = voltageOf(part.id, pin);
          return v !== null && v - vGnd >= threshV ? 1 : 0;
        };
        const buf = this.logicBuffers.get(part.id) ?? [];
        const nextSample: LogicChannelSample = {
          timeMs: this.simTimeMs,
          channels: [
            bit("ch0"),
            bit("ch1"),
            bit("ch2"),
            bit("ch3"),
            bit("ch4"),
            bit("ch5"),
            bit("ch6"),
            bit("ch7"),
          ],
        };
        const updated = [...buf.slice(-(MAX_LOGIC_SAMPLES - 1)), nextSample];
        this.logicBuffers.set(part.id, updated);
        logicAnalyzers[part.id] = { samples: updated };
      } else if (part.type === "buzzer") {
        const active = Boolean(solved.buzzerActive[part.id]);
        let freqHz = 440;
        const plusNet = netlist.pinToNetId[`${part.id}:plus`];
        if (plusNet) {
          for (const vm of this.vms.values()) {
            for (const [pin, f] of Object.entries(vm.tonePinFreq)) {
              if (netlist.pinToNetId[`${vm.partId}:${pin}`] === plusNet) {
                freqHz = f;
              }
            }
          }
        }
        buzzerStates[part.id] = { active, freqHz };
      } else if (part.type === "servo") {
        let angle = 90;
        const sigNet = netlist.pinToNetId[`${part.id}:sig`];
        let matched = false;
        if (sigNet) {
          for (const vm of this.vms.values()) {
            for (const [pin, deg] of Object.entries(vm.servoPinAngles)) {
              if (netlist.pinToNetId[`${vm.partId}:${pin}`] === sigNet) {
                angle = deg;
                matched = true;
              }
            }
          }
        }
        if (!matched) {
          const vSig = voltageOf(part.id, "sig") ?? 0;
          angle = Math.min(180, Math.max(0, Math.round((vSig / 5) * 180)));
        }
        servoAngles[part.id] = angle;
      }
    }

    return {
      running: true,
      simTimeMs: this.simTimeMs,
      netVoltages: solved.netVoltages,
      ledStates: solved.ledStates,
      rgbLedStates: solved.rgbLedStates,
      buzzerStates,
      servoAngles,
      multimeterReadings: solved.multimeterReadings,
      oscilloscopes,
      logicAnalyzers,
      benchPsuStates: solved.benchPsuStates,
      lcdDisplays,
      sevenSegStates: solved.sevenSegStates,
      motorStates: solved.motorStates,
      mcuPinVoltages,
      serialLogs: this.serialLogs,
      serialPlotSamples: this.serialPlotSamples,
    };
  }
}
