import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildWasmHash, decodeSharePayload, encodeSharePayload } from "../codec";
import { EXAMPLE_DESIGNS } from "../examples";
import { parseDezDocument, parseDezPartFile, summarizeDezDocument } from "../validator";

describe(".dez format validation & codec", () => {
  it("parses and summarizes all 7 repository examples cleanly", () => {
    const examplesDir = path.resolve(process.cwd(), "..", "assets", "examples");
    for (const ex of EXAMPLE_DESIGNS) {
      const raw = fs.readFileSync(path.join(examplesDir, ex.fileName), "utf8");
      const parsed = parseDezDocument(raw);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) continue;
      expect(parsed.data.parts.length).toBeGreaterThan(0);
      const summary = summarizeDezDocument(parsed.data);
      expect(summary.partsCount).toBe(parsed.data.parts.length);
      expect(summary.bom.length).toBeGreaterThan(0);
    }
  });

  it("round-trips a real .dez project through raw DEFLATE + base64url", async () => {
    const samplePath = path.resolve(process.cwd(), "..", "assets", "examples", "555_LED_blinker.dez");
    const raw = fs.readFileSync(samplePath, "utf8");
    const compact = JSON.stringify(JSON.parse(raw));
    const encoded = await encodeSharePayload(compact);
    expect(encoded).not.toContain("+");
    expect(encoded).not.toContain("/");
    expect(encoded).not.toContain("=");
    const decoded = await decodeSharePayload(encoded);
    expect(decoded).toBe(compact);
  });

  it("rejects malformed JSON and invalid .dez format headers with descriptive errors", () => {
    const badJson = parseDezDocument("{broken");
    expect(badJson.ok).toBe(false);

    const wrongFormat = parseDezDocument(JSON.stringify({ format: "other", version: 1, parts: [], wires: [] }));
    expect(wrongFormat.ok).toBe(false);
    if (!wrongFormat.ok) {
      expect(wrongFormat.error).toContain("format");
    }
  });

  it("validates .dezpart definitions", () => {
    const validPart = JSON.stringify({
      format: "designElectronics-part",
      version: 1,
      part: { type: "custom_sensor", title: "Custom Sensor", category: "Custom" },
    });
    const ok = parseDezPartFile(validPart);
    expect(ok.ok).toBe(true);

    const bad = parseDezPartFile(JSON.stringify({ format: "wrong", version: 1 }));
    expect(bad.ok).toBe(false);
  });

  it("builds hash URLs matching docs/app/loader.js", () => {
    expect(buildWasmHash({ example: 4, view: "schematic", sim: true })).toBe(
      "#example=4&view=schematic&sim=1"
    );
    expect(buildWasmHash({ encodedData: "abc123", view: "pcb" })).toBe("#d=abc123&view=pcb");
  });
});
