export type ExperienceLevel = "Beginner (10+)" | "Intermediate" | "Advanced";
export type CatalogCategory = "Electronics" | "Robotics" | "IoT" | "AI & Edge" | "Sensor Packs";

export interface KitPartItem {
  readonly name: string;
  readonly qty: number;
  readonly componentId?: string;
}

export interface KitProduct {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly category: CatalogCategory;
  readonly level: ExperienceLevel;
  readonly audience: string;
  readonly priceInr: number;
  readonly accent: string;
  readonly tagline: string;
  readonly highlights: readonly string[];
  readonly previewMain: string;
  readonly previewSub: string;
  readonly partsIncluded: readonly KitPartItem[];
  readonly pairedCourseSlug?: string;
  readonly starterExampleIndex?: number;
}

export interface WiringConnection {
  readonly from: string;
  readonly to: string;
  readonly note: string;
}

export interface CourseChapter {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly durationMinutes: number;
  readonly isFreePreview?: boolean;
  readonly objective: string;
  readonly theory: string;
  readonly components: readonly string[];
  readonly wiring: readonly WiringConnection[];
  readonly codeTitle: string;
  readonly codeSnippet: string;
  readonly challenge: string;
  readonly studioHref: string;
}

export interface Course {
  readonly slug: string;
  readonly title: string;
  readonly category: Exclude<CatalogCategory, "Sensor Packs">;
  readonly level: ExperienceLevel;
  readonly audience: string;
  readonly accent: string;
  readonly summary: string;
  readonly totalHours: string;
  readonly pairedKitId: string;
  readonly codeLanguages: string;
  readonly chapters: readonly CourseChapter[];
}

/** Formats an integer rupee amount as `₹1,499` using Indian digit grouping. */
export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export const KIT_PRODUCTS: readonly KitProduct[] = [
  {
    id: "starter-electronics",
    slug: "starter-electronics-kit",
    name: "Starter Electronics Kit",
    category: "Electronics",
    level: "Beginner (10+)",
    audience: "School students aged 10+ and first-time makers",
    priceInr: 1499,
    accent: "#f59e0b",
    tagline:
      "Everything a first-time maker needs to go from a blinking LED to traffic signals and light-sensing circuits.",
    highlights: [
      "No prior coding or soldering required",
      "Build 6 guided circuits from LEDs to LDR night lamps",
      "Includes full Starter Electronics course (Chapter 1 free)",
    ],
    previewMain: "/components/arduino_uno/breadboard.svg",
    previewSub: "/components/traffic_light/breadboard.svg",
    pairedCourseSlug: "electronics-foundations",
    starterExampleIndex: 0,
    partsIncluded: [
      { name: "Arduino Uno (Rev3 Compatible)", qty: 1, componentId: "arduino_uno" },
      { name: "Traffic Light Signal Module", qty: 1, componentId: "traffic_light" },
      { name: "RGB LED Module", qty: 2, componentId: "rgb_led" },
      { name: "Active Buzzer", qty: 1, componentId: "buzzer" },
      { name: "LDR Photoresistor", qty: 2, componentId: "ldr" },
      { name: "400-Point Breadboard + Jumper Pack", qty: 1 },
      { name: "Resistors, Push Buttons & USB Cable", qty: 1 },
    ],
  },
  {
    id: "robotics-motion",
    slug: "robotics-motion-kit",
    name: "Robotics & Motion Kit",
    category: "Robotics",
    level: "Intermediate",
    audience: "Students who have tried basic circuits and want to build moving machines",
    priceInr: 2199,
    accent: "#3b82f6",
    tagline:
      "Master ultrasonic distance sensing, PWM servo arms, joystick control, and relay-switched motors.",
    highlights: [
      "Hands-on actuation with servo, DC motor & relay",
      "Real-time distance ranging with HC-SR04",
      "Includes full Robotics & Motion Lab course",
    ],
    previewMain: "/components/ultrasonic_hcsr04/breadboard.svg",
    previewSub: "/components/servo/breadboard.svg",
    pairedCourseSlug: "robotics-motion-lab",
    starterExampleIndex: 2,
    partsIncluded: [
      { name: "Arduino Nano (Rev3)", qty: 1, componentId: "arduino_nano" },
      { name: "Ultrasonic Sensor (HC-SR04)", qty: 1, componentId: "ultrasonic_hcsr04" },
      { name: "SG90 Micro Servo Motor", qty: 1, componentId: "servo" },
      { name: "DC Motor + NPN Driver Transistor", qty: 1, componentId: "dc_motor" },
      { name: "2-Axis Analog Joystick", qty: 1, componentId: "joystick" },
      { name: "5V Single-Channel Relay Module", qty: 1, componentId: "relay_module" },
      { name: "Breadboard, Jumpers & Mini USB Cable", qty: 1 },
    ],
  },
  {
    id: "iot-smart-home",
    slug: "iot-smart-home-kit",
    name: "IoT & Smart Home Kit",
    category: "IoT",
    level: "Advanced",
    audience: "Senior-school students, engineering students & hobbyists comfortable with basic coding",
    priceInr: 2499,
    accent: "#10b981",
    tagline:
      "Build Wi-Fi connected climate monitors, smart irrigation nodes, and RFID access systems.",
    highlights: [
      "Dual Wi-Fi boards: ESP32 DevKitC + ESP8266 NodeMCU",
      "Climate, soil moisture, rain & RFID RC522 modules",
      "Includes full IoT & Smart Home Engineering course",
    ],
    previewMain: "/components/esp32_devkit/breadboard.svg",
    previewSub: "/components/rfid_rc522/breadboard.svg",
    pairedCourseSlug: "iot-smart-home",
    starterExampleIndex: 1,
    partsIncluded: [
      { name: "ESP32 DevKitC (Wi-Fi + BLE)", qty: 1, componentId: "esp32_devkit" },
      { name: "ESP8266 NodeMCU V3", qty: 1, componentId: "esp8266_nodemcu" },
      { name: "DHT11 Temperature & Humidity Sensor", qty: 1, componentId: "dht11" },
      { name: "Soil Moisture & Rain Drop Sensors", qty: 2, componentId: "soil_moisture" },
      { name: "RFID RC522 Reader + Keyfob Tag", qty: 1, componentId: "rfid_rc522" },
      { name: "5V Relay Module & Jumper Wires", qty: 1, componentId: "relay_module" },
    ],
  },
  {
    id: "ai-smart-sensing",
    slug: "ai-smart-sensing-kit",
    name: "AI & Smart Sensing Kit",
    category: "AI & Edge",
    level: "Advanced",
    audience: "Senior-school & engineering students building multi-sensor smart systems",
    priceInr: 2799,
    accent: "#8b5cf6",
    tagline:
      "Combine motion, sound, flame, vibration, and capacitive touch sensors into intelligent edge nodes.",
    highlights: [
      "Multi-sensor fusion with 16×2 LCD live diagnostics",
      "Acoustic, PIR motion, flame & vibration triggers",
      "Includes full AI & Smart Sensing course",
    ],
    previewMain: "/components/pir_sensor/breadboard.svg",
    previewSub: "/components/mic_module/breadboard.svg",
    pairedCourseSlug: "ai-smart-sensing",
    starterExampleIndex: 0,
    partsIncluded: [
      { name: "ESP32 DevKitC (Wi-Fi + BLE)", qty: 1, componentId: "esp32_devkit" },
      { name: "PIR Motion Sensor", qty: 1, componentId: "pir_sensor" },
      { name: "Sound Microphone Module", qty: 1, componentId: "mic_module" },
      { name: "Flame & Vibration Sensors", qty: 2, componentId: "flame_sensor" },
      { name: "Capacitive Touch Sensor", qty: 1, componentId: "touch_sensor" },
      { name: "16×2 Character LCD Display", qty: 1, componentId: "lcd_16x2" },
    ],
  },
  {
    id: "environmental-sensor-pack",
    slug: "environmental-sensor-pack",
    name: "Environmental & Agri Sensor Pack",
    category: "Sensor Packs",
    level: "Beginner (10+)",
    audience: "Add-on pack for any Arduino, ESP32, or ESP8266 kit",
    priceInr: 699,
    accent: "#14b8a6",
    tagline: "Monitor weather, water levels, rain, and soil moisture in garden or science-fair projects.",
    highlights: [
      "Works with Arduino Uno, Nano, ESP32 & ESP8266",
      "Ready to simulate in Seko Labs Circuit Studio",
    ],
    previewMain: "/components/dht11/breadboard.svg",
    previewSub: "/components/water_level/breadboard.svg",
    partsIncluded: [
      { name: "DHT11 Temp & Humidity Module", qty: 1, componentId: "dht11" },
      { name: "Soil Moisture Sensor", qty: 1, componentId: "soil_moisture" },
      { name: "Rain Drop Sensor", qty: 1, componentId: "rain_sensor" },
      { name: "Water Level Sensor", qty: 1, componentId: "water_level" },
    ],
  },
  {
    id: "security-automation-pack",
    slug: "security-automation-pack",
    name: "Security & Automation Sensor Pack",
    category: "Sensor Packs",
    level: "Intermediate",
    audience: "Add-on pack for alarm, smart lock, and home-automation builds",
    priceInr: 849,
    accent: "#ec4899",
    tagline: "Add RFID access control, IR beams, flame detection, and relay switching to any microcontroller.",
    highlights: [
      "Complete smart-door & hazard-alert sensor bundle",
      "Simulated models included in Circuit Studio",
    ],
    previewMain: "/components/rfid_rc522/breadboard.svg",
    previewSub: "/components/relay_module/breadboard.svg",
    partsIncluded: [
      { name: "RFID RC522 Reader + Card", qty: 1, componentId: "rfid_rc522" },
      { name: "IR LED & Flame Sensor", qty: 2, componentId: "ir_led" },
      { name: "PIR Motion Sensor", qty: 1, componentId: "pir_sensor" },
      { name: "5V Relay Module", qty: 1, componentId: "relay_module" },
    ],
  },
];

export const COURSES: readonly Course[] = [
  {
    slug: "electronics-foundations",
    title: "Starter Electronics Foundations",
    category: "Electronics",
    level: "Beginner (10+)",
    audience: "School students aged 10+ & first-time makers",
    accent: "#f59e0b",
    summary:
      "Learn how electricity flows, why resistors protect LEDs, and how to program Arduino Uno to control lights, buzzers, and light sensors.",
    totalHours: "5 Hours · 6 Chapters",
    pairedKitId: "starter-electronics",
    codeLanguages: "Blockly + Arduino C++",
    chapters: [
      {
        id: "ef-1",
        number: 1,
        title: "First Circuit: Breadboard, Ohm's Law & Blinking LED",
        durationMinutes: 35,
        isFreePreview: true,
        objective:
          "Understand voltage, current, and resistance, and blink your first LED safely using a 220Ω resistor.",
        theory:
          "An LED allows current in one direction (anode + to cathode −). Without a series resistor, 5V from an Arduino pin pushes too much current and burns the LED. Using Ohm's Law (R = (V_supply − V_led) / I), a 220Ω resistor limits current to ~13 mA.",
        components: ["Arduino Uno", "Breadboard", "LED", "220Ω Resistor"],
        wiring: [
          { from: "Arduino D13", to: "220Ω Resistor", note: "Digital output pin (5V when HIGH)" },
          { from: "220Ω Resistor", to: "LED Anode (+)", note: "Longer leg of the LED" },
          { from: "LED Cathode (−)", to: "Arduino GND", note: "Completes the circuit" },
        ],
        codeTitle: "Blink.ino",
        codeSnippet: `void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}`,
        challenge: "Change the delay to create an SOS Morse code blink pattern (3 short, 3 long, 3 short).",
        studioHref: "/editor?example=0",
      },
      {
        id: "ef-2",
        number: 2,
        title: "Digital Inputs: Push Buttons & Pull-Down Resistors",
        durationMinutes: 40,
        objective: "Read user button presses reliably without floating pin noise.",
        theory:
          "An unconnected digital input pin acts like an antenna and picks up random static ('floating'). A 10kΩ pull-down resistor ties the pin to GND (0V) until the button is pressed to connect 5V.",
        components: ["Arduino Uno", "Push Button", "10kΩ Resistor", "LED"],
        wiring: [
          { from: "5V Rail", to: "Button Leg A", note: "Supplies HIGH signal on press" },
          { from: "Button Leg B", to: "Arduino D2 + 10kΩ to GND", note: "Pull-down keeps D2 at 0V when released" },
        ],
        codeTitle: "ButtonControl.ino",
        codeSnippet: `void setup() {
  pinMode(2, INPUT);
  pinMode(13, OUTPUT);
}

void loop() {
  int pressed = digitalRead(2);
  digitalWrite(13, pressed);
}`,
        challenge: "Invert the logic so the LED stays ON by default and turns OFF only while holding the button.",
        studioHref: "/editor?example=0",
      },
      {
        id: "ef-3",
        number: 3,
        title: "RGB Color Mixing with PWM",
        durationMinutes: 45,
        objective: "Use analogWrite() PWM pins to mix Red, Green, and Blue into any color.",
        theory:
          "Pulse Width Modulation (PWM) switches a pin ON and OFF thousands of times per second. Passing values 0–255 to analogWrite() controls the duty cycle, letting you dim each color channel smoothly.",
        components: ["Arduino Uno", "RGB LED", "3× 220Ω Resistors"],
        wiring: [
          { from: "Arduino D9 (PWM)", to: "RGB Red via 220Ω", note: "Red channel" },
          { from: "Arduino D10 (PWM)", to: "RGB Green via 220Ω", note: "Green channel" },
          { from: "Arduino D11 (PWM)", to: "RGB Blue via 220Ω", note: "Blue channel" },
          { from: "RGB Common Cathode", to: "Arduino GND", note: "Shared ground return" },
        ],
        codeTitle: "RgbMoodLamp.ino",
        codeSnippet: `void setColor(int r, int g, int b) {
  analogWrite(9, r);
  analogWrite(10, g);
  analogWrite(11, b);
}

void setup() {
  pinMode(9, OUTPUT); pinMode(10, OUTPUT); pinMode(11, OUTPUT);
}

void loop() {
  setColor(255, 80, 0);   // Warm Amber
  delay(800);
  setColor(0, 180, 255);  // Cyan
  delay(800);
}`,
        challenge: "Add a purple/violet phase between Amber and Cyan.",
        studioHref: "/editor",
      },
      {
        id: "ef-4",
        number: 4,
        title: "Traffic Light Signal Sequencer",
        durationMinutes: 45,
        objective: "Orchestrate multi-pin timing states using the Traffic Light Signal Module.",
        theory:
          "Real-world embedded systems run as state machines: Green → Yellow → Red. Organizing timing constants cleanly prevents overlapping active signals.",
        components: ["Arduino Uno", "Traffic Light Signal Module"],
        wiring: [
          { from: "Module R / Y / G", to: "Arduino D4 / D3 / D2", note: "Individual LED signal pins" },
          { from: "Module GND", to: "Arduino GND", note: "Common ground" },
        ],
        codeTitle: "TrafficController.ino",
        codeSnippet: `void loop() {
  digitalWrite(2, HIGH); delay(3000); digitalWrite(2, LOW); // Green
  digitalWrite(3, HIGH); delay(1000); digitalWrite(3, LOW); // Yellow
  digitalWrite(4, HIGH); delay(3000); digitalWrite(4, LOW); // Red
}`,
        challenge: "Make the Yellow LED blink 3 times before switching to Red.",
        studioHref: "/editor",
      },
      {
        id: "ef-5",
        number: 5,
        title: "Sound Alerts with Active Buzzer",
        durationMinutes: 35,
        objective: "Generate audible beeps and alarm patterns alongside visual LEDs.",
        theory:
          "An active buzzer contains an internal oscillator, so applying 5V immediately produces a tone. Combining visual and audio feedback is key for safety indicators.",
        components: ["Arduino Uno", "Active Buzzer", "Push Button"],
        wiring: [
          { from: "Buzzer (+)", to: "Arduino D8", note: "Signal input" },
          { from: "Buzzer (−)", to: "Arduino GND", note: "Ground" },
        ],
        codeTitle: "DoorbellBuzzer.ino",
        codeSnippet: `void setup() { pinMode(8, OUTPUT); }

void loop() {
  digitalWrite(8, HIGH); delay(150);
  digitalWrite(8, LOW);  delay(850);
}`,
        challenge: "Connect the push button from Chapter 2 so the buzzer only sounds while pressed.",
        studioHref: "/editor",
      },
      {
        id: "ef-6",
        number: 6,
        title: "Capstone: Automatic Night Lamp with LDR",
        durationMinutes: 55,
        objective: "Build a voltage divider with an LDR photoresistor to switch a lamp on in the dark.",
        theory:
          "An LDR changes resistance based on light: low resistance in bright light, high resistance in darkness. Paired with a 10kΩ resistor into Arduino A0, analogRead() returns 0–1023 so your code can react automatically.",
        components: ["Arduino Uno", "LDR Photoresistor", "10kΩ Resistor", "LED"],
        wiring: [
          { from: "5V → LDR → A0", to: "10kΩ Resistor → GND", note: "Light-sensing voltage divider" },
          { from: "Arduino D13", to: "LED + 220Ω → GND", note: "Night lamp output" },
        ],
        codeTitle: "AutoNightLamp.ino",
        codeSnippet: `void setup() { pinMode(13, OUTPUT); }

void loop() {
  int light = analogRead(A0);
  digitalWrite(13, light < 400 ? HIGH : LOW);
  delay(100);
}`,
        challenge: "Test different threshold values in Circuit Studio by dragging the LDR light slider.",
        studioHref: "/editor",
      },
    ],
  },
  {
    slug: "robotics-motion-lab",
    title: "Robotics & Motion Lab",
    category: "Robotics",
    level: "Intermediate",
    audience: "Students who have tried basic circuits",
    accent: "#3b82f6",
    summary:
      "Program ultrasonic distance sensors, sweep precision servo motors, read 2-axis joysticks, and switch high-current loads with relays.",
    totalHours: "6 Hours · 6 Chapters",
    pairedKitId: "robotics-motion",
    codeLanguages: "Arduino C++",
    chapters: [
      {
        id: "rm-1",
        number: 1,
        title: "Arduino Nano Architecture & Precision PWM",
        durationMinutes: 35,
        isFreePreview: true,
        objective: "Master the compact Arduino Nano pinout and generate clean PWM signals for robotics.",
        theory:
          "The Arduino Nano packs the same ATmega328P microcontroller as the Uno into a breadboard-friendly footprint. Pins D3, D5, D6, D9, D10, and D11 support hardware PWM for controlling motor speed and servo angles.",
        components: ["Arduino Nano", "Breadboard", "LED"],
        wiring: [
          { from: "Nano D9", to: "220Ω Resistor → LED (+)", note: "Hardware PWM pin" },
          { from: "LED (−)", to: "Nano GND", note: "Ground" },
        ],
        codeTitle: "NanoBreathingPwm.ino",
        codeSnippet: `void setup() { pinMode(9, OUTPUT); }

void loop() {
  for (int v = 0; v <= 255; v += 5) { analogWrite(9, v); delay(20); }
  for (int v = 255; v >= 0; v -= 5) { analogWrite(9, v); delay(20); }
}`,
        challenge: "Run the breathing LED on D5 and compare how fast the fade feels when changing delay(20) to delay(5).",
        studioHref: "/editor?example=2",
      },
      {
        id: "rm-2",
        number: 2,
        title: "Sweeping & Aiming an SG90 Micro Servo",
        durationMinutes: 45,
        objective: "Position a servo arm accurately from 0° to 180° using pulse timing.",
        theory:
          "Hobby servos expect a 50Hz pulse where 1.0ms = 0°, 1.5ms = 90°, and 2.0ms = 180°. The Servo library handles these microsecond pulses automatically.",
        components: ["Arduino Nano", "SG90 Micro Servo"],
        wiring: [
          { from: "Servo Red (VCC)", to: "5V", note: "Power" },
          { from: "Servo Brown (GND)", to: "GND", note: "Ground" },
          { from: "Servo Orange (SIG)", to: "Nano D9", note: "Control pulse" },
        ],
        codeTitle: "ServoSweep.ino",
        codeSnippet: `#include <Servo.h>
Servo arm;

void setup() { arm.attach(9); }

void loop() {
  arm.write(0);   delay(700);
  arm.write(90);  delay(700);
  arm.write(180); delay(700);
}`,
        challenge: "Make the servo sweep smoothly 1 degree at a time from 20° to 160°.",
        studioHref: "/editor?example=2",
      },
      {
        id: "rm-3",
        number: 3,
        title: "Ultrasonic Distance Ranging (HC-SR04)",
        durationMinutes: 50,
        objective: "Measure object distance in centimeters using ultrasonic sound echoes.",
        theory:
          "Sending a 10µs pulse on TRIG emits 40kHz sound waves. Measuring the ECHO pulse duration in microseconds and multiplying by 0.034 / 2 gives the exact distance in centimeters.",
        components: ["Arduino Nano", "HC-SR04 Ultrasonic Sensor"],
        wiring: [
          { from: "HC-SR04 VCC / GND", to: "5V / GND", note: "Power supply" },
          { from: "HC-SR04 TRIG / ECHO", to: "Nano D7 / D8", note: "Trigger & Echo pins" },
        ],
        codeTitle: "UltrasonicRanging.ino",
        codeSnippet: `long readCm() {
  digitalWrite(7, LOW); delayMicroseconds(2);
  digitalWrite(7, HIGH); delayMicroseconds(10);
  digitalWrite(7, LOW);
  long dur = pulseIn(8, HIGH);
  return dur * 0.034 / 2;
}`,
        challenge: "Trigger a warning LED whenever an object comes closer than 20 cm.",
        studioHref: "/editor",
      },
      {
        id: "rm-4",
        number: 4,
        title: "2-Axis Joystick Steering",
        durationMinutes: 45,
        objective: "Map analog X/Y joystick movements to servo angles.",
        theory:
          "An analog joystick contains two perpendicular potentiometers (VRx, VRy) returning 0–1023 and a push switch (SW). Arduino's map() function translates 0–1023 directly into 0°–180°.",
        components: ["Arduino Nano", "Joystick Module", "SG90 Micro Servo"],
        wiring: [
          { from: "Joystick VRx / VRy", to: "Nano A0 / A1", note: "Analog axes" },
          { from: "Joystick SW", to: "Nano D2", note: "Center click button" },
        ],
        codeTitle: "JoystickServo.ino",
        codeSnippet: `#include <Servo.h>
Servo pan;
void setup() { pan.attach(9); }
void loop() {
  int angle = map(analogRead(A0), 0, 1023, 0, 180);
  pan.write(angle);
  delay(15);
}`,
        challenge: "Use the joystick SW button to snap the servo back to 90° center.",
        studioHref: "/editor",
      },
      {
        id: "rm-5",
        number: 5,
        title: "High-Power Switching with 5V Relay & DC Motor",
        durationMinutes: 50,
        objective: "Isolate and switch a DC motor safely using a 5V relay module.",
        theory:
          "Microcontroller pins can only source ~20mA, which cannot drive motors directly. A relay uses a small electromagnetic coil controlled by a logic pin to close a heavy-duty COM→NO mechanical switch.",
        components: ["Arduino Nano", "5V Relay Module", "DC Motor", "Battery"],
        wiring: [
          { from: "Relay IN", to: "Nano D4", note: "Control signal" },
          { from: "Battery (+) → Relay COM", to: "Relay NO → DC Motor (+)", note: "Switched motor power" },
        ],
        codeTitle: "RelayMotorSwitch.ino",
        codeSnippet: `void setup() { pinMode(4, OUTPUT); }
void loop() {
  digitalWrite(4, HIGH); delay(2000);
  digitalWrite(4, LOW);  delay(2000);
}`,
        challenge: "Combine the Joystick SW button to toggle the DC motor ON and OFF.",
        studioHref: "/editor",
      },
      {
        id: "rm-6",
        number: 6,
        title: "Capstone: Smart Radar & Obstacle Gate",
        durationMinutes: 60,
        objective: "Fuse HC-SR04 sensing with Servo actuation to build an automatic barrier gate.",
        theory:
          "Real robots close the loop: Sense (Ultrasonic) → Decide (Threshold check) → Act (Servo + Relay).",
        components: ["Arduino Nano", "HC-SR04", "SG90 Servo", "5V Relay"],
        wiring: [
          { from: "HC-SR04", to: "Nano D7 / D8", note: "Distance input" },
          { from: "SG90 Servo", to: "Nano D9", note: "Barrier arm output" },
        ],
        codeTitle: "SmartGate.ino",
        codeSnippet: `// Open gate when object < 25 cm
if (readCm() < 25) {
  gate.write(90);
} else {
  gate.write(0);
}`,
        challenge: "Add a 2-second hold delay before closing the gate after the object passes.",
        studioHref: "/editor",
      },
    ],
  },
  {
    slug: "iot-smart-home",
    title: "IoT & Smart Home Engineering",
    category: "IoT",
    level: "Advanced",
    audience: "Senior-school students, engineering students & hobbyists comfortable with basic coding",
    accent: "#10b981",
    summary:
      "Build connected systems with ESP32 & ESP8266: climate telemetry (DHT11), smart irrigation, rain alerts, and RFID access control.",
    totalHours: "7 Hours · 6 Chapters",
    pairedKitId: "iot-smart-home",
    codeLanguages: "Arduino C++ (ESP32 / ESP8266)",
    chapters: [
      {
        id: "iot-1",
        number: 1,
        title: "ESP32 & ESP8266 3.3V Logic Architecture",
        durationMinutes: 40,
        isFreePreview: true,
        objective: "Understand 3.3V GPIO safety, strapping pins, and built-in Wi-Fi capabilities.",
        theory:
          "Unlike 5V Arduino boards, ESP32 and ESP8266 operate at 3.3V logic. Powering sensors from 3V3 and avoiding boot-strapping pins (like GPIO0/GPIO15 on boot) ensures reliable flashing and Wi-Fi operation.",
        components: ["ESP32 DevKitC", "ESP8266 NodeMCU", "LED", "220Ω Resistor"],
        wiring: [
          { from: "ESP32 GPIO2", to: "220Ω Resistor → LED (+)", note: "Onboard / external status LED" },
          { from: "LED (−)", to: "ESP32 GND", note: "Ground" },
        ],
        codeTitle: "Esp32Heartbeat.ino",
        codeSnippet: `void setup() {
  pinMode(2, OUTPUT);
  Serial.begin(115200);
}
void loop() {
  digitalWrite(2, HIGH);
  Serial.println("ESP32 Online");
  delay(1000);
  digitalWrite(2, LOW);
  delay(1000);
}`,
        challenge: "Inspect the ESP32 DevKitC pinout in Circuit Studio and identify ADC1 vs ADC2 pins.",
        studioHref: "/editor?example=1",
      },
      {
        id: "iot-2",
        number: 2,
        title: "Climate Telemetry with DHT11",
        durationMinutes: 45,
        objective: "Read digital temperature (°C) and relative humidity (%) over a single-wire bus.",
        theory:
          "The DHT11 transmits 40 bits of calibrated humidity and temperature data over a single DATA line using precise microsecond pulses.",
        components: ["ESP32 DevKitC", "DHT11 Sensor"],
        wiring: [
          { from: "DHT11 VCC / GND", to: "3V3 / GND", note: "3.3V power" },
          { from: "DHT11 DATA", to: "ESP32 GPIO4", note: "Digital telemetry pin" },
        ],
        codeTitle: "ClimateNode.ino",
        codeSnippet: `#include <DHT.h>
DHT dht(4, DHT11);
void setup() { Serial.begin(115200); dht.begin(); }
void loop() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  Serial.printf("Temp: %.1fC  Hum: %.1f%%\\n", t, h);
  delay(2000);
}`,
        challenge: "Trigger a relay cooling fan whenever temperature exceeds 30°C.",
        studioHref: "/editor",
      },
      {
        id: "iot-3",
        number: 3,
        title: "Smart Irrigation with Soil Moisture & Rain Sensors",
        durationMinutes: 50,
        objective: "Automate watering decisions by combining soil dryness with rain detection.",
        theory:
          "Soil moisture probes measure conductivity between two electrodes. Adding a rain-drop sensor prevents watering the garden when it is already raining.",
        components: ["ESP32 DevKitC", "Soil Moisture Sensor", "Rain Drop Sensor", "5V Relay"],
        wiring: [
          { from: "Soil AO", to: "ESP32 GPIO34 (ADC1)", note: "Analog moisture reading" },
          { from: "Rain DO", to: "ESP32 GPIO14", note: "Digital rain alert" },
        ],
        codeTitle: "SmartIrrigation.ino",
        codeSnippet: `int dry = analogRead(34);
bool raining = digitalRead(14) == LOW;
if (dry > 2500 && !raining) {
  digitalWrite(5, HIGH); // Turn pump relay ON
}`,
        challenge: "Simulate dry soil + rain in Circuit Studio and verify the pump stays OFF during rain.",
        studioHref: "/editor",
      },
      {
        id: "iot-4",
        number: 4,
        title: "RFID RC522 Smart Door Access",
        durationMinutes: 55,
        objective: "Read 13.56MHz RFID tag UIDs over SPI and grant or deny access.",
        theory:
          "The RC522 communicates via high-speed SPI (SCK, MOSI, MISO, SDA/SS). Comparing the scanned card UID against an authorized allowlist controls a door lock relay.",
        components: ["ESP32 DevKitC", "RFID RC522", "5V Relay"],
        wiring: [
          { from: "RC522 SDA / SCK / MOSI / MISO", to: "ESP32 GPIO5 / 18 / 23 / 19", note: "VSPI bus" },
          { from: "RC522 3.3V / GND", to: "3V3 / GND", note: "Strictly 3.3V!" },
        ],
        codeTitle: "RfidAccess.ino",
        codeSnippet: `// Compare scanned card UID against authorized tag
if (uid == "A3 9F 12 04") {
  digitalWrite(16, HIGH); // Unlock door relay
  delay(3000);
  digitalWrite(16, LOW);
}`,
        challenge: "Add a buzzer chirp for unauthorized card attempts.",
        studioHref: "/editor",
      },
      {
        id: "iot-5",
        number: 5,
        title: "ESP8266 NodeMCU Local Web Dashboard",
        durationMinutes: 50,
        objective: "Serve a lightweight HTML status page directly from an ESP8266 over Wi-Fi.",
        theory:
          "Using ESP8266WebServer, the microcontroller hosts its own HTTP endpoint on your local network so any phone or browser can toggle relays and view sensor readings.",
        components: ["ESP8266 NodeMCU", "DHT11", "5V Relay"],
        wiring: [
          { from: "NodeMCU D1 (GPIO5)", to: "Relay IN", note: "Web-controlled switch" },
          { from: "NodeMCU D2 (GPIO4)", to: "DHT11 DATA", note: "Sensor telemetry" },
        ],
        codeTitle: "WebServerNode.ino",
        codeSnippet: `server.on("/toggle", []() {
  relayState = !relayState;
  digitalWrite(5, relayState);
  server.send(200, "text/plain", relayState ? "ON" : "OFF");
});`,
        challenge: "Add a `/status` JSON route returning temperature and relay state.",
        studioHref: "/editor",
      },
      {
        id: "iot-6",
        number: 6,
        title: "Capstone: Automated Smart Greenhouse",
        durationMinutes: 60,
        objective: "Combine climate, soil, rain, and relay control into a unified IoT node.",
        theory:
          "Production IoT nodes combine non-blocking millis() timers with hysteresis thresholds so relays don't chatter rapidly around a setpoint.",
        components: ["ESP32 DevKitC", "DHT11", "Soil Moisture", "Rain Sensor", "Relay"],
        wiring: [
          { from: "Sensors", to: "ESP32 GPIO4 / 34 / 14", note: "Multi-sensor telemetry" },
          { from: "Relay", to: "ESP32 GPIO5", note: "Automated actuator" },
        ],
        codeTitle: "SmartGreenhouse.ino",
        codeSnippet: `// Hysteresis: ON above 31C, OFF below 28C
if (temp > 31.0) fanOn = true;
else if (temp < 28.0) fanOn = false;
digitalWrite(5, fanOn);`,
        challenge: "Add RFID override so an authorized badge forces manual ventilation.",
        studioHref: "/editor",
      },
    ],
  },
  {
    slug: "ai-smart-sensing",
    title: "AI & Smart Sensing Systems",
    category: "AI & Edge",
    level: "Advanced",
    audience: "Senior-school & engineering students building intelligent edge nodes",
    accent: "#8b5cf6",
    summary:
      "Design multi-sensor fusion pipelines with PIR motion, sound, flame, vibration, capacitive touch, and 16×2 LCD diagnostics.",
    totalHours: "6 Hours · 6 Chapters",
    pairedKitId: "ai-smart-sensing",
    codeLanguages: "Arduino C++ (ESP32)",
    chapters: [
      {
        id: "ai-1",
        number: 1,
        title: "Edge Sensing & 16×2 LCD Diagnostics",
        durationMinutes: 40,
        isFreePreview: true,
        objective: "Display real-time edge inference and sensor confidence scores on a 16×2 LCD.",
        theory:
          "Edge AI systems process sensor signals locally without needing the cloud. A local 16×2 LCD gives instant human-readable feedback on sensor states and system decisions.",
        components: ["ESP32 DevKitC", "16×2 LCD"],
        wiring: [
          { from: "LCD RS / E / D4-D7", to: "ESP32 GPIO19, 23, 18, 17, 16, 15", note: "4-bit parallel LCD bus" },
        ],
        codeTitle: "LcdStatus.ino",
        codeSnippet: `#include <LiquidCrystal.h>
LiquidCrystal lcd(19, 23, 18, 17, 16, 15);
void setup() {
  lcd.begin(16, 2);
  lcd.print("SEKO EDGE NODE");
}`,
        challenge: "Print a live uptime counter on row 2 of the LCD.",
        studioHref: "/editor",
      },
      {
        id: "ai-2",
        number: 2,
        title: "PIR Infrared Motion Detection",
        durationMinutes: 40,
        objective: "Detect human presence using passive infrared pyroelectric sensing.",
        theory:
          "PIR sensors detect sudden changes in infrared radiation across two differential slots. Debouncing the trigger prevents false positives from air drafts.",
        components: ["ESP32 DevKitC", "PIR Sensor", "16×2 LCD"],
        wiring: [
          { from: "PIR OUT", to: "ESP32 GPIO13", note: "HIGH when motion detected" },
        ],
        codeTitle: "PirPresence.ino",
        codeSnippet: `if (digitalRead(13) == HIGH) {
  lcd.setCursor(0, 1);
  lcd.print("Motion: DETECTED");
}`,
        challenge: "Click the PIR sensor in Circuit Studio to test motion triggering.",
        studioHref: "/editor",
      },
      {
        id: "ai-3",
        number: 3,
        title: "Acoustic Clap & Sound Envelope Detection",
        durationMinutes: 45,
        objective: "Sample a microphone module to distinguish claps from background noise.",
        theory:
          "By tracking a moving baseline average and detecting sharp peaks above it, your microcontroller can recognize clap commands even in noisy rooms.",
        components: ["ESP32 DevKitC", "Mic Module", "LED"],
        wiring: [
          { from: "Mic AO", to: "ESP32 GPIO34", note: "Audio envelope analog input" },
        ],
        codeTitle: "ClapDetector.ino",
        codeSnippet: `int sample = analogRead(34);
if (sample - baseline > 600) {
  ledState = !ledState;
  digitalWrite(2, ledState);
  delay(250);
}`,
        challenge: "Require a double-clap within 600ms to toggle the LED.",
        studioHref: "/editor",
      },
      {
        id: "ai-4",
        number: 4,
        title: "Capacitive Touch & Vibration Tamper Alerts",
        durationMinutes: 45,
        objective: "Combine capacitive touch unlock with piezoelectric vibration tamper sensing.",
        theory:
          "Capacitive touch pads sense finger capacitance without moving parts, while vibration sensors detect knocks or physical tampering.",
        components: ["ESP32 DevKitC", "Touch Sensor", "Vibration Sensor"],
        wiring: [
          { from: "Touch SIG", to: "ESP32 GPIO12", note: "Touch input" },
          { from: "Vibration DO", to: "ESP32 GPIO27", note: "Tamper trigger" },
        ],
        codeTitle: "TamperGuard.ino",
        codeSnippet: `bool armed = !digitalRead(12);
if (armed && digitalRead(27) == HIGH) {
  Serial.println("ALERT: Tamper detected!");
}`,
        challenge: "Display 'ARMED' or 'DISARMED' on the 16×2 LCD using the Touch sensor.",
        studioHref: "/editor",
      },
      {
        id: "ai-5",
        number: 5,
        title: "Flame Hazard & Multi-Sensor Voting",
        durationMinutes: 45,
        objective: "Reduce false alarms by fusing Flame, Temperature, and Sound sensors.",
        theory:
          "Single sensors can misfire. Weighted multi-sensor voting assigns confidence points to each sensor and triggers an alarm only when combined confidence crosses a threshold.",
        components: ["ESP32 DevKitC", "Flame Sensor", "Buzzer"],
        wiring: [
          { from: "Flame DO", to: "ESP32 GPIO26", note: "IR flame detection" },
        ],
        codeTitle: "SensorFusion.ino",
        codeSnippet: `int score = 0;
if (digitalRead(26) == LOW) score += 60; // Flame
if (digitalRead(13) == HIGH) score += 25; // Motion
if (score >= 60) digitalWrite(25, HIGH); // Alarm`,
        challenge: "Add vibration weight (+30) so flame + vibration raises immediate priority.",
        studioHref: "/editor",
      },
      {
        id: "ai-6",
        number: 6,
        title: "Capstone: Smart Edge Security Sentinel",
        durationMinutes: 60,
        objective: "Deploy a complete multi-sensor edge sentinel with LCD telemetry and touch arming.",
        theory:
          "Combining state management, weighted sensor fusion, and clear LCD diagnostics creates a reliable autonomous edge device.",
        components: ["ESP32 DevKitC", "PIR", "Mic", "Flame", "Touch", "16×2 LCD"],
        wiring: [
          { from: "All Sensors", to: "ESP32 GPIOs", note: "Unified edge sentinel bus" },
        ],
        codeTitle: "EdgeSentinel.ino",
        codeSnippet: `// Continuous fusion loop updating LCD threat score
lcd.setCursor(0, 1);
lcd.printf("Threat Score:%3d", score);`,
        challenge: "Simulate multiple sensors active simultaneously in Circuit Studio.",
        studioHref: "/editor",
      },
    ],
  },
];

export function getKitById(id: string): KitProduct | undefined {
  return KIT_PRODUCTS.find((k) => k.id === id);
}

export function getCourseBySlug(slug: string): Course | undefined {
  return COURSES.find((c) => c.slug === slug);
}
