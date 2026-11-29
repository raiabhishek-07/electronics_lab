import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { dezToCircuitGraph } from "@/lib/circuit/dezConverter";
import { solveCircuitNets } from "@/lib/circuit/netlist";
import type { CircuitGraph } from "@/lib/circuit/types";
import { parseDezDocument } from "@/lib/dez/validator";
import { BrowserSimulationSession } from "../simulationEngine";

function loadExample(fileName: string) {
  const raw = fs.readFileSync(
    path.resolve(process.cwd(), "..", "assets", "examples", fileName),
    "utf8"
  );
  const parsed = parseDezDocument(raw);
  if (!parsed.ok) throw new Error(parsed.error);
  const graph = dezToCircuitGraph(parsed.data);
  const netlist = solveCircuitNets(graph);
  return { graph, netlist };
}

describe("Unified Browser MNA & Arduino Simulation Engine", () => {
  it("illuminates the LED in LED_with_battery.dez with realistic current", () => {
    const { graph, netlist } = loadExample("LED_with_battery.dez");
    const sim = new BrowserSimulationSession();
    const snap = sim.step(graph, netlist, 20, new Set());

    expect(snap.running).toBe(true);
    const led = graph.parts.find((p) => p.type === "led");
    expect(led).toBeDefined();
    if (!led) return;

    const ledState = snap.ledStates[led.id];
    expect(ledState).toBeDefined();
    expect(ledState?.brightness).toBeGreaterThan(0.5);
    expect(ledState?.currentMa).toBeGreaterThan(10);
    expect(ledState?.overcurrent).toBe(false);
  });

  it("solves Voltage_divider_multimeter.dez to read ~4.50 V on the virtual multimeter", () => {
    const { graph, netlist } = loadExample("Voltage_divider_multimeter.dez");
    const sim = new BrowserSimulationSession();
    const snap = sim.step(graph, netlist, 20, new Set());

    const dmm = graph.parts.find((p) => p.type === "multimeter");
    expect(dmm).toBeDefined();
    if (!dmm) return;

    const reading = snap.multimeterReadings[dmm.id];
    expect(reading).toBeDefined();
    const volts = Number.parseFloat(reading ?? "0");
    expect(volts).toBeGreaterThan(4.3);
    expect(volts).toBeLessThan(4.7);
  });

  it("runs Arduino Blink sketch in Arduino_LED_on_pin_13.dez, toggling LED and streaming Serial output", () => {
    const { graph, netlist } = loadExample("Arduino_LED_on_pin_13.dez");
    const sim = new BrowserSimulationSession();
    const led = graph.parts.find((p) => p.type === "led");
    expect(led).toBeDefined();
    if (!led) return;

    // First 30ms step: setup() runs, D13 set HIGH, Serial prints Blink started & Blink #1
    const snap1 = sim.step(graph, netlist, 30, new Set());
    expect(snap1.mcuPinVoltages["1:D13"]).toBe(5);
    expect(snap1.ledStates[led.id]?.brightness).toBeGreaterThan(0.5);
    expect(snap1.serialLogs.some((l) => l.includes("Blink started"))).toBe(true);
    expect(snap1.serialLogs.some((l) => l.includes("Blink #1"))).toBe(true);

    // Advance past the 1000ms delay so digitalWrite(LED_PIN, LOW) executes
    let snapLow = snap1;
    for (let i = 0; i < 40; i++) {
      snapLow = sim.step(graph, netlist, 30, new Set());
    }
    expect(snapLow.mcuPinVoltages["1:D13"]).toBe(0);
    expect(snapLow.ledStates[led.id]?.brightness).toBe(0);
  });

  it("oscillates NE555 astable output across transient capacitor steps in 555_LED_blinker.dez", () => {
    const { graph, netlist } = loadExample("555_LED_blinker.dez");
    const sim = new BrowserSimulationSession();
    const led = graph.parts.find((p) => p.type === "led");
    expect(led).toBeDefined();
    if (!led) return;

    const brightnessSamples: number[] = [];
    for (let i = 0; i < 60; i++) {
      const snap = sim.step(graph, netlist, 5, new Set());
      brightnessSamples.push(snap.ledStates[led.id]?.brightness ?? 0);
    }

    const hasOn = brightnessSamples.some((b) => b > 0.3);
    const hasOff = brightnessSamples.some((b) => b < 0.1);
    expect(hasOn).toBe(true);
    expect(hasOff).toBe(true);
  });

  it("simulates INPUT_PULLUP + digitalRead + if/else responding to a pressed tactile pushbutton", () => {
    const buttonSketch = `
void setup() {
  pinMode(13, OUTPUT);
  pinMode(2, INPUT_PULLUP);
  Serial.begin(9600);
}
void loop() {
  if (digitalRead(2) == LOW) {
    digitalWrite(13, HIGH);
    Serial.println("BTN:DOWN");
  } else {
    digitalWrite(13, LOW);
  }
  delay(20);
}
`;
    const graph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "Button Test",
      notes: "",
      nextId: 10,
      parts: [
        { id: 1, type: "arduino_uno", label: "UNO1", views: { breadboard: { at: [0, 0] } }, props: {} },
        { id: 2, type: "pushbutton", label: "SW1", views: { breadboard: { at: [500, 0] } }, props: {} },
        { id: 3, type: "resistor", label: "R1", views: { breadboard: { at: [800, 0] } }, props: { resistance: "220Ω" } },
        { id: 4, type: "led", label: "LED1", views: { breadboard: { at: [1000, 0] } }, props: { color: "Red" } },
      ],
      wires: [
        { id: 5, view: "breadboard", color: "#22c55e", from: { part: 1, pin: "D2" }, to: { part: 2, pin: "pin1" }, points: [[100, 0], [500, 0]] },
        { id: 6, view: "breadboard", color: "#1e293b", from: { part: 2, pin: "pin2" }, to: { part: 1, pin: "GND" }, points: [[700, 0], [200, 100]] },
        { id: 7, view: "breadboard", color: "#f97316", from: { part: 1, pin: "D13" }, to: { part: 3, pin: "pin0" }, points: [[300, 200], [800, 0]] },
        { id: 8, view: "breadboard", color: "#f97316", from: { part: 3, pin: "pin1" }, to: { part: 4, pin: "anode" }, points: [[900, 0], [1000, 0]] },
        { id: 9, view: "breadboard", color: "#1e293b", from: { part: 4, pin: "cathode" }, to: { part: 1, pin: "GND" }, points: [[1100, 0], [200, 100]] },
      ],
      library: {},
      sourceFiles: [{ id: "uno:1", partId: 1, path: "sketch.ino", language: "ino", content: buttonSketch }],
      legacyMeta: {},
    };

    const netlist = solveCircuitNets(graph);
    const sim = new BrowserSimulationSession();

    // Released: INPUT_PULLUP holds D2 near 5V => digitalRead(2) is HIGH => D13 stays 0V
    const released = sim.step(graph, netlist, 25, new Set());
    expect(released.mcuPinVoltages["1:D13"]).toBe(0);
    expect(released.ledStates[4]?.brightness).toBe(0);

    // Pressed: SW1 bridges D2 to GND => digitalRead(2) is LOW => D13 drives HIGH & Serial logs BTN:DOWN
    const pressed = sim.step(graph, netlist, 25, new Set([2]));
    expect(pressed.mcuPinVoltages["1:D13"]).toBe(5);
    expect(pressed.ledStates[4]?.brightness).toBeGreaterThan(0.5);
    expect(pressed.serialLogs.some((line) => line.includes("BTN:DOWN"))).toBe(true);
  });

  it("simulates analogRead(A0) + map() + analogWrite() + for loop with a Potentiometer", () => {
    const potSketch = `
int sensorValue = 0;
void setup() {
  pinMode(9, OUTPUT);
  Serial.begin(9600);
}
void loop() {
  sensorValue = analogRead(A0);
  analogWrite(9, map(sensorValue, 0, 1023, 0, 255));
  for (int i = 0; i < 2; i++) {
    Serial.println("POT=" + String(sensorValue));
  }
  delay(50);
}
`;
    const baseGraph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "Pot Dimmer Test",
      notes: "",
      nextId: 11,
      parts: [
        { id: 1, type: "arduino_uno", label: "UNO1", views: { breadboard: { at: [0, 0] } }, props: {} },
        { id: 2, type: "potentiometer", label: "RV1", views: { breadboard: { at: [400, 0] } }, props: { resistance: "10kΩ", position: "75%" } },
        { id: 3, type: "resistor", label: "R1", views: { breadboard: { at: [700, 0] } }, props: { resistance: "220Ω" } },
        { id: 4, type: "led", label: "LED1", views: { breadboard: { at: [900, 0] } }, props: { color: "Green" } },
      ],
      wires: [
        { id: 5, view: "breadboard", color: "#ef4444", from: { part: 1, pin: "5V" }, to: { part: 2, pin: "leg1" }, points: [[100, 200], [400, 0]] },
        { id: 6, view: "breadboard", color: "#1e293b", from: { part: 2, pin: "leg2" }, to: { part: 1, pin: "GND" }, points: [[600, 0], [200, 200]] },
        { id: 7, view: "breadboard", color: "#3b82f6", from: { part: 2, pin: "wiper" }, to: { part: 1, pin: "A0" }, points: [[500, 0], [300, 200]] },
        { id: 8, view: "breadboard", color: "#f97316", from: { part: 1, pin: "D9" }, to: { part: 3, pin: "pin0" }, points: [[400, 200], [700, 0]] },
        { id: 9, view: "breadboard", color: "#f97316", from: { part: 3, pin: "pin1" }, to: { part: 4, pin: "anode" }, points: [[800, 0], [900, 0]] },
        { id: 10, view: "breadboard", color: "#1e293b", from: { part: 4, pin: "cathode" }, to: { part: 1, pin: "GND" }, points: [[1000, 0], [200, 200]] },
      ],
      library: {},
      sourceFiles: [{ id: "uno:1", partId: 1, path: "sketch.ino", language: "ino", content: potSketch }],
      legacyMeta: {},
    };

    const netlist = solveCircuitNets(baseGraph);
    const sim = new BrowserSimulationSession();

    // At 75% wiper (leg1=5V, leg2=GND): V(A0) = 5V * (1 - 0.75) = 1.25V -> D9 PWM ~= 1.24V
    const snapLow = sim.step(baseGraph, netlist, 60, new Set());
    expect(snapLow.mcuPinVoltages["1:D9"]).toBeGreaterThan(1.0);
    expect(snapLow.mcuPinVoltages["1:D9"]).toBeLessThan(1.5);
    expect(snapLow.serialLogs.some((line) => line.includes("POT="))).toBe(true);

    // Adjust wiper to 25% -> V(A0) = 3.75V -> D9 PWM ~= 3.75V and Green LED illuminates (0 -> ~0.44 brightness)
    const highGraph: CircuitGraph = {
      ...baseGraph,
      parts: baseGraph.parts.map((p) =>
        p.id === 2 ? { ...p, props: { ...p.props, position: "25%" } } : p
      ),
    };
    const snapHigh = sim.step(highGraph, netlist, 60, new Set());
    expect(snapLow.ledStates[4]?.brightness).toBe(0);
    expect(snapHigh.mcuPinVoltages["1:D9"]).toBeGreaterThan(3.4);
    expect(snapHigh.mcuPinVoltages["1:D9"]).toBeLessThan(4.1);
    expect(snapHigh.ledStates[4]?.brightness).toBeGreaterThan(0.3);
  });

  it("supports Serial TX input (available/parseInt), Serial Plotter samples, Servo.write(), and RGB LED", () => {
    const sketch = `
Servo arm;
void setup() {
  Serial.begin(9600);
  arm.attach(9);
  pinMode(10, OUTPUT);
}
void loop() {
  if (Serial.available() > 0) {
    int angle = Serial.parseInt();
    arm.write(angle);
    digitalWrite(10, HIGH);
    Serial.println(angle);
  }
  delay(20);
}
`;
    const graph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "Serial + Servo + RGB",
      notes: "",
      nextId: 10,
      parts: [
        { id: 1, type: "arduino_uno", label: "UNO1", views: { breadboard: { at: [0, 0] } }, props: {} },
        { id: 2, type: "servo", label: "SRV1", views: { breadboard: { at: [400, 0] } }, props: {} },
        { id: 3, type: "rgb_led", label: "RGB1", views: { breadboard: { at: [700, 0] } }, props: {} },
      ],
      wires: [
        { id: 4, view: "breadboard", from: { part: 1, pin: "D9" }, to: { part: 2, pin: "sig" }, points: [[100, 100], [400, 0]] },
        { id: 5, view: "breadboard", from: { part: 1, pin: "D10" }, to: { part: 3, pin: "r" }, points: [[200, 100], [700, 0]] },
        { id: 6, view: "breadboard", from: { part: 3, pin: "cathode" }, to: { part: 1, pin: "GND" }, points: [[800, 0], [300, 100]] },
      ],
      library: {},
      sourceFiles: [{ id: "uno:1", partId: 1, path: "sketch.ino", language: "ino", content: sketch }],
      legacyMeta: {},
    };

    const netlist = solveCircuitNets(graph);
    const sim = new BrowserSimulationSession();
    sim.step(graph, netlist, 25, new Set());
    sim.sendSerialInput(1, "135\n");
    const snap = sim.step(graph, netlist, 25, new Set());

    expect(snap.servoAngles[2]).toBe(135);
    expect(snap.rgbLedStates[3]?.r).toBeGreaterThan(0.5);
    expect(snap.serialLogs.some((l) => l.includes("[TX] 135"))).toBe(true);
    expect(snap.serialPlotSamples.some((s) => s.values.includes(135))).toBe(true);
  });

  it("captures Oscilloscope, Logic Analyzer, Bench PSU load, and Resistance/Current Multimeter readings", () => {
    const graph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "Instruments Bench Test",
      notes: "",
      nextId: 12,
      parts: [
        { id: 1, type: "bench_psu", label: "PSU1", views: { breadboard: { at: [0, 0] } }, props: { voltage: "10V" } },
        { id: 2, type: "resistor", label: "R1", views: { breadboard: { at: [300, 0] } }, props: { resistance: "1kΩ" } },
        { id: 3, type: "multimeter", label: "DMM1", views: { breadboard: { at: [600, 0] } }, props: { mode: "Current" } },
        { id: 4, type: "oscilloscope", label: "OSC1", views: { breadboard: { at: [900, 0] } }, props: {} },
        { id: 5, type: "logic_analyzer", label: "LA1", views: { breadboard: { at: [1200, 0] } }, props: {} },
      ],
      wires: [
        { id: 6, view: "breadboard", from: { part: 1, pin: "plus" }, to: { part: 2, pin: "pin0" }, points: [[100, 0], [300, 0]] },
        { id: 7, view: "breadboard", from: { part: 2, pin: "pin1" }, to: { part: 3, pin: "v" }, points: [[400, 0], [600, 0]] },
        { id: 8, view: "breadboard", from: { part: 3, pin: "com" }, to: { part: 1, pin: "minus" }, points: [[700, 0], [0, 0]] },
        { id: 9, view: "breadboard", from: { part: 4, pin: "ch1" }, to: { part: 1, pin: "plus" }, points: [[900, 0], [100, 0]] },
        { id: 10, view: "breadboard", from: { part: 4, pin: "gnd" }, to: { part: 1, pin: "minus" }, points: [[1000, 0], [0, 0]] },
        { id: 11, view: "breadboard", from: { part: 5, pin: "ch0" }, to: { part: 1, pin: "plus" }, points: [[1200, 0], [100, 0]] },
      ],
      library: {},
      sourceFiles: [],
      legacyMeta: {},
    };

    const netlist = solveCircuitNets(graph);
    const sim = new BrowserSimulationSession();
    const snap = sim.step(graph, netlist, 20, new Set());

    // 10V / 1kΩ ~= 10 mA
    expect(snap.benchPsuStates[1]?.voltage).toBeGreaterThan(9.8);
    expect(snap.benchPsuStates[1]?.currentMa).toBeGreaterThan(9.0);
    expect(snap.benchPsuStates[1]?.currentMa).toBeLessThan(11.0);
    expect(snap.multimeterReadings[3]).toContain("mA");
    const ma = Number.parseFloat(snap.multimeterReadings[3] ?? "0");
    expect(ma).toBeGreaterThan(9.5);
    expect(ma).toBeLessThan(10.5);

    expect(snap.oscilloscopes[4]?.samples.length).toBe(1);
    expect(snap.oscilloscopes[4]?.ch1Stats?.max).toBeGreaterThan(9.8);
    expect(snap.logicAnalyzers[5]?.samples[0]?.channels[0]).toBe(1);
  });

  it("simulates NPN transistor motor driver, 7-segment display, and 16x2 I2C LCD output", () => {
    const sketch = `
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() {
  pinMode(4, OUTPUT);
  pinMode(5, OUTPUT);
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Motor: ON");
}
void loop() {
  digitalWrite(4, HIGH);
  digitalWrite(5, HIGH);
  delay(20);
}
`;
    const graph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "LCD + NPN + Motor + 7Seg",
      notes: "",
      nextId: 20,
      parts: [
        { id: 1, type: "arduino_uno", label: "UNO1", views: { breadboard: { at: [0, 0] } }, props: {} },
        { id: 2, type: "npn_transistor", label: "Q1", views: { breadboard: { at: [400, 0] } }, props: {} },
        { id: 3, type: "dc_motor", label: "M1", views: { breadboard: { at: [700, 0] } }, props: {} },
        { id: 4, type: "seven_seg", label: "SEG1", views: { breadboard: { at: [1000, 0] } }, props: {} },
        { id: 5, type: "lcd_16x2", label: "LCD1", views: { breadboard: { at: [1400, 0] } }, props: {} },
      ],
      wires: [
        { id: 6, view: "breadboard", from: { part: 1, pin: "D4" }, to: { part: 2, pin: "b" }, points: [[100, 0], [500, 0]] },
        { id: 7, view: "breadboard", from: { part: 2, pin: "e" }, to: { part: 1, pin: "GND" }, points: [[400, 0], [50, 100]] },
        { id: 8, view: "breadboard", from: { part: 1, pin: "5V" }, to: { part: 3, pin: "plus" }, points: [[150, 100], [700, 0]] },
        { id: 9, view: "breadboard", from: { part: 3, pin: "minus" }, to: { part: 2, pin: "c" }, points: [[800, 0], [600, 0]] },
        { id: 10, view: "breadboard", from: { part: 1, pin: "D5" }, to: { part: 4, pin: "a" }, points: [[200, 100], [1000, 120]] },
        { id: 11, view: "breadboard", from: { part: 4, pin: "com" }, to: { part: 1, pin: "GND" }, points: [[1240, 120], [50, 100]] },
        { id: 12, view: "breadboard", from: { part: 1, pin: "5V" }, to: { part: 5, pin: "vcc" }, points: [[150, 100], [1500, 620]] },
        { id: 13, view: "breadboard", from: { part: 5, pin: "gnd" }, to: { part: 1, pin: "GND" }, points: [[1400, 620], [50, 100]] },
        { id: 14, view: "breadboard", from: { part: 1, pin: "A4" }, to: { part: 5, pin: "sda" }, points: [[300, 100], [1600, 620]] },
      ],
      library: {},
      sourceFiles: [{ id: "uno:1", partId: 1, path: "sketch.ino", language: "ino", content: sketch }],
      legacyMeta: {},
    };

    const netlist = solveCircuitNets(graph);
    const sim = new BrowserSimulationSession();
    const snap = sim.step(graph, netlist, 25, new Set());

    expect(snap.motorStates[3]?.rpm).toBeGreaterThan(1000);
    expect(snap.sevenSegStates[4]?.a).toBe(true);
    expect(snap.sevenSegStates[4]?.b).toBe(false);
    expect(snap.lcdDisplays[5]?.powered).toBe(true);
    expect(snap.lcdDisplays[5]?.line1).toContain("Motor: ON");
  });

  it("simulates Arduino Nano (5V) and ESP8266 NodeMCU V3 (3.3V) boards with LED_BUILTIN", () => {
    const sketch = `
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}
void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(100);
}
`;
    const graph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "Nano + ESP8266",
      notes: "",
      nextId: 5,
      parts: [
        { id: 1, type: "arduino_nano", label: "N1", views: { breadboard: { at: [0, 0] } }, props: {} },
        { id: 2, type: "esp8266_nodemcu", label: "ESP1", views: { breadboard: { at: [1000, 0] } }, props: {} },
      ],
      wires: [],
      library: {},
      sourceFiles: [
        { id: "src-1", partId: 1, path: "N1.ino", language: "ino", content: sketch },
        { id: "src-2", partId: 2, path: "ESP1.ino", language: "ino", content: sketch },
      ],
      legacyMeta: {},
    };
    const netlist = solveCircuitNets(graph);
    const sim = new BrowserSimulationSession();
    const snap = sim.step(graph, netlist, 20, new Set());

    expect(snap.mcuPinVoltages["1:D13"]).toBe(5);
    expect(snap.mcuPinVoltages["2:D4"]).toBe(3.3);
  });

  it("simulates relay_module switching, traffic_light, pir_sensor, soil_moisture, and joystick", () => {
    const graph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "Sensor & Relay Suite",
      notes: "",
      nextId: 20,
      parts: [
        { id: 1, type: "arduino_uno", label: "UNO1", views: { breadboard: { at: [0, 0] } }, props: {} },
        { id: 2, type: "relay_module", label: "K1", views: { breadboard: { at: [0, 3000] } }, props: { trigger: "active_high" } },
        { id: 3, type: "resistor", label: "R1", views: { breadboard: { at: [1000, 3000] } }, props: { resistance: "1kΩ" } },
        { id: 4, type: "traffic_light", label: "D1", views: { breadboard: { at: [2000, 3000] } }, props: {} },
        { id: 5, type: "pir_sensor", label: "U1", views: { breadboard: { at: [3000, 3000] } }, props: { motion: "true" } },
        { id: 6, type: "soil_moisture", label: "U2", views: { breadboard: { at: [4000, 3000] } }, props: { moisture: "75" } },
        { id: 7, type: "joystick", label: "U3", views: { breadboard: { at: [5000, 3000] } }, props: { xPos: "100", yPos: "25", pressed: "true" } },
      ],
      wires: [
        { id: 8, view: "breadboard", from: { part: 1, pin: "5V" }, to: { part: 2, pin: "vcc" }, points: [[10, 5080], [20, 5080]] },
        { id: 9, view: "breadboard", from: { part: 1, pin: "GND" }, to: { part: 2, pin: "gnd" }, points: [[10, 5090], [20, 5090]] },
        { id: 10, view: "breadboard", from: { part: 1, pin: "5V" }, to: { part: 2, pin: "in" }, points: [[10, 5100], [20, 5100]] },
        { id: 11, view: "breadboard", from: { part: 1, pin: "5V" }, to: { part: 2, pin: "com" }, points: [[10, 5110], [20, 5110]] },
        { id: 12, view: "breadboard", from: { part: 2, pin: "no" }, to: { part: 3, pin: "pin0" }, points: [[10, 5120], [20, 5120]] },
        { id: 13, view: "breadboard", from: { part: 3, pin: "pin1" }, to: { part: 1, pin: "GND" }, points: [[10, 5130], [20, 5130]] },
        { id: 14, view: "breadboard", from: { part: 1, pin: "5V" }, to: { part: 4, pin: "r" }, points: [[10, 5140], [20, 5140]] },
        { id: 15, view: "breadboard", from: { part: 4, pin: "gnd" }, to: { part: 1, pin: "GND" }, points: [[10, 5150], [20, 5150]] },
        { id: 16, view: "breadboard", from: { part: 5, pin: "gnd" }, to: { part: 1, pin: "GND" }, points: [[10, 5160], [20, 5160]] },
        { id: 17, view: "breadboard", from: { part: 5, pin: "out" }, to: { part: 1, pin: "D2" }, points: [[10, 5170], [20, 5170]] },
        { id: 18, view: "breadboard", from: { part: 6, pin: "gnd" }, to: { part: 1, pin: "GND" }, points: [[10, 5180], [20, 5180]] },
        { id: 19, view: "breadboard", from: { part: 6, pin: "ao" }, to: { part: 1, pin: "A0" }, points: [[10, 5190], [20, 5190]] },
        { id: 20, view: "breadboard", from: { part: 6, pin: "do" }, to: { part: 1, pin: "D3" }, points: [[10, 5200], [20, 5200]] },
        { id: 21, view: "breadboard", from: { part: 7, pin: "gnd" }, to: { part: 1, pin: "GND" }, points: [[10, 5210], [20, 5210]] },
        { id: 22, view: "breadboard", from: { part: 7, pin: "vrx" }, to: { part: 1, pin: "A1" }, points: [[10, 5220], [20, 5220]] },
        { id: 23, view: "breadboard", from: { part: 7, pin: "vry" }, to: { part: 1, pin: "A2" }, points: [[10, 5230], [20, 5230]] },
      ],
      library: {},
      sourceFiles: [],
      legacyMeta: {},
    };

    const netlist = solveCircuitNets(graph);
    const sim = new BrowserSimulationSession();
    const snap = sim.step(graph, netlist, 20, new Set());

    // Relay energized -> NO connected to COM (5V)
    expect(snap.netVoltages[netlist.pinToNetId["2:no"]!]).toBeGreaterThan(4.5);
    // Traffic light R LED forward-biased
    expect(snap.netVoltages[netlist.pinToNetId["4:r"]!]).toBeGreaterThan(4.5);
    // PIR motion = true -> 3.3V on OUT
    expect(snap.netVoltages[netlist.pinToNetId["5:out"]!]).toBeCloseTo(3.3, 1);
    // Soil moisture = 75% -> 3.75V on AO, 5V on DO
    expect(snap.netVoltages[netlist.pinToNetId["6:ao"]!]).toBeCloseTo(3.75, 1);
    expect(snap.netVoltages[netlist.pinToNetId["6:do"]!]).toBeCloseTo(5.0, 1);
    // Joystick xPos=100%, yPos=25% -> 5.0V on VRx, 1.25V on VRy
    expect(snap.netVoltages[netlist.pinToNetId["7:vrx"]!]).toBeCloseTo(5.0, 1);
    expect(snap.netVoltages[netlist.pinToNetId["7:vry"]!]).toBeCloseTo(1.25, 1);
  });

  it("simulates inductor, ceramic capacitor, function generator, 8-ch logic analyzer, and AC DMM", () => {
    const graph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "Passives & 8-Ch Instruments",
      notes: "",
      nextId: 20,
      parts: [
        { id: 1, type: "function_generator", label: "FG1", views: { breadboard: { at: [0, 0] } }, props: { waveform: "Square", frequency: "5Hz", amplitude: "5V", offset: "2.5V", output: "ON" } },
        { id: 2, type: "inductor", label: "L1", views: { breadboard: { at: [1000, 0] } }, props: { inductance: "10mH" } },
        { id: 3, type: "capacitor_ceramic", label: "C1", views: { breadboard: { at: [2000, 0] } }, props: { capacitance: "100nF" } },
        { id: 4, type: "logic_analyzer", label: "LA1", views: { breadboard: { at: [3000, 0] } }, props: { threshold: "2.0V (TTL)" } },
        { id: 5, type: "multimeter", label: "DMM1", views: { breadboard: { at: [4000, 0] } }, props: { mode: "AC Voltage" } },
      ],
      wires: [
        { id: 10, view: "breadboard", from: { part: 1, pin: "out" }, to: { part: 2, pin: "pin0" }, points: [[10, 6010], [20, 6010]] },
        { id: 11, view: "breadboard", from: { part: 2, pin: "pin1" }, to: { part: 3, pin: "pin0" }, points: [[10, 6020], [20, 6020]] },
        { id: 12, view: "breadboard", from: { part: 3, pin: "pin1" }, to: { part: 1, pin: "gnd" }, points: [[10, 6030], [20, 6030]] },
        { id: 13, view: "breadboard", from: { part: 1, pin: "gnd" }, to: { part: 4, pin: "gnd" }, points: [[10, 6040], [20, 6040]] },
        { id: 14, view: "breadboard", from: { part: 1, pin: "out" }, to: { part: 4, pin: "ch0" }, points: [[10, 6050], [20, 6050]] },
        { id: 15, view: "breadboard", from: { part: 1, pin: "out" }, to: { part: 4, pin: "ch7" }, points: [[10, 6060], [20, 6060]] },
        { id: 16, view: "breadboard", from: { part: 1, pin: "out" }, to: { part: 5, pin: "v" }, points: [[10, 6070], [20, 6070]] },
        { id: 17, view: "breadboard", from: { part: 1, pin: "gnd" }, to: { part: 5, pin: "com" }, points: [[10, 6080], [20, 6080]] },
      ],
      library: {},
      sourceFiles: [],
      legacyMeta: {},
    };

    const netlist = solveCircuitNets(graph);
    const sim = new BrowserSimulationSession();
    const snap = sim.step(graph, netlist, 20, new Set());

    // Function generator Square wave at t=0: offset 2.5 + 2.5 = 5.0V
    expect(snap.netVoltages[netlist.pinToNetId["1:out"]!]).toBeGreaterThan(4.5);
    // 8-channel logic analyzer captures all 8 channels (ch0 and ch7 HIGH, others LOW)
    const sample = snap.logicAnalyzers[4]!.samples[0]!;
    expect(sample.channels).toHaveLength(8);
    expect(sample.channels[0]).toBe(1);
    expect(sample.channels[7]).toBe(1);
    expect(sample.channels[3]).toBe(0);
    // Multimeter AC Voltage mode returns V~ formatted reading
    expect(snap.multimeterReadings[5]).toMatch(/V~$/);
  });
});
