export interface BoardPinOption {
  /** Exact pin ID used in `.dez` / netlist (e.g. `"D13"`, `"A0"`, `"GPIO2"`). */
  pinId: string;
  /** Arduino C++ token emitted by code generators (e.g. `"13"`, `"A0"`, `"2"`). */
  cppToken: string;
  /** Friendly short label (`"D13 (LED_BUILTIN)"`). */
  label: string;
  supportsDigital: boolean;
  supportsPwm: boolean;
  supportsAnalog: boolean;
}

export interface BoardTargetProfile {
  boardType: string;
  displayName: string;
  fqbn: string;
  logicVoltage: number;
  adcMax: number;
  builtinLedPin: string;
  pins: readonly BoardPinOption[];
}

export const ARDUINO_UNO_PROFILE: BoardTargetProfile = {
  boardType: "arduino_uno",
  displayName: "Arduino Uno (Rev3)",
  fqbn: "arduino:avr:uno",
  logicVoltage: 5.0,
  adcMax: 1023,
  builtinLedPin: "13",
  pins: [
    { pinId: "D13", cppToken: "13", label: "D13 (LED_BUILTIN)", supportsDigital: true, supportsPwm: false, supportsAnalog: false },
    { pinId: "D12", cppToken: "12", label: "D12", supportsDigital: true, supportsPwm: false, supportsAnalog: false },
    { pinId: "D11", cppToken: "11", label: "D11 (PWM~)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D10", cppToken: "10", label: "D10 (PWM~)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D9", cppToken: "9", label: "D9 (PWM~)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D8", cppToken: "8", label: "D8", supportsDigital: true, supportsPwm: false, supportsAnalog: false },
    { pinId: "D7", cppToken: "7", label: "D7", supportsDigital: true, supportsPwm: false, supportsAnalog: false },
    { pinId: "D6", cppToken: "6", label: "D6 (PWM~)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D5", cppToken: "5", label: "D5 (PWM~)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D4", cppToken: "4", label: "D4", supportsDigital: true, supportsPwm: false, supportsAnalog: false },
    { pinId: "D3", cppToken: "3", label: "D3 (PWM~)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D2", cppToken: "2", label: "D2", supportsDigital: true, supportsPwm: false, supportsAnalog: false },
    { pinId: "A0", cppToken: "A0", label: "A0", supportsDigital: true, supportsPwm: false, supportsAnalog: true },
    { pinId: "A1", cppToken: "A1", label: "A1", supportsDigital: true, supportsPwm: false, supportsAnalog: true },
    { pinId: "A2", cppToken: "A2", label: "A2", supportsDigital: true, supportsPwm: false, supportsAnalog: true },
    { pinId: "A3", cppToken: "A3", label: "A3", supportsDigital: true, supportsPwm: false, supportsAnalog: true },
    { pinId: "A4", cppToken: "A4", label: "A4 (SDA)", supportsDigital: true, supportsPwm: false, supportsAnalog: true },
    { pinId: "A5", cppToken: "A5", label: "A5 (SCL)", supportsDigital: true, supportsPwm: false, supportsAnalog: true },
  ],
};

export const ESP32_DEVKIT_PROFILE: BoardTargetProfile = {
  boardType: "esp32_devkit",
  displayName: "ESP32 DevKitC",
  fqbn: "esp32:esp32:esp32",
  logicVoltage: 3.3,
  adcMax: 4095,
  builtinLedPin: "2",
  pins: [
    { pinId: "GPIO2", cppToken: "2", label: "GPIO2 (LED)", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO4", cppToken: "4", label: "GPIO4", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO5", cppToken: "5", label: "GPIO5", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "GPIO12", cppToken: "12", label: "GPIO12", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO13", cppToken: "13", label: "GPIO13", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO14", cppToken: "14", label: "GPIO14", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO15", cppToken: "15", label: "GPIO15", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO16", cppToken: "16", label: "GPIO16", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "GPIO17", cppToken: "17", label: "GPIO17", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "GPIO18", cppToken: "18", label: "GPIO18", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "GPIO19", cppToken: "19", label: "GPIO19", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "GPIO21", cppToken: "21", label: "GPIO21 (SDA)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "GPIO22", cppToken: "22", label: "GPIO22 (SCL)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "GPIO23", cppToken: "23", label: "GPIO23", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "GPIO25", cppToken: "25", label: "GPIO25 (DAC1)", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO26", cppToken: "26", label: "GPIO26 (DAC2)", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO27", cppToken: "27", label: "GPIO27", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO32", cppToken: "32", label: "GPIO32 (ADC)", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO33", cppToken: "33", label: "GPIO33 (ADC)", supportsDigital: true, supportsPwm: true, supportsAnalog: true },
    { pinId: "GPIO34", cppToken: "34", label: "GPIO34 (Input)", supportsDigital: true, supportsPwm: false, supportsAnalog: true },
    { pinId: "GPIO35", cppToken: "35", label: "GPIO35 (Input)", supportsDigital: true, supportsPwm: false, supportsAnalog: true },
  ],
};

export const ARDUINO_NANO_PROFILE: BoardTargetProfile = {
  ...ARDUINO_UNO_PROFILE,
  boardType: "arduino_nano",
  displayName: "Arduino Nano (Rev3)",
  fqbn: "arduino:avr:nano",
};

export const ESP8266_NODEMCU_PROFILE: BoardTargetProfile = {
  boardType: "esp8266_nodemcu",
  displayName: "ESP8266 NodeMCU V3",
  fqbn: "esp8266:esp8266:nodemcuv2",
  logicVoltage: 3.3,
  adcMax: 1023,
  builtinLedPin: "D4",
  pins: [
    { pinId: "D0", cppToken: "D0", label: "D0 (GPIO16)", supportsDigital: true, supportsPwm: false, supportsAnalog: false },
    { pinId: "D1", cppToken: "D1", label: "D1 (GPIO5 / SCL)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D2", cppToken: "D2", label: "D2 (GPIO4 / SDA)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D3", cppToken: "D3", label: "D3 (GPIO0 / FLASH)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D4", cppToken: "D4", label: "D4 (GPIO2 / LED)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D5", cppToken: "D5", label: "D5 (GPIO14 / SCLK)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D6", cppToken: "D6", label: "D6 (GPIO12 / MISO)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D7", cppToken: "D7", label: "D7 (GPIO13 / MOSI)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "D8", cppToken: "D8", label: "D8 (GPIO15 / CS)", supportsDigital: true, supportsPwm: true, supportsAnalog: false },
    { pinId: "A0", cppToken: "A0", label: "A0 (ADC0)", supportsDigital: false, supportsPwm: false, supportsAnalog: true },
  ],
};

const PROFILE_MAP = new Map<string, BoardTargetProfile>([
  [ARDUINO_UNO_PROFILE.boardType, ARDUINO_UNO_PROFILE],
  [ARDUINO_NANO_PROFILE.boardType, ARDUINO_NANO_PROFILE],
  [ESP32_DEVKIT_PROFILE.boardType, ESP32_DEVKIT_PROFILE],
  [ESP8266_NODEMCU_PROFILE.boardType, ESP8266_NODEMCU_PROFILE],
]);

export function getBoardProfile(boardType: string | undefined): BoardTargetProfile {
  if (!boardType) return ARDUINO_UNO_PROFILE;
  return PROFILE_MAP.get(boardType) ?? ARDUINO_UNO_PROFILE;
}

export function isControllableBoardType(type: string): boolean {
  return PROFILE_MAP.has(type);
}
