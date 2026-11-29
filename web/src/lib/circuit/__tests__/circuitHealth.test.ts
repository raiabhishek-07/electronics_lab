import { describe, expect, it } from "vitest";
import { EMPTY_SIM_SNAPSHOT } from "@/lib/sim/types";
import { analyzeCircuitHealth } from "../circuitHealth";
import { solveCircuitNets } from "../netlist";
import type { CircuitGraph } from "../types";

describe("analyzeCircuitHealth", () => {
  it("warns when an LED experiences overcurrent and suggests a series resistor", () => {
    const graph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "Overcurrent Test",
      notes: "",
      nextId: 5,
      parts: [
        { id: 1, type: "battery", label: "VCC1", views: { breadboard: { at: [0, 0] } }, props: { voltage: "9V" } },
        { id: 2, type: "led", label: "LED1", views: { breadboard: { at: [200, 0] } }, props: { color: "Red" } },
      ],
      wires: [
        { id: 3, view: "breadboard", from: { part: 1, pin: "plus" }, to: { part: 2, pin: "anode" }, points: [[100, 0], [300, 0]] },
        { id: 4, view: "breadboard", from: { part: 2, pin: "cathode" }, to: { part: 1, pin: "minus" }, points: [[200, 0], [0, 0]] },
      ],
      library: {},
      sourceFiles: [],
      legacyMeta: {},
    };
    const netlist = solveCircuitNets(graph);
    const snap = {
      ...EMPTY_SIM_SNAPSHOT,
      running: true,
      ledStates: { 2: { brightness: 1.3, currentMa: 890, overcurrent: true } },
    };

    const hints = analyzeCircuitHealth(graph, netlist, snap);
    expect(hints.some((h) => h.severity === "warning" && h.title.includes("LED1 overcurrent"))).toBe(true);
  });

  it("notices missing GND return path when wires exist without a ground pin", () => {
    const graph: CircuitGraph = {
      format: "seko-circuit-graph",
      version: 1,
      title: "Missing GND",
      notes: "",
      nextId: 4,
      parts: [
        { id: 1, type: "resistor", label: "R1", views: { breadboard: { at: [0, 0] } }, props: { resistance: "220Ω" } },
        { id: 2, type: "led", label: "LED1", views: { breadboard: { at: [500, 0] } }, props: { color: "Red" } },
      ],
      wires: [
        { id: 3, view: "breadboard", from: { part: 1, pin: "pin1" }, to: { part: 2, pin: "anode" }, points: [[400, 0], [600, 0]] },
      ],
      library: {},
      sourceFiles: [],
      legacyMeta: {},
    };
    const netlist = solveCircuitNets(graph);
    const hints = analyzeCircuitHealth(graph, netlist, EMPTY_SIM_SNAPSHOT);
    expect(hints.some((h) => h.id === "missing-gnd")).toBe(true);
  });
});
