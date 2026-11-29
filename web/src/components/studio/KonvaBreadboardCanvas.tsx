"use client";

import type KonvaTypes from "konva";
import { useEffect, useRef, useState } from "react";
import { getPartWorldPins, type WorldPinPosition } from "@/lib/circuit/pinGeometry";
import { getComponentManifest, resolveEffectivePartDef } from "@/lib/components/registry";
import { getResistorColorBands } from "@/lib/components/resistorBands";
import { useStudioStore } from "@/stores/useStudioStore";
import type { DezGraphicPrim, DezPartDef, DezPartInst, DezPoint } from "@/types/dez";

/** Screen scale: 100 mils (1 breadboard pitch) = 18 world pixels at zoom 1. */
const PX_PER_MIL = 0.18;
const GRID_MILS = 100;

function milToPx(mils: number): number {
  return mils * PX_PER_MIL;
}

function pxToMil(px: number): number {
  return px / PX_PER_MIL;
}

const LED_HEX_MAP: Record<string, string> = {
  Red: "#ef4444",
  Green: "#22c55e",
  Blue: "#3b82f6",
  Yellow: "#facc15",
  White: "#f8fafc",
};

interface KonvaBreadboardCanvasProps {
  fitSignal?: number;
}

/**
 * Hardware-accelerated Konva.js 2D breadboard & circuit canvas synchronized
 * with Zustand `studioStore` and the TypeScript Union-Find netlist engine.
 */
export function KonvaBreadboardCanvas({ fitSignal = 0 }: KonvaBreadboardCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<KonvaTypes.Stage | null>(null);
  const gridLayerRef = useRef<KonvaTypes.Layer | null>(null);
  const boardLayerRef = useRef<KonvaTypes.Layer | null>(null);
  const partsLayerRef = useRef<KonvaTypes.Layer | null>(null);
  const wiresLayerRef = useRef<KonvaTypes.Layer | null>(null);
  const overlayLayerRef = useRef<KonvaTypes.Layer | null>(null);
  const [Konva, setKonva] = useState<typeof KonvaTypes | null>(null);
  const [canvasError, setCanvasError] = useState<string | null>(null);
  const svgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [svgTick, setSvgTick] = useState(0);

  const graph = useStudioStore((s) => s.graph);
  const netlist = useStudioStore((s) => s.netlist);
  const toolMode = useStudioStore((s) => s.toolMode);
  const wireColor = useStudioStore((s) => s.wireColor);
  const selectedPartId = useStudioStore((s) => s.selectedPartId);
  const selectedWireId = useStudioStore((s) => s.selectedWireId);
  const updateWirePoints = useStudioStore((s) => s.updateWirePoints);
  const highlightedNetId = useStudioStore((s) => s.highlightedNetId);
  const hoveredPin = useStudioStore((s) => s.hoveredPin);
  const simSnapshot = useStudioStore((s) => s.simSnapshot);
  const pressedPartIds = useStudioStore((s) => s.pressedPartIds);

  const selectPart = useStudioStore((s) => s.selectPart);
  const selectWire = useStudioStore((s) => s.selectWire);
  const hoverPin = useStudioStore((s) => s.hoverPin);
  const movePart = useStudioStore((s) => s.movePart);
  const addWire = useStudioStore((s) => s.addWire);
  const rotatePart = useStudioStore((s) => s.rotatePart);
  const updatePartProp = useStudioStore((s) => s.updatePartProp);
  const deletePart = useStudioStore((s) => s.deletePart);
  const deleteWire = useStudioStore((s) => s.deleteWire);
  const togglePressedPart = useStudioStore((s) => s.togglePressedPart);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const [wireDraftStart, setWireDraftStart] = useState<WorldPinPosition | null>(null);
  const activeWireStart = toolMode === "wire" ? wireDraftStart : null;
  const wireDraftRef = useRef<KonvaTypes.Line | null>(null);
  const worldPinPositionsRef = useRef<WorldPinPosition[]>([]);

  // Load Konva purely on the browser client without Next.js dynamic component suspense traps
  useEffect(() => {
    let cancelled = false;
    import("konva")
      .then((mod) => {
        if (cancelled) return;
        const resolved = (mod.default ?? mod) as typeof KonvaTypes;
        setKonva(() => resolved);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setCanvasError(
          err instanceof Error ? err.message : "Failed to initialize 2D Konva engine."
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Keyboard shortcuts (Delete, Rotate, Undo/Redo, Escape)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "Escape") {
        setWireDraftStart(null);
        selectPart(null);
        selectWire(null);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }

      if (e.key.toLowerCase() === "r" && selectedPartId !== null) {
        e.preventDefault();
        rotatePart(selectedPartId, "breadboard");
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedPartId !== null) {
          e.preventDefault();
          deletePart(selectedPartId);
        } else if (selectedWireId !== null) {
          e.preventDefault();
          deleteWire(selectedWireId);
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deletePart, deleteWire, redo, rotatePart, selectPart, selectWire, selectedPartId, selectedWireId, undo]);

  // Initialize Konva Stage once
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !Konva) return;

    const stage = new Konva.Stage({
      container,
      width: container.clientWidth || 900,
      height: container.clientHeight || 560,
      draggable: true,
    });

    const gridLayer = new Konva.Layer({ listening: false });
    const boardLayer = new Konva.Layer();
    const partsLayer = new Konva.Layer();
    const wiresLayer = new Konva.Layer();
    const overlayLayer = new Konva.Layer({ listening: false });

    stage.add(gridLayer, boardLayer, partsLayer, wiresLayer, overlayLayer);
    stage.position({ x: 80, y: 80 });
    stage.scale({ x: 0.9, y: 0.9 });

    stageRef.current = stage;
    gridLayerRef.current = gridLayer;
    boardLayerRef.current = boardLayer;
    partsLayerRef.current = partsLayer;
    wiresLayerRef.current = wiresLayer;
    overlayLayerRef.current = overlayLayer;

    stage.on("click tap", (e) => {
      if (e.target === stage) {
        selectPart(null);
        selectWire(null);
      }
    });

    stage.on("wheel", (e) => {
      e.evt.preventDefault();
      const oldScale = stage.scaleX();
      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      const mousePointTo = {
        x: (pointer.x - stage.x()) / oldScale,
        y: (pointer.y - stage.y()) / oldScale,
      };
      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const factor = 1.12;
      const newScale = Math.min(3.5, Math.max(0.22, direction > 0 ? oldScale * factor : oldScale / factor));

      stage.scale({ x: newScale, y: newScale });
      stage.position({
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      });
    });

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      stage.size({
        width: Math.max(300, Math.floor(entry.contentRect.width)),
        height: Math.max(300, Math.floor(entry.contentRect.height)),
      });
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      stage.destroy();
      stageRef.current = null;
      gridLayerRef.current = null;
      boardLayerRef.current = null;
      partsLayerRef.current = null;
      wiresLayerRef.current = null;
      overlayLayerRef.current = null;
    };
  }, [Konva, selectPart, selectWire]);

  // Fit viewport when triggered externally
  useEffect(() => {
    const stage = stageRef.current;
    if (!Konva || !stage || !graph) return;

    const placedParts = graph.parts.filter((p) => Boolean(p.views.breadboard));
    if (placedParts.length === 0) {
      stage.position({ x: 80, y: 80 });
      stage.scale({ x: 0.9, y: 0.9 });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const part of placedParts) {
      const at = part.views.breadboard?.at;
      if (!at) continue;
      const manifest = getComponentManifest(part.type);
      const bx = manifest?.bounds.breadboard.x ?? 0;
      const by = manifest?.bounds.breadboard.y ?? 0;
      const w = manifest?.bounds.breadboard.w ?? 600;
      const h = manifest?.bounds.breadboard.h ?? 400;
      minX = Math.min(minX, milToPx(at[0] + bx - 200));
      minY = Math.min(minY, milToPx(at[1] + by - 200));
      maxX = Math.max(maxX, milToPx(at[0] + bx + w + 200));
      maxY = Math.max(maxY, milToPx(at[1] + by + h + 200));
    }
    if (!Number.isFinite(minX)) return;

    const spanW = Math.max(200, maxX - minX);
    const spanH = Math.max(200, maxY - minY);
    const padding = 48;
    const scale = Math.min(
      1.35,
      Math.max(0.28, Math.min((stage.width() - padding * 2) / spanW, (stage.height() - padding * 2) / spanH))
    );

    stage.scale({ x: scale, y: scale });
    stage.position({
      x: (stage.width() - spanW * scale) / 2 - minX * scale,
      y: (stage.height() - spanH * scale) / 2 - minY * scale,
    });
  }, [Konva, fitSignal, graph?.uid, graph?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track pointer for live wire-draft preview
  useEffect(() => {
    const stage = stageRef.current;
    const overlay = overlayLayerRef.current;
    if (!Konva || !stage || !overlay) return;

    overlay.destroyChildren();
    if (!activeWireStart) {
      wireDraftRef.current = null;
      overlay.batchDraw();
      return;
    }

    const sx = milToPx(activeWireStart.point[0]);
    const sy = milToPx(activeWireStart.point[1]);
    const draftLine = new Konva.Line({
      points: [sx, sy, sx, sy],
      stroke: wireColor,
      strokeWidth: 4,
      lineCap: "round",
      lineJoin: "round",
      dash: [8, 6],
      opacity: 0.9,
    });
    overlay.add(draftLine);
    wireDraftRef.current = draftLine;
    overlay.batchDraw();

    const onMove = () => {
      const pointer = stage.getPointerPosition();
      if (!pointer || !wireDraftRef.current) return;
      const transform = stage.getAbsoluteTransform().copy().invert();
      const pt = transform.point(pointer);
      const sxMil = Math.round(pxToMil(pt.x) / GRID_MILS) * GRID_MILS;
      const syMil = Math.round(pxToMil(pt.y) / GRID_MILS) * GRID_MILS;
      wireDraftRef.current.points([sx, sy, milToPx(sxMil), milToPx(syMil)]);
      overlay.batchDraw();
    };

    stage.on("mousemove.wiredraft", onMove);
    return () => {
      stage.off("mousemove.wiredraft");
    };
  }, [Konva, wireColor, activeWireStart]);

  // Render Grid, Breadboards, Components, Pins, and Wires cleanly
  useEffect(() => {
    const gridLayer = gridLayerRef.current;
    const boardLayer = boardLayerRef.current;
    const partsLayer = partsLayerRef.current;
    const wiresLayer = wiresLayerRef.current;
    if (!Konva || !gridLayer || !boardLayer || !partsLayer || !wiresLayer) return;

    gridLayer.destroyChildren();
    boardLayer.destroyChildren();
    partsLayer.destroyChildren();
    wiresLayer.destroyChildren();

    // Draw subtle 100 mil studio engineering grid
    const step = milToPx(GRID_MILS);
    for (let x = -step * 20; x <= step * 80; x += step) {
      gridLayer.add(
        new Konva.Line({
          points: [x, -step * 20, x, step * 50],
          stroke: "rgba(148, 163, 184, 0.22)",
          strokeWidth: 0.8,
        })
      );
    }
    for (let y = -step * 20; y <= step * 50; y += step) {
      gridLayer.add(
        new Konva.Line({
          points: [-step * 20, y, step * 80, y],
          stroke: "rgba(148, 163, 184, 0.22)",
          strokeWidth: 0.8,
        })
      );
    }
    gridLayer.batchDraw();

    if (!graph) {
      boardLayer.batchDraw();
      partsLayer.batchDraw();
      wiresLayer.batchDraw();
      return;
    }

    const allWorldPins: WorldPinPosition[] = [];

    const handlePinClick = (pinPos: WorldPinPosition) => {
      if (toolMode !== "wire") {
        selectPart(pinPos.partId);
        return;
      }
      if (!activeWireStart) {
        setWireDraftStart(pinPos);
        return;
      }
      if (activeWireStart.partId === pinPos.partId && activeWireStart.pinId === pinPos.pinId) {
        setWireDraftStart(null);
        return;
      }
      const p1 = activeWireStart.point;
      const p2 = pinPos.point;
      const points: DezPoint[] =
        p1[0] === p2[0] || p1[1] === p2[1]
          ? [p1, p2]
          : [p1, [p2[0], p1[1]], p2];
      addWire({
        view: "breadboard",
        points,
        from: { part: activeWireStart.partId, pin: activeWireStart.pinId },
        to: { part: pinPos.partId, pin: pinPos.pinId },
      });
      setWireDraftStart(null);
    };

    const drawPinTarget = (
      group: KonvaTypes.Group,
      part: DezPartInst,
      pinId: string,
      pinName: string,
      localPt: DezPoint,
      worldPt: DezPoint,
      radiusPx = 4.2,
      isBreadboardHole = false,
      subtleOverlay = false
    ) => {
      const key = `${part.id}:${pinId}`;
      const pinNetId = netlist.pinToNetId[key];
      const isHighlighted = Boolean(highlightedNetId && pinNetId === highlightedNetId);
      const isWireOrigin =
        activeWireStart?.partId === part.id && activeWireStart?.pinId === pinId;
      const isHovered = hoveredPin?.partId === part.id && hoveredPin?.pinId === pinId;
      const activeVisual = isHovered || isHighlighted || isWireOrigin;

      const node: KonvaTypes.Shape = isBreadboardHole
        ? new Konva.Rect({
            x: milToPx(localPt[0]) - 3.8,
            y: milToPx(localPt[1]) - 3.8,
            width: 7.6,
            height: 7.6,
            cornerRadius: 1.5,
            fill: activeVisual
              ? "#10b981"
              : subtleOverlay
                ? "rgba(15, 23, 42, 0.01)"
                : "#1e293b",
            stroke: activeVisual
              ? "#34d399"
              : subtleOverlay
                ? "transparent"
                : "#475569",
            strokeWidth: activeVisual ? 2 : 0.8,
          })
        : new Konva.Circle({
            x: milToPx(localPt[0]),
            y: milToPx(localPt[1]),
            radius: activeVisual ? radiusPx + 2.2 : subtleOverlay ? radiusPx + 1.4 : radiusPx,
            fill: activeVisual
              ? "#10b981"
              : subtleOverlay
                ? "rgba(245, 158, 11, 0.01)"
                : "#f59e0b",
            stroke: activeVisual
              ? "#059669"
              : subtleOverlay
                ? "transparent"
                : "#78350f",
            strokeWidth: activeVisual ? 2.2 : 1.2,
          });

      const worldPos: WorldPinPosition = {
        partId: part.id,
        pinId,
        pinName,
        point: worldPt,
      };

      node.on("mouseenter", () => {
        if (stageRef.current) stageRef.current.container().style.cursor = "crosshair";
        hoverPin({ partId: part.id, pinId });
      });
      node.on("mouseleave", () => {
        if (stageRef.current) {
          stageRef.current.container().style.cursor = toolMode === "wire" ? "crosshair" : "grab";
        }
        hoverPin(null);
      });
      node.on("click tap", (evt) => {
        evt.cancelBubble = true;
        handlePinClick(worldPos);
      });

      group.add(node);
    };

    const getOrLoadSvg = (url: string): HTMLImageElement | null => {
      const cached = svgCacheRef.current.get(url);
      if (cached) {
        return cached.complete && cached.naturalWidth > 0 ? cached : null;
      }
      const img = new window.Image();
      img.onload = () => setSvgTick((t) => t + 1);
      img.src = url;
      svgCacheRef.current.set(url, img);
      return img.complete && img.naturalWidth > 0 ? img : null;
    };

    const appendDezPrimitives = (
      group: KonvaTypes.Group,
      prims: readonly DezGraphicPrim[],
      part: DezPartInst
    ) => {
      const ledColorHex = LED_HEX_MAP[part.props?.color ?? "Red"];
      for (const prim of prims) {
        if (prim.k === "rect" && prim.a && prim.b) {
          const x = Math.min(prim.a[0], prim.b[0]);
          const y = Math.min(prim.a[1], prim.b[1]);
          const w = Math.abs(prim.b[0] - prim.a[0]);
          const h = Math.abs(prim.b[1] - prim.a[1]);
          const fill =
            part.type === "led" && prim.tag === 1 && ledColorHex
              ? `${ledColorHex}d8`
              : prim.fill;
          group.add(
            new Konva.Rect({
              x: milToPx(x),
              y: milToPx(y),
              width: milToPx(w),
              height: milToPx(h),
              cornerRadius: prim.r ? milToPx(prim.r) : 0,
              fill: fill ?? undefined,
              stroke: prim.stroke ?? undefined,
              strokeWidth: prim.w ? Math.max(0.6, milToPx(prim.w)) : 0,
            })
          );
        } else if (prim.k === "circle" && prim.c && prim.r !== undefined) {
          const fill =
            part.type === "led" && prim.tag === 1 && ledColorHex
              ? `${ledColorHex}d8`
              : prim.fill;
          group.add(
            new Konva.Circle({
              x: milToPx(prim.c[0]),
              y: milToPx(prim.c[1]),
              radius: Math.max(1, milToPx(prim.r)),
              fill: fill ?? undefined,
              stroke: prim.stroke ?? undefined,
              strokeWidth: prim.w ? Math.max(0.6, milToPx(prim.w)) : 0,
            })
          );
        } else if (prim.k === "line" && prim.a && prim.b) {
          group.add(
            new Konva.Line({
              points: [milToPx(prim.a[0]), milToPx(prim.a[1]), milToPx(prim.b[0]), milToPx(prim.b[1])],
              stroke: prim.stroke ?? "#64748b",
              strokeWidth: prim.w ? Math.max(1, milToPx(prim.w)) : 1.5,
              lineCap: "round",
            })
          );
        } else if (prim.k === "poly" && prim.pts && prim.pts.length >= 2) {
          group.add(
            new Konva.Line({
              points: prim.pts.flatMap(([px, py]) => [milToPx(px), milToPx(py)]),
              closed: Boolean(prim.fill),
              fill: prim.fill ?? undefined,
              stroke: prim.stroke ?? undefined,
              strokeWidth: prim.w ? Math.max(0.8, milToPx(prim.w)) : 0,
              lineCap: "round",
              lineJoin: "round",
            })
          );
        } else if (prim.k === "text" && prim.at && prim.text) {
          const fontPx = Math.max(6, milToPx(prim.size ?? 40));
          const txt = new Konva.Text({
            x: milToPx(prim.at[0]),
            y: milToPx(prim.at[1]) - fontPx * 0.5,
            text: prim.text,
            fontSize: fontPx,
            fontStyle: prim.bold ? "bold" : "normal",
            fill: prim.fill ?? "#475569",
          });
          if (prim.align === 1) {
            txt.offsetX(txt.width() / 2);
          } else if (prim.align === 2) {
            txt.offsetX(txt.width());
          }
          group.add(txt);
        }
      }
    };

    const drawPartGroup = (part: DezPartInst, def: DezPartDef | undefined) => {
      const placement = part.views.breadboard;
      if (!placement || part.views.breadboard?.hidden) return;

      const isBoard = Boolean(def?.isBreadboard || part.type === "breadboard");
      const targetLayer = isBoard ? boardLayer : partsLayer;
      const isSelected = selectedPartId === part.id;
      const manifest = getComponentManifest(part.type);
      const vectorPrims = def?.graphics?.breadboard;
      const svgUrl = manifest?.assets.breadboardSvg;
      const svgBox = manifest?.assets.breadboardSvgViewBox;
      const loadedSvg = svgUrl && svgBox ? getOrLoadSvg(svgUrl) : null;
      const hasRichArtwork = Boolean(loadedSvg || (vectorPrims && vectorPrims.length > 0));

      const group = new Konva.Group({
        x: milToPx(placement.at[0]),
        y: milToPx(placement.at[1]),
        rotation: placement.rot ?? 0,
        scaleX: placement.flip ? -1 : 1,
        draggable: toolMode === "select" && !part.locked,
      });

      group.on("dragend", () => {
        const newAt: DezPoint = [
          Math.round(pxToMil(group.x()) / GRID_MILS) * GRID_MILS,
          Math.round(pxToMil(group.y()) / GRID_MILS) * GRID_MILS,
        ];
        group.position({ x: milToPx(newAt[0]), y: milToPx(newAt[1]) });
        movePart(part.id, "breadboard", newAt);
      });

      group.on("click tap", (evt) => {
        if (simSnapshot.running && part.type === "pushbutton") {
          evt.cancelBubble = true;
          togglePressedPart(part.id);
          return;
        }
        if (part.type === "slide_switch") {
          evt.cancelBubble = true;
          const nextPos = part.props?.position === "right" ? "left" : "right";
          updatePartProp(part.id, "position", nextPos);
          selectPart(part.id);
          return;
        }
        if (simSnapshot.running && part.type === "potentiometer") {
          evt.cancelBubble = true;
          const steps = ["0%", "25%", "50%", "75%", "100%"];
          const idx = steps.indexOf(part.props?.position ?? "50%");
          updatePartProp(part.id, "position", steps[(idx + 1) % steps.length]!);
          return;
        }
        if (simSnapshot.running && part.type === "ldr") {
          evt.cancelBubble = true;
          const steps = ["10", "50", "300", "700", "1000"];
          const idx = steps.indexOf(part.props?.lux ?? "300");
          updatePartProp(part.id, "lux", steps[(idx + 1) % steps.length]!);
          return;
        }
        const boolToggleKey: Record<string, string> = {
          pir_sensor: "motion",
          touch_sensor: "touched",
          vibration_sensor: "vibrating",
          flame_sensor: "flameDetected",
          joystick: "pressed",
        };
        const toggleProp = boolToggleKey[part.type];
        if (simSnapshot.running && toggleProp) {
          evt.cancelBubble = true;
          const next = part.props?.[toggleProp] === "true" ? "false" : "true";
          updatePartProp(part.id, toggleProp, next);
          return;
        }
        if (toolMode === "select") {
          evt.cancelBubble = true;
          selectPart(part.id);
        }
      });

      // Component Body Graphics (Priority 1: Dedicated High-Craft SVG -> Priority 2: Embedded .dez Vector Graphics -> Priority 3: Fallback)
      if (loadedSvg && svgBox) {
        group.add(
          new Konva.Image({
            image: loadedSvg,
            x: milToPx(svgBox.x),
            y: milToPx(svgBox.y),
            width: milToPx(svgBox.w),
            height: milToPx(svgBox.h),
            shadowColor: isSelected ? "#0284c7" : "rgba(15, 23, 42, 0.25)",
            shadowBlur: isSelected ? 14 : 8,
            shadowOffsetY: isSelected ? 0 : 4,
          })
        );
        if (isSelected && manifest?.bounds.breadboard) {
          const b = manifest.bounds.breadboard;
          group.add(
            new Konva.Rect({
              x: milToPx(b.x),
              y: milToPx(b.y),
              width: milToPx(b.w),
              height: milToPx(b.h),
              cornerRadius: 8,
              stroke: "#0284c7",
              strokeWidth: 2.5,
              dash: [6, 4],
            })
          );
        }
      } else if (vectorPrims && vectorPrims.length > 0) {
        appendDezPrimitives(group, vectorPrims, part);
        if (part.type === "resistor") {
          const bands = getResistorColorBands(part.props?.resistance, part.props?.tolerance);
          [135, 175, 215, 255].forEach((bx, idx) => {
            group.add(
              new Konva.Rect({
                x: milToPx(bx),
                y: milToPx(-37),
                width: milToPx(18),
                height: milToPx(74),
                fill: bands[idx] ?? "#1f2937",
              })
            );
          });
        }
        if (isSelected && manifest?.bounds.breadboard) {
          const b = manifest.bounds.breadboard;
          group.add(
            new Konva.Rect({
              x: milToPx(b.x),
              y: milToPx(b.y),
              width: milToPx(b.w),
              height: milToPx(b.h),
              cornerRadius: 6,
              stroke: "#0284c7",
              strokeWidth: 2,
              dash: [5, 3],
            })
          );
        }
      } else if (part.type === "breadboard") {
        group.add(
          new Konva.Rect({
            x: milToPx(-120),
            y: milToPx(-120),
            width: milToPx(3140),
            height: milToPx(1940),
            cornerRadius: 10,
            fill: "#f8fafc",
            stroke: isSelected ? "#38bdf8" : "#cbd5e1",
            strokeWidth: isSelected ? 3 : 2,
            shadowColor: "rgba(15, 23, 42, 0.18)",
            shadowBlur: 12,
            shadowOffsetY: 4,
          })
        );
        // Center DIP channel
        group.add(
          new Konva.Rect({
            x: milToPx(-40),
            y: milToPx(795),
            width: milToPx(2980),
            height: milToPx(110),
            cornerRadius: 4,
            fill: "#e2e8f0",
          })
        );
        // Power rail stripes
        group.add(
          new Konva.Line({
            points: [milToPx(60), milToPx(-45), milToPx(2880), milToPx(-45)],
            stroke: "#ef4444",
            strokeWidth: 2,
          }),
          new Konva.Line({
            points: [milToPx(60), milToPx(155), milToPx(2880), milToPx(155)],
            stroke: "#3b82f6",
            strokeWidth: 2,
          }),
          new Konva.Line({
            points: [milToPx(60), milToPx(1545), milToPx(2880), milToPx(1545)],
            stroke: "#ef4444",
            strokeWidth: 2,
          }),
          new Konva.Line({
            points: [milToPx(60), milToPx(1755), milToPx(2880), milToPx(1755)],
            stroke: "#3b82f6",
            strokeWidth: 2,
          })
        );
      } else if (part.type === "arduino_uno") {
        group.add(
          new Konva.Rect({
            x: milToPx(0),
            y: milToPx(0),
            width: milToPx(2700),
            height: milToPx(2100),
            cornerRadius: 10,
            fill: "#0f766e",
            stroke: isSelected ? "#38bdf8" : "#115e59",
            strokeWidth: isSelected ? 3 : 2,
          }),
          // USB port
          new Konva.Rect({
            x: milToPx(-180),
            y: milToPx(380),
            width: milToPx(560),
            height: milToPx(460),
            cornerRadius: 4,
            fill: "#cbd5e1",
            stroke: "#64748b",
            strokeWidth: 1.5,
          }),
          // ATmega328P DIP chip
          new Konva.Rect({
            x: milToPx(1150),
            y: milToPx(1050),
            width: milToPx(1250),
            height: milToPx(340),
            cornerRadius: 4,
            fill: "#1e293b",
          }),
          new Konva.Text({
            x: milToPx(180),
            y: milToPx(980),
            text: `ARDUINO UNO  ·  ${part.label}`,
            fontSize: 15,
            fontStyle: "bold",
            fill: "#ecfeff",
          })
        );
      } else if (part.type === "esp32_devkit") {
        group.add(
          new Konva.Rect({
            x: milToPx(-80),
            y: milToPx(-100),
            width: milToPx(1960),
            height: milToPx(1100),
            cornerRadius: 8,
            fill: "#1e293b",
            stroke: isSelected ? "#38bdf8" : "#475569",
            strokeWidth: isSelected ? 3 : 2,
          }),
          new Konva.Rect({
            x: milToPx(1180),
            y: milToPx(140),
            width: milToPx(560),
            height: milToPx(620),
            cornerRadius: 4,
            fill: "#94a3b8",
          }),
          new Konva.Text({
            x: milToPx(120),
            y: milToPx(380),
            text: `ESP32 DevKitC  ·  ${part.label}`,
            fontSize: 14,
            fontStyle: "bold",
            fill: "#f8fafc",
          })
        );
      } else if (part.type === "resistor") {
        const bands = getResistorColorBands(part.props?.resistance, part.props?.tolerance);
        // Leads
        group.add(
          new Konva.Line({
            points: [milToPx(0), 0, milToPx(400), 0],
            stroke: "#94a3b8",
            strokeWidth: 3,
          }),
          // Beige body
          new Konva.Rect({
            x: milToPx(90),
            y: -11,
            width: milToPx(220),
            height: 22,
            cornerRadius: 6,
            fill: "#e7c99b",
            stroke: isSelected ? "#38bdf8" : "#a16207",
            strokeWidth: isSelected ? 2.5 : 1.2,
          })
        );
        // 4 EIA bands
        const bandOffsets = [125, 165, 205, 260];
        bandOffsets.forEach((bx, idx) => {
          group.add(
            new Konva.Rect({
              x: milToPx(bx),
              y: -10.5,
              width: 4.5,
              height: 21,
              fill: bands[idx] ?? "#1f2937",
            })
          );
        });
        group.add(
          new Konva.Text({
            x: milToPx(80),
            y: -26,
            text: `${part.label} ${part.props?.resistance ?? ""}`.trim(),
            fontSize: 11,
            fontStyle: "bold",
            fill: "#cbd5e1",
          })
        );
      } else if (part.type === "led") {
        const hex = LED_HEX_MAP[part.props?.color ?? "Red"] ?? "#ef4444";
        const isBurned = simSnapshot.running && Boolean(simSnapshot.ledStates[part.id]?.overcurrent);
        const domeFill = isBurned ? "#374151" : hex;
        group.add(
          // Bent cathode (-) lead on left (x=0) and straight anode (+) lead on right (x=100)
          new Konva.Line({
            points: [milToPx(0), 0, milToPx(0), milToPx(-85), milToPx(22), milToPx(-125), milToPx(22), milToPx(-185)],
            stroke: "#94a3b8",
            strokeWidth: 2.6,
            lineCap: "round",
            lineJoin: "round",
          }),
          new Konva.Line({
            points: [milToPx(100), 0, milToPx(100), milToPx(-185)],
            stroke: "#94a3b8",
            strokeWidth: 2.6,
            lineCap: "round",
          }),
          // 5mm Dome LED body + base rim
          new Konva.Rect({
            x: milToPx(-25),
            y: milToPx(-285),
            width: milToPx(150),
            height: milToPx(105),
            cornerRadius: [milToPx(75), milToPx(75), milToPx(6), milToPx(6)],
            fill: domeFill,
            opacity: isBurned ? 0.95 : 0.88,
            stroke: isSelected ? "#38bdf8" : "#0f172a",
            strokeWidth: isSelected ? 2.5 : 1.2,
          }),
          new Konva.Rect({
            x: milToPx(-35),
            y: milToPx(-190),
            width: milToPx(170),
            height: milToPx(22),
            cornerRadius: 3,
            fill: domeFill,
            stroke: "#0f172a",
            strokeWidth: 1,
          }),
          // Specular dome highlight
          new Konva.Circle({
            x: milToPx(22),
            y: milToPx(-250),
            radius: milToPx(18),
            fill: isBurned ? "#111827" : "#ffffff",
            opacity: isBurned ? 0.65 : 0.38,
            listening: false,
          }),
          new Konva.Text({
            x: milToPx(-40),
            y: milToPx(-355),
            text: part.label,
            fontSize: 10,
            fontStyle: "bold",
            fill: "#475569",
          })
        );
      } else if (part.type === "battery") {
        group.add(
          new Konva.Rect({
            x: milToPx(-110),
            y: milToPx(40),
            width: milToPx(320),
            height: milToPx(460),
            cornerRadius: 8,
            fill: "#1e293b",
            stroke: isSelected ? "#38bdf8" : "#f59e0b",
            strokeWidth: isSelected ? 3 : 2,
          }),
          new Konva.Rect({
            x: milToPx(-110),
            y: milToPx(40),
            width: milToPx(320),
            height: milToPx(120),
            cornerRadius: 6,
            fill: "#d97706",
          }),
          new Konva.Text({
            x: milToPx(-70),
            y: milToPx(220),
            text: `${part.props?.voltage ?? "9V"}\n${part.label}`,
            fontSize: 12,
            fontStyle: "bold",
            fill: "#f8fafc",
          })
        );
      } else {
        // Generic IC / Pushbutton / Capacitor / Instrument box sized by pin bounding box
        const pins = (def?.pins ?? []).flatMap((p) => (p.breadboard ? [p.breadboard] : []));
        let minPx = 0;
        let maxPx = 200;
        let minPy = 0;
        let maxPy = 150;
        if (pins.length > 0) {
          minPx = Math.min(...pins.map((pt) => pt[0])) - 50;
          maxPx = Math.max(...pins.map((pt) => pt[0])) + 50;
          minPy = Math.min(...pins.map((pt) => pt[1])) - 50;
          maxPy = Math.max(...pins.map((pt) => pt[1])) + 50;
        }
        group.add(
          new Konva.Rect({
            x: milToPx(minPx),
            y: milToPx(minPy),
            width: Math.max(36, milToPx(maxPx - minPx)),
            height: Math.max(28, milToPx(maxPy - minPy)),
            cornerRadius: 6,
            fill: part.type === "pushbutton" ? "#334155" : part.type === "multimeter" ? "#f59e0b" : "#1e293b",
            stroke: isSelected ? "#38bdf8" : "#64748b",
            strokeWidth: isSelected ? 3 : 1.5,
          }),
          new Konva.Text({
            x: milToPx(minPx) + 6,
            y: milToPx(minPy) + 6,
            text: `${part.label}`,
            fontSize: 11,
            fontStyle: "bold",
            fill: part.type === "multimeter" ? "#0f172a" : "#e2e8f0",
          })
        );
      }

      // Pin targets
      const worldPins = getPartWorldPins(part, def, "breadboard");
      const worldMap = new Map(worldPins.map((wp) => [wp.pinId, wp.point]));
      for (const pin of def?.pins ?? []) {
        const localPt = pin.breadboard;
        const worldPt = worldMap.get(pin.id);
        if (!localPt || !worldPt) continue;
        allWorldPins.push({
          partId: part.id,
          pinId: pin.id,
          pinName: pin.name ?? pin.id,
          point: worldPt,
        });
        drawPinTarget(
          group,
          part,
          pin.id,
          pin.name ?? pin.id,
          localPt,
          worldPt,
          4.2,
          isBoard,
          hasRichArtwork
        );
      }

      // Live simulation visual overlays (LED glow, Uno L LED, Multimeter LCD, Pushbutton pressed ring)
      if (simSnapshot.running) {
        if (part.type === "led") {
          const ledState = simSnapshot.ledStates[part.id];
          if (ledState?.overcurrent) {
            // Burned / overcurrent visual: scorched crack + rising animated smoke puffs
            const t = (simSnapshot.simTimeMs % 1500) / 1500;
            group.add(
              // Ember spark inside burned dome
              new Konva.Line({
                points: [
                  milToPx(30), milToPx(-265),
                  milToPx(55), milToPx(-240),
                  milToPx(42), milToPx(-220),
                  milToPx(70), milToPx(-200),
                ],
                stroke: "#f97316",
                strokeWidth: 2.2,
                lineCap: "round",
                listening: false,
              }),
              // Rising smoke puffs
              ...[0, 1, 2, 3].map((idx) => {
                const phase = (t + idx * 0.25) % 1;
                const sx = milToPx(50 + Math.sin(phase * Math.PI * 2 + idx) * 28);
                const sy = milToPx(-310 - phase * 240);
                return new Konva.Circle({
                  x: sx,
                  y: sy,
                  radius: 6 + phase * 12,
                  fill: idx % 2 === 0 ? "#64748b" : "#94a3b8",
                  opacity: (1 - phase) * 0.65,
                  listening: false,
                });
              }),
              new Konva.Text({
                x: milToPx(-35),
                y: milToPx(-540),
                text: `🔥 BURNED (${ledState.currentMa.toFixed(0)}mA)`,
                fontSize: 10,
                fontStyle: "bold",
                fill: "#ef4444",
                listening: false,
              })
            );
          } else if (ledState && ledState.brightness > 0.05) {
            const hex = LED_HEX_MAP[part.props?.color ?? "Red"] ?? "#ef4444";
            const glowRadius = 24 + Math.min(30, ledState.brightness * 24);
            group.add(
              new Konva.Circle({
                x: milToPx(50),
                y: milToPx(-240),
                radius: glowRadius,
                fillRadialGradientStartPoint: { x: 0, y: 0 },
                fillRadialGradientStartRadius: 2,
                fillRadialGradientEndPoint: { x: 0, y: 0 },
                fillRadialGradientEndRadius: glowRadius,
                fillRadialGradientColorStops: [
                  0,
                  "#ffffff",
                  0.22,
                  hex,
                  0.55,
                  `${hex}99`,
                  1,
                  `${hex}00`,
                ],
                listening: false,
              })
            );
          }
        } else if (part.type === "arduino_uno") {
          const d13Volts = simSnapshot.mcuPinVoltages[`${part.id}:D13`] ?? 0;
          if (d13Volts > 2.2) {
            group.add(
              new Konva.Circle({
                x: milToPx(1060),
                y: milToPx(441),
                radius: 14,
                fill: "#facc15",
                opacity: 0.75,
                listening: false,
              })
            );
          }
        } else if (part.type === "multimeter") {
          const reading = simSnapshot.multimeterReadings[part.id] ?? "0.00 V";
          group.add(
            new Konva.Rect({
              x: milToPx(-105),
              y: milToPx(28),
              width: milToPx(310),
              height: milToPx(98),
              cornerRadius: 4,
              fill: "#0d1f18",
              stroke: "#334155",
              strokeWidth: 1,
            }),
            new Konva.Text({
              x: milToPx(-95),
              y: milToPx(56),
              width: milToPx(290),
              align: "center",
              text: reading,
              fontSize: 12,
              fontStyle: "bold",
              fill: "#34d399",
            })
          );
        } else if (part.type === "rgb_led") {
          const rgb = simSnapshot.rgbLedStates[part.id];
          if (rgb && (rgb.r > 0.05 || rgb.g > 0.05 || rgb.b > 0.05)) {
            const rr = Math.round(Math.min(1, rgb.r) * 255);
            const gg = Math.round(Math.min(1, rgb.g) * 255);
            const bb = Math.round(Math.min(1, rgb.b) * 255);
            const col = `rgb(${rr}, ${gg}, ${bb})`;
            group.add(
              new Konva.Circle({
                x: milToPx(150),
                y: milToPx(-170),
                radius: 34,
                fill: col,
                opacity: 0.55,
                listening: false,
              })
            );
          }
        } else if (part.type === "buzzer") {
          const bz = simSnapshot.buzzerStates[part.id];
          if (bz?.active) {
            group.add(
              new Konva.Circle({
                x: milToPx(50),
                y: milToPx(-60),
                radius: 32,
                stroke: "#f59e0b",
                strokeWidth: 2.5,
                dash: [5, 4],
                listening: false,
              }),
              new Konva.Text({
                x: milToPx(-40),
                y: milToPx(-255),
                text: `♪ ${bz.freqHz}Hz`,
                fontSize: 11,
                fontStyle: "bold",
                fill: "#f59e0b",
              })
            );
          }
        } else if (part.type === "servo") {
          const angle = simSnapshot.servoAngles[part.id] ?? 90;
          const rad = ((angle - 90) * Math.PI) / 180;
          const cx = milToPx(80);
          const cy = milToPx(150);
          const hornLen = 28;
          group.add(
            new Konva.Line({
              points: [cx, cy, cx + Math.cos(rad) * hornLen, cy + Math.sin(rad) * hornLen],
              stroke: "#f8fafc",
              strokeWidth: 7,
              lineCap: "round",
              listening: false,
            }),
            new Konva.Text({
              x: milToPx(180),
              y: milToPx(-30),
              text: `${angle}°`,
              fontSize: 12,
              fontStyle: "bold",
              fill: "#0284c7",
            })
          );
        } else if (part.type === "bench_psu") {
          const psu = simSnapshot.benchPsuStates[part.id];
          if (psu) {
            group.add(
              new Konva.Text({
                x: milToPx(-10),
                y: milToPx(24),
                width: milToPx(280),
                align: "center",
                text: `${psu.voltage.toFixed(1)}V · ${psu.currentMa.toFixed(0)}mA`,
                fontSize: 11,
                fontStyle: "bold",
                fill: "#fbbf24",
              })
            );
          }
        } else if (part.type === "traffic_light") {
          const vGnd = simSnapshot.netVoltages[netlist.pinToNetId[`${part.id}:gnd`] ?? ""] ?? 0;
          const lights: Array<[string, number, number, string]> = [
            ["r", -310, 1.75, "#ef4444"],
            ["y", -210, 2.0, "#facc15"],
            ["g", -110, 2.1, "#22c55e"],
          ];
          for (const [pinId, cy, vf, color] of lights) {
            const vA = simSnapshot.netVoltages[netlist.pinToNetId[`${part.id}:${pinId}`] ?? ""] ?? 0;
            if (vA - vGnd >= vf) {
              group.add(
                new Konva.Circle({
                  x: milToPx(150),
                  y: milToPx(cy),
                  radius: 16,
                  fill: color,
                  opacity: 0.72,
                  shadowColor: color,
                  shadowBlur: 18,
                  listening: false,
                })
              );
            }
          }
        } else if (part.type === "relay_module") {
          const vVcc = simSnapshot.netVoltages[netlist.pinToNetId[`${part.id}:vcc`] ?? ""] ?? 0;
          const vGnd = simSnapshot.netVoltages[netlist.pinToNetId[`${part.id}:gnd`] ?? ""] ?? 0;
          const vIn = simSnapshot.netVoltages[netlist.pinToNetId[`${part.id}:in`] ?? ""] ?? 0;
          const isActiveLow = part.props?.trigger === "active_low";
          const energized = vVcc - vGnd >= 3.5 && (isActiveLow ? vIn - vGnd < 1.5 : vIn - vGnd >= 2.5);
          if (energized) {
            group.add(
              new Konva.Circle({
                x: milToPx(245),
                y: milToPx(276),
                radius: 6,
                fill: "#22c55e",
                shadowColor: "#22c55e",
                shadowBlur: 12,
                listening: false,
              })
            );
          }
        } else if (part.type === "lcd_16x2") {
          const lcd = simSnapshot.lcdDisplays[part.id];
          if (lcd?.powered) {
            group.add(
              new Konva.Rect({
                x: milToPx(75),
                y: milToPx(80),
                width: milToPx(1150),
                height: milToPx(360),
                cornerRadius: 3,
                fill: "#2563eb",
                listening: false,
              }),
              new Konva.Text({
                x: milToPx(110),
                y: milToPx(130),
                text: `${lcd.line1}\n${lcd.line2}`,
                fontSize: 16,
                fontFamily: "monospace",
                fontStyle: "bold",
                fill: "#eff6ff",
                lineHeight: 1.4,
                listening: false,
              })
            );
          }
        } else if (part.type === "seven_seg") {
          const segs = simSnapshot.sevenSegStates[part.id] ?? {};
          const segCoords: Record<string, number[]> = {
            a: [milToPx(120), milToPx(-185), milToPx(260), milToPx(-185)],
            f: [milToPx(110), milToPx(-175), milToPx(110), milToPx(-85)],
            b: [milToPx(270), milToPx(-175), milToPx(270), milToPx(-85)],
            g: [milToPx(120), milToPx(-75), milToPx(260), milToPx(-75)],
            e: [milToPx(110), milToPx(-65), milToPx(110), milToPx(25)],
            c: [milToPx(270), milToPx(-65), milToPx(270), milToPx(25)],
            d: [milToPx(120), milToPx(35), milToPx(260), milToPx(35)],
          };
          for (const [k, pts] of Object.entries(segCoords)) {
            if (segs[k]) {
              group.add(
                new Konva.Line({
                  points: pts,
                  stroke: "#ef4444",
                  strokeWidth: 4.5,
                  lineCap: "round",
                  listening: false,
                })
              );
            }
          }
        } else if (part.type === "dc_motor") {
          const mot = simSnapshot.motorStates[part.id];
          if (mot && Math.abs(mot.rpm) > 0) {
            group.add(
              new Konva.Text({
                x: milToPx(-40),
                y: milToPx(-330),
                text: `⚙ ${mot.rpm} RPM`,
                fontSize: 11,
                fontStyle: "bold",
                fill: "#0284c7",
              })
            );
          }
        } else if (part.type === "pushbutton" && pressedPartIds.includes(part.id)) {
          group.add(
            new Konva.Circle({
              x: milToPx(100),
              y: milToPx(150),
              radius: 16,
              stroke: "#10b981",
              strokeWidth: 3,
              listening: false,
            })
          );
        }
      }

      targetLayer.add(group);
    };

    for (const part of graph.parts) {
      const def = resolveEffectivePartDef(part.type, graph.library);
      drawPartGroup(part, def);
    }

    // Sticky notes placed on breadboard view
    for (const note of graph.legacyMeta.notes_ ?? []) {
      if (note.view !== "breadboard") continue;
      const nw = milToPx(note.size[0]);
      const nh = milToPx(note.size[1]);
      const noteGroup = new Konva.Group({
        x: milToPx(note.at[0]),
        y: milToPx(note.at[1]),
      });
      noteGroup.add(
        new Konva.Rect({
          width: nw,
          height: nh,
          cornerRadius: 4,
          fill: "#fef3a3",
          stroke: "#d4b743",
          strokeWidth: 1.5,
          shadowColor: "rgba(15, 23, 42, 0.14)",
          shadowBlur: 6,
          shadowOffsetY: 3,
        }),
        new Konva.Text({
          x: 10,
          y: 10,
          width: Math.max(40, nw - 20),
          text: note.text,
          fontSize: 12,
          lineHeight: 1.35,
          fill: "#334155",
        })
      );
      boardLayer.add(noteGroup);
    }

    // Draw Rounded-Corner Orthogonal Jumper Wires + Pin Termination Dots
    for (const wire of graph.wires) {
      if (wire.view !== "breadboard" || wire.points.length < 2) continue;
      const pxPts = wire.points.map(([x, y]) => [milToPx(x), milToPx(y)] as const);
      const wNetId = netlist.wireToNetId[wire.id];
      const isNetHighlighted = Boolean(highlightedNetId && wNetId === highlightedNetId);
      const isSelected = selectedWireId === wire.id;
      const strokeColor = isSelected ? "#0284c7" : isNetHighlighted ? "#10b981" : wire.color ?? "#28aa50";
      const wireWidth = isSelected || isNetHighlighted ? 5.2 : 3.8;

      const traceRoundedPath = (ctx: CanvasRenderingContext2D | KonvaTypes.Context) => {
        const first = pxPts[0];
        if (!first) return;
        ctx.beginPath();
        ctx.moveTo(first[0], first[1]);
        for (let i = 1; i < pxPts.length - 1; i++) {
          const prev = pxPts[i - 1]!;
          const curr = pxPts[i]!;
          const next = pxPts[i + 1]!;
          const dx1 = curr[0] - prev[0];
          const dy1 = curr[1] - prev[1];
          const dx2 = next[0] - curr[0];
          const dy2 = next[1] - curr[1];
          const len1 = Math.hypot(dx1, dy1);
          const len2 = Math.hypot(dx2, dy2);
          if (len1 < 2 || len2 < 2) {
            ctx.lineTo(curr[0], curr[1]);
            continue;
          }
          const r = Math.min(11, len1 * 0.45, len2 * 0.45);
          const sx = curr[0] - (dx1 / len1) * r;
          const sy = curr[1] - (dy1 / len1) * r;
          const ex = curr[0] + (dx2 / len2) * r;
          const ey = curr[1] + (dy2 / len2) * r;
          ctx.lineTo(sx, sy);
          ctx.quadraticCurveTo(curr[0], curr[1], ex, ey);
        }
        const last = pxPts[pxPts.length - 1]!;
        ctx.lineTo(last[0], last[1]);
      };

      const wireShape = new Konva.Shape({
        stroke: strokeColor,
        strokeWidth: 18,
        hitStrokeWidth: 18,
        sceneFunc: (ctx) => {
          // Subtle outer insulation rim for Fritzing/Wokwi depth
          traceRoundedPath(ctx);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.lineWidth = wireWidth + 1.8;
          ctx.strokeStyle = "rgba(15, 23, 42, 0.28)";
          ctx.stroke();

          // Colored jumper core
          traceRoundedPath(ctx);
          ctx.lineWidth = wireWidth;
          ctx.strokeStyle = strokeColor;
          ctx.stroke();

          // Solder/pin termination dots at both endpoints
          for (const endPt of [pxPts[0]!, pxPts[pxPts.length - 1]!]) {
            ctx.beginPath();
            ctx.arc(endPt[0], endPt[1], wireWidth * 0.82, 0, Math.PI * 2);
            ctx.fillStyle = strokeColor;
            ctx.fill();
            ctx.lineWidth = 1.1;
            ctx.strokeStyle = "#0f172a";
            ctx.stroke();
          }
        },
        hitFunc: (ctx, shape) => {
          traceRoundedPath(ctx);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.strokeShape(shape);
        },
      });

      wireShape.on("mouseenter", () => {
        if (toolMode === "select" && stageRef.current) {
          stageRef.current.container().style.cursor = "pointer";
        }
      });
      wireShape.on("mouseleave", () => {
        if (stageRef.current) {
          stageRef.current.container().style.cursor = "default";
        }
      });

      wireShape.on("click tap", (evt) => {
        if (toolMode === "select") {
          evt.cancelBubble = true;
          selectWire(wire.id);
        }
      });

      wiresLayer.add(wireShape);

      // Render freely movable square handles when selected (bend vertices + segment midpoints)
      if (isSelected && toolMode === "select") {
        // 1. Segment midpoint handles (drag to pull out a new bend anywhere)
        for (let segIdx = 0; segIdx < pxPts.length - 1; segIdx++) {
          const a = pxPts[segIdx]!;
          const b = pxPts[segIdx + 1]!;
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 14) continue;
          const mx = (a[0] + b[0]) / 2;
          const my = (a[1] + b[1]) / 2;

          const midHandle = new Konva.Rect({
            x: mx - 4.5,
            y: my - 4.5,
            width: 9,
            height: 9,
            cornerRadius: 2,
            fill: "#e0f2fe",
            stroke: "#0284c7",
            strokeWidth: 1.5,
            draggable: true,
          });

          midHandle.on("mouseenter", () => {
            if (stageRef.current) stageRef.current.container().style.cursor = "grab";
          });
          midHandle.on("mouseleave", () => {
            if (stageRef.current) stageRef.current.container().style.cursor = "default";
          });
          midHandle.on("click tap", (evt) => {
            evt.cancelBubble = true;
          });
          midHandle.on("dragend", () => {
            const nx = Math.round(pxToMil(midHandle.x() + 4.5) / GRID_MILS) * GRID_MILS;
            const ny = Math.round(pxToMil(midHandle.y() + 4.5) / GRID_MILS) * GRID_MILS;
            const nextPts = [
              ...wire.points.slice(0, segIdx + 1),
              [nx, ny] as DezPoint,
              ...wire.points.slice(segIdx + 1),
            ];
            updateWirePoints(wire.id, nextPts);
          });

          wiresLayer.add(midHandle);
        }

        // 2. Existing intermediate bend handles (drag to reposition, double-click to remove)
        for (let ptIdx = 1; ptIdx < pxPts.length - 1; ptIdx++) {
          const [px, py] = pxPts[ptIdx]!;
          const bendHandle = new Konva.Rect({
            x: px - 5.5,
            y: py - 5.5,
            width: 11,
            height: 11,
            cornerRadius: 2,
            fill: "#0284c7",
            stroke: "#ffffff",
            strokeWidth: 1.8,
            draggable: true,
          });

          bendHandle.on("mouseenter", () => {
            if (stageRef.current) stageRef.current.container().style.cursor = "move";
          });
          bendHandle.on("mouseleave", () => {
            if (stageRef.current) stageRef.current.container().style.cursor = "default";
          });
          bendHandle.on("click tap", (evt) => {
            evt.cancelBubble = true;
          });
          bendHandle.on("dblclick dbltap", (evt) => {
            evt.cancelBubble = true;
            if (wire.points.length > 2) {
              const nextPts = wire.points.filter((_, idx) => idx !== ptIdx);
              updateWirePoints(wire.id, nextPts);
            }
          });
          bendHandle.on("dragend", () => {
            const nx = Math.round(pxToMil(bendHandle.x() + 5.5) / GRID_MILS) * GRID_MILS;
            const ny = Math.round(pxToMil(bendHandle.y() + 5.5) / GRID_MILS) * GRID_MILS;
            const nextPts = wire.points.map((pt, idx) =>
              idx === ptIdx ? ([nx, ny] as DezPoint) : pt
            );
            updateWirePoints(wire.id, nextPts);
          });

          wiresLayer.add(bendHandle);
        }
      }
    }

    worldPinPositionsRef.current = allWorldPins;

    boardLayer.batchDraw();
    partsLayer.batchDraw();
    wiresLayer.batchDraw();
  }, [
    Konva,
    addWire,
    graph,
    highlightedNetId,
    hoverPin,
    hoveredPin,
    movePart,
    updatePartProp,
    netlist,
    pressedPartIds,
    selectPart,
    selectWire,
    selectedPartId,
    selectedWireId,
    simSnapshot,
    svgTick,
    togglePressedPart,
    toolMode,
    updateWirePoints,
    activeWireStart,
  ]);

  const activeNetName =
    highlightedNetId ? netlist.nets.find((n) => n.id === highlightedNetId)?.name ?? null : null;
  const activeNetVoltage =
    highlightedNetId && simSnapshot.running ? simSnapshot.netVoltages[highlightedNetId] : undefined;

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border" style={{ borderColor: "var(--border)", backgroundColor: "#eef2f6" }}>
      <div ref={containerRef} className="h-full w-full" />

      {canvasError ? (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/95 p-6 text-center text-xs text-red-400">
          {canvasError}
        </div>
      ) : !Konva ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
          Initializing 2D Konva stage…
        </div>
      ) : null}

      {/* Live HUD overlay */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-lg bg-slate-900/90 px-2.5 py-1 font-mono text-slate-200 ring-1 ring-slate-700">
          {toolMode === "wire"
            ? activeWireStart
              ? `Wire from ${activeWireStart.pinId} — click target pin (Esc cancels)`
              : "Wire Tool — click start pin or breadboard hole"
            : "Select Tool — drag parts (100 mil snap), scroll to zoom, drag background to pan"}
        </span>
        {hoveredPin ? (
          <span className="rounded-lg bg-emerald-950/90 px-2.5 py-1 font-mono text-emerald-300 ring-1 ring-emerald-500/50">
            Pin: {hoveredPin.pinId}
            {activeNetName ? ` · Net: ${activeNetName}` : ""}
            {activeNetVoltage !== undefined ? ` · ${activeNetVoltage.toFixed(2)} V` : ""}
          </span>
        ) : null}
      </div>
    </div>
  );
}
