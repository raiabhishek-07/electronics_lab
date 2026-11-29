import type { Course, CourseChapter } from "@/data/catalog";
import { STARTER_ELECTRONICS_SOLUTIONS } from "@/data/courses/starter-electronics-foundations";
import { computePartBoxes, createWireRouter } from "@/lib/circuit/wireRouter";
import { getComponentManifest } from "@/lib/components/registry";
import type { DezDocument, DezPartInst, DezWire } from "@/types/dez";

interface ChapterSpec {
  readonly exampleFile?: string;
  readonly mcuType: "arduino_uno" | "arduino_nano" | "esp32_devkit" | "esp8266_nodemcu";
  readonly mcuGndPin: string;
  readonly mcuPowerPin: string;
  readonly peripherals: ReadonlyArray<{
    readonly type: string;
    readonly label: string;
    readonly props?: Record<string, string>;
    readonly at: [number, number];
  }>;
  readonly wires: ReadonlyArray<{
    /** 0 = MCU, 1..n = peripherals[i-1] */
    readonly fromPart: number;
    readonly fromPin: string;
    readonly toPart: number;
    readonly toPin: string;
    readonly color: string;
  }>;
}

const CHAPTER_SPECS: Record<string, ChapterSpec> = {
  // Course 1: Starter Electronics Foundations
  "ef-1": {
    exampleFile: "Arduino_LED_on_pin_13.dez",
    mcuType: "arduino_uno",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [
      { type: "resistor", label: "R1", props: { resistance: "220Ω" }, at: [3400, 600] },
      { type: "led", label: "D1", props: { color: "Red" }, at: [4200, 600] },
    ],
    wires: [
      { fromPart: 0, fromPin: "D13", toPart: 1, toPin: "pin0", color: "#f97316" },
      { fromPart: 1, fromPin: "pin1", toPart: 2, toPin: "anode", color: "#f97316" },
      { fromPart: 2, fromPin: "cathode", toPart: 0, toPin: "GND", color: "#282828" },
    ],
  },
  "ef-2": {
    exampleFile: "Pushbutton_LED.dez",
    mcuType: "arduino_uno",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [
      { type: "pushbutton", label: "SW1", at: [3400, 500] },
      { type: "resistor", label: "R1", props: { resistance: "10kΩ" }, at: [3400, 1200] },
      { type: "led", label: "D1", props: { color: "Green" }, at: [4300, 500] },
    ],
    wires: [
      { fromPart: 0, fromPin: "5V", toPart: 1, toPin: "pin1", color: "#dc3232" },
      { fromPart: 1, fromPin: "pin2", toPart: 0, toPin: "D2", color: "#28aa50" },
      { fromPart: 1, fromPin: "pin2", toPart: 2, toPin: "pin0", color: "#28aa50" },
      { fromPart: 2, fromPin: "pin1", toPart: 0, toPin: "GND", color: "#282828" },
      { fromPart: 0, fromPin: "D13", toPart: 3, toPin: "anode", color: "#eab308" },
      { fromPart: 3, fromPin: "cathode", toPart: 0, toPin: "GND", color: "#282828" },
    ],
  },
  "ef-3": {
    mcuType: "arduino_uno",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [
      { type: "rgb_led", label: "RGB1", at: [3600, 500] },
      { type: "resistor", label: "R1", props: { resistance: "220Ω" }, at: [2900, 350] },
    ],
    wires: [
      { fromPart: 0, fromPin: "D9", toPart: 2, toPin: "pin0", color: "#dc3232" },
      { fromPart: 2, fromPin: "pin1", toPart: 1, toPin: "r", color: "#dc3232" },
      { fromPart: 0, fromPin: "D10", toPart: 1, toPin: "g", color: "#28aa50" },
      { fromPart: 0, fromPin: "D11", toPart: 1, toPin: "b", color: "#2563eb" },
      { fromPart: 1, fromPin: "cathode", toPart: 0, toPin: "GND", color: "#282828" },
    ],
  },
  "ef-4": {
    mcuType: "arduino_uno",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [{ type: "traffic_light", label: "TL1", at: [3600, 400] }],
    wires: [
      { fromPart: 0, fromPin: "D4", toPart: 1, toPin: "r", color: "#dc3232" },
      { fromPart: 0, fromPin: "D3", toPart: 1, toPin: "y", color: "#eab308" },
      { fromPart: 0, fromPin: "D2", toPart: 1, toPin: "g", color: "#28aa50" },
      { fromPart: 1, fromPin: "gnd", toPart: 0, toPin: "GND", color: "#282828" },
    ],
  },
  "ef-5": {
    mcuType: "arduino_uno",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [{ type: "buzzer", label: "BZ1", at: [3600, 600] }],
    wires: [
      { fromPart: 0, fromPin: "D8", toPart: 1, toPin: "plus", color: "#dc3232" },
      { fromPart: 1, fromPin: "minus", toPart: 0, toPin: "GND", color: "#282828" },
    ],
  },
  "ef-6": {
    mcuType: "arduino_uno",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [
      { type: "ldr", label: "LDR1", at: [3300, 500] },
      { type: "resistor", label: "R1", props: { resistance: "10kΩ" }, at: [3300, 1200] },
      { type: "led", label: "D1", props: { color: "Yellow" }, at: [4200, 600] },
    ],
    wires: [
      { fromPart: 0, fromPin: "5V", toPart: 1, toPin: "pin0", color: "#dc3232" },
      { fromPart: 1, fromPin: "pin1", toPart: 0, toPin: "A0", color: "#2563eb" },
      { fromPart: 1, fromPin: "pin1", toPart: 2, toPin: "pin0", color: "#2563eb" },
      { fromPart: 2, fromPin: "pin1", toPart: 0, toPin: "GND", color: "#282828" },
      { fromPart: 0, fromPin: "D13", toPart: 3, toPin: "anode", color: "#eab308" },
      { fromPart: 3, fromPin: "cathode", toPart: 0, toPin: "GND", color: "#282828" },
    ],
  },

  // Course 2: Robotics & Motion Lab
  "rm-1": {
    mcuType: "arduino_nano",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [
      { type: "resistor", label: "R1", props: { resistance: "220Ω" }, at: [2700, 500] },
      { type: "led", label: "D1", props: { color: "Blue" }, at: [3500, 500] },
    ],
    wires: [
      { fromPart: 0, fromPin: "D9", toPart: 1, toPin: "pin0", color: "#2563eb" },
      { fromPart: 1, fromPin: "pin1", toPart: 2, toPin: "anode", color: "#2563eb" },
      { fromPart: 2, fromPin: "cathode", toPart: 0, toPin: "GND", color: "#282828" },
    ],
  },
  "rm-2": {
    mcuType: "arduino_nano",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [{ type: "servo", label: "SRV1", at: [2900, 450] }],
    wires: [
      { fromPart: 0, fromPin: "5V", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "D9", toPart: 1, toPin: "sig", color: "#eab308" },
    ],
  },
  "rm-3": {
    mcuType: "arduino_nano",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [{ type: "ultrasonic_hcsr04", label: "US1", at: [2800, 450] }],
    wires: [
      { fromPart: 0, fromPin: "5V", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "D7", toPart: 1, toPin: "trig", color: "#28aa50" },
      { fromPart: 0, fromPin: "D8", toPart: 1, toPin: "echo", color: "#2563eb" },
    ],
  },
  "rm-4": {
    mcuType: "arduino_nano",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [
      { type: "joystick", label: "JOY1", props: { xPos: "70", yPos: "50" }, at: [2600, 450] },
      { type: "servo", label: "SRV1", at: [4200, 450] },
    ],
    wires: [
      { fromPart: 0, fromPin: "5V", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 1, fromPin: "vrx", toPart: 0, toPin: "A0", color: "#28aa50" },
      { fromPart: 0, fromPin: "5V", toPart: 2, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND", toPart: 2, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "D9", toPart: 2, toPin: "sig", color: "#eab308" },
    ],
  },
  "rm-5": {
    mcuType: "arduino_nano",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [
      { type: "relay_module", label: "K1", props: { trigger: "active_high" }, at: [2600, 450] },
      { type: "dc_motor", label: "M1", at: [4200, 450] },
    ],
    wires: [
      { fromPart: 0, fromPin: "5V", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "D4", toPart: 1, toPin: "in", color: "#eab308" },
      { fromPart: 0, fromPin: "5V", toPart: 1, toPin: "com", color: "#dc3232" },
      { fromPart: 1, fromPin: "no", toPart: 2, toPin: "plus", color: "#28aa50" },
      { fromPart: 2, fromPin: "minus", toPart: 0, toPin: "GND", color: "#282828" },
    ],
  },
  "rm-6": {
    mcuType: "arduino_nano",
    mcuGndPin: "GND",
    mcuPowerPin: "5V",
    peripherals: [
      { type: "ultrasonic_hcsr04", label: "US1", at: [2600, 400] },
      { type: "servo", label: "SRV1", at: [4200, 400] },
    ],
    wires: [
      { fromPart: 0, fromPin: "5V", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "D7", toPart: 1, toPin: "trig", color: "#28aa50" },
      { fromPart: 0, fromPin: "D8", toPart: 1, toPin: "echo", color: "#2563eb" },
      { fromPart: 0, fromPin: "5V", toPart: 2, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND", toPart: 2, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "D9", toPart: 2, toPin: "sig", color: "#eab308" },
    ],
  },

  // Course 3: IoT & Smart Home Engineering
  "iot-1": {
    exampleFile: "ESP32_blink.dez",
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [
      { type: "resistor", label: "R1", props: { resistance: "220Ω" }, at: [2800, 500] },
      { type: "led", label: "D1", props: { color: "Cyan" }, at: [3600, 500] },
    ],
    wires: [
      { fromPart: 0, fromPin: "GPIO2", toPart: 1, toPin: "pin0", color: "#2563eb" },
      { fromPart: 1, fromPin: "pin1", toPart: 2, toPin: "anode", color: "#2563eb" },
      { fromPart: 2, fromPin: "cathode", toPart: 0, toPin: "GND1", color: "#282828" },
    ],
  },
  "iot-2": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [{ type: "dht11", label: "DHT1", at: [2900, 450] }],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "GPIO4", toPart: 1, toPin: "data", color: "#28aa50" },
    ],
  },
  "iot-3": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [
      { type: "soil_moisture", label: "SOIL1", props: { moisture: "30" }, at: [2700, 350] },
      { type: "rain_sensor", label: "RAIN1", at: [4100, 350] },
    ],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 1, fromPin: "ao", toPart: 0, toPin: "GPIO34", color: "#28aa50" },
      { fromPart: 0, fromPin: "3V3", toPart: 2, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 2, toPin: "gnd", color: "#282828" },
      { fromPart: 2, fromPin: "do", toPart: 0, toPin: "GPIO14", color: "#2563eb" },
    ],
  },
  "iot-4": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [
      { type: "rfid_rc522", label: "RFID1", at: [2700, 400] },
      { type: "relay_module", label: "K1", at: [4300, 400] },
    ],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "GPIO5", toPart: 1, toPin: "sda", color: "#eab308" },
      { fromPart: 0, fromPin: "GPIO18", toPart: 1, toPin: "sck", color: "#28aa50" },
      { fromPart: 0, fromPin: "GPIO16", toPart: 2, toPin: "in", color: "#2563eb" },
      { fromPart: 0, fromPin: "GND1", toPart: 2, toPin: "gnd", color: "#282828" },
    ],
  },
  "iot-5": {
    mcuType: "esp8266_nodemcu",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3_1",
    peripherals: [
      { type: "dht11", label: "DHT1", at: [2700, 400] },
      { type: "relay_module", label: "K1", at: [4100, 400] },
    ],
    wires: [
      { fromPart: 0, fromPin: "3V3_1", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "D2", toPart: 1, toPin: "data", color: "#28aa50" },
      { fromPart: 0, fromPin: "D1", toPart: 2, toPin: "in", color: "#eab308" },
      { fromPart: 0, fromPin: "GND1", toPart: 2, toPin: "gnd", color: "#282828" },
    ],
  },
  "iot-6": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [
      { type: "dht11", label: "DHT1", at: [2600, 350] },
      { type: "soil_moisture", label: "SOIL1", at: [3800, 350] },
      { type: "relay_module", label: "K1", at: [4900, 350] },
    ],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 0, fromPin: "GPIO4", toPart: 1, toPin: "data", color: "#28aa50" },
      { fromPart: 2, fromPin: "ao", toPart: 0, toPin: "GPIO34", color: "#2563eb" },
      { fromPart: 0, fromPin: "GPIO5", toPart: 3, toPin: "in", color: "#eab308" },
    ],
  },

  // Course 4: AI & Smart Sensing Systems
  "ai-1": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [{ type: "lcd_16x2", label: "LCD1", at: [2800, 400] }],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vdd", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "vss", color: "#282828" },
      { fromPart: 0, fromPin: "GPIO19", toPart: 1, toPin: "rs", color: "#28aa50" },
      { fromPart: 0, fromPin: "GPIO23", toPart: 1, toPin: "e", color: "#2563eb" },
    ],
  },
  "ai-2": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [{ type: "pir_sensor", label: "PIR1", props: { motion: "true" }, at: [2900, 450] }],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 1, fromPin: "out", toPart: 0, toPin: "GPIO13", color: "#eab308" },
    ],
  },
  "ai-3": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [{ type: "mic_module", label: "MIC1", at: [2900, 450] }],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 1, fromPin: "ao", toPart: 0, toPin: "GPIO34", color: "#2563eb" },
    ],
  },
  "ai-4": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [
      { type: "touch_sensor", label: "TCH1", at: [2700, 400] },
      { type: "vibration_sensor", label: "VIB1", at: [4000, 400] },
    ],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 1, fromPin: "sig", toPart: 0, toPin: "GPIO12", color: "#28aa50" },
      { fromPart: 0, fromPin: "3V3", toPart: 2, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 2, toPin: "gnd", color: "#282828" },
      { fromPart: 2, fromPin: "do", toPart: 0, toPin: "GPIO27", color: "#eab308" },
    ],
  },
  "ai-5": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [
      { type: "flame_sensor", label: "FLM1", at: [2700, 400] },
      { type: "buzzer", label: "BZ1", at: [4100, 400] },
    ],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 1, fromPin: "do", toPart: 0, toPin: "GPIO26", color: "#dc3232" },
      { fromPart: 0, fromPin: "GPIO25", toPart: 2, toPin: "plus", color: "#eab308" },
      { fromPart: 2, fromPin: "minus", toPart: 0, toPin: "GND1", color: "#282828" },
    ],
  },
  "ai-6": {
    mcuType: "esp32_devkit",
    mcuGndPin: "GND1",
    mcuPowerPin: "3V3",
    peripherals: [
      { type: "pir_sensor", label: "PIR1", props: { motion: "true" }, at: [2600, 350] },
      { type: "flame_sensor", label: "FLM1", at: [3800, 350] },
      { type: "lcd_16x2", label: "LCD1", at: [4900, 350] },
    ],
    wires: [
      { fromPart: 0, fromPin: "3V3", toPart: 1, toPin: "vcc", color: "#dc3232" },
      { fromPart: 0, fromPin: "GND1", toPart: 1, toPin: "gnd", color: "#282828" },
      { fromPart: 1, fromPin: "out", toPart: 0, toPin: "GPIO13", color: "#28aa50" },
      { fromPart: 2, fromPin: "do", toPart: 0, toPin: "GPIO26", color: "#dc3232" },
      { fromPart: 0, fromPin: "GPIO19", toPart: 3, toPin: "rs", color: "#2563eb" },
    ],
  },
};

function getPinWorldPoint(
  partType: string,
  partAt: [number, number],
  pinId: string
): [number, number] {
  const manifest = getComponentManifest(partType);
  const pin = manifest?.pins.find((p) => p.id === pinId);
  if (pin?.breadboard) {
    return [partAt[0] + pin.breadboard[0], partAt[1] + pin.breadboard[1]];
  }
  return [partAt[0] + 100, partAt[1] + 100];
}

/**
 * Builds a blank starter lab document with the course's microcontroller + breadboard
 * and the chapter's sketch preloaded so students can wire components themselves.
 */
export function buildChapterStarterDoc(
  course: Course,
  chapter: CourseChapter
): DezDocument {
  const starterCourseSpec = STARTER_ELECTRONICS_SOLUTIONS[chapter.id];
  if (starterCourseSpec) {
    const starterType = starterCourseSpec.starterType ?? "bench_psu";
    return {
      format: "designElectronics",
      version: 1,
      app: "Seko Labs Course Lab",
      title: `${course.title} · Ch ${chapter.number}`,
      notes: chapter.objective,
      nextId: 10,
      parts: [
        {
          id: 1,
          type: starterType,
          label: "SRC1",
          props: {},
          views: { breadboard: { at: [0, 0] } },
        },
        {
          id: 2,
          type: "breadboard",
          label: "BB1",
          props: { size: "half+" },
          views: { breadboard: { at: [1400, 0] } },
        },
      ],
      wires: [],
    };
  }

  const spec = CHAPTER_SPECS[chapter.id];
  const mcuType = spec?.mcuType ?? "arduino_uno";

  const parts: DezPartInst[] = [
    {
      id: 1,
      type: mcuType,
      label: "MCU1",
      props: {},
      views: {
        breadboard: { at: [0, 0] },
        schematic: { at: [0, 0] },
      },
      code: chapter.codeSnippet,
    },
    {
      id: 2,
      type: "breadboard",
      label: "BB1",
      props: { size: "half+" },
      views: {
        breadboard: { at: [2500, 0] },
      },
    },
  ];

  return {
    format: "designElectronics",
    version: 1,
    app: "Seko Labs Course Lab",
    title: `${course.title} · Ch ${chapter.number}`,
    notes: chapter.objective,
    nextId: 10,
    parts,
    wires: [],
  };
}

/**
 * Resolves the complete working solution circuit for a chapter ("Check Final Circuit").
 * Uses verified built-in `.dez` files when available, or constructs a cleanly wired
 * `DezDocument` with all required components and sketch code.
 */
export async function resolveChapterSolutionDoc(
  course: Course,
  chapter: CourseChapter
): Promise<DezDocument> {
  const starterCourseSpec = STARTER_ELECTRONICS_SOLUTIONS[chapter.id];
  if (starterCourseSpec) {
    const parts: DezPartInst[] = starterCourseSpec.parts.map((p, idx) => ({
      id: idx + 1,
      type: p.type,
      label: p.label,
      props: p.props ?? {},
      views: {
        breadboard: { at: [...p.at] },
        schematic: { at: [idx * 900, 200] },
      },
    }));

    const layout = computePartBoxes(
      starterCourseSpec.parts.map((p, idx) => ({
        id: idx + 1,
        type: p.type,
        at: p.at,
      }))
    );
    const route = createWireRouter(layout);

    const wires: DezWire[] = starterCourseSpec.wires.map((w, idx) => {
      const fromMeta = starterCourseSpec.parts[w.fromPart]!;
      const toMeta = starterCourseSpec.parts[w.toPart]!;
      const p1 = getPinWorldPoint(fromMeta.type, fromMeta.at, w.fromPin);
      const p2 = getPinWorldPoint(toMeta.type, toMeta.at, w.toPin);

      return {
        id: 100 + idx,
        view: "breadboard",
        color: w.color,
        from: { part: w.fromPart + 1, pin: w.fromPin },
        to: { part: w.toPart + 1, pin: w.toPin },
        points: route(p1, p2, idx, w.color, [w.fromPart + 1, w.toPart + 1]),
      };
    });

    return {
      format: "designElectronics",
      version: 1,
      app: "Seko Labs Course Lab",
      title: `${course.title} · Ch ${chapter.number} (Solution)`,
      notes: chapter.objective,
      nextId: 200,
      parts,
      wires,
    };
  }

  const spec = CHAPTER_SPECS[chapter.id];

  if (spec?.exampleFile) {
    try {
      const res = await fetch(`/examples/${spec.exampleFile}`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as DezDocument;
        return json;
      }
    } catch {
      // Fall back to programmatic builder below if fetch fails
    }
  }

  const mcuType = spec?.mcuType ?? "arduino_uno";
  const mcuPart: DezPartInst = {
    id: 1,
    type: mcuType,
    label: "MCU1",
    props: {},
    views: {
      breadboard: { at: [0, 0] },
      schematic: { at: [0, 0] },
    },
    code: chapter.codeSnippet,
  };

  const parts: DezPartInst[] = [mcuPart];
  const partAtMap = new Map<number, { type: string; at: [number, number] }>();
  partAtMap.set(0, { type: mcuType, at: [0, 0] });

  if (spec) {
    spec.peripherals.forEach((p, idx) => {
      const partId = idx + 2;
      parts.push({
        id: partId,
        type: p.type,
        label: p.label,
        props: p.props ?? {},
        views: {
          breadboard: { at: [...p.at] },
          schematic: { at: [1400 + idx * 900, 400] },
        },
      });
      partAtMap.set(idx + 1, { type: p.type, at: p.at });
    });
  }

  const layout = computePartBoxes(
    parts.map((p) => ({
      id: p.id,
      type: p.type,
      at: p.views.breadboard?.at ?? [0, 0],
    }))
  );
  const route = createWireRouter(layout);

  const wires: DezWire[] = (spec?.wires ?? []).map((w, idx) => {
    const fromMeta = partAtMap.get(w.fromPart) ?? { type: mcuType, at: [0, 0] as [number, number] };
    const toMeta = partAtMap.get(w.toPart) ?? { type: mcuType, at: [0, 0] as [number, number] };
    const p1 = getPinWorldPoint(fromMeta.type, fromMeta.at, w.fromPin);
    const p2 = getPinWorldPoint(toMeta.type, toMeta.at, w.toPin);

    return {
      id: 100 + idx,
      view: "breadboard",
      color: w.color,
      from: { part: w.fromPart + 1, pin: w.fromPin },
      to: { part: w.toPart + 1, pin: w.toPin },
      points: route(p1, p2, idx, w.color, [w.fromPart + 1, w.toPart + 1]),
    };
  });

  return {
    format: "designElectronics",
    version: 1,
    app: "Seko Labs Course Lab",
    title: `${course.title} · Ch ${chapter.number} (Solution)`,
    notes: chapter.objective,
    nextId: 200,
    parts,
    wires,
  };
}
