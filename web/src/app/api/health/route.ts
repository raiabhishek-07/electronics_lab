import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { SITE_CONFIG } from "@/config/site";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";

/**
 * Health & WASM runtime readiness check endpoint.
 * Used by Docker healthchecks, uptime monitors, and diagnostic tooling.
 */
export async function GET(req: Request) {
  const rl = checkRateLimit(`health:${getClientIp(req)}`, 180, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const manifestPath = path.join(process.cwd(), "public", "wasm", "manifest.json");
  let localWasmReady = false;
  let examplesCount = 0;

  try {
    const raw = fs.readFileSync(manifestPath, "utf8");
    const parsed = JSON.parse(raw) as { localWasmReady?: boolean; examplesCount?: number };
    localWasmReady = Boolean(parsed.localWasmReady);
    examplesCount = typeof parsed.examplesCount === "number" ? parsed.examplesCount : 0;
  } catch {
    const wasmFile = path.join(process.cwd(), "public", "wasm", "app", "designElectronics.wasm");
    localWasmReady = fs.existsSync(wasmFile);
  }

  return NextResponse.json({
    ok: true,
    company: SITE_CONFIG.companyName,
    product: SITE_CONFIG.productName,
    localWasmReady,
    examplesCount,
  });
}
