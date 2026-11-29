import type { DezPartDef, DezPoint, DezView } from "@/types/dez";

export type ComponentCategory =
  | "breadboard"
  | "microcontroller"
  | "passive"
  | "optoelectronic"
  | "electromechanical"
  | "sensor"
  | "ic"
  | "power"
  | "instrument";

export interface ComponentPropertyDef {
  key: string;
  label: string;
  type: "select" | "text";
  options?: readonly string[];
  defaultValue: string;
}

export interface ComponentPinSpec {
  id: string;
  name: string;
  type: "power" | "ground" | "digital" | "analog" | "passive" | "io";
  breadboard?: DezPoint;
  schematic?: DezPoint;
  pcb?: DezPoint;
}

export interface ComponentBounds2D {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ComponentSimulationMeta {
  engine: "spice" | "digital" | "avr8" | "esp32" | "esp8266" | "instrument" | "passive-structural";
  type: string;
  defaultParams?: Record<string, number | string>;
}

export interface ComponentLicenseMeta {
  source: string;
  license: string;
  attribution: string;
}

/**
 * Canonical Seko Labs universal component manifest linking 2D breadboard,
 * schematic, 3D model path, pin mapping, buses, simulation model, and license metadata.
 */
export interface ComponentManifest {
  id: string;
  name: string;
  category: ComponentCategory;
  version: string;
  description: string;
  labelPrefix: string;
  views: readonly DezView[];
  isBreadboard?: boolean;
  netProp?: string;
  bounds: {
    breadboard: ComponentBounds2D;
  };
  properties: Record<string, string>;
  propertyDefs: readonly ComponentPropertyDef[];
  pins: readonly ComponentPinSpec[];
  buses?: readonly (readonly string[])[];
  assets: {
    breadboardSvg?: string;
    breadboardSvgViewBox?: { x: number; y: number; w: number; h: number };
    schematicSvg?: string;
    model3dGlb?: string;
  };
  simulation: ComponentSimulationMeta;
  license: ComponentLicenseMeta;
}

/**
 * Converts a Seko Labs `ComponentManifest` into an embeddable `.dez` `DezPartDef`
 * so native studio circuits remain 100% exportable to `.dez` and `.seko`.
 */
export function manifestToDezPartDef(manifest: ComponentManifest): DezPartDef {
  return {
    type: manifest.id,
    title: manifest.name,
    category: manifest.category,
    description: manifest.description,
    labelPrefix: manifest.labelPrefix,
    views: [...manifest.views],
    ...(manifest.isBreadboard ? { isBreadboard: true } : {}),
    ...(manifest.netProp ? { netProp: manifest.netProp } : {}),
    properties: { ...manifest.properties },
    pins: manifest.pins.map((p) => ({
      id: p.id,
      name: p.name,
      ...(p.breadboard ? { breadboard: p.breadboard } : {}),
      ...(p.schematic ? { schematic: p.schematic } : {}),
      ...(p.pcb ? { pcb: p.pcb } : {}),
    })),
    ...(manifest.buses ? { buses: manifest.buses.map((b) => [...b]) } : {}),
    sim: manifest.simulation.type,
  };
}
