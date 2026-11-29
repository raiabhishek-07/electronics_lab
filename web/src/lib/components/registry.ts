import type { DezPartDef } from "@/types/dez";
import type { ComponentManifest, ComponentPinSpec } from "./types";

function buildHalfPlusBreadboardGeometry(): {
  pins: ComponentPinSpec[];
  buses: string[][];
} {
  const pins: ComponentPinSpec[] = [];
  const buses: string[][] = [];

  // 30 terminal columns: rows j..f (top bank y=300..700) and e..a (bottom bank y=1000..1400)
  const topRows: Array<[string, number]> = [
    ["j", 300],
    ["i", 400],
    ["h", 500],
    ["g", 600],
    ["f", 700],
  ];
  const bottomRows: Array<[string, number]> = [
    ["e", 1000],
    ["d", 1100],
    ["c", 1200],
    ["b", 1300],
    ["a", 1400],
  ];

  for (let col = 1; col <= 30; col++) {
    const x = (col - 1) * 100;
    const topBus: string[] = [];
    for (const [row, y] of topRows) {
      const id = `${row}${col}`;
      pins.push({ id, name: id, type: "passive", breadboard: [x, y] });
      topBus.push(id);
    }
    buses.push(topBus);

    const botBus: string[] = [];
    for (const [row, y] of bottomRows) {
      const id = `${row}${col}`;
      pins.push({ id, name: id, type: "passive", breadboard: [x, y] });
      botBus.push(id);
    }
    buses.push(botBus);
  }

  // Power rails (5 groups x 5 holes = 25 holes per rail with 100 mil group breaks)
  const rails: Array<[string, number]> = [
    ["tp", 0],
    ["tn", 100],
    ["bp", 1600],
    ["bn", 1700],
  ];

  for (const [prefix, y] of rails) {
    const bus: string[] = [];
    for (let group = 0; group < 5; group++) {
      for (let slot = 0; slot < 5; slot++) {
        const idx = group * 5 + slot + 1;
        const x = (group * 6 + slot + 1) * 100;
        const id = `${prefix}${idx}`;
        pins.push({
          id,
          name: id,
          type: prefix.endsWith("p") ? "power" : "ground",
          breadboard: [x, y],
        });
        bus.push(id);
      }
    }
    buses.push(bus);
  }

  return { pins, buses };
}

const HALF_PLUS_BB = buildHalfPlusBreadboardGeometry();

export const STARTER_COMPONENTS: readonly ComponentManifest[] = [
  {
    id: "breadboard",
    name: "Half+ Breadboard",
    category: "breadboard",
    version: "1.0.0",
    description: "400-point solderless breadboard with dual split power rails and 100 mil hole pitch.",
    labelPrefix: "BB",
    views: ["breadboard"],
    isBreadboard: true,
    bounds: { breadboard: { x: -120, y: -120, w: 3140, h: 1940 } },
    properties: { size: "half+" },
    propertyDefs: [
      { key: "size", label: "Size", type: "select", options: ["half+"], defaultValue: "half+" },
    ],
    pins: HALF_PLUS_BB.pins,
    buses: HALF_PLUS_BB.buses,
    assets: {},
    simulation: { engine: "passive-structural", type: "breadboard" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "arduino_uno",
    name: "Arduino Uno (Rev3)",
    category: "microcontroller",
    version: "1.0.0",
    description: "ATmega328P 5V development board with D0–D13 digital pins, A0–A5 analog inputs, and USB Serial.",
    labelPrefix: "A",
    views: ["breadboard", "schematic", "pcb"],
    bounds: { breadboard: { x: 0, y: 0, w: 2700, h: 2100 } },
    properties: { type: "Arduino Uno (Rev3)" },
    propertyDefs: [],
    pins: [
      { id: "SCL", name: "SCL", type: "digital", breadboard: [840, 100] },
      { id: "SDA", name: "SDA", type: "digital", breadboard: [940, 100] },
      { id: "AREF", name: "AREF", type: "analog", breadboard: [1040, 100] },
      { id: "GND", name: "GND", type: "ground", breadboard: [1140, 100] },
      { id: "D13", name: "D13 / LED_BUILTIN", type: "digital", breadboard: [1240, 100] },
      { id: "D12", name: "D12", type: "digital", breadboard: [1340, 100] },
      { id: "D11", name: "D11 (PWM)", type: "digital", breadboard: [1440, 100] },
      { id: "D10", name: "D10 (PWM)", type: "digital", breadboard: [1540, 100] },
      { id: "D9", name: "D9 (PWM)", type: "digital", breadboard: [1640, 100] },
      { id: "D8", name: "D8", type: "digital", breadboard: [1740, 100] },
      { id: "D7", name: "D7", type: "digital", breadboard: [1900, 100] },
      { id: "D6", name: "D6 (PWM)", type: "digital", breadboard: [2000, 100] },
      { id: "D5", name: "D5 (PWM)", type: "digital", breadboard: [2100, 100] },
      { id: "D4", name: "D4", type: "digital", breadboard: [2200, 100] },
      { id: "D3", name: "D3 (PWM)", type: "digital", breadboard: [2300, 100] },
      { id: "D2", name: "D2", type: "digital", breadboard: [2400, 100] },
      { id: "D1", name: "D1 / TX", type: "digital", breadboard: [2500, 100] },
      { id: "D0", name: "D0 / RX", type: "digital", breadboard: [2600, 100] },
      { id: "NC", name: "NC", type: "passive", breadboard: [1060, 2000] },
      { id: "IOREF", name: "IOREF", type: "power", breadboard: [1160, 2000] },
      { id: "RESET", name: "RESET", type: "io", breadboard: [1260, 2000] },
      { id: "3V3", name: "3.3V", type: "power", breadboard: [1360, 2000] },
      { id: "5V", name: "5V", type: "power", breadboard: [1460, 2000] },
      { id: "GND_2", name: "GND", type: "ground", breadboard: [1560, 2000] },
      { id: "GND_3", name: "GND", type: "ground", breadboard: [1660, 2000] },
      { id: "VIN", name: "VIN", type: "power", breadboard: [1760, 2000] },
      { id: "A0", name: "A0", type: "analog", breadboard: [1960, 2000] },
      { id: "A1", name: "A1", type: "analog", breadboard: [2060, 2000] },
      { id: "A2", name: "A2", type: "analog", breadboard: [2160, 2000] },
      { id: "A3", name: "A3", type: "analog", breadboard: [2260, 2000] },
      { id: "A4", name: "A4 / SDA", type: "analog", breadboard: [2360, 2000] },
      { id: "A5", name: "A5 / SCL", type: "analog", breadboard: [2460, 2000] },
    ],
    buses: [["GND", "GND_2", "GND_3"]],
    assets: {
      breadboardSvg: "/components/arduino_uno/breadboard.svg",
      breadboardSvgViewBox: { x: -270, y: -20, w: 2990, h: 2140 },
    },
    simulation: { engine: "avr8", type: "arduino_uno" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "esp32_devkit",
    name: "ESP32 DevKitC",
    category: "microcontroller",
    version: "1.0.0",
    description: "Dual-core 3.3V ESP32 development board straddling a standard breadboard center channel.",
    labelPrefix: "U",
    views: ["breadboard", "schematic", "pcb"],
    bounds: { breadboard: { x: -80, y: -100, w: 1960, h: 1100 } },
    properties: { board: "ESP32-WROOM-32" },
    propertyDefs: [],
    pins: [
      { id: "3V3", name: "3V3", type: "power", breadboard: [0, 900] },
      { id: "EN", name: "EN", type: "io", breadboard: [100, 900] },
      { id: "VP", name: "GPIO36", type: "analog", breadboard: [200, 900] },
      { id: "VN", name: "GPIO39", type: "analog", breadboard: [300, 900] },
      { id: "GPIO34", name: "GPIO34", type: "analog", breadboard: [400, 900] },
      { id: "GPIO35", name: "GPIO35", type: "analog", breadboard: [500, 900] },
      { id: "GPIO32", name: "GPIO32", type: "io", breadboard: [600, 900] },
      { id: "GPIO33", name: "GPIO33", type: "io", breadboard: [700, 900] },
      { id: "GPIO25", name: "GPIO25", type: "io", breadboard: [800, 900] },
      { id: "GPIO26", name: "GPIO26", type: "io", breadboard: [900, 900] },
      { id: "GPIO27", name: "GPIO27", type: "io", breadboard: [1000, 900] },
      { id: "GPIO14", name: "GPIO14", type: "io", breadboard: [1100, 900] },
      { id: "GPIO12", name: "GPIO12", type: "io", breadboard: [1200, 900] },
      { id: "GND_2", name: "GND", type: "ground", breadboard: [1300, 900] },
      { id: "GPIO13_B", name: "GPIO13", type: "io", breadboard: [1400, 900] },
      { id: "5V", name: "5V", type: "power", breadboard: [0, 0] },
      { id: "GPIO11", name: "GPIO11", type: "io", breadboard: [100, 0] },
      { id: "GPIO10", name: "GPIO10", type: "io", breadboard: [200, 0] },
      { id: "GPIO9", name: "GPIO9", type: "io", breadboard: [300, 0] },
      { id: "GPIO13", name: "GPIO13", type: "io", breadboard: [400, 0] },
      { id: "GND", name: "GND", type: "ground", breadboard: [500, 0] },
      { id: "GPIO23", name: "GPIO23", type: "io", breadboard: [600, 0] },
      { id: "GPIO22", name: "GPIO22", type: "io", breadboard: [700, 0] },
      { id: "TX0", name: "TX0", type: "io", breadboard: [800, 0] },
      { id: "RX0", name: "RX0", type: "io", breadboard: [900, 0] },
      { id: "GPIO21", name: "GPIO21", type: "io", breadboard: [1000, 0] },
      { id: "GPIO19", name: "GPIO19", type: "io", breadboard: [1100, 0] },
      { id: "GPIO18", name: "GPIO18", type: "io", breadboard: [1200, 0] },
      { id: "GPIO5", name: "GPIO5", type: "io", breadboard: [1300, 0] },
      { id: "GPIO17", name: "GPIO17", type: "io", breadboard: [1400, 0] },
      { id: "GPIO16", name: "GPIO16", type: "io", breadboard: [1500, 0] },
      { id: "GPIO4", name: "GPIO4", type: "io", breadboard: [1600, 0] },
      { id: "GPIO2", name: "GPIO2", type: "io", breadboard: [1700, 0] },
      { id: "GPIO15", name: "GPIO15", type: "io", breadboard: [1800, 0] },
    ],
    buses: [["GND", "GND_2"]],
    assets: {
      breadboardSvg: "/components/esp32_devkit/breadboard.svg",
      breadboardSvgViewBox: { x: -80, y: -100, w: 1960, h: 1100 },
    },
    simulation: { engine: "esp32", type: "esp32_devkit" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "resistor",
    name: "Resistor",
    category: "passive",
    version: "1.0.0",
    description: "Axial through-hole carbon-film resistor with live EIA color bands.",
    labelPrefix: "R",
    views: ["breadboard", "schematic", "pcb"],
    bounds: { breadboard: { x: -40, y: -90, w: 480, h: 180 } },
    properties: { resistance: "220Ω", tolerance: "±5%", power: "1/4W" },
    propertyDefs: [
      {
        key: "resistance",
        label: "Resistance",
        type: "select",
        options: ["47Ω", "100Ω", "220Ω", "330Ω", "470Ω", "1kΩ", "4.7kΩ", "10kΩ", "100kΩ", "1MΩ"],
        defaultValue: "220Ω",
      },
      {
        key: "tolerance",
        label: "Tolerance",
        type: "select",
        options: ["±1%", "±5%", "±10%"],
        defaultValue: "±5%",
      },
    ],
    pins: [
      { id: "pin0", name: "Terminal 1", type: "passive", breadboard: [0, 0] },
      { id: "pin1", name: "Terminal 2", type: "passive", breadboard: [400, 0] },
    ],
    assets: {},
    simulation: { engine: "spice", type: "resistor" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "led",
    name: "5mm LED",
    category: "optoelectronic",
    version: "1.0.0",
    description: "Standard 5mm diffused LED (Anode +, Cathode -).",
    labelPrefix: "LED",
    views: ["breadboard", "schematic", "pcb"],
    bounds: { breadboard: { x: -75, y: -110, w: 250, h: 220 } },
    properties: { color: "Red", package: "5 mm [THT]" },
    propertyDefs: [
      {
        key: "color",
        label: "Color",
        type: "select",
        options: ["Red", "Green", "Blue", "Yellow", "White"],
        defaultValue: "Red",
      },
    ],
    pins: [
      { id: "cathode", name: "Cathode (-)", type: "passive", breadboard: [0, 0] },
      { id: "anode", name: "Anode (+)", type: "passive", breadboard: [100, 0] },
    ],
    assets: {},
    simulation: { engine: "spice", type: "led" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "pushbutton",
    name: "Tactile Pushbutton",
    category: "electromechanical",
    version: "1.0.0",
    description: "4-pin momentary tactile switch (pins 1-3 and pins 2-4 bridged internally).",
    labelPrefix: "SW",
    views: ["breadboard", "schematic", "pcb"],
    bounds: { breadboard: { x: -60, y: -60, w: 320, h: 420 } },
    properties: { state: "open" },
    propertyDefs: [],
    pins: [
      { id: "pin1", name: "Pin 1A", type: "passive", breadboard: [0, 0] },
      { id: "pin2", name: "Pin 2A", type: "passive", breadboard: [200, 0] },
      { id: "pin3", name: "Pin 1B", type: "passive", breadboard: [0, 300] },
      { id: "pin4", name: "Pin 2B", type: "passive", breadboard: [200, 300] },
    ],
    buses: [
      ["pin1", "pin3"],
      ["pin2", "pin4"],
    ],
    assets: {},
    simulation: { engine: "digital", type: "pushbutton" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "battery",
    name: "9V Battery",
    category: "power",
    version: "1.0.0",
    description: "DC voltage source (default 9V block) with negative and positive terminals.",
    labelPrefix: "VCC",
    views: ["breadboard", "schematic", "pcb"],
    bounds: { breadboard: { x: -160, y: -50, w: 420, h: 650 } },
    properties: { voltage: "9V", style: "9V block" },
    propertyDefs: [
      {
        key: "voltage",
        label: "Voltage",
        type: "select",
        options: ["3V", "5V", "9V", "12V"],
        defaultValue: "9V",
      },
    ],
    pins: [
      { id: "minus", name: "Negative (-)", type: "ground", breadboard: [0, 0] },
      { id: "plus", name: "Positive (+)", type: "power", breadboard: [100, 0] },
    ],
    assets: {
      breadboardSvg: "/components/battery/breadboard.svg",
      breadboardSvgViewBox: { x: -160, y: -50, w: 420, h: 650 },
    },
    simulation: { engine: "spice", type: "dc_source" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "capacitor_electrolytic",
    name: "Electrolytic Capacitor",
    category: "passive",
    version: "1.0.0",
    description: "Polarized radial electrolytic capacitor for filtering and RC timing.",
    labelPrefix: "C",
    views: ["breadboard", "schematic", "pcb"],
    bounds: { breadboard: { x: -70, y: -120, w: 240, h: 240 } },
    properties: { capacitance: "10µF", voltage: "25V" },
    propertyDefs: [
      {
        key: "capacitance",
        label: "Capacitance",
        type: "select",
        options: ["100nF", "1µF", "10µF", "47µF", "100µF", "470µF"],
        defaultValue: "10µF",
      },
    ],
    pins: [
      { id: "minus", name: "Cathode (-)", type: "passive", breadboard: [0, 0] },
      { id: "plus", name: "Anode (+)", type: "passive", breadboard: [100, 0] },
    ],
    assets: {},
    simulation: { engine: "spice", type: "capacitor" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "potentiometer",
    name: "Potentiometer",
    category: "passive",
    version: "1.0.0",
    description: "3-terminal adjustable rotary resistor divider (10kΩ default).",
    labelPrefix: "RV",
    views: ["breadboard", "schematic", "pcb"],
    bounds: { breadboard: { x: -60, y: -220, w: 320, h: 320 } },
    properties: { resistance: "10kΩ", position: "50%" },
    propertyDefs: [
      {
        key: "resistance",
        label: "Total Resistance",
        type: "select",
        options: ["1kΩ", "10kΩ", "50kΩ", "100kΩ"],
        defaultValue: "10kΩ",
      },
      {
        key: "position",
        label: "Wiper (%)",
        type: "select",
        options: ["0%", "25%", "50%", "75%", "100%"],
        defaultValue: "50%",
      },
    ],
    pins: [
      { id: "leg1", name: "Terminal A", type: "passive", breadboard: [0, 0] },
      { id: "wiper", name: "Wiper", type: "analog", breadboard: [100, 0] },
      { id: "leg2", name: "Terminal B", type: "passive", breadboard: [200, 0] },
    ],
    assets: {},
    simulation: { engine: "spice", type: "potentiometer" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "timer555",
    name: "NE555 Timer IC",
    category: "ic",
    version: "1.0.0",
    description: "8-pin DIP precision astable/monostable timer IC straddling the breadboard center channel.",
    labelPrefix: "U",
    views: ["breadboard", "schematic", "pcb"],
    bounds: { breadboard: { x: -50, y: -40, w: 400, h: 380 } },
    properties: { variant: "NE555" },
    propertyDefs: [],
    pins: [
      { id: "pin1", name: "1 GND", type: "ground", breadboard: [0, 300] },
      { id: "pin2", name: "2 TRIG", type: "analog", breadboard: [100, 300] },
      { id: "pin3", name: "3 OUT", type: "digital", breadboard: [200, 300] },
      { id: "pin4", name: "4 RESET", type: "digital", breadboard: [300, 300] },
      { id: "pin5", name: "5 CTRL", type: "analog", breadboard: [300, 0] },
      { id: "pin6", name: "6 THRES", type: "analog", breadboard: [200, 0] },
      { id: "pin7", name: "7 DISCH", type: "passive", breadboard: [100, 0] },
      { id: "pin8", name: "8 VCC", type: "power", breadboard: [0, 0] },
    ],
    assets: {},
    simulation: { engine: "spice", type: "555" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "multimeter",
    name: "Digital Multimeter",
    category: "instrument",
    version: "1.0.0",
    description: "Virtual bench multimeter measuring DC voltage across V+ and COM probes.",
    labelPrefix: "DMM",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -180, y: -50, w: 460, h: 550 } },
    properties: { mode: "DC Voltage" },
    propertyDefs: [
      {
        key: "mode",
        label: "Mode",
        type: "select",
        options: ["DC Voltage", "Current", "Resistance", "Continuity"],
        defaultValue: "DC Voltage",
      },
    ],
    pins: [
      { id: "com", name: "COM (-)", type: "ground", breadboard: [0, 0] },
      { id: "v", name: "V / Ω (+)", type: "analog", breadboard: [100, 0] },
    ],
    assets: {
      breadboardSvg: "/components/multimeter/breadboard.svg",
      breadboardSvgViewBox: { x: -180, y: -50, w: 460, h: 550 },
    },
    simulation: { engine: "instrument", type: "multimeter" },
    license: {
      source: "Seko Labs Core Library",
      license: "MIT",
      attribution: "Seko Labs",
    },
  },
  {
    id: "oscilloscope",
    name: "2-Ch Oscilloscope",
    category: "instrument",
    version: "1.0.0",
    description: "2-channel digital storage oscilloscope with CH1/CH2 probes, Vpp, frequency, and duty cycle.",
    labelPrefix: "OSC",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -80, y: -50, w: 760, h: 460 } },
    properties: { timebase: "50ms/div" },
    propertyDefs: [],
    pins: [
      { id: "ch1", name: "CH1 Probe", type: "analog", breadboard: [0, 350] },
      { id: "ch2", name: "CH2 Probe", type: "analog", breadboard: [100, 350] },
      { id: "gnd", name: "GND Ref", type: "ground", breadboard: [200, 350] },
    ],
    assets: {
      breadboardSvg: "/components/oscilloscope/breadboard.svg",
      breadboardSvgViewBox: { x: -80, y: -50, w: 760, h: 460 },
    },
    simulation: { engine: "instrument", type: "oscilloscope" },
    license: { source: "Seko Labs Core Library", license: "MIT", attribution: "Seko Labs" },
  },
  {
    id: "logic_analyzer",
    name: "4-Ch Logic Analyzer",
    category: "instrument",
    version: "1.0.0",
    description: "4-channel digital logic timing analyzer (CH0–CH3) for PWM, button, and bus signals.",
    labelPrefix: "LA",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -60, y: -40, w: 520, h: 320 } },
    properties: {},
    propertyDefs: [],
    pins: [
      { id: "ch0", name: "CH0", type: "digital", breadboard: [0, 200] },
      { id: "ch1", name: "CH1", type: "digital", breadboard: [100, 200] },
      { id: "ch2", name: "CH2", type: "digital", breadboard: [200, 200] },
      { id: "ch3", name: "CH3", type: "digital", breadboard: [300, 200] },
      { id: "gnd", name: "GND", type: "ground", breadboard: [400, 200] },
    ],
    assets: {
      breadboardSvg: "/components/logic_analyzer/breadboard.svg",
      breadboardSvgViewBox: { x: -60, y: -40, w: 520, h: 320 },
    },
    simulation: { engine: "instrument", type: "logic_analyzer" },
    license: { source: "Seko Labs Core Library", license: "MIT", attribution: "Seko Labs" },
  },
  {
    id: "bench_psu",
    name: "Bench DC Power Supply",
    category: "instrument",
    version: "1.0.0",
    description: "Adjustable 0V–12V regulated benchtop DC power supply with live current meter.",
    labelPrefix: "PSU",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -80, y: -50, w: 560, h: 380 } },
    properties: { voltage: "5V" },
    propertyDefs: [
      {
        key: "voltage",
        label: "Output Voltage",
        type: "select",
        options: ["1.5V", "3.3V", "5V", "6V", "9V", "12V"],
        defaultValue: "5V",
      },
    ],
    pins: [
      { id: "minus", name: "GND (-)", type: "ground", breadboard: [0, 250] },
      { id: "plus", name: "V+ Out", type: "power", breadboard: [100, 250] },
    ],
    assets: {
      breadboardSvg: "/components/bench_psu/breadboard.svg",
      breadboardSvgViewBox: { x: -80, y: -50, w: 560, h: 380 },
    },
    simulation: { engine: "instrument", type: "bench_psu" },
    license: { source: "Seko Labs Core Library", license: "MIT", attribution: "Seko Labs" },
  },
  {
    id: "rgb_led",
    name: "5mm RGB LED",
    category: "optoelectronic",
    version: "1.0.0",
    description: "4-pin common-cathode RGB LED (R, GND, G, B) for PWM color mixing.",
    labelPrefix: "RGB",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -70, y: -280, w: 440, h: 340 } },
    properties: {},
    propertyDefs: [],
    pins: [
      { id: "r", name: "Red (+)", type: "passive", breadboard: [0, 0] },
      { id: "cathode", name: "Common (-)", type: "ground", breadboard: [100, 0] },
      { id: "g", name: "Green (+)", type: "passive", breadboard: [200, 0] },
      { id: "b", name: "Blue (+)", type: "passive", breadboard: [300, 0] },
    ],
    assets: {
      breadboardSvg: "/components/rgb_led/breadboard.svg",
      breadboardSvgViewBox: { x: -70, y: -280, w: 440, h: 340 },
    },
    simulation: { engine: "spice", type: "rgb_led" },
    license: { source: "Seko Labs Core Library", license: "MIT", attribution: "Seko Labs" },
  },
  {
    id: "buzzer",
    name: "Piezo Buzzer",
    category: "electromechanical",
    version: "1.0.0",
    description: "Active/tone-driven piezoelectric buzzer responding to DC or Arduino tone().",
    labelPrefix: "BZ",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -110, y: -220, w: 320, h: 320 } },
    properties: {},
    propertyDefs: [],
    pins: [
      { id: "plus", name: "Positive (+)", type: "passive", breadboard: [0, 0] },
      { id: "minus", name: "Negative (-)", type: "ground", breadboard: [100, 0] },
    ],
    assets: {
      breadboardSvg: "/components/buzzer/breadboard.svg",
      breadboardSvgViewBox: { x: -110, y: -220, w: 320, h: 320 },
    },
    simulation: { engine: "spice", type: "buzzer" },
    license: { source: "Seko Labs Core Library", license: "MIT", attribution: "Seko Labs" },
  },
  {
    id: "ldr",
    name: "Photoresistor (LDR)",
    category: "sensor",
    version: "1.0.0",
    description: "Light-dependent resistor whose resistance drops from 50kΩ (dark) to 500Ω (bright).",
    labelPrefix: "LDR",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -80, y: -220, w: 260, h: 280 } },
    properties: { lux: "300" },
    propertyDefs: [
      {
        key: "lux",
        label: "Ambient Light (Lux)",
        type: "select",
        options: ["10", "50", "300", "700", "1000"],
        defaultValue: "300",
      },
    ],
    pins: [
      { id: "pin0", name: "Terminal 1", type: "passive", breadboard: [0, 0] },
      { id: "pin1", name: "Terminal 2", type: "passive", breadboard: [100, 0] },
    ],
    assets: {
      breadboardSvg: "/components/ldr/breadboard.svg",
      breadboardSvgViewBox: { x: -80, y: -220, w: 260, h: 280 },
    },
    simulation: { engine: "spice", type: "ldr" },
    license: { source: "Seko Labs Core Library", license: "MIT", attribution: "Seko Labs" },
  },
  {
    id: "slide_switch",
    name: "SPDT Slide Switch",
    category: "electromechanical",
    version: "1.0.0",
    description: "3-pin SPDT latching slide switch (Left = NC, Right = NO).",
    labelPrefix: "SW",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -80, y: -160, w: 360, h: 240 } },
    properties: { position: "left" },
    propertyDefs: [
      {
        key: "position",
        label: "Position",
        type: "select",
        options: ["left", "right"],
        defaultValue: "left",
      },
    ],
    pins: [
      { id: "nc", name: "Terminal 1 (Left)", type: "passive", breadboard: [0, 0] },
      { id: "common", name: "Common", type: "passive", breadboard: [100, 0] },
      { id: "no", name: "Terminal 2 (Right)", type: "passive", breadboard: [200, 0] },
    ],
    assets: {
      breadboardSvg: "/components/slide_switch/breadboard.svg",
      breadboardSvgViewBox: { x: -80, y: -160, w: 360, h: 240 },
    },
    simulation: { engine: "digital", type: "slide_switch" },
    license: { source: "Seko Labs Core Library", license: "MIT", attribution: "Seko Labs" },
  },
  {
    id: "servo",
    name: "SG90 Micro Servo",
    category: "electromechanical",
    version: "1.0.0",
    description: "180° hobby micro servo motor driven by Arduino Servo.write(angle) or PWM.",
    labelPrefix: "SRV",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -120, y: -60, w: 560, h: 440 } },
    properties: {},
    propertyDefs: [],
    pins: [
      { id: "sig", name: "Signal (Orange)", type: "digital", breadboard: [0, 340] },
      { id: "vcc", name: "VCC 5V (Red)", type: "power", breadboard: [100, 340] },
      { id: "gnd", name: "GND (Brown)", type: "ground", breadboard: [200, 340] },
    ],
    assets: {
      breadboardSvg: "/components/servo/breadboard.svg",
      breadboardSvgViewBox: { x: -120, y: -60, w: 560, h: 440 },
    },
    simulation: { engine: "digital", type: "servo" },
    license: { source: "Seko Labs Core Library", license: "MIT", attribution: "Seko Labs" },
  },
  {
    id: "ultrasonic_hcsr04",
    name: "HC-SR04 Ultrasonic",
    category: "sensor",
    version: "1.0.0",
    description: "Ultrasonic distance sensor (2cm–400cm) compatible with Arduino pulseIn(echo, HIGH).",
    labelPrefix: "US",
    views: ["breadboard", "schematic"],
    bounds: { breadboard: { x: -100, y: -380, w: 900, h: 440 } },
    properties: { distanceCm: "45" },
    propertyDefs: [
      {
        key: "distanceCm",
        label: "Target Distance (cm)",
        type: "select",
        options: ["10", "25", "45", "100", "200", "350"],
        defaultValue: "45",
      },
    ],
    pins: [
      { id: "vcc", name: "VCC (5V)", type: "power", breadboard: [0, 0] },
      { id: "trig", name: "TRIG", type: "digital", breadboard: [100, 0] },
      { id: "echo", name: "ECHO", type: "digital", breadboard: [200, 0] },
      { id: "gnd", name: "GND", type: "ground", breadboard: [300, 0] },
    ],
    assets: {
      breadboardSvg: "/components/ultrasonic_hcsr04/breadboard.svg",
      breadboardSvgViewBox: { x: -100, y: -380, w: 900, h: 440 },
    },
    simulation: { engine: "digital", type: "ultrasonic_hcsr04" },
    license: { source: "Seko Labs Core Library", license: "MIT", attribution: "Seko Labs" },
  },
];

const REGISTRY_MAP = new Map<string, ComponentManifest>(
  STARTER_COMPONENTS.map((item) => [item.id, item])
);

export function getComponentManifest(type: string): ComponentManifest | undefined {
  return REGISTRY_MAP.get(type);
}

/**
 * Resolves the effective part metadata for rendering and netlist calculation,
 * preferring canonical manifest definitions when `.dez` embedded library lacks full pins.
 */
export function resolveEffectivePartDef(
  type: string,
  library: Record<string, DezPartDef>
): DezPartDef | undefined {
  const fromDoc = library[type];
  const manifest = getComponentManifest(type);
  if (fromDoc && fromDoc.pins && fromDoc.pins.length > 0) {
    return fromDoc;
  }
  if (!manifest) return fromDoc;
  return {
    type: manifest.id,
    title: fromDoc?.title || manifest.name,
    category: manifest.category,
    description: manifest.description,
    labelPrefix: manifest.labelPrefix,
    views: [...manifest.views],
    ...(manifest.isBreadboard ? { isBreadboard: true } : {}),
    ...(manifest.netProp ? { netProp: manifest.netProp } : {}),
    properties: { ...manifest.properties, ...(fromDoc?.properties ?? {}) },
    pins: manifest.pins.map((p) => ({
      id: p.id,
      name: p.name,
      ...(p.breadboard ? { breadboard: p.breadboard } : {}),
    })),
    ...(manifest.buses ? { buses: manifest.buses.map((b) => [...b]) } : {}),
    sim: manifest.simulation.type,
  };
}
