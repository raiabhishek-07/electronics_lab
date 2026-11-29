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
        <h2 className="text-xl font-bold">1. Three Linked Views</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Every component has independent placement in <b>Breadboard</b>, <b>Schematic</b>, and <b>PCB</b> views.
          Connections made in any view count everywhere—unwired connections in the other views show up as dashed{" "}
          <b>ratsnest</b> lines that you can click to route.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">2. Live Simulation &amp; Arduino Sketches</h2>
        <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
          Press <b>Simulate</b> to run the 1 ms transient Modified Nodal Analysis solver. Resistors, capacitors,
          LEDs, 555 timers, 74HC/CD4000 logic, op-amps, comparators, regulators, and multimeters simulate in real time.
          Microcontroller boards (Arduino, ESP32, Pico, STM32) execute embedded Arduino C/C++ sketches line-by-line via
          the built-in bytecode VM.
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
