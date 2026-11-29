import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { findExampleByIndex } from "@/lib/dez/examples";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";

const indexSchema = z.coerce.number().int().min(0).max(6);

/**
 * Serves validated starter `.dez` JSON files by integer index (0–6).
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ index: string }> }
) {
  const rl = checkRateLimit(`examples:${getClientIp(req)}`, 120, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const { index } = await context.params;
  const parsed = indexSchema.safeParse(index);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid example index." }, { status: 400 });
  }

  const meta = findExampleByIndex(parsed.data);
  if (!meta) {
    return NextResponse.json({ error: "Example not found." }, { status: 404 });
  }

  const filePath = path.join(process.cwd(), "public", "examples", meta.fileName);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Example asset missing; run npm run sync." }, { status: 500 });
  }

  const content = fs.readFileSync(filePath, "utf8");
  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
