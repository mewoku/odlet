/**
 * Solana Actions ("Blinks") for sharing the Daily: https://solana.com/docs/advanced/actions
 * Pure helpers, safe in the browser and on the server (no web3.js, no secrets).
 *
 * The transaction behind the Blink is one instruction of programs/odlet-challenge on devnet, signed
 * by whoever accepts: it creates their record for that day. The score shown on the card is read from
 * the server's leaderboard, never from the link.
 */
import { handleSchema } from "./validation";

export const DEVNET_BLOCKCHAIN_ID = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";

export const ACTION_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.4",
  "X-Blockchain-Ids": DEVNET_BLOCKCHAIN_ID,
};

export interface Challenge {
  day: number;
  /** Present only when the server found this player on that day's board. */
  result?: { handle: string; score: number; rank: number };
}

export interface ChallengeQuery {
  day: number;
  handle: string | null;
}

/** Reads `?day=&by=`. Anything missing or malformed falls back to today's open challenge. */
export function parseChallengeQuery(params: URLSearchParams, today: number): ChallengeQuery {
  const raw = params.get("day") ?? "";
  const day = /^\d{1,6}$/.test(raw) ? Number(raw) : today;
  const handle = handleSchema.safeParse(params.get("by") ?? "");
  return { day: day >= 1 && day <= today ? day : today, handle: handle.success ? handle.data : null };
}

export const dayLabel = (day: number) => `#${String(day).padStart(3, "0")}`;

export function challengeMetadata(c: Challenge, today: number, siteUrl: string) {
  const open = c.day === today;
  const r = c.result;
  const title = r ? `@${r.handle} scored ${r.score} on Odlet Daily ${dayLabel(c.day)}` : `Odlet Daily ${dayLabel(c.day)}`;
  const description = [
    r ? `Rank #${r.rank} on that day's board.` : "Three puzzles, the same for everyone: Pattern, Spatial, Link.",
    "Accepting records it on Solana devnet: you pay the network fee and a small rent deposit in devnet SOL.",
    open ? `Then play at ${siteUrl}/daily/play` : `That day has closed. Today's Daily: ${siteUrl}/daily/play`,
  ].join(" ");
  return {
    type: "action" as const,
    icon: `${siteUrl}/icon.png`,
    title,
    description,
    label: r ? "Accept challenge" : "Take the Daily",
  };
}

export function challengeActionUrl(siteUrl: string, day: number, handle: string | null): string {
  const url = new URL("/api/actions/daily", siteUrl);
  url.searchParams.set("day", String(day));
  if (handle) url.searchParams.set("by", handle);
  return url.toString();
}

/**
 * The link people share. Our own /challenge page renders the card and signs it, so it does not depend
 * on a third-party renderer; Action clients unfurl the same URL through /actions.json.
 */
export function blinkShareUrl(siteUrl: string, day: number, handle: string | null): string {
  const url = new URL("/challenge", siteUrl);
  url.search = new URL(challengeActionUrl(siteUrl, day, handle)).search;
  return url.toString();
}
