import { dezToCircuitGraph } from "@/lib/circuit/dezConverter";
import { solveCircuitNets } from "@/lib/circuit/netlist";
import type { CircuitGraph, SourceFileEntry } from "@/lib/circuit/types";
import { parseDezDocument } from "@/lib/dez/validator";
import {
  getElectronicsDb,
  type ProjectMetaRecord,
  type SourceFileRecord,
} from "@/lib/storage/electronicsDb";
import { exportSekoArchiveBlob, importProjectPayload } from "@/lib/storage/sekoArchive";

export interface StoredProject {
  id: string;
  title: string;
  updatedAt: string;
  partsCount: number;
  wiresCount: number;
  netsCount: number;
  sourceFilesCount: number;
  rawJson: string;
}

export interface StoredProjectBundle extends StoredProject {
  createdAt: string;
  graph: CircuitGraph;
  sourceFiles: SourceFileEntry[];
  blockWorkspaceXml: string | null;
}

export interface ProjectRepository {
  list(): Promise<StoredProject[]>;
  get(id: string): Promise<StoredProject | null>;
  save(rawJson: string, existingId?: string): Promise<StoredProject>;
  remove(id: string): Promise<void>;
}

const LEGACY_DB_NAME = "designElectronics-workspace";
const LEGACY_STORE_NAME = "projects";
const FALLBACK_KEY = "seko-web-projects-v2";
const LEGACY_FALLBACK_KEY = "de-web-projects-v1";

function makeId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `proj_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function readFallbackList(): StoredProject[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw =
      localStorage.getItem(FALLBACK_KEY) ?? localStorage.getItem(LEGACY_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as Partial<StoredProject>[]).map((item) => ({
      id: item.id || makeId(),
      title: item.title || "Untitled Design",
      updatedAt: item.updatedAt || new Date().toISOString(),
      partsCount: item.partsCount ?? 0,
      wiresCount: item.wiresCount ?? 0,
      netsCount: item.netsCount ?? 0,
      sourceFilesCount: item.sourceFilesCount ?? 0,
      rawJson: item.rawJson || "",
    }));
  } catch {
    return [];
  }
}

function writeFallbackList(items: StoredProject[]): void {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(FALLBACK_KEY, JSON.stringify(items));
}

async function readLegacyIndexedDbProjects(): Promise<Array<{ id: string; rawJson: string; updatedAt?: string }>> {
  if (typeof indexedDB === "undefined") return [];
  try {
    return await new Promise((resolve) => {
      const req = indexedDB.open(LEGACY_DB_NAME, 1);
      req.onerror = () => resolve([]);
      req.onupgradeneeded = () => {
        // Legacy DB did not exist yet; abort cleanly without creating stale empty DB.
        try {
          req.transaction?.abort();
        } catch {
          // ignore
        }
        resolve([]);
      };
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(LEGACY_STORE_NAME)) {
          db.close();
          resolve([]);
          return;
        }
        const tx = db.transaction(LEGACY_STORE_NAME, "readonly");
        const getReq = tx.objectStore(LEGACY_STORE_NAME).getAll();
        getReq.onsuccess = () => {
          const rows = Array.isArray(getReq.result)
            ? (getReq.result as Array<{ id: string; rawJson: string; updatedAt?: string }>)
            : [];
          db.close();
          resolve(rows);
        };
        getReq.onerror = () => {
          db.close();
          resolve([]);
        };
      };
    });
  } catch {
    return [];
  }
}

function buildComputedMetadata(rawJson: string, existingId?: string) {
  const parsed = parseDezDocument(rawJson);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  const graph = dezToCircuitGraph(parsed.data);
  const netResult = solveCircuitNets(graph);
  const now = new Date().toISOString();
  const id = existingId || parsed.data.uid || makeId();

  return {
    id,
    now,
    graph,
    netsCount: netResult.nets.length,
    record: {
      id,
      title: graph.title,
      updatedAt: now,
      partsCount: graph.parts.length,
      wiresCount: graph.wires.length,
      netsCount: netResult.nets.length,
      sourceFilesCount: graph.sourceFiles.length,
      rawJson,
    } satisfies StoredProject,
  };
}

/**
 * Browser-local persistence backed by Dexie (`SekoElectronicsStudioDB`) with normalized
 * tables for circuits, source files, Blockly workspaces, and firmware binaries, plus
 * automatic migration from legacy v1 storage and `localStorage` fallback.
 */
export class BrowserProjectRepository implements ProjectRepository {
  private migrated = false;

  private async ensureMigrated(): Promise<void> {
    if (this.migrated) return;
    this.migrated = true;

    const db = getElectronicsDb();
    if (!db) return;

    try {
      const count = await db.projects.count();
      if (count > 0) return;

      const legacyRows = await readLegacyIndexedDbProjects();
      for (const row of legacyRows) {
        if (row.rawJson) {
          await this.save(row.rawJson, row.id);
        }
      }
    } catch {
      // Non-fatal migration fallback
    }
  }

  async list(): Promise<StoredProject[]> {
    await this.ensureMigrated();
    const db = getElectronicsDb();
    if (!db) {
      return readFallbackList().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }

    try {
      const metas = await db.projects.orderBy("updatedAt").reverse().toArray();
      const circuits = await db.circuits.bulkGet(metas.map((m) => m.id));
      return metas.map((meta, idx) => ({
        id: meta.id,
        title: meta.title,
        updatedAt: meta.updatedAt,
        partsCount: meta.partsCount,
        wiresCount: meta.wiresCount,
        netsCount: meta.netsCount,
        sourceFilesCount: meta.sourceFilesCount,
        rawJson: circuits[idx]?.rawJson ?? "",
      }));
    } catch {
      return readFallbackList().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
  }

  async get(id: string): Promise<StoredProject | null> {
    await this.ensureMigrated();
    const db = getElectronicsDb();
    if (!db) {
      return readFallbackList().find((p) => p.id === id) ?? null;
    }

    try {
      const [meta, circuit] = await Promise.all([db.projects.get(id), db.circuits.get(id)]);
      if (!meta || !circuit) return null;
      return {
        id: meta.id,
        title: meta.title,
        updatedAt: meta.updatedAt,
        partsCount: meta.partsCount,
        wiresCount: meta.wiresCount,
        netsCount: meta.netsCount,
        sourceFilesCount: meta.sourceFilesCount,
        rawJson: circuit.rawJson,
      };
    } catch {
      return readFallbackList().find((p) => p.id === id) ?? null;
    }
  }

  async getBundle(id: string): Promise<StoredProjectBundle | null> {
    await this.ensureMigrated();
    const db = getElectronicsDb();
    if (!db) {
      const item = readFallbackList().find((p) => p.id === id);
      if (!item) return null;
      const parsed = parseDezDocument(item.rawJson);
      if (!parsed.ok) return null;
      const graph = dezToCircuitGraph(parsed.data);
      return {
        ...item,
        createdAt: item.updatedAt,
        graph,
        sourceFiles: graph.sourceFiles,
        blockWorkspaceXml: null,
      };
    }

    const [meta, circuit, files, block] = await Promise.all([
      db.projects.get(id),
      db.circuits.get(id),
      db.sourceFiles.where("projectId").equals(id).toArray(),
      db.blockWorkspaces.where("projectId").equals(id).first(),
    ]);
    if (!meta || !circuit) return null;

    const graph = JSON.parse(circuit.graphJson) as CircuitGraph;
    const sourceFiles: SourceFileEntry[] =
      files.length > 0
        ? files.map((f) => ({
            id: f.id,
            partId: f.partId,
            path: f.path,
            language: f.language,
            content: f.content,
          }))
        : graph.sourceFiles;

    return {
      id: meta.id,
      title: meta.title,
      createdAt: meta.createdAt,
      updatedAt: meta.updatedAt,
      partsCount: meta.partsCount,
      wiresCount: meta.wiresCount,
      netsCount: meta.netsCount,
      sourceFilesCount: sourceFiles.length,
      rawJson: circuit.rawJson,
      graph: { ...graph, sourceFiles },
      sourceFiles,
      blockWorkspaceXml: block?.xml ?? null,
    };
  }

  async save(
    rawJson: string,
    existingId?: string,
    options?: { blockWorkspaceXml?: string | null; sourceFiles?: SourceFileEntry[] }
  ): Promise<StoredProject> {
    await this.ensureMigrated();
    const computed = buildComputedMetadata(rawJson, existingId);
    const sourceFiles = options?.sourceFiles ?? computed.graph.sourceFiles;
    computed.graph.sourceFiles = sourceFiles;
    computed.record.sourceFilesCount = sourceFiles.length;

    const db = getElectronicsDb();
    if (!db) {
      const list = readFallbackList().filter((item) => item.id !== computed.id);
      list.unshift(computed.record);
      writeFallbackList(list);
      return computed.record;
    }

    try {
      const prevMeta = await db.projects.get(computed.id);
      const createdAt = prevMeta?.createdAt ?? computed.now;

      await db.transaction(
        "rw",
        [db.projects, db.circuits, db.sourceFiles, db.blockWorkspaces],
        async () => {
          const metaRow: ProjectMetaRecord = {
            id: computed.id,
            title: computed.record.title,
            createdAt,
            updatedAt: computed.now,
            partsCount: computed.record.partsCount,
            wiresCount: computed.record.wiresCount,
            netsCount: computed.record.netsCount,
            sourceFilesCount: sourceFiles.length,
          };
          await db.projects.put(metaRow);
          await db.circuits.put({
            projectId: computed.id,
            rawJson,
            graphJson: JSON.stringify(computed.graph),
            updatedAt: computed.now,
          });

          await db.sourceFiles.where("projectId").equals(computed.id).delete();
          if (sourceFiles.length > 0) {
            const rows: SourceFileRecord[] = sourceFiles.map((f) => ({
              id: `${computed.id}:${f.id}`,
              projectId: computed.id,
              partId: f.partId,
              path: f.path,
              language: f.language,
              content: f.content,
              updatedAt: computed.now,
            }));
            await db.sourceFiles.bulkPut(rows);
          }

          if (options?.blockWorkspaceXml !== undefined) {
            if (options.blockWorkspaceXml === null) {
              await db.blockWorkspaces.where("projectId").equals(computed.id).delete();
            } else {
              await db.blockWorkspaces.put({
                id: `${computed.id}:blocks`,
                projectId: computed.id,
                xml: options.blockWorkspaceXml,
                generatedCpp: "",
                updatedAt: computed.now,
              });
            }
          }
        }
      );

      return computed.record;
    } catch {
      const list = readFallbackList().filter((item) => item.id !== computed.id);
      list.unshift(computed.record);
      writeFallbackList(list);
      return computed.record;
    }
  }

  async remove(id: string): Promise<void> {
    await this.ensureMigrated();
    const db = getElectronicsDb();
    if (!db) {
      const list = readFallbackList().filter((item) => item.id !== id);
      writeFallbackList(list);
      return;
    }

    try {
      await db.transaction(
        "rw",
        [db.projects, db.circuits, db.sourceFiles, db.blockWorkspaces, db.firmwareArtifacts],
        async () => {
          await db.projects.delete(id);
          await db.circuits.delete(id);
          await db.sourceFiles.where("projectId").equals(id).delete();
          await db.blockWorkspaces.where("projectId").equals(id).delete();
          await db.firmwareArtifacts.where("projectId").equals(id).delete();
        }
      );
    } catch {
      const list = readFallbackList().filter((item) => item.id !== id);
      writeFallbackList(list);
    }
  }

  async exportSekoBlob(id: string): Promise<Blob> {
    const bundle = await this.getBundle(id);
    if (!bundle) {
      throw new Error("Project not found in local workspace.");
    }
    return exportSekoArchiveBlob({
      id: bundle.id,
      title: bundle.title,
      createdAt: bundle.createdAt,
      updatedAt: bundle.updatedAt,
      rawJson: bundle.rawJson,
      sourceFiles: bundle.sourceFiles,
      blockWorkspaceXml: bundle.blockWorkspaceXml,
    });
  }

  async importFile(file: File): Promise<StoredProject> {
    const buf = await file.arrayBuffer();
    const imported = await importProjectPayload(buf);
    return this.save(imported.rawJson, undefined, {
      sourceFiles: imported.sourceFiles,
      blockWorkspaceXml: imported.blockWorkspaceXml,
    });
  }
}

export const localProjectStore = new BrowserProjectRepository();
