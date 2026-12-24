import { BattleState, arcadeBattle, levelDef } from "@ronriku/core";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { auditArcade, proofHash } from "../scripts/audit-arcade.ts";

/** A winning Battle for world 0 level 0, with its stars. */
function battleWin(): { proof: string; stars: number } {
  const state = new BattleState(arcadeBattle(levelDef(0, 0), 0));
  let answers = "";
  while (!state.over) {
    answers += `${state.current.answer}@500,`;
    state.answer(state.current.answer, 500);
  }
  return { proof: `B1:v2h0|${answers}|`, stars: state.stars };
}

type Row = Record<string, unknown>;

/** Just enough of supabase-js for the audit: paged selects and an upsert. Records every write. */
function stubDb(tables: Record<string, Row[]>, deletedUser?: string) {
  const writes: { table: string; rows: Row[] }[] = [];
  const db = {
    from(table: string) {
      let rows = tables[table] ?? [];
      const query = {
        select: () => query,
        not: (column: string) => {
          rows = rows.filter((r) => r[column] !== null);
          return query;
        },
        order: () => query,
        range: async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }),
        upsert: async (written: Row[]) => {
          if (written.some((r) => r.user_id === deletedUser)) return { error: { code: "23503", message: "foreign key" } };
          writes.push({ table, rows: written });
          return { error: null };
        },
      };
      return query;
    },
  };
  return { db: db as unknown as SupabaseClient, writes };
}

const user = "00000000-0000-4000-8000-000000000001";

describe("auditArcade", () => {
  const { proof, stars } = battleWin();

  it("records a verdict for each kind of row and writes nowhere else", async () => {
    const { db, writes } = stubDb({
      level_progress: [
        { user_id: user, world: 0, level: 0, stars, proof },
        { user_id: user, world: 0, level: 1, stars: 3, proof: "B1:v2h0|-999@500,-999@500,-999@500,|" },
        { user_id: user, world: 0, level: 2, stars: 1, proof: "D1:legacy" },
        { user_id: user, world: 0, level: 3, stars: 1, proof: null },
      ],
      arcade_audit: [],
    });
    const summary = await auditArcade(db);
    expect(summary).toMatchObject({ checked: 3, verified: 1, rejected: 1, unverifiable: 1, errors: 0, reasons: { not_won: 1, no_heat: 1 } });
    expect(writes.map((w) => w.table)).toEqual(["arcade_audit"]);
    expect(writes[0].rows.map((r) => [r.level, r.status, r.reason, r.replay_stars])).toEqual([
      [0, "verified", null, stars],
      [1, "rejected", "not_won", 0],
      [2, "unverifiable", "no_heat", null],
    ]);
  });

  it("skips unchanged rows, and audits again when the proof or stars change", async () => {
    const row = { user_id: user, world: 0, level: 0 };
    const audited = { ...row, proof_hash: proofHash(proof), claimed_stars: stars };
    const same = stubDb({ level_progress: [{ ...row, stars, proof }], arcade_audit: [audited] });
    expect(await auditArcade(same.db)).toMatchObject({ checked: 0, unchanged: 1 });
    expect(same.writes[0]?.rows ?? []).toHaveLength(0);

    const newStars = stubDb({ level_progress: [{ ...row, stars: 1, proof }], arcade_audit: [{ ...audited, claimed_stars: 3 }] });
    expect(await auditArcade(newStars.db)).toMatchObject({ checked: 1, unchanged: 0 });

    const newProof = stubDb({ level_progress: [{ ...row, stars, proof: `${proof}s0,` }], arcade_audit: [audited] });
    expect(await auditArcade(newProof.db)).toMatchObject({ checked: 1, unchanged: 0 });
  });

  it("writes nothing on a dry run and does not need the audit table", async () => {
    const { db, writes } = stubDb({ level_progress: [{ user_id: user, world: 0, level: 0, stars, proof }] });
    expect(await auditArcade(db, { dryRun: true })).toMatchObject({ checked: 1, verified: 1 });
    expect(writes).toHaveLength(0);
  });

  it("reads every page", async () => {
    const rows = Array.from({ length: 2500 }, (_, i) => ({ user_id: `player-${i}`, world: 0, level: 0, stars, proof }));
    const { db } = stubDb({ level_progress: rows });
    const summary = await auditArcade(db, { dryRun: true });
    expect(summary.checked).toBe(2500);
  });

  it("audits a row once when an insert during the run shifts the pages", async () => {
    const rows = Array.from({ length: 1000 }, (_, i) => ({ user_id: `player-${i}`, world: 0, level: 0, stars, proof }));
    const { db, writes } = stubDb({ level_progress: [...rows, rows[999]] });
    expect((await auditArcade(db)).checked).toBe(1000);
    expect(writes.flatMap((w) => w.rows)).toHaveLength(1000);
  });

  it("keeps the other verdicts when one player deleted their account mid-run", async () => {
    const rows = ["gone", "a", "b"].map((user_id) => ({ user_id, world: 0, level: 0, stars, proof }));
    const { db, writes } = stubDb({ level_progress: rows }, "gone");
    expect(await auditArcade(db)).toMatchObject({ checked: 3, errors: 0 });
    expect(writes.flatMap((w) => w.rows.map((r) => r.user_id))).toEqual(["a", "b"]);
  });
});
