import JSZip from "jszip";
import { circuitGraphToDez, dezToCircuitGraph } from "@/lib/circuit/dezConverter";
import { solveCircuitNets } from "@/lib/circuit/netlist";
import type { CircuitGraph, SourceFileEntry } from "@/lib/circuit/types";
import { parseDezDocument } from "@/lib/dez/validator";

export const SEKO_ARCHIVE_FORMAT = "seko-labs-project" as const;
export const SEKO_ARCHIVE_VERSION = 1;

export interface SekoArchiveManifest {
  format: typeof SEKO_ARCHIVE_FORMAT;
  version: number;
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  partsCount: number;
  wiresCount: number;
  netsCount: number;
  sourceFiles: string[];
  hasBlockWorkspace: boolean;
}

export interface SekoProjectExportInput {
  id: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
  rawJson: string;
  sourceFiles?: SourceFileEntry[];
  blockWorkspaceXml?: string | null;
}

export interface ImportedSekoProject {
  title: string;
  rawJson: string;
  graph: CircuitGraph;
  sourceFiles: SourceFileEntry[];
  blockWorkspaceXml: string | null;
  manifest?: SekoArchiveManifest;
}

/**
 * Packages a Seko Labs project (`.dez` circuit, unified `CircuitGraph`, source sketches,
 * and optional Blockly workspace) into a portable `.seko` ZIP archive.
 */
export async function exportSekoArchiveBytes(
  input: SekoProjectExportInput
): Promise<Uint8Array> {
  const parsed = parseDezDocument(input.rawJson);
  if (!parsed.ok) {
    throw new Error(`Cannot export invalid circuit: ${parsed.error}`);
  }

  const graph = dezToCircuitGraph(parsed.data);
  if (input.sourceFiles && input.sourceFiles.length > 0) {
    graph.sourceFiles = input.sourceFiles;
  }
  const canonicalDez = JSON.stringify(circuitGraphToDez(graph), null, 2);
  const netResult = solveCircuitNets(graph);
  const now = new Date().toISOString();

  const manifest: SekoArchiveManifest = {
    format: SEKO_ARCHIVE_FORMAT,
    version: SEKO_ARCHIVE_VERSION,
    id: input.id,
    title: input.title || graph.title,
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
    partsCount: graph.parts.length,
    wiresCount: graph.wires.length,
    netsCount: netResult.nets.length,
    sourceFiles: graph.sourceFiles.map((f) => f.path),
    hasBlockWorkspace: Boolean(input.blockWorkspaceXml),
  };

  const zip = new JSZip();
  zip.file("manifest.json", JSON.stringify(manifest, null, 2) + "\n");
  zip.file("circuit.dez", canonicalDez + "\n");
  zip.file("circuit.graph.json", JSON.stringify(graph, null, 2) + "\n");

  for (const src of graph.sourceFiles) {
    const cleanPath = src.path.replace(/^\/+/, "");
    zip.file(`sketch/${cleanPath}`, src.content);
  }

  if (input.blockWorkspaceXml) {
    zip.file("blocks/workspace.xml", input.blockWorkspaceXml);
  }

  return zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
}

/**
 * Convenience browser wrapper returning a downloadable Blob (`application/zip`).
 */
export async function exportSekoArchiveBlob(input: SekoProjectExportInput): Promise<Blob> {
  const bytes = await exportSekoArchiveBytes(input);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: "application/zip" });
}

function isZipSignature(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

/**
 * Imports either a `.seko` ZIP bundle or a plain `.dez`/`.json` circuit file.
 */
export async function importProjectPayload(
  payload: ArrayBuffer | Uint8Array | string
): Promise<ImportedSekoProject> {
  if (typeof payload === "string") {
    const parsed = parseDezDocument(payload);
    if (!parsed.ok) {
      throw new Error(parsed.error);
    }
    const graph = dezToCircuitGraph(parsed.data);
    return {
      title: graph.title,
      rawJson: payload,
      graph,
      sourceFiles: graph.sourceFiles,
      blockWorkspaceXml: null,
    };
  }

  const bytes = payload instanceof Uint8Array ? payload : new Uint8Array(payload);
  if (!isZipSignature(bytes)) {
    const text = new TextDecoder().decode(bytes);
    return importProjectPayload(text);
  }

  const zip = await JSZip.loadAsync(bytes);
  const circuitFile = zip.file("circuit.dez");
  if (!circuitFile) {
    throw new Error("Invalid .seko archive: missing circuit.dez");
  }

  const rawDez = await circuitFile.async("string");
  const parsed = parseDezDocument(rawDez);
  if (!parsed.ok) {
    throw new Error(`Invalid circuit.dez inside .seko archive: ${parsed.error}`);
  }

  const graph = dezToCircuitGraph(parsed.data);

  // Merge any modified sketch files inside `sketch/` back onto matching sourceFiles
  const sketchFolder = zip.folder("sketch");
  if (sketchFolder) {
    const sketchFiles = Object.values(zip.files).filter(
      (entry) => !entry.dir && entry.name.startsWith("sketch/")
    );
    for (const entry of sketchFiles) {
      const relPath = entry.name.slice("sketch/".length);
      const content = await entry.async("string");
      const existing = graph.sourceFiles.find((f) => f.path === relPath);
      if (existing) {
        existing.content = content;
      } else {
        graph.sourceFiles.push({
          id: `src-imported-${relPath}`,
          partId: 0,
          path: relPath,
          language: relPath.endsWith(".h") ? "h" : relPath.endsWith(".cpp") ? "cpp" : "ino",
          content,
        });
      }
    }
  }

  let manifest: SekoArchiveManifest | undefined;
  const manifestFile = zip.file("manifest.json");
  if (manifestFile) {
    try {
      manifest = JSON.parse(await manifestFile.async("string")) as SekoArchiveManifest;
    } catch {
      manifest = undefined;
    }
  }

  const blockFile = zip.file("blocks/workspace.xml");
  const blockWorkspaceXml = blockFile ? await blockFile.async("string") : null;

  const syncedRawJson = JSON.stringify(circuitGraphToDez(graph), null, 2);
  return {
    title: manifest?.title || graph.title,
    rawJson: syncedRawJson,
    graph,
    sourceFiles: graph.sourceFiles,
    blockWorkspaceXml,
    manifest,
  };
}
