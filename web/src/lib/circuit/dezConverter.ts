import type { DezDocument, DezPartDef } from "@/types/dez";
import { DEZ_FORMAT, DEZ_SUPPORTED_VERSION } from "@/types/dez";
import type { CircuitGraph, SourceFileEntry } from "./types";

function sanitizeFilename(label: string): string {
  const cleaned = label.replace(/[^a-z0-9_-]+/gi, "_").replace(/^_+|_+$/g, "");
  return cleaned || "sketch";
}

/**
 * Extracts firmware source files embedded on `.dez` programmable components (`part.code`)
 * while preserving the component reference for lossless round-tripping.
 */
function extractSourceFiles(doc: DezDocument): SourceFileEntry[] {
  const files: SourceFileEntry[] = [];
  for (const part of doc.parts) {
    if (typeof part.code === "string" && part.code.trim().length > 0) {
      files.push({
        id: `src-${part.id}`,
        partId: part.id,
        path: `${sanitizeFilename(part.label || part.type)}.ino`,
        language: "ino",
        content: part.code,
      });
    }
  }
  return files;
}

/**
 * Converts a validated `.dez` document into Seko Labs' unified `CircuitGraph` data model.
 */
export function dezToCircuitGraph(doc: DezDocument): CircuitGraph {
  const library: Record<string, DezPartDef> = {};
  for (const def of doc.library ?? []) {
    library[def.type] = def;
  }

  const maxPartId = doc.parts.reduce((max, p) => Math.max(max, p.id), 0);
  const maxWireId = doc.wires.reduce((max, w) => Math.max(max, w.id), 0);
  const fallbackNextId = Math.max(maxPartId, maxWireId) + 1;

  return {
    format: "seko-circuit-graph",
    version: 1,
    uid: doc.uid,
    title: doc.title?.trim() || "Untitled Design",
    notes: doc.notes ?? "",
    author: doc.author,
    nextId: doc.nextId ?? fallbackNextId,
    parts: doc.parts.map((part) => ({
      ...part,
      props: part.props ? { ...part.props } : undefined,
      views: { ...part.views },
    })),
    wires: doc.wires.map((wire) => ({
      ...wire,
      points: wire.points.map(([x, y]) => [x, y]),
      from: wire.from ? { ...wire.from } : undefined,
      to: wire.to ? { ...wire.to } : undefined,
    })),
    library,
    sourceFiles: extractSourceFiles(doc),
    legacyMeta: {
      app: doc.app,
      saved: doc.saved,
      rules: doc.rules,
      notes_: doc.notes_,
      github: doc.github,
    },
  };
}

/**
 * Converts a unified `CircuitGraph` back into a `.dez` document compatible with
 * the C++ WASM runtime and `.dez` exporters.
 */
export function circuitGraphToDez(graph: CircuitGraph): DezDocument {
  const codeByPart = new Map<number, string>();
  for (const file of graph.sourceFiles) {
    if (file.language === "ino" || file.language === "cpp") {
      codeByPart.set(file.partId, file.content);
    }
  }

  const parts = graph.parts.map((part) => {
    const updatedCode = codeByPart.get(part.id);
    if (updatedCode !== undefined) {
      return { ...part, code: updatedCode };
    }
    return part;
  });

  const library = Object.values(graph.library);

  return {
    format: DEZ_FORMAT,
    version: DEZ_SUPPORTED_VERSION,
    app: graph.legacyMeta.app ?? "Seko Labs Circuit Studio",
    uid: graph.uid,
    title: graph.title,
    author: graph.author,
    notes: graph.notes,
    saved: new Date().toISOString(),
    github: graph.legacyMeta.github,
    rules: graph.legacyMeta.rules,
    nextId: graph.nextId,
    parts,
    wires: graph.wires,
    notes_: graph.legacyMeta.notes_,
    ...(library.length > 0 ? { library } : {}),
  };
}
