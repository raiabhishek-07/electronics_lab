import type { DezDocument, DezPartDef, DezPartInst, DezWire, DezView } from "@/types/dez";

/**
 * Canonical types for the Seko Labs unified circuit data model (`CircuitGraph`).
 *
 * Unlike view-only canvas state, `CircuitGraph` separates:
 * - Physical/visual placements (`views.breadboard`, `views.schematic`, `views.pcb`, `views.3d`)
 * - Logical electrical connectivity (`nets` computed via Union-Find across pins, wires, breadboards)
 * - Programmable component firmware (`sourceFiles` and `blockWorkspaces`)
 */

export type StudioViewMode = DezView | "3d";

export interface ComponentPinRef {
  partId: number;
  partLabel: string;
  pinId: string;
  pinName: string;
}

export interface CircuitNet {
  /** Stable sequential net identifier within a solve pass (`N1`, `GND`, ...). */
  id: string;
  /** Human-readable net name (explicit net label such as `GND`/`VCC` or `N1`, `N2`). */
  name: string;
  /** Whether this net carries an explicit global name (e.g. from `ground` / `netProp`). */
  isNamed: boolean;
  /** All component pins electrically shorted onto this net across all views. */
  pins: ComponentPinRef[];
  /** Wire IDs belonging to this net. */
  wireIds: number[];
}

export interface SourceFileEntry {
  id: string;
  partId: number;
  path: string;
  language: "cpp" | "ino" | "h";
  content: string;
}

export interface CircuitGraph {
  format: "seko-circuit-graph";
  version: 1;
  uid?: string;
  title: string;
  notes: string;
  author?: string;
  nextId: number;
  parts: DezPartInst[];
  wires: DezWire[];
  library: Record<string, DezPartDef>;
  sourceFiles: SourceFileEntry[];
  /** Preserved raw `.dez` metadata (`rules`, `notes_`, `github`, `saved`, `app`) for lossless round-trip. */
  legacyMeta: {
    app?: string;
    saved?: string;
    rules?: DezDocument["rules"];
    notes_?: DezDocument["notes_"];
    github?: DezDocument["github"];
  };
}

export interface NetlistSolveResult {
  nets: CircuitNet[];
  /** Maps `"partId:pinId"` -> `CircuitNet.id`. */
  pinToNetId: Record<string, string>;
  /** Maps `wireId` -> `CircuitNet.id`. */
  wireToNetId: Record<number, string>;
}
