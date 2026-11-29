import type { CircuitGraph, NetlistSolveResult } from "@/lib/circuit/types";
import { getBoardProfile, type BoardPinOption } from "./boardProfiles";

export interface ResolvedBoardPinHint extends BoardPinOption {
  connectedDevices: string[];
  displayLabel: string;
}

/**
 * Inspects the active `CircuitGraph` and `NetlistSolveResult` to enrich MCU pins
 * with the components currently connected to each pin (e.g., `D13 -> LED1`).
 */
export function getBoardPinHints(
  graph: CircuitGraph | null,
  netlist: NetlistSolveResult,
  mcuPartId: number | null,
  boardType?: string
): ResolvedBoardPinHint[] {
  const mcuPart = graph?.parts.find((p) => p.id === mcuPartId);
  const profile = getBoardProfile(mcuPart?.type ?? boardType);

  if (!graph || !mcuPart) {
    return profile.pins.map((p) => ({
      ...p,
      connectedDevices: [],
      displayLabel: p.label,
    }));
  }

  const netMap = new Map(netlist.nets.map((n) => [n.id, n]));
  const partMap = new Map(graph.parts.map((p) => [p.id, p]));

  return profile.pins.map((pin) => {
    const directNetId = netlist.pinToNetId[`${mcuPart.id}:${pin.pinId}`];
    const directNet = directNetId ? netMap.get(directNetId) : undefined;
    const devices: string[] = [];

    if (directNet) {
      for (const ref of directNet.pins) {
        if (ref.partId === mcuPart.id) continue;
        const other = partMap.get(ref.partId);
        if (!other || other.type === "breadboard" || other.type === "pcb_board") continue;
        const tag = other.label || other.type;
        if (!devices.includes(tag)) devices.push(tag);
      }
    }

    const displayLabel =
      devices.length > 0 ? `${pin.label} → ${devices.slice(0, 2).join(", ")}` : pin.label;

    return {
      ...pin,
      connectedDevices: devices,
      displayLabel,
    };
  });
}

/**
 * Formats pin hints into Blockly dropdown tuples (`[label, cppToken]`),
 * filtering by capability (`digital` | `pwm` | `analog`) and prioritizing wired pins first.
 */
export function toBlocklyPinOptions(
  hints: readonly ResolvedBoardPinHint[],
  capability: "digital" | "pwm" | "analog"
): Array<[string, string]> {
  const filtered = hints.filter((p) =>
    capability === "pwm"
      ? p.supportsPwm
      : capability === "analog"
        ? p.supportsAnalog
        : p.supportsDigital
  );
  const sorted = [...filtered].sort((a, b) => {
    const aWired = a.connectedDevices.length > 0 ? 0 : 1;
    const bWired = b.connectedDevices.length > 0 ? 0 : 1;
    return aWired - bWired;
  });

  if (sorted.length === 0) {
    return [["13", "13"]];
  }
  return sorted.map((p) => [p.displayLabel, p.cppToken]);
}
