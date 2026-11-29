import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Keypair, Transaction } from "@solana/web3.js";
import { blinkShareUrl, challengeMetadata, parseChallengeQuery } from "./actions";
import { buildChallengeTx } from "./server/challengeTx";
import { CHALLENGE_PROGRAM_ID, challengeRecordAddress } from "./solana/challengeProgram";

// No database: the route must still serve an open challenge.
vi.stubEnv("SUPABASE_INTERNAL_URL", "");

const route = await import("../app/api/actions/daily/route");

const q = (s: string) => new URLSearchParams(s);
const SITE = "https://odlet.io";
const RESULT = { handle: "mewo", score: 1226, rank: 2 };

describe("parseChallengeQuery", () => {
  it("accepts a past day and a valid handle", () => {
    expect(parseChallengeQuery(q("day=80&by=mewo"), 90)).toEqual({ day: 80, handle: "mewo" });
  });

  it.each(["", "day=0", "day=91", "day=-3", "day=1e2", "day=abc"])("falls back to today for %j", (s) => {
    expect(parseChallengeQuery(q(s), 90).day).toBe(90);
  });

  it.each(["by=a", "by=has%20space", "by=%3Cscript%3E", `by=${"x".repeat(21)}`])("drops the bad handle %j", (s) => {
    expect(parseChallengeQuery(q(s), 90).handle).toBeNull();
  });
});

describe("challenge card", () => {
  it("shows a score only when the server supplied one", () => {
    expect(challengeMetadata({ day: 90 }, 90, SITE).title).toBe("Odlet Daily #090");
    expect(challengeMetadata({ day: 90, result: RESULT }, 90, SITE).title).toContain("@mewo scored 1226");
  });

  it("says so when the day has closed", () => {
    expect(challengeMetadata({ day: 89 }, 90, SITE).description).toContain("closed");
  });

  it("shares our own challenge page with the same query as the Action", () => {
    expect(blinkShareUrl(SITE, 90, "mewo")).toBe(`${SITE}/challenge?day=90&by=mewo`);
    expect(blinkShareUrl(SITE, 90, null)).toBe(`${SITE}/challenge?day=90`);
  });
});

describe("challenge transaction", () => {
  it("is one program instruction, paid and signed only by the player", () => {
    const player = Keypair.generate().publicKey;
    const raw = buildChallengeTx(player, { day: 90, result: RESULT }, Keypair.generate().publicKey.toBase58(), 100);
    const tx = Transaction.from(Buffer.from(raw, "base64"));
    expect(tx.feePayer?.equals(player)).toBe(true);
    expect(tx.signatures.map((s) => s.publicKey.toBase58())).toEqual([player.toBase58()]);
    expect(tx.instructions).toHaveLength(1);
    const ix = tx.instructions[0]!;
    expect(ix.programId.toBase58()).toBe(CHALLENGE_PROGRAM_ID);
    expect(ix.keys[1]!.pubkey.equals(challengeRecordAddress(player, 90))).toBe(true);
    // tag, day 90, score 1226, length 4, "mewo"
    expect([...ix.data]).toEqual([0, 90, 0, 0, 0, 0xca, 0x04, 0, 0, 4, ...Buffer.from("mewo")]);
  });
});

describe("/api/actions/daily", () => {
  const url = "http://localhost/api/actions/daily";

  it("answers preflight and GET with the Action CORS headers", async () => {
    expect(route.OPTIONS().headers.get("Access-Control-Allow-Origin")).toBe("*");
    const res = await route.GET(new NextRequest(`${url}?by=nobody`));
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Blockchain-Ids")).toMatch(/^solana:/);
    expect((await res.json()).type).toBe("action");
  });

  it.each(["{nope", "{}", JSON.stringify({ account: "not-a-key" })])("400 on body %j", async (body) => {
    const res = await route.POST(new NextRequest(url, { method: "POST", body }));
    expect(res.status).toBe(400);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});
