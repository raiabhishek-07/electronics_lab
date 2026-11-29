export interface ExampleDesignMeta {
  index: number;
  slug: string;
  fileName: string;
  title: string;
  summary: string;
  highlights: string[];
  defaultView: "breadboard" | "schematic" | "pcb";
}

/**
 * Matches the 7 built-in examples in src/examples.cpp and examples/*.dez.
 */
export const EXAMPLE_DESIGNS: readonly ExampleDesignMeta[] = [
  {
    index: 0,
    slug: "led-with-battery",
    fileName: "LED_with_battery.dez",
    title: "LED with battery",
    summary: "A 9V battery lights a red LED through a 470Ω current-limiting resistor on a half+ breadboard.",
    highlights: ["9V Battery", "470Ω Resistor", "Red LED"],
    defaultView: "breadboard",
  },
  {
    index: 1,
    slug: "arduino-led-pin-13",
    fileName: "Arduino_LED_on_pin_13.dez",
    title: "Arduino LED on pin 13",
    summary: "Arduino Uno running an embedded blink sketch driving an external LED through 220Ω.",
    highlights: ["Arduino Uno", "Arduino Sketch VM", "Serial Monitor"],
    defaultView: "breadboard",
  },
  {
    index: 2,
    slug: "pushbutton-led",
    fileName: "Pushbutton_LED.dez",
    title: "Pushbutton LED",
    summary: "Interactive tactile pushbutton controlling an LED circuit in real-time simulation.",
    highlights: ["Interactive Switch", "Breadboard Wiring", "Live Simulation"],
    defaultView: "breadboard",
  },
  {
    index: 3,
    slug: "voltage-divider-multimeter",
    fileName: "Voltage_divider_multimeter.dez",
    title: "Voltage divider + multimeter",
    summary: "Two resistors dividing a 9V supply with a live digital multimeter reading 4.50V.",
    highlights: ["Multimeter", "Voltage Divider", "MNA Solver"],
    defaultView: "breadboard",
  },
  {
    index: 4,
    slug: "555-led-blinker",
    fileName: "555_LED_blinker.dez",
    title: "555 LED blinker",
    summary: "Classic NE555 astable oscillator charging a 10µF capacitor and blinking an LED at ~7 Hz.",
    highlights: ["NE555 Timer", "10µF Capacitor", "Transient Oscillator"],
    defaultView: "breadboard",
  },
  {
    index: 5,
    slug: "esp32-blink",
    fileName: "ESP32_blink.dez",
    title: "ESP32 blink",
    summary: "ESP32 DevKitC driving GPIO2 through a current-limiting resistor on a breadboard.",
    highlights: ["ESP32 DevKitC", "3.3V Logic", "Pin Outputs"],
    defaultView: "breadboard",
  },
  {
    index: 6,
    slug: "raspberry-pi-led",
    fileName: "Raspberry_Pi_LED.dez",
    title: "Raspberry Pi LED",
    summary: "Raspberry Pi 40-pin GPIO header driving an LED from GPIO17.",
    highlights: ["Raspberry Pi", "40-Pin Header", "3.3V GPIO"],
    defaultView: "breadboard",
  },
] as const;

export function findExampleByIndex(index: number): ExampleDesignMeta | undefined {
  return EXAMPLE_DESIGNS.find((item) => item.index === index);
}
