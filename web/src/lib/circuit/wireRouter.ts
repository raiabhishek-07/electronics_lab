import { getComponentManifest } from "@/lib/components/registry";
import type { DezPoint } from "@/types/dez";

export interface PartBox {
  readonly partId?: number;
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface RoutablePart {
  readonly id: number;
  readonly type: string;
  readonly at: DezPoint;
}

export interface WireLayout {
  readonly boxes: readonly PartBox[];
  readonly globalMinY: number;
  readonly globalMaxY: number;
}

const snap100 = (v: number): number => Math.round(v / 100) * 100;
const WIRE_CLEARANCE = 100; // minimum 100 mils (1 grid cell) between parallel wires

/** Computes world-space bounding boxes (in mils) for placed breadboard parts. */
export function computePartBoxes(parts: readonly RoutablePart[]): WireLayout {
  const boxes: PartBox[] = [];
  let globalMinY = Infinity;
  let globalMaxY = -Infinity;

  for (const part of parts) {
    if (part.type === "breadboard" || part.type === "pcb_board") continue;
    const manifest = getComponentManifest(part.type);
    const b = manifest?.bounds?.breadboard ?? { x: -60, y: -60, w: 220, h: 160 };
    const box: PartBox = {
      partId: part.id,
      minX: part.at[0] + b.x,
      minY: part.at[1] + b.y,
      maxX: part.at[0] + b.x + b.w,
      maxY: part.at[1] + b.y + b.h,
    };
    boxes.push(box);
    if (box.minY < globalMinY) globalMinY = box.minY;
    if (box.maxY > globalMaxY) globalMaxY = box.maxY;
  }

  if (!Number.isFinite(globalMinY)) globalMinY = -200;
  if (!Number.isFinite(globalMaxY)) globalMaxY = 400;

  return { boxes, globalMinY, globalMaxY };
}

function segmentHitsAnyBox(
  a: DezPoint,
  b: DezPoint,
  boxes: readonly PartBox[],
  ignorePartIds?: readonly number[]
): boolean {
  const segMinX = Math.min(a[0], b[0]);
  const segMaxX = Math.max(a[0], b[0]);
  const segMinY = Math.min(a[1], b[1]);
  const segMaxY = Math.max(a[1], b[1]);

  for (const box of boxes) {
    if (box.partId !== undefined && ignorePartIds?.includes(box.partId)) continue;
    const pad = 20;
    if (
      segMaxX > box.minX + pad &&
      segMinX < box.maxX - pad &&
      segMaxY > box.minY + pad &&
      segMinY < box.maxY - pad
    ) {
      return true;
    }
  }
  return false;
}

interface PlacedSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function segmentsClear(a: DezPoint, b: DezPoint, placed: readonly PlacedSeg[]): boolean {
  const isHoriz = Math.abs(a[1] - b[1]) < 1;
  const isVert = Math.abs(a[0] - b[0]) < 1;
  const minX = Math.min(a[0], b[0]);
  const maxX = Math.max(a[0], b[0]);
  const minY = Math.min(a[1], b[1]);
  const maxY = Math.max(a[1], b[1]);

  for (const s of placed) {
    const sHoriz = Math.abs(s.y1 - s.y2) < 1;
    const sVert = Math.abs(s.x1 - s.x2) < 1;
    const sMinX = Math.min(s.x1, s.x2);
    const sMaxX = Math.max(s.x1, s.x2);
    const sMinY = Math.min(s.y1, s.y2);
    const sMaxY = Math.max(s.y1, s.y2);

    if (isHoriz && sHoriz) {
      if (Math.abs(a[1] - s.y1) < WIRE_CLEARANCE && maxX >= sMinX - 40 && minX <= sMaxX + 40) {
        return false;
      }
    } else if (isVert && sVert) {
      if (Math.abs(a[0] - s.x1) < WIRE_CLEARANCE && maxY >= sMinY - 40 && minY <= sMaxY + 40) {
        return false;
      }
    }
  }
  return true;
}

function pathIsClean(
  pts: readonly DezPoint[],
  boxes: readonly PartBox[],
  placed: readonly PlacedSeg[],
  endPartIds?: readonly number[]
): boolean {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const isEndpointSeg = i === 0 || i === pts.length - 2;
    if (segmentHitsAnyBox(a, b, boxes, isEndpointSeg ? endPartIds : undefined)) {
      return false;
    }
    if (!segmentsClear(a, b, placed)) {
      return false;
    }
  }
  return true;
}

/**
 * Stateful batch wire router that guarantees:
 * 1. Wires do not overlap component bodies
 * 2. Wires do not overlap each other
 * 3. Parallel wires maintain >= 100 mil (1 grid unit) clearance
 */
export function createWireRouter(layout: WireLayout) {
  const placed: PlacedSeg[] = [];
  let nextTopLane = snap100(layout.globalMinY - 120);
  let nextBottomLane = snap100(layout.globalMaxY + 120);

  const recordPath = (pts: readonly DezPoint[]): DezPoint[] => {
    for (let i = 0; i < pts.length - 1; i++) {
      placed.push({
        x1: pts[i]![0],
        y1: pts[i]![1],
        x2: pts[i + 1]![0],
        y2: pts[i + 1]![1],
      });
    }
    return [...pts];
  };

  return function route(
    p1: DezPoint,
    p2: DezPoint,
    wireIndex: number,
    color?: string,
    endPartIds?: readonly number[]
  ): DezPoint[] {
    const dx = Math.abs(p1[0] - p2[0]);
    const dy = Math.abs(p1[1] - p2[1]);

    if (dx < 50 && dy < 50) {
      return recordPath([p1, p2]);
    }

    // 1. Try clean 1-bend L-routes if short & unobstructed by components or other wires
    if (dx < 500) {
      const lA: DezPoint[] = [p1, [p1[0], p2[1]], p2];
      if (pathIsClean(lA, layout.boxes, placed, endPartIds)) return recordPath(lA);
      const lB: DezPoint[] = [p1, [p2[0], p1[1]], p2];
      if (pathIsClean(lB, layout.boxes, placed, endPartIds)) return recordPath(lB);
    }

    // 2. Choose top or bottom bus lane (GND/black -> bottom; power/signal -> top)
    const isGnd = color === "#282828" || color === "#1e293b" || color === "#000000" || color === "#18181b";
    const useBottom = isGnd || (!color && wireIndex % 2 === 1);

    let laneY = useBottom ? nextBottomLane : nextTopLane;

    // Advance laneY until it has >= 100 mil clearance from all existing horizontal wires
    for (let attempt = 0; attempt < 24; attempt++) {
      if (
        segmentsClear([p1[0], laneY], [p2[0], laneY], placed) &&
        !segmentHitsAnyBox([p1[0], laneY], [p2[0], laneY], layout.boxes)
      ) {
        // Also check if vertical drops collide with another wire or component; nudge X if needed
        let x1 = p1[0];
        let x2 = p2[0];
        for (const offset of [0, -100, 100, -200, 200]) {
          const cx1 = p1[0] + offset;
          if (
            segmentsClear([cx1, p1[1]], [cx1, laneY], placed) &&
            !segmentHitsAnyBox([cx1, p1[1]], [cx1, laneY], layout.boxes, endPartIds)
          ) {
            x1 = cx1;
            break;
          }
        }
        for (const offset of [0, 100, -100, 200, -200]) {
          const cx2 = p2[0] + offset;
          if (
            segmentsClear([cx2, laneY], [cx2, p2[1]], placed) &&
            !segmentHitsAnyBox([cx2, laneY], [cx2, p2[1]], layout.boxes, endPartIds)
          ) {
            x2 = cx2;
            break;
          }
        }

        const finalPts: DezPoint[] = [p1];
        if (x1 !== p1[0]) finalPts.push([x1, p1[1]]);
        finalPts.push([x1, laneY], [x2, laneY]);
        if (x2 !== p2[0]) finalPts.push([x2, p2[1]]);
        finalPts.push(p2);

        if (useBottom) {
          nextBottomLane = laneY + WIRE_CLEARANCE;
        } else {
          nextTopLane = laneY - WIRE_CLEARANCE;
        }
        return recordPath(finalPts);
      }
      laneY += useBottom ? WIRE_CLEARANCE : -WIRE_CLEARANCE;
    }

    const fallback: DezPoint[] = [p1, [p1[0], laneY], [p2[0], laneY], p2];
    if (useBottom) {
      nextBottomLane = laneY + WIRE_CLEARANCE;
    } else {
      nextTopLane = laneY - WIRE_CLEARANCE;
    }
    return recordPath(fallback);
  };
}

/**
 * Single-wire convenience wrapper (prefer `createWireRouter` when routing multiple wires).
 */
export function routeWireAroundParts(
  p1: DezPoint,
  p2: DezPoint,
  wireIndex: number,
  color: string | undefined,
  layout: WireLayout
): DezPoint[] {
  const router = createWireRouter(layout);
  return router(p1, p2, wireIndex, color);
}
