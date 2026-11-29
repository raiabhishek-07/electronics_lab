import { describe, expect, it } from "vitest";
import { getComponentManifest, STARTER_COMPONENTS } from "../registry";
import { getResistorColorBands, parseResistanceOhms } from "../resistorBands";
import { manifestToDezPartDef } from "../types";

describe("Universal Component Registry & EIA Resistor Color Bands", () => {
  it("exposes valid starter manifests with pins, simulation metadata, and licenses", () => {
    expect(STARTER_COMPONENTS.length).toBeGreaterThanOrEqual(11);
    for (const comp of STARTER_COMPONENTS) {
      expect(comp.id).toBeTruthy();
      expect(comp.pins.length).toBeGreaterThan(0);
      expect(comp.license.license).toBe("MIT");
      const dezDef = manifestToDezPartDef(comp);
      expect(dezDef.type).toBe(comp.id);
      expect(dezDef.pins?.length).toBe(comp.pins.length);
    }
  });

  it("models Half+ Breadboard with 400 pins and 5-hole strip + power rail buses", () => {
    const bb = getComponentManifest("breadboard");
    expect(bb).toBeDefined();
    expect(bb?.pins.length).toBe(400);
    expect(bb?.buses?.length).toBe(64); // 30 top strips + 30 bottom strips + 4 power rails
  });

  it("parses resistance labels and generates exact 4-band EIA colors", () => {
    expect(parseResistanceOhms("220Ω")).toBe(220);
    expect(parseResistanceOhms("4.7kΩ")).toBe(4700);
    expect(parseResistanceOhms("1MΩ")).toBe(1_000_000);

    // 220Ω => Red (2), Red (2), Brown (x10), Gold (±5%)
    expect(getResistorColorBands("220Ω", "±5%")).toEqual([
      "#dc2626",
      "#dc2626",
      "#78350f",
      "#d4af37",
    ]);

    // 10kΩ => Brown (1), Black (0), Orange (x1k), Gold (±5%)
    expect(getResistorColorBands("10kΩ", "±5%")).toEqual([
      "#78350f",
      "#1f2937",
      "#ea580c",
      "#d4af37",
    ]);
  });
});
