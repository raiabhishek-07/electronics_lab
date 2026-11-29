import fs from "node:fs";
import path from "node:path";

/**
 * Checks on the server whether the compiled Emscripten WebAssembly runtime
 * (`designElectronics.wasm` + `designElectronics.js`) exists in `public/wasm/app/`.
 */
export function hasLocalWasmBinary(): boolean {
  const wasmPath = path.join(process.cwd(), "public", "wasm", "app", "designElectronics.wasm");
  const jsPath = path.join(process.cwd(), "public", "wasm", "app", "designElectronics.js");
  return fs.existsSync(wasmPath) && fs.existsSync(jsPath);
}
