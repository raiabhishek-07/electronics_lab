export interface LedSimState {
  brightness: number;
  currentMa: number;
  overcurrent: boolean;
}

export interface RgbLedSimState {
  r: number;
  g: number;
  b: number;
}

export interface BuzzerSimState {
  active: boolean;
  freqHz: number;
}

export interface ScopeChannelStats {
  min: number;
  max: number;
  vpp: number;
  avg: number;
  freqHz: number | null;
  dutyPct: number | null;
}

export interface ScopeChannelSample {
  timeMs: number;
  ch1: number | null;
  ch2: number | null;
}

export interface OscilloscopeSimState {
  samples: ScopeChannelSample[];
  ch1Stats: ScopeChannelStats | null;
  ch2Stats: ScopeChannelStats | null;
}

export interface LogicChannelSample {
  timeMs: number;
  channels: [0 | 1, 0 | 1, 0 | 1, 0 | 1];
}

export interface LogicAnalyzerSimState {
  samples: LogicChannelSample[];
}

export interface BenchPsuSimState {
  voltage: number;
  currentMa: number;
  overcurrent: boolean;
}

export interface SerialPlotSample {
  timeMs: number;
  values: number[];
}

export interface SimulationSnapshot {
  running: boolean;
  simTimeMs: number;
  /** Solved node voltage (V) keyed by `CircuitNet.id`. */
  netVoltages: Record<string, number>;
  /** LED illumination & current keyed by `part.id`. */
  ledStates: Record<number, LedSimState>;
  /** Common-cathode RGB LED intensity (0..1 per channel) keyed by `part.id`. */
  rgbLedStates: Record<number, RgbLedSimState>;
  /** Piezo/active buzzer state keyed by `part.id`. */
  buzzerStates: Record<number, BuzzerSimState>;
  /** SG90 micro servo shaft angle (0..180 deg) keyed by `part.id`. */
  servoAngles: Record<number, number>;
  /** Formatted readout keyed by multimeter `part.id`. */
  multimeterReadings: Record<number, string>;
  /** Rolling oscilloscope traces & measurements keyed by `part.id`. */
  oscilloscopes: Record<number, OscilloscopeSimState>;
  /** Rolling 4-channel logic analyzer traces keyed by `part.id`. */
  logicAnalyzers: Record<number, LogicAnalyzerSimState>;
  /** Benchtop adjustable DC power supply telemetry keyed by `part.id`. */
  benchPsuStates: Record<number, BenchPsuSimState>;
  /** Currently driven MCU digital/PWM pin outputs (`"partId:pinId"` -> Volts). */
  mcuPinVoltages: Record<string, number>;
  /** Buffered lines printed via Arduino `Serial.print` / `Serial.println`. */
  serialLogs: string[];
  /** Numeric series extracted from Serial output for Serial Plotter. */
  serialPlotSamples: SerialPlotSample[];
}

export const EMPTY_SIM_SNAPSHOT: SimulationSnapshot = {
  running: false,
  simTimeMs: 0,
  netVoltages: {},
  ledStates: {},
  rgbLedStates: {},
  buzzerStates: {},
  servoAngles: {},
  multimeterReadings: {},
  oscilloscopes: {},
  logicAnalyzers: {},
  benchPsuStates: {},
  mcuPinVoltages: {},
  serialLogs: [],
  serialPlotSamples: [],
};
