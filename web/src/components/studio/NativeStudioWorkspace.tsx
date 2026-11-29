"use client";

import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Code2,
  FilePlus2,
  Info,
  Maximize,
  MousePointer2,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Redo2,
  RotateCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Trash2,
  Undo2,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { KonvaBreadboardCanvas } from "@/components/studio/KonvaBreadboardCanvas";
import { LabBottomDock } from "@/components/studio/LabBottomDock";
import { SchematicSvgCanvas } from "@/components/studio/SchematicSvgCanvas";
import { analyzeCircuitHealth } from "@/lib/circuit/circuitHealth";
import {
  getComponentManifest,
  resolveEffectivePartDef,
  STARTER_COMPONENTS,
} from "@/lib/components/registry";
import type { ComponentManifest } from "@/lib/components/types";
import { parseDezDocument } from "@/lib/dez/validator";
import { useStudioStore } from "@/stores/useStudioStore";

const CodeIdePanel = dynamic(
  () => import("@/components/studio/ide/CodeIdePanel").then((m) => m.CodeIdePanel),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[420px] items-center justify-center rounded-xl border border-slate-200 bg-white text-xs text-slate-500">
        Loading Blockly &amp; Monaco IDE...
      </div>
    ),
  }
);

const WIRE_COLORS = [
  { label: "Green", value: "#28aa50" },
  { label: "Red", value: "#dc3232" },
  { label: "Black", value: "#282828" },
  { label: "Blue", value: "#2563eb" },
  { label: "Yellow", value: "#eab308" },
] as const;

const PALETTE_GROUPS: ReadonlyArray<{
  id: string;
  label: string;
  types: readonly string[];
}> = [
  {
    id: "essentials",
    label: "Essentials",
    types: ["breadboard", "resistor", "diode", "led", "pushbutton", "slide_switch", "potentiometer", "npn_transistor"],
  },
  {
    id: "mcus",
    label: "Microcontrollers",
    types: ["arduino_uno", "arduino_nano", "esp32_devkit", "esp8266_nodemcu"],
  },
  {
    id: "sensors",
    label: "Sensors & Actuators",
    types: [
      "rgb_led",
      "ir_led",
      "traffic_light",
      "seven_seg",
      "lcd_16x2",
      "buzzer",
      "relay_module",
      "ldr",
      "flame_sensor",
      "mic_module",
      "dht11",
      "pir_sensor",
      "vibration_sensor",
      "rfid_rc522",
      "touch_sensor",
      "joystick",
      "water_level",
      "soil_moisture",
      "rain_sensor",
      "servo",
      "dc_motor",
      "ultrasonic_hcsr04",
    ],
  },
  {
    id: "power_tools",
    label: "Passives, Power & Lab Tools",
    types: [
      "battery",
      "capacitor_electrolytic",
      "capacitor_ceramic",
      "inductor",
      "timer555",
      "bench_psu",
      "function_generator",
      "multimeter",
      "oscilloscope",
      "logic_analyzer",
    ],
  },
];

const SLIDER_SPECS: Record<
  string,
  { min: number; max: number; step: number; unit: string }
> = {
  "potentiometer:position": { min: 0, max: 100, step: 5, unit: "%" },
  "ldr:lux": { min: 10, max: 1000, step: 10, unit: "" },
  "bench_psu:voltage": { min: 0, max: 12, step: 0.5, unit: "V" },
  "ultrasonic_hcsr04:distanceCm": { min: 2, max: 400, step: 1, unit: "" },
  "mic_module:soundLevel": { min: 0, max: 100, step: 5, unit: "%" },
  "dht11:temperature": { min: 0, max: 50, step: 1, unit: "°C" },
  "dht11:humidity": { min: 20, max: 90, step: 5, unit: "%" },
  "joystick:xPos": { min: 0, max: 100, step: 5, unit: "%" },
  "joystick:yPos": { min: 0, max: 100, step: 5, unit: "%" },
  "water_level:level": { min: 0, max: 100, step: 5, unit: "%" },
  "soil_moisture:moisture": { min: 0, max: 100, step: 5, unit: "%" },
  "rain_sensor:rain": { min: 0, max: 100, step: 5, unit: "%" },
};

const QUICK_STARTERS = [
  { index: 1, title: "Arduino LED Blink", desc: "Uno + D13 LED + Serial output" },
  { index: 3, title: "Voltage Divider + DMM", desc: "9V battery + resistors + Multimeter" },
  { index: 4, title: "555 Timer Blinker", desc: "Astable NE555 + RC capacitor oscillation" },
] as const;

/**
 * Seko Labs full-bleed 2D Studio Workspace:
 * - Collapsible Categorized Parts Palette with SVG thumbnails
 * - Edge-to-edge Konva Breadboard / SVG Schematic Canvas with Floating Pill Toolbar
 * - Smart Contextual Inspector with live sliders & Circuit Health Hints
 * - Unified Bottom Lab Dock (Serial Monitor/Plotter, Scope, Logic Analyzer, DMM/PSU)
 */
export function NativeStudioWorkspace({ fullHeight = false }: { fullHeight?: boolean } = {}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [inspectorTab, setInspectorTab] = useState<"props" | "nets" | "code">("props");
  const [fitSignal, setFitSignal] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const workspaceLayout = useStudioStore((s) => s.workspaceLayout);
  const setWorkspaceLayout = useStudioStore((s) => s.setWorkspaceLayout);
  const graph = useStudioStore((s) => s.graph);
  const netlist = useStudioStore((s) => s.netlist);
  const activeView = useStudioStore((s) => s.activeView);
  const toolMode = useStudioStore((s) => s.toolMode);
  const wireColor = useStudioStore((s) => s.wireColor);
  const selectedPartId = useStudioStore((s) => s.selectedPartId);
  const selectedWireId = useStudioStore((s) => s.selectedWireId);
  const hoveredPin = useStudioStore((s) => s.hoveredPin);
  const highlightedNetId = useStudioStore((s) => s.highlightedNetId);
  const activeSourceFileId = useStudioStore((s) => s.activeSourceFileId);
  const simulationState = useStudioStore((s) => s.simulationState);
  const simSnapshot = useStudioStore((s) => s.simSnapshot);
  const canUndo = useStudioStore((s) => s.undoStack.length > 0);
  const canRedo = useStudioStore((s) => s.redoStack.length > 0);

  const setActiveView = useStudioStore((s) => s.setActiveView);
  const setToolMode = useStudioStore((s) => s.setToolMode);
  const setWireColor = useStudioStore((s) => s.setWireColor);
  const tickSimulation = useStudioStore((s) => s.tickSimulation);
  const addPart = useStudioStore((s) => s.addPart);
  const rotatePart = useStudioStore((s) => s.rotatePart);
  const updatePartProp = useStudioStore((s) => s.updatePartProp);
  const updatePartLabel = useStudioStore((s) => s.updatePartLabel);
  const deletePart = useStudioStore((s) => s.deletePart);
  const deleteWire = useStudioStore((s) => s.deleteWire);
  const neatWiring = useStudioStore((s) => s.neatWiring);
  const hoverPin = useStudioStore((s) => s.hoverPin);
  const highlightNet = useStudioStore((s) => s.highlightNet);
  const selectSourceFile = useStudioStore((s) => s.selectSourceFile);
  const updateSourceFileContent = useStudioStore((s) => s.updateSourceFileContent);
  const newBlankDesign = useStudioStore((s) => s.newBlankDesign);
  const loadDezDocument = useStudioStore((s) => s.loadDezDocument);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  useEffect(() => {
    if (simulationState !== "running") return;
    const timer = window.setInterval(() => {
      tickSimulation(30);
    }, 30);
    return () => window.clearInterval(timer);
  }, [simulationState, tickSimulation]);

  const componentById = useMemo(
    () => new Map<string, ComponentManifest>(STARTER_COMPONENTS.map((c) => [c.id, c])),
    []
  );

  const filteredComponents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    return STARTER_COMPONENTS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const selectedPart = useMemo(
    () => graph?.parts.find((p) => p.id === selectedPartId) ?? null,
    [graph, selectedPartId]
  );

  const selectedPartManifest = selectedPart ? getComponentManifest(selectedPart.type) : undefined;
  const selectedPartDef =
    selectedPart && graph ? resolveEffectivePartDef(selectedPart.type, graph.library) : undefined;

  const selectedWire = useMemo(
    () => graph?.wires.find((w) => w.id === selectedWireId) ?? null,
    [graph, selectedWireId]
  );

  const activeNets = useMemo(
    () =>
      netlist.nets.filter(
        (n) => n.pins.length > 0 && (n.wireIds.length > 0 || n.isNamed || n.pins.length > 1)
      ),
    [netlist]
  );

  const activeSourceFile = useMemo(
    () => graph?.sourceFiles.find((f) => f.id === activeSourceFileId) ?? graph?.sourceFiles[0] ?? null,
    [activeSourceFileId, graph]
  );

  const circuitHints = useMemo(
    () => analyzeCircuitHealth(graph, netlist, simSnapshot),
    [graph, netlist, simSnapshot]
  );

  const hoveredTelemetry = useMemo(() => {
    if (!hoveredPin) return null;
    const netId = netlist.pinToNetId[`${hoveredPin.partId}:${hoveredPin.pinId}`];
    const netName = netId ? netlist.nets.find((n) => n.id === netId)?.name : null;
    const volts = netId ? simSnapshot.netVoltages[netId] : undefined;
    return {
      pin: hoveredPin.pinId,
      netName,
      volts: simSnapshot.running && volts !== undefined ? `${volts.toFixed(2)} V` : null,
    };
  }, [hoveredPin, netlist, simSnapshot.netVoltages, simSnapshot.running]);

  function handleQuickPlace(typeId: string) {
    if (!graph) {
      newBlankDesign();
    }
    const existingBreadboard = graph?.parts.find((p) => p.type === "breadboard")?.views.breadboard?.at;
    const base = existingBreadboard ?? [200, 200];
    const offset = ((graph?.parts.length ?? 0) % 6) * 200;
    addPart(typeId, [base[0] + 400 + offset, base[1] + 500]);
  }

  async function handleLoadStarter(index: number) {
    const res = await fetch(`/api/examples/${index}`);
    if (!res.ok) return;
    const raw = await res.text();
    const parsed = parseDezDocument(raw);
    if (parsed.ok) {
      loadDezDocument(parsed.data, null);
    }
  }

  const renderPaletteButton = (item: ComponentManifest) => (
    <button
      key={item.id}
      type="button"
      onClick={() => handleQuickPlace(item.id)}
      className="flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors hover:border-sky-500/60 cursor-pointer"
      style={{
        backgroundColor: "var(--surface-muted)",
        borderColor: "var(--border)",
      }}
      title={item.description}
    >
      {item.assets.breadboardSvg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.assets.breadboardSvg}
          alt=""
          className="h-6 w-6 shrink-0 object-contain"
        />
      ) : (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-200/70 font-mono text-[9px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {item.labelPrefix}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[11px] font-semibold" style={{ color: "var(--text)" }}>
          {item.name}
        </div>
        <div className="truncate text-[9px] uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
          {item.pins.length} pins
        </div>
      </div>
      <Plus className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--accent)" }} />
    </button>
  );

  const canvasGridClass =
    workspaceLayout === "split"
      ? "grid gap-2.5 lg:grid-cols-[1.05fr_0.95fr]"
      : paletteOpen && inspectorOpen
        ? "grid gap-2.5 lg:grid-cols-[236px_1fr_270px]"
        : paletteOpen
          ? "grid gap-2.5 lg:grid-cols-[236px_1fr]"
          : inspectorOpen
            ? "grid gap-2.5 lg:grid-cols-[1fr_270px]"
            : "grid gap-2.5 lg:grid-cols-1";

  const panelHeightClass = fullHeight ? "h-full min-h-0" : "h-[calc(100vh-195px)] min-h-[540px]";

  return (
    <div className={fullHeight ? "flex h-full min-h-0 flex-col gap-2" : "space-y-2.5"}>
      {workspaceLayout === "ide" ? (
        <div className={panelHeightClass}>
          <CodeIdePanel />
        </div>
      ) : (
        <div className={`${canvasGridClass} ${fullHeight ? "min-h-0 flex-1" : ""}`}>
          {/* Left: Categorized Visual Component Palette */}
          {workspaceLayout === "circuit" && paletteOpen ? (
            <aside
              className={`flex ${panelHeightClass} flex-col overflow-hidden rounded-xl border`}
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div
                className="flex items-center justify-between border-b px-2.5 py-2"
                style={{ borderColor: "var(--border)" }}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Components
                </span>
                <button
                  type="button"
                  onClick={() => setPaletteOpen(false)}
                  title="Collapse Components"
                  className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <PanelLeftClose className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
                </button>
              </div>
              <div className="border-b p-2" style={{ borderColor: "var(--border)" }}>
                <div
                  className="flex items-center gap-1.5 rounded-lg border px-2 py-1"
                  style={{
                    backgroundColor: "var(--surface-muted)",
                    borderColor: "var(--border)",
                  }}
                >
                  <Search className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search parts..."
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto p-2">
                {filteredComponents ? (
                  filteredComponents.map(renderPaletteButton)
                ) : (
                  PALETTE_GROUPS.map((group) => {
                    const isCollapsed = Boolean(collapsedGroups[group.id]);
                    return (
                      <div key={group.id} className="space-y-1">
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedGroups((prev) => ({
                              ...prev,
                              [group.id]: !isCollapsed,
                            }))
                          }
                          className="flex w-full items-center justify-between px-1 py-0.5 text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <span>{group.label}</span>
                          {isCollapsed ? (
                            <ChevronRight className="h-3 w-3" />
                          ) : (
                            <ChevronDown className="h-3 w-3" />
                          )}
                        </button>
                        {!isCollapsed ? (
                          <div className="space-y-1">
                            {group.types
                              .map((id) => componentById.get(id))
                              .filter((m): m is ComponentManifest => Boolean(m))
                              .map(renderPaletteButton)}
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
            </aside>
          ) : null}

          {/* Center: Full-Bleed Canvas with Floating Figma-style Pill */}
          <div className={`relative ${panelHeightClass} overflow-hidden rounded-xl border`} style={{ borderColor: "var(--border)" }}>
            {/* Floating Canvas Control Pill */}
            <div
              className="absolute top-2.5 left-2.5 right-2.5 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
            >
              <div
                className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border px-2 py-1 shadow-md backdrop-blur-md"
                style={{
                  backgroundColor: "color-mix(in srgb, var(--surface) 90%, transparent)",
                  borderColor: "var(--border)",
                }}
              >
                {workspaceLayout === "circuit" && !paletteOpen ? (
                  <button
                    type="button"
                    onClick={() => setPaletteOpen(true)}
                    title="Show Components"
                    className="rounded-md p-1 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                  </button>
                ) : null}

                <div
                  className="inline-flex rounded-lg border p-0.5 text-[11px] font-semibold"
                  style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
                >
                  {(["breadboard", "schematic"] as const).map((view) => {
                    const active = activeView === view;
                    return (
                      <button
                        key={view}
                        type="button"
                        onClick={() => setActiveView(view)}
                        className="rounded-md px-2 py-0.5 capitalize cursor-pointer"
                        style={{
                          backgroundColor: active ? "var(--surface)" : "transparent",
                          color: active ? "var(--text)" : "var(--text-muted)",
                        }}
                      >
                        {view}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1 border-l pl-1.5" style={{ borderColor: "var(--border)" }}>
                  <button
                    type="button"
                    onClick={() => setToolMode("select")}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: toolMode === "select" ? "var(--accent)" : "transparent",
                      color: toolMode === "select" ? "#ffffff" : "var(--text)",
                    }}
                  >
                    <MousePointer2 className="h-3 w-3" />
                    Select
                  </button>
                  <button
                    type="button"
                    onClick={() => setToolMode("wire")}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: toolMode === "wire" ? "var(--accent)" : "transparent",
                      color: toolMode === "wire" ? "#ffffff" : "var(--text)",
                    }}
                  >
                    <Spline className="h-3 w-3" />
                    Wire
                  </button>
                  <div className="ml-0.5 flex items-center gap-1">
                    {WIRE_COLORS.map((wc) => (
                      <button
                        key={wc.value}
                        type="button"
                        aria-label={`Wire color ${wc.label}`}
                        onClick={() => {
                          setWireColor(wc.value);
                          setToolMode("wire");
                        }}
                        className="h-3.5 w-3.5 rounded-full border cursor-pointer"
                        style={{
                          backgroundColor: wc.value,
                          borderColor: wireColor === wc.value ? "#ffffff" : "rgba(100,116,139,0.5)",
                          boxShadow: wireColor === wc.value ? `0 0 0 2px ${wc.value}` : "none",
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-0.5 border-l pl-1.5" style={{ borderColor: "var(--border)" }}>
                  <button type="button" onClick={undo} disabled={!canUndo} title="Undo" className="rounded p-1 disabled:opacity-35 cursor-pointer">
                    <Undo2 className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={redo} disabled={!canRedo} title="Redo" className="rounded p-1 disabled:opacity-35 cursor-pointer">
                    <Redo2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!selectedPart}
                    onClick={() => selectedPart && rotatePart(selectedPart.id, activeView === "schematic" ? "schematic" : "breadboard")}
                    title="Rotate (R)"
                    className="rounded p-1 disabled:opacity-35 cursor-pointer"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!selectedPart && !selectedWire}
                    onClick={() => {
                      if (selectedPart) deletePart(selectedPart.id);
                      else if (selectedWire) deleteWire(selectedWire.id);
                    }}
                    title="Delete"
                    className="rounded p-1 text-red-500 disabled:opacity-35 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFitSignal((n) => n + 1)}
                    title="Fit to screen"
                    className="rounded p-1 cursor-pointer"
                  >
                    <Maximize className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!graph || graph.wires.length === 0}
                    onClick={neatWiring}
                    title="Auto-route all wires neatly around components"
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-sky-600 hover:bg-sky-500/10 disabled:opacity-35 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Neat Wiring
                  </button>
                  <button
                    type="button"
                    onClick={newBlankDesign}
                    title="New blank canvas"
                    className="rounded p-1 cursor-pointer"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Right Pill: Live Pin Telemetry + Circuit Health + Inspector Toggle */}
              <div className="pointer-events-auto flex items-center gap-1.5">
                {hoveredTelemetry ? (
                  <div className="rounded-lg border border-sky-500/40 bg-slate-900/90 px-2.5 py-1 font-mono text-[11px] text-sky-300 shadow">
                    {hoveredTelemetry.pin}
                    {hoveredTelemetry.netName ? ` (${hoveredTelemetry.netName})` : ""}
                    {hoveredTelemetry.volts ? ` · ${hoveredTelemetry.volts}` : ""}
                  </div>
                ) : null}

                {circuitHints.some((h) => h.severity === "warning") ? (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectorOpen(true);
                      setInspectorTab("props");
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300 cursor-pointer"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {circuitHints.filter((h) => h.severity === "warning").length} alert
                  </button>
                ) : null}

                {workspaceLayout === "circuit" && !inspectorOpen ? (
                  <button
                    type="button"
                    onClick={() => setInspectorOpen(true)}
                    title="Show Inspector"
                    className="rounded-lg border px-2 py-1 shadow backdrop-blur-md cursor-pointer"
                    style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
                  >
                    <PanelRightOpen className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>

            {/* Canvas Body */}
            <div className="h-full w-full">
              {activeView === "schematic" ? (
                <SchematicSvgCanvas />
              ) : (
                <KonvaBreadboardCanvas fitSignal={fitSignal} />
              )}
            </div>

            {/* Beginner Starter Kit Overlay when Canvas is Blank */}
            {graph && graph.parts.length === 0 ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div
                  className="pointer-events-auto max-w-lg rounded-2xl border p-5 shadow-xl backdrop-blur-md"
                  style={{
                    backgroundColor: "color-mix(in srgb, var(--surface) 94%, transparent)",
                    borderColor: "var(--border)",
                  }}
                >
                  <div className="flex items-center gap-2 text-sm font-bold" style={{ color: "var(--text)" }}>
                    <Sparkles className="h-4 w-4 text-sky-500" />
                    Start a Circuit in 1 Click
                  </div>
                  <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
                    Pick a component from the left palette or load a ready-to-simulate starter lab:
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    {QUICK_STARTERS.map((kit) => (
                      <button
                        key={kit.index}
                        type="button"
                        onClick={() => void handleLoadStarter(kit.index)}
                        className="rounded-xl border p-2.5 text-left transition-colors hover:border-sky-500 cursor-pointer"
                        style={{ backgroundColor: "var(--surface-muted)", borderColor: "var(--border)" }}
                      >
                        <div className="text-xs font-bold" style={{ color: "var(--text)" }}>
                          {kit.title}
                        </div>
                        <div className="mt-0.5 text-[10px]" style={{ color: "var(--text-muted)" }}>
                          {kit.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Right Pane: Split IDE OR Contextual Inspector */}
          {workspaceLayout === "split" ? (
            <div className={panelHeightClass}>
              <CodeIdePanel />
            </div>
          ) : inspectorOpen ? (
            <aside
              className={`flex ${panelHeightClass} flex-col overflow-hidden rounded-xl border`}
              style={{ backgroundColor: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div
                className="flex items-center gap-1 border-b p-1.5"
                style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-muted)" }}
              >
                <button
                  type="button"
                  onClick={() => setInspectorTab("props")}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: inspectorTab === "props" ? "var(--surface)" : "transparent",
                    color: inspectorTab === "props" ? "var(--text)" : "var(--text-muted)",
                  }}
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Inspect
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab("nets")}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: inspectorTab === "nets" ? "var(--surface)" : "transparent",
                    color: inspectorTab === "nets" ? "var(--text)" : "var(--text-muted)",
                  }}
                >
                  <Network className="h-3 w-3" />
                  Nets ({activeNets.length})
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab("code")}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-semibold cursor-pointer"
                  style={{
                    backgroundColor: inspectorTab === "code" ? "var(--surface)" : "transparent",
                    color: inspectorTab === "code" ? "var(--text)" : "var(--text-muted)",
                  }}
                >
                  <Code2 className="h-3 w-3" />
                  Sketch
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  title="Collapse Inspector"
                  className="rounded p-1 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <PanelRightClose className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 text-xs">
                {inspectorTab === "props" ? (
                  selectedPart ? (
                    <div className="space-y-3.5">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                          {selectedPartDef?.title || selectedPart.type}
                        </div>
                        <label className="mt-1.5 block font-medium">
                          Designator
                          <input
                            type="text"
                            value={selectedPart.label}
                            onChange={(e) => updatePartLabel(selectedPart.id, e.target.value)}
                            className="mt-1 w-full rounded-lg border px-2.5 py-1 font-mono text-xs"
                            style={{
                              backgroundColor: "var(--surface-muted)",
                              borderColor: "var(--border)",
                            }}
                          />
                        </label>
                      </div>

                      {selectedPartManifest && selectedPartManifest.propertyDefs.length > 0 ? (
                        <div className="space-y-2.5">
                          {selectedPartManifest.propertyDefs.map((propDef) => {
                            const currentVal = selectedPart.props?.[propDef.key] ?? propDef.defaultValue;
                            const slider = SLIDER_SPECS[`${selectedPart.type}:${propDef.key}`];
                            if (slider) {
                              const numVal = Number.parseFloat(currentVal) || slider.min;
                              return (
                                <label key={propDef.key} className="block font-medium">
                                  <div className="flex items-center justify-between">
                                    <span>{propDef.label}</span>
                                    <span className="font-mono text-[11px]" style={{ color: "var(--accent)" }}>
                                      {numVal}
                                      {slider.unit}
                                    </span>
                                  </div>
                                  <input
                                    type="range"
                                    min={slider.min}
                                    max={slider.max}
                                    step={slider.step}
                                    value={numVal}
                                    onChange={(e) =>
                                      updatePartProp(
                                        selectedPart.id,
                                        propDef.key,
                                        `${e.target.value}${slider.unit}`
                                      )
                                    }
                                    className="mt-1.5 w-full accent-sky-600 cursor-pointer"
                                  />
                                </label>
                              );
                            }

                            return (
                              <label key={propDef.key} className="block font-medium">
                                {propDef.label}
                                {propDef.type === "select" && propDef.options ? (
                                  <select
                                    value={currentVal}
                                    onChange={(e) =>
                                      updatePartProp(selectedPart.id, propDef.key, e.target.value)
                                    }
                                    className="mt-1 w-full rounded-lg border px-2.5 py-1 text-xs"
                                    style={{
                                      backgroundColor: "var(--surface-muted)",
                                      borderColor: "var(--border)",
                                    }}
                                  >
                                    {propDef.options.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <input
                                    type="text"
                                    value={currentVal}
                                    onChange={(e) =>
                                      updatePartProp(selectedPart.id, propDef.key, e.target.value)
                                    }
                                    className="mt-1 w-full rounded-lg border px-2.5 py-1 text-xs"
                                    style={{
                                      backgroundColor: "var(--surface-muted)",
                                      borderColor: "var(--border)",
                                    }}
                                  />
                                )}
                              </label>
                            );
                          })}
                        </div>
                      ) : null}

                      <div>
                        <div className="mb-1.5 font-semibold">Pins ({selectedPartDef?.pins?.length ?? 0})</div>
                        <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                          {(selectedPartDef?.pins ?? []).slice(0, 48).map((pin) => {
                            const netId = netlist.pinToNetId[`${selectedPart.id}:${pin.id}`];
                            const netName = netId ? netlist.nets.find((n) => n.id === netId)?.name : null;
                            return (
                              <button
                                key={pin.id}
                                type="button"
                                onMouseEnter={() => hoverPin({ partId: selectedPart.id, pinId: pin.id })}
                                onMouseLeave={() => hoverPin(null)}
                                className="flex w-full items-center justify-between rounded-md border px-2 py-1 text-left font-mono text-[11px] cursor-pointer"
                                style={{ borderColor: "var(--border)" }}
                              >
                                <span>{pin.id}</span>
                                <span style={{ color: "var(--accent)" }}>{netName ?? "—"}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : selectedWire ? (
                    <div className="space-y-3">
                      <div className="font-semibold">Wire #{selectedWire.id}</div>
                      <p style={{ color: "var(--text-muted)" }}>
                        From: {selectedWire.from ? `${selectedWire.from.part}:${selectedWire.from.pin}` : "Free"}
                        <br />
                        To: {selectedWire.to ? `${selectedWire.to.part}:${selectedWire.to.pin}` : "Free"}
                      </p>
                      <button
                        type="button"
                        onClick={() => deleteWire(selectedWire.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/15 px-3 py-1.5 font-semibold text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete Wire
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="text-[11px] font-semibold" style={{ color: "var(--text)" }}>
                        Circuit Health &amp; Tips
                      </div>
                      {circuitHints.length === 0 ? (
                        <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                          Click any component or wire to inspect properties. Hover pins during simulation to see live voltages.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {circuitHints.map((hint) => (
                            <div
                              key={hint.id}
                              className={`rounded-lg border p-2 text-[11px] ${
                                hint.severity === "warning"
                                  ? "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                  : "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                              }`}
                            >
                              <div className="flex items-center gap-1 font-semibold">
                                {hint.severity === "warning" ? (
                                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <Info className="h-3.5 w-3.5 shrink-0" />
                                )}
                                {hint.title}
                              </div>
                              <p className="mt-0.5 text-[10px] opacity-90">{hint.detail}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                ) : inspectorTab === "nets" ? (
                  <div className="space-y-1.5">
                    {activeNets.length === 0 ? (
                      <p style={{ color: "var(--text-muted)" }}>No wired electrical nets yet.</p>
                    ) : (
                      activeNets.map((net) => {
                        const isHighlighted = highlightedNetId === net.id;
                        const voltage = simSnapshot.netVoltages[net.id];
                        return (
                          <button
                            key={net.id}
                            type="button"
                            onMouseEnter={() => highlightNet(net.id)}
                            onMouseLeave={() => highlightNet(null)}
                            className="flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left cursor-pointer"
                            style={{
                              borderColor: isHighlighted ? "var(--accent)" : "var(--border)",
                              backgroundColor: isHighlighted ? "var(--accent-soft)" : "transparent",
                            }}
                          >
                            <div>
                              <div className="font-mono font-bold">{net.name}</div>
                              <div className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                                {net.pins.length} pins · {net.wireIds.length} wires
                              </div>
                            </div>
                            {simSnapshot.running && voltage !== undefined ? (
                              <span className="font-mono font-semibold text-emerald-500">
                                {voltage.toFixed(2)} V
                              </span>
                            ) : null}
                          </button>
                        );
                      })
                    )}
                  </div>
                ) : activeSourceFile ? (
                  <div className="flex h-full flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={activeSourceFile.id}
                        onChange={(e) => selectSourceFile(e.target.value)}
                        className="min-w-0 flex-1 rounded-lg border px-2 py-1 font-mono text-xs"
                        style={{
                          backgroundColor: "var(--surface-muted)",
                          borderColor: "var(--border)",
                        }}
                      >
                        {(graph?.sourceFiles ?? []).map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.path}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setWorkspaceLayout("split")}
                        className="shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer"
                        style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent)" }}
                      >
                        Open IDE →
                      </button>
                    </div>
                    <textarea
                      value={activeSourceFile.content}
                      onChange={(e) => updateSourceFileContent(activeSourceFile.id, e.target.value)}
                      spellCheck={false}
                      className="min-h-[400px] flex-1 resize-none rounded-xl border p-2.5 font-mono text-[11px] leading-relaxed"
                      style={{
                        backgroundColor: "#0f1729",
                        color: "#e2e8f0",
                        borderColor: "var(--border)",
                      }}
                    />
                  </div>
                ) : (
                  <p style={{ color: "var(--text-muted)" }}>
                    Place an Arduino Uno or ESP32 DevKitC to edit its `.ino` sketch here.
                  </p>
                )}
              </div>
            </aside>
          ) : null}
        </div>
      )}

      {/* Unified Bottom Lab Dock (Serial Monitor/Plotter + Scope + Logic + DMM/PSU) */}
      <LabBottomDock onQuickPlace={handleQuickPlace} />
    </div>
  );
}
