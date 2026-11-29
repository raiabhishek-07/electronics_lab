import { describe, expect, it } from "vitest";
import { compileArduinoToHex } from "../avrCompiler";
import { parseIntelHex } from "../intelHex";

describe("Pure-Browser ATmega328P AVR Compiler (No CLI Required)", () => {
  it("compiles Arduino Blink + Serial sketch into valid ATmega328P Intel HEX with exact D13 opcodes", () => {
    const blink = `
void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
  Serial.println("Blink started");
}
void loop() {
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
}
`;
    const { hex } = compileArduinoToHex(blink);
    const parsed = parseIntelHex(hex, 128, 32256);
    expect(parsed.totalBytes).toBeGreaterThan(100);

    // Collect 16-bit AVR instruction words from page 0..N
    const words: number[] = [];
    for (const p of parsed.pages) {
      for (let i = 0; i < p.data.length; i += 2) {
        words.push((p.data[i + 1]! << 8) | p.data[i]!);
      }
    }

    // Reset vector JMP (0x940C)
    expect(words[0]).toBe(0x940c);
    // SBI DDRB (0x04), bit 5 (D13) => 0x9A25
    expect(words).toContain(0x9a25);
    // SBI PORTB (0x05), bit 5 (HIGH) => 0x9A2D
    expect(words).toContain(0x9a2d);
    // CBI PORTB (0x05), bit 5 (LOW) => 0x982D
    expect(words).toContain(0x982d);
  });

  it("compiles INPUT_PULLUP + digitalRead + if/else + for loop without arduino-cli", () => {
    const code = `
void setup() {
  pinMode(13, OUTPUT);
  pinMode(2, INPUT_PULLUP);
}
void loop() {
  if (digitalRead(2) == LOW) {
    for (int i = 0; i < 3; i++) {
      digitalWrite(13, HIGH);
      delay(100);
      digitalWrite(13, LOW);
      delay(100);
    }
  } else {
    digitalWrite(13, LOW);
  }
}
`;
    const { hex } = compileArduinoToHex(code);
    const parsed = parseIntelHex(hex);
    expect(parsed.totalBytes).toBeGreaterThan(80);
  });

  it("compiles analogRead(A0) + map() + analogWrite(9, ...) PWM sketch without arduino-cli", () => {
    const code = `
int sensorVal = 0;
void setup() {
  pinMode(9, OUTPUT);
  Serial.begin(115200);
}
void loop() {
  sensorVal = analogRead(A0);
  analogWrite(9, map(sensorVal, 0, 1023, 0, 255));
  Serial.println(sensorVal);
  delay(50);
}
`;
    const { hex } = compileArduinoToHex(code);
    const parsed = parseIntelHex(hex);
    expect(parsed.totalBytes).toBeGreaterThan(100);
  });
});
