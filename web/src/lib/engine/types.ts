import type { DezDocument, DezView } from "@/types/dez";

/**
 * Engine abstraction boundary.
 *
 * Option 1 implements this via the Emscripten WASM host page (`public/wasm/app/`).
 * Upgrading to Option 2 (React UI + C++ WASM Worker) only requires adding a new
 * adapter implementing this contract without changing Next.js routes or storage.
 */
export type EngineMode = "wasm-iframe" | "wasm-worker" | "native-bridge";

export interface EngineCapabilities {
  mode: EngineMode;
  supportsLiveSimulation: boolean;
  supportsGerberExport: boolean;
  supportsDirectDocumentSync: boolean;
}

export interface EngineLaunchOptions {
  exampleIndex?: number;
  encodedData?: string;
  srcUrl?: string;
  view?: DezView;
  simulate?: boolean;
  embed?: boolean;
}

export interface WasmRuntimeManifest {
  syncedAt: string;
  examplesCount: number;
  localWasmReady: boolean;
}

export interface CircuitEngineAdapter {
  readonly capabilities: EngineCapabilities;
  buildLaunchUrl(options: EngineLaunchOptions): string;
  exportDocument?(doc: DezDocument): Promise<string>;
}
