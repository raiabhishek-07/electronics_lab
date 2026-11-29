/**
 * Raw DEFLATE + base64url encoder/decoder compatible with src/web.cpp and
 * docs/app/loader.js ("#d=...").
 *
 * Uses Web CompressionStream/DecompressionStream in browsers and falls back to
 * Node's built-in `node:zlib` during SSR or Vitest runs.
 */

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(b64url: string): Uint8Array {
  let b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4 !== 0) b64 += "=";
  if (typeof atob === "function") {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

export async function encodeSharePayload(jsonText: string): Promise<string> {
  const input = new TextEncoder().encode(jsonText);

  if (typeof CompressionStream === "function") {
    const stream = new Blob([input])
      .stream()
      .pipeThrough(new CompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    return bytesToBase64Url(new Uint8Array(buf));
  }

  const zlib = await import("node:zlib");
  const compressed = zlib.deflateRawSync(input);
  return bytesToBase64Url(new Uint8Array(compressed));
}

export async function decodeSharePayload(b64url: string): Promise<string> {
  const bytes = base64UrlToBytes(b64url);

  if (typeof DecompressionStream === "function") {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const stream = new Blob([copy])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(stream).text();
  }

  const zlib = await import("node:zlib");
  const raw = zlib.inflateRawSync(bytes);
  return new TextDecoder().decode(raw);
}

export interface ShareHashOptions {
  example?: number;
  encodedData?: string;
  srcUrl?: string;
  view?: "breadboard" | "schematic" | "pcb";
  sim?: boolean;
}

export function buildWasmHash(opts: ShareHashOptions): string {
  const parts: string[] = [];
  if (opts.encodedData) {
    parts.push(`d=${opts.encodedData}`);
  } else if (opts.srcUrl) {
    parts.push(`src=${encodeURIComponent(opts.srcUrl)}`);
  } else if (typeof opts.example === "number" && Number.isInteger(opts.example)) {
    parts.push(`example=${opts.example}`);
  }
  if (opts.view) parts.push(`view=${opts.view}`);
  if (opts.sim) parts.push("sim=1");
  return parts.length ? `#${parts.join("&")}` : "";
}
