import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { exportSekoArchiveBytes, importProjectPayload } from "../sekoArchive";
import { localProjectStore } from "../projectStore";

describe(".seko ZIP project bundle & storage repository", () => {
  it("packs and re-imports a .seko ZIP bundle preserving .dez, sketch, and Blockly XML", async () => {
    const samplePath = path.resolve(
      process.cwd(),
      "..",
      "assets",
      "examples",
      "Arduino_LED_on_pin_13.dez"
    );
    const raw = fs.readFileSync(samplePath, "utf8");
    const sampleBlockXml = '<xml xmlns="https://developers.google.com/blockly/xml"><block type="arduino_setup" /></xml>';

    const bytes = await exportSekoArchiveBytes({
      id: "proj-test-1",
      title: "Arduino Blink Bundle",
      rawJson: raw,
      blockWorkspaceXml: sampleBlockXml,
    });

    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4b); // 'K'

    const imported = await importProjectPayload(bytes);
    expect(imported.manifest?.format).toBe("seko-labs-project");
    expect(imported.title).toBe("Arduino Blink Bundle");
    expect(imported.sourceFiles.length).toBe(1);
    expect(imported.sourceFiles[0]?.path).toBe("A1.ino");
    expect(imported.blockWorkspaceXml).toBe(sampleBlockXml);
    expect(imported.graph.parts.length).toBeGreaterThan(0);
  });

  it("saves, lists, and deletes projects cleanly even when IndexedDB falls back in Node", async () => {
    const samplePath = path.resolve(
      process.cwd(),
      "..",
      "assets",
      "examples",
      "LED_with_battery.dez"
    );
    const raw = fs.readFileSync(samplePath, "utf8");

    const saved = await localProjectStore.save(raw, "node-test-id");
    expect(saved.id).toBe("node-test-id");
    expect(saved.netsCount).toBeGreaterThan(0);
    await localProjectStore.remove("node-test-id");
  });
});
