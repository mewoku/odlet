/**
 * Client for programs/odlet-challenge (browser-safe: web3.js only).
 * Instruction data: tag u8 (0), day u32 LE, score u32 LE, handle length u8, handle bytes.
 * Accounts: player (signer, writable), record PDA ["challenge", player, day], system program.
 */
import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";

export const CHALLENGE_PROGRAM_ID = "8Zw8GwoPRrBr9FHLhptTAHriKFG6H3EE3Tbr2GfdL24d";

export interface ChallengeAcceptance {
  day: number;
  /** The challenger shown on the card; absent for an open challenge. */
  result?: { handle: string; score: number };
}

function dayBytes(day: number): Buffer {
  const out = Buffer.alloc(4);
  out.writeUInt32LE(day);
  return out;
}

/** One record per wallet per day. */
export function challengeRecordAddress(player: PublicKey, day: number): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("challenge"), player.toBuffer(), dayBytes(day)],
    new PublicKey(CHALLENGE_PROGRAM_ID),
  )[0];
}

export function acceptChallengeInstruction(player: PublicKey, c: ChallengeAcceptance): TransactionInstruction {
  const handle = Buffer.from(c.result?.handle ?? "", "utf8");
  const score = Buffer.alloc(4);
  score.writeUInt32LE(Math.max(0, c.result?.score ?? 0));
  return new TransactionInstruction({
    programId: new PublicKey(CHALLENGE_PROGRAM_ID),
    keys: [
      { pubkey: player, isSigner: true, isWritable: true },
      { pubkey: challengeRecordAddress(player, c.day), isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.concat([Buffer.from([0]), dayBytes(c.day), score, Buffer.from([handle.length]), handle]),
  });
}
