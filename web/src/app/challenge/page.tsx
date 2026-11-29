import type { Metadata } from "next";
import { ChallengeView } from "@/components/challenge/ChallengeView";
import { PageHeader, PageShell } from "@/components/layout/PageShell";

export const metadata: Metadata = {
  title: "Daily challenge",
  description: "Accept an Odlet Daily challenge with a Solana devnet memo, then play the same three puzzles.",
};

export default async function ChallengePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["day", "by"]) {
    const value = params[key];
    if (typeof value === "string") query.set(key, value);
  }
  return (
    <PageShell palette="pattern">
      <PageHeader kicker="Daily" title="Challenge" />
      <ChallengeView query={query.toString()} />
    </PageShell>
  );
}
