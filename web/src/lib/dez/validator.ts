import {
  DEZ_SUPPORTED_VERSION,
  dezDocumentSchema,
  dezPartFileSchema,
  type DezDocument,
  type DezPartFile,
} from "@/types/dez";

export interface ParseResult<T> {
  ok: true;
  data: T;
  warnings: string[];
}

export interface ParseError {
  ok: false;
  error: string;
}

/**
 * Validates raw UTF-8 JSON text as a designElectronics `.dez` project.
 * Preserves unknown fields per docs/FILE_FORMAT.md compatibility rules.
 */
export function parseDezDocument(rawJson: string): ParseResult<DezDocument> | ParseError {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON syntax.",
    };
  }

  const result = dezDocumentSchema.safeParse(parsed);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const where = firstIssue?.path.length ? firstIssue.path.join(".") : "root";
    return {
      ok: false,
      error: `Invalid .dez project at "${where}": ${firstIssue?.message ?? "schema mismatch"}`,
    };
  }

  const warnings: string[] = [];
  if (result.data.version > DEZ_SUPPORTED_VERSION) {
    warnings.push(
      `This file uses format version ${result.data.version}; newer fields will be preserved when inspecting.`
    );
  }

  return { ok: true, data: result.data, warnings };
}

/**
 * Validates a `.dezpart` custom component JSON definition.
 */
export function parseDezPartFile(rawJson: string): ParseResult<DezPartFile> | ParseError {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON syntax.",
    };
  }

  const result = dezPartFileSchema.safeParse(parsed);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const where = firstIssue?.path.length ? firstIssue.path.join(".") : "root";
    return {
      ok: false,
      error: `Invalid .dezpart file at "${where}": ${firstIssue?.message ?? "schema mismatch"}`,
    };
  }

  return { ok: true, data: result.data, warnings: [] };
}

export interface BomEntry {
  type: string;
  title: string;
  labels: string[];
  quantity: number;
  summaryProps: string;
}

export interface DesignSummary {
  title: string;
  partsCount: number;
  wiresCount: number;
  notesCount: number;
  sketchesCount: number;
  viewsUsed: Array<"breadboard" | "schematic" | "pcb">;
  bom: BomEntry[];
}

/**
 * Extracts a Bill of Materials and view/part summary from a validated `.dez` document.
 */
export function summarizeDezDocument(doc: DezDocument): DesignSummary {
  const titleByType = new Map<string, string>();
  for (const def of doc.library ?? []) {
    titleByType.set(def.type, def.title);
  }

  const viewsSet = new Set<"breadboard" | "schematic" | "pcb">();
  const grouped = new Map<string, BomEntry>();
  let sketchesCount = 0;

  for (const part of doc.parts) {
    if (part.views.breadboard && !part.views.breadboard.hidden) viewsSet.add("breadboard");
    if (part.views.schematic && !part.views.schematic.hidden) viewsSet.add("schematic");
    if (part.views.pcb && !part.views.pcb.hidden) viewsSet.add("pcb");
    if (part.code && part.code.trim().length > 0) sketchesCount++;

    const propEntries = Object.entries(part.props ?? {}).sort(([a], [b]) => a.localeCompare(b));
    const summaryProps = propEntries.map(([k, v]) => `${k}: ${v}`).join("; ");
    const groupKey = `${part.type}::${summaryProps}`;
    const existing = grouped.get(groupKey);
    if (existing) {
      existing.quantity += 1;
      existing.labels.push(part.label);
    } else {
      grouped.set(groupKey, {
        type: part.type,
        title: titleByType.get(part.type) ?? part.type,
        labels: [part.label],
        quantity: 1,
        summaryProps,
      });
    }
  }

  return {
    title: doc.title?.trim() || "Untitled Design",
    partsCount: doc.parts.length,
    wiresCount: doc.wires.length,
    notesCount: doc.notes_?.length ?? 0,
    sketchesCount,
    viewsUsed: Array.from(viewsSet),
    bom: Array.from(grouped.values()).sort((a, b) => b.quantity - a.quantity || a.type.localeCompare(b.type)),
  };
}
