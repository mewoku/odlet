import { BattleState, arcadeBattle, levelDef } from "@ronriku/core";
import { describe, expect, it } from "vitest";
import { auditArcade } from "../scripts/audit-arcade.ts";
import { admin, newPlayer, rpc, shards } from "./helpers.ts";

function battleWin() {
  const state = new BattleState(arcadeBattle(levelDef(0, 0), 0));
  let answers = "";
  while (!state.over) {
    answers += `${state.current.answer}@500,`;
    state.answer(state.current.answer, 500);
  }
  return { proof: `B1:v2h0|${answers}|`, stars: state.stars };
}

const clear = (stars: number, proof: string) =>
  ({ p_world: 0, p_level: 0, p_mode: "battle", p_stars: stars, p_elapsed_ms: 30000, p_proof: proof });
const verdict = (user: string) =>
  admin.from("arcade_audit").select("status,reason,replay_stars,claimed_stars").eq("user_id", user).eq("world", 0).eq("level", 0).single();

describe("arcade audit", () => {
  it("is closed to players", async () => {
    const p = await newPlayer();
    const res = await p.db.from("arcade_audit").select("*").limit(1);
    expect(res.error).not.toBeNull();
  });

  it("verifies a real win, skips it next time, and leaves the player's shards alone", async () => {
    const p = await newPlayer();
    const { proof, stars } = battleWin();
    await rpc(p.db, "complete_arcade_level", clear(stars, proof));
    const before = await shards(p.id);
    await auditArcade(admin);
    expect((await verdict(p.id)).data).toMatchObject({ status: "verified", replay_stars: stars });
    expect(await shards(p.id)).toBe(before);
    expect((await auditArcade(admin)).checked).toBe(0);
  });

  it("rejects a forged clear without touching its stars or shards", async () => {
    const p = await newPlayer();
    await rpc(p.db, "complete_arcade_level", clear(3, "B1:v2h0|-999@500,-999@500,-999@500,|"));
    const before = await shards(p.id);
    await auditArcade(admin);
    expect((await verdict(p.id)).data).toMatchObject({ status: "rejected", reason: "not_won", claimed_stars: 3 });
    expect(await shards(p.id)).toBe(before);
    const row = await admin.from("level_progress").select("stars").eq("user_id", p.id).eq("world", 0).eq("level", 0).single();
    expect(row.data!.stars).toBe(3);
  });
});
