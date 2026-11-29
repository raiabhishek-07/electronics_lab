import fs from "node:fs";
import path from "node:path";
import * as Blockly from "blockly/core";
import { describe, expect, it } from "vitest";
import { dezToCircuitGraph } from "@/lib/circuit/dezConverter";
import { solveCircuitNets } from "@/lib/circuit/netlist";
import { parseDezDocument } from "@/lib/dez/validator";
import { ensureArduinoBlocksRegistered } from "../blockly/blocks";
import { BLOCK_STARTER_TEMPLATES } from "../blockly/starterTemplates";
import { generateArduinoCppFromWorkspace } from "../blockly/cppGenerator";
import { getBoardPinHints, toBlocklyPinOptions } from "../circuitPinHints";
import { analyzeArduinoSketch } from "../diagnostics";

function compileStarterTemplate(id: "blink" | "button_led" | "pot_dimmer"): string {
  const template = BLOCK_STARTER_TEMPLATES.find((t) => t.id === id);
  if (!template) throw new Error(`Missing template ${id}`);

  ensureArduinoBlocksRegistered();
  const workspace = new Blockly.Workspace();
  try {
    Blockly.serialization.workspaces.load(template.stateJson, workspace);
    return generateArduinoCppFromWorkspace(workspace);
  } finally {
    workspace.dispose();
  }
}

describe("Blockly + Monaco IDE Core (Sprint 3A)", () => {
  it("generates valid Arduino C++ from all 3 Blockly starter templates", () => {
    const blinkCpp = compileStarterTemplate("blink");
    expect(blinkCpp).toContain("void setup()");
    expect(blinkCpp).toContain("void loop()");
    expect(blinkCpp).toContain("pinMode(13, OUTPUT);");
    expect(blinkCpp).toContain("Serial.begin(9600);");
    expect(blinkCpp).toContain("digitalWrite(13, HIGH);");
    expect(blinkCpp).toContain("delay(1000);");
    expect(analyzeArduinoSketch(blinkCpp, "arduino_uno").filter((d) => d.severity === "error")).toHaveLength(0);

    const buttonCpp = compileStarterTemplate("button_led");
    expect(buttonCpp).toContain("pinMode(2, INPUT_PULLUP);");
    expect(buttonCpp).toContain("digitalRead(2) == 0");
    expect(buttonCpp).toContain("else");
    expect(analyzeArduinoSketch(buttonCpp, "arduino_uno").filter((d) => d.severity === "error")).toHaveLength(0);

    const potCpp = compileStarterTemplate("pot_dimmer");
    expect(potCpp).toContain("pinMode(9, OUTPUT);");
    expect(potCpp).toContain("analogRead(A0)");
    expect(potCpp).toContain("analogWrite(9, map(analogRead(A0), 0, 1023, 0, 255));");
    expect(analyzeArduinoSketch(potCpp, "arduino_uno").filter((d) => d.severity === "error")).toHaveLength(0);
  });

  it("extracts live circuit pin hints from Arduino_LED_on_pin_13.dez for Blockly dropdowns", () => {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), "..", "assets", "examples", "Arduino_LED_on_pin_13.dez"),
      "utf8"
    );
    const parsed = parseDezDocument(raw);
    if (!parsed.ok) throw new Error(parsed.error);
    const graph = dezToCircuitGraph(parsed.data);
    const netlist = solveCircuitNets(graph);

    const hints = getBoardPinHints(graph, netlist, 1, "arduino_uno");
    const pin13 = hints.find((h) => h.pinId === "D13");
    expect(pin13).toBeDefined();
    expect(pin13?.connectedDevices.length).toBeGreaterThan(0);
    expect(pin13?.displayLabel).toContain("→");

    const options = toBlocklyPinOptions(hints, "digital");
    expect(options[0]?.[1]).toBe("13");
  });

  it("detects missing entrypoints, unbalanced braces, and non-PWM Uno warnings in preflight diagnostics", () => {
    const missingDiags = analyzeArduinoSketch("int x = 1;", "arduino_uno");
    expect(missingDiags.some((d) => d.severity === "error" && d.message.includes("setup()"))).toBe(true);
    expect(missingDiags.some((d) => d.severity === "error" && d.message.includes("loop()"))).toBe(true);

    const braceDiags = analyzeArduinoSketch("void setup() {\nvoid loop() {}", "arduino_uno");
    expect(braceDiags.some((d) => d.severity === "error" && d.message.includes("brace"))).toBe(true);

    const pwmDiags = analyzeArduinoSketch(
      "void setup() {}\nvoid loop() {\n  analogWrite(4, 128);\n}",
      "arduino_uno"
    );
    expect(pwmDiags.some((d) => d.severity === "warning" && d.message.includes("PWM"))).toBe(true);
  });
});
