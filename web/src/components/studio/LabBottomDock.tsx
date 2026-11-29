"use client";

import {
  Activity,
  ChevronDown,
  ChevronUp,
  Cpu,
  Gauge,
  Pause,
  Play,
  Plus,
  Send,
  Terminal,
  Trash2,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ScopeChannelSample } from "@/lib/sim/types";
import { useStudioStore } from "@/stores/useStudioStore";

type DockTab = "serial" | "plotter" | "scope" | "logic" | "dmm";

interface LabBottomDockProps {
  onQuickPlace: (typeId: string) => void;
}

const SERIES_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#f472b6"] as const;

function buildScopePath(
  samples: readonly ScopeChannelSample[],
  channel: "ch1" | "ch2",
  width: number,
  height: number,
  voltsPerDiv: number
): string {
  const maxVolts = voltsPerDiv * 2.5;
  const pts: string[] = [];
  samples.forEach((s, idx) => {
    const val = s[channel];
    if (val === null) return;
    const x = (idx / Math.max(1, samples.length - 1)) * width;
    const norm = Math.max(-0.5, Math.min(1.1, val / maxVolts));
    const y = height - 16 - norm * (height - 26);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  });
  return pts.join(" ");
}

/**
 * Unified VS Code-style Bottom Lab Dock shared across Circuit, Split, and IDE views:
 * - Serial Monitor (with TX input & baud rate)
 * - Serial Plotter (live multi-series telemetry)
 * - 2-Ch Digital Oscilloscope
 * - 4-Ch Logic Analyzer
 * - Multi-Mode Multimeter & Benchtop DC PSU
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
  const [scopeFrozen, setScopeFrozen] = useState(false);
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
                  const samples = scopeFrozen ? (live?.samples ?? []) : (live?.samples ?? []);
                  const ch1Path = buildScopePath(samples, "ch1", 440, 125, voltsPerDiv);
                  const ch2Path = buildScopePath(samples, "ch2", 440, 125, voltsPerDiv);
                  return (
                    <div key={scope.id} className="rounded-lg border border-slate-800 bg-[#050a14] p-2">
                      <div className="mb-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-mono font-bold text-yellow-300">{scope.label} · 2-Ch Scope</span>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={voltsPerDiv}
                            onChange={(e) => setVoltsPerDiv(Number(e.target.value))}
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px]"
                          >
                            <option value={1}>1 V/div</option>
                            <option value={2}>2 V/div</option>
                            <option value={5}>5 V/div</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setScopeFrozen((f) => !f)}
                            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                          >
                            {scopeFrozen ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                            {scopeFrozen ? "Resume" : "Hold"}
                          </button>
                        </div>
                      </div>
                      <svg viewBox="0 0 440 125" className="h-28 w-full rounded border border-slate-800">
                        {[31, 62, 93].map((y) => (
                          <line key={y} x1="0" y1={y} x2="440" y2={y} stroke="#1e293b" strokeDasharray="3 3" />
                        ))}
                        {ch1Path ? <polyline fill="none" stroke="#facc15" strokeWidth="2" points={ch1Path} /> : null}
                        {ch2Path ? <polyline fill="none" stroke="#22d3ee" strokeWidth="2" points={ch2Path} /> : null}
                      </svg>
                      <div className="mt-1.5 grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                        <div className="rounded bg-slate-900 px-2 py-0.5 text-yellow-300">
                          CH1: {live?.ch1Stats ? `${live.ch1Stats.min}..${live.ch1Stats.max}V · Vpp ${live.ch1Stats.vpp}V` : "Wire CH1"}
                        </div>
                        <div className="rounded bg-slate-900 px-2 py-0.5 text-cyan-300">
                          CH2: {live?.ch2Stats ? `${live.ch2Stats.min}..${live.ch2Stats.max}V · Vpp ${live.ch2Stats.vpp}V` : "Wire CH2"}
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
                Click <strong className="mx-1 text-emerald-300">+ Logic</strong> above to place a 4-Channel Logic Analyzer.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {instruments.logics.map((la) => {
                  const samples = simSnapshot.logicAnalyzers[la.id]?.samples ?? [];
                  return (
                    <div key={la.id} className="rounded-lg border border-slate-800 bg-[#050a14] p-2">
                      <div className="mb-1 flex items-center justify-between font-mono text-[11px] font-bold text-emerald-300">
                        <span>{la.label} · 4-Ch Logic</span>
                        <span className="text-[10px] font-normal text-slate-400">2.0V Logic Threshold</span>
                      </div>
                      <svg viewBox="0 0 440 124" className="h-28 w-full">
                        {[0, 1, 2, 3].map((ch) => {
                          const baseY = 24 + ch * 28;
                          const pts: string[] = [];
                          samples.forEach((s, idx) => {
                            const x = (idx / Math.max(1, samples.length - 1)) * 440;
                            const bit = s.channels[ch as 0 | 1 | 2 | 3];
                            const y = bit === 1 ? baseY - 12 : baseY;
                            if (idx > 0) {
                              const prevY = samples[idx - 1]!.channels[ch as 0 | 1 | 2 | 3] === 1 ? baseY - 12 : baseY;
                              if (prevY !== y) pts.push(`${x.toFixed(1)},${prevY.toFixed(1)}`);
                            }
                            pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
                          });
                          const latest = samples[samples.length - 1]?.channels[ch as 0 | 1 | 2 | 3] ?? 0;
                          return (
                            <g key={ch}>
                              <text x="4" y={baseY - 2} fill="#94a3b8" fontSize="9" fontFamily="monospace">
                                CH{ch}:{latest}
                              </text>
                              {pts.length > 0 ? (
                                <polyline fill="none" stroke={latest === 1 ? "#34d399" : "#64748b"} strokeWidth="2" points={pts.join(" ")} />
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
          ) : instruments.dmms.length + instruments.psus.length === 0 ? (
            <div className="flex h-28 items-center justify-center text-xs text-slate-400">
              Click <strong className="mx-1 text-sky-300">+ DMM</strong> or{" "}
              <strong className="mx-1 text-rose-300">+ PSU</strong> above to add bench measurement or variable power.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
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
                        <option value="Current">Current (mA)</option>
                        <option value="Resistance">Resistance (Ω)</option>
                        <option value="Continuity">Continuity</option>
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
                const state = simSnapshot.benchPsuStates[psu.id];
                return (
                  <div key={psu.id} className="rounded-lg border border-slate-800 bg-[#050a14] p-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Zap className="h-3.5 w-3.5" />
                        {psu.label} · Bench PSU
                      </span>
                      <span className="font-mono text-cyan-300">
                        {state ? `${state.currentMa.toFixed(1)} mA` : "0.0 mA"}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs">
                      <span className="font-mono text-amber-300">{(state?.voltage ?? setV).toFixed(1)}V</span>
                      <input
                        type="range"
                        min="0"
                        max="12"
                        step="0.5"
                        value={setV}
                        onChange={(e) => updatePartProp(psu.id, "voltage", `${e.target.value}V`)}
                        className="flex-1 accent-rose-500"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
