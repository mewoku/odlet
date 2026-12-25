import { NextResponse, type NextRequest } from "next/server";
import { clientKey, TokenBucket } from "@/lib/server/rateLimit";
import { renderPng, resolveFigure } from "@/lib/server/figures";
import { figureIdSchema } from "@/lib/validation";

export const runtime = "nodejs";

// PNG rendering is CPU work; responses are cacheable, so a modest bucket is plenty.
const limiter = new TokenBucket(120, 4);
// All visitors together: a render takes about 4 ms, so this keeps it under a fifth of one core.
const total = new TokenBucket(400, 40);

/** 256×256 PNG rendered by @ronriku/core (isometric raster, PLAN §5). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const own = limiter.take(clientKey(req.headers));
  const rl = own.ok ? total.take("all") : own;
  if (!rl.ok) return NextResponse.json({ error: "Too many requests." }, { status: 429, headers: { "retry-after": String(rl.retryAfterSeconds) } });
  const parsed = figureIdSchema.safeParse((await params).id);
  if (!parsed.success) return NextResponse.json({ error: "Invalid figure id." }, { status: 400 });
  const fig = await resolveFigure(parsed.data);
  if (!fig) return NextResponse.json({ error: "Figure not found." }, { status: 404 });
  let png: Buffer;
  try {
    png = renderPng(fig.encoding, 256);
  } catch {
    return NextResponse.json({ error: "Could not render figure." }, { status: 500 });
  }
  return new NextResponse(new Uint8Array(png), {
    headers: {
      "content-type": "image/png",
      "cache-control": "public, max-age=86400, immutable",
    },
  });
}
