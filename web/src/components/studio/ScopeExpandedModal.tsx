"use client";

import { Minimize2, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useMemo, useState } from "react";
import type { ScopeChannelSample, ScopeChannelStats } from "@/lib/sim/types";

export function parseTimebaseMsPerDiv(timebase: string): number {
  const n = Number.parseFloat(timebase);
  return Number.isFinite(n) && n > 0 ? n : 50;
}

/**
 * Slices rolling samples to the configured timebase window (10 divisions wide)
 * and aligns the start to a Rising or Falling trigger crossing when enabled.
 */
export function processScopeWindow(
  samples: readonly ScopeChannelSample[],
  timebase: string,
  trigger: string,
  horizontalZoom = 1
): ScopeChannelSample[] {
  if (samples.length < 2) return [...samples];
  const msPerDiv = parseTimebaseMsPerDiv(timebase) / Math.max(0.25, horizontalZoom);
  const windowMs = msPerDiv * 10;
  const latestT = samples[samples.length - 1]!.timeMs;
  const minT = latestT - windowMs;

  let windowed = samples.filter((s) => s.timeMs >= minT);
  if (windowed.length < 2) windowed = samples.slice(-2);

  if (trigger === "Rising" || trigger === "Falling") {
    const vals = windowed.map((s) => s.ch1 ?? s.ch2).filter((v): v is number => v !== null);
    if (vals.length >= 4) {
      const mid = (Math.min(...vals) + Math.max(...vals)) / 2;
      const trigIdx = windowed.findIndex((s, i) => {
        if (i === 0) return false;
        const prev = windowed[i - 1]!.ch1 ?? windowed[i - 1]!.ch2;
        const curr = s.ch1 ?? s.ch2;
        if (prev === null || curr === null) return false;
        return trigger === "Rising" ? prev < mid && curr >= mid : prev > mid && curr <= mid;
      });
      if (trigIdx > 0 && trigIdx < windowed.length - 2) {
        windowed = windowed.slice(trigIdx);
      }
    }
  }

  return windowed;
}

export function buildScopePath(
  samples: readonly ScopeChannelSample[],
  channel: "ch1" | "ch2",
  width: number,
  height: number,
  voltsPerDiv: number,
  acCoupled = false
): string {
  if (samples.length < 2) return "";
  const maxVolts = voltsPerDiv * 3;
  let dcOffset = 0;
  if (acCoupled) {
    const valid = samples.map((s) => s[channel]).filter((v): v is number => v !== null);
    if (valid.length > 0) {
      dcOffset = valid.reduce((a, b) => a + b, 0) / valid.length;
    }
  }
  const t0 = samples[0]!.timeMs;
  const span = Math.max(1, samples[samples.length - 1]!.timeMs - t0);
  const midY = height / 2;
  const pxPerVolt = (height * 0.42) / maxVolts;

  const pts: string[] = [];
  samples.forEach((s) => {
    const raw = s[channel];
    if (raw === null) return;
    const val = raw - dcOffset;
    const x = ((s.timeMs - t0) / span) * width;
    const y = Math.max(8, Math.min(height - 8, midY - val * pxPerVolt));
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  });
  return pts.join(" ");
}

interface ScopeExpandedModalProps {
  readonly label: string;
  readonly samples: readonly ScopeChannelSample[];
  readonly ch1Stats: ScopeChannelStats | null;
  readonly ch2Stats: ScopeChannelStats | null;
  readonly ch1Visible: boolean;
  readonly ch2Visible: boolean;
  readonly voltsPerDiv: number;
  readonly timebase: string;
  readonly coupling: string;
  readonly trigger: string;
  readonly frozen: boolean;
  readonly onToggleCh1: () => void;
  readonly onToggleCh2: () => void;
  readonly onVoltsPerDivChange: (v: number) => void;
  readonly onTimebaseChange: (tb: string) => void;
  readonly onCouplingChange: (c: string) => void;
  readonly onTriggerChange: (tr: string) => void;
  readonly onToggleFreeze: () => void;
  readonly onClose: () => void;
}

export function ScopeExpandedModal({
  label,
  samples,
  ch1Stats,
  ch2Stats,
  ch1Visible,
  ch2Visible,
  voltsPerDiv,
  timebase,
  coupling,
  trigger,
  frozen,
  onToggleCh1,
  onToggleCh2,
  onVoltsPerDivChange,
  onTimebaseChange,
  onCouplingChange,
  onTriggerChange,
  onToggleFreeze,
  onClose,
}: ScopeExpandedModalProps) {
  const [hZoom, setHZoom] = useState(1);
  const [markersOn, setMarkersOn] = useState(true);
  const [m1Ratio, setM1Ratio] = useState(0.25);
  const [m2Ratio, setM2Ratio] = useState(0.75);
  const [draggingMarker, setDraggingMarker] = useState<1 | 2 | null>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  const windowed = useMemo(
    () => processScopeWindow(samples, timebase, trigger, hZoom),
    [samples, timebase, trigger, hZoom]
  );

  const acCoupled = coupling === "AC";
  const width = 960;
  const height = 420;
  const ch1Path = ch1Visible ? buildScopePath(windowed, "ch1", width, height, voltsPerDiv, acCoupled) : "";
  const ch2Path = ch2Visible ? buildScopePath(windowed, "ch2", width, height, voltsPerDiv, acCoupled) : "";

  const sampleAtRatio = (ratio: number): ScopeChannelSample | null => {
    if (windowed.length === 0) return null;
    const idx = Math.max(0, Math.min(windowed.length - 1, Math.round(ratio * (windowed.length - 1))));
    return windowed[idx] ?? null;
  };

  const m1Sample = sampleAtRatio(m1Ratio);
  const m2Sample = sampleAtRatio(m2Ratio);
  const hoverSample = hoverRatio !== null ? sampleAtRatio(hoverRatio) : null;

  const deltaT = m1Sample && m2Sample ? Math.abs(m2Sample.timeMs - m1Sample.timeMs) : 0;
  const markerFreq = deltaT > 0.5 ? 1000 / deltaT : null;
  const deltaV1 =
    m1Sample?.ch1 !== null && m1Sample?.ch1 !== undefined && m2Sample?.ch1 !== null && m2Sample?.ch1 !== undefined
      ? m2Sample.ch1 - m1Sample.ch1
      : null;
  const deltaV2 =
    m1Sample?.ch2 !== null && m1Sample?.ch2 !== undefined && m2Sample?.ch2 !== null && m2Sample?.ch2 !== undefined
      ? m2Sample.ch2 - m1Sample.ch2
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${label} Full Screen Oscilloscope`}
    >
      <div className="flex h-[88vh] w-full max-w-6xl flex-col gap-3 rounded-2xl border border-slate-700 bg-[#050a14] p-4 text-slate-100 shadow-2xl">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-sm font-bold text-yellow-300">
              {label} · Full-Screen Digital Oscilloscope
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
              Zoom {hZoom.toFixed(1)}×
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={onToggleCh1}
              className={`cursor-pointer rounded border px-2 py-1 font-mono text-[11px] ${
                ch1Visible ? "border-yellow-500/60 bg-yellow-500/15 text-yellow-300" : "border-slate-700 bg-slate-900 text-slate-500"
              }`}
            >
              CH1
            </button>
            <button
              type="button"
              onClick={onToggleCh2}
              className={`cursor-pointer rounded border px-2 py-1 font-mono text-[11px] ${
                ch2Visible ? "border-cyan-500/60 bg-cyan-500/15 text-cyan-300" : "border-slate-700 bg-slate-900 text-slate-500"
              }`}
            >
              CH2
            </button>
            <select
              value={voltsPerDiv}
              onChange={(e) => onVoltsPerDivChange(Number(e.target.value))}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px]"
            >
              <option value={0.5}>0.5 V/div</option>
              <option value={1}>1 V/div</option>
              <option value={2}>2 V/div</option>
              <option value={5}>5 V/div</option>
            </select>
            <select
              value={timebase}
              onChange={(e) => onTimebaseChange(e.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px]"
            >
              <option value="10ms/div">10ms/div</option>
              <option value="25ms/div">25ms/div</option>
              <option value="50ms/div">50ms/div</option>
              <option value="100ms/div">100ms/div</option>
              <option value="500ms/div">500ms/div</option>
            </select>
            <select
              value={coupling}
              onChange={(e) => onCouplingChange(e.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px]"
            >
              <option value="DC">DC</option>
              <option value="AC">AC</option>
            </select>
            <select
              value={trigger}
              onChange={(e) => onTriggerChange(e.target.value)}
              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px]"
            >
              <option value="Auto">Auto</option>
              <option value="Rising">Rising</option>
              <option value="Falling">Falling</option>
            </select>
            <button
              type="button"
              onClick={() => setHZoom((z) => Math.min(8, Number((z * 1.5).toFixed(2))))}
              title="Zoom In Time"
              className="cursor-pointer rounded border border-slate-700 bg-slate-900 p-1.5 hover:bg-slate-800"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setHZoom((z) => Math.max(0.5, Number((z / 1.5).toFixed(2))))}
              title="Zoom Out Time"
              className="cursor-pointer rounded border border-slate-700 bg-slate-900 p-1.5 hover:bg-slate-800"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setHZoom(1)}
              title="Reset Zoom"
              className="cursor-pointer rounded border border-slate-700 bg-slate-900 p-1.5 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMarkersOn((m) => !m)}
              className={`cursor-pointer rounded border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                markersOn ? "border-fuchsia-500/60 bg-fuchsia-500/15 text-fuchsia-300" : "border-slate-700 bg-slate-900 text-slate-400"
              }`}
            >
              Markers {markersOn ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={onToggleFreeze}
              className={`inline-flex cursor-pointer items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-bold ${
                frozen ? "border-amber-500 bg-amber-500/20 text-amber-300" : "border-slate-700 bg-slate-900 text-slate-200"
              }`}
            >
              {frozen ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {frozen ? "Resume" : "Hold"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-600 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-700"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              Close
            </button>
          </div>
        </div>

        {/* Main SVG Graticule + Interactive Markers */}
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-800 bg-[#030712]">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            className="h-full w-full cursor-crosshair select-none"
            onWheel={(e) => {
              e.preventDefault();
              setHZoom((z) =>
                e.deltaY < 0
                  ? Math.min(8, Number((z * 1.25).toFixed(2)))
                  : Math.max(0.5, Number((z / 1.25).toFixed(2)))
              );
            }}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
              setHoverRatio(ratio);
              if (draggingMarker === 1) setM1Ratio(ratio);
              if (draggingMarker === 2) setM2Ratio(ratio);
            }}
            onMouseUp={() => setDraggingMarker(null)}
            onMouseLeave={() => {
              setDraggingMarker(null);
              setHoverRatio(null);
            }}
          >
            {/* 10x6 Graticule */}
            {Array.from({ length: 9 }, (_, i) => ((i + 1) * width) / 10).map((x) => (
              <line key={`vx-${x}`} x1={x} y1={0} x2={x} y2={height} stroke="#1e293b" strokeDasharray="3 4" />
            ))}
            {Array.from({ length: 5 }, (_, i) => ((i + 1) * height) / 6).map((y) => (
              <line
                key={`hy-${y}`}
                x1={0}
                y1={y}
                x2={width}
                y2={y}
                stroke={Math.abs(y - height / 2) < 2 ? "#334155" : "#1e293b"}
                strokeDasharray={Math.abs(y - height / 2) < 2 ? undefined : "3 4"}
              />
            ))}

            {ch1Path ? <polyline fill="none" stroke="#facc15" strokeWidth="2.4" points={ch1Path} /> : null}
            {ch2Path ? <polyline fill="none" stroke="#22d3ee" strokeWidth="2.4" points={ch2Path} /> : null}

            {/* Hover crosshair */}
            {hoverRatio !== null ? (
              <line
                x1={hoverRatio * width}
                y1={0}
                x2={hoverRatio * width}
                y2={height}
                stroke="#475569"
                strokeDasharray="2 2"
              />
            ) : null}

            {/* Draggable M1 & M2 Markers */}
            {markersOn ? (
              <>
                <g
                  className="cursor-ew-resize"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setDraggingMarker(1);
                  }}
                >
                  <line x1={m1Ratio * width} y1={0} x2={m1Ratio * width} y2={height} stroke="#e879f9" strokeWidth="2" strokeDasharray="5 3" />
                  <rect x={m1Ratio * width - 14} y={6} width={28} height={18} rx={4} fill="#a21caf" />
                  <text x={m1Ratio * width} y={18} textAnchor="middle" fontSize="11" fontWeight="bold" fill="#ffffff" fontFamily="monospace">
                    M1
                  </text>
                </g>
                <g
                  className="cursor-ew-resize"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setDraggingMarker(2);
                  }}
                >
                  <line x1={m2Ratio * width} y1={0} x2={m2Ratio * width} y2={height} stroke="#fb923c" strokeWidth="2" strokeDasharray="5 3" />
                  <rect x={m2Ratio * width - 14} y={6} width={28} height={18} rx={4} fill="#c2410c" />
                  <text x={m2Ratio * width} y={18} textAnchor="middle" fontSize="11" fontWeight="bold" fill="#ffffff" fontFamily="monospace">
                    M2
                  </text>
                </g>
              </>
            ) : null}
          </svg>

          {hoverSample ? (
            <div className="pointer-events-none absolute right-3 top-3 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 font-mono text-[11px] text-slate-200">
              t = {hoverSample.timeMs.toFixed(0)} ms
              {hoverSample.ch1 !== null ? ` · CH1: ${hoverSample.ch1.toFixed(2)}V` : ""}
              {hoverSample.ch2 !== null ? ` · CH2: ${hoverSample.ch2.toFixed(2)}V` : ""}
            </div>
          ) : null}
        </div>

        {/* Bottom Measurement & Marker Telemetry Bar */}
        <div className="grid gap-2 font-mono text-[11px] sm:grid-cols-3">
          <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-yellow-300">
            <strong>CH1:</strong>{" "}
            {ch1Stats
              ? `${ch1Stats.min}..${ch1Stats.max}V · Vpp ${ch1Stats.vpp}V${ch1Stats.freqHz ? ` · ${ch1Stats.freqHz}Hz` : ""}`
              : "Not wired"}
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-cyan-300">
            <strong>CH2:</strong>{" "}
            {ch2Stats
              ? `${ch2Stats.min}..${ch2Stats.max}V · Vpp ${ch2Stats.vpp}V${ch2Stats.freqHz ? ` · ${ch2Stats.freqHz}Hz` : ""}`
              : "Not wired"}
          </div>
          <div className="rounded-lg border border-fuchsia-900/60 bg-slate-900 px-3 py-2 text-fuchsia-300">
            {markersOn
              ? `ΔT: ${deltaT.toFixed(0)}ms${markerFreq ? ` (${markerFreq.toFixed(1)}Hz)` : ""}${
                  deltaV1 !== null ? ` · ΔV1: ${deltaV1.toFixed(2)}V` : ""
                }${deltaV2 !== null ? ` · ΔV2: ${deltaV2.toFixed(2)}V` : ""}`
              : "Markers disabled"}
          </div>
        </div>
      </div>
    </div>
  );
}
