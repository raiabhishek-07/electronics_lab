import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseDezDocument } from "@/lib/dez/validator";
import { createStudioStore } from "../useStudioStore";

describe("Zustand Studio Store", () => {
  it("loads a .dez project, resolves pin hover net highlights, and edits source code cleanly", () => {
    const samplePath = path.resolve(
      process.cwd(),
      "..",
      "assets",
      "examples",
      "Arduino_LED_on_pin_13.dez"
    );
    const raw = fs.readFileSync(samplePath, "utf8");
    const parsed = parseDezDocument(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const store = createStudioStore();
    store.getState().loadDezDocument(parsed.data, "proj-1");

    const state = store.getState();
    expect(state.activeProjectId).toBe("proj-1");
    expect(state.graph?.title).toBe("Arduino LED on pin 13");
    expect(state.netlist.nets.length).toBeGreaterThan(0);
    expect(state.activeSourceFileId).toBe("src-1");

    // Hovering Arduino pin D13 should highlight the D13-resistor net
    store.getState().hoverPin({ partId: 1, pinId: "D13" });
    const d13NetId = store.getState().highlightedNetId;
    expect(d13NetId).toBeTruthy();
    expect(d13NetId).toBe(store.getState().netlist.pinToNetId["3:pin0"]);

    // Updating sketch source marks studio dirty without breaking graph
    store.getState().updateSourceFileContent("src-1", "// updated sketch\nvoid setup() {}\nvoid loop() {}");
    expect(store.getState().dirty).toBe(true);
    expect(store.getState().graph?.sourceFiles[0]?.content).toContain("// updated sketch");
  });

  it("supports interactive addPart, addWire, movePart, rotatePart, deletePart, and undo/redo", () => {
    const store = createStudioStore();
    store.getState().newBlankDesign();

    expect(store.getState().graph?.parts).toHaveLength(1); // BB1

    const unoId = store.getState().addPart("arduino_uno", [0, 0]);
    const resId = store.getState().addPart("resistor", [1000, 500], { resistance: "470Ω" });
    expect(unoId).not.toBeNull();
    expect(resId).not.toBeNull();
    if (!unoId || !resId) return;

    expect(store.getState().graph?.parts).toHaveLength(3);
    expect(store.getState().graph?.sourceFiles).toHaveLength(1);

    const wireId = store.getState().addWire({
      view: "breadboard",
      points: [
        [1240, 100],
        [1000, 500],
      ],
      from: { part: unoId, pin: "D13" },
      to: { part: resId, pin: "pin0" },
    });
    expect(wireId).not.toBeNull();

    // D13 and resistor pin0 should now share the exact same solved net
    const netD13 = store.getState().netlist.pinToNetId[`${unoId}:D13`];
    const netPin0 = store.getState().netlist.pinToNetId[`${resId}:pin0`];
    expect(netD13).toBeDefined();
    expect(netD13).toBe(netPin0);

    // Rotate & update property
    store.getState().rotatePart(resId, "breadboard");
    store.getState().updatePartProp(resId, "resistance", "1kΩ");
    const updatedRes = store.getState().graph?.parts.find((p) => p.id === resId);
    expect(updatedRes?.views.breadboard?.rot).toBe(90);
    expect(updatedRes?.props?.resistance).toBe("1kΩ");

    // Undo reverts property update
    store.getState().undo();
    const revertedRes = store.getState().graph?.parts.find((p) => p.id === resId);
    expect(revertedRes?.props?.resistance).toBe("470Ω");

    // Redo restores 1kΩ
    store.getState().redo();
    expect(store.getState().graph?.parts.find((p) => p.id === resId)?.props?.resistance).toBe("1kΩ");

    // Deleting part cascades attached wires and source files
    store.getState().deletePart(unoId);
    expect(store.getState().graph?.wires).toHaveLength(0);
    expect(store.getState().graph?.sourceFiles).toHaveLength(0);
  });
});
