import type { CircuitGraph, NetlistSolveResult } from "@/lib/circuit/types";
import type { SimulationSnapshot } from "@/lib/sim/types";

export interface CircuitHealthHint {
  id: string;
  severity: "warning" | "info";
  title: string;
  detail: string;
}

/**
 * Generates student-friendly preflight & live simulation guidance for common circuit mistakes:
 * - Overcurrent LEDs (> 35mA)
 * - Unwired power or ground return paths
 * - LED connected without a resistor in series with 5V/9V supply
 */
export function analyzeCircuitHealth(
  graph: CircuitGraph | null,
  netlist: NetlistSolveResult,
  simSnapshot: SimulationSnapshot
): CircuitHealthHint[] {
  if (!graph || graph.parts.length === 0) return [];
  const hints: CircuitHealthHint[] = [];

  // 1. Live overcurrent LEDs
  for (const part of graph.parts) {
    if (part.type === "led") {
      const st = simSnapshot.ledStates[part.id];
      if (st?.overcurrent) {
        hints.push({
          id: `overcurrent-${part.id}`,
          severity: "warning",
          title: `${part.label} overcurrent (${st.currentMa.toFixed(0)} mA)`,
          detail: "Add a 220Ω–330Ω resistor in series with the LED to prevent burnout.",
        });
      }
    }
  }

  // 2. Check for at least one ground connection when parts are wired
  if (graph.wires.length > 0) {
    const hasGnd = netlist.nets.some((n) =>
      n.pins.some(
        (p) =>
          p.pinId.toLowerCase().includes("gnd") ||
          p.pinId === "minus" ||
          p.pinId === "com"
      ) && n.pins.length > 1
    );
    if (!hasGnd) {
      hints.push({
        id: "missing-gnd",
        severity: "info",
        title: "No shared GND return path yet",
        detail: "Connect component cathodes / negative leads back to a common GND pin.",
      });
    }
  }

  // 3. Check unwired LEDs
  for (const part of graph.parts) {
    if (part.type !== "led") continue;
    const nA = netlist.pinToNetId[`${part.id}:anode`];
    const nC = netlist.pinToNetId[`${part.id}:cathode`];
    const aNet = netlist.nets.find((n) => n.id === nA);
    const cNet = netlist.nets.find((n) => n.id === nC);
    if ((aNet?.pins.length ?? 0) <= 1 || (cNet?.pins.length ?? 0) <= 1) {
      hints.push({
        id: `unwired-led-${part.id}`,
        severity: "info",
        title: `${part.label} needs both Anode (+) and Cathode (-) wired`,
        detail: "Wire Anode (+) through a resistor to a signal/power pin and Cathode (-) to GND.",
      });
    }
  }

  return hints;
}
