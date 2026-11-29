import { NextResponse, type NextRequest } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { dayNumber } from "@ronriku/core";
import { ACTION_HEADERS, challengeMetadata, dayLabel, parseChallengeQuery, type Challenge, type ChallengeQuery } from "@/lib/actions";
import { publicEnv } from "@/lib/env";
import { buildChallengeTx } from "@/lib/server/challengeTx";
import { challengeRecordAddress } from "@/lib/solana/challengeProgram";
import { clientKey, TokenBucket } from "@/lib/server/rateLimit";
import { devnetConnection } from "@/lib/server/solana";
import { getAnonServerSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const limiter = new TokenBucket(60, 2);

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...ACTION_HEADERS, "Cache-Control": "no-store", ...extra } });
}

/** The public Daily board is the only source of a score. No board or no match: an open challenge. */
async function loadChallenge({ day, handle }: ChallengeQuery): Promise<Challenge> {
  const db = getAnonServerSupabase();
  if (!db || !handle) return { day };
  try {
    const { data, error } = await db.rpc("leaderboard", { p_scope: "daily", p_limit: 200, p_ref: String(day) });
    if (error || !Array.isArray(data)) return { day };
    const rows = data as { handle: string | null; score: number | null; rank: number | null }[];
    const row = rows.find((r) => r.handle?.toLowerCase() === handle.toLowerCase());
    if (!row?.handle || row.score == null || row.rank == null) return { day };
    return { day, result: { handle: row.handle, score: row.score, rank: row.rank } };
  } catch {
    return { day };
  }
}

function limited(req: NextRequest) {
  const gate = limiter.take(clientKey(req.headers));
  return gate.ok ? null : json({ message: "Too many requests. Try again shortly." }, 429, { "Retry-After": String(gate.retryAfterSeconds) });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTION_HEADERS });
}

export async function GET(req: NextRequest) {
  const blocked = limited(req);
  if (blocked) return blocked;
  const today = dayNumber(new Date());
  const challenge = await loadChallenge(parseChallengeQuery(req.nextUrl.searchParams, today));
  return json(challengeMetadata(challenge, today, publicEnv.siteUrl));
}

export async function POST(req: NextRequest) {
  const blocked = limited(req);
  if (blocked) return blocked;
  if (Number(req.headers.get("content-length") ?? 0) > 2048) return json({ message: "Request too large." }, 413);

  let account: PublicKey;
  try {
    const body = (await req.json()) as { account?: unknown };
    if (typeof body.account !== "string") throw new Error("account missing");
    account = new PublicKey(body.account);
  } catch {
    return json({ message: "Send JSON with a valid Solana `account`." }, 400);
  }

  const today = dayNumber(new Date());
  const challenge = await loadChallenge(parseChallengeQuery(req.nextUrl.searchParams, today));
  try {
    const connection = devnetConnection();
    if (await connection.getAccountInfo(challengeRecordAddress(account, challenge.day))) {
      return json({ message: `This wallet already accepted Daily ${dayLabel(challenge.day)}.` }, 409);
    }
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
    return json({
      type: "transaction",
      transaction: buildChallengeTx(account, challenge, blockhash, lastValidBlockHeight),
      message: `Challenge accepted. Play at ${publicEnv.siteUrl}/daily/play`,
    });
  } catch {
    return json({ message: "Solana devnet is not reachable right now. Try again." }, 502);
  }
}
