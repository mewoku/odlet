"use client";

import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Transaction } from "@solana/web3.js";
import { CHALLENGE_PROGRAM_ID } from "@/lib/solana/challengeProgram";
import { PixelButton } from "../ui/PixelButton";
import { WalletConnect } from "../wallet/WalletConnect";

interface Card {
  title: string;
  description: string;
  label: string;
}

/** Renders the Daily Action (the same endpoint Blink clients use) and signs it with the connected wallet. */
export function ChallengeView({ query }: { query: string }) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const endpoint = `/api/actions/daily${query ? `?${query}` : ""}`;
  const [card, setCard] = useState<Card | null>(null);
  const [busy, setBusy] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch(endpoint, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const body = (await r.json()) as Card;
        if (live) setCard(body);
      })
      .catch(() => live && setError("Could not load the challenge. Reload to try again."));
    return () => {
      live = false;
    };
  }, [endpoint]);

  const accept = async () => {
    if (!publicKey) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ account: publicKey.toBase58() }),
      });
      const body = (await res.json()) as { transaction?: string; message?: string };
      if (!res.ok || !body.transaction) throw new Error(body.message ?? "Could not prepare the transaction.");
      const tx = Transaction.from(Uint8Array.from(atob(body.transaction), (c) => c.charCodeAt(0)));
      // Never hand the wallet anything but the one challenge instruction, paid by the connected account.
      const [instruction, ...others] = tx.instructions;
      if (!tx.feePayer?.equals(publicKey) || others.length > 0 || instruction?.programId.toBase58() !== CHALLENGE_PROGRAM_ID) {
        throw new Error("Unexpected transaction. Nothing was signed.");
      }
      const blockhash = tx.recentBlockhash!;
      const lastValidBlockHeight = tx.lastValidBlockHeight ?? (await connection.getLatestBlockhash()).lastValidBlockHeight;
      const sig = await sendTransaction(tx, connection);
      const result = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (result.value.err) throw new Error("The transaction failed on devnet.");
      setSignature(sig);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Signing failed.";
      setError(
        /insufficient|debit an account|InvalidAccountForFee|Unexpected error/i.test(message)
          ? `${message} Check that your wallet is set to devnet and holds devnet SOL (faucet.solana.com).`
          : message,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="px-panel mx-auto flex max-w-[760px] flex-col items-start gap-4 p-4 sm:p-6" data-accent="true">
      {card && (
        <>
          <h2 className="text-[26px] leading-8 text-accent">{card.title}</h2>
          <p className="max-w-[560px] text-[15px] leading-6 text-muted">{card.description}</p>
        </>
      )}
      {!card && !error && <p className="font-label text-[13px] text-muted">LOADING…</p>}
      {signature ? (
        <>
          <p className="font-label text-[18px] text-accent-2">CHALLENGE ACCEPTED</p>
          <a className="text-[13px] underline" href={`https://explorer.solana.com/tx/${signature}?cluster=devnet`} target="_blank" rel="noreferrer">
            See it on Solana Explorer (devnet)
          </a>
        </>
      ) : (
        card && (
          <div className="flex flex-wrap gap-3">
            <WalletConnect />
            {publicKey && (
              <PixelButton onClick={() => void accept()} disabled={busy}>
                {busy ? "Signing…" : card.label}
              </PixelButton>
            )}
          </div>
        )
      )}
      <PixelButton href="/daily/play" variant="secondary">
        Play today&apos;s Daily
      </PixelButton>
      {error && (
        <p role="alert" className="text-[13px] leading-5 text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
