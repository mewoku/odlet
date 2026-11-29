import "server-only";

import { Transaction, type PublicKey } from "@solana/web3.js";
import { acceptChallengeInstruction, type ChallengeAcceptance } from "../solana/challengeProgram";

/** One program instruction, fee paid and signed by `account`. Returned unsigned, base64, for the wallet to sign. */
export function buildChallengeTx(account: PublicKey, challenge: ChallengeAcceptance, blockhash: string, lastValidBlockHeight: number): string {
  const tx = new Transaction({ feePayer: account, blockhash, lastValidBlockHeight }).add(acceptChallengeInstruction(account, challenge));
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
}
