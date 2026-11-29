import type { Metadata } from "next";
import Link from "next/link";
import { SITE_CONFIG } from "@/config/site";

export const metadata: Metadata = {
  title: "Documentation",
  description: `${SITE_CONFIG.productName} architecture, simulation, .dez format, and WASM build guide.`,
};

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-10">
      <header className="space-y-2 border-b pb-6" style={{ borderColor: "var(--border)" }}>
        <h1 className="text-3xl font-extrabold tracking-tight">
          {SITE_CONFIG.companyName} Documentation
        </h1>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Platform guide for circuit design, simulation, Arduino sketches, `.dez` projects, and production WASM builds.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">1. Two Linked Views</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Every component is synchronized across <b>Breadboard</b> and <b>Schematic</b> views.
          Wiring created in either view automatically updates the unified electrical netlist and live simulation.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">2. Live Simulation, Lab Dock &amp; Blockly/Monaco IDE</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Press <b>Simulate</b> to run the transient Modified Nodal Analysis (MNA) solver alongside the{" "}
          <b>Blockly + Monaco C++ IDE</b>. Inspect live waveforms and telemetry in the bottom <b>Lab Dock</b>{" "}
          (<b>Serial Monitor &amp; Plotter</b>, <b>2-Ch Oscilloscope</b>, <b>4-Ch Logic Analyzer</b>,{" "}
          <b>Multi-Mode DMM</b>, and <b>Bench DC PSU</b>).
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">3. 100% Browser-to-Hardware USB Upload</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Click <b>Upload / USB</b> in Chrome or Edge to compile Arduino Uno sketches directly in browser memory to
          ATmega328P Intel <code>.hex</code> and flash over WebSerial STK500v1 (<code>115200</code> /{" "}
          <code>57600</code> baud), or flash precompiled <code>.hex</code> (Uno) and <code>.bin</code> (ESP32) files
          with zero local CLI tools.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">3. Self-Contained .dez Format</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Every project is a UTF-8 JSON file (<code>.dez</code>) storing coordinates in mils (1/1000 inch) plus an
          embedded <code>library</code> array of every part definition it uses. You can inspect, validate, and export
          Bills of Materials directly in the{" "}
          <Link href="/projects" className="font-semibold underline" style={{ color: "var(--accent)" }}>
            Workspace
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">4. Building the Local WebAssembly Binary</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          To compile and bundle the C++ simulation engine into <code>web/public/wasm/app/</code> for self-hosted
          production deployments, activate Emscripten (<code>emsdk</code>) and run:
        </p>
        <pre
          className="overflow-x-auto rounded-xl p-4 font-mono text-xs"
          style={{ backgroundColor: "#0f1729", color: "#e4ecff" }}
        >
          {`# Windows (PowerShell)\n.\\engine\\scripts\\build-wasm.ps1\n\n# macOS / Linux\n./engine/scripts/build-wasm.sh`}
        </pre>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">5. Modular Upgrade Architecture</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Engine calls are isolated behind <code>CircuitEngineAdapter</code> (<code>web/src/lib/engine/types.ts</code>),
          storage behind <code>ProjectRepository</code> (<code>web/src/lib/storage/projectStore.ts</code>), and branding
          inside <code>SITE_CONFIG</code> (<code>web/src/config/site.ts</code>). You can upgrade the engine to a WASM
          Web Worker or swap IndexedDB for cloud persistence without rewriting pages.
        </p>
      </section>
    </div>
  );
}
