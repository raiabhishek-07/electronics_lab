import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Cpu, FileCode2, Layers, Play, Share2, Wrench } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import { EXAMPLE_DESIGNS } from "@/lib/dez/examples";

const PLATFORM_HIGHLIGHTS = [
  {
    icon: Layers,
    title: "Breadboard → Schematic → PCB",
    desc: "All three hardware views stay synchronized. Connections in any view appear as ratsnest lines in the others until routed.",
  },
  {
    icon: Play,
    title: "Real-Time Transient Simulation",
    desc: "1 ms Modified Nodal Analysis solver illuminates LEDs, clocks 74HC/CD4000 logic, runs 555 timers, and flags overloads.",
  },
  {
    icon: FileCode2,
    title: "Arduino & ESP32 Sketch VM",
    desc: "Execute Arduino C/C++ sketches line by line inside the simulator with Serial Monitor and SSD1306 OLED output.",
  },
  {
    icon: Wrench,
    title: "Autorouter, DRC & Gerbers",
    desc: "Two-layer grid A* PCB autorouting with vias, design rules check, and fab-ready RS-274X Gerber + Excellon export.",
  },
  {
    icon: Cpu,
    title: "790+ Library Entries & Custom Parts",
    desc: "Arduino, ESP32, Raspberry Pi, logic gates, op-amps, sensors, displays, plus custom .dezpart JSON definitions.",
  },
  {
    icon: Share2,
    title: "Offline .dez Files & #d= Share Links",
    desc: "Every design is a portable UTF-8 JSON file with embedded parts—persist offline in Workspace or share via URL.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-16 px-4 py-12">
      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <span
            className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold"
            style={{
              borderColor: "var(--border)",
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent)",
            }}
          >
            {SITE_CONFIG.companyName} · Browser Hardware Platform
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
            {SITE_CONFIG.companyName} Circuit Studio
          </h1>
          <p className="text-base leading-relaxed" style={{ color: "var(--text-muted)" }}>
            Design breadboard prototypes, linked schematics, and two-layer PCBs with live circuit
            simulation and Arduino code execution — running directly in your browser.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/editor"
              className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: "var(--accent)" }}
            >
              Launch Circuit Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/projects"
              className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition-colors"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              Open Workspace
            </Link>
            <Link
              href="/docs"
              className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition-colors"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              Documentation
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div
            className="overflow-hidden rounded-2xl border shadow-lg"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <Image
              src="/assets/img/breadboard.webp"
              alt="Seko Labs Circuit Studio simulating a 555 LED blinker on a virtual breadboard"
              width={1600}
              height={1000}
              priority
              className="h-auto w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">End-to-End Hardware Workflow</h2>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            Engineered by {SITE_CONFIG.companyName} on a WebAssembly C++17 simulation core and modular Next.js workspace.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border p-5"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
              >
                <div
                  className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Views Showcase */}
      <section className="space-y-6">
        <h2 className="text-2xl font-bold tracking-tight">Linked Schematic &amp; PCB Views</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <figure
            className="overflow-hidden rounded-2xl border"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <Image
              src="/assets/img/schematic.webp"
              alt="Schematic view with ratsnest lines"
              width={1600}
              height={1000}
              className="h-auto w-full"
            />
            <figcaption className="px-4 py-3 text-xs" style={{ color: "var(--text-muted)" }}>
              Schematic view with automatic ratsnest lines synced from your breadboard wiring
            </figcaption>
          </figure>
          <figure
            className="overflow-hidden rounded-2xl border"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
          >
            <Image
              src="/assets/img/pcb.webp"
              alt="Autorouted two-layer PCB"
              width={1600}
              height={1000}
              className="h-auto w-full"
            />
            <figcaption className="px-4 py-3 text-xs" style={{ color: "var(--text-muted)" }}>
              Autorouted two-layer PCB with IPC-7351 pads, vias, DRC, and Gerber export
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Starter Circuits */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Launch a Reference Circuit</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
              Open any built-in `.dez` design immediately in {SITE_CONFIG.companyName} Circuit Studio.
            </p>
          </div>
          <Link href="/projects" className="text-sm font-semibold hover:underline" style={{ color: "var(--accent)" }}>
            Manage in Workspace →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EXAMPLE_DESIGNS.slice(0, 4).map((ex) => (
            <Link
              key={ex.index}
              href={`/editor?example=${ex.index}`}
              className="group rounded-2xl border p-4 transition-colors"
              style={{ borderColor: "var(--border)", backgroundColor: "var(--surface)" }}
            >
              <h3 className="font-semibold group-hover:underline">{ex.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                {ex.summary}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
