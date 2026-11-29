import { buildWasmHash } from "@/lib/dez/codec";
import type {
  CircuitEngineAdapter,
  EngineCapabilities,
  EngineLaunchOptions,
} from "@/lib/engine/types";

/**
 * Option 1 Engine Adapter: drives the self-hosted C++/SDL3 WebAssembly canvas
 * inside a same-origin iframe host shell (`web/public/wasm/app` or `embed`).
 */
export class WasmIframeAdapter implements CircuitEngineAdapter {
  readonly capabilities: EngineCapabilities = {
    mode: "wasm-iframe",
    supportsLiveSimulation: true,
    supportsGerberExport: true,
    supportsDirectDocumentSync: true,
  };

  constructor(private readonly baseUrl: string = "/wasm") {}

  /** Builds a hash-parameterized launch URL understood by `loader.js`. */
  buildLaunchUrl(options: EngineLaunchOptions): string {
    const folder = options.embed ? "embed" : "app";
    const hash = buildWasmHash({
      example: options.exampleIndex,
      encodedData: options.encodedData,
      srcUrl: options.srcUrl,
      view: options.view,
      sim: options.simulate,
    });
    return `${this.baseUrl.replace(/\/+$/, "")}/${folder}/index.html${hash}`;
  }
}

export const localWasmAdapter = new WasmIframeAdapter("/wasm");
