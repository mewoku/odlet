/**
 * Runs the real builder against the real program on a local validator. Skipped unless
 * LOCAL_VALIDATOR_URL is set; see programs/odlet-challenge/README.md.
 */
import { describe, expect, it } from "vitest";
import { Connection, Keypair, LAMPORTS_PER_SOL, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { dayNumber } from "@ronriku/core";
import { buildChallengeTx } from "./server/challengeTx";
import { CHALLENGE_PROGRAM_ID, challengeRecordAddress, type ChallengeAcceptance } from "./solana/challengeProgram";

const url = process.env.LOCAL_VALIDATOR_URL;

describe.skipIf(!url)("odlet-challenge on a local validator", () => {
  const connection = new Connection(url ?? "http://127.0.0.1:8899", "confirmed");
  const today = dayNumber(new Date());

  async function funded() {
    const k = Keypair.generate();
    const signature = await connection.requestAirdrop(k.publicKey, LAMPORTS_PER_SOL);
    await connection.confirmTransaction({ signature, ...(await connection.getLatestBlockhash()) });
    return k;
  }

  async function accept(player: Keypair, challenge: ChallengeAcceptance) {
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
    const tx = Transaction.from(Buffer.from(buildChallengeTx(player.publicKey, challenge, blockhash, lastValidBlockHeight), "base64"));
    return sendAndConfirmTransaction(connection, tx, [player]);
  }

  it("creates the record once per wallet per day", async () => {
    const player = await funded();
    await accept(player, { day: today, result: { handle: "mewo", score: 1226 } });
    const record = await connection.getAccountInfo(challengeRecordAddress(player.publicKey, today));
    expect(record?.owner.toBase58()).toBe(CHALLENGE_PROGRAM_ID);
    const data = record!.data;
    expect(data).toHaveLength(70);
    expect(data[0]).toBe(1);
    expect(data.subarray(1, 33).equals(player.publicKey.toBuffer())).toBe(true);
    expect(data.readUInt32LE(33)).toBe(today);
    expect(data.readUInt32LE(37)).toBe(1226);
    expect(data.subarray(42, 42 + data[41]!).toString()).toBe("mewo");
    await expect(accept(player, { day: today })).rejects.toThrow(/custom program error: 0x0/);
    await accept(player, { day: today - 1 });
  }, 60_000);

  it("refuses day 0 and days that have not started", async () => {
    const player = await funded();
    await expect(accept(player, { day: 0 })).rejects.toThrow(/custom program error: 0x1/);
    await expect(accept(player, { day: today + 2 })).rejects.toThrow(/custom program error: 0x1/);
  }, 60_000);

  it("still works when someone pre-funded the record address", async () => {
    const player = await funded();
    const griefer = await funded();
    const address = challengeRecordAddress(player.publicKey, today);
    await sendAndConfirmTransaction(
      connection,
      new Transaction().add(SystemProgram.transfer({ fromPubkey: griefer.publicKey, toPubkey: address, lamports: 1_000_000 })),
      [griefer],
    );
    await accept(player, { day: today });
    expect((await connection.getAccountInfo(address))?.data).toHaveLength(70);
  }, 60_000);
});
