"use client";

import { Activity, Cpu, Gauge, Pause, Play, Plus, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import type { ScopeChannelSample } from "@/lib/sim/types";
import { useStudioStore } from "@/stores/useStudioStore";

interface LabInstrumentsDrawerProps {
  onQuickPlace: (typeId: string) => void;
  open: boolean;
  onToggleOpen: () => void;
}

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
    const y = height - 18 - norm * (height - 28);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  });
  return pts.join(" ");
}

/**
 * Interactive Hardware Debugging Lab Bench:
 * - 2-Channel Digital Oscilloscope (CH1/CH2 waveforms, V/div, Freeze, Vpp/Freq/Duty)
 * - 4-Channel Logic Analyzer (CH0-CH3 digital timing waves)
 * - Multi-Mode Digital Multimeter (V, mA, Ω, Continuity)
 * - Adjustable Benchtop DC Power Supply (0V - 12V + live mA load)
 */
export function LabInstrumentsDrawer({
  onQuickPlace,
  open,
  onToggleOpen,
}: LabInstrumentsDrawerProps) {
  const graph = useStudioStore((s) => s.graph);
  const simSnapshot = useStudioStore((s) => s.simSnapshot);
  const simulationState = useStudioStore((s) => s.simulationState);
  const updatePartProp = useStudioStore((s) => s.updatePartProp);

  const [voltsPerDiv, setVoltsPerDiv] = useState(2);
  const [scopeFrozen, setScopeFrozen] = useState(false);

  const instruments = useMemo(() => {
    const parts = graph?.parts ?? [];
    return {
      scopes: parts.filter((p) => p.type === "oscilloscope"),
      logics: parts.filter((p) => p.type === "logic_analyzer"),
      dmms: parts.filter((p) => p.type === "multimeter"),
      psus: parts.filter((p) => p.type === "bench_psu"),
    };
  }, [graph?.parts]);

  const totalCount =
    instruments.scopes.length +
    instruments.logics.length +
    instruments.dmms.length +
    instruments.psus.length;

  if (!open && totalCount === 0) return null;

  return (
    <section
      className="overflow-hidden rounded-xl border shadow-sm"
      style={{ backgroundColor: "#0b1120", borderColor: "var(--border)", color: "#e2e8f0" }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2 text-xs">
        <button
          type="button"
          onClick={onToggleOpen}
          className="inline-flex items-center gap-2 font-semibold text-slate-100 cursor-pointer"
        >
          <Activity className="h-4 w-4 text-cyan-400" />
          Lab Debugging Instruments
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
            {totalCount} active
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onQuickPlace("oscilloscope")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="h-3 w-3 text-yellow-400" />
            Oscilloscope
          </button>
          <button
            type="button"
            onClick={() => onQuickPlace("logic_analyzer")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="h-3 w-3 text-emerald-400" />
            Logic Analyzer
          </button>
          <button
            type="button"
            onClick={() => onQuickPlace("multimeter")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="h-3 w-3 text-sky-400" />
            Multimeter
          </button>
          <button
            type="button"
            onClick={() => onQuickPlace("bench_psu")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="h-3 w-3 text-rose-400" />
            Bench PSU
          </button>
        </div>
      </div>

      {open ? (
        totalCount === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400">
            Add an <strong className="text-slate-200">Oscilloscope</strong>,{" "}
            <strong className="text-slate-200">Logic Analyzer</strong>,{" "}
            <strong className="text-slate-200">Multimeter</strong>, or{" "}
            <strong className="text-slate-200">Bench PSU</strong> above, wire its probes to any
            breadboard net, and press <strong className="text-emerald-400">Simulate</strong>.
          </div>
        ) : (
          <div className="grid gap-3 p-3 md:grid-cols-2">
            {/* Oscilloscopes */}
            {instruments.scopes.map((scope) => {
              const live = simSnapshot.oscilloscopes[scope.id];
              const samples = scopeFrozen ? (live?.samples ?? []) : (live?.samples ?? []);
              const ch1Path = buildScopePath(samples, "ch1", 440, 140, voltsPerDiv);
              const ch2Path = buildScopePath(samples, "ch2", 440, 140, voltsPerDiv);

              return (
                <div
                  key={scope.id}
                  className="rounded-lg border border-slate-800 bg-slate-950 p-2.5"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold text-yellow-300">
                      {scope.label} · 2-Ch Oscilloscope
                    </span>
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

                  <svg
                    viewBox="0 0 440 140"
                    className="h-36 w-full rounded border border-slate-800 bg-[#050a14]"
                  >
                    {/* Graticule grid */}
                    {[35, 70, 105].map((y) => (
                      <line
                        key={`h-${y}`}
                        x1="0"
                        y1={y}
                        x2="440"
                        y2={y}
                        stroke="#1e293b"
                        strokeDasharray="3 3"
                      />
                    ))}
                    {[88, 176, 264, 352].map((x) => (
                      <line
                        key={`v-${x}`}
                        x1={x}
                        y1="0"
                        x2={x}
                        y2="140"
                        stroke="#1e293b"
                        strokeDasharray="3 3"
                      />
                    ))}
                    <line x1="0" y1="122" x2="440" y2="122" stroke="#334155" strokeWidth="1" />
                    {ch1Path ? (
                      <polyline fill="none" stroke="#facc15" strokeWidth="2" points={ch1Path} />
                    ) : null}
                    {ch2Path ? (
                      <polyline fill="none" stroke="#22d3ee" strokeWidth="2" points={ch2Path} />
                    ) : null}
                  </svg>

                  <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[10px]">
                    <div className="rounded bg-slate-900 px-2 py-1 text-yellow-300">
                      CH1:{" "}
                      {live?.ch1Stats
                        ? `${live.ch1Stats.min}..${live.ch1Stats.max}V · Vpp ${live.ch1Stats.vpp}V${
                            live.ch1Stats.freqHz ? ` · ${live.ch1Stats.freqHz}Hz` : ""
                          }${live.ch1Stats.dutyPct !== null ? ` (${live.ch1Stats.dutyPct}%)` : ""}`
                        : simulationState === "running"
                          ? "Wire CH1 probe"
                          : "Idle"}
                    </div>
                    <div className="rounded bg-slate-900 px-2 py-1 text-cyan-300">
                      CH2:{" "}
                      {live?.ch2Stats
                        ? `${live.ch2Stats.min}..${live.ch2Stats.max}V · Vpp ${live.ch2Stats.vpp}V${
                            live.ch2Stats.freqHz ? ` · ${live.ch2Stats.freqHz}Hz` : ""
                          }`
                        : simulationState === "running"
                          ? "Wire CH2 probe"
                          : "Idle"}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Logic Analyzers */}
            {instruments.logics.map((la) => {
              const samples = simSnapshot.logicAnalyzers[la.id]?.samples ?? [];
              const width = 440;
              return (
                <div
                  key={la.id}
                  className="rounded-lg border border-slate-800 bg-slate-950 p-2.5"
                >
                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-300">
                      <Cpu className="h-3.5 w-3.5" />
                      {la.label} · 4-Ch Logic Analyzer
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Threshold 2.0V
                    </span>
                  </div>

                  <svg
                    viewBox="0 0 440 140"
                    className="h-36 w-full rounded border border-slate-800 bg-[#050a14]"
                  >
                    {[0, 1, 2, 3].map((ch) => {
                      const baseLineY = 26 + ch * 32;
                      const pts: string[] = [];
                      samples.forEach((s, idx) => {
                        const x = (idx / Math.max(1, samples.length - 1)) * width;
                        const bit = s.channels[ch as 0 | 1 | 2 | 3];
                        const y = bit === 1 ? baseLineY - 14 : baseLineY;
                        if (idx > 0) {
                          const prevBit = samples[idx - 1]!.channels[ch as 0 | 1 | 2 | 3];
                          const prevY = prevBit === 1 ? baseLineY - 14 : baseLineY;
                          if (prevY !== y) pts.push(`${x.toFixed(1)},${prevY.toFixed(1)}`);
                        }
                        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
                      });
                      const latest = samples[samples.length - 1]?.channels[ch as 0 | 1 | 2 | 3] ?? 0;
                      return (
                        <g key={ch}>
                          <line
                            x1="0"
                            y1={baseLineY + 2}
                            x2={width}
                            y2={baseLineY + 2}
                            stroke="#1e293b"
                          />
                          <text
                            x="6"
                            y={baseLineY - 4}
                            fill="#94a3b8"
                            fontSize="9"
                            fontFamily="monospace"
                          >
                            CH{ch}:{latest}
                          </text>
                          {pts.length > 0 ? (
                            <polyline
                              fill="none"
                              stroke={latest === 1 ? "#34d399" : "#64748b"}
                              strokeWidth="2"
                              points={pts.join(" ")}
                            />
                          ) : null}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              );
            })}

            {/* Multi-Mode Multimeters */}
            {instruments.dmms.map((dmm) => {
              const mode = dmm.props?.mode ?? "DC Voltage";
              const reading = simSnapshot.multimeterReadings[dmm.id] ?? (simulationState === "running" ? "0.00 V" : "---");
              return (
                <div
                  key={dmm.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-950 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-sky-300">
                      <Gauge className="h-3.5 w-3.5" />
                      {dmm.label} · Multimeter
                    </span>
                    <select
                      value={mode}
                      onChange={(e) => updatePartProp(dmm.id, "mode", e.target.value)}
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-200"
                    >
                      <option value="DC Voltage">DC Voltage (V)</option>
                      <option value="Current">Current (mA)</option>
                      <option value="Resistance">Resistance (Ω)</option>
                      <option value="Continuity">Continuity</option>
                    </select>
                  </div>
                  <div className="my-2 rounded-md border border-emerald-900/60 bg-[#0d1f18] px-4 py-3 text-right font-mono text-2xl font-bold tracking-wider text-emerald-300">
                    {reading}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Connect <span className="text-red-400">V/Ω (+)</span> and{" "}
                    <span className="text-slate-300">COM (-)</span> probes across any component or rail.
                  </div>
                </div>
              );
            })}

            {/* Benchtop Power Supplies */}
            {instruments.psus.map((psu) => {
              const setVoltage = Number.parseFloat(psu.props?.voltage ?? "5") || 5;
              const state = simSnapshot.benchPsuStates[psu.id];
              return (
                <div
                  key={psu.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-950 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-rose-300">
                      <Zap className="h-3.5 w-3.5" />
                      {psu.label} · Bench DC PSU
                    </span>
                    {state?.overcurrent ? (
                      <span className="rounded bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        OVERCURRENT
                      </span>
                    ) : null}
                  </div>
                  <div className="my-2 flex items-baseline justify-between rounded-md border border-slate-800 bg-slate-900 px-3 py-2 font-mono">
                    <span className="text-xl font-bold text-amber-300">
                      {(state?.voltage ?? setVoltage).toFixed(2)} V
                    </span>
                    <span className="text-sm font-semibold text-cyan-300">
                      {state ? `${state.currentMa.toFixed(1)} mA` : "0.0 mA"}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-slate-300">
                    <span>Output:</span>
                    <input
                      type="range"
                      min="0"
                      max="12"
                      step="0.5"
                      value={setVoltage}
                      onChange={(e) => updatePartProp(psu.id, "voltage", `${e.target.value}V`)}
                      className="flex-1 accent-rose-500"
                    />
                    <span className="w-10 text-right font-mono">{setVoltage}V</span>
                  </label>
                </div>
              );
            })}
          </div>
        )
      ) : null}
    </section>
  );
}
