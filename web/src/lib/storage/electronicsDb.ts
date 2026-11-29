import Dexie, { type Table } from "dexie";

export interface ProjectMetaRecord {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  partsCount: number;
  wiresCount: number;
  netsCount: number;
  sourceFilesCount: number;
}

export interface CircuitRecord {
  projectId: string;
  rawJson: string;
  graphJson: string;
  updatedAt: string;
}

export interface SourceFileRecord {
  id: string;
  projectId: string;
  partId: number;
  path: string;
  language: "cpp" | "ino" | "h";
  content: string;
  updatedAt: string;
}

export interface BlockWorkspaceRecord {
  id: string;
  projectId: string;
  xml: string;
  generatedCpp: string;
  updatedAt: string;
}

export interface FirmwareArtifactRecord {
  id: string;
  projectId: string;
  boardFqbn: string;
  format: "hex" | "bin" | "elf";
  dataBase64: string;
  updatedAt: string;
}

/**
 * Browser-local Dexie IndexedDB database for Seko Labs Electronics Studio.
 * Stores all projects, circuit graphs, source sketches, Blockly workspaces,
 * and compiled firmware binaries locally on the user's device.
 */
export class ElectronicsStudioDB extends Dexie {
  projects!: Table<ProjectMetaRecord, string>;
  circuits!: Table<CircuitRecord, string>;
  sourceFiles!: Table<SourceFileRecord, string>;
  blockWorkspaces!: Table<BlockWorkspaceRecord, string>;
  firmwareArtifacts!: Table<FirmwareArtifactRecord, string>;

  constructor() {
    super("SekoElectronicsStudioDB");
    this.version(1).stores({
      projects: "id, title, updatedAt, createdAt",
      circuits: "projectId, updatedAt",
      sourceFiles: "id, projectId, [projectId+path], updatedAt",
      blockWorkspaces: "id, projectId, updatedAt",
      firmwareArtifacts: "id, projectId, boardFqbn, updatedAt",
    });
  }
}

let dbInstance: ElectronicsStudioDB | null = null;

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

export function getElectronicsDb(): ElectronicsStudioDB | null {
  if (!isIndexedDbAvailable()) return null;
  if (!dbInstance) {
    dbInstance = new ElectronicsStudioDB();
  }
  return dbInstance;
}
