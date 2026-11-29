"use client";

import { Activity, ChevronDown, ChevronUp, Send, Terminal, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStudioStore } from "@/stores/useStudioStore";

interface SerialMonitorDrawerProps {
  activeMcuId: number | null;
}

const SERIES_COLORS = ["#38bdf8", "#34d399", "#fbbf24", "#f472b6"] as const;

/**
 * Integrated Serial Monitor + Serial Plotter drawer inside the Blockly/Monaco IDE.
 * Supports live TX input (`Serial.available()` / `Serial.read()` / `Serial.readString()`)
 * and automatic multi-series SVG plotting for numeric telemetry.
 */
export function SerialMonitorDrawer({ activeMcuId }: SerialMonitorDrawerProps) {
  const simSnapshot = useStudioStore((s) => s.simSnapshot);
  const simulationState = useStudioStore((s) => s.simulationState);
  const sendSerialInput = useStudioStore((s) => s.sendSerialInput);
  const startSimulation = useStudioStore((s) => s.startSimulation);

  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<"monitor" | "plotter">("monitor");
  const [baud, setBaud] = useState("9600");
  const [autoScroll, setAutoScroll] = useState(true);
  const [clearedAtCount, setClearedAtCount] = useState(0);
  const [txInput, setTxInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const effectiveClearOffset =
    clearedAtCount > simSnapshot.serialLogs.length ? 0 : clearedAtCount;

  const visibleLogs = useMemo(
    () => simSnapshot.serialLogs.slice(effectiveClearOffset),
    [effectiveClearOffset, simSnapshot.serialLogs]
  );

  useEffect(() => {
    if (autoScroll && open && tab === "monitor" && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [autoScroll, open, tab, visibleLogs.length]);

  const handleSend = () => {
    const trimmed = txInput;
    if (!trimmed.trim()) return;
    if (simulationState !== "running") {
      startSimulation();
    }
    sendSerialInput(activeMcuId, `${trimmed}\n`);
    setTxInput("");
  };

  // Compute SVG polyline points for Serial Plotter
  const plotSvg = useMemo(() => {
    const samples = simSnapshot.serialPlotSamples;
    if (samples.length < 2) return null;
    const width = 480;
    const height = 110;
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

  return (
    <div className="border-t bg-slate-950 text-slate-100" style={{ borderColor: "var(--border)" }}>
      {/* Drawer Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-3 py-1.5 text-[11px]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-200 cursor-pointer"
          >
            {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <Terminal className="h-3.5 w-3.5 text-sky-400" />
            Serial
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {visibleLogs.length}
            </span>
          </button>

          <div className="flex items-center rounded-md border border-slate-800 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => {
                setTab("monitor");
                setOpen(true);
              }}
              className={`rounded px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                tab === "monitor" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Monitor
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("plotter");
                setOpen(true);
              }}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                tab === "plotter" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Activity className="h-3 w-3" />
              Plotter
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
            Auto-scroll
          </label>
          <button
            type="button"
            onClick={() => setClearedAtCount(simSnapshot.serialLogs.length)}
            title="Clear console"
            className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        </div>
      </div>

      {open ? (
        tab === "monitor" ? (
          <div className="flex flex-col">
            <div
              ref={scrollRef}
              className="h-28 overflow-y-auto px-3 py-2 font-mono text-[11px] leading-relaxed"
            >
              {visibleLogs.length === 0 ? (
                <div className="text-slate-500">
                  {simulationState === "running"
                    ? "Listening on USB Serial... Print values with Serial.println() or send input below."
                    : "Press Simulate to stream Serial.print() / Serial.println() output here."}
                </div>
              ) : (
                visibleLogs.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.startsWith("[TX]") ? "text-amber-300" : "text-emerald-300"
                    }
                  >
                    {line}
                  </div>
                ))
              )}
            </div>

            {/* TX Input Bar */}
            <div className="flex items-center gap-1.5 border-t border-slate-800 bg-slate-900/70 px-2.5 py-1.5">
              <input
                type="text"
                value={txInput}
                onChange={(e) => setTxInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSend();
                }}
                placeholder="Send message to Serial.read() / Serial.readString()..."
                className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-slate-100 placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={handleSend}
                className="inline-flex items-center gap-1 rounded bg-sky-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500 cursor-pointer"
              >
                <Send className="h-3 w-3" />
                Send
              </button>
            </div>
          </div>
        ) : (
          <div className="p-2.5">
            {plotSvg ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span>
                    Range: {plotSvg.minVal.toFixed(1)} .. {plotSvg.maxVal.toFixed(1)}
                  </span>
                  <div className="flex items-center gap-3">
                    {plotSvg.polylines.map((pl, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: pl.color }}
                        />
                        CH{idx + 1}: {pl.latest !== undefined ? pl.latest.toFixed(1) : "—"}
                      </span>
                    ))}
                  </div>
                </div>
                <svg
                  viewBox={`0 0 ${plotSvg.width} ${plotSvg.height}`}
                  className="h-28 w-full rounded border border-slate-800 bg-slate-900/80"
                  preserveAspectRatio="none"
                >
                  <line x1="0" y1="27.5" x2={plotSvg.width} y2="27.5" stroke="#1e293b" strokeDasharray="4 4" />
                  <line x1="0" y1="55" x2={plotSvg.width} y2="55" stroke="#1e293b" strokeDasharray="4 4" />
                  <line x1="0" y1="82.5" x2={plotSvg.width} y2="82.5" stroke="#1e293b" strokeDasharray="4 4" />
                  {plotSvg.polylines.map((pl, idx) => (
                    <polyline
                      key={idx}
                      fill="none"
                      stroke={pl.color}
                      strokeWidth="2"
                      points={pl.points}
                    />
                  ))}
                </svg>
              </div>
            ) : (
              <div className="flex h-28 items-center justify-center font-mono text-[11px] text-slate-500">
                Print numeric telemetry (e.g. Serial.println(analogRead(A0))) during simulation to plot live curves.
              </div>
            )}
          </div>
        )
      ) : null}
    </div>
  );
}
