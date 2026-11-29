import type { DezDocument, DezPartDef, DezPartInst, DezPoint, DezView } from "@/types/dez";
import type { CircuitGraph, CircuitNet, ComponentPinRef, NetlistSolveResult } from "./types";
import { UnionFind } from "./unionFind";

const VIEWS: readonly DezView[] = ["breadboard", "schematic", "pcb"];
const PIN_SNAP_MILS = 15;
const WIRE_JOIN_MILS = 3;

interface PinPlacementNode {
  nodeId: number;
  partId: number;
  partLabel: string;
  pinId: string;
  pinName: string;
  point: DezPoint;
}

function makePinKey(partId: number, pinId: string): string {
  return `${partId}:${pinId}`;
}

function applyPlacementTransform(
  local: DezPoint,
  at: DezPoint,
  rotDeg = 0,
  flip = false
): DezPoint {
  const x = flip ? -local[0] : local[0];
  const y = local[1];
  const quarterTurns = ((Math.round(rotDeg / 90) % 4) + 4) % 4;

  let rx = x;
  let ry = y;
  if (quarterTurns === 1) {
    rx = -y;
    ry = x;
  } else if (quarterTurns === 2) {
    rx = -x;
    ry = -y;
  } else if (quarterTurns === 3) {
    rx = y;
    ry = -x;
  }
  return [at[0] + rx, at[1] + ry];
}

function distance(a: DezPoint, b: DezPoint): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function spatialCellKey(pt: DezPoint, cellSize = 100): string {
  const cx = Math.floor(pt[0] / cellSize);
  const cy = Math.floor(pt[1] / cellSize);
  return `${cx}:${cy}`;
}

function isPartShownInView(part: DezPartInst, def: DezPartDef | undefined, view: DezView): boolean {
  const placement = part.views[view];
  if (!placement) return false;
  if (def?.views && def.views.length > 0 && !def.views.includes(view)) {
    return false;
  }
  return true;
}

function buildLibraryMap(doc: DezDocument | CircuitGraph): Record<string, DezPartDef> {
  if ("format" in doc && doc.format === "seko-circuit-graph") {
    return doc.library;
  }
  const map: Record<string, DezPartDef> = {};
  for (const def of doc.library ?? []) {
    map[def.type] = def;
  }
  return map;
}

/**
 * Pure TypeScript Union-Find electrical netlist solver compatible with `.dez` and `CircuitGraph`.
 *
 * Models:
 * 1. Internal component buses (such as breadboard 5-hole terminal strips and power rails)
 * 2. Physical pin-to-pin contact in a view (`<= 15 mil` snap radius, e.g. THT pins plugged into breadboard holes)
 * 3. Wire endpoints (both attached `{ part, pin }` refs and geometric wire-to-pin / wire-to-wire junctions)
 * 4. Named net labels (`netProp`, e.g. `GND`, `VCC`) connected across symbols and views
 */
export function solveCircuitNets(input: DezDocument | CircuitGraph): NetlistSolveResult {
  const library = buildLibraryMap(input);
  const pinDescriptors: ComponentPinRef[] = [];
  const pinNodeMap = new Map<string, number>();

  const ensurePinNode = (part: DezPartInst, pinId: string, pinName?: string): number => {
    const key = makePinKey(part.id, pinId);
    const existing = pinNodeMap.get(key);
    if (existing !== undefined) return existing;
    const nodeId = pinDescriptors.length;
    pinNodeMap.set(key, nodeId);
    pinDescriptors.push({
      partId: part.id,
      partLabel: part.label || part.type,
      pinId,
      pinName: pinName || pinId,
    });
    return nodeId;
  };

  for (const part of input.parts) {
    const def = library[part.type];
    if (def?.pins) {
      for (const pin of def.pins) {
        ensurePinNode(part, pin.id, pin.name ?? pin.id);
      }
    }
  }

  // Register any wire endpoint pins missing from embedded library metadata (e.g. compact .dez shares).
  const partsById = new Map<number, DezPartInst>(input.parts.map((p) => [p.id, p]));
  for (const wire of input.wires) {
    for (const end of [wire.from, wire.to]) {
      if (!end) continue;
      const part = partsById.get(end.part);
      if (part) {
        ensurePinNode(part, end.pin, end.pin);
      }
    }
  }

  const pinCount = pinDescriptors.length;
  const wireNodeMap = new Map<number, number>();
  let totalNodes = pinCount;
  for (const wire of input.wires) {
    wireNodeMap.set(wire.id, totalNodes++);
  }

  if (totalNodes === 0) {
    return { nets: [], pinToNetId: {}, wireToNetId: {} };
  }

  const uf = new UnionFind(totalNodes);

  for (const view of VIEWS) {
    const viewPins: PinPlacementNode[] = [];
    const pinGrid = new Map<string, PinPlacementNode[]>();

    for (const part of input.parts) {
      const def = library[part.type];
      if (!isPartShownInView(part, def, view)) continue;

      const placement = part.views[view];
      if (!placement || !def?.pins) continue;

      // Internal buses (breadboard rows/rails, dual GND/VCC pins, etc.)
      if (def.buses) {
        for (const bus of def.buses) {
          const headId = bus[0];
          if (!headId || bus.length < 2) continue;
          const firstNode = pinNodeMap.get(makePinKey(part.id, headId));
          if (firstNode === undefined) continue;
          for (let i = 1; i < bus.length; i++) {
            const memberId = bus[i];
            if (!memberId) continue;
            const nextNode = pinNodeMap.get(makePinKey(part.id, memberId));
            if (nextNode !== undefined) {
              uf.unite(firstNode, nextNode);
            }
          }
        }
      }

      for (const pin of def.pins) {
        const localPos = pin[view];
        if (!localPos) continue;
        const nodeId = pinNodeMap.get(makePinKey(part.id, pin.id));
        if (nodeId === undefined) continue;

        const worldPoint = applyPlacementTransform(
          localPos,
          placement.at,
          placement.rot ?? 0,
          Boolean(placement.flip)
        );
        const item: PinPlacementNode = {
          nodeId,
          partId: part.id,
          partLabel: part.label || part.type,
          pinId: pin.id,
          pinName: pin.name ?? pin.id,
          point: worldPoint,
        };
        viewPins.push(item);

        const cell = spatialCellKey(worldPoint);
        const bucket = pinGrid.get(cell);
        if (bucket) {
          bucket.push(item);
        } else {
          pinGrid.set(cell, [item]);
        }
      }
    }

    const queryNearPins = (pt: DezPoint, radius: number, cb: (pin: PinPlacementNode) => void) => {
      const cx = Math.floor(pt[0] / 100);
      const cy = Math.floor(pt[1] / 100);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = pinGrid.get(`${cx + dx}:${cy + dy}`);
          if (!bucket) continue;
          for (const candidate of bucket) {
            if (distance(candidate.point, pt) <= radius) {
              cb(candidate);
            }
          }
        }
      }
    };

    // Pin-to-pin contact (e.g., component leads inserted into breadboard holes)
    for (const pin of viewPins) {
      queryNearPins(pin.point, PIN_SNAP_MILS, (other) => {
        if (other.partId !== pin.partId) {
          uf.unite(pin.nodeId, other.nodeId);
        }
      });
    }

    // Wires attached explicitly or touching pins / other wire endpoints geometrically
    const wireEndGrid = new Map<string, Array<{ wireNode: number; point: DezPoint }>>();
    for (const wire of input.wires) {
      if (wire.view !== view) continue;
      const wireNode = wireNodeMap.get(wire.id);
      const startPt = wire.points[0];
      const endPt = wire.points[wire.points.length - 1];
      if (wireNode === undefined || !startPt || !endPt) continue;

      const endpoints: Array<[typeof wire.from, DezPoint]> = [
        [wire.from, startPt],
        [wire.to, endPt],
      ];

      for (const [ref, pt] of endpoints) {
        const cell = spatialCellKey(pt);
        const list = wireEndGrid.get(cell);
        if (list) list.push({ wireNode, point: pt });
        else wireEndGrid.set(cell, [{ wireNode, point: pt }]);

        if (ref) {
          const pinNode = pinNodeMap.get(makePinKey(ref.part, ref.pin));
          if (pinNode !== undefined) {
            uf.unite(wireNode, pinNode);
          }
        } else {
          queryNearPins(pt, PIN_SNAP_MILS, (nearPin) => {
            uf.unite(wireNode, nearPin.nodeId);
          });
        }
      }
    }

    // Wire-to-wire endpoint junctions within 3 mils
    for (const wire of input.wires) {
      if (wire.view !== view) continue;
      const wireNode = wireNodeMap.get(wire.id);
      const startPt = wire.points[0];
      const endPt = wire.points[wire.points.length - 1];
      if (wireNode === undefined || !startPt || !endPt) continue;
      for (const pt of [startPt, endPt]) {
        const cx = Math.floor(pt[0] / 100);
        const cy = Math.floor(pt[1] / 100);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const bucket = wireEndGrid.get(`${cx + dx}:${cy + dy}`);
            if (!bucket) continue;
            for (const other of bucket) {
              if (distance(other.point, pt) <= WIRE_JOIN_MILS) {
                uf.unite(wireNode, other.wireNode);
              }
            }
          }
        }
      }
    }
  }

  // Named global nets (`netProp`, e.g. GND symbols / VCC flags)
  const namedRootNode = new Map<string, number>();
  for (const part of input.parts) {
    const def = library[part.type];
    const firstPin = def?.pins?.[0];
    if (!def?.netProp || !firstPin) continue;
    const netName = part.props?.[def.netProp] ?? def.properties?.[def.netProp];
    if (!netName) continue;
    const pinNode = pinNodeMap.get(makePinKey(part.id, firstPin.id));
    if (pinNode === undefined) continue;

    const first = namedRootNode.get(netName);
    if (first === undefined) {
      namedRootNode.set(netName, pinNode);
    } else {
      uf.unite(first, pinNode);
    }
  }

  // Compact union-find components into clean Net objects
  const rootToExplicitName = new Map<number, string>();
  for (const [name, nodeId] of namedRootNode.entries()) {
    const root = uf.find(nodeId);
    if (!rootToExplicitName.has(root)) {
      rootToExplicitName.set(root, name);
    }
  }

  const rootToNet = new Map<number, CircuitNet>();
  const nets: CircuitNet[] = [];
  const pinToNetId: Record<string, string> = {};
  const wireToNetId: Record<number, string> = {};
  let autoNetSeq = 1;

  const ensureNetForRoot = (root: number): CircuitNet => {
    const existing = rootToNet.get(root);
    if (existing) return existing;
    const explicit = rootToExplicitName.get(root);
    const id = `net-${nets.length + 1}`;
    const name = explicit ?? `N${autoNetSeq++}`;
    const net: CircuitNet = {
      id,
      name,
      isNamed: Boolean(explicit),
      pins: [],
      wireIds: [],
    };
    rootToNet.set(root, net);
    nets.push(net);
    return net;
  };

  for (let i = 0; i < pinCount; i++) {
    const pin = pinDescriptors[i];
    if (!pin) continue;
    const net = ensureNetForRoot(uf.find(i));
    net.pins.push(pin);
    pinToNetId[makePinKey(pin.partId, pin.pinId)] = net.id;
  }

  for (const wire of input.wires) {
    const wNode = wireNodeMap.get(wire.id);
    if (wNode === undefined) continue;
    const net = ensureNetForRoot(uf.find(wNode));
    net.wireIds.push(wire.id);
    wireToNetId[wire.id] = net.id;
  }

  return { nets, pinToNetId, wireToNetId };
}
