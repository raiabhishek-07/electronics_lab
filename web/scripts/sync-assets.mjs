import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(webRoot, "..");
const assetsRoot = path.join(repoRoot, "assets");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing source directory: ${src}`);
  }
  ensureDir(dest);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// 1. Sync icons, images, and videos from unified assets/ into web/public/assets/
copyDir(path.join(assetsRoot, "icons"), path.join(webRoot, "public", "assets"));
copyDir(path.join(assetsRoot, "img"), path.join(webRoot, "public", "assets", "img"));
copyDir(path.join(assetsRoot, "video"), path.join(webRoot, "public", "assets", "video"));

// 2. Sync example .dez circuit files from assets/examples/
const exampleFiles = [];
ensureDir(path.join(webRoot, "public", "examples"));
for (const entry of fs.readdirSync(path.join(assetsRoot, "examples"), { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith(".dez")) {
    const srcPath = path.join(assetsRoot, "examples", entry.name);
    const destPath = path.join(webRoot, "public", "examples", entry.name);
    fs.copyFileSync(srcPath, destPath);
    exampleFiles.push(entry.name);
  }
}
const exampleCount = exampleFiles.length;
fs.writeFileSync(
  path.join(webRoot, "public", "examples", "index.json"),
  JSON.stringify({ files: exampleFiles.sort(), count: exampleCount }, null, 2) + "\n",
  "utf8"
);

// 3. Sync Blockly local sprites/sounds into web/public/blockly-media/ (zero external CDN requests)
const blocklyMediaSrc = path.join(webRoot, "node_modules", "blockly", "media");
if (fs.existsSync(blocklyMediaSrc)) {
  copyDir(blocklyMediaSrc, path.join(webRoot, "public", "blockly-media"));
}

// 4. Sync WebAssembly host shells (web/wasm-shell/app & embed) into public/wasm/
//    while preserving any compiled designElectronics.{js,wasm,data} binaries.
copyDir(path.join(webRoot, "wasm-shell", "app"), path.join(webRoot, "public", "wasm", "app"));
copyDir(path.join(webRoot, "wasm-shell", "embed"), path.join(webRoot, "public", "wasm", "embed"));
copyDir(path.join(assetsRoot, "icons"), path.join(webRoot, "public", "wasm", "assets"));

const wasmBinaryPath = path.join(webRoot, "public", "wasm", "app", "designElectronics.wasm");
const wasmJsPath = path.join(webRoot, "public", "wasm", "app", "designElectronics.js");
const wasmReady = fs.existsSync(wasmBinaryPath) && fs.existsSync(wasmJsPath);

const manifest = {
  syncedAt: new Date().toISOString(),
  examplesCount: exampleCount,
  localWasmReady: wasmReady,
};

ensureDir(path.join(webRoot, "public", "wasm"));
fs.writeFileSync(
  path.join(webRoot, "public", "wasm", "manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
  "utf8"
);

console.log(
  `[sync-assets] Synced assets, ${exampleCount} example .dez files, and WASM shell (localWasmReady=${wasmReady}).`
);
