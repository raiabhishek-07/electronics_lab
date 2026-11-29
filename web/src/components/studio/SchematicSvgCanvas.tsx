"use client";

import { useMemo, useState } from "react";
import { getPartWorldPins } from "@/lib/circuit/pinGeometry";
import { createWireRouter, type PartBox } from "@/lib/circuit/wireRouter";
import { resolveEffectivePartDef } from "@/lib/components/registry";
import { useStudioStore } from "@/stores/useStudioStore";
import type { DezGraphicPrim, DezPartDef, DezPartInst, DezPoint } from "@/types/dez";

const LED_HEX_MAP: Record<string, string> = {
  Red: "#ef4444",
  Green: "#22c55e",
  Blue: "#3b82f6",
  Yellow: "#facc15",
  White: "#f8fafc",
};

function renderDezSchematicPrims(
  prims: readonly DezGraphicPrim[],
  part: DezPartInst,
  ledBrightness: number
) {
  const ledColorHex = LED_HEX_MAP[part.props?.color ?? "Red"] ?? "#ef4444";
  return prims.map((prim, idx) => {
    if (prim.k === "rect" && prim.a && prim.b) {
      const x = Math.min(prim.a[0], prim.b[0]);
      const y = Math.min(prim.a[1], prim.b[1]);
      const w = Math.abs(prim.b[0] - prim.a[0]);
      const h = Math.abs(prim.b[1] - prim.a[1]);
      return (
        <rect
          key={idx}
          x={x}
          y={y}
          width={w}
          height={h}
          rx={prim.r ?? 0}
          fill={prim.fill ?? "none"}
          stroke={prim.stroke ?? "none"}
          strokeWidth={prim.w ?? 0}
        />
      );
    }
    if (prim.k === "circle" && prim.c && prim.r !== undefined) {
      const fill =
        part.type === "led" && prim.tag === 1
          ? ledBrightness > 0.08
            ? ledColorHex
            : `${ledColorHex}44`
          : (prim.fill ?? "none");
      return (
        <circle
          key={idx}
          cx={prim.c[0]}
          cy={prim.c[1]}
          r={prim.r}
          fill={fill}
          stroke={prim.stroke ?? "none"}
          strokeWidth={prim.w ?? 0}
        />
      );
    }
    if (prim.k === "line" && prim.a && prim.b) {
      return (
        <line
          key={idx}
          x1={prim.a[0]}
          y1={prim.a[1]}
          x2={prim.b[0]}
          y2={prim.b[1]}
          stroke={prim.stroke ?? "#1e293b"}
          strokeWidth={prim.w ?? 10}
          strokeLinecap="round"
        />
      );
    }
    if (prim.k === "poly" && prim.pts && prim.pts.length >= 2) {
      const ptsAttr = prim.pts.map(([px, py]) => `${px},${py}`).join(" ");
      if (prim.fill) {
        return (
          <polygon
            key={idx}
            points={ptsAttr}
            fill={part.type === "led" && prim.tag === 1 ? ledColorHex : prim.fill}
            stroke={prim.stroke ?? "none"}
            strokeWidth={prim.w ?? 0}
            strokeLinejoin="round"
          />
        );
      }
      return (
        <polyline
          key={idx}
          points={ptsAttr}
          fill="none"
          stroke={prim.stroke ?? "#1e293b"}
          strokeWidth={prim.w ?? 10}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }
    if (prim.k === "text" && prim.at && prim.text) {
      const anchor = prim.align === 1 ? "middle" : prim.align === 2 ? "end" : "start";
      return (
        <text
          key={idx}
          x={prim.at[0]}
          y={prim.at[1]}
          fontSize={prim.size ?? 44}
          fontWeight={prim.bold ? 700 : 500}
          fill={prim.fill ?? "#1e293b"}
          textAnchor={anchor}
          dominantBaseline="central"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          {prim.text}
        </text>
      );
    }
    return null;
  });
}

function renderFallbackSchematicSymbol(part: DezPartInst, def: DezPartDef | undefined, brightness: number) {
  if (part.type === "resistor") {
    return (
      <g stroke="#1e293b" strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <line x1={0} y1={0} x2={90} y2={0} />
        <polyline points="90,0 115,-45 155,45 195,-45 235,45 275,-45 310,0" />
        <line x1={310} y1={0} x2={400} y2={0} />
        <text x={200} y={-75} fontSize={44} fill="#0f172a" stroke="none" textAnchor="middle" fontFamily="monospace">
          {part.label} {part.props?.resistance ?? ""}
        </text>
      </g>
    );
  }
  if (part.type === "led") {
    const hex = LED_HEX_MAP[part.props?.color ?? "Red"] ?? "#ef4444";
    return (
      <g stroke="#1e293b" strokeWidth={10} fill="none">
        <line x1={0} y1={0} x2={300} y2={0} />
        <polygon points="110,-55 110,55 200,0" fill={brightness > 0.08 ? hex : `${hex}44`} />
        <line x1={200} y1={-55} x2={200} y2={55} />
        <text x={150} y={-85} fontSize={42} fill="#0f172a" stroke="none" textAnchor="middle" fontFamily="monospace">
          {part.label}
        </text>
      </g>
    );
  }
  const pins = (def?.pins ?? []).flatMap((p) => (p.schematic ? [p.schematic] : p.breadboard ? [p.breadboard] : []));
  const minX = pins.length ? Math.min(...pins.map((p) => p[0])) - 60 : -60;
  const maxX = pins.length ? Math.max(...pins.map((p) => p[0])) + 60 : 300;
  const minY = pins.length ? Math.min(...pins.map((p) => p[1])) - 60 : -60;
  const maxY = pins.length ? Math.max(...pins.map((p) => p[1])) + 60 : 200;
  return (
    <g>
      <rect
        x={minX}
        y={minY}
        width={Math.max(140, maxX - minX)}
        height={Math.max(120, maxY - minY)}
        rx={16}
        fill="#f8fafc"
        stroke="#0f172a"
        strokeWidth={10}
      />
      <text
        x={(minX + maxX) / 2}
        y={(minY + maxY) / 2}
        fontSize={48}
        fontWeight={700}
        fill="#0f172a"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="monospace"
      >
        {part.label}
      </text>
    </g>
  );
}

/**
 * Interactive SVG Electrical Schematic viewer/inspector synchronized 1:1 with
 * `CircuitGraph`, Union-Find Netlist, and live MNA simulation voltages.
 */
export function SchematicSvgCanvas() {
  const graph = useStudioStore((s) => s.graph);
  const netlist = useStudioStore((s) => s.netlist);
  const selectedPartId = useStudioStore((s) => s.selectedPartId);
  const highlightedNetId = useStudioStore((s) => s.highlightedNetId);
  const hoveredPin = useStudioStore((s) => s.hoveredPin);
  const simSnapshot = useStudioStore((s) => s.simSnapshot);

  const selectPart = useStudioStore((s) => s.selectPart);
  const hoverPin = useStudioStore((s) => s.hoverPin);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number; px: number; py: number } | null>(null);

  const viewBox = useMemo(() => {
    if (!graph) return "-400 -400 2800 1800";
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const part of graph.parts) {
      const sch = part.views.schematic;
      if (!sch || sch.hidden) continue;
      minX = Math.min(minX, sch.at[0] - 400);
      minY = Math.min(minY, sch.at[1] - 400);
      maxX = Math.max(maxX, sch.at[0] + 1500);
      maxY = Math.max(maxY, sch.at[1] + 1400);
    }
    for (const w of graph.wires) {
      if (w.view !== "schematic") continue;
      for (const [wx, wy] of w.points) {
        minX = Math.min(minX, wx - 300);
        minY = Math.min(minY, wy - 300);
        maxX = Math.max(maxX, wx + 300);
        maxY = Math.max(maxY, wy + 300);
      }
    }
    if (!Number.isFinite(minX)) return "-400 -400 2800 1800";
    const baseW = Math.max(1200, maxX - minX);
    const baseH = Math.max(900, maxY - minY);
    const w = baseW / zoom;
    const h = baseH / zoom;
    const cx = minX + baseW / 2 - pan.x;
    const cy = minY + baseH / 2 - pan.y;
    return `${cx - w / 2} ${cy - h / 2} ${w} ${h}`;
  }, [graph, pan.x, pan.y, zoom]);

  const activeNetName = highlightedNetId
    ? netlist.nets.find((n) => n.id === highlightedNetId)?.name ?? null
    : null;
  const activeNetVoltage =
    highlightedNetId && simSnapshot.running ? simSnapshot.netVoltages[highlightedNetId] : undefined;

  // Auto-generate clean schematic wires from the unified netlist whenever
  // explicit `view === "schematic"` wires are absent (e.g. breadboard-wired circuits).
  const autoSchematicWires = useMemo(() => {
    if (!graph) return [];
    const hasExplicitSchWires = graph.wires.some(
      (w) => w.view === "schematic" && w.points.length >= 2
    );
    if (hasExplicitSchWires) return [];

    const pinPosMap = new Map<string, DezPoint>();
    const boxes: PartBox[] = [];
    let globalMinY = Infinity;
    let globalMaxY = -Infinity;

    for (const part of graph.parts) {
      const sch = part.views.schematic;
      if (!sch || sch.hidden || part.type === "breadboard" || part.type === "pcb_board") continue;
      const def = resolveEffectivePartDef(part.type, graph.library);
      const pins = getPartWorldPins(part, def, "schematic");
      for (const wp of pins) {
        pinPosMap.set(`${wp.partId}:${wp.pinId}`, wp.point);
      }
      if (pins.length > 0) {
        const minX = Math.min(...pins.map((p) => p.point[0])) - 50;
        const maxX = Math.max(...pins.map((p) => p.point[0])) + 50;
        const minY = Math.min(...pins.map((p) => p.point[1])) - 50;
        const maxY = Math.max(...pins.map((p) => p.point[1])) + 50;
        boxes.push({ minX, minY, maxX, maxY });
        if (minY < globalMinY) globalMinY = minY;
        if (maxY > globalMaxY) globalMaxY = maxY;
      }
    }

    if (!Number.isFinite(globalMinY)) globalMinY = -300;
    if (!Number.isFinite(globalMaxY)) globalMaxY = 500;
    const layout = { boxes, globalMinY, globalMaxY };
    const route = createWireRouter(layout);

    const partTypeById = new Map<number, string>();
    for (const part of graph.parts) {
      partTypeById.set(part.id, part.type);
    }

    const netWireColor = new Map<string, string>();
    for (const w of graph.wires) {
      const nId = netlist.wireToNetId[w.id];
      if (nId && w.color && !netWireColor.has(nId)) {
        netWireColor.set(nId, w.color);
      }
    }

    const result: Array<{ id: string; netId: string; points: DezPoint[]; color: string }> = [];
    let wireCounter = 0;

    for (const net of netlist.nets) {
      const schPts: DezPoint[] = [];
      let isVccNet = /^(VCC|5V|3V3|3\.3V|VUSB|VIN|\+V)$/i.test(net.name);
      let isGndNet = /^(GND|0V|MINUS)$/i.test(net.name);

      for (const ref of net.pins) {
        const pt = pinPosMap.get(`${ref.partId}:${ref.pinId}`);
        if (pt) schPts.push(pt);

        const pType = partTypeById.get(ref.partId);
        const pinLower = ref.pinId.toLowerCase();
        if (
          pinLower === "gnd" ||
          pinLower === "gnd1" ||
          pinLower === "gnd2" ||
          pinLower === "minus" ||
          pinLower === "vss" ||
          (pType === "timer555" && ref.pinId === "pin1")
        ) {
          isGndNet = true;
        }
        if (
          pinLower === "vcc" ||
          pinLower === "5v" ||
          pinLower === "3v3" ||
          pinLower === "3v3_1" ||
          pinLower === "vusb" ||
          pinLower === "plus" ||
          pinLower === "vdd" ||
          (pType === "timer555" && ref.pinId === "pin8")
        ) {
          isVccNet = true;
        }
      }
      if (schPts.length < 2) continue;

      const resolvedColor = isGndNet
        ? "#18181b"
        : isVccNet
          ? "#dc2626"
          : (netWireColor.get(net.id) ?? "#15803d");

      // Connect pins in nearest-neighbor chain for tidy schematic routing
      const remaining = [...schPts];
      let current = remaining.shift()!;
      while (remaining.length > 0) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < remaining.length; i++) {
          const d = Math.hypot(remaining[i]![0] - current[0], remaining[i]![1] - current[1]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        const next = remaining.splice(bestIdx, 1)[0]!;
        const routed = route(current, next, wireCounter++, isGndNet ? "#282828" : resolvedColor);
        result.push({
          id: `${net.id}-${wireCounter}`,
          netId: net.id,
          points: routed,
          color: resolvedColor,
        });
        current = next;
      }
    }

    return result;
  }, [graph, netlist.nets, netlist.wireToNetId]);

  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-xl border bg-white"
      style={{ borderColor: "var(--border)" }}
    >
      <svg
        viewBox={viewBox}
        className="h-full w-full select-none"
        onWheel={(e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.15 : 0.87;
          setZoom((z) => Math.min(4, Math.max(0.35, z * factor)));
        }}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) {
            selectPart(null);
            setDragging({ x: e.clientX, y: e.clientY, px: pan.x, py: pan.y });
          }
        }}
        onMouseMove={(e) => {
          if (!dragging) return;
          const dx = ((e.clientX - dragging.x) * 3.5) / zoom;
          const dy = ((e.clientY - dragging.y) * 3.5) / zoom;
          setPan({ x: dragging.px + dx, y: dragging.py + dy });
        }}
        onMouseUp={() => setDragging(null)}
        onMouseLeave={() => setDragging(null)}
      >
        <defs>
          <pattern id="schGrid" width="100" height="100" patternUnits="userSpaceOnUse">
            <circle cx="0" cy="0" r="3" fill="#cbd5e1" />
          </pattern>
        </defs>
        <rect x="-10000" y="-10000" width="20000" height="20000" fill="url(#schGrid)" />

        {/* Schematic Wires (explicit or auto-routed from breadboard netlist) */}
        {(graph?.wires ?? [])
          .filter((w) => w.view === "schematic" && w.points.length >= 2)
          .map((wire) => {
            const wNetId = netlist.wireToNetId[wire.id];
            const isHighlighted = Boolean(highlightedNetId && wNetId === highlightedNetId);
            const vNet = wNetId && simSnapshot.running ? simSnapshot.netVoltages[wNetId] : undefined;
            const stroke = isHighlighted
              ? "#10b981"
              : vNet !== undefined && vNet > 2.2
                ? "#dc2626"
                : "#15803d";
            const d = wire.points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
            return (
              <path
                key={wire.id}
                d={d}
                fill="none"
                stroke={stroke}
                strokeWidth={isHighlighted ? 22 : 14}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          })}

        {autoSchematicWires.map((wire) => {
          const isHighlighted = Boolean(highlightedNetId && wire.netId === highlightedNetId);
          const stroke = isHighlighted ? "#10b981" : wire.color;
          const d = wire.points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
          return (
            <path
              key={wire.id}
              d={d}
              fill="none"
              stroke={stroke}
              strokeWidth={isHighlighted ? 22 : 12}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}

        {/* Schematic Components */}
        {(graph?.parts ?? []).map((part) => {
          const sch = part.views.schematic;
          if (!sch || sch.hidden || !graph) return null;
          const def = resolveEffectivePartDef(part.type, graph.library);
          const prims = def?.graphics?.schematic;
          const isSelected = selectedPartId === part.id;
          const ledBrightness = simSnapshot.running ? (simSnapshot.ledStates[part.id]?.brightness ?? 0) : 0;
          const dmmReading = simSnapshot.running ? simSnapshot.multimeterReadings[part.id] : undefined;
          const worldPins = getPartWorldPins(part, def, "schematic");

          const flipX = sch.flip ? -1 : 1;
          const rot = sch.rot ?? 0;

          return (
            <g key={part.id}>
              <g
                transform={`translate(${sch.at[0]}, ${sch.at[1]}) rotate(${rot}) scale(${flipX}, 1)`}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  selectPart(part.id);
                }}
              >
                {prims && prims.length > 0
                  ? renderDezSchematicPrims(prims, part, ledBrightness)
                  : renderFallbackSchematicSymbol(part, def, ledBrightness)}

                {part.type === "led" && ledBrightness > 0.08 ? (
                  <circle
                    cx={150}
                    cy={0}
                    r={110}
                    fill={LED_HEX_MAP[part.props?.color ?? "Red"] ?? "#ef4444"}
                    fillOpacity={Math.min(0.45, ledBrightness * 0.35)}
                  />
                ) : null}

                {dmmReading ? (
                  <g transform="translate(0, -140)">
                    <rect x={-90} y={-40} width={280} height={80} rx={12} fill="#0f172a" />
                    <text
                      x={50}
                      y={2}
                      fontSize={42}
                      fontWeight={700}
                      fill="#34d399"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontFamily="monospace"
                    >
                      {dmmReading}
                    </text>
                  </g>
                ) : null}

                {isSelected ? (
                  <circle cx={0} cy={0} r={34} fill="none" stroke="#0284c7" strokeWidth={12} />
                ) : null}
              </g>

              {/* Interactive Schematic Pin Targets */}
              {worldPins.map((wp) => {
                const netId = netlist.pinToNetId[`${part.id}:${wp.pinId}`];
                const isHl = Boolean(highlightedNetId && netId === highlightedNetId);
                return (
                  <circle
                    key={`${part.id}-${wp.pinId}`}
                    cx={wp.point[0]}
                    cy={wp.point[1]}
                    r={isHl ? 24 : 15}
                    fill={isHl ? "#10b981" : "rgba(220, 38, 38, 0.25)"}
                    stroke={isHl ? "#059669" : "#b91c1c"}
                    strokeWidth={isHl ? 8 : 5}
                    className="cursor-crosshair"
                    onMouseEnter={() => hoverPin({ partId: part.id, pinId: wp.pinId })}
                    onMouseLeave={() => hoverPin(null)}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>

      {/* Schematic HUD */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-lg bg-slate-900/90 px-2.5 py-1 font-mono text-slate-200 ring-1 ring-slate-700">
          Schematic View (SVG) — scroll to zoom, drag background to pan
        </span>
        {hoveredPin ? (
          <span className="rounded-lg bg-emerald-950/95 px-2.5 py-1 font-mono text-emerald-300 ring-1 ring-emerald-500/50">
            Pin: {hoveredPin.pinId}
            {activeNetName ? ` · Net: ${activeNetName}` : ""}
            {activeNetVoltage !== undefined ? ` · ${activeNetVoltage.toFixed(2)} V` : ""}
          </span>
        ) : null}
      </div>
    </div>
  );
}
