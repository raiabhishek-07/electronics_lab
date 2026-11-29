import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EXAMPLE_DESIGNS } from "@/lib/dez/examples";
import { parseDezDocument } from "@/lib/dez/validator";
import { circuitGraphToDez, dezToCircuitGraph } from "../dezConverter";
import { solveCircuitNets } from "../netlist";
import { UnionFind } from "../unionFind";

function loadExampleDoc(fileName: string) {
  const samplePath = path.resolve(process.cwd(), "..", "assets", "examples", fileName);
  const raw = fs.readFileSync(samplePath, "utf8");
  const parsed = parseDezDocument(raw);
  if (!parsed.ok) {
    throw new Error(`Failed to parse ${fileName}: ${parsed.error}`);
  }
  return parsed.data;
}

describe("Union-Find & CircuitGraph netlist solver", () => {
  it("merges connected sets deterministically using lowest root index", () => {
    const uf = new UnionFind(6);
    uf.unite(4, 2);
    uf.unite(2, 5);
    expect(uf.find(4)).toBe(2);
    expect(uf.find(5)).toBe(2);
    expect(uf.find(1)).toBe(1);
  });

  it("solves breadboard buses and pin-to-pin contact for LED_with_battery.dez", () => {
    const doc = loadExampleDoc("LED_with_battery.dez");
    const result = solveCircuitNets(doc);

    // Battery+ (id 4, plus) -> resistor (id 2, pin0) via bp5..bp22 + a6..e6 breadboard strip
    const batPlusNet = result.pinToNetId["4:plus"];
    const rPin0Net = result.pinToNetId["2:pin0"];
    const rPin1Net = result.pinToNetId["2:pin1"];
    const ledAnodeNet = result.pinToNetId["3:anode"];
    const ledCathodeNet = result.pinToNetId["3:cathode"];
    const batMinusNet = result.pinToNetId["4:minus"];

    expect(batPlusNet).toBeDefined();
    expect(batPlusNet).toBe(rPin0Net);
    expect(rPin1Net).toBeDefined();
    expect(rPin1Net).toBe(ledAnodeNet);
    expect(rPin1Net).not.toBe(batPlusNet);
    expect(ledCathodeNet).toBeDefined();
    expect(ledCathodeNet).toBe(batMinusNet);
    expect(batMinusNet).not.toBe(batPlusNet);
  });

  it("connects Arduino D13 -> R1 -> LED1 -> GND and extracts Arduino sketch source", () => {
    const doc = loadExampleDoc("Arduino_LED_on_pin_13.dez");
    const graph = dezToCircuitGraph(doc);
    const result = solveCircuitNets(graph);

    expect(graph.sourceFiles).toHaveLength(1);
    expect(graph.sourceFiles[0]?.path).toBe("A1.ino");
    expect(graph.sourceFiles[0]?.content).toContain("digitalWrite(LED_PIN, HIGH)");

    // Arduino D13 (id 1) reaches Resistor pin0 (id 3)
    expect(result.pinToNetId["1:D13"]).toBe(result.pinToNetId["3:pin0"]);
    // Resistor pin1 connects to LED anode (id 4)
    expect(result.pinToNetId["3:pin1"]).toBe(result.pinToNetId["4:anode"]);
    // LED cathode reaches Arduino GND
    expect(result.pinToNetId["4:cathode"]).toBe(result.pinToNetId["1:GND"]);

    const gndNet = result.nets.find((n) => n.id === result.pinToNetId["1:GND"]);
    expect(gndNet?.name).toBe("GND");
  });

  it("solves nets and round-trips all 7 repository examples cleanly", () => {
    for (const ex of EXAMPLE_DESIGNS) {
      const doc = loadExampleDoc(ex.fileName);
      const graph = dezToCircuitGraph(doc);
      const result = solveCircuitNets(graph);
      expect(result.nets.length).toBeGreaterThan(0);

      const roundTripped = circuitGraphToDez(graph);
      expect(roundTripped.parts).toHaveLength(doc.parts.length);
      expect(roundTripped.wires).toHaveLength(doc.wires.length);
      expect(roundTripped.title).toBe(doc.title);
    }
  });
});
