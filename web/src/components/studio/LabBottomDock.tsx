"use client";

import {
  Activity,
  ChevronDown,
  ChevronUp,
  Cpu,
  Gauge,
  Maximize2,
  Pause,
  Play,
  Plus,
  Send,
  Terminal,
  Trash2,
  Zap,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ScopeChannelSample } from "@/lib/sim/types";
import { useStudioStore } from "@/stores/useStudioStore";
import {
  buildScopePath,
  processScopeWindow,
  ScopeExpandedModal,
} from "./ScopeExpandedModal";

type DockTab = "serial" | "plotter" | "scope" | "logic" | "dmm";

interface LabBottomDockProps {
  onQuickPlace: (typeId: string) => void;
}

const SERIES_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#f472b6"] as const;

const LOGIC_COLORS = [
  "#34d399",
  "#38bdf8",
  "#fbbf24",
  "#f472b6",
  "#a78bfa",
  "#fb7185",
  "#2dd4bf",
  "#facc15",
] as const;

/**
 * Unified VS Code-style Bottom Lab Dock shared across Circuit, Split, and IDE views:
 * - Serial Monitor (with TX input & baud rate)
 * - Serial Plotter (live multi-series telemetry)
 * - 2-Ch Digital Oscilloscope (with Hold, Zoom, Trigger, Full-Screen & Markers)
 * - 8-Ch Logic Analyzer
 * - Multi-Mode Multimeter, Benchtop DC PSU & Function Generator
 */
export function LabBottomDock({ onQuickPlace }: LabBottomDockProps) {
  const graph = useStudioStore((s) => s.graph);
  const simSnapshot = useStudioStore((s) => s.simSnapshot);
  const simulationState = useStudioStore((s) => s.simulationState);
  const sendSerialInput = useStudioStore((s) => s.sendSerialInput);
  const startSimulation = useStudioStore((s) => s.startSimulation);
  const updatePartProp = useStudioStore((s) => s.updatePartProp);

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DockTab>("serial");
  const [baud, setBaud] = useState("9600");
  const [autoScroll, setAutoScroll] = useState(true);
  const [clearedAtCount, setClearedAtCount] = useState(0);
  const [txInput, setTxInput] = useState("");
  const [voltsPerDiv, setVoltsPerDiv] = useState(2);
  const [scopeHZoom, setScopeHZoom] = useState(1);
  const [frozenScopes, setFrozenScopes] = useState<Record<number, ScopeChannelSample[]>>({});
  const [expandedScopeId, setExpandedScopeId] = useState<number | null>(null);
  const [ch1Visible, setCh1Visible] = useState(true);
  const [ch2Visible, setCh2Visible] = useState(true);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const activeMcuId = useMemo(
    () =>
      graph?.parts.find(
        (p) =>
          p.type === "arduino_uno" ||
          p.type === "arduino_nano" ||
          p.type === "esp32_devkit" ||
          p.type === "esp8266_nodemcu"
      )?.id ?? null,
    [graph?.parts]
  );

  const instruments = useMemo(() => {
    const parts = graph?.parts ?? [];
    return {
      scopes: parts.filter((p) => p.type === "oscilloscope"),
      logics: parts.filter((p) => p.type === "logic_analyzer"),
      dmms: parts.filter((p) => p.type === "multimeter"),
      psus: parts.filter((p) => p.type === "bench_psu"),
      fgens: parts.filter((p) => p.type === "function_generator"),
    };
  }, [graph?.parts]);

  const effectiveOffset =
    clearedAtCount > simSnapshot.serialLogs.length ? 0 : clearedAtCount;

  const visibleLogs = useMemo(
    () => simSnapshot.serialLogs.slice(effectiveOffset),
    [effectiveOffset, simSnapshot.serialLogs]
  );

  useEffect(() => {
    if (autoScroll && open && tab === "serial" && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [autoScroll, open, tab, visibleLogs.length]);

  const handleSend = () => {
    if (!txInput.trim()) return;
    if (simulationState !== "running") startSimulation();
    sendSerialInput(activeMcuId, `${txInput}\n`);
    setTxInput("");
  };

  const plotSvg = useMemo(() => {
    const samples = simSnapshot.serialPlotSamples;
    if (samples.length < 2) return null;
    const width = 520;
    const height = 115;
    const seriesCount = Math.min(4, Math.max(...samples.map((s) => s.values.length)));
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const s of samples) {
      for (let c = 0; c < seriesCount; c++) {
        const v = s.values[c];
        if (v !== undefined) {
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }
      }
    }
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return null;
    if (Math.abs(maxVal - minVal) < 1e-6) {
      minVal -= 1;
      maxVal += 1;
    }
    const pad = (maxVal - minVal) * 0.1;
    const lo = minVal - pad;
    const hi = maxVal + pad;

    const polylines = Array.from({ length: seriesCount }, (_, seriesIdx) => {
      const pts: string[] = [];
      samples.forEach((s, idx) => {
        const val = s.values[seriesIdx];
        if (val === undefined) return;
        const x = (idx / Math.max(1, samples.length - 1)) * width;
        const y = height - ((val - lo) / (hi - lo)) * height;
        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      });
      return {
        color: SERIES_COLORS[seriesIdx % SERIES_COLORS.length]!,
        points: pts.join(" "),
        latest: samples[samples.length - 1]?.values[seriesIdx],
      };
    });
    return { width, height, minVal, maxVal, polylines };
  }, [simSnapshot.serialPlotSamples]);

  const selectTab = (next: DockTab) => {
    setTab(next);
    setOpen(true);
  };

  return (
    <section
      className="overflow-hidden rounded-xl border bg-slate-950 text-slate-100 shadow-sm"
      style={{ borderColor: "var(--border)" }}
    >
      {/* Unified Bottom Dock Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="mr-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
            title={open ? "Collapse Lab Dock" : "Expand Lab Dock"}
          >
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            Lab Dock
          </button>

          {(
            [
              { id: "serial", label: `Serial (${visibleLogs.length})`, icon: Terminal },
              { id: "plotter", label: "Plotter", icon: Activity },
              { id: "scope", label: `Scope (${instruments.scopes.length})`, icon: Activity },
              { id: "logic", label: `Logic (${instruments.logics.length})`, icon: Cpu },
              {
                id: "dmm",
                label: `DMM / PSU (${instruments.dmms.length + instruments.psus.length})`,
                icon: Gauge,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = open && tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-sky-600 text-white"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3 w-3" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {open && tab === "serial" ? (
            <>
              <select
                value={baud}
                onChange={(e) => setBaud(e.target.value)}
                aria-label="Serial baud rate"
                className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
              >
                <option value="9600">9600 baud</option>
                <option value="115200">115200 baud</option>
              </select>
              <label className="inline-flex items-center gap-1 text-[10px] text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoScroll}
                  onChange={(e) => setAutoScroll(e.target.checked)}
                  className="accent-sky-500"
                />
                Scroll
              </label>
              <button
                type="button"
                onClick={() => setClearedAtCount(simSnapshot.serialLogs.length)}
                className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onQuickPlace("oscilloscope");
                  selectTab("scope");
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-yellow-300 hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Scope
              </button>
              <button
                type="button"
                onClick={() => {
                  onQuickPlace("logic_analyzer");
                  selectTab("logic");
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-emerald-300 hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Logic
              </button>
              <button
                type="button"
                onClick={() => {
                  onQuickPlace("multimeter");
                  selectTab("dmm");
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                DMM
              </button>
              <button
                type="button"
                onClick={() => {
                  onQuickPlace("bench_psu");
                  selectTab("dmm");
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-rose-300 hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                PSU
              </button>
              <button
                type="button"
                onClick={() => {
                  onQuickPlace("function_generator");
                  selectTab("dmm");
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-cyan-300 hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                FuncGen
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tab Body */}
      {open ? (
        <div className="p-2.5">
          {tab === "serial" ? (
            <div className="space-y-2">
              <div
                ref={scrollRef}
                className="h-28 overflow-y-auto rounded border border-slate-800 bg-[#050a14] px-3 py-2 font-mono text-[11px] leading-relaxed"
              >
                {visibleLogs.length === 0 ? (
                  <div className="text-slate-500">
                    {simulationState === "running"
                      ? "Listening on USB Serial... Print values with Serial.println() or send input below."
                      : "Press Simulate to stream Serial.print() / Serial.println() output here."}
                  </div>
                ) : (
                  visibleLogs.map((line, i) => (
                    <div key={i} className={line.startsWith("[TX]") ? "text-amber-300" : "text-emerald-300"}>
                      {line}
                    </div>
                  ))
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={txInput}
                  onChange={(e) => setTxInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSend();
                  }}
                  placeholder="Send message to Serial.read() / Serial.readString()..."
                  className="min-w-0 flex-1 rounded border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-100 placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={handleSend}
                  className="inline-flex items-center gap-1 rounded bg-sky-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-sky-500 cursor-pointer"
                >
                  <Send className="h-3 w-3" />
                  Send
                </button>
              </div>
            </div>
          ) : tab === "plotter" ? (
            plotSvg ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                  <span>
                    Range: {plotSvg.minVal.toFixed(1)} .. {plotSvg.maxVal.toFixed(1)}
                  </span>
                  <div className="flex items-center gap-3">
                    {plotSvg.polylines.map((pl, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1">
                        <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: pl.color }} />
                        CH{idx + 1}: {pl.latest !== undefined ? pl.latest.toFixed(1) : "—"}
                      </span>
                    ))}
                  </div>
                </div>
                <svg viewBox={`0 0 ${plotSvg.width} ${plotSvg.height}`} className="h-32 w-full rounded border border-slate-800 bg-[#050a14]" preserveAspectRatio="none">
                  {[28.75, 57.5, 86.25].map((y) => (
                    <line key={y} x1="0" y1={y} x2={plotSvg.width} y2={y} stroke="#1e293b" strokeDasharray="4 4" />
                  ))}
                  {plotSvg.polylines.map((pl, idx) => (
                    <polyline key={idx} fill="none" stroke={pl.color} strokeWidth="2" points={pl.points} />
                  ))}
                </svg>
              </div>
            ) : (
              <div className="flex h-28 items-center justify-center font-mono text-[11px] text-slate-500">
                Print numeric telemetry (e.g. Serial.println(analogRead(A0))) during simulation to plot live curves.
              </div>
            )
          ) : tab === "scope" ? (
            instruments.scopes.length === 0 ? (
              <div className="flex h-28 items-center justify-center text-xs text-slate-400">
                Click <strong className="mx-1 text-yellow-300">+ Scope</strong> above to place a 2-Channel Oscilloscope on the breadboard.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {instruments.scopes.map((scope) => {
                  const live = simSnapshot.oscilloscopes[scope.id];
                  const frozenSnapshot = frozenScopes[scope.id];
                  const isFrozen = Boolean(frozenSnapshot);
                  const rawSamples = frozenSnapshot ?? live?.samples ?? [];
                  const coupling = scope.props?.coupling ?? "DC";
                  const timebase = scope.props?.timebase ?? "50ms/div";
                  const trigger = scope.props?.trigger ?? "Auto";
                  const samples = processScopeWindow(rawSamples, timebase, trigger, scopeHZoom);
                  const acCoupled = coupling === "AC";
                  const ch1Path = ch1Visible ? buildScopePath(samples, "ch1", 440, 125, voltsPerDiv, acCoupled) : "";
                  const ch2Path = ch2Visible ? buildScopePath(samples, "ch2", 440, 125, voltsPerDiv, acCoupled) : "";
                  const toggleFreeze = () => {
                    setFrozenScopes((prev) => {
                      if (prev[scope.id]) {
                        const next = { ...prev };
                        delete next[scope.id];
                        return next;
                      }
                      return { ...prev, [scope.id]: [...(live?.samples ?? [])] };
                    });
                  };
                  return (
                    <div key={scope.id} className="rounded-lg border border-slate-800 bg-[#050a14] p-2">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                        <span className="font-mono font-bold text-yellow-300">{scope.label} · 2-Ch Scope</span>
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setCh1Visible((v) => !v)}
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] cursor-pointer ${
                              ch1Visible ? "border-yellow-500/60 bg-yellow-500/15 text-yellow-300" : "border-slate-700 bg-slate-900 text-slate-500"
                            }`}
                          >
                            CH1
                          </button>
                          <button
                            type="button"
                            onClick={() => setCh2Visible((v) => !v)}
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] cursor-pointer ${
                              ch2Visible ? "border-cyan-500/60 bg-cyan-500/15 text-cyan-300" : "border-slate-700 bg-slate-900 text-slate-500"
                            }`}
                          >
                            CH2
                          </button>
                          <select
                            value={voltsPerDiv}
                            onChange={(e) => setVoltsPerDiv(Number(e.target.value))}
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px]"
                          >
                            <option value={0.5}>0.5 V/div</option>
                            <option value={1}>1 V/div</option>
                            <option value={2}>2 V/div</option>
                            <option value={5}>5 V/div</option>
                          </select>
                          <select
                            value={timebase}
                            onChange={(e) => updatePartProp(scope.id, "timebase", e.target.value)}
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px]"
                          >
                            <option value="10ms/div">10ms/div</option>
                            <option value="25ms/div">25ms/div</option>
                            <option value="50ms/div">50ms/div</option>
                            <option value="100ms/div">100ms/div</option>
                            <option value="500ms/div">500ms/div</option>
                          </select>
                          <select
                            value={coupling}
                            onChange={(e) => updatePartProp(scope.id, "coupling", e.target.value)}
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px]"
                          >
                            <option value="DC">DC</option>
                            <option value="AC">AC</option>
                          </select>
                          <select
                            value={trigger}
                            onChange={(e) => updatePartProp(scope.id, "trigger", e.target.value)}
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px]"
                          >
                            <option value="Auto">Auto</option>
                            <option value="Rising">Rising</option>
                            <option value="Falling">Falling</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setScopeHZoom((z) => Math.min(8, Number((z * 1.5).toFixed(2))))}
                            title="Zoom In Time"
                            className="rounded border border-slate-700 bg-slate-900 p-0.5 text-slate-200 hover:bg-slate-800 cursor-pointer"
                          >
                            <ZoomIn className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setScopeHZoom((z) => Math.max(0.5, Number((z / 1.5).toFixed(2))))}
                            title="Zoom Out Time"
                            className="rounded border border-slate-700 bg-slate-900 p-0.5 text-slate-200 hover:bg-slate-800 cursor-pointer"
                          >
                            <ZoomOut className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={toggleFreeze}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                              isFrozen ? "border-amber-500 bg-amber-500/20 text-amber-300" : "border-slate-700 bg-slate-900 text-slate-200"
                            }`}
                          >
                            {isFrozen ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                            {isFrozen ? "Resume" : "Hold"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedScopeId(scope.id)}
                            title="Expand Full Screen with Markers"
                            className="inline-flex items-center gap-1 rounded border border-sky-500/50 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                          >
                            <Maximize2 className="h-3 w-3" />
                            Expand
                          </button>
                        </div>
                      </div>
                      <svg
                        viewBox="0 0 440 125"
                        className="h-28 w-full rounded border border-slate-800"
                        onWheel={(e) => {
                          e.preventDefault();
                          setScopeHZoom((z) =>
                            e.deltaY < 0
                              ? Math.min(8, Number((z * 1.25).toFixed(2)))
                              : Math.max(0.5, Number((z / 1.25).toFixed(2)))
                          );
                        }}
                      >
                        {[31, 62, 93].map((y) => (
                          <line key={y} x1="0" y1={y} x2="440" y2={y} stroke="#1e293b" strokeDasharray="3 3" />
                        ))}
                        {ch1Path ? <polyline fill="none" stroke="#facc15" strokeWidth="2" points={ch1Path} /> : null}
                        {ch2Path ? <polyline fill="none" stroke="#22d3ee" strokeWidth="2" points={ch2Path} /> : null}
                      </svg>
                      <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                        <div className="rounded bg-slate-900 px-2 py-0.5 text-yellow-300">
                          CH1: {live?.ch1Stats ? `${live.ch1Stats.min}..${live.ch1Stats.max}V · Vpp ${live.ch1Stats.vpp}V${live.ch1Stats.freqHz ? ` · ${live.ch1Stats.freqHz}Hz` : ""}` : "Wire CH1"}
                        </div>
                        <div className="rounded bg-slate-900 px-2 py-0.5 text-cyan-300">
                          CH2: {live?.ch2Stats ? `${live.ch2Stats.min}..${live.ch2Stats.max}V · Vpp ${live.ch2Stats.vpp}V${live.ch2Stats.freqHz ? ` · ${live.ch2Stats.freqHz}Hz` : ""}` : "Wire CH2"}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : tab === "logic" ? (
            instruments.logics.length === 0 ? (
              <div className="flex h-28 items-center justify-center text-xs text-slate-400">
                Click <strong className="mx-1 text-emerald-300">+ Logic</strong> above to place an 8-Channel Logic Analyzer.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {instruments.logics.map((la) => {
                  const samples = simSnapshot.logicAnalyzers[la.id]?.samples ?? [];
                  const threshold = la.props?.threshold ?? "2.0V (TTL)";
                  const sampleRate = la.props?.sampleRate ?? "1kHz";
                  const triggerEdge = la.props?.triggerEdge ?? "Free Run";
                  return (
                    <div key={la.id} className="rounded-lg border border-slate-800 bg-[#050a14] p-2">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[11px] font-bold text-emerald-300">
                        <span>{la.label} · 8-Ch Logic</span>
                        <div className="flex flex-wrap items-center gap-1 font-normal text-slate-200">
                          <select
                            value={threshold}
                            onChange={(e) => updatePartProp(la.id, "threshold", e.target.value)}
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px]"
                          >
                            <option value="1.2V (CMOS)">1.2V CMOS</option>
                            <option value="2.0V (TTL)">2.0V TTL</option>
                            <option value="2.5V (5V CMOS)">2.5V 5V</option>
                          </select>
                          <select
                            value={sampleRate}
                            onChange={(e) => updatePartProp(la.id, "sampleRate", e.target.value)}
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px]"
                          >
                            <option value="200Hz">200Hz</option>
                            <option value="1kHz">1kHz</option>
                            <option value="10kHz">10kHz</option>
                            <option value="100kHz">100kHz</option>
                          </select>
                          <select
                            value={triggerEdge}
                            onChange={(e) => updatePartProp(la.id, "triggerEdge", e.target.value)}
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px]"
                          >
                            <option value="Free Run">Free Run</option>
                            <option value="CH0 Rising">CH0 ↑</option>
                            <option value="CH0 Falling">CH0 ↓</option>
                          </select>
                        </div>
                      </div>
                      <svg viewBox="0 0 440 184" className="h-36 w-full">
                        {[0, 1, 2, 3, 4, 5, 6, 7].map((ch) => {
                          const baseY = 18 + ch * 22;
                          const pts: string[] = [];
                          samples.forEach((s, idx) => {
                            const x = (idx / Math.max(1, samples.length - 1)) * 440;
                            const bit = s.channels[ch] ?? 0;
                            const y = bit === 1 ? baseY - 10 : baseY;
                            if (idx > 0) {
                              const prevY = (samples[idx - 1]!.channels[ch] ?? 0) === 1 ? baseY - 10 : baseY;
                              if (prevY !== y) pts.push(`${x.toFixed(1)},${prevY.toFixed(1)}`);
                            }
                            pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
                          });
                          const latest = samples[samples.length - 1]?.channels[ch] ?? 0;
                          const chColor = LOGIC_COLORS[ch] ?? "#34d399";
                          return (
                            <g key={ch}>
                              <text x="4" y={baseY - 1} fill={latest === 1 ? chColor : "#64748b"} fontSize="8.5" fontFamily="monospace">
                                CH{ch}:{latest}
                              </text>
                              {pts.length > 0 ? (
                                <polyline fill="none" stroke={latest === 1 ? chColor : "#475569"} strokeWidth="1.75" points={pts.join(" ")} />
                              ) : null}
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  );
                })}
              </div>
            )
          ) : instruments.dmms.length + instruments.psus.length + instruments.fgens.length === 0 ? (
            <div className="flex h-28 items-center justify-center text-xs text-slate-400">
              Click <strong className="mx-1 text-sky-300">+ DMM</strong>,{" "}
              <strong className="mx-1 text-rose-300">+ PSU</strong>, or{" "}
              <strong className="mx-1 text-cyan-300">+ FuncGen</strong> above to add bench instruments.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {instruments.dmms.map((dmm) => {
                const mode = dmm.props?.mode ?? "DC Voltage";
                const reading = simSnapshot.multimeterReadings[dmm.id] ?? (simulationState === "running" ? "0.00 V" : "---");
                return (
                  <div key={dmm.id} className="rounded-lg border border-slate-800 bg-[#050a14] p-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold text-sky-300">{dmm.label} · DMM</span>
                      <select
                        value={mode}
                        onChange={(e) => updatePartProp(dmm.id, "mode", e.target.value)}
                        className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px]"
                      >
                        <option value="DC Voltage">DC Voltage (V)</option>
                        <option value="AC Voltage">AC Voltage (V~)</option>
                        <option value="Current">Current (mA)</option>
                        <option value="Resistance">Resistance (Ω)</option>
                        <option value="Continuity">Continuity</option>
                        <option value="Diode">Diode (Vf)</option>
                      </select>
                    </div>
                    <div className="mt-2 rounded border border-emerald-900/60 bg-[#0d1f18] px-3 py-2 text-right font-mono text-xl font-bold text-emerald-300">
                      {reading}
                    </div>
                  </div>
                );
              })}
              {instruments.psus.map((psu) => {
                const setV = Number.parseFloat(psu.props?.voltage ?? "5") || 5;
                const isOn = psu.props?.output !== "OFF";
                const currentLimit = psu.props?.currentLimit ?? "500mA";
                const state = simSnapshot.benchPsuStates[psu.id];
                return (
                  <div key={psu.id} className="rounded-lg border border-slate-800 bg-[#050a14] p-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Zap className="h-3.5 w-3.5" />
                        {psu.label} · PSU
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={`font-mono text-[11px] ${state?.overcurrent ? "text-amber-400" : "text-cyan-300"}`}>
                          {state ? `${state.currentMa.toFixed(1)} mA` : "0.0 mA"}
                        </span>
                        <button
                          type="button"
                          onClick={() => updatePartProp(psu.id, "output", isOn ? "OFF" : "ON")}
                          className={`rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                            isOn ? "bg-emerald-600 text-white" : "bg-slate-700 text-slate-300"
                          }`}
                        >
                          {isOn ? "ON" : "OFF"}
                        </button>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs">
                      <span className="font-mono text-amber-300">{(state?.voltage ?? (isOn ? setV : 0)).toFixed(1)}V</span>
                      <input
                        type="range"
                        min="0"
                        max="12"
                        step="0.5"
                        value={setV}
                        onChange={(e) => updatePartProp(psu.id, "voltage", `${e.target.value}V`)}
                        className="flex-1 accent-rose-500"
                      />
                      <select
                        value={currentLimit}
                        onChange={(e) => updatePartProp(psu.id, "currentLimit", e.target.value)}
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-200"
                      >
                        <option value="100mA">100mA</option>
                        <option value="250mA">250mA</option>
                        <option value="500mA">500mA</option>
                        <option value="1000mA">1A</option>
                      </select>
                    </div>
                  </div>
                );
              })}
              {instruments.fgens.map((fg) => {
                const waveform = fg.props?.waveform ?? "Sine";
                const frequency = fg.props?.frequency ?? "5Hz";
                const amplitude = fg.props?.amplitude ?? "5V";
                const offset = fg.props?.offset ?? "2.5V";
                const isOn = fg.props?.output !== "OFF";
                return (
                  <div key={fg.id} className="rounded-lg border border-slate-800 bg-[#050a14] p-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-cyan-300">
                      <span className="font-mono">{fg.label} · FuncGen</span>
                      <button
                        type="button"
                        onClick={() => updatePartProp(fg.id, "output", isOn ? "OFF" : "ON")}
                        className={`rounded px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                          isOn ? "bg-emerald-600 text-white" : "bg-slate-700 text-slate-300"
                        }`}
                      >
                        {isOn ? "ON" : "OFF"}
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px]">
                      <select
                        value={waveform}
                        onChange={(e) => updatePartProp(fg.id, "waveform", e.target.value)}
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200"
                      >
                        <option value="Sine">Sine</option>
                        <option value="Square">Square</option>
                        <option value="Triangle">Triangle</option>
                        <option value="Sawtooth">Sawtooth</option>
                      </select>
                      <select
                        value={frequency}
                        onChange={(e) => updatePartProp(fg.id, "frequency", e.target.value)}
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200"
                      >
                        <option value="1Hz">1 Hz</option>
                        <option value="2Hz">2 Hz</option>
                        <option value="5Hz">5 Hz</option>
                        <option value="10Hz">10 Hz</option>
                        <option value="25Hz">25 Hz</option>
                        <option value="50Hz">50 Hz</option>
                        <option value="100Hz">100 Hz</option>
                      </select>
                      <select
                        value={amplitude}
                        onChange={(e) => updatePartProp(fg.id, "amplitude", e.target.value)}
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200"
                      >
                        <option value="1V">1 Vpp</option>
                        <option value="2V">2 Vpp</option>
                        <option value="3.3V">3.3 Vpp</option>
                        <option value="5V">5 Vpp</option>
                        <option value="9V">9 Vpp</option>
                        <option value="10V">10 Vpp</option>
                      </select>
                      <select
                        value={offset}
                        onChange={(e) => updatePartProp(fg.id, "offset", e.target.value)}
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-slate-200"
                      >
                        <option value="0V">0V Offset</option>
                        <option value="1.65V">1.65V Offset</option>
                        <option value="2.5V">2.5V Offset</option>
                        <option value="5V">5V Offset</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {(() => {
        if (expandedScopeId === null) return null;
        const scope = instruments.scopes.find((s) => s.id === expandedScopeId);
        if (!scope) return null;
        const live = simSnapshot.oscilloscopes[scope.id];
        const frozenSnapshot = frozenScopes[scope.id];
        return (
          <ScopeExpandedModal
            label={scope.label}
            samples={frozenSnapshot ?? live?.samples ?? []}
            ch1Stats={live?.ch1Stats ?? null}
            ch2Stats={live?.ch2Stats ?? null}
            ch1Visible={ch1Visible}
            ch2Visible={ch2Visible}
            voltsPerDiv={voltsPerDiv}
            timebase={scope.props?.timebase ?? "50ms/div"}
            coupling={scope.props?.coupling ?? "DC"}
            trigger={scope.props?.trigger ?? "Auto"}
            frozen={Boolean(frozenSnapshot)}
            onToggleCh1={() => setCh1Visible((v) => !v)}
            onToggleCh2={() => setCh2Visible((v) => !v)}
            onVoltsPerDivChange={setVoltsPerDiv}
            onTimebaseChange={(tb) => updatePartProp(scope.id, "timebase", tb)}
            onCouplingChange={(c) => updatePartProp(scope.id, "coupling", c)}
            onTriggerChange={(tr) => updatePartProp(scope.id, "trigger", tr)}
            onToggleFreeze={() => {
              setFrozenScopes((prev) => {
                if (prev[scope.id]) {
                  const next = { ...prev };
                  delete next[scope.id];
                  return next;
                }
                return { ...prev, [scope.id]: [...(live?.samples ?? [])] };
              });
            }}
            onClose={() => setExpandedScopeId(null)}
          />
        );
      })()}
    </section>
  );
}
