/**
 * Replays stored arcade proofs and records a verdict per level (service role). Read-only towards players: it
 * writes arcade_audit and nothing else, so a wrong verdict costs nobody shards or progress. See
 * packages/core/src/arcade/verify.ts for what a verdict can and cannot prove.
 *
 * Idempotent: rows whose proof and stars are unchanged since their last audit are skipped.
 * Usage: node scripts/audit-arcade.ts [--dry-run]   (--dry-run writes nothing and needs no arcade_audit table)
 */
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { verifyArcadeProof } from "@ronriku/core";
import { supabaseEnv } from "./env.ts";

const PAGE = 1000;
const FOREIGN_KEY_VIOLATION = "23503";

interface ProgressRow { user_id: string; world: number; level: number; stars: number; proof: string }
interface AuditedRow { user_id: string; world: number; level: number; proof_hash: string; claimed_stars: number }

export interface AuditSummary {
  checked: number;
  unchanged: number;
  verified: number;
  rejected: number;
  unverifiable: number;
  flagged: number;
  /** Rows the verifier crashed on. They get no verdict and are retried next run. */
  errors: number;
  reasons: Record<string, number>;
}

const key = (r: { user_id: string; world: number; level: number }) => `${r.user_id}/${r.world}/${r.level}`;
export const proofHash = (proof: string) => createHash("sha256").update(proof).digest("hex");

async function allRows<T extends { user_id: string; world: number; level: number }>(db: SupabaseClient, table: string, columns: string, onlyWithProof: boolean): Promise<T[]> {
  // Pages go by offset, so a row inserted during the run can show up twice: keep one per key. A row skipped the same
  // way is picked up by the next run.
  const rows = new Map<string, T>();
  for (let from = 0; ; from += PAGE) {
    let query = db.from(table).select(columns);
    if (onlyWithProof) query = query.not("proof", "is", null);
    const { data, error } = await query.order("user_id").order("world").order("level").range(from, from + PAGE - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    for (const row of data as unknown as T[]) rows.set(key(row), row);
    if (data.length < PAGE) return [...rows.values()];
  }
}

export async function auditArcade(db: SupabaseClient, opts: { dryRun?: boolean; log?: (line: string) => void } = {}): Promise<AuditSummary> {
  const log = opts.log ?? (() => {});
  const progress = await allRows<ProgressRow>(db, "level_progress", "user_id,world,level,stars,proof", true);
  const audited = new Map<string, AuditedRow>();
  if (!opts.dryRun)
    for (const row of await allRows<AuditedRow>(db, "arcade_audit", "user_id,world,level,proof_hash,claimed_stars", false)) audited.set(key(row), row);

  const summary: AuditSummary = { checked: 0, unchanged: 0, verified: 0, rejected: 0, unverifiable: 0, flagged: 0, errors: 0, reasons: {} };
  const verdicts: Record<string, unknown>[] = [];
  for (const row of progress) {
    const hash = proofHash(row.proof);
    const before = audited.get(key(row));
    if (before && before.proof_hash === hash && before.claimed_stars === row.stars) {
      summary.unchanged++;
      continue;
    }
    summary.checked++;
    try {
      const v = verifyArcadeProof(row.world, row.level, row.stars, row.proof);
      summary[v.status]++;
      const flags = v.status === "verified" ? v.flags : [];
      if (flags.length > 0) summary.flagged++;
      if (v.status !== "verified") summary.reasons[v.reason] = (summary.reasons[v.reason] ?? 0) + 1;
      if (v.status === "rejected") log(`rejected ${key(row)} stars=${row.stars}: ${v.reason}`);
      verdicts.push({
        user_id: row.user_id, world: row.world, level: row.level, proof_hash: hash, claimed_stars: row.stars, status: v.status,
        reason: v.status === "verified" ? null : v.reason,
        replay_stars: v.status === "unverifiable" ? null : v.stars ?? null,
        heat: v.status === "unverifiable" ? null : v.heat ?? null,
        flags, audited_at: new Date().toISOString(),
      });
    } catch (e) {
      summary.errors++;
      log(`error ${key(row)}: ${(e as Error).message}`);
    }
  }

  if (!opts.dryRun)
    for (let i = 0; i < verdicts.length; i += PAGE) {
      const batch = verdicts.slice(i, i + PAGE);
      const { error } = await db.from("arcade_audit").upsert(batch, { onConflict: "user_id,world,level" });
      if (!error) continue;
      if (error.code !== FOREIGN_KEY_VIOLATION) throw new Error(`arcade_audit: ${error.message}`);
      // A player deleted their account since the read: store the rest one by one.
      for (const row of batch) {
        const { error: rowError } = await db.from("arcade_audit").upsert([row], { onConflict: "user_id,world,level" });
        if (rowError && rowError.code !== FOREIGN_KEY_VIOLATION) throw new Error(`arcade_audit: ${rowError.message}`);
      }
    }
  log(`arcade audit${opts.dryRun ? " (dry run)" : ""}: ${JSON.stringify(summary)}`);
  return summary;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = supabaseEnv();
  const db = createClient(env.url, env.serviceRoleKey, { auth: { persistSession: false } });
  const summary = await auditArcade(db, { dryRun: process.argv.includes("--dry-run"), log: console.log });
  if (summary.errors > 0) process.exitCode = 1;
}
